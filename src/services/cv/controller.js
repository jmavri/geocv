// src/cv/controller.js
import { detect } from "./handRuntime.js";
import { pinchFromLandmarks } from "./gestures.js";
import { emitGesture } from "./gestureBus.js";

export function createHandController({ onPinch, onFrame, onReady } = {}) {
    let running = false;
    let rafId = 0;
    let video = null;
    let prevNow = 0;
    let readyFired = false;

    // einfache Glättung (EMA) auf norm
    let ema = null;
    const ALPHA = 0.35;

    async function step() {
    if (!running || !video) return;
    const now = performance.now();

    try {
        // 1) Detect landmarks (await, no mixed .then)
        const t0 = performance.now();
        const res = await detect(video, now);
        const t1 = performance.now();

        const lms = res?.landmarks?.[0] ?? null;

        
        if (!readyFired) {
            readyFired = true;
            onReady?.(); // <<— notify manager to flip status to "on"
            }

        // 2) Notify frame + update pinch (with EMA smoothing)
        if (lms) {
        onFrame?.(lms);

        const raw = pinchFromLandmarks(lms);
        ema = (ema == null) ? raw.norm : (ALPHA * raw.norm + (1 - ALPHA) * ema);

        const smooth = pinchFromLandmarks(lms, { threshold: 0.35, lo: 0.2, hi: 0.5 });
        const out = { ...smooth, norm: ema }; // overwrite norm with smoothed EMA
        onPinch?.(out);
        } else {
        onFrame?.(null);
        onPinch?.({ active: false, norm: 1, strength: 0 });
        }

        // 3) (Optional) runDetectors if you’ll use its outputs later
        // Only run if you actually consume 'det' (to avoid doing work for nothing)
        // const det = lms ? runDetectors(lms, { mirrorX }) : null;
        // ...emit/use det.* here if needed...

        // (t0/t1 timings are ready if you later want perf stats)
        void t0; void t1;

        // Tiny perf payload for overlay
        emitGesture("perf", {
        fps: prevNow ? 1000 / Math.max(1, performance.now() - prevNow) : 0,
        detectMs: t1 - t0
        });
        prevNow = performance.now();

    } catch (e) {
        console.error("CV step error:", e);
    } finally {
        if (running) rafId = requestAnimationFrame(step);
    }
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
