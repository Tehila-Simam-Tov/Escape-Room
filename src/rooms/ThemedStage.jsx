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

// Room 12 — the heart of the chest. Every correct answer stretches one golden line along the heart,
// from vertex to vertex; when all are drawn the heart fills with gold and a frame of golden lines opens around it.
const heartPoint = (t, scale = 1) => {
  const x = 16 * Math.sin(t) ** 3;
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return [x * scale, -y * scale + 2.5 * scale];
};
const fmt = ([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`;
// a piece of the heart's curve between two parameters, sampled finely so the dip at the top stays sharp
const heartArc = (from, to, scale = 1) => {
  const steps = 14;
  return Array.from({ length: steps + 1 }, (_, k) => fmt(heartPoint(from + ((to - from) * k) / steps, scale))).join(" L ");
};
// a full heart outline
const heartOutline = (scale) => `M ${heartArc(0, 2 * Math.PI, scale)} Z`;

function HeartSky({ total, done }) {
  const n = Math.max(total, 1);
  const full = done >= n;
  // the vertices start at the tip of the heart and go round it; one half gets the extra line when the count is odd,
  // so the tip and the dip at the top are always vertices
  const a = Math.ceil(n / 2);
  const b = Math.max(n - a, 1);
  const ts = Array.from({ length: n + 1 }, (_, i) => (i <= a ? Math.PI + (Math.PI * i) / a : 2 * Math.PI + (Math.PI * (i - a)) / b));
  const vertices = ts.slice(0, n).map((t) => heartPoint(t));
  const outer = Array.from({ length: n * 2 }, (_, i) => {
    const t = i % 2 ? (ts[(i - 1) / 2] + ts[(i + 1) / 2]) / 2 : ts[i / 2];
    return heartPoint(t, 1.32);
  });
  return (
    <div className={`heartsky ${full ? "is-full" : ""}`}>
      <svg viewBox="-24 -22 48 48" role="presentation">
        <defs>
          <linearGradient id="heart-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff1c2" />
            <stop offset=".45" stopColor="#e9b955" />
            <stop offset="1" stopColor="#9c6a22" />
          </linearGradient>
        </defs>
        {/* the frame of golden lines and vertices that opens around the finished heart */}
        <g className="heart-frame">
          <path d={heartOutline(1.32)} />
          {vertices.map((v, i) => <line key={`r${i}`} x1={v[0]} y1={v[1]} x2={outer[i * 2][0]} y2={outer[i * 2][1]} />)}
          {outer.map((p, i) => <circle key={`o${i}`} cx={p[0]} cy={p[1]} r={i % 2 ? 0.45 : 0.75} />)}
        </g>
        {/* the faint guide of the heart still to be drawn */}
        <path className="heart-guide" d={heartOutline(1)} />
        <path className="heart-fill" d={heartOutline(1)} fill="url(#heart-gold)" />
        {/* the lines already stretched, one per correct answer */}
        {Array.from({ length: Math.min(done, n) }, (_, i) => (
          <path key={i} className={`heart-line ${i === done - 1 ? "is-new" : ""}`} d={`M ${heartArc(ts[i], ts[i + 1])}`} pathLength="1" />
        ))}
        {vertices.map((v, i) => {
          const lit = full || (done > 0 && i <= done);
          return <circle key={i} className={`heart-vertex ${lit ? "is-lit" : ""}`} cx={v[0]} cy={v[1]} r="1" />;
        })}
      </svg>
      <p className="themed-caption">{full ? "הלב מאיר" : `${done} מתוך ${total}`}</p>
    </div>
  );
}
