// src/components/instructions/InstructionCameraStep.jsx
import { useEffect, useRef, useState } from "react";
import { useCamera } from "../services/camera/useCamera";
import { startCamera, stopCamera, attachToVideo, wasCameraGrantedBefore } from "../services/camera/manager";

import { VideoIcon } from "../assets/icons/icons";

import { Button } from "@heroui/react";

export default function InstructionCameraStep({
    onReadyChange,                 // () => void
    keepAliveAfter = true,      // Kamera nach diesem Step AN lassen?
    className = "",
    }) {
    const videoRef = useRef(null);
    const { status, stream, error } = useCamera();
    const [busy, setBusy] = useState(false);

    // globalen Stream an dieses Video hängen
    useEffect(() => {
        if (status === "granted" && stream) {
            attachToVideo(videoRef.current);
            onReadyChange?.(true);
        }
    }, [status, stream]);

    // Kamera ggf. beim Verlassen stoppen
    useEffect(() => {
        return () => {
        if (!keepAliveAfter) stopCamera();
        };
    }, [keepAliveAfter]);

    // Parent informieren, ob "Next" erlaubt sein soll
    useEffect(() => {
        onReadyChange?.(status === "granted");
    }, [status, onReadyChange]);

    const handleAllow = async () => {
        if (busy) return;
        setBusy(true);
        try {
        await startCamera();
        } catch (e) {
        console.error(e);
        } finally {
        setBusy(false);
        }
    };

    const handleStop = () => {
        stopCamera();
    };

    const granted = status === "granted";

    return (
        <div className={`flex flex-col gap-3 ${className}`}>
        <p className="text-sm opacity-85">
            We need camera access to track your hand for aiming. You can allow it now;
            you’ll always be able to disable it later.
        </p>

        <div className="rounded-md border border-white/10 bg-black/40 overflow-hidden">
            <video
            ref={videoRef}
            className="block h-48 w-full object-cover -scale-x-100"
            muted
            playsInline
            autoPlay
            />
        </div>

        <div className="text-xs opacity-70">
            Status:&nbsp;
            {status === "idle"    && <span>ready</span>}
            {status === "prompt"  && <span>asking for permission…</span>}
            {status === "granted" && <span className="text-emerald-400">active</span>}
            {status === "denied"  && <span className="text-amber-400">blocked</span>}
            {status === "error"   && <span className="text-rose-400">ERROR</span>}
            {error && <span className="ml-2 text-rose-300">{String(error)}</span>}
        </div>

        <div className="mt-1 flex gap-2">
            {!granted ? (
            <Button
                type="button"
                color="primary"
                onClick={handleAllow}
                disabled={busy}
                endContent={<VideoIcon/>}
            >
                {busy ? "Requesting…" : "Allow camera"}
            </Button>
            ) : (
            <Button
                type="button"
                color="primary"
                onClick={handleStop}
                endContent={<VideoIcon/>}
            >
                Stop camera
            </Button>
            )}

        </div>
        </div>
    );
}
