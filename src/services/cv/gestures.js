// src/cv/gestures.js

const IDX = {
    THUMB_TIP: 4,
    INDEX_TIP: 8,
    INDEX_MCP: 5,
    PINKY_MCP: 17,
};

function dist(a, b) {
    const dx = (a.x - b.x), dy = (a.y - b.y), dz = (a.z - b.z);
    return Math.hypot(dx, dy, dz || 0);
}

/**
 * landmarks: Array von 21 Punkten (MediaPipe NormalizedLandmark)
 * returns: { active: boolean, norm: number, strength: 0..1 }
 */
export function pinchFromLandmarks(landmarks, opts = {}) {
    if (!Array.isArray(landmarks) || landmarks.length < 21) {
        return { active: false, norm: 1, strength: 0 };
    }
    const {
        threshold = 0.35,   // kleiner = strenger
        lo = 0.20,          // Mapping-Bereich für strength
        hi = 0.50,
    } = opts;

    const dTips = dist(landmarks[IDX.THUMB_TIP], landmarks[IDX.INDEX_TIP]);
    const handWidth = dist(landmarks[IDX.INDEX_MCP], landmarks[IDX.PINKY_MCP]) || 1e-6;
    const norm = dTips / handWidth; // normalisiert

    const active = norm < threshold;

    // strength 0..1: 1 bei sehr nah (<= lo), 0 bei weit (>= hi)
    const t = (hi - norm) / (hi - lo);
    const strength = Math.max(0, Math.min(1, t));

    return { active, norm, strength };
}

