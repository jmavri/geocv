import { useEffect, useState } from "react";
import { onGesture, getLastGesture } from "./gestureBus.js";

export function useGesture(name, initial = null) {
    const [g, setG] = useState(() => getLastGesture(name) ?? initial);
    useEffect(() => onGesture(name, setG), [name]);
    return g; // z.B. { active, strength, norm, edge, _ts, _name }
}

export function useGestures(names = []) {
    const init = () => Object.fromEntries(names.map(n => [n, getLastGesture(n) ?? null]));
    const [all, setAll] = useState(init);
    useEffect(() => {
        const unsubs = names.map(n => onGesture(n, v => setAll(s => ({ ...s, [n]: v }))));
        return () => unsubs.forEach(u => u && u());
    }, [names]);
    return all; // z.B. { pinch: {...}, fingerDir: {...} }
}
