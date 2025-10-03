// src/game/logic.js
import * as d3 from "d3"; // für geoArea
import {
    getState,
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



/** Guess auswerten (hit vom Hit-Test) */
/* export function handleGuess(
    hit,
    { wrongTimePenalty = 5, rightScore = 1, repick = true, pickOptions } = {}
    ) {
    console.count("handleGuess")
    const s = getState();
    if (s.phase !== "running" || !s.targetCountry) return;


    // HELPER
    const targetName = (s.targetCountry.properties?.name ?? s.targetCountry.id ?? "").toString();
    const pickedName = (hit?.properties?.name ?? hit?.id ?? "").toString();

    const correct = !!hit && isSameCountry(hit, s.targetCountry);

    // Zeit, die bis zum Guess vergangen ist (fürs Log)
    const DUR = s.round?.duration ?? 60;
    const timeTaken = Math.max(0, DUR - Math.floor(s.timeLeft ?? 0));

    if (correct) {
        flashFeedback("correct");
        addScore(rightScore);
        
        recordGuess({ targetName, pickedName, correct: true, timedOut: false, timeTaken, });


        // Nächstes Ziel + Timer neu setzen (1 Minute pro Land)
        if (repick) {
             // Queue mode: advance to next in the prebuilt list (no duplicates, progress++)
            if (s.round?.mode === "queue") {
                if (advanceQueue()) {
                    const ns = getState();
                        const next = ns.round.queue[ns.round.idx];
                        if (next) {
                            setTargetCountry(next);
                            setTimeLeft(DUR);
                            const ahead = ns.round.queue.slice(ns.round.idx + 1, ns.round.idx + 7);
                            preloadFlags(ahead, 6);
                        }
                        } else {
                        // queue finished — end the round (or keep last target; your call)
                        // if you have an endRound() or setPhase('gameover'), call it here.
                        }
                } else {
                // Endless mode: keep current behavior (random pick; duplicates allowed)
                const next = pickTarget(pickOptions);
                if (next) {
                setTargetCountry(next);
                setTimeLeft(DUR);
                }
            }
            }
            return true;
        } else {
            flashFeedback("wrong");
            setStreak(0);

            recordGuess({ targetName, pickedName, correct: false, timedOut: false, timeTaken });

            setTimeLeft(Math.max(0, (s.timeLeft ?? 0) - wrongTimePenalty));
            return false;
        }
}
 */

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
        endGame("completed");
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
                endGame("completed")
            }
            } else {
                endGame("completed");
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