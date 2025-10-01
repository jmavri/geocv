// src/services/cv/gestureBridge.mapping.js
import { onGesture } from "./gestureBus";
import { setInput, getState, pushToast } from "../../game/state";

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