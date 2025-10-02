// src/input/keyboard.js

import {
    setInput,
    consumePin,
    getState,
    start,
    pause,
    resume,
    reset,
    zoomBy,
    setZoomFactor
} from "../game/state.js"
import { zoomAroundAim } from "../geo/zoom";
import { ZOOMCFG } from "../game/config";


let keysDown = new Set();
let enabled = false;

const ZOOM_STEP = ZOOMCFG.STEP;

function handleKeyDown(e) {
    const block = new Set(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space", "Enter", "NumpadEnter", "Equal", "Minus", "NumpadAdd", "NumpadSubtract", "Digit0"]);
    const isTypingTarget = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target.isContentEditable;
    if (block.has(e.code) && !isTypingTarget) e.preventDefault();
    
    if (keysDown.has(e.code)) return;
    keysDown.add(e.code);

    const state = getState()

    switch (e.code) {
        case "ArrowLeft": setInput({ vx: -1, vy: state.input.vy }); break;
        
        case "ArrowRight": setInput({ vx: 1, vy: state.input.vy }); break;
        
        case "ArrowUp": setInput({ vx: state.input.vx, vy: -1 }); break;
        
        case "ArrowDown": setInput({ vx: state.input.vx, vy: 1 }); break;
        
        case "Enter":
        case "NumpadEnter":
            // Edge-Trigger: einmalig setzen
            setInput({ ...state.input, pin: true });
            // wird im Loop mit consumePin() wieder zurückgesetzt
            break;
        
        // Zoom-in
        case "Equal":
        case "NumpadAdd":
            zoomAroundAim(+ZOOM_STEP);
            break;

        // Zoom-out
        case "Minus":
        case "NumpadSubtract":
            zoomAroundAim(-ZOOM_STEP);
            break;

        // Zoom-reset
        case "Digit0":
            setZoomFactor(1);
            break;

        case "ShiftLeft":
        case "ShiftRight":
            setInput({ precise: true });
            break;

        case "Space":
        // Toggle Start/Pause
        if (state.phase === "idle" || state.phase === "gameover") {
            start();
        } else if (state.phase === "running") {
            pause();
        } else if (state.phase === "paused") {
            resume();
        }
        break;
        case "KeyR":
        reset();
        break;
        case "KeyS":
        // Skip-Target (Platzhalter)
        console.log("Skip pressed – implement logic in game/logic.js");
        break;
        default:
        break;
    }
}

function handleKeyUp(e) {
    keysDown.delete(e.code);
    const state = getState();

    switch (e.code) {
        case "ArrowLeft":
        case "ArrowRight":
            setInput({ vx: 0, vy: state.input.v });
            break;

        case "ArrowUp":
        case "ArrowDown":
            setInput({ vx: state.input.vx, vy: 0 });
            break;

        case "ShiftLeft":
        case "ShiftRight":
            setInput({ precise: false });
            break;

        case "Enter":
        // pin wird im consumePin im Loop gecleared
        break;
        default:
        break;
    }
}

export function enableKeyboard() {
    if (enabled) return;
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    enabled = true;
}

export function disableKeyboard() {
    if (!enabled) return;
    window.removeEventListener("keydown", handleKeyDown);
    window.removeEventListener("keyup", handleKeyUp);
    keysDown.clear();
    enabled = false;
}