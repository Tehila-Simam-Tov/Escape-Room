import React, { useEffect, useRef, useState } from "react";
import { sound } from "../audio.js";
import { KT, KEY_ART, createKeyRevealScene, preloadKeyFilm, webglAvailable } from "./KeyFilmScene.js";
import { LockStripBar, lockCells } from "./LockStripBar.jsx";
import "./key-film.css";

// the pictures of the film are brought quietly while the first screens are shown
if (typeof window !== "undefined") window.setTimeout(preloadKeyFilm, 6000);

// The moment a lock opens, as one 15-second film (KeyFilmScene.js): the padlock and the golden key, the key turns and the
// camera flies through the keyhole, the letter is born out of the light, the key is given and flies to its cell, and the
// words appear. Without WebGL the same timeline runs with the picture of the lock and a plate built from CSS 3D layers.
const PHASES = [0, KT.keyIn, KT.burst, KT.trail, KT.anchor, KT.end];
const phaseAt = (ms) => PHASES.reduce((p, at, i) => (ms >= at ? i : p), 0);

export function KeyRevealStage({ lock, locks, completed, team, story, photo, sfx, nextLock, onMap, onNext, onFinal, onRecord }) {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const slotRef = useRef(null);
  const skipRef = useRef(null);
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState(0);
  const [mode, setMode] = useState(() => (webglAvailable() ? "3d" : "css"));
  const [trail, setTrail] = useState(null);
  const still = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const allOpen = locks.every((l) => completed[l.id]);

  // the bar and the counter are both derived from these cells
  const cells = lockCells(locks, completed, lock.id, phase >= 4);

  useEffect(() => {
    document.body.classList.add("is-key-reveal");
    return () => document.body.classList.remove("is-key-reveal");
  }, []);

  useEffect(() => {
    let alive = true;
    let scene = null;
    let frame = 0;
    let shown = -1;
    const fired = new Set();
    const root = rootRef.current;
    // ?revealAt=4500 in the address holds the timeline on one moment (for checking a frame)
    const hold = Number(new URLSearchParams(window.location.search).get("revealAt"));
    let start = performance.now() - (still ? KT.end : 0);
    const cues = [
      [0, () => sound.play(sfx || "unlock")],
      [KT.keyIn, () => sound.play("whoosh")],
      [KT.show - 500, () => sound.play("glint")],
      [KT.keyAligned, () => sound.play("keyFly")],
      [KT.seat, () => { sound.play("tick"); sound.play("swell"); }],
      [KT.turn, () => sound.play("mechanism")],
      [KT.release, () => { sound.play("unlock"); sound.play("rumble"); }],
      [KT.burst - 60, () => { sound.play("boom"); sound.play("lockChord"); }],
      [KT.burst + 500, () => sound.play("magic")],
      [KT.award, () => sound.play("whoosh")],
      [KT.award + 900, () => { sound.play("discover"); sound.play("collect"); }],
      [KT.trail, () => sound.play("keyFly")],
      [KT.anchor, () => { sound.play("click"); sound.play("fanfare"); }],
    ];
    setTrail(null);
    setPhase(0);

    const tick = (now) => {
      if (!alive) return;
      const ms = Number.isFinite(hold) && hold > 0 ? hold : now - start;
      const p = phaseAt(ms);
      if (scene && p >= 3 && shown < 3) {
        const slot = slotRef.current?.getBoundingClientRect();
        if (slot) scene.setTarget({ x: slot.left + slot.width / 2, y: slot.top + slot.height / 2 });
      }
      if (scene) scene.render(ms);
      if (p !== shown) {
        shown = p;
        setPhase(p);
        if (p === 3 && !still) {
          const from = scene?.platePoint() || { x: window.innerWidth / 2, y: window.innerHeight * 0.45 };
          const slot = slotRef.current?.getBoundingClientRect();
          if (slot && Number.isFinite(from.x) && Number.isFinite(from.y)) setTrail({ x1: from.x, y1: from.y, x2: slot.left + slot.width / 2, y2: slot.top + slot.height / 2 });
        }
        if (p === 5) setTrail(null);
      }
      if (!(Number.isFinite(hold) && hold > 0)) cues.forEach(([at, fn], i) => { if (ms >= at && !fired.has(i)) { fired.add(i); if (ms - at < 600) fn(); } });
      root.style.setProperty("--kr-t", (ms / 1000).toFixed(3));
      frame = requestAnimationFrame(tick);
    };

    const begin = () => { start = performance.now() - (still ? KT.end : 0); frame = requestAnimationFrame(tick); };
    if (mode === "3d") {
      createKeyRevealScene(canvasRef.current, { letter: lock.letter, photoUrl: photo, still })
        .then((s) => {
          if (!alive) { s.dispose(); return; }
          scene = s;
          scene.resize();
          begin();
        })
        .catch((error) => { console.error("The 3D key reveal could not start.", error); if (alive) setMode("css"); });
    } else {
      begin();
    }
    const onResize = () => scene?.resize();
    window.addEventListener("resize", onResize);
    skipRef.current = () => { if (performance.now() - start < KT.end) start = performance.now() - KT.end; };
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      scene?.dispose();
      skipRef.current = null;
    };
  }, [lock.id, run, mode]);

  const num = String(lock.id).padStart(2, "0");
  const done = phase >= 5;

  // once the letter is in its place, the case goes straight to the investigation log
  useEffect(() => {
    if (!done || !onRecord) return undefined;
    if (Number(new URLSearchParams(window.location.search).get("revealAt")) > 0) return undefined;
    const t = window.setTimeout(onRecord, still ? 1200 : 2600);
    return () => window.clearTimeout(t);
  }, [done, run]);

  return (
    <main ref={rootRef} className={`kr-stage kr-${mode} kr-phase-${phase}`} dir="rtl" id="main-content" tabIndex="-1" aria-label={`מנעול ${num} נפתח`}>
      {mode === "3d" ? (
        <canvas className="kr-gl" ref={canvasRef} aria-hidden="true" />
      ) : (
        <div className="kr-css-world" aria-hidden="true">
          <div className="kr-css-room" style={photo ? { backgroundImage: `url("${photo}")` } : undefined} />
          <div className="kr-css-lock" style={{ backgroundImage: `url("${KEY_ART.lock}")` }} />
          <div className="kr-css-plate"><i /><i /><i /><i /><span>{lock.letter}</span></div>
        </div>
      )}
      <div className="kr-torchlight" aria-hidden="true" />
      <div className="kr-vignette" aria-hidden="true" />
      <div className="kr-scrim kr-scrim-top" aria-hidden="true" />
      <div className="kr-scrim kr-scrim-bottom" aria-hidden="true" />

      <div className="letterbox letterbox-top" aria-hidden="true" />
      <div className="letterbox letterbox-bottom" aria-hidden="true" />

      <LockStripBar locks={locks} completed={completed} cells={cells} slotRef={slotRef} justId={lock.id} />

      {trail && (
        <svg className="kr-trail" aria-hidden="true">
          <defs>
            <linearGradient id="kr-trail-grad" gradientUnits="userSpaceOnUse" x1={trail.x1} y1={trail.y1} x2={trail.x2} y2={trail.y2}>
              <stop offset="0" stopColor="#FF9A24" stopOpacity="0" />
              <stop offset=".55" stopColor="#DFAF4B" stopOpacity=".75" />
              <stop offset="1" stopColor="#FFF0B8" stopOpacity="1" />
            </linearGradient>
          </defs>
          <path d={`M${trail.x1},${trail.y1} Q${(trail.x1 + trail.x2) / 2 + (trail.x2 > trail.x1 ? -60 : 60)},${(trail.y1 + trail.y2) / 2} ${trail.x2},${trail.y2}`} pathLength="1" />
          <circle cx={trail.x2} cy={trail.y2} r="3" />
        </svg>
      )}

      <div className="kr-actions-top">
        {done
          ? <button type="button" className="kr-quiet" onClick={() => setRun((r) => r + 1)}>↺ לצפות שוב</button>
          : <button type="button" className="kr-quiet" onClick={() => skipRef.current?.()}>דלג <span aria-hidden="true">←</span></button>}
      </div>

      <section className={`kr-words ${phase >= 4 ? "is-shown" : ""}`} aria-live="polite" aria-hidden={phase < 4}>
        <h1>המנעול נפתח</h1>
        <p className="kr-stamp">מנעול <span className="kr-num">{num}</span> נפתח · {lock.virtue}{team ? ` · בידי ${team}` : ""}</p>
        {story && <p className="kr-story">{story}</p>}
      </section>

      <div className={`kr-actions ${done ? "is-shown" : ""}`}>
        {onRecord ? (
          <button type="button" className="primary-button" onClick={onRecord} tabIndex={done ? 0 : -1}>אל יומן החקירות <span aria-hidden="true">←</span></button>
        ) : <>
          <button type="button" className="primary-button" onClick={onMap} tabIndex={done ? 0 : -1}>חזרה אל התיבה <span aria-hidden="true">←</span></button>
          {nextLock
            ? <button type="button" className="ghost-button" onClick={() => onNext(nextLock.id)} tabIndex={done ? 0 : -1} title={nextLock.title}>המשך לחקירה הבאה</button>
            : allOpen && onFinal && <button type="button" className="ghost-button" onClick={onFinal} tabIndex={done ? 0 : -1}>אל המילה האחרונה</button>}
        </>}
      </div>
    </main>
  );
}
