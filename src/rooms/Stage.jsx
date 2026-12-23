import React, { useEffect, useRef, useState } from "react";
import { Face } from "./Face.jsx";
import { FACE_FILES } from "./content.js";
import { sound, stopNarration } from "../audio.js";
import brassPhoto from "../../img/pictures_image9.webp";
import deskPhoto from "../../NEW IMG/xa-ly44HaR9fVRddqCk-BuTQHCA7oavLIeKCtu1DRwescKWcqinz1klIhrQKgASAIO7Ru_gsy0SKRGlRfK6nLEqzSgEudkDfdpNMLeUdu30YuHC2OERDKDUcSPtkzqTZMYwLGxvLC5tucqyY_poYds_h71MPA_xSE4miDqerr-05s_vOZaHksm0bKWZQ1jWm.jpg";

// The big picture area of a question. `solved` turns on the reveal, `misses` softens a close-up as a hint.
export function Stage({ question, index, solved, misses, onPlayed }) {
  const m = question.media;
  if (!m) return null;
  return (
    <div className={`stage stage-${m.type} ${solved ? "is-solved" : ""}`} key={index}>
      <span className="stage-rays" aria-hidden="true" />
      <span className="stage-dust" aria-hidden="true" />
      {m.type === "zoom" && <ZoomStage m={m} solved={solved} misses={misses} />}
      {m.type === "portrait" && <PortraitStage m={m} solved={solved} name={question.reveal} />}
      {m.type === "letters" && <LettersStage m={m} />}
      {m.type === "book" && <BookStage m={m} />}
      {m.type === "face" && <FaceStage m={m} index={index} />}
      {m.type === "scene" && <SceneStage m={m} solved={solved} />}
      {m.type === "melody" && <MelodyStage m={m} solved={solved} onPlayed={onPlayed} />}
      {m.type === "voice" && <VoiceStage m={m} solved={solved} onPlayed={onPlayed} />}
      {m.type === "reverse" && <ReverseStage m={m} solved={solved} onPlayed={onPlayed} />}
      {m.credit && <small className="stage-credit">צילום: {m.credit.artist || "Wikimedia Commons"} • {m.credit.license || "Wikimedia Commons"}</small>}
    </div>
  );
}

// Room 1: the close-up appears inside a big magnifying lens on a lit glass table.
function ZoomStage({ m, solved, misses }) {
  const [x, y] = m.focus;
  const scale = solved ? 1 : Math.max(1.6, m.scale / (1 + misses * 0.6));
  const lensRef = useRef(null);
  useEffect(() => { sound.play("focus"); }, [m.src]);
  useEffect(() => { if (solved) sound.play("discover"); }, [solved]);
  useEffect(() => {
    if (!misses || !lensRef.current?.animate) return;
    sound.play("glass");
    lensRef.current.animate(
      [{ transform: "translateX(0) rotate(0)" }, { transform: "translateX(-10px) rotate(-2deg)" }, { transform: "translateX(9px) rotate(2deg)" }, { transform: "translateX(-6px) rotate(-1deg)" }, { transform: "translateX(0) rotate(0)" }],
      { duration: 480, easing: "ease-out" },
    );
  }, [misses]);
  return (
    <div className={`lab ${solved ? "is-solved" : ""}`}>
      <div className="lab-table" aria-hidden="true" style={{ backgroundImage: `url("${deskPhoto}")` }}><i className="lab-glow" /></div>
      <div className="lab-lens" ref={lensRef}>
        <span className="lab-ring" aria-hidden="true" style={{ backgroundImage: `url("${brassPhoto}")` }} />
        <div className="zoom-window">
          <img
            src={m.src}
            alt={solved ? "החפץ המלא" : "תקריב של חפץ"}
            style={{ transformOrigin: `${x * 100}% ${y * 100}%`, transform: `scale(${scale})` }}
          />
          {!solved && <span className="zoom-lens" aria-hidden="true" />}
          {!solved && <span className="lab-scan" aria-hidden="true" />}
        </div>
        <span className="lab-handle" aria-hidden="true" style={{ backgroundImage: `url("${brassPhoto}")` }} />
      </div>
      <div className="lab-readout" aria-hidden="true">
        <span>הגדלה ×{scale.toFixed(1)}</span><span>X {Math.round(x * 100)}</span><span>Y {Math.round(y * 100)}</span>
      </div>
    </div>
  );
}

function PortraitStage({ m, solved, name }) {
  return (
    <figure className="portrait-frame">
      <span className="cabinet-door door-right" aria-hidden="true" />
      <span className="cabinet-door door-left" aria-hidden="true" />
      <img src={m.src} alt={solved ? name : "תמונת רב"} />
      <figcaption className={solved ? "is-on" : ""}>{solved ? name : "?"}</figcaption>
    </figure>
  );
}

function LettersStage({ m }) {
  return (
    <div className="gold-letters" aria-label={m.text}>
      {[...m.text].map((ch, i) => <span key={i} style={{ "--d": `${i * 0.28}s` }}>{ch}</span>)}
    </div>
  );
}

function BookStage({ m }) {
  return (
    <div className="book3d" style={{ "--book": m.color }}>
      <div className="book3d-pages" aria-hidden="true" />
      <div className="book3d-cover"><span className="book3d-ornament" aria-hidden="true">✦</span><strong>{m.title}</strong><span className="book3d-ornament" aria-hidden="true">✦</span></div>
      <div className="book3d-spine" aria-hidden="true" />
    </div>
  );
}

function FaceStage({ m, index }) {
  const [broken, setBroken] = useState(false);
  const file = `${import.meta.env.BASE_URL}rooms/faces/face-${String(index + 1).padStart(2, "0")}.png`;
  return (
    <figure className="face-frame">
      {FACE_FILES && !broken
        ? <img src={file} alt="דיוקן" onError={() => setBroken(true)} />
        : <Face feature={m.feature} expression={m.expression} />}
    </figure>
  );
}

function SceneStage({ m, solved }) {
  return (
    <figure className={`scene-frame ${solved ? "is-on" : ""}`}>
      <div className="scene-figures">{m.scene.map((e, i) => <span key={i} style={{ "--d": `${i * 0.25}s` }}>{e}</span>)}</div>
      <figcaption>{m.caption}</figcaption>
    </figure>
  );
}

// Optical illusion: answered aloud. Steps: look → first reading → second reading → both.
export function IllusionStage({ question, onDone }) {
  const m = question.media;
  const [step, setStep] = useState(0);
  const [nudge, setNudge] = useState(false);
  useEffect(() => { setStep(0); setNudge(false); sound.play("focus"); }, [question]);
  useEffect(() => {
    if (step !== 0) return undefined;
    const t = window.setTimeout(() => { setNudge(true); sound.play("glint"); }, 5000);
    return () => window.clearTimeout(t);
  }, [step, question]);
  const next = () => {
    sound.play(step === 2 ? "reveal" : "page");
    setStep((s) => Math.min(3, s + 1));
  };
  const imgStyle = step === 2 ? { filter: m.bFilter || "hue-rotate(150deg) saturate(1.6)", transform: m.bTransform || "none" } : undefined;
  return (
    <div className={`stage stage-illusion step-${step}`}>
      <span className="stage-rays" aria-hidden="true" />
      <div className="illusion-frame magic-window" key={m.src}>
        <span className="window-arch" aria-hidden="true" />
        <img src={m.src} alt="אשליה אופטית" style={imgStyle} />
        {step === 0 && nudge && <span className="illusion-nudge" aria-hidden="true">👁 התבוננו שוב... אולי מסתתר כאן עוד משהו?</span>}
        {step >= 1 && <span className={`illusion-tag tag-a ${step === 1 || step === 3 ? "is-on" : ""}`}>① {m.a}</span>}
        {step >= 2 && <span className={`illusion-tag tag-b ${step >= 2 ? "is-on" : ""}`}>② {m.b}</span>}
      </div>
      {step === 3 && <p className="illusion-note">{m.note}</p>}
      <div className="illusion-actions">
        {step === 0 && <button type="button" className="primary-button" onClick={next}>גלו את הפתרון <span aria-hidden="true">✦</span></button>}
        {step === 1 && <button type="button" className="primary-button" onClick={next}>האפשרות השנייה <span aria-hidden="true">←</span></button>}
        {step === 2 && <button type="button" className="primary-button" onClick={next}>שתי האפשרויות יחד</button>}
        {step === 3 && <button type="button" className="primary-button" onClick={onDone}>לתמונה הבאה <span aria-hidden="true">←</span></button>}
      </div>
      {m.credit && <small className="stage-credit">איור: {m.credit.artist || "Wikimedia Commons"} • {m.credit.license}</small>}
    </div>
  );
}

// Room 10: three childhood pictures at once. Guessed aloud, then the names are revealed.
export function TrioStage({ question, onDone }) {
  const m = question.media;
  const [shown, setShown] = useState(false);
  useEffect(() => { setShown(false); sound.play("page"); }, [question]);
  const reveal = () => { sound.play("reveal"); setShown(true); };
  return (
    <div className={`stage stage-trio ${shown ? "is-solved" : ""}`}>
      <span className="stage-rays" aria-hidden="true" />
      <div className="trio-wall">
        {m.photos.map((src, i) => (
          <figure className="trio-photo" key={`${src}-${i}`} style={{ "--i": i, "--tilt": `${[-3, 1.5, -1][i]}deg` }}>
            <span className="trio-tape" aria-hidden="true" />
            <img src={src} alt={shown ? m.names[i] : `תמונת ילדות ${i + 1}`} onError={(event) => { event.currentTarget.classList.add("is-missing"); }} />
            {m.pending?.[i] && <span className="gm-pending-tag">ממתין להחלפה</span>}
            <figcaption className={shown ? "is-on" : ""}>{shown ? m.names[i] : "?"}</figcaption>
          </figure>
        ))}
      </div>
      {shown && m.note && <p className="illusion-note">{m.note}</p>}
      <div className="illusion-actions">
        {!shown
          ? <button type="button" className="primary-button" onClick={reveal}>גלו מי השלישייה <span aria-hidden="true">✦</span></button>
          : <button type="button" className="primary-button" onClick={onDone}>לשלישייה הבאה <span aria-hidden="true">←</span></button>}
      </div>
      <small className="trio-count">שלישייה {m.number} מתוך 10</small>
    </div>
  );
}

// Room 5: a greeting recording. The answers appear after it has been heard once.
function VoiceStage({ m, solved, onPlayed }) {
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const stop = () => {
    if (audio.current) audio.current.pause();
    setPlaying(false);
    sound.duckMusic(false);
  };
  useEffect(() => { audio.current = null; return () => stop(); }, [m.src]);
  const play = () => {
    stopNarration();
    if (!audio.current) audio.current = new Audio(m.src);
    const a = audio.current;
    a.currentTime = 0;
    a.onended = () => { stop(); onPlayed?.(); };
    a.onerror = () => { setError(true); stop(); onPlayed?.(); };
    sound.duckMusic(true, 0.08);
    a.play().then(() => { setPlaying(true); setError(false); }).catch(() => { setError(true); stop(); onPlayed?.(); });
  };
  return (
    <div className={`tape-player ${playing ? "is-playing" : ""} ${solved ? "is-open" : ""}`}>
      <div className="tape-cassette" aria-hidden="true">
        <span className="tape-label">{m.label} · מזל טוב!</span>
        {m.isPlaceholder && <span className="gm-pending-tag">הקלטת הדמיה · ממתינה להחלפה</span>}
        <span className="tape-reel" /><span className="tape-reel" />
        <span className="tape-window" />
      </div>
      <div className="sound-waves" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <span key={i} style={{ "--i": i }} />)}</div>
      <div className="melody-actions">
        {!playing && <button type="button" className="primary-button" onClick={play}>▶ {solved ? "השמעה חוזרת" : "השמעת ההקלטה"}</button>}
        {playing && <button type="button" className="ghost-button" onClick={() => { stop(); onPlayed?.(); }}>■ עצירה</button>}
      </div>
      {error && <p className="melody-error">קובץ ההקלטה לא נמצא. אפשר להגדיר קישור להקלטה בפאנל מנהל המשחק (Ctrl+Shift+M).</p>}
    </div>
  );
}

// Room 5: the song plays backwards. Once it is guessed, the same part plays forwards.
// The two short clips are made in advance by scripts/make-reversed-songs.py (…-back.mp3 and …-clip.mp3).
function ReverseStage({ m, solved, onPlayed }) {
  const audio = useRef(null);
  const [state, setState] = useState("idle"); // idle | back | forward
  const [error, setError] = useState(false);
  const stop = () => {
    if (audio.current) { audio.current.onended = null; audio.current.pause(); }
    audio.current = null;
    setState("idle");
    sound.duckMusic(false);
  };
  useEffect(() => () => stop(), [m.back]);
  const play = (direction) => {
    stopNarration();
    stop();
    const a = new Audio(direction === "back" ? m.back : m.forward);
    audio.current = a;
    a.onended = () => { if (audio.current !== a) return; stop(); if (direction === "back") onPlayed?.(); };
    a.onerror = () => { if (audio.current !== a) return; setError(true); stop(); onPlayed?.(); };
    sound.duckMusic(true, 0.05);
    a.play().then(() => { setState(direction); setError(false); }).catch(() => { setError(true); stop(); onPlayed?.(); });
  };
  // The moment the song is guessed, it plays the right way round.
  useEffect(() => { if (solved) play("forward"); }, [solved]);
  const playing = state !== "idle";
  return (
    <div className={`reverse-deck ${playing ? "is-playing" : ""} ${state === "back" ? "is-back" : ""} ${solved ? "is-open" : ""}`}>
      <div className="vinyl" aria-hidden="true"><span className="vinyl-label">{solved ? "▶" : "◀"}</span></div>
      <p className="reverse-state" aria-live="polite">
        {state === "back" ? "◀◀ מתנגן מהסוף להתחלה" : state === "forward" ? "▶ מתנגן כרגיל" : solved ? "השיר זוהה!" : "השיר ההפוך"}
      </p>
      <div className="sound-waves" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <span key={i} style={{ "--i": i }} />)}</div>
      <div className="melody-actions">
        {!playing && !solved && <button type="button" className="primary-button" onClick={() => play("back")}>◀ השמעה הפוכה</button>}
        {!playing && solved && <button type="button" className="primary-button" onClick={() => play("forward")}>▶ השמעה רגילה</button>}
        {!playing && solved && <button type="button" className="ghost-button" onClick={() => play("back")}>◀ שוב הפוך</button>}
        {playing && <button type="button" className="ghost-button" onClick={() => { const wasBack = state === "back"; stop(); if (wasBack) onPlayed?.(); }}>■ עצירה</button>}
      </div>
      {error && <p className="melody-error">קובץ השיר לא נמצא בתיקייה public/rooms/sing (הריצו python scripts/make-reversed-songs.py).</p>}
    </div>
  );
}

// Music box: plays a ~10 s clip of the song. Narration stops and the background music fades while it plays.
function MelodyStage({ m, solved, onPlayed }) {
  const audio = useRef(null);
  const timer = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const stop = () => {
    window.clearTimeout(timer.current);
    if (audio.current) audio.current.pause();
    setPlaying(false);
    sound.duckMusic(false);
  };
  useEffect(() => () => stop(), [m.src]);
  const play = () => {
    stopNarration();
    if (!audio.current) audio.current = new Audio(m.src);
    const a = audio.current;
    a.currentTime = m.start || 0;
    a.onerror = () => { setError(true); stop(); onPlayed?.(); };
    sound.duckMusic(true, 0.08);
    a.play().then(() => {
      setPlaying(true);
      setError(false);
      timer.current = window.setTimeout(() => { stop(); onPlayed?.(); }, (m.seconds || 10) * 1000);
    }).catch(() => { setError(true); stop(); onPlayed?.(); });
  };
  return (
    <div className={`music-box ${playing ? "is-playing" : ""} ${solved ? "is-open" : ""}`}>
      <div className="music-box-lid" aria-hidden="true" />
      <div className="music-box-body" aria-hidden="true"><span className="music-box-key" /></div>
      <div className="sound-waves" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <span key={i} style={{ "--i": i }} />)}</div>
      <div className="floating-notes" aria-hidden="true">{["♪", "♫", "♩", "♬", "♪", "♫"].map((n, i) => <span key={i} style={{ "--i": i }}>{n}</span>)}</div>
      <div className="melody-actions">
        {!playing && <button type="button" className="primary-button" onClick={play}>▶ השמעה</button>}
        {playing && <button type="button" className="ghost-button" onClick={() => { stop(); onPlayed?.(); }}>■ עצירה</button>}
      </div>
      {error && <p className="melody-error">קובץ השמע עדיין לא נמצא בתיקייה public/rooms/songs.</p>}
    </div>
  );
}
