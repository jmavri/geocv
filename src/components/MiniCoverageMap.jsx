import { useEffect, useRef, useMemo } from "react";
import { createProjectionForMap } from "../geo/map2d";

import { cvlog } from "../utils/cvDebug";
const mlog = cvlog("MINIMAP")

/**
 * Mini coverage map with nice styling.
 * If you pass `completed` (object or Set of ids), it will color completed areas.
 */

function getId(f) {
    return f?.id || f?.properties?.iso_a3 || f?.properties?.adm0_a3 || f?.properties?.name || "";
}

const EMPTY_OBJ = {}
const EMPTY_ARR = []

export default function MiniCoverageMap({
  features = [],
  mapName = "World",
  completedNameSet= null,         // { [featureId]: true } or Set<string>
  width = 180,
  height = 112,
  className = "",
}) {
  const canvasRef = useRef(null);


  const feats = useMemo(
    () => (Array.isArray(features) ? features : features?.features ?? []),
    // ← no deps on identity; parent will still re-render, but this memo keeps a stable reference
    [Array.isArray(features) ? features.length : (features?.features?.length ?? 0)]
  );

  const featsLen = feats.length;
  const firstId  = featsLen ? getId(feats[0]) : "";
  const lastId   = featsLen ? getId(feats[featsLen - 1]) : ""


  const sigRef = useRef("");
  const completedSize = completedNameSet?.size ?? 0;
  const sig = `${mapName}|${width}x${height}|${featsLen}|${firstId}|${lastId}|${completedSize}`;
  if (sigRef.current !== sig) {
    mlog("props", { mapName, width, height, len: featsLen });
    sigRef.current = sig;
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const W = Math.max(1, Math.floor(width * dpr));
    const H = Math.max(1, Math.floor(height * dpr));

    // normalize features in case a FeatureCollection sneaks in
    const feats = Array.isArray(features) ? features : features?.features || [];
    const featsLen = feats.length;

    mlog("props", { mapName, width, height, dpr, featsLen, completedSize });

    if (!canvas) {
      mlog("no canvas");
      return;
    }

    // Always paint a background so you see *something*
    const ctx = canvas.getContext("2d");
    canvas.width = W; canvas.height = H;
    canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
    ctx.clearRect(0, 0, W, H);
    //ctx.fillStyle = "rgba(2,6,23,0.65)";
    //ctx.fillRect(0, 0, W, H);

    if (!featsLen) {
      mlog("no features — skip draw");
      return;
    }

    let proj;
    try {
      proj = createProjectionForMap(canvas, feats, mapName, { x: 0, y: 0 }, 1);
      mlog("projection ok", { W, H });
    } catch (e) {
      mlog("projection error", e);
      return;
    }

    const getId = (f) =>
      f.id ||
      f.properties?.iso_a3 ||
      f.properties?.adm0_a3 ||
      f.properties?.id ||
      f.properties?.name;



    const moveRing = (ring) => {
      if (!ring?.length) return;
      const p0 = proj(ring[0]); if (!p0) return;
      ctx.moveTo(p0[0], p0[1]);
      for (let i = 1; i < ring.length; i++) {
        const p = proj(ring[i]); if (p) ctx.lineTo(p[0], p[1]);
      }
      ctx.closePath();
    };

    const pathFeature = (f) => {
      const g = f?.geometry;
      if (!g) return false;
      ctx.beginPath();
      if (g.type === "Polygon") for (const r of g.coordinates) moveRing(r);
      else if (g.type === "MultiPolygon") for (const poly of g.coordinates) for (const r of poly) moveRing(r);
      else return false;
      return true;
    };

    const getNameLc = (f) => String(f?.properties?.name ?? f?.id ?? "").toLowerCase();
    const isDone = (f) => completedNameSet ? completedNameSet.has(getNameLc(f)) : false;

    // Neutral layer
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1, 1 * dpr);
    const remainingStroke = completedNameSet ? "rgba(244,63,94,0.35)" : "rgba(226,232,240,0.25)"; // rose-500/35
    const remainingFill   = completedNameSet ? "rgba(244,63,94,0.18)" : "rgba(148,163,184,0.22)"; // rose-500/18
    ctx.strokeStyle = remainingStroke
    ctx.fillStyle = remainingFill

    let totalDrawn = 0;
    let completedDrawn = 0;

    for (const f of feats) {
      if (completedNameSet && isDone(f)) continue; // skip here; draw in green later
      if (pathFeature(f)) {
        ctx.fill("evenodd"); ctx.stroke();
        totalDrawn++;
      }
    }

    if (completedNameSet) {
      ctx.lineWidth = Math.max(1, 1 * dpr);
      ctx.strokeStyle = "rgba(220,252,231,0.6)";
      ctx.fillStyle = "rgba(34,197,94,0.85)";
      for (const f of feats) {
        if (!isDone(f)) continue;
        if (pathFeature(f)) {
          ctx.fill("evenodd"); ctx.stroke();
          completedDrawn++;
        }
      }
    }

    // Coastline pass for crispness
    ctx.lineWidth = Math.max(0.75, 0.75 * dpr);
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    for (const f of feats) pathFeature(f);
    ctx.stroke();

    mlog("drawn", { totalDrawn, completedDrawn });
  }, [mapName, width, height, featsLen, firstId, lastId, completedSize]); // constant-length deps

  return (
    <canvas
      ref={canvasRef}
      className={`bg-transparent ${className}`}
      aria-label="Mini coverage map"
    />
  );
}