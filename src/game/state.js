// src/game/state.js
import { ZOOMCFG, FEEDBACK, INPUT } from "./config";

const listeners = new Set();

const initialState = () => ({
    phase: 'idle',      // 'idle' | 'running' | 'paused' | 'gameover'
    timeLeft: 60,
    stats: { correct: 0, total: 0, streak: 0 },
    guesses: [],
    round: { duration: 60, mode: 'endless', queue: [], idx: 0, total: 0 },

    score: 0,
    targetCountry: null,

    completed: {}, map : {},

    // Map-Movement
    pan: {x:0, y:0},
    
    // Aim-Clamping
    canvas: {width: 900, height: 540},

    // Aim-Cursor
    aim:{x:0, y:0},

    // Zoom-Factor
    zoom: {factor: ZOOMCFG.RESET_FACTOR, min: ZOOMCFG.MIN, max: ZOOMCFG.MAX, step: ZOOMCFG.STEP},

    // Input
    input: {vx: 0, vy: 0, pin: false, precise: false},
    lastUpdateTs: 0,

    // Guess-Feedback
    flash: null,
    flashSeq: 0,

    // CV
    cv: { 
        pinch: { active: false, strength: 0, norm: 1 },
        fingerDir: { active: false, vx:0, vy:0, mag:0},
        openHand: { active: false, count:0},
        fist: { active: true, count:0}
    },
    debug: { flash: null, feed: [], toasts: [] },

});

let state = initialState();
let flashTimer = null;
let lastFlashKind = null;
let lastFlashTs = 0;

// GENERAL START

function makeSnapshot() {
    return typeof structuredClone === "function"
    ? structuredClone(state)
    : JSON.parse(JSON.stringify(state));
}

function emit() {
    const snap = makeSnapshot()
    for (const fn of listeners) fn(snap);
}

export function subscribe(fn) {
    listeners.add(fn);
    fn(state);
    return () => listeners.delete(fn);
}

// GENERAL END



// STATE HANDLING START

export function getState() {
    return state;
}

export function setState(partial) {
    state = { ...state, ...partial };
    emit();
}

// STATE HANDLING END


// ----- Convenience Mutators -----
export function setPhase(phase) {
    state.phase = phase;
    emit();
}

export function setTargetCountry(feature) {
    state.targetCountry = feature;
    emit();
}

// PAN START

export function setPan(x, y) {
    state.pan.x = x;
    state.pan.y = y;
    clampPanToBounds()
    emit();
}
export function nudgePan(dx, dy) {
    state.pan.x += dx;
    state.pan.y += dy;
    clampPanToBounds()
    emit();
}

function clampPanToBounds() {
    const { width, height } = state.canvas || { width: 0, height: 0 };
    const z = state.zoom?.factor ?? 1;

    // Wie weit der Inhalt gegenüber der View „größer“ ist:
    // Bei z=1 => 0 (kein Pan), bei z>1 => wächst linear.
    const maxX = Math.max(0, Math.floor((width  * (z - 1)) / 2));
    const maxY = Math.max(0, Math.floor((height * (z - 1)) / 2));

    state.pan.x = Math.max(-maxX, Math.min(maxX, state.pan.x));
    state.pan.y = Math.max(-maxY, Math.min(maxY, state.pan.y));
}

// PAN END

// NEW: Canvas-Dimensionen (für Aim-Clamping)
export function setCanvasDims(width, height) {
    state.canvas.width = width;
    state.canvas.height = height;
    // Aim sicherheitshalber einklemmen
    clampAimToCanvas();
    clampPanToBounds();
    emit();
}

// AIM START

export function setAim(x, y) {
    state.aim.x = x;
    state.aim.y = y;
    clampAimToCanvas();
    emit();
}
export function nudgeAim(dx, dy) {
    state.aim.x += dx;
    state.aim.y += dy;
    clampAimToCanvas();
    emit();
}

function clampAimToCanvas() {
    const halfW = state.canvas.width / 2;
    const halfH = state.canvas.height / 2;
    if (!isFinite(halfW) || !isFinite(halfH)) return;
    state.aim.x = Math.max(-halfW, Math.min(halfW, state.aim.x));
    state.aim.y = Math.max(-halfH, Math.min(halfH, state.aim.y));
}

// AIM END

// COMPLETED START

export function resetCompleted() {
    state.completed = {};
    emit();
}

export function addCompleted(name) {
    if (!name) return;
    state.completed[name] = true;
    emit();
}

export function isCompleted(name) {
    return !!(name && state.completed[name]);
}

export function getCompletedNames() {
    return Object.keys(state.completed);
}

// COMPLETED END


// ZOOM START

export function setZoomFactor(f) {
    const { min, max } = state.zoom;
    state.zoom.factor = Math.max(min, Math.min(max, f));
    clampPanToBounds();
    emit();
}
export function zoomBy(delta) {
    setZoomFactor(state.zoom.factor + delta);
}

// ZOOM END

// INPUT START

export function setInput(partial = {}) {
    const vx = partial.vx ?? state.input.vx;
    const vy = partial.vy ?? state.input.vy;
    const pinVal = partial.pin ?? state.input.pin;
    const precise = partial.precise ?? state.input.precise;

    state.input.vx = vx;
    state.input.vy = vy;
    state.input.pin = pinVal;
    state.input.precise = precise
    emit();
}

// INPUT END

// Edge-Trigger
export function consumePin() {
    if (state.input.pin) {
        state.input.pin = false;
        emit();
        return true;
    }
    return false;
}

export function addScore(delta) {
    state.score += delta;
    emit();
}

export function setStreak(val) {
    state.stats.streak = val;
    emit();
}

export function incStreak() {
    state.stats.streak += 1;
    emit();
}

// ROUND INIT START

export function setRoundDuration(sec=60){
    state.round.duration = Math.max(5, sec);
    emit();
}

export function setRoundMode(mode="endless") {
    state.round.mode = mode; 
    emit();
}

export function setQueue(list) {
    state.round.queue = Array.isArray(list) ? list : [];
    state.round.idx = 0;
    state.round.total = state.round.queue.length;
    emit();
}

export function advanceQueue() {
    if (state.round.idx + 1 < state.round.queue.length) {
        state.round.idx++;
        emit();
        return true;
    }
    // queue finished ⇒ end round (or loop; your choice)
    state.phase = 'gameover';
    emit();
    return false;
}

export function getProgress() {
    const { idx, total } = state.round;
    return { current: Math.min(idx + 1, total), total };
}

// ROUND INIT END

export function recordGuess({ targetName, pickedName, correct, timedOut=false, timeTaken=0 }){
    const entry = {
        id: (crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)),
        ts: Date.now(),
        targetName, pickedName, correct: !!correct, timedOut: !!timedOut, timeTaken
    };
    state.guesses.unshift(entry);
    state.guesses = state.guesses.slice(0, 200); // capped
    state.stats.total += 1;
    if (correct) {
        state.stats.correct += 1;
        state.stats.streak += 1;
    } else {
        state.stats.streak = 0;
    }
    emit();
}

// TIMER START

export function setTimeLeft(seconds) {
    state.timeLeft = Math.max(0, seconds);
    emit();
}


export function tick(dt) {
    if (state.phase !== "running") return;
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.timeLeft === 0) {
        state.phase = "gameover";
    }
    emit();
}

// TIMER END


// ------ High-level helpers ------
export function start({ duration = 60 } = {}) {
    state.phase = "running";
    state.timeLeft = duration;
    state.lastUpdateTs = performance.now();
    emit();
}

export function pause() {
    if (state.phase === "running") {
        state.phase = "paused";
        emit();
    }
}

export function resume() {
    if (state.phase === "paused") {
        state.phase = "running";
        state.lastUpdateTs = performance.now();
        emit();
    }
}

export function reset({ duration = 60 } = {}) {
    const t = initialState();
    t.timeLeft = duration;
    // Ziel behalten; Zoom & Canvas-Dims behalten; Aim zurück auf Mitte
    t.targetCountry = state.targetCountry;
    t.zoom = state.zoom;
    t.canvas = state.canvas;
    state = t;
    emit();
}

export function moveAimAndPan(dx, dy, edge = INPUT.EDGE_MARGIN_PX) {
    const w = state.canvas.width || 0;
    const h = state.canvas.height || 0;
    const halfW = w / 2;
    const halfH = h / 2;

    // Safe-Zone (Aim darf sich frei bewegen); darüber hinaus → Pan
    const maxX = Math.max(0, halfW - edge);
    const maxY = Math.max(0, halfH - edge);

    let ax = state.aim.x + dx;
    let ay = state.aim.y + dy;

    let overflowX = 0;
    let overflowY = 0;

    if (ax >  maxX) { overflowX = ax -  maxX; ax =  maxX; }
    if (ax < -maxX) { overflowX = ax +  maxX; ax = -maxX; }
    if (ay >  maxY) { overflowY = ay -  maxY; ay =  maxY; }
    if (ay < -maxY) { overflowY = ay +  maxY; ay = -maxY; }

    state.aim.x = ax;
    state.aim.y = ay;

    if (overflowX || overflowY) {
        // Überschuss in Pan umleiten (Pixel → Pixel)
        state.pan.x -= overflowX;
        state.pan.y -= overflowY;
        clampPanToBounds();
    }

    // Safety: niemals außerhalb der Canvas (volle Clamp)
    clampAimToCanvas();
    emit();
}


// FEEDBACK START

export function flashFeedback(kind, durationMs = 2000) {
    // optional: Doppel-Trigger innerhalb von 150ms ignorieren
    const now = performance.now();
    if (kind && lastFlashKind === kind && (now - lastFlashTs) < 150) {
        return;
    }
    lastFlashKind = kind;
    lastFlashTs = now;

    if (flashTimer) {
        clearTimeout(flashTimer);
        flashTimer = null;
    }
    
    if (kind) {
        state.flash = kind;                 // 'correct' | 'wrong'
        state.flashSeq = (state.flashSeq || 0) + 1;  // << NEU: genau 1x je neuem Flash
        emit();

        flashTimer = setTimeout(() => {
            state.flash = null;               // UI wieder ausblenden
        emit();
        flashTimer = null;
        }, durationMs);
    } else {
        // explizites Löschen (falls gebraucht)
        state.flash = null;
        emit();
    }
}

// FEEDBACK END


// CV LIVE DATA START

export function setCvPinch(partial = {}) {
    state.cv.pinch = { ...state.cv.pinch, ...partial };
    emit();
}

export function setCvFingerDir(partial = {}) {
    state.cv.fingerDir = { ...state.cv.fingerDir, ...partial };
    emit();
}
export function setCvOpenHand(partial = {}) {
    state.cv.openHand = { ...state.cv.openHand, ...partial };
    emit();
}
export function setCvFist(partial = {}) {
    state.cv.fist = { ...state.cv.fist, ...partial };
    emit();
}

// CV LIVE DATA START


// DEBUG PANEL START

let dbgFlashTimer = null;
export function flashDebug(kind = "ok", ms = 800) {
    state.debug.flash = kind; // "ok" | "bad" | null
    emit();
    if (dbgFlashTimer) clearTimeout(dbgFlashTimer);
    dbgFlashTimer = setTimeout(() => {
        state.debug.flash = null;
        emit();
        dbgFlashTimer = null;
    }, ms);
}

export function pushDebugEvent(event = {}) {
    const entry = {
        id:
        (globalThis.crypto && crypto.randomUUID?.()) ||
        Math.random().toString(36).slice(2),
        ts: Date.now(),
        icon: event.icon ?? "ℹ️",
        label: event.label ?? "Event",
        data: event.data ?? null,
    };
    state.debug.feed = [entry, ...state.debug.feed].slice(0, 12);
    emit();
}

export function pushToast(event = {}, ttl = 1200) {
    const id =
        (globalThis.crypto && crypto.randomUUID?.()) ||
        Math.random().toString(36).slice(2);
    const entry = {
        id,
        ts: Date.now(),
        icon: event.icon ?? "ℹ️",
        label: event.label ?? "Event",
    };
    state.debug.toasts = [entry, ...state.debug.toasts].slice(0, 6);
    emit();

    // auto-remove
    setTimeout(() => {
        const i = state.debug.toasts.findIndex(t => t.id === id);
        if (i !== -1) {
        state.debug.toasts.splice(i, 1);
        emit();
        }
    }, ttl);
}

// DEBUG PANEL END