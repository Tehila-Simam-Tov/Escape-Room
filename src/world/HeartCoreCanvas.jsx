import React, { useEffect, useRef } from "react";

// The light of the finale, painted on one canvas: dawn rays from the chest's opening, the three-layer heart
// that rises out of the empty chest and beats slowly, the rings it sends out, and the dust of light rising up.
// It has no loop of its own: the cinema's timeline calls paint(elapsedMs, anchor) once a frame.

const BPM = 68;
const BEAT = 60000 / BPM;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// the heart curve, unit size (about -1..1 across), point up = negative y
const HEART = (() => {
  const pts = [];
  for (let i = 0; i <= 120; i += 1) {
    const t = (i / 120) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push([x / 17, -(y - 2.5) / 17]);
  }
  return pts;
})();
// the vertices of the golden frame (as in the room of the good heart)
const FRAME = Array.from({ length: 12 }, (_, i) => {
  const t = Math.PI + (Math.PI * 2 * i) / 12;
  const x = 16 * Math.sin(t) ** 3;
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return [x / 17, -(y - 2.5) / 17];
});

function heartPath(ctx, cx, cy, r) {
  ctx.beginPath();
  HEART.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * r, cy + y * r) : ctx.moveTo(cx + x * r, cy + y * r)));
  ctx.closePath();
}

// a gentle heartbeat: a soft double swell each beat, never a jolt
function beat(ms) {
  const p = (ms % BEAT) / BEAT;
  const a = Math.exp(-((p - 0.12) ** 2) / 0.006);
  const b = Math.exp(-((p - 0.34) ** 2) / 0.01) * 0.55;
  return a + b;
}

export function HeartCoreCanvas({ painterRef, still = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let w = 0;
    let h = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    resize();
    window.addEventListener("resize", resize);

    // dust of light: each mote rises slowly from the opening and fades
    const motes = Array.from({ length: still ? 0 : 70 }, () => ({ x: Math.random() * 2 - 1, life: Math.random(), speed: 0.05 + Math.random() * 0.08, size: 0.6 + Math.random() * 1.6, sway: Math.random() * Math.PI * 2 }));
    let last = 0;

    painterRef.current = (ms, anchor) => {
      if (!anchor) return;
      const dt = last ? Math.min(0.05, Math.max(0, (ms - last) / 1000)) : 0;
      last = ms;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const { x: cx, rim, width } = anchor;

      const dawn = smooth(3600, 6500, ms); // the light out of the slit
      const rise = smooth(6500, 10200, ms); // the heart coming up
      const wake = smooth(6500, 8200, ms); // the heart's light coming on
      const frame = smooth(9000, 11500, ms); // the golden frame around it

      // dawn rays: a soft fan from the opening, steady once they are out
      if (dawn > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const rays = 9;
        for (let i = 0; i < rays; i += 1) {
          const k = i / (rays - 1) - 0.5;
          const sway = Math.sin(ms / 5200 + i * 1.7) * 0.02;
          const ang = -Math.PI / 2 + (k * 1.15 + sway);
          const len = h * (0.85 + (i % 3) * 0.12);
          const spread = 0.045 + (i % 2) * 0.03;
          const bx = cx + k * width * 0.55;
          const g = ctx.createLinearGradient(bx, rim, bx + Math.cos(ang) * len, rim + Math.sin(ang) * len);
          g.addColorStop(0, `rgba(255, 245, 220, ${0.2 * dawn})`);
          g.addColorStop(0.5, `rgba(229, 180, 84, ${0.07 * dawn})`);
          g.addColorStop(1, "rgba(229, 180, 84, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(bx - width * 0.03, rim);
          ctx.lineTo(bx + Math.cos(ang - spread) * len, rim + Math.sin(ang - spread) * len);
          ctx.lineTo(bx + Math.cos(ang + spread) * len, rim + Math.sin(ang + spread) * len);
          ctx.lineTo(bx + width * 0.03, rim);
          ctx.closePath();
          ctx.fill();
        }
        // the glow in the slit itself
        const slit = ctx.createRadialGradient(cx, rim, 0, cx, rim, width * 0.6);
        slit.addColorStop(0, `rgba(255, 245, 220, ${0.55 * dawn})`);
        slit.addColorStop(0.35, `rgba(255, 184, 77, ${0.22 * dawn})`);
        slit.addColorStop(1, "rgba(255, 184, 77, 0)");
        ctx.fillStyle = slit;
        ctx.fillRect(cx - width, rim - width * 0.6, width * 2, width * 1.2);
        ctx.restore();
      }

      if (wake <= 0) return;
      const r = width * 0.17;
      const hy = rim + r * 0.9 - rise * r * 2.05; // starts below the rim, rises above it
      const pulse = 1 + beat(ms) * 0.028 * wake;
      const R = r * pulse;

      // everything of the heart is hidden below the rim while it is still inside the chest
      ctx.save();
      if (rise < 1) { ctx.beginPath(); ctx.rect(0, 0, w, rim + 2); ctx.clip(); }

      // rings of light: one every two beats, spreading out as thin golden hearts
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const ringEvery = BEAT * 2;
      const born = Math.floor((ms - 7000) / ringEvery);
      for (let k = 0; k < 3; k += 1) {
        const idx = born - k;
        if (ms < 7000 || idx < 0) continue;
        const p = (ms - 7000 - idx * ringEvery) / (ringEvery * 3);
        ctx.globalAlpha = (1 - p) * 0.5 * wake;
        ctx.strokeStyle = "#E5B454";
        ctx.lineWidth = Math.max(0.8, r * 0.025 * (1 - p));
        heartPath(ctx, cx, hy, R * (1.1 + p * 1.6));
        ctx.stroke();
      }
      ctx.restore();

      // layer 1: the halo
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const halo = ctx.createRadialGradient(cx, hy, 0, cx, hy, R * 2.6);
      halo.addColorStop(0, `rgba(255, 184, 77, ${0.42 * wake})`);
      halo.addColorStop(0.45, `rgba(229, 180, 84, ${0.16 * wake})`);
      halo.addColorStop(1, "rgba(229, 180, 84, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(cx - R * 2.6, hy - R * 2.6, R * 5.2, R * 5.2);
      ctx.restore();

      // layer 2: the body of the heart, amber-gold at the core, rose-umber at the depth
      ctx.save();
      ctx.globalAlpha = wake;
      const body = ctx.createRadialGradient(cx, hy - R * 0.2, R * 0.05, cx, hy, R * 1.15);
      body.addColorStop(0, "#FFF5DC");
      body.addColorStop(0.35, "#FFB84D");
      body.addColorStop(0.8, "#E5964A");
      body.addColorStop(1, "#D96B43");
      ctx.shadowColor = "rgba(255, 184, 77, .75)";
      ctx.shadowBlur = R * 0.55;
      ctx.fillStyle = body;
      heartPath(ctx, cx, hy, R);
      ctx.fill();
      ctx.restore();

      // layer 3: the core, a smaller, brighter heart that breathes with the beat
      ctx.save();
      ctx.globalAlpha = wake * (0.3 + beat(ms) * 0.2);
      const core = ctx.createRadialGradient(cx, hy - R * 0.15, 0, cx, hy - R * 0.1, R * 0.6);
      core.addColorStop(0, "rgba(255, 245, 220, .95)");
      core.addColorStop(1, "rgba(255, 230, 156, 0)");
      ctx.fillStyle = core;
      heartPath(ctx, cx, hy - R * 0.05, R * 0.55);
      ctx.fill();
      ctx.restore();

      // the net of light: golden lines and vertices around the heart
      if (frame > 0) {
        ctx.save();
        ctx.globalAlpha = frame * 0.85;
        ctx.strokeStyle = "#E5B454";
        ctx.lineWidth = Math.max(0.7, r * 0.012);
        const F = R * 1.3;
        ctx.beginPath();
        FRAME.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * F, hy + y * F) : ctx.moveTo(cx + x * F, hy + y * F)));
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = "#FFE69C";
        FRAME.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(cx + x * F, hy + y * F, Math.max(1.4, r * 0.03), 0, Math.PI * 2); ctx.fill(); });
        ctx.restore();
      }
      ctx.restore();

      // dust of light rising (not sinking)
      if (motes.length) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = "#FFE69C";
        motes.forEach((m) => {
          m.life += m.speed * dt;
          if (m.life > 1) { m.life = 0; m.x = Math.random() * 2 - 1; }
          const y = rim - m.life * h * 0.6;
          const x = cx + m.x * width * 0.45 + Math.sin(ms / 1700 + m.sway) * width * 0.02 * m.life;
          ctx.globalAlpha = wake * Math.sin(m.life * Math.PI) * 0.7;
          ctx.beginPath();
          ctx.arc(x, y, m.size, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }
    };

    return () => { window.removeEventListener("resize", resize); painterRef.current = null; };
  }, [still]);

  return <canvas className="finale-light" ref={canvasRef} aria-hidden="true" />;
}
