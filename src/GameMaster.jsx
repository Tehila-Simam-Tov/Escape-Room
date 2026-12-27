import React, { useEffect, useRef, useState } from "react";
import { sound, stopNarration, subscribeCaption } from "./audio.js";
import { loadOverrides, saveOverrides, OVERRIDES_KEY, cleanLink } from "./overrides.js";
import { DEFAULTS, VOICE_PEOPLE, recordings, triplets } from "./media-manifest.js";

// ---------------------------------------------------------------- display preferences
// projector: bigger type, no side menus; captions: on/off and size.
const DISPLAY_KEY = "secret-box-display-v1";
const displayListeners = new Set();
let display = { projector: false, captions: true, captionSize: 1 };
try {
  const saved = JSON.parse(window.localStorage.getItem(DISPLAY_KEY) || "null");
  if (saved && typeof saved === "object") display = { ...display, ...saved };
} catch { /* ignore */ }

function applyDisplay() {
  const root = document.documentElement;
  root.classList.toggle("is-projector", Boolean(display.projector));
  root.style.setProperty("--caption-scale", String(display.captionSize || 1));
}
applyDisplay();

export function setDisplay(patch) {
  display = { ...display, ...patch };
  try { window.localStorage.setItem(DISPLAY_KEY, JSON.stringify(display)); } catch { /* ignore */ }
  applyDisplay();
  displayListeners.forEach((fn) => fn(display));
}
export function useDisplay() {
  const [value, setValue] = useState(display);
  useEffect(() => { displayListeners.add(setValue); return () => displayListeners.delete(setValue); }, []);
  return value;
}

// Asks the screen on view to stop its narration and open its next step at once (the briefing, the prologue, the gate).
export const SKIP_EVENT = "secret-box:skip-narration";
export function useSkipNarration(handler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const fn = () => ref.current?.();
    window.addEventListener(SKIP_EVENT, fn);
    return () => window.removeEventListener(SKIP_EVENT, fn);
  }, []);
}

// ---------------------------------------------------------------- captions
// The narrator's words are written on a strip of old paper, one sentence at a time.
function useCaptionLine() {
  const [caption, setCaption] = useState(null);
  const [shown, setShown] = useState(null); // the last line stays on the paper while it fades away
  const { captions } = useDisplay();
  useEffect(() => subscribeCaption(setCaption), []);
  const live = Boolean(captions && caption && caption.parts.length);
  useEffect(() => {
    if (live) { setShown(caption); return undefined; }
    const timer = window.setTimeout(() => setShown(null), 900);
    return () => window.clearTimeout(timer);
  }, [live, caption]);
  return { live, line: live ? caption : shown };
}
function CaptionStrip({ line }) {
  return (
    <div className="caption-strip" dir="rtl">
      <div className="caption-paper" aria-hidden="true" />
      <p key={line.index}>
        {line.parts[line.index].split(" ").map((word, i) => <span key={i} style={{ "--i": i }}>{word} </span>)}
      </p>
    </div>
  );
}

// Above any screen that has no place of its own for the words.
export function Captions() {
  const { live, line } = useCaptionLine();
  if (!line) return null;
  return <div className={`captions ${live ? "is-speaking" : ""}`} role="status" aria-live="off"><CaptionStrip line={line} /></div>;
}

// A place for the words inside the screen (under the chest, over the code): the strip takes the place of its children while she speaks.
export function DeskCaption({ children }) {
  const { live, line } = useCaptionLine();
  return (
    <div className={`desk-caption ${live ? "is-speaking" : ""}`}>
      <div className="desk-caption-rest">{children}</div>
      {line && <CaptionStrip line={line} />}
    </div>
  );
}

// The same captions, inside a text that is already on screen (a briefing, the prologue):
// the text is split into sentences, and the sentence being narrated is lit in soft gold.
const letters = (s) => s.replace(/[^\u05D0-\u05EAa-z0-9]/gi, "");
const sameSentence = (a, b) => {
  const x = letters(a); const y = letters(b);
  if (!x || !y) return false;
  const head = Math.min(14, x.length, y.length);
  return x.includes(y.slice(0, head)) || y.includes(x.slice(0, head));
};
export function CaptionedText({ text, className = "" }) {
  const [caption, setCaption] = useState(null);
  const { captions } = useDisplay();
  useEffect(() => subscribeCaption(setCaption), []);
  const parts = String(text || "").split(/(?<=[.!?…:])\s+/).filter(Boolean);
  const before = parts.map((_, i) => parts.slice(0, i).join(" ").split(" ").filter(Boolean).length); // words before each sentence
  const now = captions && caption ? caption.parts[caption.index] : null;
  return (
    <p className={className}>
      {parts.map((part, i) => (
        <span key={i} className={now && sameSentence(part, now) ? "cc-now" : ""}>
          {part.split(" ").map((word, w) => <React.Fragment key={w}><span className="cw" style={{ "--w": w, "--n": before[i] + w }}><b>{word}</b></span>{" "}</React.Fragment>)}
        </span>
      ))}
    </p>
  );
}

// ---------------------------------------------------------------- the game master drawer
const pad = (n) => String(n).padStart(2, "0");

export function GameMasterDrawer({ state, locks, openings, actions }) {
  const [open, setOpen] = useState(false);
  const [overrides, setOverrides] = useState(loadOverrides);
  const [dirty, setDirty] = useState(false);
  const [note, setNote] = useState("");
  const prefs = useDisplay();
  const [audioPrefs, setAudioPrefs] = useState(sound.prefs);
  const fileRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => sound.subscribe(setAudioPrefs), []);
  useEffect(() => {
    const onKey = (event) => {
      if (event.ctrlKey && event.shiftKey && (event.key === "M" || event.key === "m" || event.code === "KeyM")) {
        event.preventDefault();
        setOpen((v) => !v);
      } else if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("gm-open", open);
    if (open) panelRef.current?.focus();
  }, [open]);

  const flash = (text) => { setNote(text); window.setTimeout(() => setNote(""), 3200); };
  const edit = (fn) => { setOverrides((current) => { const next = structuredClone(current); fn(next); return next; }); setDirty(true); };

  const saveAndReload = () => {
    if (saveOverrides(overrides)) { setDirty(false); window.location.reload(); }
    else flash("השמירה נכשלה: האחסון במכשיר אינו זמין.");
  };
  const exportJson = () => {
    const data = { app: "secret-box", version: 1, exportedAt: new Date().toISOString(), teamNames: state.teamNames || {}, overrides, display: prefs };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "secret-box-settings.json";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    flash("קובץ ההגדרות יוצא.");
  };
  const importJson = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || data.app !== "secret-box") throw new Error("not a secret-box file");
      if (data.teamNames && typeof data.teamNames === "object") {
        locks.forEach((lock) => { if (typeof data.teamNames[lock.id] === "string") actions.setTeamName(lock.id, data.teamNames[lock.id].slice(0, 28)); });
      }
      if (data.display && typeof data.display === "object") setDisplay({ projector: Boolean(data.display.projector), captions: data.display.captions !== false, captionSize: Number(data.display.captionSize) || 1 });
      if (data.overrides && typeof data.overrides === "object") {
        window.localStorage.setItem(OVERRIDES_KEY, JSON.stringify(data.overrides));
        flash("ההגדרות יובאו. הדף נטען מחדש…");
        window.setTimeout(() => window.location.reload(), 900);
      } else flash("שמות הצוותים יובאו.");
    } catch (error) {
      console.error("Could not import the settings file.", error);
      flash("הקובץ אינו קובץ הגדרות תקין של התיבה הסודית.");
    }
  };

  // What is still waiting to be replaced (simulated recordings, temporary trio photos or names).
  const pendingRecordings = recordings.filter((r) => r.isPlaceholder).length;
  const pendingTrioSlots = triplets.reduce((n, t) => n + t.pending.filter(Boolean).length, 0);
  const skip = () => { stopNarration(); window.dispatchEvent(new Event(SKIP_EVENT)); flash("הקריינות דולגה, וההמשך נפתח."); };
  const completedCount = Object.keys(state.completed || {}).length;

  return (
    <>
      <button type="button" className="gm-hotspot" onDoubleClick={() => setOpen(true)} aria-label="פתיחת פאנל מנהל המשחק (לחיצה כפולה, או Ctrl+Shift+M)" title="מנהל משחק · לחיצה כפולה" />
      {open && <div className="gm-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <aside ref={panelRef} tabIndex="-1" className={`gm-drawer ${open ? "is-open" : ""}`} dir="rtl" aria-hidden={!open} aria-label="פאנל מנהל המשחק" inert={!open}>
        <header className="gm-head">
          <div><small>Ctrl+Shift+M</small><h2>מנהל המשחק</h2></div>
          <button type="button" className="gm-close" onClick={() => setOpen(false)} aria-label="סגירה">✕</button>
        </header>
        {note && <p className="gm-note" role="status">{note}</p>}

        <section className={`gm-section gm-status ${pendingRecordings || pendingTrioSlots ? "has-pending" : "is-ready"}`} aria-label="פריטים להחלפה">
          <h3>מוכנות המדיה</h3>
          <ul>
            <li className={pendingRecordings ? "is-pending" : "is-ok"}>חדר 5: {pendingRecordings ? `${pendingRecordings} מתוך 10 הקלטות עדיין הדמיה` : "כל 10 ההקלטות אמיתיות ✓"}</li>
            <li className={pendingTrioSlots ? "is-pending" : "is-ok"}>חדר 10: {pendingTrioSlots ? `${pendingTrioSlots} מתוך 30 תמונות/שמות עדיין זמניים` : "כל השלישיות הוחלפו ✓"}</li>
          </ul>
          <p className="gm-help">פריט שהוחלף בקובץ עצמו (באותו שם) נספר כאן כזמני עד שמגדירים לו קישור או שם.</p>
        </section>

        <section className="gm-section">
          <h3>קריינות ושליטה</h3>
          <div className="gm-row">
            <button type="button" className="gm-btn is-primary" onClick={skip}>⏭ דילוג על הקריינות ופתיחת ההמשך</button>
            <button type="button" className="gm-btn" onClick={() => { sound.init(); const all = audioPrefs.music || audioPrefs.sfx || audioPrefs.voice; if (all) stopNarration(); ["music", "sfx", "voice"].forEach((k) => sound.setPref(k, !all)); }}>
              {audioPrefs.music || audioPrefs.sfx || audioPrefs.voice ? "🔇 השתקת הכול" : "🔊 החזרת הקול"}
            </button>
          </div>
        </section>

        <section className="gm-section">
          <h3>תצוגה</h3>
          <label className="gm-switch"><input type="checkbox" checked={prefs.projector} onChange={(e) => setDisplay({ projector: e.target.checked })} /><span>מצב מקרן: טקסט גדול ב־15%, בלי תפריטים צדדיים</span></label>
          <label className="gm-switch"><input type="checkbox" checked={prefs.captions} onChange={(e) => setDisplay({ captions: e.target.checked })} /><span>כתוביות לקריינות</span></label>
          <label className="gm-range"><span>גודל הכתוביות</span><input type="range" min="0.8" max="1.6" step="0.1" value={prefs.captionSize} onChange={(e) => setDisplay({ captionSize: Number(e.target.value) })} /></label>
        </section>

        <section className="gm-section">
          <h3>קפיצה לחדר · {completedCount} מתוך 12 נפתחו</h3>
          <div className="gm-grid">
            {locks.map((lock) => (
              <div key={lock.id} className={`gm-room ${state.completed?.[lock.id] ? "is-done" : ""} ${state.screen === "room" && state.activeLockId === lock.id ? "is-here" : ""}`}>
                <button type="button" className="gm-room-go" onClick={() => { actions.jumpTo(lock.id); setOpen(false); }} title={lock.title}>
                  <b>{pad(lock.id)}</b><small>{lock.virtue}</small>
                </button>
                <button type="button" className="gm-room-lock" onClick={() => actions.toggleOpen(lock.id)} aria-label={state.completed?.[lock.id] ? `סגירה מחדש של מנעול ${lock.id}` : `סימון מנעול ${lock.id} כפתוח`} title={state.completed?.[lock.id] ? "סגירת המנעול מחדש" : "סימון כפתוח"}>
                  {state.completed?.[lock.id] ? lock.letter : "🔒"}
                </button>
              </div>
            ))}
          </div>
          <div className="gm-row">
            <button type="button" className="gm-btn" onClick={() => { actions.goScreen("intro"); setOpen(false); }}>שער הפתיחה</button>
            <button type="button" className="gm-btn" onClick={() => { actions.goScreen("map"); setOpen(false); }}>המפה</button>
            <button type="button" className="gm-btn" onClick={() => { actions.goScreen("password"); setOpen(false); }} disabled={completedCount < 12}>מסך הסיסמה</button>
            <button type="button" className="gm-btn" onClick={() => { actions.goScreen("treasure"); setOpen(false); }} disabled={completedCount < 12}>פתיחת התיבה</button>
          </div>
        </section>

        <section className="gm-section">
          <h3>שמות הצוותים</h3>
          <div className="gm-teams">
            {locks.map((lock) => (
              <label key={lock.id}><span>{pad(lock.id)}</span>
                <input value={state.teamNames?.[lock.id] || ""} maxLength={28} onChange={(e) => actions.setTeamName(lock.id, e.target.value.slice(0, 28))} placeholder={lock.virtue} />
              </label>
            ))}
          </div>
        </section>

        <details className="gm-section gm-fold">
          <summary>חדר 5 · הקלטות הברכות האמיתיות</summary>
          <p className="gm-help">קישור לקובץ שמע (למשל <code>/rooms/voices/abba-1.mp3</code> או כתובת מלאה), ומי מדבר בו. שדה ריק = ההקלטה המדומה.</p>
          {DEFAULTS.recordings.map((rec, i) => (
            <div className="gm-media-row" key={rec.file}>
              <span>{pad(i + 1)}</span>
              <input dir="ltr" placeholder={rec.file} value={overrides.recordings[i]?.src || ""} onChange={(e) => edit((o) => { o.recordings[i] = { ...(o.recordings[i] || {}), src: e.target.value }; })} aria-label={`קישור להקלטה ${i + 1}`} />
              <select value={overrides.recordings[i]?.who || rec.who} onChange={(e) => edit((o) => { o.recordings[i] = { ...(o.recordings[i] || {}), who: e.target.value }; })} aria-label={`מי מדבר בהקלטה ${i + 1}`}>
                {VOICE_PEOPLE.map((p) => <option key={p}>{p}</option>)}
              </select>
              {overrides.recordings[i]?.src && !cleanLink(overrides.recordings[i].src) && <em className="gm-bad">קישור לא תקין</em>}
            </div>
          ))}
        </details>

        <details className="gm-section gm-fold">
          <summary>חדר 10 · השלישיות: שמות ותמונות</summary>
          <p className="gm-help">לכל שלישייה: שלושה שמות אמיתיים, ושלושה קישורים לתמונות (למשל <code>/rooms/trios/noa.jpg</code>).</p>
          {DEFAULTS.triplets.map((trio, i) => (
            <fieldset className="gm-trio" key={i}>
              <legend>שלישייה {i + 1}</legend>
              {[0, 1, 2].map((k) => (
                <div className="gm-trio-slot" key={k}>
                  <input placeholder={trio.realName[k]} value={overrides.triplets[i]?.realName?.[k] || ""} onChange={(e) => edit((o) => { const t = o.triplets[i] || { realName: [], photoSlots: [] }; t.realName = [...(t.realName || [])]; t.realName[k] = e.target.value; o.triplets[i] = t; })} aria-label={`שלישייה ${i + 1}, שם ${k + 1}`} />
                  <input dir="ltr" placeholder="קישור לתמונה" value={overrides.triplets[i]?.photoSlots?.[k] || ""} onChange={(e) => edit((o) => { const t = o.triplets[i] || { realName: [], photoSlots: [] }; t.photoSlots = [...(t.photoSlots || [])]; t.photoSlots[k] = e.target.value; o.triplets[i] = t; })} aria-label={`שלישייה ${i + 1}, תמונה ${k + 1}`} />
                </div>
              ))}
            </fieldset>
          ))}
        </details>

        <details className="gm-section gm-fold">
          <summary>טקסט הקריינות בכניסה לכל חדר</summary>
          <p className="gm-help">שדה ריק = הטקסט המקורי. טקסט שהשתנה יוקרא בקול הדפדפן, כי אין לו הקלטה מוכנה.</p>
          {locks.map((lock) => (
            <label className="gm-narration" key={lock.id}>
              <span>{pad(lock.id)} · {lock.title}</span>
              <textarea rows="3" placeholder={openings[lock.id]} value={overrides.narration[lock.id] || ""} onChange={(e) => edit((o) => { o.narration[lock.id] = e.target.value; })} />
            </label>
          ))}
        </details>

        <section className="gm-section">
          <h3>שמירה, ייצוא ואיפוס</h3>
          <div className="gm-row">
            <button type="button" className="gm-btn is-primary" onClick={saveAndReload} disabled={!dirty}>שמירת המדיה והטקסטים (טעינה מחדש)</button>
            <button type="button" className="gm-btn" onClick={exportJson}>⇩ ייצוא JSON</button>
            <button type="button" className="gm-btn" onClick={() => fileRef.current?.click()}>⇧ ייבוא JSON</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importJson} />
          </div>
          <div className="gm-row">
            <button type="button" className="gm-btn is-danger" onClick={() => { actions.reset(); setOpen(false); }}>איפוס מלא של המשחק</button>
          </div>
        </section>
      </aside>
    </>
  );
}
