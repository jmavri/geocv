import { useEffect, useState, useMemo } from "react";
import { subscribe } from "../game/state.js";
import { useGesture } from "../services/cv/useGesture";

export default function DebugPanel({ className = "" }) {
    const [snap, setSnap] = useState(null);

    const pinch = useGesture("pinch") || { active:false, strength:0, norm:1 };
    const fingerDir = useGesture("fingerDir") || { active:false, vx:0, vy:0, mag:0 };
    const openHand  = useGesture("openHand")  || { active:false, count:0 };
    const fist      = useGesture("fist")      || { active:false, count:0 };

    useEffect(() => {
        const unsub = subscribe(setSnap);
        return () => unsub();
    }, []);

    if (!snap) return null;

    const { input, cv, debug } = snap;
    const bgClass = useMemo(() => {
        if (debug?.flash === "ok") return "bg-emerald-500/15 ring-1 ring-emerald-400/40";
        if (debug?.flash === "bad") return "bg-rose-500/15 ring-1 ring-rose-400/40";
        return "bg-white/5";
    }, [debug?.flash]);

    return (
        <section
            id="debug"
            className={`relative rounded-xl border border-white/10 p-3 min-h-0 flex flex-col gap-2 ${bgClass} ${className}`}
            >
            <div className="flex items-center justify-between shrink-0">
                <div className="text-sm font-medium">Debug</div>
                <div className="text-[10px] opacity-60">live events</div>
            </div>

            {/* Toast-Stack */}
            <div className="relative min-h-[40px]">
                <div className="absolute inset-0 pointer-events-none flex flex-col gap-2">
                {debug.toasts.map((t) => (
                    <div
                    key={t.id}
                    className="self-start inline-flex items-center gap-2 rounded-md bg-white/10 px-2 py-1 text-xs shadow-sm
                                backdrop-blur-sm ring-1 ring-white/10 transition-all"
                    >
                    <span className="text-base leading-none">{t.icon}</span>
                    <span className="opacity-90">{t.label}</span>
                    <span className="ml-2 text-[9px] opacity-50">{new Date(t.ts).toLocaleTimeString()}</span>
                    </div>
                ))}
                {debug.toasts.length === 0 && (
                    <div className="self-start text-[11px] opacity-50"></div>
                )}
                </div>
        </div>
    </section>
    );
}
