import React, { useEffect, useRef, useState } from "react";
import { sound, narrate, stopNarration } from "../audio.js";
import { RAPID_LINE } from "./narration-lines.js";
import { GoldenKey, FX } from "./GateArt.jsx";
import gearsPhoto from "../../img/pictures_image9.webp";
import { LiveFilm, useReportProgress } from "../world/Film.jsx";

// Room 4 (זריזות): a real arcade game. Objects fall and fly across a clockwork room.
// The rules are those of the original activity:
//   round 1: collect lock.target golden keys in lock.seconds seconds, up to 2 mistakes;
//   round 2: the instruction flips: collect lock.secondRoundTarget open chests in
//            lock.secondRoundSeconds seconds, up to 1 mistake.

const ROUNDS = {
  1: { goal: "key", every: 420, pGoal: 0.5, decoys: ["redChest", "redChest", "coin", "clock", "rune"], dur: [3.1, 4.4], sweep: 0.18 },
  2: { goal: "openChest", every: 390, pGoal: 0.42, decoys: ["key", "key", "redChest", "coin", "clock"], dur: [2.3, 3.4], sweep: 0.3 },
};

const LABELS = { key: "מפתח זהב", redChest: "תיבה אדומה", openChest: "תיבה פתוחה", coin: "מטבע", clock: "שעון", rune: "סמל מטעה" };

// Every object is a real photograph, cut out.
const ITEM_IMAGES = { key: FX.key, redChest: FX.chestRed, openChest: FX.chestOpen, coin: FX.coins, clock: FX.watch, rune: FX.gems };

function ItemArt({ kind }) {
  return <img className={`item-img item-${kind}`} src={ITEM_IMAGES[kind]} alt="" draggable="false" />;
}

// The clockwork room: real photographs of brass gears and clocks, turning slowly.
function Gears() {
  return (
    <div className="arcade-gears" aria-hidden="true">
      <span className="gear-photo gp1" style={{ backgroundImage: `url("${gearsPhoto}")` }} />
      <span className="gear-photo gp2" style={{ backgroundImage: `url("${gearsPhoto}")` }} />
      <LiveFilm room={4} className="arena-film" />
      <span className="beacon beacon-r" />
      <span className="beacon beacon-l" />
    </div>
  );
}

const rand = (a, b) => a + Math.random() * (b - a);

export function RapidGame({ lock, header, heading, onMap, onComplete }) {
  const [phase, setPhase] = useState("enter");
  const [round, setRound] = useState(1);
  const [seconds, setSeconds] = useState(lock.seconds);
  const [collected, setCollected] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [count, setCount] = useState(3);
  const [items, setItems] = useState([]);
  const [bursts, setBursts] = useState([]);
  const [flyers, setFlyers] = useState([]);
  const [failReason, setFailReason] = useState("");
  const [flash, setFlash] = useState(0);
  const arenaRef = useRef(null);
  const counterRef = useRef(null);
  const nextId = useRef(1);
  const hit = useRef(new Set());
  const sinceGoal = useRef(0);

  const target = round === 1 ? lock.target : lock.secondRoundTarget;
  useReportProgress(phase === "win" ? 1 : (round - 1 + collected / target) / 2);
  const mistakeLimit = round === 1 ? 2 : 1;
  const totalSeconds = round === 1 ? lock.seconds : lock.secondRoundSeconds;
  const urgent = phase === "play" && seconds <= 5;

  // Entering the room: the mechanism wakes, then the alarm goes off.
  useEffect(() => {
    const t = window.setTimeout(() => {
      setPhase("alarm");
      sound.play("alarm");
      sound.play("mechanism");
    }, 1500);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase !== "alarm") return undefined;
    const t = window.setTimeout(() => narrate(RAPID_LINE), 900);
    return () => window.clearTimeout(t);
  }, [phase]);

  // 3, 2, 1 before a round.
  useEffect(() => {
    if (phase !== "countdown") return undefined;
    if (count === 0) {
      sound.play("whoosh");
      setPhase("play");
      return undefined;
    }
    sound.play("finalTick");
    const t = window.setTimeout(() => setCount((c) => c - 1), 650);
    return () => window.clearTimeout(t);
  }, [phase, count]);

  // The clock.
  useEffect(() => {
    if (phase !== "play") return undefined;
    const t = window.setInterval(() => setSeconds((s) => Math.max(s - 1, 0)), 1000);
    return () => window.clearInterval(t);
  }, [phase, round]);

  useEffect(() => {
    if (phase !== "play") return;
    if (seconds === 0) { fail("time"); return; }
    if (seconds <= 5) { sound.play("urgent"); if (seconds <= 3) sound.play("finalTick"); } else sound.play("tick");
  }, [seconds, phase]);

  // Spawning falling and flying objects.
  useEffect(() => {
    if (phase !== "play") return undefined;
    const cfg = ROUNDS[round];
    const spawn = () => {
      const forceGoal = sinceGoal.current >= 2;
      const isGoal = forceGoal || Math.random() < cfg.pGoal;
      sinceGoal.current = isGoal ? 0 : sinceGoal.current + 1;
      const kind = isGoal ? cfg.goal : cfg.decoys[Math.floor(Math.random() * cfg.decoys.length)];
      const motion = Math.random() < cfg.sweep ? "sweep" : Math.random() < 0.35 ? "zig" : "fall";
      const item = {
        id: nextId.current++,
        kind,
        goal: isGoal,
        motion,
        x: rand(4, 84),
        y: rand(10, 70),
        dir: Math.random() < 0.5 ? 1 : -1,
        dur: motion === "sweep" ? rand(cfg.dur[0] * 0.75, cfg.dur[1] * 0.8) : rand(cfg.dur[0], cfg.dur[1]),
        spin: Math.random() < 0.5,
      };
      setItems((list) => (list.length > 14 ? list : [...list, item]));
    };
    spawn();
    const t = window.setInterval(spawn, cfg.every);
    return () => window.clearInterval(t);
  }, [phase, round]);

  // Winning: everything stops, the keys fly into the chest, and it opens.
  useEffect(() => {
    if (phase !== "win") return undefined;
    stopNarration();
    sound.play("mechanism");
    const timers = [
      window.setTimeout(() => sound.play("keyFly"), 500),
      window.setTimeout(() => sound.play("chest"), 1500),
      window.setTimeout(() => sound.play("fanfare"), 2600),
      window.setTimeout(() => onComplete(lock.id), 5200),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [phase]);

  const remove = (id) => setItems((list) => list.filter((i) => i.id !== id));

  const fail = (reason) => {
    setItems([]);
    setFailReason(reason);
    setPhase("fail");
  };

  const burstAt = (event, good) => {
    const box = arenaRef.current?.getBoundingClientRect();
    if (!box) return;
    const id = nextId.current++;
    setBursts((b) => [...b, { id, x: event.clientX - box.left, y: event.clientY - box.top, good }]);
    window.setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 800);
    if (good && counterRef.current) {
      const c = counterRef.current.getBoundingClientRect();
      const fid = nextId.current++;
      setFlyers((f) => [...f, { id: fid, x: event.clientX, y: event.clientY, dx: c.left + c.width / 2 - event.clientX, dy: c.top + c.height / 2 - event.clientY, kind: round === 1 ? "key" : "openChest" }]);
      window.setTimeout(() => setFlyers((f) => f.filter((x) => x.id !== fid)), 750);
    }
  };

  const touch = (item, event) => {
    event.preventDefault();
    if (phase !== "play" || hit.current.has(item.id)) return;
    hit.current.add(item.id);
    remove(item.id);
    burstAt(event, item.goal);
    if (item.goal) {
      sound.play("spark");
      sound.play("collect");
      const next = collected + 1;
      setCollected(next);
      if (next >= target) {
        setItems([]);
        if (round === 1) { sound.play("alarm"); sound.play("mechanism"); setPhase("switch"); } else setPhase("win");
      }
    } else {
      sound.play("wrong");
      setFlash((f) => f + 1);
      const next = mistakes + 1;
      setMistakes(next);
      if (next > mistakeLimit) fail("mistakes");
    }
  };

  const startRound2 = () => {
    setRound(2);
    setCollected(0);
    setMistakes(0);
    setSeconds(lock.secondRoundSeconds);
    setCount(3);
    setPhase("countdown");
  };

  const restart = () => {
    hit.current.clear();
    setRound(1);
    setCollected(0);
    setMistakes(0);
    setSeconds(lock.seconds);
    setCount(3);
    setPhase("countdown");
  };

  const instructionTitle = round === 1 ? "לחצו על מפתחות הזהב בלבד." : "ההוראה השתנתה: לחצו על תיבות פתוחות בלבד.";
  const instructionText = round === 1
    ? `אספו ${lock.target} מפתחות בתוך ${lock.seconds} שניות. אל תלחצו על סמלים מטעים. מותרות שתי טעויות.`
    : `אספו ${lock.secondRoundTarget} תיבות פתוחות בתוך ${lock.secondRoundSeconds} שניות. המפתחות והמטבעות מטעים; מותרת טעות אחת.`;

  return (
    <main className={`screen screen-investigation screen-alarm screen-arcade round-${round} phase-${phase} ${urgent ? "is-urgent" : ""}`} dir="rtl" id="main-content" tabIndex="-1">
      {header}
      <button className="back-link" type="button" onClick={onMap}><span aria-hidden="true">→</span> לוח התיבה</button>
      {heading}

      <section className="arcade" aria-label="משחק הזריזות">
        <div className="arcade-hud">
          <div className={`hud-tile hud-time ${urgent ? "is-urgent" : ""}`}>
            <span>זמן שנותר</span>
            <strong role="timer" aria-label={`${seconds} שניות נותרו`}>{String(seconds).padStart(2, "0")}<small>שנ׳</small></strong>
            <i className="hud-bar"><b style={{ width: `${(seconds / totalSeconds) * 100}%` }} /></i>
          </div>
          <div className="hud-tile hud-count" ref={counterRef}>
            <span>{round === 1 ? "מפתחות שנאספו" : "תיבות פתוחות שנאספו"}</span>
            <strong key={collected} className="bump">{String(collected).padStart(2, "0")}<small> / {target}</small></strong>
            <i className="hud-bar"><b style={{ width: `${(collected / target) * 100}%` }} /></i>
          </div>
          <div className="hud-tile hud-miss">
            <span>טעויות</span>
            <strong key={`m${mistakes}`} className={mistakes ? "bump-bad" : ""}>{mistakes}<small> / {mistakeLimit}</small></strong>
            <i className="hud-pips">{Array.from({ length: mistakeLimit + 1 }, (_, i) => <b key={i} className={i < mistakes ? "is-on" : ""} />)}</i>
          </div>
        </div>

        <div className="arcade-instruction" key={`ins-${round}`}>
          <span className="alarm-symbol" aria-hidden="true">!</span>
          <div><p className="question-label">הוראות מערכת • סיבוב {round}</p><h2>{instructionTitle}</h2><p>{instructionText}</p></div>
        </div>

        <div className="arcade-arena" ref={arenaRef}>
          <Gears />
          <div className="arena-light" aria-hidden="true" />
          {flash > 0 && <div className="arena-flash" key={`f${flash}`} aria-hidden="true" />}

          {items.map((item) => (
            <div
              key={item.id}
              className={`arcade-lane motion-${item.motion}`}
              style={{ "--x": `${item.x}%`, "--y": `${item.y}%`, "--dur": `${item.dur}s`, "--dir": item.dir }}
              onAnimationEnd={(event) => { if (event.target === event.currentTarget) remove(item.id); }}
            >
              <button
                type="button"
                className={`game-object arcade-item kind-${item.kind} ${item.spin ? "is-spinning" : ""}`}
                onPointerDown={(event) => touch(item, event)}
                onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") touch(item, { ...event, preventDefault: () => event.preventDefault(), clientX: event.currentTarget.getBoundingClientRect().left + 30, clientY: event.currentTarget.getBoundingClientRect().top + 30 }); }}
                aria-label={item.goal ? `${LABELS[item.kind]} — לאסוף` : `${LABELS[item.kind]} — לא ללחוץ`}
              >
                <ItemArt kind={item.kind} />
              </button>
            </div>
          ))}

          {bursts.map((b) => (
            <div key={b.id} className={`arcade-burst ${b.good ? "is-good" : "is-bad"}`} style={{ left: b.x, top: b.y }} aria-hidden="true">
              {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ "--a": `${i * 30}deg` }} />)}
            </div>
          ))}

          {phase === "enter" && (
            <div className="arcade-overlay overlay-enter"><p className="eyebrow">חדר המנגנונים</p><h2>המנגנון מתעורר...</h2></div>
          )}

          {phase === "alarm" && (
            <div className="arcade-overlay overlay-alarm" role="alertdialog" aria-labelledby="alarm-title">
              <span className="siren-light" aria-hidden="true" />
              <h2 id="alarm-title">ניסיון פריצה זוהה!</h2>
              <p className="alarm-big">מערכת ההגנה הופעלה. נותרו {lock.seconds} שניות עד לנעילת המנגנון!</p>
              <div className="overlay-rule"><GoldenKey className="rule-key" /><div><strong>{instructionTitle}</strong><p>{instructionText}</p></div></div>
              <button type="button" className="primary-button" onClick={() => { stopNarration(); setCount(3); setPhase("countdown"); }}>מתחילים את הסיבוב <span aria-hidden="true">←</span></button>
            </div>
          )}

          {phase === "countdown" && (
            <div className="arcade-overlay overlay-count" aria-live="assertive"><strong key={count}>{count || "!"}</strong></div>
          )}

          {phase === "switch" && (
            <div className="arcade-overlay overlay-switch" role="alertdialog" aria-labelledby="switch-title">
              <p className="eyebrow">הודעת מערכת</p>
              <h2 id="switch-title">ההוראה השתנתה!</h2>
              <p className="switch-big">עכשיו לוחצים רק על <b>תיבות פתוחות</b> — ולא על מפתחות!</p>
              <div className="switch-demo" aria-hidden="true">
                <span className="demo-yes"><ItemArt kind="openChest" /><small>כן ✓</small></span>
                <span className="demo-no"><ItemArt kind="key" /><small>לא ✗</small></span>
                <span className="demo-no"><ItemArt kind="redChest" /><small>לא ✗</small></span>
              </div>
              <p>{`אספו ${lock.secondRoundTarget} תיבות פתוחות בתוך ${lock.secondRoundSeconds} שניות. מותרת טעות אחת. הקצב מהיר יותר!`}</p>
              <button type="button" className="primary-button" onClick={startRound2}>מוכנות! לסיבוב השני <span aria-hidden="true">←</span></button>
            </div>
          )}

          {phase === "fail" && (
            <div className="arcade-overlay overlay-fail" role="status">
              <h2>האזעקה עדיין פועלת.</h2>
              <p>{failReason === "time" ? "הזמן הסתיים." : "נלחצו יותר מדי סמלים מטעים."} אפשר לנסות שוב בלי לאבד התקדמות קודמת.</p>
              <button type="button" className="primary-button" onClick={restart}>מתארגנים ומנסים שוב</button>
            </div>
          )}

          {phase === "win" && (
            <div className="arcade-overlay overlay-win" role="status">
              <div className="win-chest" aria-hidden="true">
                <span className="win-light" />
                <img className="win-closed" src={FX.chestClosed} alt="" />
                <img className="win-open" src={FX.chestOpen} alt="" />
                {Array.from({ length: 10 }, (_, i) => <span key={i} className="win-key" style={{ "--i": i, "--a": `${i * 36}deg` }}><GoldenKey /></span>)}
              </div>
              <h2>המנגנון נעצר!</h2>
              <p>כל המפתחות נאספו אל התיבה — והיא נפתחת.</p>
              <button type="button" className="primary-button win-continue" onClick={() => onComplete(lock.id)}>מקבלות את מפתח הזריזות <span aria-hidden="true">←</span></button>
            </div>
          )}
        </div>
      </section>

      {flyers.map((f) => (
        <span key={f.id} className="arcade-flyer" style={{ left: f.x, top: f.y, "--dx": `${f.dx}px`, "--dy": `${f.dy}px` }} aria-hidden="true"><ItemArt kind={f.kind} /></span>
      ))}

      <footer className="screen-footer"><span>אפשר לנסות שוב בכל רגע</span><span>מנעול 04 / זריזות</span></footer>
    </main>
  );
}
