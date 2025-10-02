// src/geo/zoom.js

import * as d3 from "d3"
import { getState, setState } from "../game/state.js"
import { MAP } from "../game/config";

const BASE_SCALE = MAP.BASE_SCALE;

export function zoomAroundAim(delateFactor) {
    const s = getState();
    const { canvas, aim, pan, zoom } = s;
    if (!canvas?.width || !canvas?.height ) return;

    const { min, max } = zoom || { min: 0.8, max: 6.0 }
    const f1 = zoom?.factor ?? 1;
    const f2 = clamp(f1 + delateFactor, min, max);
    if (f2 === f1 ) return;

    const cx = canvas.width / 2 + (aim?.x ?? 0);
    const cy = canvas.width / 2 + (aim?.y ?? 0);

    const proj1 = d3.geoMercator()
        .translate([canvas.width / 2 + (pan?.x ?? 0), canvas.height / 2 + (pan?.y ?? 0)])
        .scale(BASE_SCALE * f1);

    const lonlat = proj1.invert([cx, cy]);

    // Neue Projektion mit neuem Zoom, gleicher pan (erstmal)
    const proj2 = d3.geoMercator()
        .translate([canvas.width / 2 + (pan?.x ?? 0), canvas.height / 2 + (pan?.y ?? 0)])
        .scale(BASE_SCALE * f2);

    if (!lonlat) {
        // Fallback: kein invert möglich -> einfach nur zoomen
        setState({ zoom: { ...zoom, factor: f2 } });
        return;
    }

    const p2 = proj2(lonlat); // Pixelpos dieses Geo-Punkts nach Zoom
    const dx = cx - p2[0];
    const dy = cy - p2[1];

    // Beides in einem Rutsch setzen -> ein Re-Render
    setState({
        zoom: { ...zoom, factor: f2 },
        pan: { x: (pan?.x ?? 0) + dx, y: (pan?.y ?? 0) + dy },
    });
    }

    function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
}