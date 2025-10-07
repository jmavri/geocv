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
        className={`relative rounded-xl border border-white/10 p-2 min-h-0 flex flex-col h-full transition-colors duration-300 ${bgClass} ${className}`}
        // min-h-[280px] <=> h-full
        >

        {/* Land / Start Game */}
        <div className="mt-1 text-center">
            <div className="text-[clamp(12px,1.4vw,18px)] font-semibold">{headline}</div>
        </div>

        {/* Flag – only when running */}
{/*         {isRunning && (
        <div className="mt-2 flex justify-center border border-emerald-500 bg-white">
            <div className="
                h-[34%] sm:h-[38%] md:h-[45%] lg:h-[60%]
                max-h-[200px] sm:max-h-[220px] lg:max-h-[300px]
                w-auto max-w-full
                rounded-md overflow-hidden transition-opacity duration-300
            ">
                <div className="relative w-full h-full">
                    <Flag feature={targetCountry} />
                </div>
            </div>
        </div>
        )} */}

        {isRunning && (
        <div className="mt-2 flex justify-center">
            {/* Width controls size; height auto from image */}
            <div 
            className="rounded-md overflow-hidden transition-opacity duration-300
                min-w-0
                w-[75%] sm:w-[70%] md:w-[65%] lg:w-[60%] xl:w-[50%]
                max-w-[380px]
                max-h-[35vh]           /* cap by viewport height */
                aspect-[3/2]
            ">
            <Flag feature={targetCountry} className="w-full h-auto" />
            </div>
        </div>
        )}



        {/* Spacer → Buttons nach unten */}
        {/* <div className="flex-1 min-h-0 border border-emerald-500" /> */}

        {/* Controls */}
        <div className="mt-2 flex items-center justify-center gap-2 flex-none min-h-[40px]">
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


        {/* Timer */}
        <div className="absolute top-2 left-2 text-[11px] opacity-80">
            ⏱ {formatTime(timeLeft)}
        </div>

        </section>
    );
}
