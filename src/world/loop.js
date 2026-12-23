// One requestAnimationFrame loop for every animation of the world (sand, stars, parallax, transitions).
// It stops while the tab is hidden, and watches the frame rate: on a weak device it switches the world
// to "low" quality (fewer particles, no heat haze), once, and tells whoever listens.

const subs = new Set();
const qualitySubs = new Set();
let raf = 0;
let last = 0;
let hidden = typeof document !== "undefined" && document.hidden;

const mq = (q) => typeof window !== "undefined" && window.matchMedia?.(q).matches;
export const reducedMotion = () => Boolean(mq("(prefers-reduced-motion: reduce)"));
export const coarsePointer = () => Boolean(mq("(pointer: coarse)"));

function guessLow() {
  if (typeof navigator === "undefined") return false;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  return cores <= 2 || mem <= 2;
}
let low = guessLow();
export const isLow = () => low;
export function onQuality(fn) { qualitySubs.add(fn); return () => qualitySubs.delete(fn); }

// frame-rate watch: after the first two seconds, if the average stays under ~38 fps for 3 s, go low
let slowFor = 0;
let warm = 0;
function watch(dt) {
  if (low) return;
  warm += dt;
  if (warm < 2) return;
  slowFor = dt > 1 / 38 ? slowFor + dt : Math.max(0, slowFor - dt * 0.5);
  if (slowFor > 3) { low = true; qualitySubs.forEach((fn) => fn(true)); }
}

function frame(t) {
  raf = 0;
  const dt = last ? Math.min(0.1, (t - last) / 1000) : 1 / 60;
  last = t;
  if (dt < 0.1) watch(dt);
  subs.forEach((fn) => fn(Math.min(dt, 0.05), t));
  if (subs.size && !hidden) raf = requestAnimationFrame(frame);
}
function start() { if (!raf && !hidden && subs.size) { last = 0; raf = requestAnimationFrame(frame); } }

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    hidden = document.hidden;
    if (hidden) { cancelAnimationFrame(raf); raf = 0; } else start();
  });
}

// fn(dt seconds, now ms); returns an unsubscribe function
export function onFrame(fn) {
  subs.add(fn);
  start();
  return () => { subs.delete(fn); if (!subs.size && raf) { cancelAnimationFrame(raf); raf = 0; } };
}

// A canvas that fills its box at the screen's pixel ratio (capped), resized with the window.
export function fitCanvas(canvas, maxDpr = 1.5) {
  const ctx = canvas.getContext("2d");
  const size = { w: 0, h: 0, dpr: 1 };
  const resize = () => {
    size.dpr = Math.min(window.devicePixelRatio || 1, low ? 1 : maxDpr);
    size.w = canvas.clientWidth; size.h = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(size.w * size.dpr));
    canvas.height = Math.max(1, Math.round(size.h * size.dpr));
    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);
  return { ctx, size, dispose: () => window.removeEventListener("resize", resize) };
}

// A soft round sprite, drawn once and reused (drawImage is far cheaper than a gradient per particle).
const sprites = new Map();
export function softDot(rgb, radius = 16, hardness = 0.35) {
  const key = `${rgb}-${radius}-${hardness}`;
  if (sprites.has(key)) return sprites.get(key);
  const c = document.createElement("canvas");
  c.width = c.height = radius * 2;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(radius, radius, 0, radius, radius, radius);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(hardness, `rgba(${rgb},.55)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, radius * 2, radius * 2);
  sprites.set(key, c);
  return c;
}
