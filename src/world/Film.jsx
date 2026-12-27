import React, { useEffect, useRef, useSyncExternalStore } from "react";
import "./film.css";

// The films and still pictures of the game (img/films, cut by scripts/make-films.py).
const files = import.meta.glob("../../img/films/*.{mp4,webp}", { eager: true, import: "default", query: "?url" });
const url = (name) => files[`../../img/films/${name}`];
export const filmStill = (name) => url(`${name}.webp`);
export const filmClip = (name) => url(`${name}.mp4`);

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
// Behind the opening of a room. The treasure hall and the hearts of light are made by scripts/make-heart-and-treasure.py.
export const ROOM_FILMS = {
  1: { film: "room-01", lift: true },
  2: { film: "world-02", lift: true, sand: true },
  3: { film: "room-03", lift: true }, // the front of the chest; the open desert belongs to the opening and the ending only
  4: { film: "room-04", sweep: true, glow: [31, 18, 20] },
  5: { film: "room-05", lift: true },
  6: { film: "world-06", lift: true },
  7: { film: "room-07", lift: true, glow: [42, 60, 18] },
  8: { film: "room-08", sweep: true },
  9: { film: "treasure" },
  10: { film: "world-10", lift: true },
  11: { film: "room-11", lift: true }, // the old library: the book, and the padlock on its chain
  12: { film: "heart" },
};
// Behind the questions: a film that moves on with every answer, so each room changes as it is solved.
export const ROOM_WORLDS = {
  1: { film: "world-01" }, // the lock lights up under the glass
  2: { film: "world-02", sand: true }, // the thread of light reaches the lock
  3: { film: "open-03", sand: true }, // the clouds part
  4: { film: "room-04", sweep: true }, // the gears turn
  5: { film: "room-05" }, // the reels turn
  6: { film: "world-06", sweep: true }, // the page turns
  7: { film: "room-07" }, // deeper into the archive
  8: { film: "room-08" }, // the board fills
  9: { film: "treasure" }, // the sun moves through the treasure hall
  10: { film: "world-10" }, // another frame gets its light
  11: { film: "world-11" }, // the book is open, and the sun fills the library
  12: { film: "heart-grow" }, // the crystal heart is put together, a little more with every answer
};
// Between the last answer and the key: what the opened lock brought about.
export const OPEN_FILMS = {
  1: { film: "open-01", ms: 5000 },
  2: { film: "chest-locks", sand: true, ms: 6600 }, // a ray of sun passes from lock to lock
  3: { film: "open-03", sand: true, ms: 6400 },
  4: { film: "open-04", sweep: true, ms: 5400 }, // the hourglass: there was enough time
  5: { film: "open-05", ms: 6000 }, // the noise becomes one calm wave
  6: { film: "open-06", ms: 7800 },
  7: { film: "open-07", ms: 4500 },
  8: { film: "open-08", sand: true, glow: [31, 38, 26], ms: 5600 },
  9: { still: "still-coins", sand: true, sweep: true, ms: 5600 },
  11: { film: "open-11", ms: 6200 },
  12: { film: "heart-open", ms: 7600 }, // the heart fills the sky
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

// How much of the open room is already solved (0..1). The room reports it; every LiveFilm follows.
let progress = 0;
const listeners = new Set();
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export function useReportProgress(value) {
  useEffect(() => { if (value === undefined) return; progress = Math.min(1, Math.max(0, value || 0)); listeners.forEach((fn) => fn()); }, [value]);
}

// The room's film, moving on with the answers: during a question it plays slowly up to that question's part and waits there;
// a correct answer sends it on. The light in the room grows along the way.
export function LiveFilm({ room, steps = 8, className = "" }) {
  const scene = ROOM_WORLDS[room];
  const ref = useRef(null);
  const done = useSyncExternalStore(subscribe, () => progress);
  useEffect(() => {
    const video = ref.current;
    if (!video) return undefined;
    let frame = 0;
    const run = () => {
      const length = video.duration || 0;
      if (!length) return;
      const target = Math.min(length - 0.05, length * (done + (1 - done) / steps));
      if (reduced()) { video.currentTime = target; return; }
      if (video.currentTime > target + 0.3) video.currentTime = length * done; // the room was started again
      video.playbackRate = 0.6;
      video.play().catch(() => {});
      const watch = () => {
        if (video.currentTime >= target) { video.pause(); return; }
        frame = requestAnimationFrame(watch);
      };
      watch();
    };
    if (video.readyState >= 1) run(); else video.addEventListener("loadedmetadata", run, { once: true });
    return () => { cancelAnimationFrame(frame); video.removeEventListener("loadedmetadata", run); };
  }, [done, room]);
  return (
    <div className={`live-film ${className}`} style={{ "--done": done }} aria-hidden="true">
      <video ref={ref} src={url(`${scene.film}.mp4`)} poster={url(`${scene.film}.webp`)} muted playsInline preload="auto" disablePictureInPicture tabIndex={-1} />
      {scene.sweep && <span className="film-sweep" />}
      {scene.sand && <span className="film-sand"><i /><i /><i /></span>}
      <span className="live-light" />
      <span className="live-pass" key={done} />
      {done > 0 && <span className="live-motes" key={`m${done}`}>{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ "--m": i, "--w": (i * 7) % 4 }} />)}</span>}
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
