// src/components/instructions/InstructionMoveIntoFormStep.jsx
import { useEffect, useRef } from "react";
import { useCamera } from "../services/camera/useCamera";
import { attachToVideo } from "../services/camera/manager";
import { useGesture } from "../services/cv/useGesture";
import { startCV, stopCV, getCVState, setCVMirrorX } from "../services/cv/manager";

const DOT_STYLES = {
    cyan:    "bg-cyan-400/80 ring-cyan-300",
    rose:    "bg-rose-400/80 ring-rose-500",
    emerald: "bg-emerald-400/80 ring-emerald-300",
    amber:   "bg-amber-400/80 ring-amber-300",
    violet:  "bg-violet-400/80 ring-violet-300",
};

export default function InstructionMoveIntoFormStep({
    mirrorX = true,
    dotColor = localStorage.getItem("dotColor") || "rose",
    }) {
    const { status, stream } = useCamera();
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const roRef = useRef(null);

    // live cursor gesture (0..1)
    const cursor = useGesture("cursor"); // {active, x, y}

    // attach same stream
    useEffect(() => {
        if (!stream || !videoRef.current) return;
        attachToVideo(videoRef.current);
    }, [stream]);

    // ensure CV is running while this step is visible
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

    // normalized “blob” specs
    const shapes = [
        { cx: 0.22, cy: 0.30, rx: 0.16, ry: 0.12, amp: 0.22, hue: "cyan",    base: "rgba(17,80,228,0.36)", hi: "rgba(17,80,228,1)" },
        { cx: 0.52, cy: 0.62, rx: 0.14, ry: 0.10, amp: 0.18, hue: "emerald", base: "rgba(17,80,228,0.36)", hi: "rgba(17,80,228,1)" },
        { cx: 0.82, cy: 0.28, rx: 0.10, ry: 0.10, amp: 0.20, hue: "rose",    base: "rgba(17,80,228,0.36)",  hi: "rgba(17,80,228,1)"  },
    ];

  // draw/tint on cursor change & resize
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");

        const measure = () => {
        const { width, height } = canvas.getBoundingClientRect();
        const w = Math.max(1, Math.floor(width));
        const h = Math.max(1, Math.floor(height));
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w; canvas.height = h;
        }
        };

        const isInsideEllipse = (x, y, cx, cy, rx, ry) => {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        return (dx * dx + dy * dy) <= 1;
        };

        const draw = () => {
        measure();
        const W = canvas.width, H = canvas.height;
        ctx.clearRect(0, 0, W, H);

        // transform normalized cursor to canvas coords; handle mirror
        let xN = 0.5, yN = 0.5;
        const active = !!cursor?.active;
        if (active) {
            xN = !mirrorX ? (1 - cursor.x) : cursor.x;
            yN = cursor.y;
        }
        const xPx = xN * W;
        const yPx = yN * H;

        // find hovered shape
        let hitIdx = -1;
        shapes.forEach((s, i) => {
            const cx = s.cx * W, cy = s.cy * H, rx = s.rx * W, ry = s.ry * H;
            if (active && isInsideEllipse(xPx, yPx, cx, cy, rx, ry)) hitIdx = i;
        });

      // draw shapes
    shapes.forEach((s, i) => {
        const cx = s.cx * W, cy = s.cy * H, rx = s.rx * W, ry = s.ry * H;
        ctx.beginPath();
        // ellipse path
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = (i === hitIdx) ? s.hi : s.base;
        ctx.strokeStyle = "rgba(255,255,255,0.20)";
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
    });

      // optional: show a faint crosshair for the canvas side
    if (active) {
        ctx.save();
        ctx.translate(xPx, yPx);
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.stroke();
        ctx.restore();
    }
    };

    // initial + react to changes
    draw();

    // resize observer
    const ro = new ResizeObserver(() => draw());
    ro.observe(canvas);
    roRef.current = ro;

    return () => ro.disconnect();
  }, [cursor, mirrorX]); // re-draw on cursor updates & mirror changes

    return (
        <>
        <p className="text-sm opacity-90">
            Navigate the aim to the highlighted <span className="font-bold text-blue-500">regions</span>🔵. The left panel shows a simple “map”
            with a few <em>blobby</em> shapes; the right panel is your live preview with the tracking dot.
            When the dot is inside a shape, it tints.
        </p>

        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* LEFT — big canvas */}
            <div className="relative rounded-md border border-white/10 bg-[#19191990] overflow-hidden">
                <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

            </div>

            {/* RIGHT — big video + dot */}
            <div className="relative rounded-md border border-white/10 bg-black/40 overflow-hidden">
            <video
                ref={videoRef}
                className={`w-full h-full object-cover ${mirrorX ? "-scale-x-100" : ""}`}
                muted
                playsInline
                autoPlay
            />
            <div className={`pointer-events-none absolute inset-0 ${mirrorX ? "scale-x-100" : ""}`}>
                {cursor?.active && (
                <div
                    className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 shadow ${DOT_STYLES[dotColor]}`}
                    style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }}
                />
                )}
            </div>
            </div>
        </div>

        <p className="mt-2 text-xs opacity-60">
            Tip: Watch out to keep only one hand in the video stream
        </p>
        </>
    );
}
