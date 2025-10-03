// src/components/instructions/InstructionAimStep.jsx
import { useEffect, useRef, useMemo, useState } from "react";
import { useCamera } from "../services/camera/useCamera";
import { attachToVideo } from "../services/camera/manager";
import { useGesture } from "../services/cv/useGesture";
import { startCV, stopCV, getCVState, setCVMirrorX, subscribeCV } from "../services/cv/manager";


const DOT_STYLES = {
    cyan:    "bg-cyan-400/80 ring-cyan-300",
    rose:    "bg-rose-400/80 ring-rose-500",
    emerald: "bg-emerald-400/80 ring-emerald-300",
    amber:   "bg-amber-400/80 ring-amber-300",
    violet:  "bg-violet-400/80 ring-violet-300",
    };

export default function InstructionAimStep({
    mirrorX = false,                 // auf true setzen, wenn dein Preview gespiegelt ist
    dotColor = localStorage.getItem("dotColor") || "cyan",
    }) {
    const videoRef = useRef(null);
    const { status, stream } = useCamera();
    const cursor = useGesture("cursor");

    const [cvStatus, setCvStatus] = useState("off");
    const [showCvLoader, setShowCvLoader] = useState(false);

    useEffect(() => {
        const unsub = subscribeCV((s) => setCvStatus(s.status));
        setCVMirrorX(true);
        return () => unsub();
        }, []);

    useEffect(() => {
        if (cvStatus === "starting") setShowCvLoader(true);
        else setTimeout(() => setShowCvLoader(false), 200);
        }, [cvStatus]);
        
    // Kamera-Stream anhängen (gleicher Stream wie überall)
    useEffect(() => {
        if (!stream || !videoRef.current) return;
        attachToVideo(videoRef.current);
    }, [stream]);

    // CV starten, sobald Kamera aktiv ist; nur stoppen, wenn hier gestartet
    useEffect(() => {
        let startedHere = false;
        if (status === "granted") {
        setCVMirrorX(mirrorX); // damit Logik/Overlay übereinstimmen, falls nötig
        if (getCVState().status !== "on") {
            startCV().then(() => { startedHere = true; }).catch(() => {});
        }
        }
        return () => {
        if (startedHere) stopCV();
        };
    }, [status, mirrorX]);

    const videoClass   = mirrorX ? "-scale-x-100" : "";
    const overlayClass = mirrorX ? "scale-x-100" : "";

    return (
        <>
        <p className="text-sm opacity-90">
            Move your <span className="font-bold text-blue-600">index finger</span> ☝️ in front of the camera to steer the on-screen aim.
            The dot follows your finger: left/right pans horizontally, up/down pans vertically.
            No clicks needed—just gesture naturally.
        </p>

        <div className="mt-3 relative isolate rounded-md border border-white/10 bg-black/40 overflow-hidden">
            <video
            ref={videoRef}
            className={`w-full aspect-video object-cover ${videoClass}`}
            muted
            playsInline
            autoPlay
            />

            {/* CV Loading overlay */}
            <div
                className={`pointer-events-none absolute inset-0 z-10 grid place-items-center
                            bg-black/50 backdrop-blur-sm transition-opacity duration-200
                            ${showCvLoader ? "opacity-100" : "opacity-0"}`}
                aria-hidden={!showCvLoader}
                >
                <div className="flex items-center gap-2 text-white text-xs font-medium">
                    <span className="h-4 w-4 rounded-full border border-white/30 border-t-white animate-spin" />
                    <span>{cvStatus === "starting" ? "Starting computer vision…" : "Loading…"}</span>
                </div>
            </div>

            {/* Dot-Overlay */}
            <div className={`pointer-events-none absolute inset-0 ${overlayClass}`}>
            {cursor?.active && (
                <div
                className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 shadow ${DOT_STYLES[dotColor]}`}
                style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }}
                />
            )}
            </div>

            {/* Fallback-Hinweis wenn Kamera (noch) nicht aktiv */}
            {status !== "granted" && (
            <div className="absolute inset-0 grid place-items-center bg-black/40 text-xs">
                <span className="opacity-80 px-3 text-center">
                Camera isn’t active yet. Go back one step and allow camera access (or press Start).
                </span>
            </div>
            )}
        </div>

        <p className="mt-2 text-xs opacity-60">
            Tip: Keep your hand ~40–60 cm from the camera for stable tracking.
        </p>
        </>
    );
}
