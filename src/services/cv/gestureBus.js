// src/cv/gestureBus.js

const listeners = new Map();
const last = new Map();

export function onGesture(name, fn) {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(fn);
    return () => listeners.get(name)?.delete(fn);
}

export function onAny(fn) {
    return onGesture("*", fn);
}

export function emitGesture(name, payload) {
    const prev = last.get(name);
    let edge = null;

    // edge detection for boolean "active"
    if (typeof payload?.active === "boolean") {
        const was = !!prev?.active;
        const now = !!payload?.active;
        if (!was && now) edge = "rise";
        else if (was && !now) edge = "fall";
    }

    const enriched = { ...payload, edge, _ts: performance.now(), _name: name };
    last.set(name, enriched);

    listeners.get(name)?.forEach(fn => fn(enriched));
    listeners.get("*")?.forEach(fn => fn(enriched));
}

export function getLastGesture(name) {
    return last.get(name) ?? null;
}