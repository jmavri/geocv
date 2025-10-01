// src/game/config.js
export const MAP = {
  BASE_SCALE: 140,                // Mercator-Basis (vor Zoom)
};

export const INPUT = {
  AIM_SPEED_PX_PER_SEC: 300,   // Basisgeschwindigkeit pro Sekunde
  AIM_ZOOM_EXP: 1.0,           // wie stark Zoom den Speed dämpft (1.0 = linear)
  AIM_SPEED_MIN: 40,           // Clamp unten (px/s)
  AIM_SPEED_MAX: 900,          // Clamp oben (px/s)
  PRECISION_FACTOR: 0.25,      // Shift=Feinmodus (Anteil der Speed)
  EDGE_MARGIN_PX: 56,          // (wie gehabt) Safe-Zone für Edge-Panning
};

export const ZOOMCFG = {
    MIN: 0.8,
    MAX: 6.0,
    STEP: 0.10,
    RESET_FACTOR: 1.0,
};

export const TIMER = {
    ROUND_SECONDS: 60,
    WRONG_PENALTY_SECONDS: 5,
};

export const TARGETCFG = {
    EXCLUDE_SMALL: true,
    MIN_AREA_SR: 2e-4,              // d3.geoArea-Schwellwert (Steradiant)
    EXCLUDE_ANTARCTICA: true,
};

export const FEEDBACK = {
  FLASH_MS: 2000,                 // HUD-Flash bei Guess
};
