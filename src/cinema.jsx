import React, { useEffect, useRef, useState } from "react";
import { sound, narratorAvailable, stopNarration } from "./audio.js";

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Tracks the pointer and writes --tx / --ty (-1..1) on the element, for 3D tilt and parallax.
function usePointerTilt(ref) {
  useEffect(() => {
    if (reducedMotion()) return undefined;
    let frame = 0;
    let x = 0;
    let y = 0;
    const onMove = (event) => {
      x = (event.clientX / window.innerWidth - 0.5) * 2;
      y = (event.clientY / window.innerHeight - 0.5) * 2;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const el = ref.current;
        if (!el) return;
        el.style.setProperty("--tx", x.toFixed(3));
        el.style.setProperty("--ty", y.toFixed(3));
      });
    };
    window.addEventListener("pointermove", onMove);
    return () => { window.removeEventListener("pointermove", onMove); cancelAnimationFrame(frame); };
  }, [ref]);
}

// A real desert photograph turned into a living, three-dimensional scene:
// perspective tilt that follows the pointer, slow camera push, sun glare with
// lens flares, drifting heat haze and wind-blown sand.
// frame: a closer crop of the photo ({ size: width as % of the screen, pos }); on a tall screen it still covers (the photos are 3:2).
// Several photos: they take turns slowly, one fading into the next (each stays SLIDE_MS).
const SLIDE_MS = 14000;
function useSlideIndex(count) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (count < 2 || reducedMotion()) return undefined;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), SLIDE_MS);
    return () => clearInterval(timer);
  }, [count]);
  return index;
}

export function DesertScene({ photo, photos, tone = "day", frame }) {
  const ref = useRef(null);
  usePointerTilt(ref);
  const slides = photos?.length ? photos : null;
  const index = useSlideIndex(slides ? slides.length : 0);
  return (
    <div className={`desert-scene tone-${tone}`} ref={ref} aria-hidden="true">
      <div className="desert-sky" />
      <div className="desert-camera">
        {slides ? slides.map((src, i) => (
          <div key={src} className={`desert-photo desert-slide${i === index ? " is-on" : ""}`} style={{ backgroundImage: `url("${src}")` }} />
        )) : (
          <div className="desert-photo" style={{ backgroundImage: `url("${photo}")`, ...(frame ? { backgroundSize: `max(${frame.size}, 150vh) auto`, backgroundPosition: frame.pos, backgroundRepeat: "no-repeat" } : null) }} />
        )}
      </div>
      <div className="desert-grade" />
      <div className="desert-sun"><i className="sun-core" /><i className="sun-ring" /><i className="flare f1" /><i className="flare f2" /><i className="flare f3" /></div>
      <div className="desert-haze" />
      <div className="desert-wind"><i /><i /><i /></div>
    </div>
  );
}

// Canvas particle field: sand dust, golden sparks, embers or desert stars.
export function Particles({ mode = "dust", count = 60 }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let frame = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);
    const palettes = {
      dust: ["255,226,178", "246,200,140", "255,240,215"],
      embers: ["255,150,60", "255,200,110"],
      gold: ["255,220,140", "255,240,200", "230,180,90"],
      stars: ["255,255,255", "210,230,255", "255,240,210"],
    };
    const palette = palettes[mode] || palettes.dust;
    const parts = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: mode === "stars" ? Math.random() * 0.62 : Math.random(),
      r: mode === "stars" ? 0.4 + Math.random() * 1.3 : mode === "dust" ? 0.5 + Math.random() * 1.6 : mode === "gold" ? 0.6 + Math.random() * 1.8 : 1 + Math.random() * 2.2,
      vx: mode === "dust" ? -0.0008 - Math.random() * 0.0022 : (Math.random() - 0.5) * 0.0006,
      vy: mode === "dust" ? (Math.random() - 0.4) * 0.0005 : mode === "stars" ? 0 : -0.0004 - Math.random() * 0.0012,
      phase: Math.random() * Math.PI * 2,
      speed: mode === "stars" ? 0.01 + Math.random() * 0.04 : 0.01 + Math.random() * 0.03,
      color: palette[Math.floor(Math.random() * palette.length)],
    }));
    const still = reducedMotion();
    // The dust answers the hand: particles near the pointer (or a finger) drift gently away from it.
    const pointer = { x: -1, y: -1, active: false };
    const onPointer = (event) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = (event.clientX - r.left) / Math.max(1, r.width);
      pointer.y = (event.clientY - r.top) / Math.max(1, r.height);
      pointer.active = true;
    };
    const onLeave = () => { pointer.active = false; };
    if (!still) {
      window.addEventListener("pointermove", onPointer, { passive: true });
      window.addEventListener("pointerdown", onPointer, { passive: true });
      document.addEventListener("pointerleave", onLeave);
    }
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const aspect = width / Math.max(1, height);
      parts.forEach((p) => {
        if (!still) {
          if (pointer.active && mode !== "stars") {
            const dx = (p.x - pointer.x) * aspect;
            const dy = p.y - pointer.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 0.018 && d2 > 0.000001) {
              const push = (0.018 - d2) / 0.018 * 0.0045;
              const d = Math.sqrt(d2);
              p.x += (dx / d) * push / aspect;
              p.y += (dy / d) * push;
            }
          }
          p.phase += p.speed;
          if (mode !== "stars") {
            p.x += p.vx + Math.sin(p.phase * 0.7) * 0.0004;
            p.y += p.vy;
            if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
            if (p.y > 1.05) p.y = -0.05;
            if (p.x < -0.05) p.x = 1.05;
            if (p.x > 1.05) p.x = -0.05;
          }
        }
        const alpha = mode === "stars" ? 0.45 + Math.sin(p.phase) * 0.45 : mode === "dust" ? 0.25 + Math.sin(p.phase) * 0.2 : 0.35 + Math.sin(p.phase) * 0.35;
        const px = p.x * width;
        const py = p.y * height;
        const glowR = p.r * (mode === "stars" ? 3 : mode === "gold" ? 4 : mode === "dust" ? 3 : 7);
        const g = ctx.createRadialGradient(px, py, 0, px, py, glowR);
        g.addColorStop(0, `rgba(${p.color},${alpha})`);
        g.addColorStop(0.3, `rgba(${p.color},${alpha * 0.45})`);
        g.addColorStop(1, `rgba(${p.color},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, glowR, 0, Math.PI * 2);
        ctx.fill();
      });
      if (!still) frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, [mode, count]);
  return <canvas className={`particles particles-${mode}`} ref={canvasRef} aria-hidden="true" />;
}

// Full-screen cinematic backdrop used by every screen.
export function Atmosphere({ photo, photos, film, tone = "day", variant = "desert", particles = "dust" }) {
  return (
    <div className={`atmosphere atmosphere-${variant}${film ? " has-film" : ""}`} aria-hidden="true">
      {film || (photo || photos?.length) && <DesertScene photo={photo} photos={photos} tone={tone} />}
      <div className="atmosphere-shade" />
      <Particles mode={particles} count={particles === "stars" ? 140 : particles === "gold" ? 90 : 70} />
      <div className="atmosphere-vignette" />
      <div className="film-grain" />
    </div>
  );
}

// ---------- The chest: a true CSS-3D wooden chest with a hinged, barrel-vaulted lid ----------
// All measures are in em, so each size simply sets a font-size.
const W = 30; // width
const H = 14; // body height
const D = 15; // depth
const L = 2.4; // lid rim height
const ARC = 50; // half-angle of the vaulted lid
const RAD = Math.PI / 180;
const R = D / 2 / Math.sin(ARC * RAD);
const RISE = R - R * Math.cos(ARC * RAD);
const SLATS = 5;
const SLAT_STEP = (2 * ARC) / SLATS;
const SLAT_H = 2 * R * Math.sin((SLAT_STEP / 2) * RAD) + 0.12;

const em = (n) => `${n.toFixed(3)}em`;
function face(w, h, transform, extra = {}) {
  return { width: em(w), height: em(h), marginLeft: em(-w / 2), marginTop: em(-h / 2), transform, ...extra };
}

const SLAT_STYLES = Array.from({ length: SLATS }, (_, i) => {
  const phi = -ARC + SLAT_STEP * (i + 0.5);
  const y = -L - (R * Math.cos(phi * RAD) - R * Math.cos(ARC * RAD));
  const z = D / 2 + R * Math.sin(phi * RAD);
  return face(W, SLAT_H, `translate3d(0, ${em(y)}, ${em(z)}) rotateX(${(90 - phi).toFixed(2)}deg)`, { "--shade": (0.25 + Math.abs(phi) / ARC * 0.25 + (phi < 0 ? 0.15 : 0)).toFixed(2) });
});

export function Chest({ completed = {}, current = null, open = false, lit = null, onLock, size = "large", names = null, empty = false }) {
  const ref = useRef(null);
  usePointerTilt(ref);
  return (
    <div className={`chest chest-${size} ${open ? "is-open" : ""} ${empty ? "is-empty" : ""}`} ref={ref} role="group" aria-label="התיבה הסודית עם 12 מנעולים">
      <div className="chest-aura" aria-hidden="true" />
      <div className="chest-beam" aria-hidden="true" />
      <div className="c3-stage">
        <div className="c3">
          <div className="c3-shadow" style={face(W + 1, D + 6, `translate3d(0, ${em(H / 2 + 0.05)}, 0) rotateX(90deg)`)} />
          <div className="c3-body">
            <div className="c3-face c3-inner" style={face(W - 0.5, D - 0.5, `translate3d(0, ${em(-H / 2 + 3.4)}, 0) rotateX(90deg)`)}>{!empty && <><i /><i /><i /><i /><i /></>}</div>
            <div className="c3-face c3-wood c3-back" style={face(W, H, `rotateY(180deg) translateZ(${em(D / 2)})`)} />
            <div className="c3-face c3-wood c3-side c3-left" style={face(D, H, `rotateY(-90deg) translateZ(${em(W / 2)})`)}><span className="c3-handle" /></div>
            <div className="c3-face c3-wood c3-side c3-right" style={face(D, H, `rotateY(90deg) translateZ(${em(W / 2)})`)}><span className="c3-handle" /></div>
            <div className="c3-face c3-wood c3-bottom" style={face(W, D, `rotateX(-90deg) translateZ(${em(H / 2)})`)} />
            <div className="c3-face c3-wood c3-front" style={face(W, H, `translateZ(${em(D / 2)})`)}>
              <span className="c3-band c3-band-top" />
              <span className="c3-band c3-band-bottom" />
              <span className="c3-corner c3-corner-r" />
              <span className="c3-corner c3-corner-l" />
              <div className="c3-locks">
                {Array.from({ length: 12 }, (_, index) => {
                  const id = index + 1;
                  const letter = completed[id];
                  const isOpen = Boolean(letter) || (lit !== null && index < lit);
                  const isCurrent = current === id && !letter;
                  const clickable = Boolean(onLock) && (Boolean(letter) || isCurrent);
                  const Tag = clickable ? "button" : "span";
                  return (
                    <Tag
                      key={id}
                      type={clickable ? "button" : undefined}
                      className={`c3-lock ${isOpen ? "is-open" : ""} ${isCurrent ? "is-current" : ""} ${clickable ? "is-clickable" : ""}`}
                      onClick={clickable ? () => onLock(id) : undefined}
                      onMouseEnter={clickable ? () => sound.play("hover") : undefined}
                      aria-label={`מנעול ${id}${letter ? ` נפתח — ${letter}` : isCurrent ? " — זמין" : " — נעול"}`}
                    >
                      <i className="c3-shackle" aria-hidden="true" />
                      <b className="c3-lockbody" aria-hidden="true">{letter ? <span className="lock-letter">{letter}</span> : <span className="c3-keyhole" />}</b>
                      <small className="lock-number" aria-hidden="true">{String(id).padStart(2, "0")}</small>
                      {names && clickable && <em className="lock-tip" aria-hidden="true">{names[id]}<span>{letter ? "חזרה לחדר" : "כניסה ←"}</span></em>}
                    </Tag>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="c3-lid">
            <div className="c3-face c3-lid-under" style={face(W, D, `translate3d(0, 0, ${em(D / 2)}) rotateX(-90deg)`)} />
            <div className="c3-face c3-wood c3-rim c3-rim-back" style={face(W, L, `translate3d(0, ${em(-L / 2)}, 0) rotateY(180deg)`)} />
            <div className="c3-face c3-wood c3-rim c3-side" style={face(D, L, `translate3d(${em(-W / 2)}, ${em(-L / 2)}, ${em(D / 2)}) rotateY(-90deg)`)} />
            <div className="c3-face c3-wood c3-rim c3-side" style={face(D, L, `translate3d(${em(W / 2)}, ${em(-L / 2)}, ${em(D / 2)}) rotateY(90deg)`)} />
            <div className="c3-face c3-wood c3-cap" style={face(D, RISE, `translate3d(${em(-W / 2)}, ${em(-L - RISE / 2)}, ${em(D / 2)}) rotateY(-90deg)`, { clipPath: `circle(${em(R)} at 50% ${em(R)})` })} />
            <div className="c3-face c3-wood c3-cap" style={face(D, RISE, `translate3d(${em(W / 2)}, ${em(-L - RISE / 2)}, ${em(D / 2)}) rotateY(90deg)`, { clipPath: `circle(${em(R)} at 50% ${em(R)})` })} />
            {SLAT_STYLES.map((style, i) => <div key={i} className={`c3-face c3-wood c3-slat ${i === SLATS - 1 ? "c3-slat-front" : ""}`} style={style}>{i === SLATS - 1 && <span className="lid-inscription">לבת שתגיע ביום שבו תיכנס לעול מצוות</span>}</div>)}
            <div className="c3-face c3-wood c3-rim c3-rim-front" style={face(W, L, `translate3d(0, ${em(-L / 2)}, ${em(D)})`)}>
              <span className="c3-band c3-band-rim" />
            </div>
            <div className="c3-hasp" style={face(4.2, 4.6, `translate3d(0, ${em(0.2)}, ${em(D + 0.12)})`)}><span className="chest-emblem">♥</span></div>
          </div>
        </div>
      </div>
      <div className="chest-glow" aria-hidden="true" />
    </div>
  );
}

// Rotating light rays + flash, used on reveals.
export function LightBurst({ intensity = 1 }) {
  return (
    <div className="light-burst" style={{ "--intensity": intensity }} aria-hidden="true">
      <div className="burst-rays" />
      <div className="burst-core" />
      <div className="burst-flash" />
    </div>
  );
}

// Text that types itself like a film subtitle.
export function Typewriter({ text, speed = 26, className = "" }) {
  const [shown, setShown] = useState(reducedMotion() ? text.length : 0);
  useEffect(() => {
    if (reducedMotion()) { setShown(text.length); return undefined; }
    setShown(0);
    const timer = window.setInterval(() => {
      setShown((n) => {
        if (n >= text.length) { window.clearInterval(timer); return n; }
        return n + 1;
      });
    }, speed);
    return () => window.clearInterval(timer);
  }, [text, speed]);
  return (
    <p className={`typewriter ${className}`} aria-label={text}>
      <span aria-hidden="true">{text.slice(0, shown)}</span>
      <span className="typewriter-ghost" aria-hidden="true">{text.slice(shown)}</span>
    </p>
  );
}

// Floating controls: music, effects, narration, fullscreen.
export function SoundHud() {
  const [prefs, setPrefs] = useState(sound.prefs);
  const [voiceOk, setVoiceOk] = useState(narratorAvailable());
  useEffect(() => sound.subscribe(setPrefs), []);
  useEffect(() => {
    const t = window.setTimeout(() => setVoiceOk(narratorAvailable()), 1200);
    return () => window.clearTimeout(t);
  }, []);
  const toggle = (key) => {
    sound.init();
    if (key === "voice" && prefs.voice) stopNarration();
    sound.setPref(key, !prefs[key]);
  };
  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  return (
    <div className="sound-hud" role="toolbar" aria-label="קול ותצוגה">
      <button type="button" className={prefs.music ? "is-on" : ""} onClick={() => toggle("music")} aria-pressed={prefs.music} aria-label="מוזיקה" title="מוזיקה"><span aria-hidden="true">♫</span><small>מוזיקה</small></button>
      <button type="button" className={prefs.sfx ? "is-on" : ""} onClick={() => toggle("sfx")} aria-pressed={prefs.sfx} aria-label="אפקטים" title="אפקטים"><span aria-hidden="true">✧</span><small>אפקטים</small></button>
      {voiceOk && <button type="button" className={prefs.voice ? "is-on" : ""} onClick={() => toggle("voice")} aria-pressed={prefs.voice} aria-label="קריינות" title="קריינות"><span aria-hidden="true">❝</span><small>קריינות</small></button>}
      <label className="hud-volume" title="עוצמת קול">
        <span aria-hidden="true">{(prefs.volume ?? 0.85) === 0 ? "🔇" : "🔊"}</span>
        <input type="range" min="0" max="1" step="0.05" value={prefs.volume ?? 0.85} onChange={(event) => { sound.init(); sound.setVolume(event.target.value); }} aria-label="עוצמת קול" />
      </label>
      <button type="button" onClick={fullscreen} aria-label="מסך מלא" title="מסך מלא"><span aria-hidden="true">⛶</span><small>מסך מלא</small></button>
    </div>
  );
}
