// The hour of the day, told by the light. Every key that opens moves the hour on:
// keys 1–4 golden afternoon, 5–8 orange-pink sunset, 9–11 violet-blue dusk, 12 a desert night full of stars.
// The finale turns the night into dawn as the lid rises.
//
// A palette is a set of CSS custom properties for the desert (see world-cinema.css); `paletteAt(keys)`
// blends between anchor palettes, so each key moves the light a little.

const P = (o) => o;

export const AFTERNOON = P({
  "sky-top": "#2f69a8", "sky-mid": "#86b1d4", "sky-low": "#e4d2b2", "sky-horizon": "#f1c68c",
  "mount-far-hi": "#c4a49a", "mount-far-lo": "#d8b497", "mount-mid-hi": "#b48a6d", "mount-mid-lo": "#c99c76", "mount-lit": "#ffe2b8", haze: "#f0cd9d",
  "sand-far-hi": "#efc890", "sand-far-lo": "#dca86c", "sand-hi": "#f2c385", "sand-mid": "#e1a462", "sand-lo": "#c27f42",
  "sand-near-hi": "#d4914f", "sand-near-lo": "#9f612d", "sand-shadow": "#874c3d", "sun-wash": "#fff0c8",
  "ripple-dark": "#a1622f", "ripple-light": "#ffe6b6", crest: "#fff2d2", "stone-hi": "#ad8865", "stone-lo": "#4b3121", contact: "#3b200f",
  "sun-glow": "#ffd696",
  "sun-x": 84, "sun-y": 15, "sun-o": 1, night: 0, shadow: 0.28, warm: 0,
});

export const SUNSET = P({
  "sky-top": "#34477e", "sky-mid": "#b07a8e", "sky-low": "#f0a072", "sky-horizon": "#ffb468",
  "mount-far-hi": "#9e6f7a", "mount-far-lo": "#c48478", "mount-mid-hi": "#86525e", "mount-mid-lo": "#a8665c", "mount-lit": "#ffc890", haze: "#f6a878",
  "sand-far-hi": "#e9a06a", "sand-far-lo": "#cf7f4f", "sand-hi": "#efa062", "sand-mid": "#d27f45", "sand-lo": "#a65a2c",
  "sand-near-hi": "#b86a36", "sand-near-lo": "#7d4220", "sand-shadow": "#6a3448", "sun-wash": "#ffc890",
  "ripple-dark": "#8a4a28", "ripple-light": "#ffcf98", crest: "#ffd8a6", "stone-hi": "#8c5c40", "stone-lo": "#3a2016", contact: "#2d140a",
  "sun-glow": "#ffaa64",
  "sun-x": 79, "sun-y": 41, "sun-o": 1, night: 0.1, shadow: 0.55, warm: 1,
});

export const DUSK = P({
  "sky-top": "#141a44", "sky-mid": "#3e3772", "sky-low": "#7f5a80", "sky-horizon": "#cf8674",
  "mount-far-hi": "#4b3e62", "mount-far-lo": "#6a4e6a", "mount-mid-hi": "#3c3050", "mount-mid-lo": "#57405a", "mount-lit": "#c88a8a", haze: "#9a6e86",
  "sand-far-hi": "#8c6a78", "sand-far-lo": "#6e5068", "sand-hi": "#9a7682", "sand-mid": "#7a5a6c", "sand-lo": "#4e3850",
  "sand-near-hi": "#5a4054", "sand-near-lo": "#33243a", "sand-shadow": "#2e2244", "sun-wash": "#d8a0a0",
  "ripple-dark": "#3a2a40", "ripple-light": "#b89aa8", crest: "#e0b8b8", "stone-hi": "#5a4450", "stone-lo": "#1e1420", contact: "#120a14",
  "sun-glow": "#e48a78",
  "sun-x": 76, "sun-y": 60, "sun-o": 0.35, night: 0.5, shadow: 0.16, warm: 0.5,
});

export const NIGHT = P({
  "sky-top": "#03061a", "sky-mid": "#081230", "sky-low": "#132040", "sky-horizon": "#22304e",
  "mount-far-hi": "#19213a", "mount-far-lo": "#202a44", "mount-mid-hi": "#121829", "mount-mid-lo": "#1a2236", "mount-lit": "#3a4a6a", haze: "#26324e",
  "sand-far-hi": "#2e3448", "sand-far-lo": "#262b3e", "sand-hi": "#3a4058", "sand-mid": "#2c3248", "sand-lo": "#1a1e30",
  "sand-near-hi": "#1e2234", "sand-near-lo": "#101320", "sand-shadow": "#0b0d1b", "sun-wash": "#8aa0c8",
  "ripple-dark": "#12162a", "ripple-light": "#5a6a8a", crest: "#8a9ac0", "stone-hi": "#2a2e40", "stone-lo": "#0a0c14", contact: "#05060c",
  "sun-glow": "#8aa0c8",
  "sun-x": 80, "sun-y": 78, "sun-o": 0, night: 1, shadow: 0.1, warm: 0,
});

export const DAWN = P({
  "sky-top": "#2b3d6e", "sky-mid": "#8f7fa8", "sky-low": "#f1b48c", "sky-horizon": "#ffd39a",
  "mount-far-hi": "#b08e9e", "mount-far-lo": "#cf9f94", "mount-mid-hi": "#9a7484", "mount-mid-lo": "#b88a80", "mount-lit": "#ffd8b0", haze: "#f6c8a8",
  "sand-far-hi": "#f0c49a", "sand-far-lo": "#d9a07a", "sand-hi": "#f4c28e", "sand-mid": "#dc9e6c", "sand-lo": "#ab6c45",
  "sand-near-hi": "#c08050", "sand-near-lo": "#86512e", "sand-shadow": "#7a4a5c", "sun-wash": "#ffe0b0",
  "ripple-dark": "#8f5a3a", "ripple-light": "#ffe2be", crest: "#fff0d0", "stone-hi": "#9a7050", "stone-lo": "#40281a", contact: "#2e1a10",
  "sun-glow": "#ffc896",
  "sun-x": 72, "sun-y": 47, "sun-o": 1, night: 0, shadow: 0.62, warm: 0.6,
});

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (rgb) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;

export function mix(a, b, t) {
  const out = {};
  for (const key of Object.keys(a)) {
    const x = a[key]; const y = b[key];
    if (typeof x === "number") out[key] = x + (y - x) * t;
    else { const A = hex(x); const B = hex(y); out[key] = toHex(A.map((v, i) => v + (B[i] - v) * t)); }
  }
  return out;
}

// keys 0..12 → the light of that hour
const LATE_AFTERNOON = mix(AFTERNOON, SUNSET, 0.3);
const ANCHORS = [[0, AFTERNOON], [4, LATE_AFTERNOON], [7, SUNSET], [10, DUSK], [12, NIGHT]];
export function paletteAt(keys) {
  const k = Math.max(0, Math.min(12, keys));
  for (let i = 0; i < ANCHORS.length - 1; i += 1) {
    const [k0, p0] = ANCHORS[i]; const [k1, p1] = ANCHORS[i + 1];
    if (k <= k1) return mix(p0, p1, (k - k0) / (k1 - k0));
  }
  return NIGHT;
}
export const NAMED = { afternoon: AFTERNOON, sunset: SUNSET, dusk: DUSK, night: NIGHT, dawn: DAWN };
export function resolveTime(time) {
  if (typeof time === "number") return paletteAt(time);
  return NAMED[time] || AFTERNOON;
}

// The palette as CSS custom properties on an element.
export function applyPalette(el, p) {
  for (const [key, v] of Object.entries(p)) {
    if (key === "sun-x" || key === "sun-y") el.style.setProperty(`--${key}`, `${v.toFixed(2)}%`);
    else if (key === "sun-glow") el.style.setProperty("--sun-glow", hex(v).join(", "));
    else if (typeof v === "number") el.style.setProperty(`--${key}`, v.toFixed(3));
    else el.style.setProperty(`--${key}`, v);
  }
}

// A moment can take the sky for itself (the finale turns the night into dawn as the lid rises).
// setSky("dawn", 6000) … setSky(null) gives the sky back to the keys.
let override = null;
const skySubs = new Set();
export function setSky(time, ms) { override = time ? { time, ms } : null; skySubs.forEach((fn) => fn(override)); }
export function onSky(fn) { skySubs.add(fn); return () => skySubs.delete(fn); }
export const skyNow = () => override;
