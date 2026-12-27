import React, { useEffect, useRef } from "react";
import "./film.css";

// The films and still pictures of the game (img/films, cut by scripts/make-films.py).
const files = import.meta.glob("../../img/films/*.{mp4,webp}", { eager: true, import: "default", query: "?url" });
const url = (name) => files[`../../img/films/${name}`];
export const filmStill = (name) => url(`${name}.webp`);

// What is shown where. Every scene was chosen for what is told at that moment.
//   film / still – the file · glow – a slow breath of light on one spot (% of the picture)
//   sand – fine sand carried by the wind (only outdoors) · sweep – a slow band of sunlight
//   lift – the picture sits higher, so what matters in it stays above the words
export const SCENES = {
  desert: { film: "opening-desert", sand: true },
  rocks: { film: "opening-rocks", sand: true },
  wide: { still: "still-desert", sand: true, sweep: true },
  found: { film: "chest-found", sand: true },
  locks: { film: "chest-locks", sand: true },
  plate: { film: "chest-plate" },
  chest: { still: "still-chest", sand: true, sweep: true },
  wakes: { film: "chest-wakes", sand: true },
  ending: { still: "still-ending", sand: true, glow: [50, 17, 30] },
};
// Behind the opening of a room. The other rooms keep their own picture: nothing in the new material belongs to them.
export const ROOM_FILMS = {
  1: { film: "room-01", lift: true },
  4: { film: "room-04", sweep: true, glow: [31, 18, 20] },
  5: { film: "room-05", lift: true },
  6: { still: "still-library", lift: true, sweep: true, glow: [57, 67, 24] },
  7: { film: "room-07", lift: true, glow: [42, 60, 18] },
  8: { film: "room-08", sweep: true },
  11: { still: "still-lawbook", lift: true, sweep: true, glow: [50, 52, 30] },
  12: { still: "still-heartmap", sand: true, glow: [50, 34, 26] },
};
// Between the last answer and the key: what the opened lock brought about.
export const OPEN_FILMS = {
  3: { film: "open-03", sand: true, ms: 6400 },
  6: { film: "open-06", ms: 7800 },
  7: { film: "open-07", ms: 4500 },
  8: { film: "open-08", sand: true, glow: [31, 38, 26], ms: 5600 },
  9: { still: "still-coins", sand: true, sweep: true, ms: 5600 },
};

const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// One picture that fills the screen. A film plays once and rests on its last frame, while the camera keeps moving in slowly.
export function Film({ scene, on = true, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (!on) { video.pause(); return; }
    if (reduced()) { video.currentTime = 1e6; return; }
    video.currentTime = 0;
    video.play().catch(() => {}); // the first frame stays as a picture
  }, [on]);
  const [x, y, size] = scene.glow || [];
  return (
    <div className={`film ${on ? "is-on" : ""} ${scene.lift ? "is-lifted" : ""}`} aria-hidden="true">
      <div className="film-frame">
        {scene.film
          ? <video ref={ref} src={url(`${scene.film}.mp4`)} poster={url(`${scene.film}.webp`)} muted playsInline preload="auto" disablePictureInPicture tabIndex={-1} />
          : <img src={url(`${scene.still}.webp`)} alt="" />}
        {scene.glow && <span className="film-glow" style={{ left: `${x}%`, top: `${y}%`, width: `${size}%` }} />}
        {children}
      </div>
      {scene.sweep && <span className="film-sweep" />}
      {scene.sand && <span className="film-sand"><i /><i /><i /></span>}
    </div>
  );
}

// A short film over the whole screen, then on to what follows.
export function FilmInterlude({ scene, onDone }) {
  const done = useRef(false);
  const finish = () => { if (!done.current) { done.current = true; onDone(); } };
  useEffect(() => {
    const timer = window.setTimeout(finish, scene.ms);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <main className="film-interlude" dir="rtl" id="main-content" tabIndex="-1" aria-label="המנעול נפתח">
      <Film scene={scene} />
      <div className="letterbox letterbox-top" aria-hidden="true" />
      <div className="letterbox letterbox-bottom" aria-hidden="true" />
      <button type="button" className="kr-quiet film-skip" onClick={finish}>דלג <span aria-hidden="true">←</span></button>
    </main>
  );
}
