// src/components/instructions/InstructionOpenHandStep.jsx
import { useEffect, useRef, useState } from "react";
import DebugPanel from "./DebugPanel.jsx";
import { useCamera } from "../services/camera/useCamera";
import { attachToVideo } from "../services/camera/manager";
import { useGesture } from "../services/cv/useGesture";
import { startCV, stopCV, getCVState, setCVMirrorX } from "../services/cv/manager";
import { pushDebugEvent, flashDebug } from "../game/state.js";

const DOT_STYLES = {
    cyan:    "bg-cyan-400/80 ring-cyan-300",
    rose:    "bg-rose-400/80 ring-rose-500",
    emerald: "bg-emerald-400/80 ring-emerald-300",
    amber:   "bg-amber-400/80 ring-amber-300",
    violet:  "bg-violet-400/80 ring-violet-300",
};

export default function InstructionOpenHandStep({
    mirrorX = true,
    dotColor = (typeof localStorage !== "undefined" && localStorage.getItem("dotColor")) || "rose",
    }) {
    const { status, stream } = useCamera();
    const videoRef = useRef(null);

    const cursor   = useGesture("cursor");
    const openHand = useGesture("openHand"); // { active: boolean, ... }

    // Live flash for the right panel
    const [flashOn, setFlashOn] = useState(false);
    const prevOpenRef = useRef(false);

    // attach same stream as main preview
    useEffect(() => {
        if (!stream || !videoRef.current) return;
        attachToVideo(videoRef.current);
    }, [stream]);

    // keep CV on during this step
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

    // detect rising edge of open hand
    useEffect(() => {
        const was = prevOpenRef.current;
        const is  = !!openHand?.active;
        if (!was && is) {
        setFlashOn(true);
        pushDebugEvent({ icon: "🖐️", label: "Open hand" });
        flashDebug("ok", 700);
        setTimeout(() => setFlashOn(false), 1200);
        }
        prevOpenRef.current = is;
    }, [openHand?.active]);

    return (
        <>
        <p className="text-sm opacity-90">
            Perform an <span className="font-bold text-amber-400">open hand</span>🖐️ gesture to place a guess. The left panel shows the live
            debug feed; the right panel is your camera preview. When the gesture is detected,
            we’ll flash a visual cue and log an event.
        </p>

        <div className="mt-3 relative">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">


            {/* LEFT — real Debug panel */}
            <div className="relative rounded-md border border-white/10 bg-[#19191985] overflow-hidden">
                <div className="absolute inset-0 p-3">
                <DebugPanel className="h-full min-h-0 overflow-auto" />
                </div>
            </div>

            {/* RIGHT — Live stream with dot & flash */}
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

                {/* Flash feedback */}
                {flashOn && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div
                    className="rounded-full bg-emerald-500/40 ring-2 ring-white/20 px-3 py-1 text-md
                                animate-[gg-pop_1400ms_cubic-bezier(0.2,0.9,0.2,1)]"
                    >
                    🖐️ Open hand detected
                    </div>
                </div>
                )}
            </div>
            </div>

            {/* Divider on large screens */}
            <div className="hidden md:block absolute left-1/2 top-0 -translate-x-1/2 h-full w-px bg-white/10" />
        </div>

        <p className="mt-2 text-xs opacity-60">
            Tip: hold your hand steady for a moment when opening it to avoid accidental triggers.
        </p>
        </>
    );
}
