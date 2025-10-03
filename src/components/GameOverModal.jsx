// src/components/GameOverModal.jsx
import { useEffect, useState } from "react";
import { subscribe, getState, getElapsedSec, reset, start } from "../game/state.js";
import { startRound } from "../game/logic.js";
import { Button, Modal, ModalContent, ModalHeader, ModalBody, ModalFooter, Divider } from "@heroui/react";
import { TIMER } from "../game/config.js";

function fmt(sec) {
    const s = Math.max(0, Math.floor(sec ?? 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export default function GameOverModal() {
    const [snap, setSnap] = useState(getState());
    useEffect(() => subscribe(setSnap), []);

    const isOpen = snap.phase === "gameover";
    const session = snap.lastSession || null;

    const onClose = () => {
        // For the first pass, simply reset to idle.
        reset({ duration: TIMER.ROUND_SECONDS });
    };

    const onRetry = () => {
        // Fresh queue round (we’ll keep the simple default for now)
        reset({ duration: TIMER.ROUND_SECONDS });
        startRound({
                duration: TIMER.ROUND_SECONDS,
                mode: "queue",
                mapName: session?.mapName ?? getState().round?.mapName ?? "World",
            });
    };

    // Fallbacks if lastSession is not set for some reason
    const correct = session?.stats?.correct ?? (snap.stats?.correct ?? 0);
    const total   = session?.stats?.total   ?? (snap.stats?.total ?? 0);
    const accuracy = session?.stats?.accuracy ?? (total ? correct / total : 0);
    const elapsed = session?.elapsedMs != null ? Math.floor(session.elapsedMs / 1000) : getElapsedSec();
    const mapName = session?.mapName ?? snap.round?.mapName ?? "World"


    // ✅ use getState() for live fallbacks (no 'state' variable here)
    const live = getState();
    const completedCount =
    session?.stats?.completedCount ?? Object.keys(live.completed || {}).length;
    const queueTotal =
    session?.stats?.queueTotal ?? ((live.round?.queue?.length ?? 0) || (live.round?.total ?? 0));
    const coverage = queueTotal > 0 ? completedCount / queueTotal : 0;

    const reasonText = 
        session?.reason === "completed" ? "You completed all countries!" :
        session?.reason === "timeout"   ? "Time’s up!" :
        session?.reason === "quit"      ? "Game ended early." :
        "Game over.";


    // UI CONDITIONALS
    const dividerColor  = coverage >= 0.8 
        ? "from-emerald-300 via-transparent to-emerald-300 opacity-45" 
        :  coverage >= 0.5 
        ? "from-amber-300 via-transparent to-amber-300 opacity-45"
        : "from-rose-300 via-transparent to-rose-300 opacity-45";
    const modalBorderColor =
        coverage >= 0.8
            ? "border-emerald-400"   // ✅ green for high accuracy
            : coverage >= 0.5
            ? "border-amber-200"   // ⚠️ yellow for medium
            : "border-rose-400"

    const progressCircleColor = 
        coverage >= 0.8
            ? "rgba(16,185,129,0.9)"
            : coverage >= 0.5
            ? "rgba(252,204,100,0.9)"
            : "rgba(253,100,141,0.9)" 
        

    return (
        <Modal 
            key={snap.lastSession?.endedAtMs ?? Date.now()}
            isOpen={isOpen} 
            onClose={onClose} 
            backdrop="opaque"
            size="md"
            classNames={{
                backdrop: "bg-linear-to-t from-zinc-900 to-zinc-900/10 backdrop-opacity-20"
            }}    
        >
        <ModalContent
            className={`bg-zinc-900/80 backdrop-blur-sm border border-opacity-10 border-emerald-400 ${modalBorderColor}`}
        >
            <ModalHeader><div className="text-center text-lg font-semibold mb-2">
                {accuracy === 1 && coverage === 1
                    ? "Congratulations 🎉 You nailed 100%!"
                    : "Almost there – great effort!"}
                </div>  
            </ModalHeader>
            <ModalBody>
            <div className="flex flex-row items-center justify-center gap-6">
                <div className="flex flex-col text-sm space-y-1">
                    <div><span className="opacity-70">Accuracy:</span> <span className="font-semibold">{(accuracy * 100).toFixed(0)}%</span></div>
                    <div><span className="opacity-70">Time:</span> <span className="font-semibold">{fmt(elapsed)}</span></div>
                </div>

                <div className="inline-block px-3 py-1 rounded-md bg-emerald-500/20 text-emerald-300 text-xs font-medium">
                    {mapName ?? "World"}🌍
                </div>
            </div>

            <Divider className={`my-4 h-px bg-gradient-to-r ${dividerColor}`}/>

            <div className="flex items-center gap-3 justify-center flex flex-col">
                <div>
                    <span className="opacity-70">Score:</span> <span className="font-semibold">{correct} / {total}</span>
                </div>
                <div className="gap-4 flex flex-row">
                    <span className="text-emerald-400">✅ {correct}</span>
                    <span className="text-rose-400">❌ {total - correct}</span>
                </div>
            </div>

            <div className="flex flex-col items-center">
                <div className="relative w-20 h-20">
                    <svg className="w-full h-full transform -rotate-90">
                    <circle
                        cx="40" cy="40" r="36"
                        stroke="rgba(255,255,255,0.1)"
                        strokeWidth="8"
                        fill="none"
                    />
                    <circle
                        cx="40" cy="40" r="36"
                        stroke={progressCircleColor} // emerald-500
                        strokeWidth="8"
                        strokeLinecap="round"
                        fill="none"
                        strokeDasharray={`${2 * Math.PI * 36}`}
                        strokeDashoffset={`${2 * Math.PI * 36 * (1 - coverage)}`}
                    />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold">
                    {Math.round(coverage * 100)}%
                    </span>
                </div>
                <p className="mt-1 text-xs opacity-70">
                    Completed {completedCount}/{queueTotal}
                </p>
                </div>

                <Divider className={`my-4 h-px bg-gradient-to-r ${dividerColor}`}/>
                
                <p className="text-center text-sm mt-2 opacity-80">{reasonText}</p>

            </ModalBody>
            <ModalFooter>
            <Button variant="bordered" size="sm" radius="lg" color="danger" onPress={onClose}>Close</Button>
            <Button color="primary" size="sm" radius="lg" onPress={onRetry}>Retry</Button>
            </ModalFooter>
        </ModalContent>
        </Modal>
    );
}
