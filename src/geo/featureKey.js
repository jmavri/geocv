// src/geo/featureKey.js
export function featureKey(feature) {
    if (!feature) return "";
    if (typeof feature === "string") return feature; // fallback only if you really need it
    return (
      feature.id ||
      feature.properties?.iso_a3 ||
      feature.properties?.adm0_a3 ||
      feature.properties?.name ||
      ""
    );
  }
  
  