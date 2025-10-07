// src/game/state.js
import { ZOOMCFG, FEEDBACK, INPUT } from "./config";
import { featureKey } from "../geo/featureKey";

const listeners = new Set();

const initialState = () => ({
    phase: 'idle',      // 'idle' | 'running' | 'paused' | 'gameover'
    timeLeft: 60,
    stats: { correct: 0, total: 0, streak: 0 },
    guesses: [],
    round: { duration: 60, mode: 'endless', queue: [], idx: 0, total: 0, startedAtMs: null, pausedAtMs: null, pausedTotalMs: 0, mapName: null,},

    score: 0,
    targetCountry: null,
    currentFeatures: [],
    featureKeyByName: {},

    completed: {},
    map : {},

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
let version = 0;

// DEBUG FLAG
export const  DEBUG = true;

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
// l72: SMTH is causing an useEffect loop -> Maximum update depth exceeded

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

export function setTargetAndIndex(candidate, idx) {
    state.round = state.round || {};
    state.round.idx = idx;
    state.targetCountry = candidate || null;
    emit(); // internal; not exported separately
}
  
  export function setTarget(candidate) {
    state.targetCountry = candidate || null;
    emit();
}

export function setCurrentFeatures(input) {

    const arr = Array.isArray(input) ? input : (input?.features ?? []);
    const prev = state.currentFeatures || [];
    
    if (prev === arr) return;
    if (prev.length === arr.length && prev.length > 0) return;
    state.currentFeatures = arr;
    state.featureKeyByName = buildNameIndex(arr);
    emit();
    }

function buildNameIndex(features) {
        const idx = {};
        for (const f of (features || [])) {
        const name = f?.properties?.name;
        const key  = featureKey(f);
        if (name && key) idx[String(name).toLowerCase()] = key;
    }
    return idx;
}

function toKey(input) {
    if (!input) return "";
    if (typeof input === "object") return featureKey(input);
    // string: try name→key first; otherwise assume it’s already a key
    const name = String(input).toLowerCase();
    return state.featureKeyByName?.[name] || input;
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

export function setMapName(name) {
    state.round.mapName = name || null;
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
    // DEBUG
    if (DEBUG) {
        console.groupCollapsed("%c[completed]+", "color:#22c55e");
        console.log("added:", name);
        console.log("size:", Object.keys(state.completed).length);
        console.groupEnd();
    }
    // DEBUG
    emit();
}

/* export function addCompleted(input) {
    const key = toKey(input);
    return markCompletedByKey(key);
} */

export function isCompleted(name) {
    return !!(name && state.completed[name]);
}

/* export function isCompleted(input) {
    const key = toKey(input);
    return !!state.completed?.[key];
} */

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

export function setQueue(list, { mapName } = {}) {
    state.round.queue = Array.isArray(list) ? list : [];
    state.round.idx = 0;
    state.round.total = state.round.queue.length;
    state.round.queueMapName = mapName || state.round.mapName || null;
    // DEBUG
    if (DEBUG) {
        console.groupCollapsed("%c[queue:set]", "color:#a78bfa");
        console.log("map:", state.round.queueMapName);
        console.log("total:", state.round.total);
        console.groupEnd();
    }
    // DEBUG
    emit();
}

export function advanceQueue() {
    if (state.round.idx + 1 < state.round.queue.length) {
        state.round.idx++;
        // DEBUG
        if (DEBUG) {
        console.groupCollapsed("%c[queue:advance]", "color:#38bdf8");
        console.log("before idx:", state.round.idx, "total:", state.round.total);
        console.groupEnd();
        }
        // DEBUG
        emit();
        return true;
    }
    // queue finished ⇒ end round (or loop; your choice)
    state.phase = 'gameover';
    emit();
    return false;
}

export function clearQueue() {
    state.round.queue = [];
    state.round.idx = 0;
    state.round.total = 0;
    state.round.queueMapName = null;
    emit();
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

  
  export function markCompletedByKey(key) {
    if (!key) return false;
    if (!state.completed) state.completed = {};
    if (state.completed[key]) return false;
    state.completed[key] = true;
    emit();
    return true;
  }
  
  export function markCompletedFeature(feature) {
    return markCompletedByKey(featureKey(feature));
  }

// TIMER START

export function setTimeLeft(seconds) {
    state.timeLeft = Math.max(0, seconds);
    emit();
}


export function tick(dt) {
    if (state.phase !== "running") return;
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    emit();
}

export function getElapsedMs(now = Datenow()) {
    const r = state.round || {};
    if (!r.startedAtMs) return 0;
    const pausedNowMs = r.pausedAtMs ? ( now - r.pausedAtMs) : 0;
    return Math.max(0, now - r.startedAtMs - (r.pausedTotalMs || 0) - pausedNowMs);
}

export function getElapsedSec(now = Date.now()) {
    return Math.floor(getElapsedMs(now) / 1000);
}

// TIMER END


// ------ High-level helpers  Start ------

export function start({ duration = 60 } = {}) {
    state.phase = "running";
    state.timeLeft = duration;
    state.lastUpdateTs = performance.now();
    state.round.startedAtMs = Date.now();
    state.round.pausedAtMs = null;
    state.round.pausedTotalMs = 0;
    state.round.idx = 0;
    state.completed = {};
    emit();
}

export function pause() {
    if (state.phase === "running") {
        state.phase = "paused";
        // mark when we entered pause (for elapsed calculation)
        if (!state.round.pausedAtMs) state.round.pausedAtMs = Date.now();
        emit();
    }
}

export function resume() {
    if (state.phase === "paused") {
        state.phase = "running";

        // add the time we spent paused
        if (state.round.pausedAtMs) {
        state.round.pausedTotalMs += Date.now() - state.round.pausedAtMs;
        state.round.pausedAtMs = null;
        }
        // keep the countdown accurate from now on
        state.lastUpdateTs = performance.now();
        emit();
    }
}

export function reset({ duration = 60 } = {}) {
    const prev = state;
    const t = initialState();
    
    t.timeLeft = duration;
    
    // keep view
    t.targetCountry = prev.targetCountry;
    t.zoom = prev.zoom;
    t.canvas = prev.canvas;
    t.currentFeatures = state.currentFeatures;
    
    // clear stopwatch ledger
    t.round.startedAtMs = null;
    t.round.pausedAtMs = null;
    t.round.pausedTotalMs = 0;
    
    t.round.mapName = prev.round?.mapName ?? prev.lastSession?.mapName ?? t.round.mapName;
    
    state = t;
    emit();
}

export function end({ keepView = true}) {
    const { zoom, canvas, lastSession, sessionHistory, settings, round, currentFeatures } = state;

    // Hard reset
    state = initialState();

    if (keepView) {
        state.zoom = zoom;
        state.canvas = canvas;
    }
    state.lastSession = lastSession;
    state.sessionHistory = sessionHistory;

    if (settings) state.settings = settings;

    state.currentFeatures = currentFeatures;
    state.round.mapName = round?.mapName ?? lastSession?.mapName ?? state.round.mapName;

    state.phase = "idle";
    emit();
}

export function endGame(reason = "completed") {
    // if already ended/idle, ignore
    if (state.phase === "gameover" || state.phase === "idle") return;

    // 1) Freeze the per-country countdown (so UI shows an accurate final value)
    if (state.phase === "running") {
        const now = performance.now();
        const dt = Math.max(0, ((now - (state.lastUpdateTs || now)) / 1000));
        state.timeLeft = Math.max(0, (state.timeLeft || 0) - dt);
        state.lastUpdateTs = now;
    }

    // 2) Stamp end time & compute elapsed (stopwatch)
    const endedAtMs = Date.now();
    const r = state.round || {};
    const startedAtMs   = r.startedAtMs || endedAtMs;
    const pausedAtMs    = r.pausedAtMs || null;
    const pausedTotalMs = r.pausedTotalMs || 0;
    const pausedNowMs   = pausedAtMs ? (endedAtMs - pausedAtMs) : 0;
    const elapsedMs     = Math.max(0, endedAtMs - startedAtMs - pausedTotalMs - pausedNowMs);

    // END TIMER HERE PLS

    // 3) Final stats
    const correct = state.stats?.correct ?? 0;
    const total   = state.stats?.total ?? 0;
    const accuracy = total > 0 ? correct / total : 0;

    // longest streak from guess timeline (contiguous corrects)
    const guesses = Array.isArray(state.guesses) ? state.guesses : [];
    let longestStreak = 0, cur = 0;
    for (const g of guesses) {
        if (g?.correct) { cur += 1; longestStreak = Math.max(longestStreak, cur); }
        else { cur = 0; }
    }

    // average time per correct (from your recordGuess timeTaken field)
    const times = guesses.filter(g => g?.correct && Number.isFinite(g.timeTaken)).map(g => g.timeTaken);
    const avgTimePerCorrect = times.length ? (times.reduce((a,b)=>a+b,0) / times.length) : 0;

    // coverage (queue mode)
    const completedCount = Object.keys(state.completed || {}).length;
    const queueTotal     = state.round?.total || 0;
    const coverage       = queueTotal > 0 ? completedCount / queueTotal : 0;

    // DEBUG
    if (DEBUG) {
    const completedFromState = Object.keys(state.completed || {});
    const guesses = Array.isArray(state.guesses) ? state.guesses : [];
    // const completedFromGuesses = Array.from(new Set(
    //     guesses.filter(g => g?.correct).map(g => canonName(g?.targetName || g?.pickedName)).filter(Boolean)
    // ));
    console.groupCollapsed("%c[endGame]", "color:#ef4444");
    console.log("reason:", reason);
    console.log("map:", state.round?.mapName, "queueMap:", state.round?.queueMapName);
    console.log("queueTotal:", (state.round?.queue?.length ?? 0) || (state.round?.total ?? 0));
    console.log("completed(state):", completedFromState.length, completedFromState.slice(0,5));
    //console.log("completed(guesses):", completedFromGuesses.length, completedFromGuesses.slice(0,5));
    console.log("idx:", state.round?.idx);
    console.groupEnd();
    }
    // DEBUG

    // 4) Session summary object (for modal / history)
    const session = {
        reason,                // "completed" | "timeout" | "quit" | "error"
        mode: state.round?.mode || "queue",
        seed: state.round?.seed ?? null,
        mapName: state.round?.mapName ?? "World",
        startedAtMs,
        endedAtMs,
        elapsedMs,
        score: state.score || 0,
        stats: {
        correct, total, accuracy,
        longestStreak,
        avgTimePerCorrect,
        completedCount, queueTotal, coverage,
        },
        // keep a lightweight copy of guesses for review (optional)
        guesses,
        // current map/context (optional hook points)
        targetAtEnd: state.targetCountry || null,
    };

    // 5) Persist “last result” + rolling history (initialize on first use)
    state.lastSession = session;
    if (!Array.isArray(state.sessionHistory)) state.sessionHistory = [];
    state.sessionHistory.unshift(session);
    if (state.sessionHistory.length > 20) state.sessionHistory.length = 20;

    // 6) Flip phase to gameover; stop accepting input
    state.phase = "gameover";

    // (optional) clear pause marker so future elapsed calc is stable
    state.round.pausedAtMs = null;

    emit();
}

// ------ High-level helpers  End ------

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