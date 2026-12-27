import React, { useEffect, useRef, useState } from "react";
import { sound, narrate, stopNarration } from "../../audio.js";
import { FINALE_LINES, END_TITLE, END_LINE } from "../../rooms/narration-lines.js";
import scrollPicture from "../../../img/films/still-ending.webp";
import desertPicture from "../../../img/films/still-desert.webp";
import { FINALE_FILM } from "./film-file.js";
import T from "./film-times.json";
import { Sparks } from "./Sparks.jsx";
import "./finale-grand.css";

// The ending of the game, in four stages:
//   film   – one film (scripts/make-finale.py): the flight into the gorge, the twelve rooms with the letter found in each,
//            the doors open to the sun and the letters become the sentence, the chest, its locks light up and open,
//            the lid rises, and the light goes up to the sky
//   scroll – the parchment above the open chest; the camera draws back from it
//   letter – it unrolls before us and is written by hand
//   end    – the way out into the desert, the title and the twelve virtues
// Everything in the film stage (letters, sound, narration, sparks) follows the film's own clock, so it stays together
// even when the film has to wait for the network. If the film cannot play, the ending goes on from the parchment.
// ?finaleStage=scroll|letter|end opens a later stage directly (for checking a picture).
const STAGES = ["film", "scroll", "letter", "end"];
const KEY_TIMES = Array.from({ length: 12 }, (_, i) => T[`key-${String(i + 1).padStart(2, "0")}`]);
const WORDS = [[0, 5], [5, 8], [8, 12]];

export function ChestFinaleGrand({ locks, completed, onMap }) {
  const still = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [stage, setStage] = useState(() => {
    const asked = new URLSearchParams(window.location.search).get("finaleStage");
    return STAGES.includes(asked) ? asked : still ? "letter" : "film";
  });
  const [run, setRun] = useState(0);
  const [beat, setBeat] = useState("gorge");
  const [found, setFound] = useState(0);
  const [line, setLine] = useState("");
  const [waiting, setWaiting] = useState(false);
  const videoRef = useRef(null);
  const sparks = useRef(null);
  const letters = locks.map((lock) => completed[lock.id] || lock.letter);

  useEffect(() => {
    document.body.classList.add("is-finale");
    return () => document.body.classList.remove("is-finale");
  }, []);

  useEffect(() => {
    let alive = true;
    let frame = 0;
    const timers = [];
    const pause = (ms) => new Promise((resolve) => timers.push(window.setTimeout(resolve, ms)));
    const say = async (i) => {
      setLine(FINALE_LINES[i]);
      const said = await narrate(FINALE_LINES[i]);
      if (!said) await pause(1200 + FINALE_LINES[i].length * 60); // without a voice, time to read
      if (alive) setLine("");
    };
    sound.setMood?.("treasure");

    if (stage === "film") {
      const video = videoRef.current;
      setBeat("gorge"); setFound(0); setLine("");
      const cues = [
        [0.3, () => sound.play("gust")],
        ...KEY_TIMES.map((t, i) => [t + 0.25, () => { setBeat("keys"); setFound(i + 1); sound.bell?.(i); }]),
        [T.doors + 0.1, () => { setBeat("doors"); sound.play("stoneDoor"); sound.play("swell"); }],
        [T.ray + 0.2, () => { setBeat("ray"); sound.play("glint"); }],
        [T.wake, () => { setBeat("wake"); sound.play("rumble"); }],
        [T.wake + 1.6, () => sound.play("mechanism")],
        [T.wake + 3, () => sound.play("mechanism")],
        [T.wake + 4.2, () => sound.hush?.(1.6)], // silence, before the lid
        [T.open + 0.3, () => { setBeat("open"); sound.play("unlock"); }],
        [T.open + 1.4, () => { sound.play("chest"); say(0); }],
        [T.light + 0.4, () => { setBeat("light"); sound.play("swell"); sparks.current?.rise(); }],
        [T.light + 1.3, () => { sound.play("boom"); sound.play("rumble"); sparks.current?.burst(); }],
        [T.light + 2.4, () => { sound.play("fanfare"); sparks.current?.burst(); }],
        [T.end - 1.1, () => setBeat("bloom")],
      ];
      let next = 0;
      let lastTime = -1;
      let moved = performance.now();
      let ticked = moved;
      const leave = () => { if (alive) setStage("scroll"); };
      const tick = () => {
        if (!alive) return;
        const now = performance.now();
        const at = video.currentTime;
        if (at !== lastTime || now - ticked > 1000) { lastTime = at; moved = now; } // a hidden tab is not a stalled film
        ticked = now;
        setWaiting(now - moved > 900);
        while (next < cues.length && at >= cues[next][0]) { cues[next][1](); next += 1; }
        if (video.ended || now - moved > 12000) { leave(); return; }
        frame = requestAnimationFrame(tick);
      };
      video.currentTime = 0;
      video.play().catch(() => {}); // a film that never starts is caught by the clock above
      video.addEventListener("error", leave);
      tick();
      return () => {
        alive = false; cancelAnimationFrame(frame); timers.forEach(window.clearTimeout);
        video.removeEventListener("error", leave); video.pause(); stopNarration();
      };
    }

    setWaiting(false); setFound(12); setLine("");
    (async () => {
      if (stage === "scroll") {
        await Promise.all([pause(8500), pause(2200).then(() => alive && say(1))]);
        if (alive) setStage("letter");
      } else if (stage === "letter") {
        sound.play("parchment");
        if (still) return; // everything is on screen; the buttons move on
        await Promise.all([pause(13800), pause(2600).then(() => alive && narrate(FINALE_LINES[2]))]); // the words are on the parchment
        if (!alive) return;
        await say(3);
        await pause(900);
        if (alive) setStage("end");
      } else {
        sound.play("reveal");
        sparks.current?.drift();
        await pause(1800);
        if (alive) say(4);
      }
    })();
    return () => { alive = false; timers.forEach(window.clearTimeout); stopNarration(); };
  }, [stage, run]);

  const skip = () => setStage(STAGES[STAGES.indexOf(stage) + 1]);
  const replay = () => { setBeat("gorge"); setStage(still ? "letter" : "film"); setRun((r) => r + 1); };
  const inFilm = stage === "film";
  const shown = inFilm && beat === "keys" ? found - 1 : -1;

  return (
    <main className={`screen finale-cinema finale-photo finale-grand stage-${stage} beat-${beat}`} dir="rtl" id="main-content" tabIndex="-1" aria-label="פתיחת התיבה">
      <div className="fg-world" aria-hidden="true">
        <div className={`fg-layer fg-film ${inFilm ? "is-on" : ""}`}>
          <video ref={videoRef} src={FINALE_FILM} muted playsInline preload="auto" disablePictureInPicture tabIndex={-1} />
          <span className="fg-rays" />
        </div>
        <div className={`fg-layer fg-scroll ${stage === "scroll" || stage === "letter" ? "is-on" : ""}`}>
          <div className="fg-frame"><img src={scrollPicture} alt="" /><span className="fg-heart-light" /></div>
        </div>
        <div className={`fg-layer fg-desert ${stage === "end" ? "is-on" : ""}`}>
          <div className="fg-frame"><img src={desertPicture} alt="" /></div>
        </div>
        <Sparks ref={sparks} still={still} />
        <span className="fg-ring" />
        <span className="fg-bloom" />
        <span className="fg-vignette" />
      </div>
      <div className="fg-bar fg-bar-top" aria-hidden="true" />
      <div className="fg-bar fg-bar-bottom" aria-hidden="true" />

      {/* the letter of each room, as the room passes */}
      {shown >= 0 && (
        <div className="fg-key" key={shown} aria-hidden="true"><b>{letters[shown]}</b><span>{locks[shown].virtue}</span></div>
      )}
      {/* the twelve letters become the sentence, over the opening doors */}
      {inFilm && beat === "doors" && (
        <p className="fg-sentence" aria-label={WORDS.map(([a, b]) => letters.slice(a, b).join("")).join(" ")}>
          {WORDS.map(([a, b]) => (
            <span key={a} aria-hidden="true">{letters.slice(a, b).map((l, i) => <b key={i} style={{ "--i": a + i }}>{l}</b>)}</span>
          ))}
        </p>
      )}

      {inFilm && (
        <ol className={`fg-strip ${beat === "keys" ? "is-on" : ""}`} aria-label={`${found} מתוך 12 אותיות`}>
          {letters.map((l, i) => <li key={i} className={i < found ? "is-lit" : ""}>{i < found ? l : ""}</li>)}
        </ol>
      )}

      <section className={`fp-letter ${stage === "letter" ? "is-open" : ""}`} aria-live="polite" aria-hidden={stage !== "letter"}>
        {stage === "letter" && (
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

      {stage === "end" && (
        <section className="fg-end" aria-label={END_TITLE}>
          <p className="fg-end-title">{END_TITLE}</p>
          <h1>{END_LINE}</h1>
          <ul>{locks.map((lock, i) => <li key={lock.id} style={{ "--i": i }}><b>{letters[i]}</b><span>{lock.virtue}</span></li>)}</ul>
        </section>
      )}

      <p className={`fg-line ${line ? "is-on" : ""}`} aria-live="polite">{line}</p>
      {waiting && inFilm && <p className="fg-wait" role="status">הסרט נטען…</p>}

      <div className="finale-actions">
        {stage !== "end" ? (
          <button type="button" className="ghost-button finale-skip" onClick={skip}>{still ? "המשך" : "דלג"} <span aria-hidden="true">←</span></button>
        ) : (
          <>
            <button type="button" className="primary-button" onClick={onMap}>חזרה אל התיבה <span aria-hidden="true">←</span></button>
            <button type="button" className="ghost-button" onClick={replay}>↺ לצפות שוב</button>
          </>
        )}
      </div>
    </main>
  );
}
