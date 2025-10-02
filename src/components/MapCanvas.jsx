// src/components/MapCanvas.jsx
import { useEffect, useRef, useState } from "react";
import { subscribe, getState, setCanvasDims } from "../game/state.js";
import { loadTopoFeatures } from "../geo/worldData.js";
import { createProjection, drawCountries } from "../geo/map2d.js";
import { findCountryAtLonLat } from "../geo/hitTest.js";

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
    const [ready, setReady] = useState(false);

    // Daten laden, wenn dataSource wechselt
    useEffect(() => {
        let cancelled = false;
        (async () => {
        setReady(false);
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ds = dataSource || DEFAULT_DS;
        ctxRef.current = canvas.getContext("2d");
        try {
            const features = await loadTopoFeatures(ds.url, ds.objects);
            if (cancelled) return;
            featuresRef.current = features;
            onFeaturesLoaded?.(features);
            setReady(true);
        } catch (e) {
            console.error("Data load failed:", e);
        }
        })();
        return () => { cancelled = true; };
    }, [dataSource, onFeaturesLoaded]);

    // Responsive Canvas
    useEffect(() => {
        if (!wrapRef.current || !canvasRef.current) return;
        const wrap = wrapRef.current;
        const canvas = canvasRef.current;

        const measureAndDraw = () => {
        const cr = wrap.getBoundingClientRect();
        const newW = Math.max(1, Math.floor(cr.width));
        const newH = Math.max(1, Math.floor(cr.height));
        if (canvas.width !== newW || canvas.height !== newH) {
            canvas.width = newW;
            canvas.height = newH;
            setCanvasDims(newW, newH);
        }
        redraw(getState());
        };

        const ro = new ResizeObserver(() => measureAndDraw());
        ro.observe(wrap);
        requestAnimationFrame(measureAndDraw);

        return () => ro.disconnect();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready]);

    // Zeichnen bei State-Änderungen
    useEffect(() => {
        if (!ready) return;
        unsubRef.current = subscribe(redraw);
        redraw(getState());
        return () => { unsubRef.current?.(); unsubRef.current = null; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready]);

    function redraw(state) {
        const ctx = ctxRef.current;
        const features = featuresRef.current;
        if (!ctx || !features) return;

        const { pan, zoom, aim } = state;
        const projection = createProjection(ctx.canvas, pan, 140, zoom.factor);
        onProjectionChange?.(projection);

        const cx = ctx.canvas.width / 2 + aim.x;
        const cy = ctx.canvas.height / 2 + aim.y;
        const lonlat = projection.invert([cx, cy]);
        const hover = lonlat ? findCountryAtLonLat(features, lonlat) : null;

        drawCountries(ctx, features, projection, {
        crosshairPx: [cx, cy],
        highlight: hover,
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
