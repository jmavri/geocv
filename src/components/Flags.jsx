// src/components/Flags
import { resolveFlagCode } from "../flags/resolve.js";
import { getDisplayName } from "../game/logic.js";

export default function Flag({ feature, className = "" }) {
    const code = resolveFlagCode(feature);
    const name = getDisplayName(feature);
    const svg = code ? `https://flagcdn.com/${code}.svg` : null;
    const png = code ? `https://flagcdn.com/w80/${code}.png` : null;

    return (
        <div className={`w-full h-auto rounded-lg overflow-hidden bg-white/10 flex items-center justify-center ${className}`}>
        {code ? (
            <img
            src={svg}
            alt={name ? `${name} flag` : "flag"}
            loading="lazy"
            decoding="async"
            className="block w-full h-auto"
            onError={(e) => { if (e.currentTarget.src !== png) e.currentTarget.src = png; }}
            />
        ) : (
            <span className="text-xs opacity-70">{(name || "??").slice(0,3).toUpperCase()}</span>
        )}
        </div>
    );
}
