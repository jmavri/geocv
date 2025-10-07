// src/services/camera/manager.js
const listeners = new Set();

const CAM_OK_KEY = "geocv:camGranted";

// DEBUG
import { cvlog } from "../../utils/cvDebug";
const log = cvlog('CAM'), vlog = cvlog('VID');

export function wasCameraGrantedBefore() {
    try { return localStorage.getItem(CAM_OK_KEY) === "true"; } catch { return false; }
}
function markCameraGranted() {
    try { localStorage.setItem(CAM_OK_KEY, "true"); } catch {}
}

let state = {
    status: "idle",           // idle | prompt | granted | denied | error
    stream: null,             // MediaStream | null
    constraints: { video: { facingMode: "user" } },
    error: null,              // Error | null
};

let _startPromise = null;

function emit() {
  // schneller Clone reicht hier
    const snap = { ...state };
    for (const fn of listeners) fn(snap);
}

export function subscribeCamera(fn) {
    listeners.add(fn);
    fn({ ...state });          // initial snapshot
    return () => listeners.delete(fn);
}

export function getCameraState() {
    return { ...state };
}

export function setCameraConstraints(next) {
    state.constraints = next ? { ...next } : { video: { facingMode: "user" } };
    emit();
}

// intern: Tracks stoppen
function _stopStream() {
    if (state.stream) {
        try { state.stream.getTracks().forEach(t => t.stop()); } catch {}
        state.stream = null;
    }
}

export async function startCamera() {
    if (_startPromise) return _startPromise;      // Guard gegen Doppelstart
    if (state.stream && state.status === "granted") return state.stream;

    _stopStream();                                // evtl. alten Stream schließen
    state.status = "prompt";
    state.error = null;
    emit();

    _startPromise = navigator.mediaDevices.getUserMedia(state.constraints)
        .then((stream) => {
        state.stream = stream;
        state.status = "granted";
        markCameraGranted();
        emit();
        return stream;
        })
        .catch((err) => {
        const name = err?.name || "";
        state.error = err;
        state.status = (name === "NotAllowedError" || name === "SecurityError") ? "denied" : "error";
        emit();
        throw err;
        })
        .finally(() => {
        _startPromise = null;
        });

    return _startPromise;
}

/* export async function startCamera() {
    log('startCamera()');
    // ... before getUserMedia
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        state.stream = stream;
        state.status = 'granted'; emit();
        log('getUserMedia ✓ stream tracks:', stream.getVideoTracks().map(t=>t.label));
        return true;
    } catch (e) {
        state.status = (e?.name === 'NotAllowedError') ? 'denied' : 'error'; emit();
        log('getUserMedia ✗', e);
        throw e;
    }
    } */

/* export function stopCamera() {
    _stopStream();
    state.status = "idle";
    state.error  = null;
    emit();
} */

export function stopCamera() {
    log('stopCamera()');
    try { state.stream?.getTracks().forEach(t => t.stop()); } catch {}
    state.stream = null;
    state.status = 'idle'; emit();
    return true;
  }

// Hilfsfunktion: Stream an <video> hängen (+ play versuchen)
export async function attachToVideo(videoEl) {
    if (!videoEl) return;
    const { stream } = state;
    videoEl.srcObject = stream || null;
    if (stream) {
        try { await videoEl.play?.(); } catch {}
    }
}

/* export async function attachToVideo(videoEl) {
    if (!videoEl) return;
    vlog('attachToVideo()', { readyState: videoEl.readyState });
    videoEl.srcObject = state.stream || null;
    if (state.stream) {
      videoEl.muted = true; videoEl.playsInline = true;
      try { await videoEl.play?.(); } catch {}
      const onReady = () => vlog('video ready ✓', { w: videoEl.videoWidth, h: videoEl.videoHeight, rs: videoEl.readyState });
      if (videoEl.videoWidth > 0) onReady();
      else {
        videoEl.addEventListener('loadeddata', onReady, { once: true });
        videoEl.addEventListener('playing', onReady, { once: true });
      }
    }
  } */
