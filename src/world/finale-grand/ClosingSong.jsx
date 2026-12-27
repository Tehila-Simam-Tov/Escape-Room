import React, { useEffect, useRef, useState } from "react";
import { Film, SCENES, ROOM_WORLDS, OPEN_FILMS } from "../Film.jsx";
import { SONG_LIGHT } from "./song-light.js";

// The closing song (public/ending/song.mp3) over the whole journey: the desert, the chest, the twelve rooms with the letter
// and the virtue of each one, and the open parchment. The scenes share the length of the song between them, and the light
// on the screen breathes with its loudness. When the song has ended, onDone opens the closing logo by itself.
const SONG = `${import.meta.env.BASE_URL}ending/song.mp3`;
const ROOMS = Array.from({ length: 12 }, (_, i) => i + 1);
const JOURNEY = [
  { scene: SCENES.desert }, { scene: SCENES.found }, { scene: SCENES.locks },
  ...ROOMS.flatMap((id) => [{ scene: ROOM_WORLDS[id], room: id }, ...(OPEN_FILMS[id] && ![2, 3, 12].includes(id) ? [{ scene: OPEN_FILMS[id], room: id }] : [])]),
  { scene: SCENES.ending }, { scene: SCENES.wide },
];
const RATE = 8; // values a second in SONG_LIGHT
const loud = (t) => {
  const i = Math.max(0, t * RATE);
  const a = Number(SONG_LIGHT[Math.floor(i)] || 0);
  const b = Number(SONG_LIGHT[Math.floor(i) + 1] || 0);
  return (a + (b - a) * (i % 1)) / 9;
};
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function ClosingSong({ locks, letters, onDone }) {
  const root = useRef(null);
  const audio = useRef(null);
  const wave = useRef(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [second, setSecond] = useState(0);
  const [length, setLength] = useState(SONG_LIGHT.length / RATE);

  useEffect(() => {
    const song = audio.current;
    let frame = 0;
    let light = 0;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    song.play().catch(() => {}); // when the browser blocks it, the play button waits
    const tick = () => {
      const t = song.currentTime;
      const total = song.duration || SONG_LIGHT.length / RATE;
      setIndex(Math.min(JOURNEY.length - 1, Math.floor((t / total) * JOURNEY.length)));
      setSecond(Math.floor(t));
      if (!still) {
        light += ((song.paused ? 0 : loud(t)) - light) * 0.045; // slow: it breathes, it does not flash
        root.current?.style.setProperty("--song", light.toFixed(3));
        draw(wave.current, t, light);
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(frame); song.pause(); };
  }, []);

  const toggle = () => { const song = audio.current; if (song.paused) song.play().catch(() => {}); else song.pause(); };
  const { room } = JOURNEY[index];
  return (
    <section className={`cs-song ${playing ? "is-playing" : ""}`} ref={root} aria-label="שיר הסיום: תודה לך רבה">
      <audio
        ref={audio} src={SONG} preload="auto"
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={onDone} onError={() => setFailed(true)}
        onLoadedMetadata={(e) => { if (Number.isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration); }}
      />
      <div className="cs-films" aria-hidden="true">
        {/* the scene before (fading out), the present one, and the next (already loading) */}
        {JOURNEY.map(({ scene }, i) => Math.abs(i - index) <= 1 && <Film key={i} scene={scene} on={i === index} />)}
        <span className="cs-light" />
        <span className="cs-shade" />
      </div>
      <canvas className="cs-wave" ref={wave} aria-hidden="true" />
      {room && (
        <div className="cs-room" key={room}><b>{letters[room - 1]}</b><span>{locks[room - 1].virtue}</span></div>
      )}
      <header className="cs-title"><small>שיר הסיום</small><h1>תודה לך רבה</h1><p>בני פרידמן</p></header>
      <div className="cs-bar">
        <button type="button" className="cs-play" onClick={toggle} aria-label={playing ? "השהיית השיר" : "השמעת השיר"}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{playing ? <path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" /> : <path d="M8 4.8v14.4L19.5 12z" />}</svg>
        </button>
        <span className="cs-time" dir="ltr">{clock(second)}</span>
        <span className="cs-line" aria-hidden="true"><i style={{ width: `${Math.min(100, (second / length) * 100)}%` }} /></span>
        <span className="cs-time" dir="ltr">{clock(length)}</span>
        <button type="button" className="ghost-button cs-next" onClick={onDone}>אל הסיום <span aria-hidden="true">←</span></button>
      </div>
      {failed && <p className="cs-failed" role="alert">השיר לא נטען. אפשר להמשיך אל הסיום.</p>}
    </section>
  );
}

// A line of light that carries the song: what was heard on one side, what is about to be heard on the other.
function draw(canvas, t, light) {
  if (!canvas) return;
  const w = canvas.clientWidth; const h = canvas.clientHeight;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const g = canvas.getContext("2d");
  g.clearRect(0, 0, w, h);
  g.globalCompositeOperation = "lighter";
  const span = 7; // seconds on the screen
  for (let k = 0; k < 3; k += 1) {
    g.beginPath();
    for (let x = 0; x <= w; x += 4) {
      const p = x / w;
      const edge = Math.sin(p * Math.PI) ** 1.5;
      const size = loud(t + (0.5 - p) * span) * (0.4 + light) * edge;
      const y = h / 2 + Math.sin(p * (15 + k * 5) + t * (1.1 + k * 0.35) + k * 2) * size * h * (0.42 - k * 0.09);
      if (x) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.lineWidth = k ? 1.4 : 2.4;
    g.strokeStyle = ["rgba(255,226,150,.85)", "rgba(255,190,96,.5)", "rgba(255,244,214,.4)"][k];
    g.shadowColor = "rgba(255,178,74,.9)"; g.shadowBlur = k ? 0 : 14;
    g.stroke();
  }
}
