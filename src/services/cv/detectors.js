// src/services/cv/detectors.js

// Indices
const IDX = {
    THUMB_TIP: 4, INDEX_TIP: 8,
    INDEX_MCP: 5, PINKY_MCP: 17,
    // Finger bases & tips (für open/closed)
    MIDDLE_TIP: 12, RING_TIP: 16, PINKY_TIP: 20,
    MIDDLE_PIP: 10, RING_PIP: 14, PINKY_PIP: 18,
    INDEX_PIP: 6, THUMB_IP: 3,
};


function dist(a, b) {
    const dx = a.x - b.x, dy = a.y - b.y, dz = (a.z || 0) - (b.z || 0);
    return Math.hypot(dx, dy, dz);
}

function clamp(v, lo, hi){ return Math.min(hi, Math.max(lo, v)); }

function pinchFromLandmarks(lms, { threshold=0.35, lo=0.20, hi=0.50 } = {}) {
    const dTips = dist(lms[IDX.THUMB_TIP], lms[IDX.INDEX_TIP]);
    const handW = dist(lms[IDX.INDEX_MCP], lms[IDX.PINKY_MCP]) || 1e-6;
    const norm = dTips / handW;
    const active = norm < threshold;
    const t = (hi - norm) / (hi - lo);
    const strength = clamp(t, 0, 1);
    return { active, norm, strength };
}

function fingerDirFromLandmarks(lms, { deadzone=0.12, mirrorX=true } = {}) {
    const base = lms[IDX.INDEX_MCP], tip = lms[IDX.INDEX_TIP];
    let vx = tip.x - base.x;
    let vy = tip.y - base.y; // y nach unten positiv
    if (mirrorX) vx = -vx;
    const mag = Math.hypot(vx, vy) || 1e-6;
    let nx = vx / mag, ny = vy / mag;

    // Deadzone (kleine Bewegungen = 0)
    const active = mag > deadzone;
    if (!active) { nx = 0; ny = 0; }
    return { active, vx: nx, vy: ny, mag };
}

// Sehr einfache Finger-Extended-Heuristik: Tip ist „über“ PIP (in Bild-y nach oben => kleiner)
function isExtended(tip, pip, { tol=0.01 } = {}) {
    return (tip.y + tol) < pip.y;
}

// Offene Hand / Faust über gezählte, gestreckte Finger
function opennessFromLandmarks(lms) {
    let count = 0;
    if (isExtended(lms[IDX.INDEX_TIP],  lms[IDX.INDEX_PIP]))  count++;
    if (isExtended(lms[IDX.MIDDLE_TIP], lms[IDX.MIDDLE_PIP])) count++;
    if (isExtended(lms[IDX.RING_TIP],   lms[IDX.RING_PIP]))   count++;
    if (isExtended(lms[IDX.PINKY_TIP],  lms[IDX.PINKY_PIP]))  count++;
    // Daumen grob: Spitze links/rechts der IP in x (optional, weglassen für Stabilität)
    // if (Math.abs(lms[IDX.THUMB_TIP].x - lms[IDX.THUMB_IP].x) > 0.02) count++;

    const openHand = count >= 4;   // sehr offen
    const fist     = count <= 1;   // Faust
    return { openHand, fist, count };
}

function cursorFromLandmarks(lms, { mirrorXForLogic = true } = {}) {
    if (!Array.isArray(lms) || lms.length < 21) return { active:false, x:0.5, y:0.5, conf:0 };
    const tip = lms[IDX.INDEX_TIP];
    let x = tip.x;           // 0..1 (links→rechts im Rohbild)
    const y = tip.y;         // 0..1 (oben→unten)
    // Für die STEUERLOGIK wollen wir „rechts“ auch rechts:
    if (mirrorXForLogic) x = 1 - x;
    return { active: true, x, y, conf: 1 };
}

// Haupteinstieg: mehrere Gesten pro Frame berechnen
export function runDetectors(lms, { mirrorX=true } = {}) {
    if (!Array.isArray(lms) || lms.length < 21) return {};
    const pinch = pinchFromLandmarks(lms);
    const fingerDir = fingerDirFromLandmarks(lms, { mirrorX });
    const open = opennessFromLandmarks(lms);
    const cursor = cursorFromLandmarks(lms, {mirrorXForLogic: mirrorX});

    return {
        pinch,                       // { active, norm, strength }
        fingerDir,                   // { active, vx, vy, mag }
        openHand: { active: open.openHand, count: open.count },
        fist:     { active: open.fist,     count: open.count },
        cursor,
    };
}