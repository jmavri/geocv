// src/services/cv/orchestrator.js
import { subscribeCamera, getCameraState } from "../camera/manager.js";
import { subscribe, getState } from "../../game/state.js";
import { startCV, stopCV, getCVState } from "./manager.js";
import { startMappingBridge, stopMappingBridge } from "./gestureBridge.mapping.js";

let running = false;
let unsubCam = null;
let unsubGame = null;

function refresh() {
    
    // Bedingungen
    const camOn = getCameraState().status === "granted";
    

    // CV schalten
    const cvOn = getCVState().status === "on";
    if (camOn && !cvOn) {
        startCV().catch(() => {});
    }
    if (!camOn && cvOn) {
        stopCV();
    }

    // Mapping schalten (nur wenn CV & Spiel laufen)
    if (camOn) {
        startMappingBridge();
    } else {
        stopMappingBridge();
    }
}

export function startCvOrchestrator() {
    console.log("orchestrator started")
    if (running) return () => {};
    running = true;
    unsubCam = subscribeCamera(() => refresh());
    unsubGame = subscribe(() => refresh());
    // initial
    refresh();
    return stopCvOrchestrator;
}

export function stopCvOrchestrator() {
    if (!running) return;
    running = false;
    unsubCam?.(); unsubCam = null;
    unsubGame?.(); unsubGame = null;
    stopMappingBridge();
    stopCV();
}
