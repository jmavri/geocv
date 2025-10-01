import * as d3 from "d3";
import { MAP } from "../game/config";

export function createProjection(canvas, pan = { x: 0, y: 0 }, baseScale = MAP.BASE_SCALE, zoomFactor = 1) {
  const { width, height } = canvas;
  return d3.geoMercator()
    .translate([width / 2 + pan.x, height / 2 + pan.y])
    .scale(baseScale * zoomFactor);
}

export function drawCountries(ctx, features, projection, opts = {}) {
  const { crosshairPx, highlight } = opts;
  const path = d3.geoPath(projection, ctx);
  const { width, height } = ctx.canvas;

  ctx.clearRect(0, 0, width, height);

  // Basislayer
  ctx.lineWidth = 0.5;
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  for (const f of features) {
    if (highlight && f === highlight) continue; // später separat
    ctx.beginPath();
    path(f);
    ctx.fill();
    ctx.stroke();
  }

  // Highlight-Land (unter Aim)
  if (highlight) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(59,130,246,0.85)";   // tailwind blue-500
    ctx.fillStyle = "rgba(59,130,246,0.25)";
    ctx.beginPath();
    path(highlight);
    ctx.fill();
    ctx.stroke();
  }

  // Aim/Reticle zeichnen
  const cx = crosshairPx?.[0] ?? width / 2;
  const cy = crosshairPx?.[1] ?? height / 2;

  // äußere feine Linien
  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy); ctx.lineTo(cx + 10, cy);
  ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy + 10);
  ctx.stroke();

  // kreis
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.stroke();

  // kleiner Punkt in der Mitte
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
  ctx.fill();
}
