// src/tuning/settings.js

const PREFIX = "geocv:tune";

export const DEFAULTS = {
    AIM_SPEED_PX_PER_SEC: 260,

    GAIN_X: 1.0,
    GAIN_Y: 1.0,
    EXP: 1.0,
    DEADZONE: 0.02,
    SMOOTH_ALPHA: 0.25,

    PIN_DWELL_MS: 120,
    PIN_COOLDOWN_MS: 250,
};

let cache = null;
const listeners = new Set();

function readLS(key, fallback) {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw == null) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
}

// Build cache from LS + defaults
export function loadSettings() {
    const next = {};
    for (const k of Object.keys(DEFAULTS)) {
        next[k] = readLS(k, DEFAULTS[k]);
    }
    cache = next;
    return cache;
}

// Public read API
export function getSettings() {
    if (!cache) loadSettings();
    return cache;
}

export function get(key) {
    if (!cache) loadSettings();
    return key in cache ? cache[key] : DEFAULTS[key];
}

// Write + notify (used by your modal)
export function set(key, value) {
    localStorage.setItem(PREFIX + key, String(value));
    // keep cache in sync
    if (!cache) cache = { ...DEFAULTS };
    cache[key] = value;
    notify();
}

export function resetToDefaults() {
    for (const k of Object.keys(DEFAULTS)) {
        localStorage.removeItem(PREFIX + k);
    }
    loadSettings();
    notify();
}

// Subscribe to changes (e.g., loop/bridges can refresh their copy)
export function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

function notify() {
    for (const fn of listeners) try { fn(getSettings()); } catch {}
    // also a DOM event if you prefer
    window.dispatchEvent(new CustomEvent("geocv:tune:changed", { detail: getSettings() }));
}