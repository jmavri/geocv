// src/components/GameFeedbackOverlay.jsx
import { useEffect, useState } from "react";
import { subscribe, getState } from "../game/state.js";

export default function GameFeedbackOverlay({ className = "" }) {
    const s0 = getState();
    const [flash, setFlash] = useState(s0.flash);
    const [seq,   setSeq]   = useState(s0.flashSeq || 0);

    useEffect(() => {
        const unsub = subscribe((s) => {
        if (s.flash !== flash) setFlash(s.flash);
        if ((s.flashSeq || 0) !== seq) setSeq(s.flashSeq || 0);
        });
        return () => unsub();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [flash, seq]);

    if (!flash) return null;

    const ok    = flash === "correct";
    const ring  = ok ? "ring-emerald-400/60 text-emerald-300" : "ring-rose-400/60 text-rose-300";
    const glow  = ok ? "0 0 80px rgba(16,185,129,.35)"        : "0 0 80px rgba(244,63,94,.35)";

    return (
        <div className={`pointer-events-none absolute inset-0 flex items-center justify-center ${className}`}>
        <div
            key={`fx-${seq}`}
            className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-full 
                        bg-black/40 ring-2 ${ring}
                        animate-[gg-flash_1900ms_cubic-bezier(0.2,0.9,0.2,1)_both]`}
            style={{ boxShadow: glow }}
        >
            <span className="text-4xl">{ok ? "✓" : "✕"}</span>
        </div>
        </div>
    );
}
