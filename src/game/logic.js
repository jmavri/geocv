// src/game/logic.js
// Ziel-Management, Rundenstart, Guess-Auswertung.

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
} from "./state.js";
import { TIMER, TARGETCFG } from "./config.js";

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
export function startRound({ duration = TIMER.ROUND_SECONDS, pickOptions } = {}) {

    console.log("Starting Round...");
    
    if (!FEATURES.length) return false;
    const target = pickTarget(pickOptions);
    
    if (!target) return false;
    setTargetCountry(target)
    start({ duration })
    return true;
}

/** Guess auswerten (hit vom Hit-Test) */
export function handleGuess(
    hit,
    { wrongTimePenalty = 5, rightScore = 1, repick = true, pickOptions } = {}
    ) {
    console.count("handleGuess")
    const s = getState();
    if (s.phase !== "running" || !s.targetCountry) return;

    // Helfer
    const targetName = (s.targetCountry.properties?.name ?? s.targetCountry.id ?? "").toString();
    const pickedName = (hit?.properties?.name ?? hit?.id ?? "").toString();
    const correct = !!hit && isSameCountry(hit, s.targetCountry);

    // Zeit, die bis zum Guess vergangen ist (fürs Log)
    const DUR = s.round?.duration ?? 60;
    const timeTaken = Math.max(0, DUR - Math.floor(s.timeLeft ?? 0));

    if (correct) {
        flashFeedback("correct");
        addScore(rightScore);
        

        // History/Stats
        recordGuess({
        targetName,
        pickedName,
        correct: true,
        timedOut: false,
        timeTaken,
        });

        // Nächstes Ziel + Timer neu setzen (1 Minute pro Land)
        if (repick) {
        const next = pickTarget(pickOptions);
        if (next) {
            setTargetCountry(next);
            setTimeLeft(DUR); // Reset auf Rundendauer
        }
        }
        return true;
    } else {
        flashFeedback("wrong");
        setStreak(0);

        // History/Stats
        recordGuess({
        targetName,
        pickedName,
        correct: false,
        timedOut: false,
        timeTaken,
        });

        // Zeitstrafe (niemals < 0)
        setTimeLeft(Math.max(0, (s.timeLeft ?? 0) - wrongTimePenalty));
        return false;
    }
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
