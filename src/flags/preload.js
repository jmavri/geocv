import { resolveFlagCode } from "./resolve";

let preconnectDone = false;
function ensurePreconnect() {
    if (preconnectDone || typeof document === "undefined") return;
    const l = document.createElement("link");
    l.rel = "preconnect";
    l.href = "https://flagcdn.com";
    document.head.appendChild(l);
    preconnectDone = true;
}

/** Return possible URLs for a feature's flag (SVG + PNG fallback) */
export function getFlagUrls(feature) {
    const code = resolveFlagCode(feature);
    if (!code) return [];
    return [
        `https://flagcdn.com/${code}.svg`,
        `https://flagcdn.com/w80/${code}.png`,
    ];
}

/** Preload upcoming flags. Pass an array of features or names resolved elsewhere. */
export function preloadFlags(features = [], limit = 8) {
    if (typeof Image === "undefined") return; // SSR guard
    ensurePreconnect();
    for (const f of features.slice(0, limit)) {
        for (const url of getFlagUrls(f)) {
        const img = new Image();
        img.loading = "eager";
        img.decoding = "async";
        img.referrerPolicy = "no-referrer";
        img.src = url;
        }
    }
}