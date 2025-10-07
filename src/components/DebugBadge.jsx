// src/components/DebugBadge.jsx
import { useEffect, useState } from "react";
import { subscribe, getState } from "../game/state";
import { DEBUG } from "../game/state";

export default function DebugBadge() {
    const [s, setS] = useState(getState());
    useEffect(() => subscribe(setS), []);
    const qTotal = (s.round?.queue?.length ?? 0) || (s.round?.total ?? 0);
    const completed = Object.keys(s.completed || {}).length;

    if ( DEBUG ) return (
        <div className="fixed bottom-2 right-2 z-50 rounded bg-emerald-500/50  text-[10px] px-2 py-1 text-white font-mono">
            <div>map: {s.round?.mapName || "-"}</div>
            <div>idx/total: {s.round?.idx ?? 0}/{qTotal}</div>
            <div>completed: {completed}</div>
            <div>phase: {s.phase}</div>
        </div>
    );
}
