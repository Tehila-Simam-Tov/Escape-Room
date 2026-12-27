import React, { useEffect, useState } from "react";
import { sound, narrate, stopNarration } from "../../audio.js";
import plateOpen from "../../assets/finale/golden/plate-open.webp";
import lidImg from "../../assets/finale/golden/lid.webp";
import lidInner from "../../assets/finale/golden/lid-inner.webp";
import scrollImg from "../../assets/finale/golden/scroll.webp";
import shotSun from "../../assets/finale/golden/shot-sun.webp";
import shotRow from "../../assets/finale/golden/shot-row.webp";
import shotLocks from "../../assets/finale/golden/shot-locks.webp";
import { Film, SCENES } from "../Film.jsx";
import "./finale-photo.css";
import { FINALE_LINES, END_TITLE, END_LINE } from "../../rooms/narration-lines.js";

// The finale is one photograph of a desert at sunset and the old iron-bound chest half sunk in its sand.
// First the open land and the sun, then the chest; the camera moves in slowly; the twelve locks open one by one
// with the sound of an old mechanism; a deep click, a moment of silence; the heavy lid rises slowly and stands open;
// inside, no gold and no coins: one old parchment, tied with a ribbon. It rises and unrolls before us,
// and the words are written on it by hand, line after line.
// No glowing particles and no magic light: only the light of the sunset.
//
// Before it, three photographs of the same chest in the same sunset (the reel): the land and the sun with the chest
// in the sand; the camera travels along its row of locks; close on its twelve locks, which open one by one.
// Then the reel dissolves into the plate, where the lid rises. Then the parchment rises open above the chest,
// and over it the soft light of a heart.
//
// beats: 0 the sun and the chest · 1 along the locks · 2 close, the locks open (12 × 650ms) · 3 the dissolve, silence ·
//        4 the lid rises · 5 close on the parchment · 6 it rises, unrolls, and the words are written on it · 7 the still loop
// (the camera moves of the reel in finale-photo.css are timed to these beats)
const BEATS = [0, 4800, 9800, 18600, 20800, 26800, 32800, 44300];
const LOCK_START = 10600;
const LOCK_STEP = 650;
// the twelve padlocks in the close photograph (% of its width and height); 01 is the top one on the right,
// then the one under it, column by column to the left
const PADLOCKS = [
  [73.2, 50.0], [73.2, 70.2], [61.8, 50.9], [62.6, 70.6], [53.3, 52.6], [53.3, 70.2],
  [37.0, 54.4], [39.3, 71.1], [27.4, 55.3], [30.2, 71.9], [19.5, 56.6], [21.4, 71.5],
];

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
      const b = still ? 7 : forced;
      setBeat(b); setLit(b >= 3 ? 12 : b === 2 ? 6 : 0);
      return () => { alive = false; };
    }
    setBeat(0); setLit(0);
    sound.setMood?.("treasure");
    at(BEATS[1], () => setBeat(1));
    at(BEATS[2], () => setBeat(2));
    for (let i = 1; i <= 12; i += 1) at(LOCK_START + (i - 1) * LOCK_STEP, () => { setLit(i); sound.play(i === 12 ? "unlock" : "mechanism"); });
    at(BEATS[3], () => { setBeat(3); sound.hush?.(1.2); });
    // The narration runs as one chain from the lid onward: each line waits for its moment in the film
    // (the lid, close on the parchment, the parchment unrolled) and for the line before it; then the end screen.
    const begun = Date.now();
    const cueAt = [BEATS[4], BEATS[5], BEATS[6]];
    at(BEATS[4], () => {
      setBeat(4);
      sound.play("chest");
      (async () => {
        for (let i = 0; i < FINALE_LINES.length; i += 1) {
          const wait = (cueAt[i] ?? 0) - (Date.now() - begun);
          if (wait > 0) await new Promise((resolve) => timers.push(window.setTimeout(resolve, wait)));
          if (!alive) return;
          const said = await narrate(FINALE_LINES[i]);
          if (!alive) return;
          // without a voice, leave time to read the caption
          if (!said) await new Promise((resolve) => timers.push(window.setTimeout(resolve, FINALE_LINES[i].length * 55)));
        }
        if (!alive) return;
        const hold = BEATS[7] + 1500 - (Date.now() - begun);
        if (hold > 0) await new Promise((resolve) => timers.push(window.setTimeout(resolve, hold)));
        if (alive) { setBeat(7); setLit(12); setEpilogue(true); }
      })();
    });
    at(BEATS[5], () => setBeat(5));
    at(BEATS[6], () => { setBeat(6); sound.play("parchment"); });
    at(BEATS[7], () => setBeat(7));
    return () => { alive = false; timers.forEach(window.clearTimeout); stopNarration(); };
  }, [run]);

  const skip = () => { setBeat(7); setLit(12); };
  const replay = () => { stopNarration(); setEpilogue(false); setRun((r) => r + 1); };

  return (
    <main className={`screen finale-cinema finale-photo fp-beat-${beat} ${epilogue ? "has-epilogue" : ""}`} dir="rtl" id="main-content" tabIndex="-1" aria-label="פתיחת התיבה">
      <div className="fp-world" key={run} aria-hidden="true">
        {/* one photograph of the desert at sunset; the chest in it opens in place */}
        <div className="fp-frame">
          <img className="fp-plate" src={plateOpen} alt="" />
          <img className="fp-inner" src={lidInner} alt="" />
          <span className="fp-cavity" />
          <div className="fp-inside"><img className="fp-scroll" src={scrollImg} alt="" /></div>
          <img className="fp-lid" src={lidImg} alt="" />
          <div className="fp-drift">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ "--i": i }} />)}</div>
        </div>
        {/* the reel: three photographs of the chest before the plate */}
        <div className="fp-reel">
          <div className="fp-shot fp-shot-sun"><div className="fp-shot-frame"><img src={shotSun} alt="" /><span className="fp-sunbloom" /></div></div>
          <div className="fp-shot fp-shot-row"><div className="fp-shot-frame"><img src={shotRow} alt="" /><span className="fp-sheen" /></div></div>
          <div className="fp-shot fp-shot-locks">
            <div className="fp-shot-frame">
              <img src={shotLocks} alt="" />
              {PADLOCKS.map(([x, y], i) => (
                <span key={i} className={`fp-padlock ${i < lit ? "is-open" : ""}`} style={{ left: `${x}%`, top: `${y}%` }} />
              ))}
              <span className={`fp-sheen ${lit >= 12 ? "is-on" : ""}`} />
            </div>
          </div>
          <span className="fp-veil" />
        </div>
        {/* the last photograph: the parchment rises out of the chest; it stays behind the letter and the epilogue */}
        <Film scene={SCENES.ending} on={beat >= 5} />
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

      {/* the parchment from the chest, unrolled in front of us; the words are written on it by hand */}
      <section className={`fp-letter ${beat >= 6 ? "is-open" : ""}`} aria-live="polite" aria-hidden={beat < 6}>
        {beat >= 6 && (
          <div className="fp-sheet">
            <div className="fp-writing">
              <h1 className="fp-line fp-line-1">האוצר האמיתי</h1>
              <svg className="fp-flourish" viewBox="0 0 300 24" aria-hidden="true"><path d="M4 14 C 50 2, 80 22, 130 12 S 210 4, 250 14 S 290 16, 296 10" /></svg>
              <p className="fp-line fp-line-2">״בני, מה אני מבקש מכם?</p>
              <p className="fp-line fp-line-3">שתהיו אוהבים זה את זה ומכבדים זה את זה.״</p>
              <p className="fp-line fp-line-4">אהבה. כבוד. והלב הטוב.</p>
            </div>
            <span className="fp-roll fp-roll-top" aria-hidden="true" />
            <span className="fp-roll fp-roll-bottom" aria-hidden="true" />
          </div>
        )}
      </section>

      <div className="finale-actions">
        {beat < 7 ? (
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
        <section className="finale-epilogue" aria-label={END_TITLE}>
          <h2>{END_TITLE}</h2>
          <p className="finale-end-line"><b>{END_LINE}</b></p>
          <ul>{locks.map((lock, index) => <li key={lock.id} style={{ "--i": index }}><span>{String(index + 1).padStart(2, "0")}</span>{lock.virtue}</li>)}</ul>
        </section>
      )}
    </main>
  );
}
