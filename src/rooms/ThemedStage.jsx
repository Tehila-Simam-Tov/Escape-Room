import React, { useEffect, useRef } from "react";
import { sound } from "../audio.js";
import { FX, GATE_IMAGES } from "./GateArt.jsx";

// A living scene for the rooms that ask plain questions (3, 5, 9, 10, 12).
// It reacts to progress (index / total), to a wrong answer (misses) and to a solved question.
export const THEMED_ROOMS = [3, 5, 9, 10, 12];

export function ThemedStage({ lockId, index, total, solved, misses }) {
  const ref = useRef(null);
  const done = index + (solved ? 1 : 0);

  useEffect(() => {
    if (!misses) return;
    sound.play(lockId === 5 ? "static" : lockId === 3 ? "ripple" : "wrong");
    ref.current?.animate?.(
      [{ transform: "translateX(0)" }, { transform: "translateX(-9px)" }, { transform: "translateX(8px)" }, { transform: "translateX(-4px)" }, { transform: "translateX(0)" }],
      { duration: 420, easing: "ease-out" },
    );
  }, [misses]);
  useEffect(() => {
    if (!solved) return;
    sound.play({ 3: "ripple", 5: "discover", 9: "coin", 10: "glint", 12: "glint" }[lockId] || "discover");
  }, [solved]);

  const props = { index, total, done, solved, misses };
  return (
    <aside className={`themed-stage themed-${lockId} ${solved ? "is-solved" : ""} ${misses ? "has-miss" : ""}`} ref={ref} key={lockId} aria-hidden="true">
      <span className="themed-photo" style={{ backgroundImage: `url("${GATE_IMAGES[lockId]}")` }} />
      {lockId === 3 && <SpringScene {...props} />}
      {lockId === 5 && <RecorderScene {...props} />}
      {lockId === 9 && <BalanceScene {...props} />}
      {lockId === 10 && <NicheScene {...props} />}
      {lockId === 12 && <HeartSky {...props} />}
      <div className="themed-progress">
        {Array.from({ length: total }, (_, i) => <i key={i} className={i < done ? "is-on" : i === index ? "is-now" : ""} />)}
      </div>
    </aside>
  );
}

// Room 3 — the observation room. Daylight comes in through the high window as the answers are found.
function SpringScene({ done, total, solved }) {
  const light = done / total;
  return (
    <div className="observe" style={{ "--light": light }}>
      <div className="observe-frame">
        <span className="observe-photo" style={{ backgroundImage: `url("${GATE_IMAGES[3]}")` }} />
        <span className="observe-shade" />
      </div>
      <p className="themed-caption">{solved ? "האור מגיע אל הפנים" : `תצפית ${Math.min(done + 1, total)} מתוך ${total}`}</p>
    </div>
  );
}

// Room 5 — an old recording. The wave is broken until the right words clean it up.
function RecorderScene({ index, total, solved, misses }) {
  const bars = 44;
  return (
    <div className="recorder">
      <div className="recorder-body">
        <span className="reel reel-r" /><span className="reel reel-l" />
        <span className="tape" />
      </div>
      <div className={`wave ${solved ? "is-clean" : misses ? "is-noisy" : ""}`}>
        {Array.from({ length: bars }, (_, i) => (
          <i key={`${index}-${i}`} style={{ "--h": (0.25 + Math.abs(Math.sin(i * 0.7 + index)) * 0.75).toFixed(2), "--d": `${(i % 11) * 0.07}s` }} />
        ))}
      </div>
      <div className="recorder-time">
        <span>{solved ? "● ההודעה שוחזרה" : misses ? "⚠ רעש בהקלטה" : "▶ מנגן..."}</span>
        <span>00:{String(17 + index * 9).padStart(2, "0")} / קטע {index + 1} מתוך {total}</span>
      </div>
    </div>
  );
}

// Room 9 — treasure on a balance. Too much tips it over; finding "enough" levels it.
function BalanceScene({ done, total, solved, misses }) {
  const tilt = solved ? 0 : Math.min(14, 6 + misses * 4) * (1 - done / (total + 1));
  return (
    <div className="balance">
      <div className="balance-beam" style={{ "--tilt": `${tilt}deg` }}>
        <span className="pan pan-r"><img src={FX.coins} alt="" /><img src={FX.gems} alt="" /></span>
        <span className="pan pan-l"><img src={FX.key} alt="" className="pan-key" /></span>
      </div>
      <span className="balance-post" />
      <span className="balance-base" />
      <p className="themed-caption">{solved ? "מאוזן — יש בדיוק מספיק" : "הכף נוטה אל הנוצץ"}</p>
    </div>
  );
}

// Room 10 — carved niches with nameless frames. Each answer lights a frame warmly.
function NicheScene({ index, total, done }) {
  return (
    <div className="niches">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`niche ${i < done ? "is-lit" : ""} ${i === index ? "is-now" : ""}`}>
          <svg viewBox="0 0 60 80"><circle cx="30" cy="28" r="13" /><path d="M8 78 Q8 50 30 48 Q52 50 52 78 Z" /></svg>
          <small>{String(i + 1)}</small>
        </span>
      ))}
      <p className="themed-caption">לכל אדם — אור משלו</p>
    </div>
  );
}

// Room 12 — the heart of the chest. Eleven slots already glow; every answer brings the heart emblem to light.
function HeartSky({ total, done, solved }) {
  const glow = done / Math.max(total, 1);
  return (
    <div className={`heartroom ${glow >= 1 ? "is-full" : ""}`} style={{ "--glow": glow }}>
      <div className="heart-slots">{Array.from({ length: 11 }, (_, i) => <i key={i} />)}</div>
      <div className="heart-plate"><span>♥</span></div>
      <p className="themed-caption">{glow >= 1 ? "הלב מאיר" : `${done} מתוך ${total}`}</p>
    </div>
  );
}
