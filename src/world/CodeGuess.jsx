import React, { useEffect, useRef, useState } from "react";
import { sound } from "../audio.js";
import { DeskCaption } from "../GameMaster.jsx";
import { filmClip, filmStill } from "./Film.jsx";
import { RoomLetters } from "./RoomLetters.jsx";
import { createBursts } from "./bursts.js";
import { KEY_ROWS, hebrewLetter, plainLetter } from "./hebrew-keys.js";
import "./code-guess.css";

// Before the ending: who remembers? The twelve letters are not shown any more. They are typed from memory, one after another
// (on the keyboard of the computer or on the brass keys of the screen), and with every letter that is right its lock turns
// over, and the chest behind lights up a little more. Whoever does not remember may ask for a hint, or go straight to the ending.
const OPEN_MS = 4300;
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function CodeGuess({ locks, letters, words, onBack, onSolved }) {
  const count = letters.length;
  const [found, setFound] = useState({}); // place -> "remembered" | "helped"
  const [at, setAt] = useState(0);
  const [miss, setMiss] = useState(null); // { at, letter, n }
  const [tries, setTries] = useState(0); // wrong letters in the place that is open now
  const [few, setFew] = useState(null); // the first hint: only these keys are lit
  const [pressed, setPressed] = useState(null);
  const canvas = useRef(null);
  const film = useRef(null);
  const gold = useRef(null);
  const slots = useRef([]);
  const timers = useRef([]);
  const later = (fn, ms) => timers.current.push(window.setTimeout(fn, ms));
  const done = Object.keys(found).length;
  const solved = done === count;
  const remembered = Object.values(found).filter((how) => how === "remembered").length;

  useEffect(() => {
    gold.current = createBursts(canvas.current);
    return () => { gold.current.stop(); timers.current.forEach(window.clearTimeout); };
  }, []);

  // the film of the chest goes on a little with every letter
  useEffect(() => {
    const video = film.current;
    let frame = 0;
    const run = () => {
      const target = Math.min(video.duration - 0.05, video.duration * (0.06 + 0.94 * (done / count)));
      if (reduced()) { video.currentTime = target; return; }
      video.playbackRate = solved ? 1.4 : 1;
      video.play().catch(() => {});
      const watch = () => { if (video.currentTime >= target) video.pause(); else frame = requestAnimationFrame(watch); };
      watch();
    };
    if (video.readyState >= 1) run(); else video.addEventListener("loadedmetadata", run, { once: true });
    return () => { cancelAnimationFrame(frame); video.removeEventListener("loadedmetadata", run); };
  }, [done]);

  const place = (index, how) => {
    const next = { ...found, [index]: how };
    setFound(next);
    setMiss(null);
    setTries(0);
    setFew(null);
    sound.bell(index);
    sound.play("lockChord");
    gold.current?.burstOn(slots.current[index], { count: 70, force: 420, ring: 150 });
    const free = Array.from({ length: count }, (_, i) => (index + 1 + i) % count).find((i) => !next[i]);
    if (free !== undefined) setAt(free);
    else celebrate();
  };
  const celebrate = () => {
    if (reduced()) { later(onSolved, 1200); return; }
    later(() => sound.play("swell"), 500);
    letters.forEach((_, i) => later(() => { sound.bell(i); gold.current?.burstOn(slots.current[i], { count: 46, force: 460, ring: 190 }); }, 800 + i * 95));
    later(() => { sound.play("fanfare"); sound.play("boom"); gold.current?.rain(2.4); gold.current?.burst(window.innerWidth / 2, window.innerHeight * 0.5, { count: 320, force: 980, ring: window.innerWidth * 0.7 }); }, 2150);
    later(onSolved, OPEN_MS);
  };
  const type = (letter) => {
    if (solved) return;
    setPressed({ letter, n: Date.now() });
    if (letter === plainLetter(letters[at])) { place(at, "remembered"); return; }
    setMiss({ at, letter, n: Date.now() });
    setTries((n) => n + 1);
    sound.play("wrong");
  };
  const hint = () => {
    if (solved) return;
    const right = plainLetter(letters[at]);
    if (few) { place(at, "helped"); return; }
    const others = KEY_ROWS.join("").split("").filter((l) => l !== right).sort(() => Math.random() - 0.5).slice(0, 2);
    setFew([right, ...others]);
    sound.play("parchment");
  };
  const move = (step) => {
    let next = at;
    do next = (next + step + count) % count; while (found[next] && next !== at);
    setAt(next);
    setTries(0);
    setFew(null);
    setMiss(null);
  };

  const onKey = useRef(null);
  onKey.current = (event) => {
    if (document.documentElement.classList.contains("gm-open") || event.repeat || solved) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); move(event.key === "ArrowLeft" ? 1 : -1); return; }
    const letter = hebrewLetter(event);
    if (letter) { event.preventDefault(); type(letter); }
  };
  useEffect(() => {
    const listen = (event) => onKey.current(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const room = locks[at];
  let n = -1;
  return (
    <main className={`screen screen-password cg ${solved ? "is-solved" : ""}`} dir="rtl" id="main-content" tabIndex="-1" data-keys="own" style={{ "--found": done / count }}>
      <div className="cg-world" aria-hidden="true">
        <video ref={film} src={filmClip("chest-wakes")} poster={filmStill("chest-wakes")} muted playsInline preload="auto" disablePictureInPicture tabIndex={-1} />
        <span className="film-sand"><i /><i /><i /></span>
        <span className="cg-rays" />
        <span className="cg-shade" />
      </div>
      <button className="back-link cg-back" type="button" onClick={onBack}><span aria-hidden="true">→</span> לוח התיבה</button>
      <button className="ghost-button cg-skip" type="button" onClick={onSolved}>דלגו לסיום <span aria-hidden="true">←</span></button>

      <header className="cg-head">
        <RoomLetters room={11} text="מי זוכרת את האותיות?" className="cg-title" dust />
        <DeskCaption><p className="cg-lead">שתים עשרה אותיות אספתן בדרך. הקלידו אותן לפי סדר החדרים, והתיבה תיפתח.</p></DeskCaption>
      </header>

      <div className="cg-code" role="group" aria-label={`הקוד הסודי: נמצאו ${done} מתוך ${count} אותיות`}>
        {words.map((length, w) => (
          <div className="cg-word" key={w}>
            {Array.from({ length }, () => {
              n += 1;
              const i = n;
              const shake = miss?.at === i;
              return (
                <button
                  type="button" key={i} tabIndex={-1} ref={(node) => { slots.current[i] = node; }}
                  className={`cg-lock ${found[i] ? "is-found" : ""} ${at === i && !solved ? "is-here" : ""}`}
                  style={{ "--i": i }} disabled={Boolean(found[i]) || solved}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => { setAt(i); setTries(0); setFew(null); setMiss(null); }}
                  aria-label={found[i] ? `מקום ${i + 1}: ${letters[i]}` : `מקום ${i + 1}, חדר ${i + 1}: עדיין נעול`}
                >
                  <span className="cg-turn">
                    <span className="cg-front">
                      <svg viewBox="0 0 40 52" aria-hidden="true"><path d="M11 24V15a9 9 0 0 1 18 0v9" fill="none" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" /><rect x="5" y="22" width="30" height="26" rx="5" fill="currentColor" /><path d="M20 30a3.6 3.6 0 0 1 2 6.6l1.4 6.4h-6.8L18 36.6a3.6 3.6 0 0 1 2-6.6z" fill="#2c1503" /></svg>
                      {shake && <b key={miss.n} className="cg-wrong">{miss.letter}</b>}
                    </span>
                    <span className="cg-face"><b>{letters[i]}</b></span>
                  </span>
                  <small>{i + 1}</small>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <p className="cg-clue" role="status" aria-live="polite" key={solved ? "end" : `${at}-${miss?.n || 0}-${few ? 1 : 0}`}>
        {solved
          ? <b>{remembered === count ? "זכרתן את כל האותיות! התיבה נפתחת…" : `זכרתן ${remembered} מתוך ${count} אותיות. התיבה נפתחת…`}</b>
          : <>
            <b>חדר {at + 1} · {room.virtue}</b>
            <span>{few ? "אחת משלוש האותיות המוארות." : miss?.at === at ? (tries > 2 ? "עוד לא. אפשר לבקש רמז." : "לא האות הזאת. נסו להיזכר שוב.") : "איזו אות גיליתן כאן?"}</span>
          </>}
      </p>

      <div className={`cg-keys ${few ? "is-few" : ""}`} aria-label="מקלדת" dir="ltr">
        {KEY_ROWS.map((row) => (
          <div key={row}>
            {[...row].map((letter) => (
              <button
                type="button" key={letter} tabIndex={-1} disabled={solved}
                className={`cg-key ${few?.includes(letter) ? "is-lit" : ""}`}
                onPointerDown={(event) => event.preventDefault()} onClick={() => type(letter)}
              >
                <span key={pressed?.letter === letter ? pressed.n : 0} className={pressed?.letter === letter ? "is-pressed" : ""}>{letter}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
      <button type="button" className={`ghost-button cg-hint ${tries > 2 ? "is-calling" : ""}`} onPointerDown={(event) => event.preventDefault()} onClick={hint} disabled={solved}>{few ? "לגלות את האות" : "רמז קטן"} <span aria-hidden="true">✦</span></button>

      <canvas ref={canvas} className="gold-canvas" aria-hidden="true" />
      <div className="cg-bloom" aria-hidden="true" />
    </main>
  );
}
