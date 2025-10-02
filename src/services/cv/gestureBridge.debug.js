// src/cv/gestureBridge.debug.js
import { onGesture } from "./gestureBus";
import { setCvPinch, setCvFingerDir, setCvOpenHand, setCvFist, pushDebugEvent, flashDebug, pushToast } from "../../game/state.js";

let unsubs = [];

export function startDebugBridge() {
    stopDebugBridge();

    // Pinch: Live + Event bei rising edge
    unsubs.push(onGesture("pinch", (g) => {
        setCvPinch({
        active: !!g.active,
        strength: g.strength ?? 0,
        norm: g.norm ?? 1,
        });
        if (g.edge === "rise") {
        pushToast({ icon: "🤏", label: "Pinch" }, 1000);
        pushDebugEvent({ icon: "🤏", label: "Pinch" });
        flashDebug("ok", 900);
        }
    }));

    // Finger-Richtung: Livewerte + optional Event bei Aktivierung
    unsubs.push(onGesture("fingerDir", (g) => {
        setCvFingerDir({
        active: !!g.active,
        vx: g.vx ?? 0,
        vy: g.vy ?? 0,
        mag: g.mag ?? 0,
        });
        if (g.edge === "rise") {
        pushToast({ icon: "👉", label: "Finger dir" }, 1000);
        pushDebugEvent({ icon: "👉", label: "Finger dir" });
        flashDebug("ok", 900);
        }
    }));

    // Offene Hand
    unsubs.push(onGesture("openHand", (g) => {
        setCvOpenHand({ active: !!g.active, count: g.count ?? 0 });
        if (g.edge === "rise") {
        pushToast({ icon: "🖐️", label: "Open hand" }, 1000);
        pushDebugEvent({ icon: "🖐️", label: "Open hand" });
        flashDebug("ok", 900);
        }
    }));

    // Faust
    unsubs.push(onGesture("fist", (g) => {
        setCvFist({ active: !!g.active, count: g.count ?? 0 });
        if (g.edge === "rise") {
        pushToast({ icon: "✊", label: "Fist" }, 1000);
        pushDebugEvent({ icon: "✊", label: "Fist" });
        flashDebug("ok", 900);
        }
    }));
}

export function stopDebugBridge() {
    unsubs.forEach((u) => u && u());
    unsubs = [];
}
