// src/components/HUD.jsx

import { useEffect, useState } from "react";
import {
    subscribe,
    getState,
    start,
    pause,
    resume,
    reset,
    endGame
} from "../game/state.js";
import { startRound, getDisplayName, isWorldReady } from "../game/logic.js";
import { TIMER } from "../game/config.js";
import Flag from "./Flags.jsx";

import { Button } from "@heroui/react";


function formatTime(secFloat) {
    const s = Math.max(0, Math.floor(secFloat ?? 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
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
            const ok = startRound({ duration: TIMER.ROUND_SECONDS, mode: 'queue'});
            if (!ok) {
             // z.B. kleines Log/Toast – Daten noch nicht da
            console.warn("World data not ready yet.");
            }
        } else if (isPaused) {
            resume();
        }
        };

    const handlePrimary = () => {
        const gs = getState()
        const phase = gs.phase;
        //const { phase } = getState();
        const mapName = gs.round?.mapName || mapset?.label || "World"
        if ( phase === "idle" || phase === "gameover" ) {
            const ok = startRound({ duration: TIMER.ROUND_SECONDS, mode: "queue", mapName })
            if (!ok) console.warn("World data not ready yet.");
            return;
        }
        if ( phase === "running" ) {
            pause();
            return;
        }
        if ( phase === "paused" ) {
            resume();
            return;
        }
    };

    const primaryLabel =
        isIdleLike ? "Start" : isRunning ? "Pause" : isPaused ? "Resume" : "Start";


    const handlePause = () => {
        if (isRunning) pause();
    };

    const handleReset = () => reset();

    const handleEnd= () => {
        const { phase } = getState();
        if ( phase === "running" || phase === "paused") {
            endGame?.("quit");
        }
    }

    const headline = isRunning ? getDisplayName(targetCountry) : "Start Game";


    return (
        <section
        id="hud"
        className={`rounded-xl border border-white/10 p-4 min-h-0 flex flex-col min-h-[280px] transition-colors duration-300 ${bgClass} ${className}`}
        >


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
            <Button
            type="button"
            onClick={handlePrimary}
            size="sm"
            radius="lg"
            color="primary"
            >
            {primaryLabel}
            </Button>

            { !isIdleLike  && (

            <Button
            type="button"
            onClick={handleEnd}
            size="sm"
            radius="lg"
            color="danger"
            variant="flat"
            >
            End
            </Button>
            )}
        </div>

        </section>
    );
}
