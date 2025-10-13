// src/game/loop.js
// Neuer rAF-Loop: steuert den AIM-CURSOR (nicht mehr die Karte).

import {
    getState,
    nudgeAim,
    tick,
    consumePin,
    moveAimAndPan
} from "./state.js";

import { INPUT } from "./config.js";

import { getSettings, subscribe as onTuneChange } from "../tuning/settings.js";

let rafId = null;
let running = false;
let lastT = 0;

let TUNE = getSettings();
onTuneChange((s) => { TUNE = s; });

// Tuning
let SPEED_AIM_PX_PER_FRAME = INPUT.AIM_SPEED_PX_PER_FRAME;
const EDGE_MARGIN = INPUT.EDGE_MARGIN_PX;

const BASE = Number(INPUT?.AIM_SPEED_PX_PER_SEC) || 600;
const MIN  = Number(INPUT?.AIM_SPEED_MIN)       || 120;
const MAX  = Number(INPUT?.AIM_SPEED_MAX)       || 900;
const EXP  = Number(INPUT?.AIM_ZOOM_EXP)        || 1;



// optionales Callback für Enter/Pin
let onPinCallback = null;

/**
 * Startet den Loop.
 * @param {{ onPin?: () => void, speed?: number }} opts
 */
export function startLoop(opts = {}) {
    if (running) return;
    onPinCallback = opts.onPin || null;
    if (typeof opts.speed === "number") TUNE.AIM_SPEED_PX_PER_SEC = opts.speed;

    running = true;
    lastT = performance.now();
    rafId = requestAnimationFrame(step);
}

export function stopLoop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
}

// Laufzeit-tuning (optional)
export function setLoopTuning({ speed } = {}) {
    if (typeof speed === "number") SPEED_AIM_PX_PER_FRAME = speed;
}

function step(now) {
    if (!running) return;

    const state = getState();

    // Timer nur in 'running' ticken
    const dt = (now - lastT) / 1000;
    lastT = now;

    if (state.phase === "running") tick(dt);

    // INPUT -> AIM/PAN (mit Edge-Panning)
    const { vx, vy, precise } = state.input;
    if (vx !== 0 || vy !== 0) {
        // BASE SPEED
        const z = Math.max(1, state.zoom.factor || 1);
        let speed = INPUT.AIM_SPEED_PX_PER_SEC / Math.pow(z, INPUT.AIM_ZOOM_EXP)
        // CLAMP + PRESICION MODE
        speed = Math.min(INPUT.AIM_SPEED_MAX, Math.max(INPUT.AIM_SPEED_MIN, speed));
        if (precise) speed *= INPUT.PRECISION_FACTOR;

        const dx = vx * speed * dt;
        const dy = vy * speed * dt;
        if (dx !== 0 || dy !== 0) {
            moveAimAndPan(dx, dy, EDGE_MARGIN);
        }
    }


    // Pin-Edge-Trigger
    if (consumePin()) {
        try { onPinCallback && onPinCallback(); } catch (e) { console.error(e); }
    }

    rafId = requestAnimationFrame(step);
}
