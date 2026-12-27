import React, { useEffect, useRef, useState } from "react";
import { sound } from "../audio.js";
import { filmClip, filmStill } from "./Film.jsx";
import { RoomLetters } from "./RoomLetters.jsx";
import { createBursts } from "./bursts.js";
import plate from "../../img/roster/plate.webp";
import "./team-roster.css";

// The roster of the teams, at the mouth of the canyon: twelve brass plates come down on their chains, one for each room, and
// the name of the team is engraved in its plate. When the roster is signed the plates light up one after another, rise out
// of the way, and the camera sets out along the path into the desert. (The films and the plate: scripts/make-roster-art.py.)
const LEAVE_MS = 3300;
const MAX = 28;
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function TeamRoster({ locks, teams, setTeams, onBack, onSubmit }) {
  const canvas = useRef(null);
  const gold = useRef(null);
  const away = useRef(null);
  const plates = useRef({});
  const timers = useRef([]);
  const [leaving, setLeaving] = useState(false);
  const has = (id) => Boolean((teams[id] || "").trim());
  const filled = locks.filter((lock) => has(lock.id)).length;

  useEffect(() => {
    gold.current = createBursts(canvas.current);
    sound.play("gust");
    if (!reduced()) locks.forEach((_, i) => { if (i % 4 === 0) timers.current.push(window.setTimeout(() => sound.play("coin"), 900 + i * 90)); });
    return () => { gold.current.stop(); timers.current.forEach(window.clearTimeout); };
  }, []);

  const write = (id, value) => {
    const before = teams[id] || "";
    setTeams((current) => ({ ...current, [id]: value.slice(0, MAX) }));
    if (value.length <= before.length) return;
    sound.play("typeKey");
    gold.current?.burstOn(plates.current[id]?.querySelector("input"), { count: 10, force: 150, ring: before.trim() ? 0 : 110 });
  };
  const copyDown = () => {
    let last = "";
    const next = Object.fromEntries(locks.map((lock) => {
      const name = (teams[lock.id] || "").trim();
      if (name) last = name;
      return [lock.id, name || last];
    }));
    locks.filter((lock) => next[lock.id] && !has(lock.id)).forEach((lock, i) => timers.current.push(window.setTimeout(() => gold.current?.burstOn(plates.current[lock.id], { count: 18, force: 200, ring: 90 }), i * 70)));
    setTeams((current) => ({ ...current, ...next }));
    sound.play("write");
  };
  const leave = (event) => {
    event.preventDefault();
    if (leaving) return;
    if (reduced()) { onSubmit(); return; }
    document.activeElement?.blur?.();
    setLeaving(true);
    sound.play("mechanism");
    locks.forEach((lock, i) => timers.current.push(window.setTimeout(() => {
      sound.bell(i);
      gold.current?.burstOn(plates.current[lock.id], { count: 34, force: 380, ring: 170 });
    }, 80 + i * 75)));
    timers.current.push(
      window.setTimeout(() => { away.current?.play().catch(() => {}); sound.play("gust"); sound.play("swell"); }, 750),
      window.setTimeout(() => sound.play("whoosh"), 1900),
      window.setTimeout(onSubmit, LEAVE_MS),
    );
  };

  const quiet = { muted: true, playsInline: true, preload: "auto", disablePictureInPicture: true, tabIndex: -1 };
  return (
    <main className={`screen screen-roster ${leaving ? "is-leaving" : ""}`} dir="rtl" tabIndex="-1">
      <div className="tr-world" aria-hidden="true">
        <video className="tr-film" src={filmClip("roster")} poster={filmStill("roster")} autoPlay={!reduced()} loop {...quiet} />
        <video className="tr-film tr-away" ref={away} src={filmClip("roster-go")} {...quiet} />
        <span className="film-sand"><i /><i /><i /></span>
        <span className="tr-rays" />
        <span className="tr-shade" />
      </div>
      <form className="tr-form" onSubmit={leave}>
        <header className="tr-head">
          <p className="tr-kicker">יומן המשלחת · מדבר יהודה</p>
          <RoomLetters room={3} text="מגילת הצוותות" className="tr-title" dust />
          <p className="tr-lead">שנים עשר חדרים, שנים עשר מנעולים. חרטו מי תחקור כל חדר — והשם יחכה לצוות על דלת החדר.</p>
        </header>
        <ol className="tr-plates">
          {locks.map((lock, i) => (
            <li key={lock.id} ref={(node) => { plates.current[lock.id] = node; }} className={`tr-hang ${has(lock.id) ? "is-signed" : ""}`} style={{ "--i": i, "--col": i % 4 }}>
              <label className="tr-plate" style={{ backgroundImage: `url("${plate}")` }}>
                <span className="tr-num" aria-hidden="true">{String(lock.id).padStart(2, "0")}</span>
                <span className="tr-room"><b>{lock.virtue}</b><small>{lock.title}</small></span>
                <input
                  value={teams[lock.id] || ""}
                  onChange={(event) => write(lock.id, event.target.value)}
                  maxLength={MAX}
                  autoComplete="off"
                  data-enter="next"
                  placeholder="שם הצוות"
                  aria-label={`שם הצוות שתחקור את חדר ${lock.id}: ${lock.virtue}`}
                />
                <i className="tr-shine" aria-hidden="true" />
              </label>
            </li>
          ))}
        </ol>
        <footer className="tr-foot">
          <div className="tr-count" role="status" aria-label={`${filled} מתוך 12 חדרים נרשמו`}>
            <span className="tr-lights" aria-hidden="true">{locks.map((lock) => <i key={lock.id} className={has(lock.id) ? "is-lit" : ""} />)}</span>
            <small aria-hidden="true"><b>{filled}</b> מתוך 12 חדרים נרשמו</small>
          </div>
          <div className="tr-actions">
            <button type="button" className="ghost-button" onClick={onBack} data-prev>חזרה</button>
            <button type="submit" className="primary-button tr-go" data-next>יוצאות אל המדבר <span aria-hidden="true">←</span></button>
            <button type="button" className="ghost-button" onClick={copyDown} title="חדר ריק יקבל את שם הצוות שלפניו">↓ מילוי חדרים ריקים</button>
          </div>
          <p className="tr-note"><kbd>Enter</kbd> עובר לשם הבא · אפשר להשאיר לוח ריק, ולתקן שמות גם אחר כך ביומן החקירה</p>
        </footer>
      </form>
      <canvas ref={canvas} className="gold-canvas" aria-hidden="true" />
      <div className="tr-bloom" aria-hidden="true" />
    </main>
  );
}
