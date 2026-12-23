// A burst of golden sparks from one point: they fly out, slow down, fall a little and fade.
// Soft and warm, never a flash. Nothing with reduced motion.
import React, { useEffect, useRef } from "react";
import { onFrame, fitCanvas, softDot, isLow, reducedMotion } from "./loop.js";

// x, y: where the burst starts, as fractions of the canvas; count; delay in ms
export function Sparks({ x = 0.5, y = 0.5, count = 70, spread = 1, className = "", delay = 0 }) {
  const ref = useRef(null);
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const canvas = ref.current;
    if (!canvas) return undefined;
    const { ctx, size, dispose } = fitCanvas(canvas, 1.5);
    const dot = softDot("255,214,130", 10, 0.5);
    const glow = softDot("255,190,90", 28, 0.05);
    const n = isLow() ? Math.round(count * 0.5) : count;
    const parts = Array.from({ length: n }, () => {
      const a = Math.random() * Math.PI * 2;
      const v = (120 + Math.random() * 360) * spread;
      return { x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: 0.9 + Math.random() * 1.1, t: 0, r: 1.5 + Math.random() * 2.5 };
    });
    let wait = delay / 1000;
    let t = 0;
    const stop = onFrame((dt) => {
      if (wait > 0) { wait -= dt; return; }
      t += dt;
      const ox = x * size.w; const oy = y * size.h;
      ctx.clearRect(0, 0, size.w, size.h);
      // a soft glow at the source, dying away
      ctx.globalAlpha = Math.max(0, 0.6 - t * 0.5);
      const g = Math.min(size.w, size.h) * 0.35;
      ctx.drawImage(glow, ox - g, oy - g, g * 2, g * 2);
      let alive = 0;
      for (const p of parts) {
        p.t += dt;
        if (p.t > p.life) continue;
        alive += 1;
        p.vx *= 1 - dt * 1.8; p.vy = p.vy * (1 - dt * 1.8) + 220 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        const k = 1 - p.t / p.life;
        ctx.globalAlpha = k * 0.95;
        const s = p.r * 2 * (0.6 + k * 0.6);
        ctx.drawImage(dot, ox + p.x - s, oy + p.y - s, s * 2, s * 2);
      }
      ctx.globalAlpha = 1;
      if (!alive && t > 1) { ctx.clearRect(0, 0, size.w, size.h); stop(); }
    });
    return () => { stop(); dispose(); };
  }, [x, y, count, spread, delay]);
  return <canvas className={`sparks ${className}`} ref={ref} aria-hidden="true" />;
}
