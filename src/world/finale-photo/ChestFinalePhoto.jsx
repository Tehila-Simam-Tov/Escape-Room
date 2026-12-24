import React, { useEffect, useState } from "react";
import { sound, narrate, stopNarration } from "../../audio.js";
import { Particles } from "../../cinema.jsx";
import { DESERT } from "../../desert.js";
import lidImg from "../../assets/finale/chest-lid.webp";
import bodyImg from "../../assets/finale/chest-body.webp";
import heartImg from "../../assets/finale/heart-glow.webp";
import "./finale-photo.css";

// The finale, made the way the opening is made: the same desert photograph and the same golden chest,
// layered with depth, a slow camera, real light and sand; one desert day from start to end.
// all in one warm desert day: the twelve locks open one by one, warm light breathes in the seam, the lid lifts,
// and a sculpted heart of amber rises out of the chest. No coins and no gold inside: "לב טוב פותח הכל".
//
// beats: 0 wide over the desert · 1 the locks light (12 × 220ms) · 2 the seam glows, a breath of silence ·
//        3 the lid lifts · 4 the heart rises · 5 the words · 6 the living loop
const BEATS = [0, 700, 3700, 5000, 7200, 10400, 13400];
const LOCK_STEP = 220;

export function ChestFinalePhoto({ locks, completed, heroine, onMap }) {
  const [beat, setBeat] = useState(0);
  const [lit, setLit] = useState(0);
  const [run, setRun] = useState(0);
  const [epilogue, setEpilogue] = useState(false);
  const letters = locks.map((lock) => completed[lock.id] || lock.letter);
  const still = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    document.body.classList.add("is-finale");
    return () => document.body.classList.remove("is-finale");
  }, []);

  useEffect(() => {
    let alive = true;
    const timers = [];
    const at = (ms, fn) => timers.push(window.setTimeout(() => alive && fn(), ms));
    // ?finaleBeat=4 in the address holds the film on one beat (for checking a frame)
    const held = new URLSearchParams(window.location.search).get("finaleBeat");
    const forced = held === null ? NaN : Number(held);
    if (still || Number.isFinite(forced)) {
      const b = still ? 6 : forced;
      setBeat(b); setLit(b >= 2 ? 12 : b === 1 ? 6 : 0);
      return () => { alive = false; };
    }
    setBeat(0); setLit(0);
    sound.setMood?.("treasure");
    at(BEATS[1], () => setBeat(1));
    for (let i = 1; i <= 12; i += 1) at(BEATS[1] + i * LOCK_STEP, () => { setLit(i); sound.play(i === 12 ? "unlock" : "tick"); if (i === 12) sound.play("lockChord"); });
    at(BEATS[2], () => { setBeat(2); sound.hush?.(0.9); sound.play("rumble"); });
    at(BEATS[3], () => { setBeat(3); sound.play("chest"); narrate("עם הקרן הראשונה של השחר, המכסה עלה לאט. בתוך התיבה לא חיכו זהב ולא מטבעות. חיכה שם לב מאיר. בני, מה אני מבקש מכם? שתהיו אוהבים זה את זה, ומכבדים זה את זה. לב טוב פותח הכל."); });
    at(BEATS[4], () => { setBeat(4); sound.play("swell"); });
    at(BEATS[5], () => { setBeat(5); sound.play("page"); });
    at(BEATS[6], () => setBeat(6));
    return () => { alive = false; timers.forEach(window.clearTimeout); };
  }, [run]);

  const skip = () => { setBeat(6); setLit(12); };
  const replay = () => { stopNarration(); setEpilogue(false); setRun((r) => r + 1); };

  return (
    <main className={`screen finale-cinema finale-photo fp-beat-${beat} ${epilogue ? "has-epilogue" : ""}`} dir="rtl" id="main-content" tabIndex="-1" aria-label="פתיחת התיבה">
      <div className="fp-world" key={run} aria-hidden="true">
        <div className="fp-photo fp-plain" style={{ backgroundImage: `url("${DESERT.plain}")` }} />
        <div className="fp-sky" />
        <div className="fp-sun"><i /></div>
        <div className="fp-dig">
          <span className="fp-shadow-long" />
          <span className="fp-shadow-contact" />
          <div className="fp-chest">
            <img className="fp-body" src={bodyImg} alt="" />
            <img className="fp-lid" src={lidImg} alt="" />
            <span className="fp-cavity" />
            <span className="fp-inside" />
            <span className="fp-seam" />
          </div>
          <div className="fp-heart">
            <span className="fp-halo fp-halo-wide" />
            <span className="fp-halo" />
            <img src={heartImg} alt="" />
          </div>
          <div className="fp-sandpile fp-sandpile-back" style={{ backgroundImage: `url("${DESERT.plain}")` }} />
          <div className="fp-sandpile" style={{ backgroundImage: `url("${DESERT.plain}")` }} />
          <div className="fp-sandpile fp-sandpile-lip" style={{ backgroundImage: `url("${DESERT.plain}")` }} />
          <div className="fp-drift">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ "--i": i }} />)}</div>
        </div>
        <div className="fp-photo fp-foreground" style={{ backgroundImage: `url("${DESERT.plateau}")` }} />
        <Particles mode="dust" count={45} />
        <div className="fp-grade" />
        <div className="fp-grain" />
      </div>
      <div className="letterbox letterbox-top" aria-hidden="true" />
      <div className="letterbox letterbox-bottom" aria-hidden="true" />

      {/* the twelve locks, 01 at the right; each lights in turn */}
      <ol className="finale-locks" aria-label={`${lit} מתוך 12 מנעולים נפתחו`}>
        {locks.map((lock, i) => (
          <li key={lock.id} className={i < lit ? "is-lit" : ""} style={{ "--i": i }}>
            <b>{i < lit ? letters[i] : ""}</b>
            <small>{String(lock.id).padStart(2, "0")}</small>
          </li>
        ))}
      </ol>

      <section className={`finale-words ${beat >= 5 ? "is-shown" : ""}`} aria-live="polite" aria-hidden={beat < 5}>
        {beat >= 5 && (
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
        {beat < 6 ? (
          <button type="button" className="ghost-button finale-skip" onClick={skip}>דלג <span aria-hidden="true">←</span></button>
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
