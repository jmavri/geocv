// src/components/TuningSlider.jsx
import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from "react";
import { Slider } from "@heroui/react";

const STORAGE_PREFIX = "geocv:tune:";

const TuningSlider = forwardRef(function TuningSlider(
    {
        title,
        storageKey,          // e.g. "AIM_SPEED_PX_PER_SEC"
        min = 0,
        max = 1,
        step = 0.01,
        defaultValue = 0,
        formatValue = (v) => String(v),
        help,                // optional small help text
        onValueChange,       // optional callback(value)
        className = "",
    },
    ref
    ) {
    const lsKey = useMemo(() => STORAGE_PREFIX + storageKey, [storageKey]);

    const readLocal = () => {
        const raw = localStorage.getItem(lsKey);
        if (raw == null) return defaultValue;
        const n = Number(raw);
        return Number.isFinite(n) ? n : defaultValue;
    };

    const [value, setValue] = useState(readLocal);

    // Keep external listeners informed
    useEffect(() => {
        onValueChange?.(value);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value]);

    useImperativeHandle(ref, () => ({
        getValue: () => value,
        setValue: (v) => setValue(v),
        save: () => localStorage.setItem(lsKey, String(value)),
        resetToDefault: () => setValue(defaultValue),          // <- UI reset
        reloadFromStorage: () => setValue(readLocal()),        // <- optional helper
        clearStorage: () => localStorage.removeItem(lsKey),
    }), [value, lsKey, defaultValue]);

    return (
        <div className={`grid gap-1 ${className}`}>
        <div className="flex items-baseline justify-between">
            <label className="text-sm font-medium">{title}</label>
            <span className="text-xs opacity-70">{formatValue(value)}</span>
        </div>

        <Slider
            aria-label={title}
            minValue={min}
            maxValue={max}
            step={step}
            value={value}
            onChange={setValue}
            size="sm"
            color="primary"
            showTooltip={false}
            className="w-full"
            // HeroUI supports getValue for tooltip text; we show our own readout above.
        />

        {help && <p className="text-[11px] opacity-70">{help}</p>}
        </div>
    );
    });

export default TuningSlider;
