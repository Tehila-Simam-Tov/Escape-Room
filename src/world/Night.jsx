// The desert night: a sky of stars that twinkle at random, a shooting star now and then, a faint Milky Way;
// and the lantern: at night the screen is dark except a circle of light that follows the hand.
import React, { useEffect, useRef } from "react";
import { onFrame, fitCanvas, softDot, isLow, reducedMotion } from "./loop.js";
import { look, startLooking } from "./motion.js";

// nightRef.current: 0 (day) .. 1 (full night), kept up to date by the world's light
export function StarSky({ nightRef }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const still = reducedMotion();
    const { ctx, size, dispose } = fitCanvas(canvas, 1.5);
    const n = isLow() ? 220 : 420;
    const stars = Array.from({ length: n }, () => {
      const big = Math.random() < 0.06;
      return {
        x: Math.random(), y: Math.random() ** 1.35 * 0.62,
        r: big ? 1.2 + Math.random() * 1.1 : 0.35 + Math.random() * 0.75,
        a: 0.35 + Math.random() * 0.65, ph: Math.random() * 6.28, sp: 0.4 + Math.random() * 2.2,
        c: Math.random() < 0.2 ? "210,226,255" : Math.random() < 0.15 ? "255,236,206" : "255,255,255",
      };
    });
    const glow = softDot("230,238,255", 14, 0.2);
    let shoot = null;
    let wait = 5 + Math.random() * 7;
    const stop = onFrame((dt) => {
      const night = nightRef.current;
      ctx.clearRect(0, 0, size.w, size.h);
      if (night < 0.03) return;
      for (const s of stars) {
        if (!still) s.ph += dt * s.sp;
        const tw = still ? 1 : 0.65 + 0.35 * Math.sin(s.ph) * Math.sin(s.ph * 0.37 + 1);
        ctx.globalAlpha = s.a * tw * night;
        ctx.fillStyle = `rgb(${s.c})`;
        ctx.beginPath(); ctx.arc(s.x * size.w, s.y * size.h, s.r, 0, 6.283); ctx.fill();
        if (s.r > 1.2) { ctx.globalAlpha *= 0.5; ctx.drawImage(glow, s.x * size.w - 7, s.y * size.h - 7, 14, 14); }
      }
      // a shooting star: a short bright streak that fades
      if (!still && night > 0.6) {
        wait -= dt;
        if (!shoot && wait <= 0) {
          shoot = { x: 0.25 + Math.random() * 0.6, y: 0.05 + Math.random() * 0.25, t: 0, dx: -(0.25 + Math.random() * 0.2), dy: 0.1 + Math.random() * 0.08 };
          wait = 6 + Math.random() * 10;
        }
        if (shoot) {
          shoot.t += dt / 1.1;
          const k = shoot.t;
          const hx = (shoot.x + shoot.dx * k) * size.w; const hy = (shoot.y + shoot.dy * k) * size.h;
          const tx = hx - shoot.dx * size.w * 0.12; const ty = hy - shoot.dy * size.h * 0.12;
          const g = ctx.createLinearGradient(hx, hy, tx, ty);
          g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(1, "rgba(255,255,255,0)");
          ctx.globalAlpha = Math.sin(Math.min(1, k) * Math.PI) * night;
          ctx.strokeStyle = g; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
          if (k >= 1) shoot = null;
        }
      }
      ctx.globalAlpha = 1;
    });
    return () => { stop(); dispose(); };
  }, [nightRef]);
  return (
    <>
      <div className="dw-milky" />
      <canvas className="dw-stars" ref={ref} aria-hidden="true" />
    </>
  );
}

// strength 0..1: how dark the night is outside the circle of light
export function Lantern({ strength = 0.6 }) {
  const ref = useRef(null);
  useEffect(() => {
    startLooking();
    let x = 0.5; let y = 0.5;
    let tx = 0.5; let ty = 0.5;
    const onTouch = (event) => { const p = event.touches?.[0] || event; tx = p.clientX / window.innerWidth; ty = p.clientY / window.innerHeight; };
    window.addEventListener("pointermove", onTouch, { passive: true });
    window.addEventListener("pointerdown", onTouch, { passive: true });
    const stop = onFrame((dt) => {
      if (look.source === "tilt") { tx = 0.5 + look.x * 0.4; ty = 0.5 + look.y * 0.4; }
      const k = reducedMotion() ? 1 : 1 - Math.exp(-dt * 6);
      x += (tx - x) * k; y += (ty - y) * k;
      const el = ref.current;
      if (el) { el.style.setProperty("--lx", `${(x * 100).toFixed(2)}%`); el.style.setProperty("--ly", `${(y * 100).toFixed(2)}%`); }
    });
    return () => { stop(); window.removeEventListener("pointermove", onTouch); window.removeEventListener("pointerdown", onTouch); };
  }, []);
  return <div className="lantern" ref={ref} style={{ "--dark": strength }} aria-hidden="true" />;
}
