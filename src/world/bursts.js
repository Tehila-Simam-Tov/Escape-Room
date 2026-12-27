// Golden light over a screen, on one canvas: burst(x, y) – sparks thrown from a point, with a ring of light opening around it;
// rain() – gold that falls from above. Soft round grains, no flashes. The canvas works only while something is moving.
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function createBursts(canvas) {
  const g = canvas.getContext("2d");
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  const d = dot.getContext("2d");
  const light = d.createRadialGradient(16, 16, 0, 16, 16, 16);
  light.addColorStop(0, "#fffbe8");
  light.addColorStop(0.25, "rgba(255, 214, 120, .85)");
  light.addColorStop(1, "rgba(255, 150, 40, 0)");
  d.fillStyle = light;
  d.fillRect(0, 0, 32, 32);

  let list = [];
  let rings = [];
  let raining = 0;
  let frame = 0;
  let last = 0;
  const size = () => { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; };
  size();
  window.addEventListener("resize", size);

  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.globalCompositeOperation = "lighter";
    if (raining > 0) {
      raining -= dt;
      for (let i = 0; i < 4; i += 1) list.push({ x: Math.random() * canvas.width, y: -10, vx: (Math.random() - 0.5) * 40, vy: 90 + Math.random() * 190, r: 2 + Math.random() * 5, age: 0, life: 3.5 + Math.random() * 2, fall: 14, sway: Math.random() * 6 });
    }
    rings = rings.filter((r) => r.age < r.life);
    rings.forEach((r) => {
      r.age += dt;
      const k = r.age / r.life;
      const radius = r.size * (1 - (1 - k) ** 3);
      g.globalAlpha = (1 - k) ** 2 * 0.7;
      g.strokeStyle = "#ffdf9a";
      g.lineWidth = 1 + (1 - k) * 5;
      g.beginPath();
      g.arc(r.x, r.y, radius, 0, Math.PI * 2);
      g.stroke();
    });
    list = list.filter((p) => p.age < p.life && p.y < canvas.height + 20);
    list.forEach((p) => {
      p.age += dt;
      const slow = Math.exp(-dt * (p.fall ? 0.1 : 1.7));
      p.vx *= slow;
      p.vy = p.vy * slow + (p.fall || 150) * dt;
      p.x += (p.vx + Math.sin(p.age * 2 + (p.sway || 0)) * 14) * dt;
      p.y += p.vy * dt;
      const k = p.age / p.life;
      g.globalAlpha = Math.min(1, p.age * 8) * (1 - k) ** 1.3;
      g.drawImage(dot, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    });
    if (list.length || rings.length || raining > 0) frame = requestAnimationFrame(tick);
    else { frame = 0; g.clearRect(0, 0, canvas.width, canvas.height); }
  };
  const start = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };

  return {
    burst(x, y, { count = 60, force = 330, ring = 130 } = {}) {
      if (reduced()) return;
      for (let i = 0; i < count && list.length < 1400; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const v = force * (0.15 + Math.random() ** 1.6);
        list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * 0.25, r: 2 + Math.random() ** 2 * 9, age: 0, life: 0.8 + Math.random() * 1.5 });
      }
      if (ring) rings.push({ x, y, age: 0, life: 1.1, size: ring });
      start();
    },
    burstOn(el, options) {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const c = canvas.getBoundingClientRect();
      this.burst(r.left - c.left + r.width / 2, r.top - c.top + r.height / 2, options);
    },
    rain(seconds) { if (!reduced()) { raining = seconds; start(); } },
    stop() { cancelAnimationFrame(frame); window.removeEventListener("resize", size); },
  };
}
