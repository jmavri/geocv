// src/components/MapPanel.jsx
import { useEffect, useMemo, useState } from "react";
import { subscribe } from "../game/state.js";
import MapCanvas from "./MapCanvas.jsx";
import GameFeedbackOverlay from "./GameFeedbackOverlay.jsx";

export default function MapPanel({
    children,
    dataSource,
    className = "",
    ...canvasProps   // { width, height, onProjectionChange, onFeaturesLoaded, ... }
    }) {
    const [phase, setPhase] = useState("idle");

    useEffect(() => {
        const unsub = subscribe((s) => setPhase(s.phase));
        return () => unsub();
    }, []);

    const borderClass = useMemo(() => {
        switch (phase) {
        case "running":  return "border-emerald-500/60 shadow-[0_0_0_2px_rgba(16,185,129,.2)]";
        case "paused":   return "border-sky-400/60";
        case "gameover": return "border-rose-500/60";
        case "idle":
        default:         return "border-amber-400/60";
        }
    }, [phase]);

    return (
        <section
        id="map-view"
        className={`col-span-12 lg:col-span-9 rounded-xl border bg-white/5 p-4 h-[80dvh] min-h-0 overflow-hidden ${borderClass} ${className}`}
        // h-full <=> h-[80dvh]
        >
        <div className="relative w-full h-full min-h-0">
            <MapCanvas {...canvasProps} dataSource={dataSource} className="w-full h-full min-h-0 " />
            <div className="pointer-events-none absolute inset-0">
            <GameFeedbackOverlay />
            {children}
            </div>
        </div>
        </section>
    );
}

