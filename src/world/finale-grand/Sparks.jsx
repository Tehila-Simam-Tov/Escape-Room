import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

// Golden sparks over the film: rise() – a stream out of the chest · burst() – a fountain of light · drift() – a few, slow, at the end.
const MAX = 900;

export const Sparks = forwardRef(function Sparks({ still }, ref) {
  const canvasRef = useRef(null);
  const api = useRef({});
  useImperativeHandle(ref, () => ({ rise: () => api.current.rise?.(), burst: () => api.current.burst?.(), drift: () => api.current.drift?.() }), []);

  useEffect(() => {
    if (still) return undefined;
    const canvas = canvasRef.current;
    const g = canvas.getContext("2d");
    const dot = document.createElement("canvas");
    dot.width = dot.height = 32;
    const d = dot.getContext("2d");
    const grad = d.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, "rgba(255,250,225,1)"); grad.addColorStop(0.25, "rgba(255,214,120,.85)"); grad.addColorStop(1, "rgba(255,150,40,0)");
    d.fillStyle = grad; d.fillRect(0, 0, 32, 32);

    let w = 0; let h = 0; let frame = 0; let last = 0; let stream = 0; let slow = false;
    let list = [];
    const size = () => { w = canvas.width = canvas.clientWidth; h = canvas.height = canvas.clientHeight; };
    size();
    window.addEventListener("resize", size);

    const add = (speed, spread) => {
      if (list.length >= MAX) return;
      const a = -Math.PI / 2 + (Math.random() - 0.5) * spread;
      const v = h * speed * (0.35 + Math.random() * 0.75);
      list.push({ x: w * (0.5 + (Math.random() - 0.5) * 0.09), y: h * 0.62, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2 + Math.random() ** 3 * h * 0.014, age: 0, life: 2 + Math.random() * 3.4, p: Math.random() * 6.3, g: 0.2 });
    };
    const start = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (stream > 0) { stream -= dt; for (let i = 0; i < 5; i += 1) add(0.7, 0.8); }
      if (slow && list.length < 70) list.push({ x: Math.random() * w, y: h * (0.5 + Math.random() * 0.6), vx: h * 0.012, vy: -h * (0.012 + Math.random() * 0.025), r: 2 + Math.random() * h * 0.006, age: 0, life: 6 + Math.random() * 7, p: Math.random() * 6.3, g: 0 });
      g.clearRect(0, 0, w, h);
      g.globalCompositeOperation = "lighter";
      list = list.filter((s) => s.age < s.life);
      list.forEach((s) => {
        s.age += dt;
        const drag = s.g ? Math.exp(-dt * 0.9) : 1;
        s.vx *= drag; s.vy = s.vy * drag + s.g * h * dt * 0.55;
        s.x += (s.vx + Math.sin(s.age * 1.6 + s.p) * h * 0.012) * dt; s.y += s.vy * dt;
        const k = s.age / s.life;
        g.globalAlpha = Math.min(1, s.age * 5) * (1 - k) ** 1.2;
        g.drawImage(dot, s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
      });
      if (list.length || stream > 0 || slow) frame = requestAnimationFrame(tick); else { frame = 0; g.clearRect(0, 0, w, h); }
    }
    api.current = {
      rise: () => { slow = false; stream = 5; start(); },
      burst: () => { for (let i = 0; i < 300; i += 1) add(1.5, 2.3); start(); },
      drift: () => { slow = true; start(); },
    };
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", size); api.current = {}; };
  }, [still]);

  return <canvas ref={canvasRef} className="fg-sparks" />;
});
