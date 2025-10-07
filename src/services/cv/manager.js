// src/services/cv/manager.js
import { getCameraState } from "../camera/manager.js";
import { createHandController } from "./controller.js";
import { runDetectors } from "./detectors.js";
import { emitGesture } from "./gestureBus.js";
import { ENABLED_GESTURES } from "./gestures.config.js";

// DEBUG
import { cvlog } from "../../utils/cvDebug.js";
const log = cvlog('CV'), vlog = cvlog('VID');


const listeners = new Set();

let state = {
    status: "off",   // off | starting | on | error
    mirrorX: false,
    error: null,
};

let _controller = null;
let _video = null;          // hidden <video> nur für CV
let _startPromise = null;

const isEnabled = (n) =>
    !ENABLED_GESTURES
    || ENABLED_GESTURES.has?.(n)
    || (typeof ENABLED_GESTURES === "object" && !!ENABLED_GESTURES[n]);

function emit() {
    const snap = { ...state };
    for (const fn of listeners) fn(snap);
}

export function subscribeCV(fn) {
    listeners.add(fn);
    fn({ ...state });
    return () => listeners.delete(fn);
}

export function getCVState() {
    return { ...state };
}

export function setCVMirrorX(v) {
    state.mirrorX = !!v;
    emit();
}

function ensureHiddenVideo() {
    if (_video) return _video;
    const v = document.createElement("video");
    vlog('ensureHiddenVideo() created');
    v.muted = true;
    v.playsInline = true;
    v.autoplay = true;
    v.style.position = "fixed";
    v.style.top = "-10000px";
    v.style.left = "-10000px";
    document.body.appendChild(v);
    _video = v;
    return v;
}

function waitForVideoReady(video, timeoutMs = 3000) {
    vlog('waitForVideoReady()…', { rs: video.readyState });
    return new Promise((res, rej) => {
      if (video.readyState >= 2 && video.videoWidth) return res();
      const on = () => { video.removeEventListener('loadeddata', on); video.removeEventListener('playing', on); vlog('first frame ✓', { w: video.videoWidth, h: video.videoHeight }); res(); };
      const to = setTimeout(() => { vlog('first frame ✗ timeout'); rej(new Error('video not ready')); }, timeoutMs);
      video.addEventListener('loadeddata', on, { once:true });
      video.addEventListener('playing', on, { once:true });
    });
  }

export async function startCV() {
    if (_startPromise) return _startPromise;
    if (state.status === "on") return true;
    
    const { stream } = getCameraState();
    if (!stream) throw new Error("CV start failed: no camera stream (call startCamera() first).");

    state.status = "starting"; state.error = null; emit();
    
    _startPromise = (async () => {
        // 1) hidden video an Stream hängen
        const v = ensureHiddenVideo();
        v.srcObject = stream;
        try { await v.play(); } catch {}

        // 2) Controller (lazy)
        if (!_controller) {
        _controller = createHandController({
            onFrame: (lms) => {
            const out = runDetectors(lms, { mirrorX: state.mirrorX });
            for (const [name, payload] of Object.entries(out)) {
                if (isEnabled(name)) {
                emitGesture(name, payload);
                } else {

                }
            }
            },
            onReady() {
                // Flip to "on" when the graph actually runs & detect returned once
                state.status = "on"; emit();
            },
        });
        }

        // 3) Controller starten
        _controller.start(v);
        
        return true;
    })().catch(err => {
        state.status = "error"; state.error = err; emit();
        throw err;
    }).finally(() => {
        _startPromise = null;
    });

    return _startPromise;
}



export function stopCV() {
    try { _controller?.stop(); } catch {}
    if (_video) {
        try { _video.pause?.(); } catch {}
        try { _video.srcObject = null; } catch {}
    }
    state.status = "off"; state.error = null; emit();
}


/* export function stopCV() {
    log('stopCV()');
    try { _controller?.stop(); } catch {}
    state.status = 'off'; emit();
    return true;
} */