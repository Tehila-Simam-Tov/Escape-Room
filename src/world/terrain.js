// Procedural desert terrain, drawn as SVG paths in a 1600 x 900 frame.
// Everything is seeded, so the same desert is drawn on every visit.
// The sun stands to the upper right: every dune has a gentle, lit windward face on the right
// and a steep slip face in shadow on the left, divided by a sharp crest.

export const VW = 1600;
export const VH = 900;

export function rng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const f1 = (n) => Math.round(n * 10) / 10;

// ---------- far mountains: a rocky ridge by midpoint displacement ----------
export function ridgePath(seed, { base, top, rough = 0.55, steps = 7, x0 = -80, x1 = VW + 80 }) {
  const rand = rng(seed);
  const n = 2 ** steps;
  const ys = new Array(n + 1);
  ys[0] = base - (base - top) * (0.3 + rand() * 0.3);
  ys[n] = base - (base - top) * (0.2 + rand() * 0.3);
  let span = (base - top) * 0.9;
  for (let size = n; size > 1; size /= 2) {
    for (let i = size / 2; i < n; i += size) {
      const mid = (ys[i - size / 2] + ys[i + size / 2]) / 2;
      ys[i] = mid + (rand() - 0.5) * span;
    }
    span *= rough;
  }
  const pts = ys.map((y, i) => [x0 + ((x1 - x0) * i) / n, Math.max(top, Math.min(base, y))]);
  return { d: `M${x0},${VH + 60} ` + pts.map(([x, y]) => `L${f1(x)},${f1(y)}`).join(" ") + ` L${x1},${VH + 60} Z`, pts };
}

// Lit facets on a ridge: the segments that face the sun (the ridge falls away to the right).
export function ridgeFacets(pts, depth = 26) {
  let d = "";
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [xa, ya] = pts[i];
    const [xb, yb] = pts[i + 1];
    if (yb > ya + 1.5) d += `M${f1(xa)},${f1(ya)} L${f1(xb)},${f1(yb)} L${f1(xb - 6)},${f1(yb + depth)} L${f1(xa - 10)},${f1(ya + depth * 0.7)} Z `;
  }
  return d;
}

// ---------- dunes ----------
// A dune: crest at (x, y); slip face (left) reaches `l` px, windward face (right) reaches `r` px, down to `base`.
function duneY(p, x, base) {
  const h = base - p.y;
  if (x <= p.x) {
    const t = Math.min(1, (p.x - x) / p.l);
    // slip face: falls steeply under the sharp crest, then rounds into the valley
    return p.y + h * (1 - (1 - t) ** 1.9);
  }
  const t = Math.min(1, (x - p.x) / p.r);
  // windward back: rounded, stays high near the crest
  return p.y + h * (t * t * (1.6 - 0.6 * t));
}

export function duneRow(peaks, base, { step = 5, x0 = -80, x1 = VW + 80 } = {}) {
  const sky = (x) => peaks.reduce((min, p) => Math.min(min, duneY(p, x, base)), base);
  const xs = [];
  for (let x = x0; x <= x1; x += step) xs.push(x);
  const top = xs.map((x) => [x, sky(x)]);
  const outline = `M${x0},${VH + 60} ` + top.map(([x, y]) => `L${f1(x)},${f1(y)}`).join(" ") + ` L${x1},${VH + 60} Z`;

  // Slip faces: from the crest along the skyline down to the valley, then a soft curve along the foot
  // of the slope, and up the crest line, which bends toward the viewer. Rounded everywhere except the crest.
  const shadows = peaks.map((p) => {
    const h = base - p.y;
    const left = [];
    for (let x = p.x; x >= p.x - p.l; x -= step) left.push([x, sky(x)]);
    const [fx, fy] = left[left.length - 1];
    const lowX = p.x - p.l * 0.42;
    const lowY = p.y + h * 1.18;
    const knee = [p.x + p.r * 0.03, p.y + h * 0.62];
    return `M${f1(p.x)},${f1(sky(p.x))} ` + left.map(([x, y]) => `L${f1(x)},${f1(y)}`).join(" ")
      + ` C${f1(fx + p.l * 0.06)},${f1(fy + h * 0.16)} ${f1(lowX - p.l * 0.3)},${f1(lowY)} ${f1(lowX)},${f1(lowY)}`
      + ` C${f1(lowX + p.l * 0.28)},${f1(lowY)} ${f1(knee[0] - p.l * 0.05)},${f1(knee[1] + h * 0.22)} ${f1(knee[0])},${f1(knee[1])}`
      + ` C${f1(knee[0] + 2)},${f1(knee[1] - h * 0.25)} ${f1(p.x + 3)},${f1(p.y + h * 0.12)} ${f1(p.x)},${f1(sky(p.x))} Z`;
  });

  // Crest highlight: a thin bright line along the windward edge, just right of each crest.
  const crests = peaks.map((p) => {
    const pts = [];
    for (let x = p.x; x <= p.x + p.r * 0.55; x += step) pts.push([x, sky(x) + 1.2]);
    return "M" + pts.map(([x, y]) => `${f1(x)},${f1(y)}`).join(" L");
  });

  return { outline, shadows, crests, sky };
}

// Wind ripples: fine wavy lines that follow the dune's contour.
export function ripples(sky, seed, { from = 14, gap = 11, count = 40, x0 = -80, x1 = VW + 80, amp = 2.2, grow = 1.08 } = {}) {
  const rand = rng(seed);
  const lines = [];
  let d = from;
  let g = gap;
  for (let k = 0; k < count; k += 1) {
    // at every depth, a few short ripples scattered across the dune
    for (let m = 0; m < 3; m += 1) {
      const f = 0.012 + rand() * 0.012;
      const ph = rand() * 6.28;
      const a = amp * (0.6 + rand() * 0.8);
      const start = x0 + rand() * (x1 - x0);
      const len = 90 + rand() * 420;
      const dd = d + (rand() - 0.5) * g * 0.8;
      const pts = [];
      for (let x = start; x <= Math.min(x1, start + len); x += 9) {
        pts.push([x, sky(x) + dd + Math.sin(x * f + ph) * a + Math.sin(x * f * 2.7 + ph * 1.3) * a * 0.35]);
      }
      if (pts.length > 2) lines.push("M" + pts.map(([x, y]) => `${f1(x)},${f1(y)}`).join(" L"));
    }
    d += g * (0.75 + rand() * 0.5);
    g *= grow;
  }
  return lines.join(" ");
}

// Pebbles on the near sand.
export function pebbles(seed, n, { yMin, yMax }) {
  const rand = rng(seed);
  return Array.from({ length: n }, () => {
    const y = yMin + rand() * (yMax - yMin);
    const s = (0.4 + rand()) * (0.5 + (y - yMin) / (yMax - yMin));
    return { x: rand() * VW, y, rx: f1(5 + s * 9), ry: f1(2.6 + s * 4.5), rot: f1((rand() - 0.5) * 30) };
  });
}
