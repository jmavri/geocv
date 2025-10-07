import { useLayoutEffect, useRef, useState } from "react";

export function useElementSize() {
    const ref = useRef(null);
    const [size, setSize] = useState({ width:0, height:0});

    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
        const ro = new ResizeObserver(([entry]) => {
        // prefer contentBoxSize if available
        const box = entry.contentBoxSize?.[0];
        const width  = box?.inlineSize ?? el.clientWidth;
        const height = box?.blockSize  ?? el.clientHeight;
        setSize({ width: Math.round(width), height: Math.round(height) });
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    return [ref, size];
}