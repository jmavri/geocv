import { useEffect, useState } from "react";
import { getState, subscribe, getElapsedSec } from "../game/state.js";

import { StopwatchIcon } from "../assets/icons/icons.jsx";

function fmt(sec) {
    const s = Math.max(0, Math.floor(sec ?? 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export default function MapOverlay() {
    const [snap, setSnap] = useState(getState());
    useEffect(() => subscribe(setSnap), []);

    const dur = snap.round?.duration ?? 60;
    const p = Math.max(0, Math.min(1, (snap.timeLeft ?? 0) / dur));

    const correct = snap.stats?.correct ?? 0;
    const total   = snap.stats?.total ?? 0;
    const streak  = snap.stats?.streak ?? 0;


    
    const [progress, setProgress] = useState({ current: 0, total: 0 });
    useEffect(() => {
    return subscribe(() => {
        const { round } = getState();
        setProgress({ current: Math.min(round.idx + 1, round.total), total: round.total });
    });
    }, []);

    const [elapsed, setElapsed] = useState(getElapsedSec());
    useEffect(() => {
        const id = setInterval(() => setElapsed(getElapsedSec()), 250);
        return () => clearInterval(id);
    }, []);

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
        <div className="absolute top-3 left-3 rounded-md bg-black/40 px-2 py-1 text-xs backdrop-blur-sm ring-white/10">
            <span className="font-medium">Score:</span> {correct} / {total}
            <span className="ml-2 opacity-80">Streak: {streak}</span>

        </div>

        {/* Stopwatch (top-right) */}
        <div className="absolute top-3 right-3 rounded-md bg-black/40 px-2 py-1 text-xs backdrop-blur-sm ring-white/10 flex flex-row gap-2">
            <StopwatchIcon className="w-4 h-4"/>
            <span className="font-thin">{fmt(elapsed)}</span>
        </div>

        {/* Queue progress (bottom-left) */}
        {progress.total > 0 && (
        <div className="absolute bottom-2 left-2 text-[10px] bg-black/45 px-2 py-1 rounded">
            {progress.current} / {progress.total}
        </div>
        )}
        
        </div>
    );
}
