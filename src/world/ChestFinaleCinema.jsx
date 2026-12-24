import React, { useEffect, useRef, useState } from "react";
import { sound, narrate, stopNarration } from "../audio.js";
import { Chest } from "../cinema.jsx";
import { HeartCoreCanvas } from "./HeartCoreCanvas.jsx";

// The finale as one continuous film (0s–18s), on a single requestAnimationFrame timeline:
//  0.0–3.2   the twelve locks light up one after another and send thin rays to the lid
//  3.2–6.5   a breath of silence, the camera leans in, the lid rises, dawn breaks out of the slit
//  6.5–11.0  out of the empty chest (no coins, no gold) a lit heart rises and beats slowly
// 11.0–15.5  the words appear: "לב טוב פותח הכל" and the will
// 15.5–      the living loop: the heart keeps beating, the dawn stays, the actions wait below
// Only when all twelve keys were found does the full film run; the preview of one lock stays in KeyReveal.


const T = { locks: 400, lockStep: 180, hush: 3000, lid: 3200, narrate: 3700, heart: 6500, words: 11000, idle: 15500 };
const LAST_LOCK = T.locks + 11 * T.lockStep;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const phaseAt = (ms) => (ms >= T.idle ? 4 : ms >= T.words ? 3 : ms >= T.heart ? 2 : ms >= T.lid ? 1 : 0);

export function ChestFinaleCinema({ locks, completed, heroine, onMap }) {
  const rootRef = useRef(null);
  const painterRef = useRef(null);
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState(0);
  const [lit, setLit] = useState(0);
  const [epilogue, setEpilogue] = useState(false);
  const skipRef = useRef(null);
  const still = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    document.body.classList.add("is-finale");
    return () => document.body.classList.remove("is-finale");
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    let start = performance.now() - (still ? T.idle : 0);
    let frame = 0;
    let shownPhase = -1;
    let shownLit = -1;
    // the sounds and the narration fire once each, as the playhead passes them
    const cues = [
      ...Array.from({ length: 12 }, (_, i) => ({ at: T.locks + i * T.lockStep, fire: () => sound.play(i === 11 ? "unlock" : "tick") })),
      { at: LAST_LOCK + 120, fire: () => sound.play("lockChord") },
      { at: T.hush, fire: () => sound.hush?.(0.9) },
      { at: T.lid, fire: () => sound.play("chest") },
      { at: T.narrate, fire: () => narrate("עם הקרן הראשונה של השחר, המכסה עלה לאט. בתוך התיבה לא חיכו זהב ולא מטבעות. חיכה שם לב מאיר. בני, מה אני מבקש מכם? שתהיו אוהבים זה את זה, ומכבדים זה את זה. לב טוב פותח הכל.") },
      { at: T.heart, fire: () => sound.play("swell") },
      { at: T.words, fire: () => sound.play("page") },
    ];
    let next = 0;
    if (still) next = cues.length;
    sound.setMood?.("treasure");

    const anchorOf = () => {
      const front = root?.querySelector(".c3-front");
      if (!front) return null;
      const r = front.getBoundingClientRect();
      return { x: r.left + r.width / 2, rim: r.top, width: r.width };
    };

    const tick = (now) => {
      const ms = now - start;
      while (next < cues.length && ms >= cues[next].at) { cues[next].fire(); next += 1; }
      const p = phaseAt(ms);
      if (p !== shownPhase) { shownPhase = p; setPhase(p); }
      const l = Math.max(0, Math.min(12, Math.floor((ms - T.locks) / T.lockStep) + 1));
      if (l !== shownLit) { shownLit = l; setLit(l); }
      // the camera leans in slowly as the lid rises, then settles
      root.style.setProperty("--cam", smooth(T.lid - 200, T.heart + 1200, ms).toFixed(4));
      root.style.setProperty("--dawn", smooth(T.lid + 400, T.heart, ms).toFixed(4));
      root.style.setProperty("--beams", (smooth(T.locks, LAST_LOCK + 300, ms) * (1 - smooth(T.lid + 600, T.heart, ms))).toFixed(4));
      painterRef.current?.(ms, anchorOf());
      if (!still || ms < T.idle + 200) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    skipRef.current = () => {
      const ms = performance.now() - start;
      if (ms >= T.idle) return;
      start = performance.now() - T.idle;
      next = cues.length;
    };
    return () => { cancelAnimationFrame(frame); skipRef.current = null; };
  }, [run]);

  const replay = () => { stopNarration(); setEpilogue(false); setPhase(0); setLit(0); setRun((r) => r + 1); };
  const letters = Object.fromEntries(locks.map((lock) => [lock.id, completed[lock.id] || lock.letter]));

  return (
    <main ref={rootRef} className={`screen finale-cinema finale-phase-${phase} ${epilogue ? "has-epilogue" : ""}`} dir="rtl" id="main-content" tabIndex="-1" aria-label="פתיחת התיבה">
      <div className="finale-dawn" aria-hidden="true" />

      {/* the row of the twelve locks, 01 on the right to 12 on the left, each with its letter */}
      <ol className="finale-locks" aria-label={`${lit} מתוך 12 מנעולים נפתחו`}>
        {locks.map((lock, i) => (
          <li key={lock.id} className={i < lit ? "is-lit" : ""} style={{ "--i": i }}>
            <b>{i < lit ? letters[lock.id] : ""}</b>
            <small>{String(lock.id).padStart(2, "0")}</small>
          </li>
        ))}
      </ol>
      <svg className="finale-beams" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {locks.map((lock, i) => {
          const x = 50 + (5.5 - i) * 6.2;
          return <line key={lock.id} x1={x} y1="9" x2={50 + (5.5 - i) * 1.2} y2="44" className={i < lit ? "is-lit" : ""} />;
        })}
      </svg>

      <div className="finale-camera">
        <div className="finale-chest">
          <Chest completed={phase >= 1 ? letters : {}} lit={lit} open={phase >= 1} size="hero" empty />
        </div>
      </div>
      <HeartCoreCanvas painterRef={painterRef} still={still} />

      {/* the words, on a soft scrim of light, never in a box over the chest */}
      <section className="finale-words" aria-live="polite">
        {phase >= 3 && (
          <>
            <h1>לב טוב פותח הכל</h1>
            <blockquote>
              <span>״בני, מה אני מבקש מכם —</span>
              <span>שתהיו אוהבים זה את זה ומכבדים זה את זה.״</span>
            </blockquote>
          </>
        )}
      </section>

      <div className="finale-actions">
        {phase < 4 ? (
          <button type="button" className="ghost-button finale-skip" onClick={() => skipRef.current?.()}>דלג <span aria-hidden="true">←</span></button>
        ) : (
          <>
            <button type="button" className="primary-button" onClick={onMap}>חזרה אל התיבה <span aria-hidden="true">←</span></button>
            <button type="button" className="ghost-button" onClick={() => setEpilogue((v) => !v)} aria-expanded={epilogue}>{epilogue ? "סגירה" : "המשך"}</button>
            <button type="button" className="ghost-button" onClick={replay}>↺ לצפות שוב</button>
          </>
        )}
      </div>

      {epilogue && (
        <section className="finale-epilogue" aria-label="המידות שהתגלו במסע">
          <h2>12 המפתחות שמצאתן</h2>
          <ul>{locks.map((lock, index) => <li key={lock.id} style={{ "--i": index }}><span>{String(index + 1).padStart(2, "0")}</span>{lock.virtue}</li>)}</ul>
          <p>לאורך המסע ראיתן, הקשבתן, התחשבתן, ויתרתן ובחרתן בטוב. בתיבה לא חיכה זהב — חיכה בה הלב הטוב, הקשר, האהבה והכבוד שבין האנשים.</p>
          <p>התיבה חיכתה ל{heroine} — והיא מצאה בה את מה שהיה בתוכה מההתחלה. המסע במדבר הסתיים — ההפתעות שהוכנו לאירוע מחכות לכן עכשיו.</p>
        </section>
      )}
    </main>
  );
}
