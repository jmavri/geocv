// src/cv/handRuntime.js

let handLandmarker = null;

export async function loadHandLandmarker() {
    if (handLandmarker) return handLandmarker;

    const vision = await import("@mediapipe/tasks-vision");
    const { FilesetResolver, HandLandmarker} = vision;

    // CDN Paths for WASM-Files
    const fileset = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
    );

    // Model (hosted)
    const MODEL_URL =
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task";

    handLandmarker = await HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL },
        numHands: 1,
        runningMode: "VIDEO",
    });

    return handLandmarker;
}

export async function detect(videoEl, nowMs) {
    const lm = await loadHandLandmarker();
    return lm.detectForVideo(videoEl, nowMs);
}

export function unloadHandLandmarker() {
  // optional: später, falls du hard cleanup willst
}