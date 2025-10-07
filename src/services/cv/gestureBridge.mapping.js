// src/services/cv/gestureBridge.mapping.js
import { onGesture } from "./gestureBus";
import { setInput, getState, pushToast } from "../../game/state.js";

// DEBUG
import { cvlog } from "../../utils/cvDebug.js";
const log = cvlog('GEST');

let unsubs = [];
let enabled = true;

// Anti-Spam
const OPEN_COOLDOWN_MS = 900;
let lastOpenTs = 0;

// ---- Tuning (feel free to tweak) ----
const DEADZONE     = 0.12;   // kleine Zitterbewegungen ignorieren
const HYSTERESIS   = 0.02;   // Margin, um nicht sofort wieder zu „fallen“
const EMA_ALPHA    = 0.25;   // Glättung (0..1)
const THROTTLE_MS  = 50;     // ~20 Hz Update
const PRECISE_SCALE= 0.35;   // wenn input.precise aktiv

// ---- internal state ----
let emaVx = 0, emaVy = 0;
let lastSent = 0;
let wasActive = false;

export function startMappingBridge() {
    stopMappingBridge();

    
    // ---- Tuning ----
    const DEAD_R = 0.06;   // Deadzone (Radius um die Bildmitte)
    const BASE_GAIN= 1.0;
    const EMA_A  = 0.35;   // Glättung
    const MAX_PX_PER_SEC = 300; // bei zoom=1
    const STEP_MS = 50;    // ~20 Hz
    let ex = 0, ey = 0;    // EMA der normierten Abweichung
    let lastT = performance.now();

    unsubs.push(onGesture("cursor", (g) => {
        
        const now = performance.now();
        if (!g?.active) {
            ex += EMA_A * (0 - ex);
            ey += EMA_A * (0 - ey);
            } else {
            // LOGIK spiegeln, damit rechts auch rechts ist (dein Overlay spiegelt schon visuell)
            const dxN = (g.x - 0.5);
            const dyN = (g.y - 0.5);
            const r   = Math.hypot(dxN, dyN);
            const k   = (r > DEAD_R) ? 1 : 0; // Deadzone
            ex += EMA_A * ((dxN * k) - ex);
            ey += EMA_A * ((dyN * k) - ey);
            }

            // Throttle Ausgabe
            if (now - lastT < STEP_MS) return;
            lastT = now;

            // Zoom-sensitiv: stärkerer Zoom ⇒ kleineres vx/vy
            const z = getState().zoom?.factor ?? 1;
            let vx = ex * BASE_GAIN / Math.max(1, z);
            let vy = ey * BASE_GAIN / Math.max(1, z);

            // Präzise-Modus respektieren
            if (getState().input?.precise) {
            vx *= PRECISE_SCALE; vy *= PRECISE_SCALE;
            }

            // clamp und setzen
            vx = Math.max(-1, Math.min(1, vx));
            vy = Math.max(-1, Math.min(1, vy));
            setInput({ vx, vy });
            log('cursor -> input',{ vx: +vx.toFixed(2), vy: +vy.toFixed(2) });
    }));



    /* unsubs.push(onGesture("cursor", (g) => {
        const now = performance.now();

        if (!g?.active) {
        ex += EMA_A * (0 - ex);
        ey += EMA_A * (0 - ey);
        } else {
        // Logik: NICHT spiegeln (Overlay rechnet 1 - x selbst)
        const dxN = (g.x - 0.5);
        const dyN = (g.y - 0.5);
        const r   = Math.hypot(dxN, dyN);
        const k   = (r > DEAD_R) ? 1 : 0;
        ex += EMA_A * ((dxN * k) - ex);
        ey += EMA_A * ((dyN * k) - ey);
        }

        if (now - lastT < STEP_MS) return;
        lastT = now;

        const z = getState().zoom?.factor ?? 1;
        const pxPerStep = (MAX_PX_PER_SEC * (STEP_MS / 1000)) / Math.max(1, z);

        const dxPx = ex * pxPerStep;
        const dyPx = ey * pxPerStep;

        moveAimAndPan(dxPx, dyPx); // ← bewegt Aim + ggf. Pan
        setInput({ vx: 0, vy: 0 }); // Keyboard-Vektor neutralisieren
    })); */

  // Open Hand -> Guess (wie Enter)
    unsubs.push(onGesture("openHand", (g) => {
        
        if (!enabled) return;
        if (g.edge !== "rise") return;                 // nur Übergang 0 -> 1
        const now = performance.now();
        if (now - lastOpenTs < OPEN_COOLDOWN_MS) return;  // Cooldown

        const { phase } = getState();
        if (phase !== "running") return;               // nur im laufenden Spiel

        lastOpenTs = now;

        // entspricht deinem Enter/Pin-Input
        setInput({ pin: true });

        // kleines visuelles Feedback
        //pushToast({ icon: "🖐️", label: "Guess" }, 800);
    }));

    unsubs.push(onGesture("fingerDir", (g) => {
        return;
        if (!enabled) return;

        // Deadzone + Hysterese
        const dzEnter = DEADZONE;
        const dzLeave = Math.max(0, DEADZONE - HYSTERESIS);
        const mag = g.mag ?? 0;

        const nowActive = mag > (wasActive ? dzLeave : dzEnter);
        wasActive = nowActive;

        // Zielwerte (normiert), Richtung bereits gespiegelt im Detector
        let tx = 0, ty = 0;
        if (nowActive) {
        tx = (g.vx ?? 0) * mag;
        ty = (g.vy ?? 0) * mag;

        // Zoom-sensitiv: bei starkem Zoom langsamer
        const z = getState().zoom?.factor ?? 1;
        const gain = 1 / Math.max(1, z);        // z>=1 → <=1
        tx *= gain;
        ty *= gain;

        // „Präzise“-Modus aus dem Game-Input respektieren (Shift etc.)
        if (getState().input?.precise) {
            tx *= PRECISE_SCALE;
            ty *= PRECISE_SCALE;
        }
        }

        // EMA-Glättung (auch Richtung 0,0 wenn inaktiv)
        emaVx = emaVx + EMA_ALPHA * (tx - emaVx);
        emaVy = emaVy + EMA_ALPHA * (ty - emaVy);

        // Throttle Updates
        const t = performance.now();
        if (t - lastSent >= THROTTLE_MS) {
        lastSent = t;
        // clamp als Sicherheit
        const vx = Math.max(-1, Math.min(1, emaVx));
        const vy = Math.max(-1, Math.min(1, emaVy));
        setInput({ vx, vy });
        }
    }));


}

export function stopMappingBridge() {
    unsubs.forEach((u) => u && u());
    unsubs = [];
}

export function setMappingEnabled(v) { enabled = !!v; }
export function isMappingEnabled() { return enabled; }