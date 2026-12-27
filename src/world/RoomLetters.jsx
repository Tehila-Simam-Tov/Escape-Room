import React, { useEffect, useMemo, useRef } from "react";
import "./room-letters.css";

// The title of a room, forged letter by letter in gold. In every room the letters arrive in a way of their own
// (room-letters.css), and at the entrance golden dust gathers into them first (from: where the dust comes from).
const DUST_FROM = {
  1: "ring", 2: "side", 3: "side", 4: "ring", 5: "below", 6: "above",
  7: "below", 8: "ring", 9: "above", 10: "side", 11: "center", 12: "center",
};
const FROM_MIDDLE = new Set([5, 11, 12]); // these titles open from their middle outwards
const START = 0.5; // seconds until the first letter
const STEP = 0.075; // between one letter and the next
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const glyphs = (word) => word.match(/\P{M}\p{M}*/gu) || [];

export function RoomLetters({ room, text, className = "", dust = false }) {
  const title = useRef(null);
  const canvas = useRef(null);
  const words = useMemo(() => {
    const list = String(text).split(/\s+/).filter(Boolean).map(glyphs);
    const total = list.reduce((sum, word) => sum + word.length, 0);
    let n = 0;
    return list.map((word) => word.map((char) => {
      const i = n++;
      return { char, i, order: FROM_MIDDLE.has(room) ? Math.abs(i - (total - 1) / 2) * 1.6 : i };
    }));
  }, [text, room]);

  useEffect(() => {
    if (!dust || reduced()) return undefined;
    let stop = null;
    let alive = true;
    document.fonts.ready.then(() => { if (alive) stop = gatherDust(title.current, canvas.current, DUST_FROM[room]); });
    return () => { alive = false; stop?.(); };
  }, [dust, room, text]);

  return (
    <h1 ref={title} className={`room-letters ${dust ? "has-dust" : ""} ${className}`} data-letters={room} aria-label={text}>
      {words.map((word, w) => (
        <React.Fragment key={w}>
          {w > 0 && " "}
          <span className="rl-word" aria-hidden="true">
            {word.map(({ char, i, order }) => (
              <span key={i} className="rl" data-c={char} style={{ "--i": i, "--at": `${(START + order * STEP).toFixed(2)}s` }}>{char}</span>
            ))}
          </span>
        </React.Fragment>
      ))}
      {dust && <canvas ref={canvas} className="rl-dust" aria-hidden="true" />}
    </h1>
  );
}

// Grains of gold fly in along soft curves, settle on the shape of the letters and melt into them;
// after that a few embers keep rising from the title.
function gatherDust(title, canvas, from) {
  const ctx = canvas?.getContext("2d");
  const letters = [...title.querySelectorAll(".rl")];
  if (!ctx || !letters.length) return null;
  const padX = 160;
  const padY = 130;
  const width = title.offsetWidth + padX * 2;
  const height = title.offsetHeight + padY * 2;
  const ratio = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  Object.assign(canvas.style, { width: `${width}px`, height: `${height}px`, left: `${-padX}px`, top: `${-padY}px` });

  // where the letters are: they are drawn once, unseen, and the grains take their places from the drawing
  const map = document.createElement("canvas");
  map.width = width;
  map.height = height;
  const ink = map.getContext("2d", { willReadFrequently: true });
  const style = getComputedStyle(letters[0]);
  ink.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ink.textAlign = "center";
  const spots = [];
  letters.forEach((el) => {
    const m = ink.measureText(el.dataset.c);
    const x = el.offsetLeft + padX;
    const y = el.offsetTop + padY;
    const base = y + (el.offsetHeight - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
    ink.clearRect(0, 0, width, height);
    ink.fillText(el.dataset.c, x + el.offsetWidth / 2, base);
    const w = Math.max(1, Math.ceil(el.offsetWidth));
    const h = Math.max(1, el.offsetHeight);
    const { data } = ink.getImageData(Math.floor(x), Math.floor(y), w, h);
    const at = parseFloat(el.style.getPropertyValue("--at"));
    for (let py = 0; py < h; py += 3) for (let px = 0; px < w; px += 3) if (data[(py * w + px) * 4 + 3] > 120) spots.push([x + px, y + py, at]);
  });
  if (!spots.length) return null;

  const start = (tx, ty) => {
    const r = Math.random;
    if (from === "side") return [r() < 0.5 ? -30 - r() * 60 : width + 30 + r() * 60, r() * height];
    if (from === "above") return [tx + (r() - 0.5) * 160, -20 - r() * 60];
    if (from === "below") return [tx + (r() - 0.5) * 160, height + 20 + r() * 60];
    if (from === "center") return [width / 2 + (r() - 0.5) * 30, height / 2 + (r() - 0.5) * 30];
    const a = r() * Math.PI * 2;
    return [tx + Math.cos(a) * 190, ty + Math.sin(a) * 130];
  };
  const count = Math.min(window.innerWidth < 700 ? 420 : 950, spots.length);
  const grains = Array.from({ length: count }, () => {
    const [tx, ty, at] = spots[Math.floor(Math.random() * spots.length)];
    const [sx, sy] = start(tx, ty);
    return { tx, ty, sx, sy, bend: (Math.random() - 0.5) * 120, at: Math.max(0, at - 0.45 + Math.random() * 0.5), fly: 1.1 + Math.random() * 0.7, size: 2.5 + Math.random() * 4.5 };
  });
  const embers = Array.from({ length: 22 }, () => ({ spot: spots[Math.floor(Math.random() * spots.length)], life: 4 + Math.random() * 4, shift: Math.random() * 8, sway: Math.random() * 6, size: 3 + Math.random() * 4 }));

  const grain = document.createElement("canvas");
  grain.width = grain.height = 32;
  const g = grain.getContext("2d");
  const light = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  light.addColorStop(0, "#fffbe6");
  light.addColorStop(0.25, "rgba(255, 217, 130, .9)");
  light.addColorStop(1, "rgba(255, 160, 50, 0)");
  g.fillStyle = light;
  g.fillRect(0, 0, 32, 32);
  const dot = (x, y, size, alpha) => { ctx.globalAlpha = alpha; ctx.drawImage(grain, x - size / 2, y - size / 2, size, size); };

  let frame = 0;
  const begin = performance.now();
  const gathered = Math.max(...grains.map((p) => p.at + p.fly)) + 1.1;
  const draw = (now) => {
    const t = (now - begin) / 1000;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";
    if (t < gathered) {
      for (const p of grains) {
        const k = (t - p.at) / p.fly;
        if (k <= 0) continue;
        if (k < 1) {
          const e = 1 - (1 - k) ** 3;
          const arc = Math.sin(e * Math.PI) * p.bend;
          dot(p.sx + (p.tx - p.sx) * e + arc * 0.4, p.sy + (p.ty - p.sy) * e + arc, p.size * (1.5 - e * 0.5), Math.min(1, k * 4) * 0.85);
        } else {
          const rest = 1 - (t - p.at - p.fly) / 1.1;
          if (rest > 0) dot(p.tx, p.ty, p.size, rest * 0.8);
        }
      }
    }
    if (t > 2.6) {
      for (const p of embers) {
        const age = t - 2.6 - p.shift;
        if (age < 0) continue;
        const k = (age % p.life) / p.life;
        dot(p.spot[0] + Math.sin(k * 5 + p.sway) * 12, p.spot[1] - k * 85, p.size, Math.sin(k * Math.PI) * 0.7);
      }
    }
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}
