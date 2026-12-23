// The sandstorm between screens: a wall of sand blows in from the right (the way the desert wind blows),
// covers the screen for a moment while the next screen is put in place underneath, and blows on and away.
// About 1.2 s in all; soft, never a flash. With reduced motion it is a plain, quiet fade.
//
//   storm(() => switchScreen())   // the function runs when the screen is covered (~0.55 s)
import React, { useEffect, useRef, useState } from "react";
import { onFrame, fitCanvas, softDot, isLow, reducedMotion } from "./loop.js";
import { sound } from "../audio.js";

const DUR = 1.2;
const MID = 0.55;
let request = null;          // the mounted <SandStorm/> listens here
let active = false;
export const isStorming = () => active;

export function storm(mid, { quiet = false } = {}) {
  if (active || !request) { mid?.(); return false; }
  active = true;
  request({ mid, quiet });
  return true;
}

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function SandStorm() {
  const [run, setRun] = useState(null);
  const canvasRef = useRef(null);
  useEffect(() => {
    request = (job) => setRun({ ...job, id: Date.now() });
    return () => { request = null; active = false; };
  }, []);

  useEffect(() => {
    if (!run) return undefined;
    if (!run.quiet) { sound.play("gust"); sound.play("sand"); }
    const still = reducedMotion();
    let called = false;
    const callMid = () => { if (!called) { called = true; try { run.mid?.(); } catch (error) { console.error(error); } } };
    const finish = () => { active = false; setRun(null); };

    if (still) {
      const a = window.setTimeout(callMid, 450);
      const b = window.setTimeout(finish, 1000);
      return () => { window.clearTimeout(a); window.clearTimeout(b); callMid(); active = false; };
    }

    const canvas = canvasRef.current;
    const { ctx, size, dispose } = fitCanvas(canvas, 1);
    const n = isLow() ? 160 : 340;
    const dot = softDot("236,196,138", 16, 0.35);
    const haze = softDot("214,160,98", 64, 0.02);
    const grains = Array.from({ length: n }, () => ({
      lag: Math.random() * 0.5,            // how far behind the front the grain flies
      y: Math.random(),
      z: 0.3 + Math.random() * 0.7,
      len: 18 + Math.random() * 60,
      ph: Math.random() * 6.28,
    }));
    const clouds = Array.from({ length: isLow() ? 10 : 22 }, () => ({ lag: Math.random() * 0.45, y: Math.random() * 1.1 - 0.05, r: 0.25 + Math.random() * 0.35 }));
    let t = 0;
    // a fallback in case frames stop (hidden tab): the screen still changes and the storm still ends
    const safety = window.setTimeout(() => { callMid(); finish(); }, 2600);
    const t0 = performance.now();
    const stop = onFrame((dt, now) => {
      t = (now - t0) / 1000;
      if (t >= MID) callMid();
      const { w, h } = size;
      ctx.clearRect(0, 0, w, h);
      // the front of the storm travels from beyond the right edge to beyond the left
      const front = 1.25 - (t / DUR) * 2.1;
      // the veil: thick in the middle of the storm, clear at both ends
      const veil = smooth(0.05, 0.42, t) * (1 - smooth(0.68, DUR, t));
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      const fx = Math.max(-0.2, Math.min(1.2, front));
      grad.addColorStop(0, `rgba(176, 112, 58, ${0.98 * veil})`);
      grad.addColorStop(Math.max(0, Math.min(1, fx + 0.25)), `rgba(196, 136, 76, ${0.97 * veil})`);
      grad.addColorStop(Math.max(0, Math.min(1, fx + 0.55)), `rgba(214, 160, 98, ${0.9 * veil})`);
      grad.addColorStop(1, `rgba(222, 176, 118, ${0.85 * veil})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      // billows of dust rolling with the front
      for (const c of clouds) {
        const x = (front + c.lag) * w;
        const r = c.r * Math.max(w, h);
        ctx.globalAlpha = 0.5 * smooth(0, 0.3, t) * (1 - smooth(0.8, DUR, t));
        ctx.drawImage(haze, x - r, c.y * h - r, r * 2, r * 2);
      }
      // grains streaking with the wind
      for (const g of grains) {
        const x = (front + g.lag) * w;
        if (x < -80 || x > w + 80) continue;
        const y = g.y * h + Math.sin(t * 6 + g.ph) * 10 * g.z;
        ctx.globalAlpha = 0.55 * g.z * (1 - smooth(0.85, DUR, t));
        const s = 3 + g.z * 5;
        for (let k = 0; k < 3; k += 1) ctx.drawImage(dot, x + k * g.len * 0.33 - s / 2, y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      if (t >= DUR) { stop(); finish(); }
    });
    return () => { stop(); dispose(); window.clearTimeout(safety); callMid(); active = false; };
  }, [run]);

  if (!run) return null;
  return reducedMotion()
    ? <div className="sand-storm is-still" aria-hidden="true" />
    : <canvas className="sand-storm" ref={canvasRef} aria-hidden="true" />;
}
