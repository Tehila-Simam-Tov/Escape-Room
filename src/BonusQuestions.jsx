import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { sound } from "./audio.js";
import { bonusPool, bonusRoom } from "./bonusQuestions.js";
import "./bonus.css";

// Bonus questions: an addition beside each room, apart from its activity.
// The brass button shows how many of the room's questions are left (+5, +4 ...). Each press takes the next
// question of that room's pool (src/bonusQuestions.js) and opens it on a parchment sheet. A question counts as
// used the moment it is opened, so closing it never brings it back; `used` is kept per room in the saved game.
export function BonusButton({ lockId, used = 0, onUse }) {
  const pool = bonusPool(lockId);
  const room = bonusRoom(lockId);
  const left = Math.max(0, pool.length - used);
  const [open, setOpen] = useState(null);
  const [note, setNote] = useState(false);
  const [pressed, setPressed] = useState(0);

  useEffect(() => {
    if (!note) return undefined;
    const timer = window.setTimeout(() => setNote(false), 3200);
    return () => window.clearTimeout(timer);
  }, [note]);

  if (!pool.length) return null;

  const press = () => {
    if (left <= 0) { setNote(true); return; }
    const index = Math.min(used, pool.length - 1);
    sound.play("parchment");
    setPressed((n) => n + 1);
    onUse(lockId, index + 1);
    setOpen({ index, question: pool[index] });
  };

  return (
    <>
      <div className="bonus-dock" dir="rtl">
        <button
          type="button"
          className={`bonus-button${left <= 0 ? " is-spent" : ""}`}
          onClick={press}
          aria-disabled={left <= 0}
          aria-label={left > 0 ? `שאלת בונוס. נותרו ${left} שאלות בחדר` : "כל שאלות הבונוס בחדר הושלמו"}
          title={left > 0 ? "שאלת בונוס" : "כל שאלות הבונוס בחדר הושלמו"}
        >
          <span className="bonus-coin" aria-hidden="true">
            {left > 0 ? <PlusMark /> : <CheckMark />}
          </span>
          <span className="bonus-count" key={`${left}-${pressed}`} aria-hidden="true">+{left}</span>
          <span className="bonus-word" aria-hidden="true">בונוס</span>
        </button>
        {note && <p className="bonus-note" role="status">כל שאלות הבונוס בחדר הושלמו!</p>}
      </div>
      {open && createPortal(
        <BonusDialog
          key={open.index}
          room={room}
          index={open.index}
          total={pool.length}
          question={open.question}
          onClose={() => setOpen(null)}
        />,
        document.body,
      )}
    </>
  );
}

function PlusMark() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22">
      <path d="M12 4.5v15M4.5 12h15" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
function CheckMark() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BonusDialog({ room, index, total, question, onClose }) {
  const [closing, setClosing] = useState(false);
  const [picked, setPicked] = useState([]);
  const [solved, setSolved] = useState(false);
  const [shown, setShown] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const panelRef = useRef(null);
  const lastFocus = useRef(null);
  const options = Array.isArray(question.options) ? question.options : [];
  const isChoice = options.length > 0;

  const close = () => {
    if (closing) return;
    sound.play("click");
    setClosing(true);
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(onClose, reduce ? 0 : 320);
  };

  useEffect(() => {
    lastFocus.current = document.activeElement;
    panelRef.current?.focus();
    return () => { lastFocus.current?.focus?.(); };
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") { event.stopPropagation(); close(); return; }
      if (event.key !== "Tab" || !panelRef.current) return;
      // Keep the keyboard inside the sheet while it is open.
      const items = [...panelRef.current.querySelectorAll("button:not([disabled])")];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  });

  const choose = (option) => {
    if (solved || picked.includes(option)) return;
    if (option === question.correct) { setSolved(true); sound.play("correct"); }
    else sound.play("wrong");
    setPicked((list) => [...list, option]);
  };

  return (
    <div className={`bonus-layer${closing ? " is-closing" : ""}`} dir="rtl" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <section ref={panelRef} className="bonus-sheet" role="dialog" aria-modal="true" aria-labelledby="bonus-title" aria-describedby="bonus-question" tabIndex="-1">
        <button type="button" className="bonus-close" onClick={close} aria-label="סגירת שאלת הבונוס">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>
        </button>
        <header className="bonus-head">
          <span className="bonus-seal" aria-hidden="true"><PlusMark /></span>
          <h2 id="bonus-title">שאלת בונוס</h2>
          {room && <p className="bonus-room">חדר {String(room.roomId).padStart(2, "0")} · {room.roomName}{room.virtue ? <> · <em>{room.virtue}</em></> : null}</p>}
          <p className="bonus-index">שאלה {index + 1} מתוך {total}</p>
        </header>
        <div className="bonus-rule" aria-hidden="true"><i /></div>
        <p id="bonus-question" className="bonus-question">{question.question}</p>

        {isChoice && (
          <div className="bonus-options">
            {options.map((option, i) => {
              const state = picked.includes(option) ? (option === question.correct ? "is-right" : "is-wrong") : solved && option !== question.correct ? "is-faded" : "";
              return (
                <button type="button" key={option} className={`bonus-option ${state}`} onClick={() => choose(option)} disabled={solved && option !== question.correct} aria-pressed={picked.includes(option)}>
                  <span className="bonus-letter" aria-hidden="true">{"אבגדהו"[i] || i + 1}</span>
                  <span>{option}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="bonus-feedback" role="status" aria-live="polite">
          {isChoice && solved && <p className="is-right"><strong>{revealed ? "התשובה הנכונה מסומנת." : "נכון!"}</strong>{question.explain ? ` ${question.explain}` : ""}</p>}
          {isChoice && !solved && picked.length > 0 && <p className="is-retry">לא בדיוק. חשבו שוב ונסו אפשרות אחרת.</p>}
          {!isChoice && shown && question.answer && <p className="is-open"><strong>תשובה אפשרית:</strong> {question.answer}</p>}
          {!isChoice && !question.answer && <p className="is-open">שאלה לשיחה: אין כאן תשובה אחת נכונה. שתפו זו את זו.</p>}
        </div>

        <footer className="bonus-actions">
          {isChoice && !solved && picked.length > 0 && question.correct && (
            <button type="button" className="bonus-ghost" onClick={() => { setRevealed(true); setSolved(true); setPicked((list) => [...list, question.correct]); sound.play("page"); }}>הצגת התשובה</button>
          )}
          {!isChoice && question.answer && !shown && (
            <button type="button" className="bonus-ghost" onClick={() => { setShown(true); sound.play("page"); }}>הצגת תשובה אפשרית</button>
          )}
          <button type="button" className="bonus-back" onClick={close}>חזרה למשחק <span aria-hidden="true">←</span></button>
        </footer>
      </section>
    </div>
  );
}
