// src/components/instructions/InstructionMiniChallengeStep.jsx
import { useEffect, useRef, useState } from "react";
import { useCamera } from "../services/camera/useCamera";
import { attachToVideo } from "../services/camera/manager";
import { useGesture } from "../services/cv/useGesture";
import { startCV, stopCV, getCVState, setCVMirrorX } from "../services/cv/manager";
import { pushDebugEvent, flashDebug } from "../game/state";

const DOT_STYLES = {
    cyan:    "bg-cyan-400/80 ring-cyan-300",
    rose:    "bg-rose-400/80 ring-rose-500",
    emerald: "bg-emerald-400/80 ring-emerald-300",
    amber:   "bg-amber-400/80 ring-amber-300",
    violet:  "bg-violet-400/80 ring-violet-300",
    };

    export default function InstructionMiniChallengeStep({
    mirrorX = true,
    dotColor = (typeof localStorage !== "undefined" && localStorage.getItem("dotColor")) || "emerald",
    onSuccess,                       // optional callback
    }) {
    // Camera + CV
    const { status, stream } = useCamera();
    const videoRef = useRef(null);

    const cursor   = useGesture("cursor");     // {active, x, y}
    const openHand = useGesture("openHand");   // {active}

    const [inside, setInside] = useState(false);
    const [successFlash, setSuccessFlash] = useState(false);

    // ---- Canvas „Map“ setup ---------------------------------------------------
    const canvasRef = useRef(null);
    const target = { x: 0.62, y: 0.42, r: 0.10 }; // normalized target circle
    const shapes = [
        { type: "blob", x: 0.22, y: 0.28, w: 0.22, h: 0.16, hue: 190 },
        { type: "blob", x: 0.46, y: 0.62, w: 0.18, h: 0.14, hue: 190 },
        { type: "circle", x: target.x, y: target.y, r: target.r, hue: 10, isTarget: true },
    ];

    function Crosshair({ x, y }) {
        if (x == null || y == null) return null;
        return (
            <div
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
            >
            {/* horizontal */}
            <div className="absolute -left-4 right-4 h-[1px] bg-white/90 opacity-90" />
            {/* vertical */}
            <div className="absolute -top-4 bottom-4 w-[1px] bg-white/90 opacity-90" />
            {/* center dot */}
            <div className="absolute -translate-x-1/2 -translate-y-1/2 left-1/2 top-1/2 w-1.5 h-1.5 rounded-full bg-white" />
            </div>
        );
        }

    function drawCanvas(inHit = false, cur = null) {
        const c = canvasRef.current;
        if (!c) return;
        const ctx = c.getContext("2d");
        const w = c.width, h = c.height;

        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = "rgba(255,255,255,0.03)";
        ctx.fillRect(0, 0, w, h);

        // helper: blobby rect
        const blob = (cx, cy, bw, bh, rnd = 0.35) => {
        const rx = bw * rnd, ry = bh * rnd;
        ctx.beginPath();
        ctx.moveTo(cx - bw/2 + rx, cy - bh/2);
        ctx.quadraticCurveTo(cx - bw/2, cy - bh/2, cx - bw/2, cy - bh/2 + ry);
        ctx.lineTo(cx - bw/2, cy + bh/2 - ry);
        ctx.quadraticCurveTo(cx - bw/2, cy + bh/2, cx - bw/2 + rx, cy + bh/2);
        ctx.lineTo(cx + bw/2 - rx, cy + bh/2);
        ctx.quadraticCurveTo(cx + bw/2, cy + bh/2, cx + bw/2, cy + bh/2 - ry);
        ctx.lineTo(cx + bw/2, cy - bh/2 + ry);
        ctx.quadraticCurveTo(cx + bw/2, cy - bh/2, cx + bw/2 - rx, cy - bh/2);
        ctx.closePath();
        };

        for (const s of shapes) {
        if (s.type === "circle") {
            const cx = s.x * w, cy = s.y * h, r = s.r * Math.min(w, h);
            ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        } else {
            const cx = s.x * w, cy = s.y * h, bw = s.w * w, bh = s.h * h;
            blob(cx, cy, bw, bh, 0.45);
        }
        const alpha = s.isTarget ? (inHit ? 0.35 : 0.18) : 0.12;
        ctx.fillStyle = `hsla(${s.hue}, 70%, 60%, ${alpha})`;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = `hsla(${s.hue}, 70%, 70%, 0.9)`;
        ctx.stroke();
        }

/*         // hint text
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
        ctx.fillText("Canvas map – target tints when the dot is inside", 10, h - 12); */
    }

    // keep canvas sized to container
    useEffect(() => {
        const c = canvasRef.current;
        if (!c) return;
        const parent = c.parentElement;
        const ro = new ResizeObserver(() => {
        const { width, height } = parent.getBoundingClientRect();
        c.width = Math.max(1, Math.floor(width));
        c.height = Math.max(1, Math.floor(height));
        drawCanvas(inside, cursor);
        });
        ro.observe(parent);
        return () => ro.disconnect();
    }, []);

    // redraw when inside changes
    useEffect(() => { drawCanvas(inside, cursor); },
        [inside, cursor?.x, cursor?.y, cursor?.active]);

    // attach same stream as main preview
    useEffect(() => {
        if (!stream || !videoRef.current) return;
        attachToVideo(videoRef.current);
    }, [stream]);

    // ensure CV is running during this step
    useEffect(() => {
        let startedHere = false;
        if (status === "granted") {
        setCVMirrorX(mirrorX);
        if (getCVState().status !== "on") {
            startCV().then(() => { startedHere = true; }).catch(() => {});
        }
        }
        return () => { if (startedHere) stopCV(); };
    }, [status, mirrorX]);

    // inside test + success condition
    const prevOpenRef = useRef(false);
    useEffect(() => {
        if (!cursor?.active) { setInside(false); return; }
        const dx = (cursor.x - target.x);
        const dy = (cursor.y - target.y);
        const r  = Math.hypot(dx, dy);
        const inTarget = r <= target.r; // normalized space
        setInside(inTarget);

        const was = prevOpenRef.current;
        const is  = !!openHand?.active;
        if (inTarget && !was && is) {
        // success!
        setSuccessFlash(true);
        pushDebugEvent({ icon: "✅", label: "Challenge: success" });
        flashDebug("ok", 1500);
        setTimeout(() => setSuccessFlash(false), 900);
        onSuccess?.();
        }
        prevOpenRef.current = is;
    }, [cursor?.x, cursor?.y, cursor?.active, openHand?.active]);

    return (
        <>
        <p className="text-sm opacity-90">
            Move the aim onto the <span className="font-bold text-red-500">red cirlce 🔴</span> and make an <span className="font-bold text-emerald-400">open hand 🖐️</span> to place your pin.
        </p>

        <div className="mt-3 relative">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* LEFT — Canvas „map“ */}
            <div className="relative rounded-md border border-white/10 bg-[#19191990] overflow-hidden">
                <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
                {cursor?.active && <Crosshair x={cursor.x} y={cursor.y} />}
                {/* success flash */}
                {successFlash && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="rounded-full bg-black/40 ring-2 ring-emerald-400/50 px-3 py-1 text-sm
                                    animate-[gg-pop_1000ms_cubic-bezier(0.2,0.9,0.2,1)] z-1000">
                    ✅ Nice!
                    </div>
                </div>
                )}
            </div>

            {/* RIGHT — Live preview with dot + success flash */}
            <div className="relative rounded-md border border-white/10 bg-black/40 overflow-hidden">
                <video
                ref={videoRef}
                className={`w-full h-full object-cover ${mirrorX ? "-scale-x-100" : ""}`}
                muted
                playsInline
                autoPlay
                />
                {/* Dot overlay (mirror same as video) */}
                <div className={`pointer-events-none absolute inset-0 ${!mirrorX ? "-scale-x-100" : ""}`}>
                {cursor?.active && (
                    <div
                    className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 shadow ${DOT_STYLES[dotColor]}`}
                    style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }}
                    />
                )}
                </div>

                {/* subtle hint on the right panel */}
                <div className="absolute bottom-2 right-2 text-[10px] text-white bg-black p-2 rounded-full opacity-70">
                Open hand → place pin🎯
                </div>

                {/* success flash */}
                {successFlash && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="rounded-full bg-black/40 ring-2 ring-emerald-400/50 px-3 py-1 text-sm
                                    animate-[gg-pop_1000ms_cubic-bezier(0.2,0.9,0.2,1)]">
                    ✅ Nice!
                    </div>
                </div>
                )}


            </div>
            </div>

            {/* Divider (md+) */}
            <div className="hidden md:block absolute left-1/2 top-0 -translate-x-1/2 h-full w-px bg-white/10" />
        </div>
        </>
    );
}
