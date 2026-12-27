import React, { useEffect, useMemo, useRef, useState } from "react";
import { sound } from "../audio.js";
import { filmClip, filmStill, ROOM_FILMS } from "./Film.jsx";
import { LogInk } from "./LogInk.jsx";
import "./case-record.css";

// After a lock opens, the case is written into the investigation log, as one slow film:
// the old leather log opens on its stand (img/films/log-open), and we look down at its pages on the desk:
// real paper, leather and wood, cut from photographs by scripts/make-log-art.py. The closing report is typed line by line
// on an old typewriter; the evidence photo is taped to the page and its film is seen in it once, the conclusion is written
// by hand, the red stamp "פוענח" is pressed, the investigator signs and seals with wax. Then the case goes to the archive.
const OPEN_AT = 3000;       // the film of the opening log gives way to its pages
const TYPE_AT = 4500;       // the first key of the typewriter
const CHAR_MS = 42;
const LINE_GAP = 320;
const HAND_MS = 2800;       // the handwritten conclusion

function hebrewDate(now) {
  try {
    return new Intl.DateTimeFormat("he-u-ca-hebrew", { day: "numeric", month: "long", year: "numeric" }).format(now);
  } catch {
    return now.toLocaleDateString("he-IL");
  }
}

export function CaseRecord({ lock, locks, completed, team, heroine, conclusion, photo, nextLock, onMap, onNext, onFinal, onShown }) {
  const rootRef = useRef(null);
  const startRef = useRef(0);
  const [ms, setMs] = useState(0);
  const still = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const num = String(lock.id).padStart(2, "0");
  const solved = locks.filter((l) => completed[l.id]).length;
  const allOpen = solved === locks.length;

  const [now] = useState(() => new Date());
  const lines = useMemo(() => [
    { k: "title", label: "", text: `דו״ח סיום חקירה · תיק ${num}` },
    { k: "date", label: "תאריך", text: hebrewDate(now) },
    { k: "time", label: "שעה", text: now.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" }) },
    { k: "team", label: "צוות חוקר", text: team || "צוות החקירה" },
    { k: "case", label: "החקירה", text: lock.title },
    { k: "find", label: "ממצא", text: lock.virtue },
    { k: "proof", label: "ראיה", text: `מפתח מס׳ ${num} · האות ${lock.letter}` },
  ], [lock.id, team]);

  // when each line starts and ends, then the hand, the stamp, the signature and the archive
  const plan = useMemo(() => {
    let t = TYPE_AT;
    const spans = lines.map((line) => {
      const full = (line.label ? `${line.label}: ` : "") + line.text;
      const span = { start: t, end: t + full.length * CHAR_MS, full };
      t = span.end + LINE_GAP;
      return span;
    });
    const photoAt = spans[3].start;
    const handAt = t + 300;
    const stampAt = handAt + HAND_MS + 500;
    const signAt = stampAt + 1300;
    const sealAt = signAt + 1500;
    const archiveAt = sealAt + 1300;
    return { spans, photoAt, handAt, stampAt, signAt, sealAt, archiveAt, end: archiveAt + 900 };
  }, [lines]);

  useEffect(() => {
    onShown?.(lock.id);
    document.body.classList.add("is-case-record");
    return () => document.body.classList.remove("is-case-record");
  }, []);

  useEffect(() => {
    let frame = 0;
    let typed = -1;
    const fired = new Set();
    startRef.current = performance.now() - (still ? plan.end : 0);
    const cues = [
      [1300, () => sound.play("page")],
      [OPEN_AT, () => sound.play("parchment")],
      [plan.photoAt, () => sound.play("parchment")],
      [plan.handAt, () => sound.play("write")],
      [plan.handAt + 1300, () => sound.play("write")],
      [plan.stampAt, () => sound.play("stamp")],
      [plan.signAt, () => sound.play("write")],
      [plan.sealAt, () => sound.play("stamp")],
      [plan.archiveAt, () => sound.play("lockChord")],
    ];
    const tick = (time) => {
      const t = time - startRef.current;
      setMs(t);
      // the typewriter: a soft key every other letter, a small bell at the end of each line
      if (t < plan.handAt) {
        const chars = plan.spans.reduce((n, s) => n + Math.max(0, Math.min(s.full.length, Math.floor((t - s.start) / CHAR_MS))), 0);
        if (chars !== typed) {
          if (typed >= 0 && chars > typed && chars % 2 === 0) sound.play("typeKey");
          typed = chars;
        }
        plan.spans.forEach((s, i) => { if (t >= s.end && !fired.has(`l${i}`)) { fired.add(`l${i}`); if (t - s.end < 400) sound.play("typeBell"); } });
      }
      cues.forEach(([at, fn], i) => { if (t >= at && !fired.has(i)) { fired.add(i); if (t - at < 600) fn(); } });
      if (rootRef.current) rootRef.current.style.setProperty("--cr-t", (Math.min(t, plan.end) / 1000).toFixed(3));
      if (t < plan.end + 200) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [plan]);

  const skip = () => { startRef.current = performance.now() - plan.end; requestAnimationFrame((time) => setMs(time - startRef.current)); };
  const at = (moment) => ms >= moment;
  const done = at(plan.archiveAt);
  const archiveRef = useRef(null);
  // the evidence photo: once it lies on the page, what was filmed in the room passes in it once and rests on its last frame
  const clipRef = useRef(null);
  const clip = ROOM_FILMS[lock.id]?.film;
  const pinned = at(plan.photoAt);
  useEffect(() => {
    if (!pinned || still) return undefined;
    const timer = window.setTimeout(() => clipRef.current?.play().catch(() => {}), 1500);
    return () => window.clearTimeout(timer);
  }, [pinned]);
  // on a small screen the buttons are below the book: bring them into view once the case is closed
  useEffect(() => {
    if (done) archiveRef.current?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "nearest" });
  }, [done]);

  return (
    <main ref={rootRef} className={`cr-stage ${at(OPEN_AT) ? "is-open" : ""} ${done ? "is-done" : ""}`} dir="rtl" id="main-content" tabIndex="-1" aria-label={`יומן החקירות · תיק ${num}`}>
      <LogInk />
      <div className="cr-desk" aria-hidden="true" />
      <div className="cr-lamp" aria-hidden="true" />
      <div className="cr-dust" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ "--i": i }} />)}</div>
      {!still && !done && (
        <div className="cr-opening" aria-hidden="true">
          <video src={filmClip("log-open")} poster={filmStill("log-open")} autoPlay muted playsInline preload="auto" disablePictureInPicture tabIndex={-1} />
        </div>
      )}
      <div className="cr-bar cr-bar-top" aria-hidden="true"><span>יומן החקירות · מדבר יהודה</span></div>
      <div className="cr-bar cr-bar-bottom" aria-hidden="true"><span>תיק {num} מתוך 12</span></div>

      <div className="cr-camera">
        <div className="cr-book">
          <div className="cr-page cr-page-right">
            <div className="cr-classified">סודי ביותר</div>
            <div className="cr-typed" aria-live="polite">
              {lines.map((line, i) => {
                const s = plan.spans[i];
                if (!at(s.start)) return <p key={line.k} className={`cr-line cr-${line.k} is-waiting`}>&nbsp;</p>;
                const n = Math.min(s.full.length, Math.floor((ms - s.start) / CHAR_MS));
                const shown = s.full.slice(0, n);
                const label = line.label ? `${line.label}: ` : "";
                const typing = n < s.full.length;
                return (
                  <p key={line.k} className={`cr-line cr-${line.k}`}>
                    {label && <b>{shown.slice(0, label.length)}</b>}
                    <span>{shown.slice(label.length)}</span>
                    {typing && <i className="cr-caret" aria-hidden="true" />}
                  </p>
                );
              })}
            </div>
            <div className={`cr-hand ${at(plan.handAt) ? "is-writing" : ""}`} style={{ "--hand-ms": `${HAND_MS}ms` }}>
              <small>מסקנת החוקרת:</small>
              <p>{conclusion}</p>
            </div>
          </div>
          <div className="cr-gutter" aria-hidden="true" />
          <div className="cr-page cr-page-left">
            <figure className={`cr-photo ${at(plan.photoAt) ? "is-pinned" : ""}`}>
              <span className="cr-tape" aria-hidden="true" />
              {clip && !still
                ? <video ref={clipRef} src={filmClip(clip)} poster={filmStill(clip)} muted playsInline preload="auto" disablePictureInPicture tabIndex={-1} aria-hidden="true" />
                : photo ? <img src={photo} alt="" /> : <span className="cr-photo-empty" />}
              <figcaption>ראיה {num} · {lock.title}</figcaption>
            </figure>
            <div className={`cr-letter ${at(plan.spans[6].end) ? "is-shown" : ""}`} aria-hidden="true"><b>{lock.letter}</b><small>מפתח {num}</small></div>
            <div className={`cr-stamp ${at(plan.stampAt) ? "is-pressed" : ""}`} aria-hidden={!at(plan.stampAt)}>
              <em>פוענח</em><small>תיק {num}</small>
            </div>
            <div className={`cr-sign ${at(plan.signAt) ? "is-writing" : ""}`}>
              <small>חתימת החוקרת</small>
              <p>{heroine}</p>
            </div>
            <span className={`cr-seal ${at(plan.sealAt) ? "is-pressed" : ""}`} aria-hidden="true" />
          </div>
        </div>
        <section ref={archiveRef} className={`cr-archive ${done ? "is-shown" : ""}`} aria-hidden={!done}>
          <p className="cr-archive-title">התיק נסגר · הועבר לארכיון</p>
          <ol className="cr-files" aria-label={`פוענחו ${solved} תיקים מתוך 12`}>
            {locks.map((l) => <li key={l.id} className={`${completed[l.id] ? "is-done" : ""} ${l.id === lock.id ? "is-now" : ""}`}><span>{completed[l.id] || ""}</span></li>)}
          </ol>
          <div className="cr-actions">
            {nextLock
              ? <button type="button" className="primary-button" onClick={() => onNext(nextLock.id)} tabIndex={done ? 0 : -1}>לחקירה הבאה: {nextLock.title} <span aria-hidden="true">←</span></button>
              : allOpen && onFinal && <button type="button" className="primary-button" onClick={onFinal} tabIndex={done ? 0 : -1}>אל המילה האחרונה <span aria-hidden="true">←</span></button>}
            <button type="button" className="ghost-button" onClick={onMap} tabIndex={done ? 0 : -1}>אל התיבה ויומן החקירות</button>
          </div>
        </section>
      </div>


      {!done && <button type="button" className="cr-skip kr-quiet" onClick={skip}>דלג <span aria-hidden="true">←</span></button>}
    </main>
  );
}
