// The desert, in five layers: 1 sky and sun, 2 far mountains, 3 middle dunes, 4 the subject (the chest and its
// shadow), 5 near sand. Every layer except the sky sits in the same 16:9 "frame", aligned to the bottom of the
// screen, so the chest always stands on the same spot of sand whatever the screen's shape.
//
// The layers are drawn in SVG. A photograph replaces them by adding a file to src/assets/bg/, without touching code
// (Vite finds it at build time, so the deploy picks it up on the next push):
//   desert.webp      one whole photograph (replaces layers 1–3 and 5)
//   or separate layers (transparent WebP or PNG, 16:9, aligned to the bottom):
//   sky.webp  mountains.webp  dunes.webp  foreground.webp
// When a file is not there, that layer stays SVG.
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { onFrame, reducedMotion, isLow, onQuality } from "./loop.js";
import { look, startLooking } from "./motion.js";
import { SandField, SunRays, HeatFilter, FilmGrain, onGust } from "./Atmos.jsx";
import { sound } from "../audio.js";
import { VW, VH, ridgePath, ridgeFacets, duneRow, ripples, pebbles } from "./terrain.js";
import { grainUrl } from "./grain.js";
import { resolveTime, mix, applyPalette, onSky, skyNow } from "./timeofday.js";
import { StarSky } from "./Night.jsx";

const FOUND = import.meta.glob("../assets/bg/*.{webp,png,jpg,avif}", { eager: true, import: "default" });
const PHOTOS = Object.fromEntries(Object.entries(FOUND).map(([path, url]) => [path.split("/").pop().replace(/\.\w+$/, ""), url]));

// The spot where the chest stands, in frame units (also used by the CSS through --ground-x / --ground-y).
export const CHEST_X = 800;

const BACK = duneRow([
  { x: 300, y: 512, l: 260, r: 420 },
  { x: 905, y: 494, l: 300, r: 520 },
  { x: 1390, y: 506, l: 250, r: 380 },
], 572);
const FRONT = duneRow([
  { x: 170, y: 556, l: 380, r: 520 },
  { x: 690, y: 626, l: 300, r: 720 },
  { x: 1430, y: 568, l: 420, r: 420 },
], 700);
const NEAR = duneRow([
  { x: 250, y: 790, l: 420, r: 620 },
  { x: 1520, y: 812, l: 520, r: 320 },
], 885);
export const GROUND_Y = FRONT.sky(CHEST_X);
export const GROUND_F = GROUND_Y / VH;

const FAR = ridgePath(11, { base: 548, top: 392, rough: 0.6 });
const MID = ridgePath(29, { base: 566, top: 448, rough: 0.55 });

function Grain({ id, scale = 1, opacity = 0.5 }) {
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width={192 * scale} height={192 * scale}>
      <image href={grainUrl()} width={192 * scale} height={192 * scale} opacity={opacity} />
    </pattern>
  );
}

function SandGradients({ p }) {
  return (
    <>
      <linearGradient id={`${p}-back`} gradientUnits="userSpaceOnUse" x1="0" y1="480" x2="0" y2="600">
        <stop offset="0" style={{ stopColor: "var(--sand-far-hi)" }} />
        <stop offset="1" style={{ stopColor: "var(--sand-far-lo)" }} />
      </linearGradient>
      <linearGradient id={`${p}-front`} gradientUnits="userSpaceOnUse" x1="0" y1="550" x2="0" y2="900">
        <stop offset="0" style={{ stopColor: "var(--sand-hi)" }} />
        <stop offset=".45" style={{ stopColor: "var(--sand-mid)" }} />
        <stop offset="1" style={{ stopColor: "var(--sand-lo)" }} />
      </linearGradient>
      <linearGradient id={`${p}-near`} gradientUnits="userSpaceOnUse" x1="0" y1="780" x2="0" y2="960">
        <stop offset="0" style={{ stopColor: "var(--sand-near-hi)" }} />
        <stop offset="1" style={{ stopColor: "var(--sand-near-lo)" }} />
      </linearGradient>
      {/* each slip face: deepest just under the crest, fading softly toward its foot */}
      <linearGradient id={`${p}-shade`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: "var(--sand-shadow)", stopOpacity: 0.92 }} />
        <stop offset=".55" style={{ stopColor: "var(--sand-shadow)", stopOpacity: 0.6 }} />
        <stop offset="1" style={{ stopColor: "var(--sand-shadow)", stopOpacity: 0 }} />
      </linearGradient>
      <filter id={`${p}-soft`} x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.4" /></filter>
      {/* light falling across the sand from the right: the side toward the sun is brighter */}
      <linearGradient id={`${p}-sunwash`} x1="1" y1="0" x2="0" y2="0">
        <stop offset="0" style={{ stopColor: "var(--sun-wash)", stopOpacity: 0.32 }} />
        <stop offset=".55" style={{ stopColor: "var(--sun-wash)", stopOpacity: 0.06 }} />
        <stop offset="1" style={{ stopColor: "var(--sun-wash)", stopOpacity: 0 }} />
      </linearGradient>
    </>
  );
}

function Row({ row, p, fill, seed, rip, grain, shadowOpacity = 1 }) {
  const clip = `${p}-clip-${seed}`;
  const lines = useMemo(() => ripples(row.sky, seed, rip), [row, seed]);
  return (
    <g>
      <clipPath id={clip}><path d={row.outline} /></clipPath>
      <path d={row.outline} fill={`url(#${fill})`} />
      <g clipPath={`url(#${clip})`}>
        <rect x="-100" y="0" width={VW + 200} height={VH + 80} fill={`url(#${grain}-big)`} className="dw-mottle" />
        <path d={lines} fill="none" stroke="var(--ripple-dark)" strokeWidth={rip.width || 1.1} strokeLinecap="round" opacity=".2" />
        <path d={lines} fill="none" stroke="var(--ripple-light)" strokeWidth={(rip.width || 1.1) * 0.8} strokeLinecap="round" opacity=".24" transform="translate(0 1.4)" />
        <g filter={`url(#${p}-soft)`}>{row.shadows.map((d, i) => <path key={i} d={d} fill={`url(#${p}-shade)`} opacity={shadowOpacity} />)}</g>
        <rect x="-100" y="0" width={VW + 200} height={VH + 80} fill={`url(#${p}-sunwash)`} />
        <rect x="-100" y="0" width={VW + 200} height={VH + 80} fill={`url(#${grain})`} className="dw-grain" />
      </g>
      {row.crests.map((d, i) => <path key={i} d={d} fill="none" stroke="var(--crest)" strokeWidth="1.4" strokeLinecap="round" opacity=".7" />)}
    </g>
  );
}

function Mountains() {
  const facetsFar = useMemo(() => ridgeFacets(FAR.pts, 30), []);
  const facetsMid = useMemo(() => ridgeFacets(MID.pts, 34), []);
  return (
    <svg className="dw-svg" viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="dw-m-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset=".44" style={{ stopColor: "var(--mount-far-hi)" }} />
          <stop offset=".62" style={{ stopColor: "var(--mount-far-lo)" }} />
        </linearGradient>
        <linearGradient id="dw-m-mid" x1="0" y1="0" x2="0" y2="1">
          <stop offset=".5" style={{ stopColor: "var(--mount-mid-hi)" }} />
          <stop offset=".64" style={{ stopColor: "var(--mount-mid-lo)" }} />
        </linearGradient>
        <linearGradient id="dw-m-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset=".5" style={{ stopColor: "var(--haze)", stopOpacity: 0 }} />
          <stop offset=".63" style={{ stopColor: "var(--haze)", stopOpacity: 0.85 }} />
        </linearGradient>
        <Grain id="dw-m-grain" scale={1.4} opacity={0.35} />
      </defs>
      <path d={FAR.d} fill="url(#dw-m-far)" />
      <path d={facetsFar} fill="var(--mount-lit)" opacity=".1" />
      <path d={MID.d} fill="url(#dw-m-mid)" />
      <path d={facetsMid} fill="var(--mount-lit)" opacity=".14" />
      <path d={MID.d} fill="url(#dw-m-grain)" className="dw-grain" />
      <rect x="-100" y="0" width={VW + 200} height={VH} fill="url(#dw-m-haze)" />
    </svg>
  );
}

function Dunes() {
  return (
    <svg className="dw-svg" viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <SandGradients p="dw-d" />
        <Grain id="dw-d-grain-big" scale={6} opacity={0.5} />
        <Grain id="dw-d-grain" scale={1} opacity={0.55} />
        {/* haze on the horizon only: it rises out of nothing above the far dunes and thins out toward the near ones */}
        <linearGradient id="dw-d-haze" gradientUnits="userSpaceOnUse" x1="0" y1="440" x2="0" y2="640">
          <stop offset="0" style={{ stopColor: "var(--haze)", stopOpacity: 0 }} />
          <stop offset=".3" style={{ stopColor: "var(--haze)", stopOpacity: 0.5 }} />
          <stop offset="1" style={{ stopColor: "var(--haze)", stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <Row row={BACK} p="dw-d" fill="dw-d-back" seed={3} grain="dw-d-grain" shadowOpacity={0.55} rip={{ from: 8, gap: 5, count: 16, amp: 1.2, width: 0.9, grow: 1.05 }} />
      <rect x="-100" y="440" width={VW + 200} height="200" fill="url(#dw-d-haze)" />
      <Row row={FRONT} p="dw-d" fill="dw-d-front" seed={7} grain="dw-d-grain" rip={{ from: 10, gap: 7, count: 42, amp: 2.4, width: 1.2, grow: 1.035 }} />
    </svg>
  );
}

function Near() {
  const stones = useMemo(() => pebbles(41, 14, { yMin: 840, yMax: 900 }).filter((s) => s.x < 470 || s.x > 1180), []);
  return (
    <svg className="dw-svg" viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <SandGradients p="dw-n" />
        <Grain id="dw-n-grain-big" scale={10.8} opacity={0.5} />
        <Grain id="dw-n-grain" scale={1.8} opacity={0.7} />
        <radialGradient id="dw-n-stone" cx=".62" cy=".3" r=".8">
          <stop offset="0" style={{ stopColor: "var(--stone-hi)" }} />
          <stop offset="1" style={{ stopColor: "var(--stone-lo)" }} />
        </radialGradient>
      </defs>
      <Row row={NEAR} p="dw-n" fill="dw-n-near" seed={13} grain="dw-n-grain" rip={{ from: 9, gap: 9, count: 12, amp: 3, width: 1.8, grow: 1.12 }} />
      {stones.map((s, i) => (
        <g key={i} transform={`translate(${s.x} ${s.y}) rotate(${s.rot})`}>
          <ellipse cx={-s.rx * 0.5} cy={s.ry * 0.55} rx={s.rx * 1.25} ry={s.ry * 0.45} fill="var(--sand-shadow)" opacity=".45" />
          <ellipse cx="0" cy="0" rx={s.rx} ry={s.ry} fill="url(#dw-n-stone)" />
        </g>
      ))}
    </svg>
  );
}

// The sand piled at the foot of the chest: the same gradient and grain as the dune it stands on,
// so the seam disappears. It covers the bottom of the chest, as if the chest had sunk into the dune.
function SandLip() {
  const x = CHEST_X;
  const g = GROUND_Y;
  // the heap rises highest in the middle, where the wind piled it against the chest, with a slightly ragged edge
  const d = `M${x - 360},${g + 30} C${x - 280},${g + 10} ${x - 220},${g - 6} ${x - 160},${g - 12} `
    + `C${x - 130},${g - 16} ${x - 105},${g - 22} ${x - 80},${g - 21} C${x - 55},${g - 20} ${x - 40},${g - 27} ${x - 12},${g - 26} `
    + `C${x + 20},${g - 25} ${x + 38},${g - 31} ${x + 70},${g - 28} C${x + 100},${g - 25} ${x + 120},${g - 20} ${x + 150},${g - 18} `
    + `C${x + 210},${g - 12} ${x + 280},${g + 6} ${x + 380},${g + 34} L${x + 380},${VH + 60} L${x - 360},${VH + 60} Z`;
  // the crest of the heap catches the sun on its right; its left side falls into the chest's shadow
  // (only beyond the chest's right side: right at the foot of the chest the sand lies in its shadow)
  const ridge = `M${x + 150},${g - 18} C${x + 190},${g - 14} ${x + 230},${g - 6} ${x + 290},${g + 10}`;
  return (
    <svg className="dw-svg dw-lip" viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <SandGradients p="dw-l" />
        <Grain id="dw-l-grain-big" scale={6} opacity={0.5} />
        <Grain id="dw-l-grain" scale={1} opacity={0.55} />
        <radialGradient id="dw-l-fade" gradientUnits="userSpaceOnUse" cx={x + 10} cy={g + 10} r="360" gradientTransform={`translate(${x + 10} ${g + 10}) scale(1 .42) translate(${-(x + 10)} ${-(g + 10)})`}>
          <stop offset=".5" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </radialGradient>
        <mask id="dw-l-mask"><rect x="0" y="0" width={VW} height={VH + 60} fill="url(#dw-l-fade)" /></mask>
        <linearGradient id="dw-l-side" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style={{ stopColor: "var(--sand-shadow)", stopOpacity: 0.45 }} />
          <stop offset=".45" style={{ stopColor: "var(--sand-shadow)", stopOpacity: 0 }} />
        </linearGradient>
        <filter id="dw-l-blur" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="2.2" /></filter>
      </defs>
      <g mask="url(#dw-l-mask)">
        <path d={d} fill="url(#dw-l-front)" />
        <path d={d} fill="url(#dw-l-sunwash)" />
        <path d={d} fill="url(#dw-l-side)" />
        <path d={d} fill="url(#dw-l-grain-big)" className="dw-mottle" />
        <path d={d} fill="url(#dw-l-grain)" className="dw-grain" />
        <path d={ridge} fill="none" stroke="var(--crest)" strokeWidth="2.2" strokeLinecap="round" opacity=".55" filter="url(#dw-l-blur)" />
      </g>
    </svg>
  );
}

// The world eases toward where the viewer looks; every layer moves by its --depth
// (the sky about 3 px, the near sand about 25 px). Nothing moves with reduced motion.
function useParallax(ref) {
  useEffect(() => {
    if (reducedMotion()) return undefined;
    startLooking();
    let x = 0; let y = 0;
    return onFrame((dt) => {
      const k = 1 - Math.exp(-dt * 3.2);
      x += (look.x - x) * k; y += (look.y - y) * k;
      const el = ref.current;
      if (el) { el.style.setProperty("--px", x.toFixed(4)); el.style.setProperty("--py", y.toFixed(4)); }
    });
  }, [ref]);
}

// The light of the hour moves slowly (about 2.6 s) from the old palette to the new one.
function useDaylight(ref, time, nightRef, ms = 2600) {
  const current = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const target = resolveTime(time);
    const from = current.current;
    const put = (p) => { current.current = p; nightRef.current = p.night; applyPalette(el, p); };
    if (!from || reducedMotion()) { put(target); return undefined; }
    const t0 = performance.now();
    // real time, not summed frames: on a slow device the light still takes the same time
    const stop = onFrame((dt, now) => {
      const t = Math.min(1, (now - t0) / ms);
      const e = t * t * (3 - 2 * t);
      put(mix(from, target, e));
      if (t >= 1) stop();
    });
    return stop;
  }, [ref, time, nightRef, ms]);
}

export function DesertWorld({ chest, time = "afternoon", tween, className = "", children }) {
  const ref = useRef(null);
  const nightRef = useRef(0);
  const [sky, setSkyState] = useState(skyNow);
  useEffect(() => onSky(setSkyState), []);
  useParallax(ref);
  // every gust you see is a gust you hear (only once sound is on, and only with the music on)
  useEffect(() => onGust(() => sound.gust(1)), []);
  useDaylight(ref, sky ? sky.time : time, nightRef, sky ? sky.ms : tween);
  // heat shimmer only where the device can afford it, and never with reduced motion
  const [heat, setHeat] = useState(() => !reducedMotion() && !isLow());
  useEffect(() => onQuality(() => setHeat(false)), []);
  const photos = PHOTOS;
  const whole = photos.desert;
  const style = { "--ground-x": `${(CHEST_X / VW) * 100}%`, "--ground-y": `${(GROUND_Y / VH) * 100}%` };
  return (
    <div ref={ref} className={`dw ${whole ? "has-photo" : ""} ${heat ? "has-heat" : ""} ${className}`} style={style} aria-hidden="true">
      <HeatFilter />
      <div className="dw-kb">
        <div className="dw-layer dw-l1" style={{ "--depth": 0.12 }}>
          <div className="dw-sky">{photos.sky && !whole && <img className="dw-photo" src={photos.sky} alt="" />}</div>
          <StarSky nightRef={nightRef} />
          <div className="dw-sun"><i className="dw-sun-halo" /><i className="dw-sun-disc" /></div>
        </div>
        <div className="dw-layer dw-l2" style={{ "--depth": 0.25 }}>
          <div className="dw-frame">{!whole && (photos.mountains ? <img className="dw-photo" src={photos.mountains} alt="" /> : <Mountains />)}</div>
        </div>
        <div className="dw-layer dw-l3" style={{ "--depth": 0.45 }}>
          {whole ? <img className="dw-photo dw-photo-whole" src={whole} alt="" /> : (
            <div className="dw-frame">{photos.dunes ? <img className="dw-photo" src={photos.dunes} alt="" /> : <Dunes />}</div>
          )}
        </div>
        <div className="dw-layer dw-lrays" style={{ "--depth": 0.3 }}><SunRays /></div>
        <div className="dw-layer dw-l4" style={{ "--depth": 0.62 }}>
          <div className="dw-frame">
            {chest && <DesertChest {...chest} />}
            {children}
          </div>
        </div>
        <div className="dw-layer dw-l5" style={{ "--depth": 1 }}>
          {!whole && <div className="dw-frame">{photos.foreground ? <img className="dw-photo" src={photos.foreground} alt="" /> : <Near />}</div>}
        </div>
      </div>
      <SandField nightRef={nightRef} />
      <div className="dw-grade" />
      <div className="dw-vignette" />
      <FilmGrain />
    </div>
  );
}

// The twelve padlocks along the long side of the chest, two rows of six, set into its perspective:
// copper while locked, warm glowing gold once open. `open` is how many are open (or a { id: true } map).
export function Padlock({ open = false, className = "", style }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={`padlock ${open ? "is-open" : ""} ${className}`} style={style} viewBox="0 0 40 52" aria-hidden="true">
      <defs>
        <linearGradient id={`c${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d08a52" /><stop offset=".45" stopColor="#8a4520" /><stop offset="1" stopColor="#3e1a0a" /></linearGradient>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff3c4" /><stop offset=".4" stopColor="#f0c060" /><stop offset="1" stopColor="#9a6a1c" /></linearGradient>
      </defs>
      <path className="padlock-shackle" d="M11 24 V14 a9 9 0 0 1 18 0 V24" fill="none" strokeWidth="5" strokeLinecap="round" />
      <rect x="4" y="22" width="32" height="27" rx="5" fill={`url(#c${id})`} />
      <rect className="padlock-gold" x="4" y="22" width="32" height="27" rx="5" fill={`url(#g${id})`} />
      <rect x="6.5" y="24.5" width="27" height="4" rx="2" fill="rgba(255,255,255,.28)" />
      <circle cx="20" cy="34" r="3.6" fill="rgba(30,12,4,.85)" />
      <path d="M18.6 36 h2.8 l1 7 h-4.8 z" fill="rgba(30,12,4,.85)" />
    </svg>
  );
}
function ChestLocks({ open }) {
  const isOpen = (i) => (typeof open === "number" ? i < open : Boolean(open?.[i + 1]));
  return (
    <div className="chest-locks" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => <Padlock key={i} open={isOpen(i)} style={{ "--i": i }} />)}
    </div>
  );
}

// The chest standing in the sand, in three sheets: the chest itself, the sand piled at its foot
// (covering the bottom of the chest), and on top of that sand the shadows: a soft contact shadow and
// a long shadow cast away from the sun. The chest is lit from the sun's side; the small 12 is engraved on the lid.
// chest = { src, buried, className, children }
function DesertChest({ src, buried = false, locks, className = "", children }) {
  const box = `dw-chest-box ${buried ? "is-buried" : ""} ${className}`;
  const url = { "--chest-url": `url("${src}")` };
  return (
    <>
      <div className={box} style={url}>
        <div className="dw-chest-body">
          <img className="dw-chest-img" src={src} alt="" draggable="false" />
          <div className="dw-chest-light" />
          <div className="dw-chest-rim" />
          <span className="dw-chest-mark">12</span>
          {locks !== undefined && <ChestLocks open={locks} />}
          {children}
        </div>
      </div>
      <SandLip />
      <div className={`${box} dw-shade`} style={url}>
        <div className="dw-chest-cast" />
        <div className="dw-chest-contact" />
      </div>
    </>
  );
}
