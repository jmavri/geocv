// src/utils/cvDebug.js
import { DEBUG } from "../game/state"; // or from your config/env

const COLORS = {
  ORCH:"#3b82f6", CAM:"#06b6d4", CV:"#22c55e", VID:"#a78bfa",
  PREVIEW:"#f59e0b", GEST:"#ef4444", LOOP:"#10b981", GAME:"#eab308", MAPCANV:"#15f0ac", MINIMAP:"#6610f9",
  STATS:"#191919", LOGIC:"#625588",RECGUESS:"#00f5f5"
};

const NOOP = () => {};

function nsEnabled(ns) {
  if (!DEBUG) return false; // hard gate
  if (typeof window === "undefined") return true; // SSR: allow but won’t print
  const sel = window.__CV_DEBUG;
  if (!sel) return true;                 // no filter → log all
  if (sel === true || sel === "*" ) return true;
  if (Array.isArray(sel)) return sel.includes(ns);
  return !!sel; // any truthy → on
}

export function cvlog(ns) {
  // Always return a callable function (no-ops when disabled)
  if (!DEBUG) return NOOP;

  const color = COLORS[ns] || "#9ca3af";
  return (...args) => {
    if (!nsEnabled(ns)) return;
    const ts = new Date().toISOString().split("T")[1].replace("Z", "");
    // eslint-disable-next-line no-console
    console.log(`%c[${ns}] ${ts}`, `color:${color};font-weight:600`, ...args);
  };
}

// Initialize namespace filter only in debug builds
if (typeof window !== "undefined" && DEBUG && window.__CV_DEBUG === undefined) {
  window.__CV_DEBUG = ["ORCH","CAM","CV","VID","LOOP","GAME","MAPCANV","MINIMAP","STATS","LOGIC","RECGUESS"];
}

  