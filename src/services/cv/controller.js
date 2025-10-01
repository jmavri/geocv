// src/cv/controller.js
import { detect } from "./handRuntime.js";
import { pinchFromLandmarks } from "./gestures.js";

export function createHandController({ onPinch, onFrame } = {}) {
    let running = false;
    let rafId = 0;
    let video = null;

    // einfache Glättung (EMA) auf norm
    let ema = null;
    const ALPHA = 0.35;

    function step() {
        if (!running || !video) return;
        const now = performance.now();

        detect(video, now)
            .then((res) => {
                const lms = res?.landmarks && res.landmarks[0];
                if (lms) {
                    onFrame?.(lms);
                const raw = pinchFromLandmarks(lms);
                ema = ema == null ? raw.norm : ALPHA * raw.norm + (1 - ALPHA) * ema;
                const smooth = pinchFromLandmarks(lms, { threshold: 0.35, lo: 0.2, hi: 0.5 });
                // überschreibe norm mit geglättetem Wert:
                const out = { ...smooth, norm: ema };
                onPinch?.(out);
                } else {
                    onFrame?.(null);
                    onPinch?.({ active: false, norm: 1, strength: 0 });
                }
            })
            .catch((e) => {
                console.error("CV detect error:", e);
            })
            .finally(() => {
                rafId = requestAnimationFrame(step);
            });
        }

    return {
        start(videoEl) {
        if (running) return;
        video = videoEl;
        running = true;
        rafId = requestAnimationFrame(step);
        },
        stop() {
        running = false;
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
        ema = null;
        },
        isRunning() { return running; },
    };
}
