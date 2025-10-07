import { useEffect, useState } from "react";
import { getState, subscribe, getElapsedSec } from "../game/state.js";

import { StopwatchIcon } from "../assets/icons/icons.jsx";

// I: HeroUI
import {Select, SelectSection, SelectItem} from "@heroui/select";

import { GlobeIcon } from "../assets/icons/icons.jsx";
import { MAPSETS } from "../constants/mapsets.js";

function fmt(sec) {
    const s = Math.max(0, Math.floor(sec ?? 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export default function MapOverlay({
    mapset,
    onSelectMapset,
    onInstructions,
    }) {
    const [snap, setSnap] = useState(getState());
    useEffect(() => subscribe(setSnap), []);

    const [phase, setPhase] = useState(() => getState().phase);
    useEffect(() => subscribe(s => setPhase(s.phase)), []);
    const hidePicker = phase === "running" || phase === "paused";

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

        {/* bottom-right map selector */}
        { !hidePicker && (
        <div className="absolute bottom-2 right-2 z-20 pointer-events-auto">
            <div className="rounded-lg border border-white/10 bg-black/30 backdrop-blur px-2 py-1">
            <Select
                id="mapset"
                aria-label="Dataset"
                startContent={<GlobeIcon className="h-4 w-4" />}
                items={MAPSETS}
                selectedKeys={[mapset.id]}
                disallowEmptySelection
                size="sm"
                color="default"
                onSelectionChange={(keys) => {
                const id = Array.from(keys)[0];
                onSelectMapset?.(id);
                }}
                variant="flat"
                radius="md"
                className="w-40 sm:w-48 md:w-56"
                classNames={{
                base: "text-white",
                label: "text-white/60",
                trigger:
                    "bg-black/30 border border-white/5 data-[hover=true]:bg-white/10 " +
                    "!data-[focus=true]:ring-1 !data-[focus=true]:ring-sky-400/40",
                value: "!text-white text-medium",
                listbox: "text-white",
                popoverContent: "bg-slate-900 border border-white/10",
                }}
            >
                {(item) => (
                <SelectItem
                    key={item.id}
                    className="text-white data-[hover=true]:bg-white/10"
                >
                    {item.label}
                </SelectItem>
                )}
            </Select>
            </div>
        </div>
        )}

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
