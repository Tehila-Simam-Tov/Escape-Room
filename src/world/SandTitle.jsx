// The title gathers out of the sand: grains blow in on the wind from the right, settle into the letters,
// and the engraved gold title appears under them while the grains fall away.
// The real <h1> stays in the page the whole time (for screen readers); it is only faded in.
import React, { useEffect, useRef } from "react";
import { onFrame, fitCanvas, isLow, reducedMotion } from "./loop.js";

const COLORS = ["255,226,160", "246,204,130", "255,240,205", "226,176,98"];

export function SandTitle({ targetRef, onFormed }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const h1 = targetRef.current;
    if (!canvas || !h1) return undefined;
    if (reducedMotion()) { onFormed?.(); return undefined; }
    const { ctx, size, dispose } = fitCanvas(canvas, 1.5);

    // where the first line of the title is drawn, in the title's own font
    const textNode = [...h1.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
    if (!textNode) { onFormed?.(); dispose(); return undefined; }
    const range = document.createRange();
    range.selectNodeContents(textNode);
    const box = range.getBoundingClientRect();
    const cs = getComputedStyle(h1);
    const off = document.createElement("canvas");
    off.width = Math.ceil(box.width + 40); off.height = Math.ceil(box.height + 20);
    const o = off.getContext("2d");
    o.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    o.direction = "rtl"; o.textAlign = "center"; o.textBaseline = "middle";
    o.fillStyle = "#fff";
    o.fillText(textNode.textContent.trim(), off.width / 2, off.height / 2 + 2);
    const data = o.getImageData(0, 0, off.width, off.height).data;
    const step = isLow() ? 4 : window.innerWidth < 700 ? 3 : 3;
    const targets = [];
    for (let y = 0; y < off.height; y += step) {
      for (let x = 0; x < off.width; x += step) {
        if (data[(y * off.width + x) * 4 + 3] > 128) targets.push([box.left - 20 + x, box.top - 10 + y]);
      }
    }
    const max = isLow() ? 1400 : 3200;
    const pick = targets.length > max ? targets.filter((_, i) => i % Math.ceil(targets.length / max) === 0) : targets;
    const W = window.innerWidth;
    const parts = pick.map(([tx, ty]) => {
      // grains for the right of the word arrive first: Hebrew is read from the right
      const order = 1 - (tx - box.left) / Math.max(1, box.width);
      return {
        tx, ty,
        sx: W + 40 + Math.random() * W * 0.5,
        sy: ty + (Math.random() - 0.5) * 260,
        delay: order * 0.9 + Math.random() * 0.35,
        dur: 1.1 + Math.random() * 0.6,
        swirl: (Math.random() - 0.5) * 120,
        r: 0.7 + Math.random() * 1.1,
        c: COLORS[(Math.random() * COLORS.length) | 0],
        fall: 20 + Math.random() * 60,
      };
    });

    // real elapsed time (not summed frames), so the title forms on time even when frames are slow
    const t0 = performance.now();
    let t = 0;
    let formed = false;
    const ease = (x) => 1 - (1 - x) ** 3;
    const stop = onFrame((dt, now) => {
      t = (now - t0) / 1000;
      ctx.clearRect(0, 0, size.w, size.h);
      const settleAt = 2.6;
      const fade = Math.max(0, Math.min(1, (t - settleAt) / 1.1));
      if (!formed && t > settleAt) { formed = true; onFormed?.(); }
      for (const p of parts) {
        const k = Math.max(0, Math.min(1, (t - p.delay) / p.dur));
        if (k <= 0) continue;
        const e = ease(k);
        let x = p.sx + (p.tx - p.sx) * e;
        let y = p.sy + (p.ty - p.sy) * e + Math.sin(e * Math.PI) * p.swirl * (1 - e);
        // after settling, the grains drift down and away with the wind as the gold shows through
        if (fade > 0) { x -= fade * p.fall * 1.6; y += fade * fade * p.fall; }
        ctx.globalAlpha = (0.35 + 0.65 * e) * (1 - fade);
        ctx.fillStyle = `rgb(${p.c})`;
        ctx.fillRect(x, y, p.r, p.r);
      }
      ctx.globalAlpha = 1;
      if (t > settleAt + 1.3) { stop(); ctx.clearRect(0, 0, size.w, size.h); }
    });
    return () => { stop(); dispose(); };
  }, []);
  return <canvas className="sand-title" ref={canvasRef} aria-hidden="true" />;
}
