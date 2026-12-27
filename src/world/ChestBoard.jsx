// The chest on the station: the photograph of the chest Tamar found in the desert, with its twelve padlocks as buttons.
// An opened lock carries its letter; the lock of the next investigation glows softly; the others are still locked.
// A lock that was opened since the chest was last seen opens in front of everyone.
import React, { useEffect, useRef, useState } from "react";
import { sound } from "../audio.js";
import chestPhoto from "../assets/finale/golden/shot-locks.webp";
import { preloadFinale } from "./finale-grand/film-file.js";
import "./chest-board.css";

const SEEN_KEY = "secret-box-chest-seen";

// The body of each padlock in the photograph (% of its width and height): 1–6 the upper row from right to left, 7–12 the lower row.
const PADLOCKS = [
  [73.2, 50.6], [61.9, 51.6], [53.4, 53.0], [37.3, 54.8], [27.5, 56.0], [19.9, 57.4],
  [73.3, 71.2], [62.5, 71.2], [53.4, 71.4], [39.3, 72.6], [30.3, 73.2], [21.3, 73.4],
];

const readSeen = () => { try { return JSON.parse(window.sessionStorage.getItem(SEEN_KEY) || "null"); } catch { return null; } };

export function ChestBoard({ completed, current, names, onLock }) {
  const [seen, setSeen] = useState(() => readSeen() || Object.keys(completed).map(Number));
  const first = useRef(true);
  const all = Object.keys(completed).length === 12;

  useEffect(() => {
    const done = Object.keys(completed).map(Number);
    try { window.sessionStorage.setItem(SEEN_KEY, JSON.stringify(done)); } catch { /* private mode */ }
    const fresh = done.filter((id) => !seen.includes(id));
    const wait = first.current ? 1100 : 200;
    first.current = false;
    const timers = fresh.map((id, i) => window.setTimeout(() => {
      setSeen((old) => [...old, id]);
      sound.play("mechanism");
      timers.push(window.setTimeout(() => sound.play("unlock"), 350));
    }, wait + i * 800));
    return () => timers.forEach(window.clearTimeout);
  }, [completed]);

  // all the locks are open: the film of the ending is fetched ahead, so it starts at once
  useEffect(() => { if (all) preloadFinale(); }, [all]);

  return (
    <div className={`chest-board ${all ? "is-ready" : ""}`} role="group" aria-label="התיבה ו־12 המנעולים שלה" style={{ "--keys": Object.keys(completed).length / 12 }}>
      <div className="chest-board-photo" aria-hidden="true"><img src={chestPhoto} alt="" draggable="false" /><span className="chest-board-sun" /><span className="film-sweep" /><span className="film-sand"><i /><i /><i /></span></div>
      {PADLOCKS.map(([x, y], i) => {
        const id = i + 1;
        const letter = completed[id];
        const isOpen = Boolean(letter) && seen.includes(id);
        const isCurrent = current === id && !letter;
        const usable = Boolean(letter) || isCurrent;
        return (
          <button
            key={id}
            type="button"
            className={`board-lock ${isOpen ? "is-open" : ""} ${isCurrent ? "is-current" : ""}`}
            style={{ left: `${x}%`, top: `${y}%` }}
            disabled={!usable}
            onClick={() => onLock(id)}
            onMouseEnter={usable ? () => sound.play("hover") : undefined}
            aria-label={`${names[id]}${letter ? `, נפתח: ${letter}` : isCurrent ? ", זמין" : ", נעול"}`}
          >
            <i className="board-lock-light" aria-hidden="true" />
            {letter && <b aria-hidden="true">{letter}</b>}
            <span className="board-lock-tip" aria-hidden="true"><strong>{names[id]}</strong><small>{letter ? "נפתח · חזרה לחדר" : isCurrent ? "כניסה לחקירה ←" : "נעול"}</small></span>
          </button>
        );
      })}
    </div>
  );
}
