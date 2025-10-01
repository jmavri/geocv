import { useEffect, useState } from "react";
import { getState, subscribe } from "../game/state.js";

export default function MapOverlay() {
    const [snap, setSnap] = useState(getState());

    useEffect(() => subscribe(setSnap), []);

    const dur = snap.round?.duration ?? 60;
    const p = Math.max(0, Math.min(1, (snap.timeLeft ?? 0) / dur));

    const correct = snap.stats?.correct ?? 0;
    const total   = snap.stats?.total ?? 0;
    const streak  = snap.stats?.streak ?? 0;

    return (
        <div className="pointer-events-none absolute inset-0">
        {/* Progress-Bar oben */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-white/10 overflow-hidden">
            <div
            className="h-full bg-emerald-400/80 transition-[width] duration-300"
            style={{ width: `${p * 100}%` }}
            />
        </div>

        {/* Score-Badge links oben */}
        <div className="absolute top-3 left-3 rounded-md bg-black/40 px-2 py-1 text-xs backdrop-blur-sm ring-1 ring-white/10">
            <span className="font-medium">Score:</span> {correct} / {total}
            <span className="ml-2 opacity-80">Streak: {streak}</span>
        </div>
        </div>
    );
}
