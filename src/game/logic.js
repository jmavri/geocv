// src/game/logic.js
import * as d3 from "d3"; // für geoArea
import {
    getState,
    setState,
    setTargetCountry,
    start,
    addScore,
    incStreak,
    setStreak,
    setTimeLeft,
    flashFeedback,
    recordGuess,
    setQueue,
    setRoundMode,
    advanceQueue,
    resetCompleted,
    isCompleted,
    addCompleted,
    endGame
} from "./state.js";
import { TIMER, TARGETCFG } from "./config.js";
import { preloadFlags } from "../flags/preload.js";

import { DEBUG } from "./state.js";

let FEATURES = [];

/** Vom Map-Loader aufrufen, sobald Features da sind */
export function setWorldFeatures(features) {
    FEATURES = Array.isArray(features) ? features : [];
}

/** Kandidatenliste bauen (Mini-Inseln raus, Antarktis raus) */
function buildCandidates({
    excludeSmall = TARGETCFG.EXCLUDE_SMALL,
    excludeAntarctica = TARGETCFG.EXCLUDE_ANTARCTICA,
    minArea = TARGETCFG.MIN_AREA_SR, // ~Heuristik auf d3.geoArea (Steradiant)
    } = {}) {
    return FEATURES.filter((f) => {
        if (!f) return false;
        if (excludeAntarctica) {
        const n = f.properties?.name?.toLowerCase?.();
        if (n === "antarctica") return false;
        }
        if (excludeSmall) {
        try {
            const a = d3.geoArea(f); // 0..4π
            if (a < minArea) return false;
        } catch {}
        }
        return true;
    });
}

/** Zufallsziel wählen */
export function pickTarget(pickOptions = {}) {
    const cand = buildCandidates(pickOptions);
    if (!cand.length) return null;
    const i = Math.floor(Math.random() * cand.length);
    return cand[i];
}

/** Runde starten: Ziel setzen + Timer starten */
/* export function startRound({ duration = TIMER.ROUND_SECONDS, pickOptions } = {}) {

    console.log("Starting Round...");
    
    if (!FEATURES.length) return false;
    const target = pickTarget(pickOptions);
    
    if (!target) return false;
    setTargetCountry(target)
    start({ duration })
    return true;
} */


export function startRound({ duration = TIMER.ROUND_SECONDS, pickOptions, mode = 'endless', seed = null, mapName } = {}) {
    if (mode === 'queue') {
        setRoundMode('queue');
        resetCompleted();
        
        const s0 = getState();
        s0.round.mapName = mapName ?? s0.round.mapName ?? "World";

        const currentMap = s0.round.mapName;
        const needsNewQueue = !s0.round.queue.length || s0.round.queueMapName !== currentMap;

        const { round } = getState();
        if (!round.queue.length) {
            if (needsNewQueue) {
                const q = buildTargetQueue({ pickOptions, seed });       
                setQueue(q, { mapName: currentMap });
                preloadFlags(q, 10);
            }

        // // ✅ set total queue length here
        // const s = getState();
        // s.round.total = q.length;
        // s.round.idx = 0;
        }

        const target = getState().round.queue[getState().round.idx];
        if (!target) return false;
        setTargetCountry(target);
    } else {
        resetCompleted();
        const s0 = getState();
        s0.round.mapName = mapName ?? s0.round.mapName ?? "World";
        const target = pickTarget(pickOptions);
        if (!target) return false;
        setTargetCountry(target);

        // endless mode doesn’t really have a fixed total
        const s = getState();
        s.round.total = 0;
        s.round.idx = 0;
    }

    start({ duration });
    return true;
}

export function finalizeGame(reason = "completed") {
    const s = getState();
    if (s.phase === "gameover" || s.phase === "idle") return;

    // Freeze timeLeft once (cheap + local)
    if (s.phase === "running") {
        const now = performance.now();
        const dt = Math.max(0, ((now - (s.lastUpdateTs || now)) / 1000));
        s.timeLeft = Math.max(0, (s.timeLeft || 0) - dt);
        s.lastUpdateTs = now;
    }

    const endedAtMs = Date.now();
    const r = s.round || {};
    const startedAtMs   = r.startedAtMs || endedAtMs;
    const pausedAtMs    = r.pausedAtMs || null;
    const pausedTotalMs = r.pausedTotalMs || 0;
    const pausedNowMs   = pausedAtMs ? (endedAtMs - pausedAtMs) : 0;
    const elapsedMs     = Math.max(0, endedAtMs - startedAtMs - pausedTotalMs - pausedNowMs);

    const guesses = Array.isArray(s.guesses) ? s.guesses : [];
    const total = guesses.length;
    const correct = guesses.filter(g => g?.correct).length;
    const accuracy = total ? correct / total : 0;

    let longestStreak = 0, cur = 0;
    for (const g of guesses) { cur = g?.correct ? cur + 1 : 0; longestStreak = Math.max(longestStreak, cur); }

    const times = guesses.filter(g => g?.correct && Number.isFinite(g.timeTaken)).map(g => g.timeTaken);
    const avgTimePerCorrect = times.length ? (times.reduce((a,b)=>a+b,0) / times.length) : 0;

    const completedCount = Object.keys(s.completed || {}).length;
    const queueTotal     = r.total || (r.queue?.length ?? 0) || 0;
    const coverage       = queueTotal > 0 ? completedCount / queueTotal : 0;

    const session = {
        reason,
        mode: r.mode || "queue",
        seed: r.seed ?? null,
        mapName: r.mapName ?? "World",
        startedAtMs,
        endedAtMs,
        elapsedMs,
        score: s.score || 0,
        stats: { correct, total, accuracy, longestStreak, avgTimePerCorrect, completedCount, queueTotal, coverage },
        guesses,
        targetAtEnd: s.targetCountry || null,
    };

    const history = Array.isArray(s.sessionHistory) ? s.sessionHistory : [];
    setState({
        lastSession: session,
        sessionHistory: [session, ...history].slice(0, 20),
        phase: "gameover",
        round: { ...s.round, pausedAtMs: null },
        timeLeft: s.timeLeft,
        lastUpdateTs: s.lastUpdateTs,
    });
}

export function endGameNew(reason = "completed") {

    const s0 = getState()

    if (s0.phase === "gameover" || s0.phase === "idle") return;

    if (s0.phase === "running") {
        const now = performance.now();
        const dt = Math.max(0, ((now - (s0.lastUpdateTs || now)) / 1000));
        s0.timeLeft = Math.max(0, (s0.timeLeft || 0) - dt);
        s0.lastUpdateTs = now;
    }
}

export function handleGuess(
    hit,
    { rightScore = 1, repick = true, pickOptions } = {}
    ) {
    const s = getState();
    if (s.phase !== "running" || !s.targetCountry) return false;

    // Ignore if not clicking on a country feature
    const pickedName = hit?.properties?.name ?? hit?.id;
    if (!pickedName) return false;

    const targetName = s.targetCountry.properties?.name ?? s.targetCountry.id;
    const correct = isSameCountry(hit, s.targetCountry);

    // No duplicates: ignore if this country is already completed
    if (isCompleted(pickedName)) return false;

    const DUR = s.round?.duration ?? 60;
    const timeTaken = Math.max(0, DUR - Math.floor(s.timeLeft ?? 0));

    if (correct) {
    // Feedback + score
    flashFeedback("correct");
    addScore(rightScore);
    setStreak((s.stats?.streak ?? 0) + 1);
    
    // History
    recordGuess({
        targetName: String(targetName),
        pickedName: String(pickedName),
        correct: true,
        timedOut: false,
        timeTaken,
    });

    // Mark completed so it can’t be hit again
    addCompleted(String(targetName));

    const nsAfter = getState();
    const completedCountNow = Object.keys(nsAfter.completed || {}).length;
    const queueTotalNow = nsAfter.round?.total || 0;
    if (queueTotalNow > 0 && completedCountNow >= queueTotalNow) {
        finalizeGame("completed");
        return true; // stop here; no repick
    }

        if (repick) {
        if (s.round?.mode === "queue") {
            // advance to next in prebuilt queue
            if (advanceQueue()) {
            const ns = getState();
            const next = ns.round.queue[ns.round.idx];
            if (next) {
                setTargetCountry(next);
                setTimeLeft(DUR); // reset timer for next country
            } else {
                finalizeGame("completed")
            }
            } else {
                finalizeGame("completed");
            }
        } else {
            // endless mode: pick a fresh random target
            const next = pickTarget(pickOptions);
            if (next) {
            setTargetCountry(next);
            setTimeLeft(DUR);
            }
        }
        }
        return true;
    }

  // Wrong guess (but still on a country):
  // No time penalty; just reset streak and log the miss
    flashFeedback("wrong");
    setStreak(0);
    recordGuess({
        targetName: String(targetName),
        pickedName: String(pickedName),
        correct: false,
        timedOut: false,
        timeTaken,
    });

    return false;
}



/** Ländervergleich robust über id, fallback auf name */

function featureName(f){
    return (f?.properties?.name ?? f?.id ?? "").toString();
}

function isSameCountry(a, b) {
    if (a === b) return true;
    if (a?.id != null && b?.id != null) return a.id === b.id;
    const an = featureName(a).toLowerCase();
    const bn = featureName(b).toLowerCase?.();
    return !!an && !!bn && an === bn;
}

/** Für HUD-Anzeige */
export function getDisplayName(f) {
    return f?.properties?.name ?? String(f?.id ?? "—");
}

/** Optional: Ziel überspringen */
export function skipTarget(pickOptions) {
    const next = pickTarget(pickOptions);
    if (next) setTargetCountry(next);
}

export function isWorldReady() {
    return FEATURES.length > 0;
}

function makeRng(seed) {
    // small fast PRNG; if no seed, falls back to time-based variability
    let t = (seed >>> 0) || (Date.now() & 0xffffffff);
    return () => {
        t += 0x6D2B79F5 | 0;
        let r = Math.imul(t ^ (t >>> 15), 1 | t);
        r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
        return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
}
function shuffleInPlace(arr, rng = Math.random) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

/** Build a no-duplicate queue from current FEATURES (already filtered to map/continent) */
export function buildTargetQueue({ pickOptions = {}, seed = null, sort = null } = {}) {
    const cand = buildCandidates(pickOptions); // already filters tiny/Antarctica
    // dedupe by name (or use feature.id if you prefer)
    const byName = new Map();
    for (const f of cand) {
        const name = f?.properties?.name;
        if (name && !byName.has(name)) byName.set(name, f);
    }
    let list = Array.from(byName.values());

    if (sort === 'name') {
        list.sort((a,b) => (a.properties.name || '').localeCompare(b.properties.name || ''));
    } else if (sort === 'area-desc') {
        // requires d3.geoArea; wrap in try/catch
        list.sort((a,b) => {
        try { return d3.geoArea(b) - d3.geoArea(a); } catch { return 0; }
        });
    } else {
        // default: shuffle (seeded if provided)
        const rng = seed != null ? makeRng(seed) : Math.random;
        shuffleInPlace(list, rng);
    }
    return list;
}