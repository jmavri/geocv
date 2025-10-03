// src/geo/map2d.js
import * as d3 from "d3";
import { MAP } from "../game/config";

export function createProjection(canvas, pan = { x: 0, y: 0 }, baseScale = MAP.BASE_SCALE, zoomFactor = 1) {
  const { width, height } = canvas;
  return d3.geoMercator()
    .translate([width / 2 + pan.x, height / 2 + pan.y])
    .scale(baseScale * zoomFactor);
}


export function createProjectionForMap(canvas, features, mapName, pan = { x: 0, y: 0 }, zoomFactor = 1) {
  const { width, height } = canvas;
  const fc = { type: "FeatureCollection", features: features || [] };
  const pad = Math.round(Math.min(width, height) * 0.06);

  // Choose projection
  let proj;
  if (mapName && /north\s*america/i.test(mapName)) {
    // Conic projection that reduces Arctic inflation
    proj = d3.geoAlbers().parallels([15, 65]).rotate([96, 0]).center([0, 35]);
  } else {
    // Default: Mercator (works for World & other continents)
    proj = d3.geoMercator();
  }

  if (mapName && /asia/i.test(mapName)) {
  // Asia: conic equal-area, rotated so 100°E is the central meridian
  proj = d3.geoConicEqualArea()
    .parallels([15, 45])    // tweak if you want; 10–40 or 15–50 also fine
    .rotate([-100, 0])      // center longitudes near 100°E, moves antimeridian to Pacific
    .center([0, 35]);       // latitude focus around 35°N
}

  // Fit the *current* feature set to the canvas
  proj.fitExtent([[pad, pad], [width - pad, height - pad]], fc);

  // Apply live pan/zoom on top of the fitted baseline
  const t = proj.translate();
  proj.translate([t[0] + (pan?.x || 0), t[1] + (pan?.y || 0)]);
  proj.scale(proj.scale() * (zoomFactor || 1));

  return proj;
}


/**
 * Draws the map with your original visual style.
 * Optional: pass completedSet (Set<string>) to tint already-solved countries.
 */
export function drawCountries(ctx, features, projection, opts = {}) {
  const { crosshairPx, highlight, completedSet } = opts;
  const path = d3.geoPath(projection, ctx);
  const { width, height } = ctx.canvas;

  ctx.clearRect(0, 0, width, height);

  // — Base layer (exactly like before) —
  ctx.lineWidth   = 0.5;
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.fillStyle   = "rgba(255,255,255,0.06)";
  for (const feat of features) {
    if (highlight && feat === highlight) continue; // draw later
    ctx.beginPath();
    path(feat);
    ctx.fill();
    ctx.stroke();
  }

  // — Completed overlay (only once; very light tint) —
  if (completedSet && completedSet.size) {
    ctx.lineWidth   = 0.5;
    ctx.strokeStyle = "rgba(52,211,153,0.90)"; // emerald-ish
    ctx.fillStyle   = "rgba(16,185,129,0.35)";
    for (const feat of features) {
      if (highlight && feat === highlight) continue;
      const name = feat?.properties?.name;
      if (!name || !completedSet.has(name)) continue;
      ctx.beginPath();
      path(feat);
      ctx.fill();
      ctx.stroke();
    }
  }

  // — Highlight (under the aim) — same as before
  if (highlight) {
    const isDone = completedSet && completedSet.has(highlight?.properties?.name);
    ctx.lineWidth   = 1;
    if (isDone) {
      ctx.strokeStyle = "rgba(52,211,153,0.95)";
      ctx.fillStyle   = "rgba(16,185,129,0.35)";
    } else {
      ctx.strokeStyle = "rgba(59,130,246,0.85)"; // tailwind blue-500
      ctx.fillStyle   = "rgba(59,130,246,0.25)";
    }
    
    ctx.beginPath();
    path(highlight);
    ctx.fill();
    ctx.stroke();
  }

  // — Crosshair — same as before
  const cx = crosshairPx?.[0] ?? width / 2;
  const cy = crosshairPx?.[1] ?? height / 2;

  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy); ctx.lineTo(cx + 10, cy);
  ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy + 10);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
  ctx.fill();
}
