// src/components/HUD.jsx

import { useEffect, useState } from "react";
import {
    subscribe,
    getState,
    start,
    pause,
    resume,
    reset,
} from "../game/state.js";
import { startRound, getDisplayName, isWorldReady } from "../game/logic.js";
import { TIMER } from "../game/config.js";
import Flag from "./Flags.jsx";


function formatTime(secFloat) {
    const s = Math.max(0, Math.floor(secFloat ?? 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function FlagPlaceholder ({ feature }) {
    const label =
        feature?.properties?.amd0_a3 ??
        (feature?.properties?.name ?? feature?.id ?? "??").slice(0, 3).toUpperCase();
        return (
            <div className="w-full aspect-[4/3] rounded-lg border border-white/10 bg-gradient-to-br from-white/15 to-white/5 flex items-center justify-center">
                <span className="text-xs tracking-widest opacity-80">{label}</span>
            </div>
        )
}

export default function HUD({ className = "" }) {
    const [snap, setSnap] = useState(getState());
    const flash = snap.flash;
    const bgClass = 
        flash === "correct"
        ? "bg-emerald-500/15 ring-1 ring-emerald-400/40"
        : flash === "wrong"
        ? "bg-rose-500/15 ring-1 ring-rose-400/40"
        : "bg-white/5";

    useEffect(() => {
        const unsub = subscribe(setSnap);
        return () => unsub();
    }, []);

    const { phase, timeLeft, score, streak, targetCountry } = snap;

    const isRunning = phase === "running";
    const isPaused = phase === "paused";
    const isIdleLike = phase === "idle" || phase === "gameover";

    const handleStart = () => {
        const { phase } = getState();
        if (isIdleLike) {
            const ok = startRound({ duration: TIMER.ROUND_SECONDS });
            if (!ok) {
             // z.B. kleines Log/Toast – Daten noch nicht da
            console.warn("World data not ready yet.");
            }
        } else if (isPaused) {
            resume();
        }
        };


    const handlePause = () => {
        if (isRunning) pause();
    };

    const handleReset = () => reset();

    const headline = isRunning ? getDisplayName(targetCountry) : "Start Game";


    return (
        <section
        id="hud"
        className={`rounded-xl border border-white/10 p-4 min-h-0 flex flex-col min-h-[280px] transition-colors duration-300 ${bgClass} ${className}`}
        >

            {/* Titel */}
            <div className="text-center">
                <div className="text-base font-semibold tracking-wide">HUD</div>
            </div>

              {/* Land / Start Game */}
            <div className="mt-2 text-center">
                <div className="text-lg font-semibold">{headline}</div>
            </div>

            {/* Flaggen-Platzhalter */}
            {isRunning && (
            <div className="mt-3 transition-opacity duration-300">
                <Flag feature={targetCountry} />
            </div>
            )}

            {/* Timer */}
            <div className="mt-3 text-center text-sm opacity-90">
                Timer: <span className="font-semibold">{formatTime(timeLeft)}</span>
            </div>

            {/* Spacer → Buttons nach unten */}
            <div className="flex-1" />

        {/* Controls */}
        <div className="mt-3 flex items-center justify-center gap-2">
                <button
                type="button"
                onClick={handleStart}
                className="rounded-md border border-1 border-white/10 hover:border-sky-900 bg-white/10 hover:bg-sky-600 px-3 py-1.5 text-sm disabled:opacity-50"
                disabled={phase === "running"}
                >
                {isPaused ? "Resume" : "Start"}
                </button>
                <button
                type="button"
                onClick={handlePause}
                className="rounded-md border border-1 border-white/10 hover:border-sky-900 bg-white/10 hover:bg-sky-600 px-3 py-1.5 text-sm disabled:opacity-50"
                disabled={!isRunning}
                >
                Pause
                </button>
                <button
                type="button"
                onClick={handleReset}
                className="rounded-md border border-1 border-white/10 hover:border-sky-900 bg-white/10 hover:bg-sky-600 px-3 py-1.5 text-sm disabled:opacity-50"
                >
                Reset
                </button>
        </div>

        </section>
    );
}
