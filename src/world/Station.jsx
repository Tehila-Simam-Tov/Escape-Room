// The station as a film: full-screen shots that slide over one another. First the chest in the desert, then the letter
// board, then the investigation log on the desk, and the photographs lying under it.
// The board and the desk are rendered from real wood, brass, leather and paper by scripts/make-station-art.py.
import React, { useEffect, useRef, useState } from "react";
import empty from "../../img/station/board-empty.webp";
import full from "../../img/station/board-full.webp";
import shine from "../../img/station/board-shine.webp";
import shineFull from "../../img/station/board-shine-full.webp";
import tallEmpty from "../../img/station/board-tall-empty.webp";
import tallFull from "../../img/station/board-tall-full.webp";
import tallShine from "../../img/station/board-tall-shine.webp";
import tallShineFull from "../../img/station/board-tall-shine-full.webp";
import wide from "../../img/station/board.json";
import tall from "../../img/station/board-tall.json";
import "./station.css";

const ART = {
  wide: { empty, full, shine, shineFull, ...wide },
  tall: { empty: tallEmpty, full: tallFull, shine: tallShine, shineFull: tallShineFull, ...tall },
};

function useMedia(query) {
  const [on, setOn] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const change = () => setOn(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, [query]);
  return on;
}

// One shot of the film. It comes alive when it enters the screen.
export function Shot({ className = "", children, ...rest }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setSeen(true); watch.disconnect(); } }, { threshold: 0.25 });
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return <section ref={ref} className={`shot ${className} ${seen ? "is-seen" : ""}`} {...rest}>{children}</section>;
}

// The piece of a picture that lies on one niche of the board.
const piece = (src, [x, y, w, h]) => ({
  backgroundImage: `url(${src})`, backgroundSize: `${10000 / w}% ${10000 / h}%`,
  backgroundPosition: `${(100 * x) / (100 - w)}% ${(100 * y) / (100 - h)}%`,
});

export function LetterBoard({ locks, completed }) {
  const art = ART[useMedia("(max-width: 700px)") ? "tall" : "wide"];
  const stage = useRef(null);
  const found = Object.keys(completed).length;
  let order = 0;
  // the light in the hand of whoever looks: the brass glitters where the pointer passes
  const move = (event) => {
    const r = stage.current.getBoundingClientRect();
    stage.current.style.setProperty("--mx", `${(100 * (event.clientX - r.left)) / r.width}%`);
    stage.current.style.setProperty("--my", `${(100 * (event.clientY - r.top)) / r.height}%`);
  };
  const glitter = (kind) => (
    <div className={`lb-shine ${kind}`} aria-hidden="true">
      <img src={art.shine} alt="" />
      {locks.map((lock, i) => completed[lock.id] && (
        <i key={lock.id} style={{ left: `${art.slots[i][0]}%`, top: `${art.slots[i][1]}%`, width: `${art.slots[i][2]}%`, height: `${art.slots[i][3]}%`, ...piece(art.shineFull, art.slots[i]) }} />
      ))}
    </div>
  );
  return (
    <Shot className="shot-board" aria-labelledby="letter-board-title">
      <h2 id="letter-board-title" className="sr-only">לוח האותיות</h2>
      <div ref={stage} className="lb-stage" style={{ aspectRatio: `${art.w} / ${art.h}` }} onPointerMove={move}>
        <img className="lb-art" src={art.empty} alt="" />
        <ol className="lb-slots" aria-label="לוח האותיות שנאספו">
          {locks.map((lock, i) => {
            const letter = completed[lock.id];
            const [x, y, w, h] = art.slots[i];
            return (
              <li key={lock.id} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }} aria-label={letter ? `מנעול ${lock.id}: ${letter}` : `מנעול ${lock.id}: טרם נחשפה אות`}>
                {letter && <span className="lb-letter" style={{ ...piece(art.full, art.slots[i]), animationDelay: `${500 + (order += 1) * 150}ms` }} />}
              </li>
            );
          })}
        </ol>
        {glitter("is-passing")}
        {glitter("is-hand")}
        <p className="lb-caption">{found === 12 ? "המשפט הסודי שלם" : found === 0 ? "12 אותיות מסתתרות מאחורי המנעולים" : `${found} מתוך 12 אותיות במקומן`}</p>
      </div>
    </Shot>
  );
}
