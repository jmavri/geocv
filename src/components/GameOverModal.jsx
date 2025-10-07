// src/components/GameOverModal.jsx
import { useEffect, useState, useMemo, useRef } from "react";
import { subscribe, getState, getElapsedSec, reset, end } from "../game/state.js";
import { startRound, endGameNew } from "../game/logic.js";
import { Button, Modal, ModalContent, ModalHeader, ModalBody, ModalFooter, Divider } from "@heroui/react";
import { TIMER } from "../game/config.js";
import MiniCoverageMap from "./MiniCoverageMap.jsx";
import ShareImageButton from "./ShareImageButton.jsx";

function fmt(sec) {
    const s = Math.max(0, Math.floor(sec ?? 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export default function GameOverModal() {
    const modalRef = useRef(null);
    const [snap, setSnap] = useState(getState());
    useEffect(() => subscribe(setSnap), []);

    const isOpen = snap.phase === "gameover";
    const session = snap.lastSession || null;

    const onClose = () => {
        end({ keepView: true })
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
    const accuracy = total > 0 ? correct / total : 0;
    const elapsed = session?.elapsedMs != null ? Math.floor(session.elapsedMs / 1000) : getElapsedSec();
    const mapName = session?.mapName ?? snap.round?.mapName ?? "World"
    
    
    
    // ✅ use getState() for live fallbacks (no 'state' variable here)
    const live = getState();
    
    const features = snap.currentFeatures || [];
    //const completed = session?.completed ?? snap.completed ?? null;
    const completed = snap.lastSession?.completed ?? snap.completed ?? null;

    const completedSrc = session?.completed ?? snap.completed ?? {};
    const completedNameSet = useMemo(() => {
        const s = new Set();
        for (const k of Object.keys(completedSrc || {})) s.add(String(k).toLowerCase());
        return s;
    }, [completedSrc])
    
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

    const headlinetext =
    accuracy === 1 && coverage === 1 ? "🎉That was awesome🎉" :
    accuracy >= 0.8 && coverage >= 0.8 ? "Congratulations 🎉 Good Job" :
    accuracy < 0.8 && coverage >= 0.8 ? "Almost there – great effort!" :
    "You surely can do better!"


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
        accuracy >= 0.8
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
            ref={modalRef}
            id="gameover-modal"
            className={`bg-zinc-900/80 backdrop-blur-sm border border-opacity-10 ${modalBorderColor}`}
        >
            <ModalHeader><div className="text-center text-lg font-semibold mb-2">
                {headlinetext}
                </div>  
            </ModalHeader>
            <ModalBody>

            <div className="flex flex-row items-center justify-center gap-6">
                <div className="flex flex-col text-sm space-y-1">
                    
                    <div className="inline-block px-3 py-1 rounded-md bg-sky-800/20 text-zinc-100 text-md font-medium">
                        <span className="opacity-70">Time:</span> <span className="font-semibold">{fmt(elapsed)}</span>
                    </div>
                </div>

                <div className="inline-block px-3 py-1 rounded-md bg-emerald-500/20 text-emerald-300 text-sm font-medium">
                    {mapName ?? "World"}🌍
                </div>
            </div>

            <Divider className={`my-4 h-px bg-gradient-to-r ${dividerColor}`}/>

            {/* MODAL BODY */}
            <div className="flex flex-row items-center justify-center">
                {/* BODY LEFT SIDE -> Coverage */}
                <div className="flex flex-col gap-3 flex-1 items-center justify-center">
                    <span className="text-md font-semibold">
                            Coverage {Math.round(coverage * 100)}%
                            </span>
                    <MiniCoverageMap
                        features={features}
                        mapName={mapName}
                        completedNameSet={completedNameSet}
                        width={180}
                        height={112}
                        />
                    <p className="mt-1 font-thin text-xs opacity-70">Completed {completedCount}/{queueTotal}</p>
                </div>
                {/* BODY RIGHT SIDE -> Accuracy */}
                <div className="flex flex-col gap-3 flex-1 items-center justify-center">
                    
                        <div>
                            <span className="text-md font-semibold">Accuracy</span> <span className="font-semibold">{correct} / {total}</span>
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
                                strokeDashoffset={`${2 * Math.PI * 36 * (1 - accuracy)}`}
                            />
                            </svg>
                            <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold">
                            {(accuracy * 100).toFixed(0)}%
                            </span>
                        </div>
                        
                    </div>
                    <div className="gap-4 flex flex-row">
                            <span className="text-emerald-400">✅ {correct}</span>
                            <span className="text-rose-400">❌ {total - correct}</span>
                    </div>
                </div>
            </div>




                <Divider className={`my-4 h-px bg-gradient-to-r ${dividerColor}`}/>
                
                <p className="text-center text-sm mt-2 opacity-80">{reasonText}</p>

            </ModalBody>
            <ModalFooter>
                <div className="flex flex-row justify-between items-center gap-3">
                    {/* 🔽 The share button sits OUTSIDE the card so it’s not captured */}
                    
                    <ShareImageButton
                    targetRef={modalRef}
                    preset="x"             // or "linkedin" | "square" | "story" | "auto"
                    title="GeoCV — my score!"
                    text={`I scored ${correct}/${total} (${Math.round(accuracy*100)}%) on ${mapName} in ${fmt(elapsed)}. Can you beat me?`}
                    url={window.location.origin}
                    bg="#0b1220"
                    pixelRatio={2}
                    className="no-export"
                    />
                    
                    <div className="flex gap-2">
                        <Button variant="bordered" size="sm" radius="lg" color="danger" onPress={onClose}>Close</Button>
                        <Button color="primary" size="sm" radius="lg" onPress={onRetry}>Retry</Button>
                    </div>

                </div>
            </ModalFooter>
        </ModalContent>
        </Modal>
    );
}
