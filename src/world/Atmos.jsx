// The air of the desert: sand carried by the wind (with a gust every 8–15 s), dust glittering in the
// sun's rays, heat shimmer over the horizon, and the grain of film over everything.
import React, { useEffect, useRef } from "react";
import { onFrame, fitCanvas, softDot, isLow, coarsePointer, reducedMotion } from "./loop.js";
import { grainUrl } from "./grain.js";

// ---------- the wind: one shared gust strength, so sand, sound and anything else can follow it ----------
const gustSubs = new Set();
export const wind = { strength: 1 };
export function onGust(fn) { gustSubs.add(fn); return () => gustSubs.delete(fn); }

export function SandField({ night = 0, nightRef: shared }) {
  const ref = useRef(null);
  const own = useRef(night);
  own.current = night;
  const nightRef = shared || own;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const still = reducedMotion();
    const { ctx, size, dispose } = fitCanvas(canvas, 1.25);
    let count = coarsePointer() ? 80 : 200;
    if (isLow()) count = Math.round(count * 0.5);
    const grain = softDot("255,228,182", 12, 0.45);
    const blur = softDot("255,222,170", 24, 0.08);
    const mote = softDot("255,246,214", 10, 0.3);
    const rnd = (a, b) => a + Math.random() * (b - a);
    const make = (anywhere) => {
      const z = Math.random() ** 1.6; // most grains are far away
      return {
        z,
        x: anywhere ? rnd(0, size.w) : size.w + rnd(10, 120),
        y: size.h * (z > 0.75 ? rnd(0.55, 1.02) : rnd(0.3, 0.98)),
        ph: rnd(0, 6.28),
        sp: 0.7 + Math.random() * 0.6,
      };
    };
    const parts = Array.from({ length: count }, () => make(true));
    // dust in the sun's rays: slow, glittering, upper right toward the middle
    const motes = Array.from({ length: isLow() ? 12 : 28 }, () => ({ x: rnd(0.42, 0.98), y: rnd(0.06, 0.6), ph: rnd(0, 6.28), r: rnd(1.2, 3.2), v: rnd(4, 10) }));

    let next = rnd(6, 10);
    let gustT = -1;
    let t = 0;
    const stop = onFrame((dt) => {
      t += dt;
      // a gust: rises in 0.6 s, holds, dies away over 1.4 s
      next -= dt;
      if (next <= 0 && !still) { gustT = 0; next = rnd(8, 15); gustSubs.forEach((fn) => fn()); }
      let g = 1;
      if (gustT >= 0) {
        gustT += dt;
        const up = Math.min(1, gustT / 0.6);
        const down = gustT > 1.6 ? Math.max(0, 1 - (gustT - 1.6) / 1.4) : 1;
        g = 1 + 2.4 * up * down;
        if (gustT > 3) gustT = -1;
      }
      wind.strength = g;
      ctx.clearRect(0, 0, size.w, size.h);
      const dark = 1 - nightRef.current * 0.75;
      for (const p of parts) {
        if (!still) {
          p.ph += dt * (1.2 + p.z);
          p.x -= (30 + p.z * 230) * p.sp * g * dt;
          p.y += (Math.sin(p.ph) * (4 + p.z * 10) - (g - 1) * 6 * p.z) * dt;
          if (p.x < -40 || p.y < -20) Object.assign(p, make(false));
        }
        const near = p.z > 0.82;
        const r = near ? 5 + p.z * 9 : 0.6 + p.z * 2.4;
        ctx.globalAlpha = (near ? 0.12 : 0.22 + p.z * 0.45) * dark;
        ctx.drawImage(near ? blur : grain, p.x - r, p.y - r, r * 2, r * 2);
      }
      // the glitter in the rays fades out as the sun goes
      const day = 1 - nightRef.current;
      if (day > 0.05) {
        ctx.globalCompositeOperation = "lighter";
        for (const m of motes) {
          if (!still) { m.ph += dt * 0.9; m.x -= (m.v / size.w) * dt * g; m.y += Math.sin(m.ph * 0.7) * 0.00012; if (m.x < 0.35) m.x = 0.98; }
          ctx.globalAlpha = (0.18 + 0.32 * Math.max(0, Math.sin(m.ph))) * day;
          ctx.drawImage(mote, m.x * size.w - m.r * 2, m.y * size.h - m.r * 2, m.r * 4, m.r * 4);
        }
        ctx.globalCompositeOperation = "source-over";
      }
      ctx.globalAlpha = 1;
      if (still) stop();
    });
    return () => { stop(); dispose(); };
  }, []);
  return <canvas className="dw-sand" ref={ref} aria-hidden="true" />;
}

// Light shafts falling from the sun, breathing slowly; and a faint lens flare across the frame.
export function SunRays() {
  return (
    <>
      <div className="dw-rays"><i /><i /><i /><i /><i /></div>
      <div className="dw-flare"><i /><i /><i /></div>
    </>
  );
}

// Heat shimmer: a displacement filter that only touches the horizon band (the far mountains).
export function HeatFilter() {
  return (
    <svg className="dw-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <filter id="dw-heat" x="0" y="0.38" width="1" height="0.3" filterUnits="objectBoundingBox">
        <feTurbulence type="fractalNoise" baseFrequency="0.006 0.07" numOctaves="1" seed="4" result="n">
          <animate attributeName="baseFrequency" dur="11s" values="0.006 0.07;0.007 0.085;0.006 0.07" repeatCount="indefinite" />
        </feTurbulence>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

export function FilmGrain() {
  return <div className="dw-film" style={{ backgroundImage: `url("${grainUrl()}")` }} />;
}
