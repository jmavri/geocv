// src/components/MapCanvas.jsx
import { useEffect, useRef, useState } from "react";
import { subscribe, getState, setCanvasDims, setPan, setZoomFactor, setAim, getCompletedNames } from "../game/state.js";
import { loadTopoFeatures } from "../geo/worldData.js";
import { createProjectionForMap, drawCountries } from "../geo/map2d.js";
import { findCountryAtLonLat } from "../geo/hitTest.js";
import { geoMercator } from "d3";

// DEBUG
import { cvlog } from "../utils/cvDebug.js";
const log = cvlog('MAPCANV')

const DEFAULT_DS = {
    id: "world",
    url: "/data/world-110m.json",
    objects: ["countries", "ne_110m_admin_0_countries"],
};

export default function MapCanvas({
    width,
    height,
    className = "",
    onProjectionChange,
    onFeaturesLoaded,
    dataSource,
}) {
    const wrapRef = useRef(null);
    const canvasRef = useRef(null);
    const ctxRef = useRef(null);
    const featuresRef = useRef(null);
    const unsubRef = useRef(null);
    const baseProjRef = useRef(null);
    const [ready, setReady] = useState(false);

/*     function fitBaselineProjection() {
        const canvas = canvasRef.current;
        const features = featuresRef.current;
        if (!canvas || !features || !features.length) return;

        const pad = Math.max(16, Math.floor(Math.min(canvas.width, canvas.height) * 0.05));
        const proj = geoMercator()
        proj.fitExtent(
            [[pad, pad], [canvas.width - pad, canvas.height - pad]],
            { type: "FeatureCollection", features}
        );
        baseProjRef.current = proj;
    } */

    function fitBaselineProjection() {
        const canvas = canvasRef.current;
        const features = featuresRef.current;
        if (!canvas || !features || !features.length) return;

        const dsName  = dataSource?.label || dataSource?.id;
        const mapName = getState().round?.mapName || dsName || "World";
        // pan=0, zoom=1 for the baseline; we apply live pan/zoom later
        log("before createProjectionForMap →", mapName, "ds:", dataSource?.id, dataSource?.label);
        const proj = createProjectionForMap(canvas, features, mapName, { x: 0, y: 0 }, 1);
        baseProjRef.current = proj;
    }


    function recomputeAndRefit({ resetView = false } = {}) {
        fitBaselineProjection();
        // Optional: reset view on dataset change so the user starts centered
        if (resetView) {
        setPan(0, 0);
        setZoomFactor(1);
        setAim(0, 0);
        }
        redraw(getState());
    }

/*     function makeEffectiveProjection(base, state) {
        if (!base) return null;

        // Create a new mercator and copy essential settings from the baseline.
        const p = geoMercator();

        // If you use any of these on base, copy them (fitExtent sets scale/translate).
        if (base.center)    p.center(base.center());
        if (base.rotate)    p.rotate(base.rotate());
        if (base.precision) p.precision(base.precision());
        if (base.clipAngle) p.clipAngle(base.clipAngle());
        if (base.clipExtent) p.clipExtent(base.clipExtent());

        const baseScale = base.scale();
        const baseTranslate = base.translate();

        const zoomFactor = state?.zoom?.factor ?? 1;
        const panX = state?.pan?.x ?? 0;
        const panY = state?.pan?.y ?? 0;

        p.scale(baseScale * zoomFactor);
        p.translate([baseTranslate[0] + panX, baseTranslate[1] + panY]);

        return p;
    } */

    function makeEffectiveProjection(base, state) {
        if (!base) return null;

        // Copy the baseline projection, regardless of its type (Mercator, Albers, …)
        const p = base.copy();

        const baseScale = base.scale();
        const baseTranslate = base.translate();

        const zoomFactor = state?.zoom?.factor ?? 1;
        const panX = state?.pan?.x ?? 0;
        const panY = state?.pan?.y ?? 0;

        p.scale(baseScale * zoomFactor);
        p.translate([baseTranslate[0] + panX, baseTranslate[1] + panY]);

        return p;
        }


    function effectiveProjection(state) {
        return makeEffectiveProjection(baseProjRef.current, state);
    }

    // // Daten laden, wenn dataSource wechselt
    // useEffect(() => {
    //     let cancelled = false;
    //     (async () => {
    //         setReady(false);
    //         const canvas = canvasRef.current;
    //         if (!canvas) return;
    //         ctxRef.current = canvas.getContext("2d");
    //         const ds = dataSource || DEFAULT_DS;
    //     try {
    //         const features = await loadTopoFeatures(ds.url, ds.objects);
    //         if (cancelled) return;
    //         featuresRef.current = features;
    //         onFeaturesLoaded?.(features);
    //         setReady(true);
    //     } catch (e) {
    //         console.error("Data load failed:", e);
    //     }
    //     })();
    //     return () => { cancelled = true; };
    // }, [dataSource, onFeaturesLoaded]);

    // // Responsive Canvas
    // useEffect(() => {
    //     if (!wrapRef.current || !canvasRef.current) return;
    //     const wrap = wrapRef.current;
    //     const canvas = canvasRef.current;
    //     const measureAndDraw = () => {
    //     const cr = wrap.getBoundingClientRect();
    //     const newW = Math.max(1, Math.floor(cr.width));
    //     const newH = Math.max(1, Math.floor(cr.height));
    //     if (canvas.width !== newW || canvas.height !== newH) {
    //         canvas.width = newW;
    //         canvas.height = newH;
    //         setCanvasDims(newW, newH);
    //     }
    //     redraw(getState());
    //     };

    //     const ro = new ResizeObserver(() => measureAndDraw());
    //     ro.observe(wrap);
    //     requestAnimationFrame(measureAndDraw);

    //     return () => ro.disconnect();
    //     // eslint-disable-next-line react-hooks/exhaustive-deps
    // }, [ready]);

    // // Zeichnen bei State-Änderungen
    // useEffect(() => {
    //     if (!ready) return;
    //     unsubRef.current = subscribe(redraw);
    //     redraw(getState());
    //     return () => { unsubRef.current?.(); unsubRef.current = null; };
    //     // eslint-disable-next-line react-hooks/exhaustive-deps
    // }, [ready]);

    // function redraw(state) {
    //     const ctx = ctxRef.current;
    //     const features = featuresRef.current;
    //     if (!ctx || !features) return;

    //     const { pan, zoom, aim } = state;
    //     const projection = createProjection(ctx.canvas, pan, 140, zoom.factor);
    //     onProjectionChange?.(projection);

    //     const cx = ctx.canvas.width / 2 + aim.x;
    //     const cy = ctx.canvas.height / 2 + aim.y;
    //     const lonlat = projection.invert([cx, cy]);
    //     const hover = lonlat ? findCountryAtLonLat(features, lonlat) : null;

    //     drawCountries(ctx, features, projection, {
    //     crosshairPx: [cx, cy],
    //     highlight: hover,
    //     });
    // }

     // ---- load data (when dataSource changes) ----
    useEffect(() => {
        let cancelled = false;
        (async () => {
        const canvas = canvasRef.current;
        if (!canvas || !dataSource) return;
        ctxRef.current = canvas.getContext("2d");

        try {
            setReady(false);
            const features = await loadTopoFeatures(dataSource.url, dataSource.objects);
            if (cancelled) return;
            featuresRef.current = features;
            onFeaturesLoaded?.(features);
            // Fit baseline to new dataset and reset view
            recomputeAndRefit({ resetView: true });
            setReady(true);
        } catch (e) {
            console.error("Data load failed:", e);
        }
        })();
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dataSource, onFeaturesLoaded]);

    // ---- responsive canvas ----
    useEffect(() => {
        if (!wrapRef.current || !canvasRef.current) return;
        const wrap = wrapRef.current;
        const canvas = canvasRef.current;

        const measureAndDraw = () => {
        const cr = wrap.getBoundingClientRect();
        const newW = Math.max(1, Math.floor(cr.width));
        const newH = Math.max(1, Math.floor(cr.height));
        if (canvas.width !== newW || canvas.height !== newH) {
            canvas.width  = newW;
            canvas.height = newH;
            setCanvasDims(newW, newH);
            // Refit baseline to the new size (keeps it centered & sized)
            recomputeAndRefit({ resetView: true });
        } else {
            redraw(getState());
        }
        };

        const ro = new ResizeObserver(() => measureAndDraw());
        ro.observe(wrap);
        requestAnimationFrame(measureAndDraw);

        return () => ro.disconnect();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready]);

    // ---- draw on state changes ----
    useEffect(() => {
        if (!ready) return;
        unsubRef.current = subscribe(redraw);
        redraw(getState());
        return () => { unsubRef.current?.(); unsubRef.current = null; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready]);



/*     function redraw(state) {
        const ctx = ctxRef.current;
        const features = featuresRef.current;
        if (!ctx || !features) return;

        const proj = effectiveProjection(state);
        if (!proj) return;

        onProjectionChange?.(proj);

        const cx = ctx.canvas.width / 2 + state.aim.x;
        const cy = ctx.canvas.height / 2 + state.aim.y;
        const lonlat = proj.invert([cx, cy]);
        const hover = lonlat ? findCountryAtLonLat(features, lonlat) : null;

        const completedNames = getState().completed || {};
        const completedSet = new Set(Object.keys(completedNames));

        // draw + crosshair
        drawCountries(ctx, features, proj, {
        crosshairPx: [cx, cy],
        highlight: hover,
        completedSet
        });
    } */


        function redraw(state) {
        const ctx = ctxRef.current;
        const features = featuresRef.current;
        if (!ctx || !features) return;

        const mapName = (getState().round?.mapName) || "World";
        const proj = createProjectionForMap(
        ctx.canvas,
        features,
        mapName,
        state?.pan || { x: 0, y: 0 },
        state?.zoom?.factor || 1
        );

        onProjectionChange?.(proj);

        const cx = ctx.canvas.width / 2 + state.aim.x;
        const cy = ctx.canvas.height / 2 + state.aim.y;
        const lonlat = proj.invert([cx, cy]);
        const hover = lonlat ? findCountryAtLonLat(features, lonlat) : null;

        const completedNames = getState().completed || {};
        const completedSet = new Set(Object.keys(completedNames));

        // draw + crosshair
        drawCountries(ctx, features, proj, {
        crosshairPx: [cx, cy],
        highlight: hover,
        completedSet
        });
    }


    return (
        <div ref={wrapRef} className={className}>
        <canvas
            ref={canvasRef}
            className="block w-full h-full rounded-md border border-white/10 bg-black/20"
            aria-label="2D World Map"
        />
        </div>
    );
}
