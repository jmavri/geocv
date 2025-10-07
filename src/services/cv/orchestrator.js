// src/services/cv/orchestrator.js
import { subscribeCamera, getCameraState, startCamera } from "../camera/manager.js";
import { subscribe, getState } from "../../game/state.js";
import { startCV, stopCV, getCVState, subscribeCV } from "./manager.js";
import { startMappingBridge, stopMappingBridge } from "./gestureBridge.mapping.js";

// DEBUG
import { cvlog } from "../../utils/cvDebug.js";
const log = cvlog('ORCH')

let desired = false;
let op = Promise.resolve();
let started = false;
let unsubs = [];
// DEBUG

let running = false;
let unsubCam = null;
let unsubGame = null;

function refresh() {
    log("refresh →", { desired, cam: getCameraState().status, cv: getCVState().status });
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
        log("refresh with camon true, startMappingBridge ✓", { cam: getCameraState().status, cv: getCVState().status });
        startMappingBridge();
    } else {
        log("refresh with camon false, stopMappingBridge ✓", { cam: getCameraState().status, cv: getCVState().status });
        stopMappingBridge();
    }
}

/* function refresh() {
    op = op.then(async () => {
      const cam = getCameraState().status;   // 'idle'|'prompt'|'granted'|'denied'|'error'
      const cv  = getCVState().status;       // 'off'|'starting'|'on'|'error'
  
      log('refresh →', { desired, cam, cv });
  
      if (desired) {
        if (cam !== 'granted') { log('startCamera()'); await startCamera().catch(e=>log('startCamera error', e)); }
        if (getCameraState().status === 'granted' && cv !== 'on') { log('startCV()'); await startCV().catch(e=>log('startCV error', e)); }
      } else {
        if (cv !== 'off') { log('stopCV()'); await stopCV().catch(e=>log('stopCV error', e)); }
        if (getCameraState().status === 'granted') { log('stopCamera()'); await stopCamera().catch(e=>log('stopCamera error', e)); }
      }
  
      log('refresh ✓', { cam: getCameraState().status, cv: getCVState().status });
    }).catch(e => log('refresh chain error', e));
  
    return op;
  } */

export function startCvOrchestrator() {
    log("startCvOrchestrator()");
    if (running) return () => {};
    running = true;
    unsubCam = subscribeCamera(() => refresh());
    unsubGame = subscribe(() => refresh());
    // initial
    refresh();
    return stopCvOrchestrator;
}

/* export function startCvOrchestrator() {
    desired = true;
    if (!started) {
        started = true;
        log('orchestrator started');
        unsubs.push(subscribeCamera(() => log('camera state →', getCameraState().status)));
        unsubs.push(subscribeCV(() => log('cv state →', getCVState().status)));
    }
    return refresh();
} */



export function stopCvOrchestrator() {
    log("stopCvOrchestrator()");
    if (!running) return;
    running = false;
    unsubCam?.(); unsubCam = null;
    unsubGame?.(); unsubGame = null;
    stopMappingBridge();
    stopCV();
}

/* export function stopCvOrchestrator() {
    desired = false;
    log('orchestrator stopping (desired=false)');
    return refresh();
  } */
