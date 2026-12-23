
import React, { useId } from "react";

// A painted portrait of one boy (the same character in every picture), drawn in SVG with soft light and shade.
// `feature` changes a facial trait and marks it; `expression` changes the feeling shown on the face.
// The coordinates (300 × 350) match MARKS below: eyes at y 186, brows at y 160, mouth near y 248, chin near y 300.

const SKIN_LIGHT = "#fde6cf";
const SKIN = "#f2c9a2";
const SKIN_MID = "#e2ad83";
const SKIN_DEEP = "#c98a62";
const HAIR = "#3b2416";
const HAIR_LIGHT = "#7a5236";
const LIP = "#c8706a";
const LIP_DARK = "#8e3d37";
const LINE = "#2b1a10";

// The line between the lips, for every expression (the lips are built around it).
const MOUTHS = {
  neutral: "M131 248 Q150 253 169 248",
  smile: "M124 243 Q150 264 176 243",
  sad: "M129 257 Q150 244 171 257",
  worry: "M128 253 Q139 246 150 251 Q161 256 172 250",
  angry: "M128 255 Q150 247 172 255",
  shy: "M137 249 Q151 256 165 248",
  tired: "M135 252 Q150 254 165 252",
  proud: "M123 242 Q150 262 177 242",
  thinking: "M136 253 Q152 251 168 245",
  relief: "M129 246 Q150 261 171 246",
};

// open: how wide the lids are (top, bottom); look: where the eyes look.
const EXPRESSIONS = {
  neutral: { mouth: "neutral", brow: 0, browIn: 0, eye: { top: 1, bottom: 1 } },
  joy: { mouth: "joy", brow: -4, browIn: 0, eye: { smile: true }, blush: 0.55 },
  sad: { mouth: "sad", brow: 1, browIn: -10, eye: { top: 0.78, bottom: 1, dy: 3.5 }, wet: true },
  surprise: { mouth: "surprise", brow: -13, browIn: 0, eye: { top: 1.38, bottom: 1.18, iris: 0.86 } },
  worry: { mouth: "worry", brow: -3, browIn: -10, eye: { top: 1.08, bottom: 1 }, drop: true },
  angry: { mouth: "angry", brow: 5, browIn: 11, eye: { top: 0.58, bottom: 0.9 } },
  shy: { mouth: "shy", brow: -2, browIn: -4, eye: { top: 0.84, bottom: 1, dx: -5.5, dy: 3.5 }, blush: 1 },
  tired: { mouth: "tired", brow: 3, browIn: -2, eye: { top: 0.42, bottom: 0.95, dy: 2 } },
  proud: { mouth: "proud", brow: -5, browIn: 2, eye: { top: 0.72, bottom: 0.7 }, chinUp: true, blush: 0.3 },
  thinking: { mouth: "thinking", brow: 0, browIn: 0, eye: { top: 1, bottom: 1, dx: 4, dy: -4.5 }, oneBrow: true, dots: true },
  relief: { mouth: "relief", brow: -4, browIn: -5, eye: { closed: true }, puff: true },
};

const MARKS = {
  highForehead: [150, 118, 70, 32],
  dimples: [150, 236, 76, 22],
  thickBrows: [150, 160, 66, 18],
  strongChin: [150, 300, 34, 22],
  bigEyes: [150, 184, 66, 24],
  roundFace: [150, 210, 118, 128],
  straightNose: [150, 212, 18, 34],
  unibrow: [150, 160, 50, 16],
  fullLips: [150, 250, 34, 18],
  weakChin: [150, 286, 30, 18],
};

// One eye: almond shape, iris with depth, lids, crease and lashes. `side` is -1 (left) or 1 (right).
function Eye({ id, x, y, side, ex, big }) {
  const w = big ? 26 : 20.5;
  const h = big ? 14 : 10.5;
  const r = (big ? 14 : 10.8) * (ex.iris || 1);
  const outer = x - side * w; // outer corner
  const inner = x + side * w;
  const clip = `${id}-eye${side}`;

  if (ex.closed || ex.smile) {
    // Closed (relief) curves down; smiling eyes are a soft crescent pushed up by the cheeks.
    const lift = ex.smile ? -7 : 5;
    const d = `M${outer} ${y + 1} Q${x} ${y + lift} ${inner} ${y + 1}`;
    return (
      <g>
        <path d={`M${outer - side * 2} ${y - 10} Q${x} ${y - 21} ${inner} ${y - 9}`} stroke={SKIN_DEEP} strokeWidth="1.6" fill="none" opacity=".45" />
        <path d={d} stroke={LINE} strokeWidth="3.4" fill="none" strokeLinecap="round" />
        {ex.smile && <path d={`M${outer + side * 3} ${y + 8} Q${x} ${y + 3} ${inner - side * 3} ${y + 8}`} stroke={SKIN_DEEP} strokeWidth="1.6" fill="none" opacity=".5" />}
        {[0.12, 0.3, 0.5].map((t, i) => {
          const px = outer + (inner - outer) * t;
          const py = y + 1 + (ex.smile ? -5 : 3) * Math.sin(Math.PI * t);
          return <path key={i} d={`M${px} ${py} l${-side * (4 - i)} ${ex.smile ? -3 : 4}`} stroke={LINE} strokeWidth="1.6" strokeLinecap="round" />;
        })}
      </g>
    );
  }

  const top = h * 1.55 * (ex.top ?? 1);
  const bottom = h * 1.1 * (ex.bottom ?? 1);
  const almond = `M${outer} ${y} Q${x - side * 4} ${y - top} ${inner} ${y - 1} Q${x} ${y + bottom} ${outer} ${y}Z`;
  const cx = x + (ex.dx || 0);
  const cy = y + 1 + (ex.dy || 0);
  return (
    <g>
      <clipPath id={clip}><path d={almond} /></clipPath>
      {/* socket shadow and crease */}
      <path d={`M${outer - side * 4} ${y - 2} Q${x - side * 3} ${y - top - 9} ${inner + side * 3} ${y - 4}`} stroke={SKIN_MID} strokeWidth="7" fill="none" opacity=".45" filter={`url(#${id}-soft)`} />
      <path d={`M${outer - side * 1} ${y - 4} Q${x - side * 4} ${y - top - 6} ${inner} ${y - 5}`} stroke={SKIN_DEEP} strokeWidth="1.5" fill="none" opacity=".55" />
      <g clipPath={`url(#${clip})`}>
        <rect x={x - 30} y={y - 30} width="60" height="60" fill={`url(#${id}-sclera)`} />
        <circle cx={cx} cy={cy} r={r} fill={`url(#${id}-iris)`} />
        {/* iris fibres radiating from the pupil */}
        {Array.from({ length: 18 }, (_, k) => {
          const a = (k / 18) * Math.PI * 2;
          return <path key={k} d={`M${cx + Math.cos(a) * r * 0.45} ${cy + Math.sin(a) * r * 0.45} L${cx + Math.cos(a) * r * 0.92} ${cy + Math.sin(a) * r * 0.92}`} stroke={k % 2 ? "#e9b56a" : "#4a2810"} strokeWidth=".7" opacity=".45" />;
        })}
        <circle cx={cx} cy={cy} r={r * 0.55} fill="none" stroke="#f4c77e" strokeWidth="1.2" opacity=".35" />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1d0f06" strokeWidth="1.8" opacity=".85" />
        <circle cx={cx} cy={cy} r={r * 0.4} fill="#0d0603" />
        {/* reflections: a window of light, a second small glint and a sparkle */}
        <ellipse cx={cx + r * 0.32} cy={cy - r * 0.36} rx={r * 0.27} ry={r * 0.22} fill="#fff" opacity=".97" />
        <circle cx={cx - r * 0.34} cy={cy + r * 0.3} r={r * 0.11} fill="#fff" opacity=".8" />
        <path d={`M${cx + r * 0.62} ${cy - r * 0.74} l${r * 0.07} ${r * 0.2} l${r * 0.2} ${r * 0.07} l${-r * 0.2} ${r * 0.07} l${-r * 0.07} ${r * 0.2} l${-r * 0.07} ${-r * 0.2} l${-r * 0.2} ${-r * 0.07} l${r * 0.2} ${-r * 0.07}Z`} fill="#fffbe8" opacity=".9" />
        <path d={`M${cx - r} ${cy + r * 0.2} Q${cx} ${cy + r * 1.1} ${cx + r} ${cy + r * 0.2}`} stroke="#ffd79a" strokeWidth="1.4" fill="none" opacity=".35" />
        {/* shadow of the upper lid on the eyeball */}
        <path d={`M${x - 30} ${y - 30} L${x + 30} ${y - 30} L${x + 30} ${y - top * 0.55} Q${x} ${y - top * 0.2} ${x - 30} ${y - top * 0.55}Z`} fill="#6b4a36" opacity=".28" />
        {ex.wet && <path d={`M${outer} ${y + 2} Q${x} ${y + bottom - 1} ${inner} ${y + 1}`} stroke="#bfe3f2" strokeWidth="2" fill="none" opacity=".8" />}
      </g>
      {/* upper lid line, heavier toward the outer corner, with lashes */}
      <path d={`M${inner} ${y - 1} Q${x - side * 4} ${y - top} ${outer} ${y}`} stroke={LINE} strokeWidth="3.2" fill="none" strokeLinecap="round" />
      <path d={`M${x - side * 6} ${y - top * 0.82} Q${outer + side * 3} ${y - top * 0.6} ${outer - side * 3} ${y - 2}`} stroke={LINE} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M${outer + side * (2 + i * 4)} ${y - 1 - i * 2.4 * (ex.top ?? 1)} l${-side * (4.5 - i)} ${-2.5 - i * 0.6}`} stroke={LINE} strokeWidth="1.5" strokeLinecap="round" />
      ))}
      {/* lower lid */}
      <path d={`M${outer + side * 2} ${y + 1} Q${x} ${y + bottom + 0.5} ${inner} ${y}`} stroke={SKIN_DEEP} strokeWidth="1.4" fill="none" opacity=".7" />
      <circle cx={inner - side * 1.5} cy={y} r="1.8" fill="#e59a8e" opacity=".8" />
    </g>
  );
}

// A brow as a tapered, slightly arched shape with a few hairs.
function Brow({ inner, outer, thick }) {
  const [xi, yi] = inner;
  const [xo, yo] = outer;
  const mx = (xi + xo) / 2;
  const my = Math.min(yi, yo) - 5;
  const ti = thick;
  const to = thick * 0.45;
  const d = `M${xi} ${yi - ti / 2} Q${mx} ${my - ti / 2} ${xo} ${yo - to / 2} Q${xo + (xo - xi) * 0.04} ${yo} ${xo} ${yo + to / 2} Q${mx} ${my + ti / 2} ${xi} ${yi + ti / 2}Z`;
  return (
    <g>
      <path d={d} fill={HAIR} />
      {[0.15, 0.35, 0.55, 0.75].map((t) => {
        const px = xi + (xo - xi) * t;
        const py = yi + (yo - yi) * t - 4 * Math.sin(Math.PI * t);
        return <path key={t} d={`M${px} ${py + ti * 0.3} l${(xo - xi) * 0.08} ${-ti * 0.6}`} stroke={HAIR_LIGHT} strokeWidth="1" opacity=".55" />;
      })}
    </g>
  );
}

// Lips that follow the line of the mouth.
function Lips({ id, d, full }) {
  return (
    <g>
      <path d={d} stroke={LIP} strokeWidth={full ? 11 : 6.5} fill="none" strokeLinecap="round" transform={`translate(0 ${full ? -3.5 : -2.5})`} opacity=".85" />
      <path d={d} stroke={LIP} strokeWidth={full ? 14 : 9} fill="none" strokeLinecap="round" transform={`translate(0 ${full ? 6 : 4.5})`} opacity=".7" filter={`url(#${id}-soft)`} />
      <path d={d} stroke="#fff" strokeWidth={full ? 4 : 2.5} fill="none" strokeLinecap="round" transform={`translate(0 ${full ? 8 : 6})`} opacity=".22" filter={`url(#${id}-soft)`} />
      <path d={d} stroke={LIP_DARK} strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </g>
  );
}

export function Face({ feature, expression = "neutral", marked = true, className = "" }) {
  const id = `f${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const ex = EXPRESSIONS[expression] || EXPRESSIONS.neutral;
  const f = feature || "";
  const round = f === "roundFace";
  const chinY = f === "strongChin" ? 316 : f === "weakChin" ? 284 : 300;
  const chinW = f === "strongChin" ? 30 : f === "weakChin" ? 15 : 22;
  const top = f === "highForehead" ? 84 : 104;
  const faceD = round
    ? `M150 ${top - 8} C 236 ${top - 8} 258 160 258 214 C 258 268 214 306 150 306 C 86 306 42 268 42 214 C 42 160 64 ${top - 8} 150 ${top - 8}Z`
    : `M150 ${top} C 222 ${top} 240 150 240 196 C 240 246 214 ${chinY - 26} ${150 + chinW} ${chinY - 4} Q150 ${chinY + 4} ${150 - chinW} ${chinY - 4} C 86 ${chinY - 26} 60 246 60 196 C 60 150 78 ${top} 150 ${top}Z`;
  const sideL = round ? 46 : 62;
  const sideR = round ? 254 : 238;
  const browW = f === "thickBrows" ? 11 : 6.5;
  const browY = 160 + (ex.brow || 0);
  const tilt = ex.browIn || 0;
  const raise = ex.oneBrow ? 9 : 0;
  const hairTop = top - 22;
  const mark = MARKS[f];
  const hairD = `M${sideL + 4} 178 C ${sideL + 2} ${hairTop + 30} 104 ${hairTop} 150 ${hairTop} C 196 ${hairTop} ${sideR - 2} ${hairTop + 30} ${sideR - 4} 178 C ${sideR - 14} ${top + 24} 188 ${top + 9} 150 ${top + 11} C 112 ${top + 9} ${sideL + 14} ${top + 24} ${sideL + 4} 178Z`;
  const mouthKey = f === "dimples" ? "smile" : ex.mouth;

  return (
    <svg className={`face-art ${className}`} viewBox="0 0 300 350" role="img" aria-label="דיוקן של ילד">
      <defs>
        <radialGradient id={`${id}-bg`} cx="62%" cy="30%" r="85%">
          <stop offset="0" stopColor="#f7ead2" />
          <stop offset=".55" stopColor="#d9c09a" />
          <stop offset="1" stopColor="#8a6d4c" />
        </radialGradient>
        <radialGradient id={`${id}-skin`} cx="58%" cy="36%" r="72%">
          <stop offset="0" stopColor={SKIN_LIGHT} />
          <stop offset=".55" stopColor={SKIN} />
          <stop offset="1" stopColor={SKIN_MID} />
        </radialGradient>
        <radialGradient id={`${id}-iris`} cx="50%" cy="58%" r="55%">
          <stop offset="0" stopColor="#f0b25c" />
          <stop offset=".38" stopColor="#a8642a" />
          <stop offset=".75" stopColor="#5b3215" />
          <stop offset="1" stopColor="#2a1608" />
        </radialGradient>
        <radialGradient id={`${id}-sclera`} cx="50%" cy="60%" r="60%">
          <stop offset="0" stopColor="#fffdf8" />
          <stop offset=".7" stopColor="#f5ece0" />
          <stop offset="1" stopColor="#dcc7b2" />
        </radialGradient>
        <linearGradient id={`${id}-palace`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a1f12" />
          <stop offset=".5" stopColor="#6b3a1e" />
          <stop offset="1" stopColor="#2a140a" />
        </linearGradient>
        <radialGradient id={`${id}-window`} cx="50%" cy="35%" r="70%">
          <stop offset="0" stopColor="#fff6d8" />
          <stop offset=".45" stopColor="#ffd27a" />
          <stop offset="1" stopColor="#c27a2c" />
        </radialGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff0b8" />
          <stop offset=".35" stopColor="#e3b04f" />
          <stop offset=".7" stopColor="#9a6a1f" />
          <stop offset="1" stopColor="#f2cf7a" />
        </linearGradient>
        <linearGradient id={`${id}-velvet`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2a0f2e" />
          <stop offset=".3" stopColor="#5c2266" />
          <stop offset=".55" stopColor="#7b3388" />
          <stop offset="1" stopColor="#24092a" />
        </linearGradient>
        <radialGradient id={`${id}-warm`} cx="70%" cy="20%" r="90%">
          <stop offset="0" stopColor="#ffd88a" stopOpacity=".35" />
          <stop offset=".5" stopColor="#ffb75a" stopOpacity=".08" />
          <stop offset="1" stopColor="#000" stopOpacity=".35" />
        </radialGradient>
        <linearGradient id={`${id}-hair`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5a3823" />
          <stop offset=".6" stopColor={HAIR} />
          <stop offset="1" stopColor="#24150c" />
        </linearGradient>
        <radialGradient id={`${id}-kippa`} cx="40%" cy="30%" r="80%">
          <stop offset="0" stopColor="#4a3a7a" />
          <stop offset=".6" stopColor="#1e1640" />
          <stop offset="1" stopColor="#0b0818" />
        </radialGradient>
        <linearGradient id={`${id}-shirt`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#d9dbe0" />
          <stop offset=".45" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9ccd3" />
        </linearGradient>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3" /></filter>
        <filter id={`${id}-blur`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7" /></filter>
        <clipPath id={`${id}-face`}><path d={faceD} /></clipPath>
        <clipPath id={`${id}-hairclip`}><path d={hairD} /></clipPath>
      </defs>

      {/* a palace hall: arched window full of golden light, columns, and soft glowing lamps out of focus */}
      <rect width="300" height="350" fill={`url(#${id}-palace)`} />
      <g filter={`url(#${id}-soft)`}>
        <path d="M190 260 L190 70 Q240 6 290 70 L290 260Z" fill={`url(#${id}-window)`} opacity=".9" />
        <path d="M240 34 L240 260 M190 140 L290 140" stroke="#6b3a17" strokeWidth="5" opacity=".55" />
        <path d="M10 260 L10 90 Q50 40 90 90 L90 260Z" fill={`url(#${id}-window)`} opacity=".35" />
        <rect x="160" y="40" width="20" height="300" fill="#4a2512" opacity=".8" />
        <rect x="100" y="40" width="16" height="300" fill="#4a2512" opacity=".6" />
        <rect x="0" y="262" width="300" height="88" fill="#3a1c0c" opacity=".7" />
      </g>
      <g filter={`url(#${id}-blur)`}>
        {[[28, 52, 13, .55], [72, 30, 9, .4], [268, 300, 16, .45], [24, 286, 11, .4], [212, 30, 8, .6], [132, 26, 7, .35]].map(([bx, by, br, bo], k) => (
          <circle key={k} cx={bx} cy={by} r={br} fill="#ffe2a0" opacity={bo} />
        ))}
      </g>
      <ellipse cx="236" cy="96" rx="80" ry="70" fill="#fff4cc" opacity=".35" filter={`url(#${id}-blur)`} />

      <g transform={ex.chinUp ? "rotate(-3 150 210) translate(0 -4)" : undefined}>
        {/* shoulders, shirt and collar */}
        <path d="M24 390 L30 350 C 40 316 88 300 150 300 C 212 300 260 316 270 350 L276 390Z" fill={`url(#${id}-shirt)`} />
        <path d="M118 286 L118 322 Q150 336 182 322 L182 286Z" fill={SKIN_MID} />
        <ellipse cx="150" cy={chinY + 4} rx="36" ry="12" fill={SKIN_DEEP} opacity=".55" filter={`url(#${id}-soft)`} />
        <path d="M112 306 L150 330 L132 346 L104 318Z" fill="#fff" stroke="#c8ccd4" strokeWidth="1.5" />
        <path d="M188 306 L150 330 L168 346 L196 318Z" fill="#fff" stroke="#c8ccd4" strokeWidth="1.5" />
        <circle cx="150" cy="340" r="2.6" fill="#d5d8de" />
        <path d="M24 390 L30 350 C 40 318 80 304 112 306 L136 350 L120 390Z" fill={`url(#${id}-velvet)`} />
        <path d="M276 390 L270 350 C 260 318 220 304 188 306 L164 350 L180 390Z" fill={`url(#${id}-velvet)`} />
        <path d="M112 306 L136 350 L120 390 M188 306 L164 350 L180 390" stroke={`url(#${id}-gold)`} strokeWidth="3" fill="none" />
        <path d="M60 330 Q72 322 86 326" stroke="#c48bd0" strokeWidth="5" fill="none" opacity=".25" filter={`url(#${id}-soft)`} />
        {[[128, 364], [172, 364]].map(([bx, by]) => <circle key={bx} cx={bx} cy={by} r="4.5" fill={`url(#${id}-gold)`} stroke="#6b4512" strokeWidth=".8" />)}

        {/* ears */}
        {[[sideL, 1], [sideR, -1]].map(([ex0, s]) => (
          <g key={s}>
            <ellipse cx={ex0} cy="206" rx="14" ry="23" fill={SKIN_MID} />
            <path d={`M${ex0 + s * 4} 192 q${-s * 9} 8 ${-s * 2} 26`} stroke={SKIN_DEEP} strokeWidth="2.5" fill="none" opacity=".7" />
          </g>
        ))}

        {/* golden rim light from the window, glowing around the head */}
        <path d={faceD} fill="none" stroke="#ffd27a" strokeWidth="10" opacity=".55" filter={`url(#${id}-blur)`} transform="translate(4 -2)" />

        {/* face with soft modelling */}
        <path d={faceD} fill={`url(#${id}-skin)`} />
        <g clipPath={`url(#${id}-face)`}>
          <path d={faceD} fill="none" stroke={SKIN_DEEP} strokeWidth="26" opacity=".32" filter={`url(#${id}-blur)`} />
          <ellipse cx="162" cy={top + 44} rx="40" ry="16" fill="#fff" opacity=".16" filter={`url(#${id}-blur)`} />
          <ellipse cx="104" cy="228" rx="22" ry="13" fill="#ef9c8a" opacity={0.16 + (ex.blush || 0) * 0.4} filter={`url(#${id}-soft)`} />
          <ellipse cx="196" cy="228" rx="22" ry="13" fill="#ef9c8a" opacity={0.16 + (ex.blush || 0) * 0.4} filter={`url(#${id}-soft)`} />
          <ellipse cx="150" cy={top + 14} rx="90" ry="16" fill="#6b3f26" opacity=".35" filter={`url(#${id}-soft)`} />
          <ellipse cx="150" cy={chinY - 10} rx={chinW + 10} ry="8" fill="#fff" opacity=".16" filter={`url(#${id}-soft)`} />
          {/* warm light on the window side of the face, glow on the cheekbones */}
          <path d={faceD} fill="none" stroke="#ffcf86" strokeWidth="14" opacity=".35" filter={`url(#${id}-soft)`} transform="translate(-5 2)" />
          <ellipse cx="200" cy="212" rx="16" ry="9" fill="#fff6e4" opacity=".28" filter={`url(#${id}-soft)`} />
          <ellipse cx="102" cy="212" rx="14" ry="8" fill="#fff6e4" opacity=".14" filter={`url(#${id}-soft)`} />
        </g>

        {/* hair with strands, side curls and a kippah */}
        <path d={hairD} fill={`url(#${id}-hair)`} />
        <g clipPath={`url(#${id}-hairclip)`} fill="none" strokeLinecap="round">
          {Array.from({ length: 22 }, (_, i) => {
            const t = i / 21;
            const x0 = sideL + 2 + (sideR - sideL - 4) * t;
            const bend = (t - 0.5) * 40;
            return <path key={i} d={`M${x0} 182 Q${x0 - bend * 0.4} ${top - 2} ${150 + bend * 0.5} ${hairTop - 4}`} stroke={i % 3 ? HAIR_LIGHT : "#1c0f07"} strokeWidth={i % 3 ? 1.2 : 1.6} opacity={i % 3 ? 0.45 : 0.5} />;
          })}
        </g>
        <path d={`M${sideL + 30} ${top - 2} Q150 ${hairTop + 2} ${sideR - 26} ${top - 4}`} stroke="#d9a873" strokeWidth="7" fill="none" opacity=".35" filter={`url(#${id}-soft)`} />
        {/* fringe: soft locks over the hairline */}
        {[108, 122, 136, 150, 164, 178, 192].map((x, i) => (
          <path key={`fr${x}`} d={`M${x - 10} ${top + 6} Q${x - 2} ${top + 20 + (i % 2) * 5} ${x + 7} ${top + 8}Z`} fill={`url(#${id}-hair)`} />
        ))}
        {/* payot: curly locks hanging in front of the ears */}
        {[[sideL + 9, 1], [sideR - 9, -1]].map(([px, s]) => {
          const curl = `M${px} 168 c ${-s * 7} 8 ${s * 7} 14 0 22 c ${-s * 7} 8 ${s * 7} 14 0 22 c ${-s * 7} 8 ${s * 7} 14 0 22 c ${-s * 6} 7 ${s * 5} 12 ${s * 1} 18`;
          return (
            <g key={`pe${s}`} fill="none" strokeLinecap="round">
              <path d={curl} stroke="#24150c" strokeWidth="7.5" />
              <path d={curl} stroke={HAIR} strokeWidth="5.5" />
              <path d={curl} stroke={HAIR_LIGHT} strokeWidth="1.4" opacity=".7" transform={`translate(${-s * 1} -1)`} />
            </g>
          );
        })}
        <path d={`M102 ${hairTop + 12} Q150 ${hairTop - 28} 198 ${hairTop + 12} Q150 ${hairTop - 1} 102 ${hairTop + 12}Z`} fill={`url(#${id}-kippa)`} />
        <path d={`M108 ${hairTop + 8} Q150 ${hairTop - 3} 192 ${hairTop + 8}`} stroke={`url(#${id}-gold)`} strokeWidth="2" fill="none" strokeDasharray="5 3" opacity=".95" />
        <path d={`M118 ${hairTop + 3} Q150 ${hairTop - 9} 182 ${hairTop + 3}`} stroke="#e8c26a" strokeWidth="1" fill="none" opacity=".6" />
        <ellipse cx="136" cy={hairTop - 6} rx="18" ry="4" fill="#fff" opacity=".12" />

        {/* brows */}
        {f === "unibrow" ? (
          <g>
            <Brow inner={[150, browY - 2]} outer={[100, browY + 2]} thick={8} />
            <Brow inner={[150, browY - 2]} outer={[200, browY + 2]} thick={8} />
          </g>
        ) : (
          <>
            <Brow inner={[142, browY + tilt]} outer={[100, browY + 2]} thick={browW} />
            <Brow inner={[158, browY + tilt - raise]} outer={[200, browY + 2 - raise]} thick={browW} />
          </>
        )}

        {/* eyes */}
        <Eye id={id} x={122} y={186} side={1} ex={ex.eye} big={f === "bigEyes"} />
        <Eye id={id} x={178} y={186} side={-1} ex={ex.eye} big={f === "bigEyes"} />
        <ellipse cx="122" cy="203" rx="14" ry="4" fill={SKIN_DEEP} opacity=".18" filter={`url(#${id}-soft)`} />
        <ellipse cx="178" cy="203" rx="14" ry="4" fill={SKIN_DEEP} opacity=".18" filter={`url(#${id}-soft)`} />

        {/* nose: bridge shade, tip light, nostrils */}
        {f === "straightNose" ? (
          <>
            <path d="M157 180 L158 224" stroke={SKIN_DEEP} strokeWidth="5" opacity=".5" filter={`url(#${id}-soft)`} />
            <path d="M143 182 L142 224" stroke={SKIN_DEEP} strokeWidth="3" opacity=".3" filter={`url(#${id}-soft)`} />
            <path d="M150 184 L150 222" stroke="#fff" strokeWidth="3" opacity=".35" filter={`url(#${id}-soft)`} />
          </>
        ) : (
          <path d="M157 192 Q160 212 158 222" stroke={SKIN_DEEP} strokeWidth="6" fill="none" opacity=".4" filter={`url(#${id}-soft)`} />
        )}
        <ellipse cx="150" cy="224" rx="8" ry="6" fill="#fff" opacity=".3" filter={`url(#${id}-soft)`} />
        <path d="M139 224 Q134 232 142 234" stroke={SKIN_DEEP} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M161 224 Q166 232 158 234" stroke={SKIN_DEEP} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <ellipse cx="144" cy="231.5" rx="3.6" ry="2" fill="#8a4f36" opacity=".75" />
        <ellipse cx="156" cy="231.5" rx="3.6" ry="2" fill="#8a4f36" opacity=".75" />
        <path d="M150 236 L150 242" stroke={SKIN_DEEP} strokeWidth="5" opacity=".25" filter={`url(#${id}-soft)`} />

        {/* dimples */}
        {f === "dimples" && (
          <>
            <path d="M115 240 q-5 7 0 12" stroke={SKIN_DEEP} strokeWidth="3" fill="none" strokeLinecap="round" opacity=".8" />
            <path d="M185 240 q5 7 0 12" stroke={SKIN_DEEP} strokeWidth="3" fill="none" strokeLinecap="round" opacity=".8" />
          </>
        )}

        {/* mouth */}
        {ex.mouth === "joy" && f !== "dimples" && f !== "fullLips" ? (
          <g>
            <clipPath id={`${id}-mouth`}><path d="M121 239 Q150 284 179 239 Q150 250 121 239Z" /></clipPath>
            <path d="M121 239 Q150 284 179 239 Q150 250 121 239Z" fill="#6e2622" />
            <g clipPath={`url(#${id}-mouth)`}>
              <path d="M118 236 Q150 250 182 236 L182 250 Q150 262 118 250Z" fill="#fbf8f2" />
              <ellipse cx="150" cy="272" rx="20" ry="11" fill="#d86f6c" />
            </g>
            <path d="M121 239 Q150 284 179 239" stroke={LIP} strokeWidth="4" fill="none" strokeLinecap="round" />
            <path d="M121 239 Q150 250 179 239" stroke={LIP} strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M118 236 q-4 3 -3 7 M182 236 q4 3 3 7" stroke={SKIN_DEEP} strokeWidth="2" fill="none" strokeLinecap="round" opacity=".7" />
          </g>
        ) : ex.mouth === "surprise" && f !== "fullLips" ? (
          <g>
            <ellipse cx="150" cy="254" rx="11.5" ry="15" fill="#6e2622" />
            <ellipse cx="150" cy="262" rx="7" ry="5" fill="#c9605d" opacity=".8" />
            <ellipse cx="150" cy="254" rx="11.5" ry="15" fill="none" stroke={LIP} strokeWidth="4" />
          </g>
        ) : (
          <Lips id={id} d={MOUTHS[f === "fullLips" ? "neutral" : mouthKey] || MOUTHS.neutral} full={f === "fullLips"} />
        )}

        {/* chin */}
        {f === "weakChin" && <path d="M134 280 Q150 287 166 280" stroke={SKIN_DEEP} strokeWidth="3" fill="none" opacity=".5" filter={`url(#${id}-soft)`} />}
        {f === "strongChin" && <path d="M128 298 Q150 312 172 298" stroke={SKIN_DEEP} strokeWidth="4" fill="none" opacity=".45" filter={`url(#${id}-soft)`} />}
        {f === "highForehead" && <path d={`M118 ${top + 42} Q150 ${top + 36} 182 ${top + 42}`} stroke={SKIN_DEEP} strokeWidth="1.5" fill="none" opacity=".35" />}

        {/* small signs of the feeling */}
        {ex.drop && <path d="M228 146 q9 13 0 20 q-9 -7 0 -20Z" fill="#9fd8f2" stroke="#6fb6d6" strokeWidth="1" />}
        {ex.dots && <g fill="#fff8e6" stroke="#b08a52" strokeWidth="1.5"><circle cx="236" cy="120" r="5" /><circle cx="252" cy="98" r="8" /><circle cx="268" cy="68" r="12" /></g>}
        {ex.puff && <path d="M184 262 q14 -5 22 3 q10 -7 19 1" stroke="#a9cfe0" strokeWidth="3" fill="none" strokeLinecap="round" />}
      </g>

      {/* warm golden grade over the whole portrait */}
      <rect width="300" height="350" fill={`url(#${id}-warm)`} style={{ mixBlendMode: "soft-light" }} />
      {/* frame vignette */}
      <rect width="300" height="350" fill="none" stroke="#2a1a10" strokeWidth="24" opacity=".18" filter={`url(#${id}-blur)`} />

      {marked && mark && (
        <ellipse className="face-mark" cx={mark[0]} cy={mark[1]} rx={mark[2]} ry={mark[3]} fill="none" stroke="#ffcf5a" strokeWidth="4" strokeDasharray="10 8" />
      )}
    </svg>
  );
}
