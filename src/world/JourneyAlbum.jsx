import React, { useRef, useState } from "react";
import { ROOM_WORLDS, filmClip } from "./Film.jsx";
import { sound } from "../audio.js";
import "./journey-album.css";

// The album of the journey, on the station: a photograph of every room. Until its lock is opened, the photograph lies
// under the sand; then the sand is blown away, and the film of the room plays in it when a hand comes near.
function Photo({ lock, src, letter, isNext, onOpen }) {
  const video = useRef(null);
  const [alive, setAlive] = useState(false);
  const num = String(lock.id).padStart(2, "0");
  const wake = () => {
    if (!letter || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    setAlive(true);
    const film = video.current;
    if (film) { film.currentTime = 0; film.play().catch(() => {}); }
  };
  const rest = () => { setAlive(false); video.current?.pause(); };
  return (
    <li className={`ja-photo ${letter ? "is-found" : ""} ${isNext ? "is-next" : ""}`} style={{ "--i": lock.id }}>
      <button
        type="button" disabled={!letter && !isNext} onClick={() => onOpen(lock.id)}
        onPointerEnter={() => { wake(); if (letter) sound.play("hover"); }} onPointerLeave={rest} onFocus={wake} onBlur={rest}
        aria-label={`תמונה ${num}: ${letter ? `${lock.title}, חזרה לחדר` : isNext ? `${lock.title}, כניסה לחקירה` : "עדיין מכוסה בחול"}`}
      >
        <span className="ja-picture">
          {letter && <img src={src} alt="" loading="lazy" />}
          {letter && <video ref={video} className={alive ? "is-alive" : ""} src={filmClip(ROOM_WORLDS[lock.id].film)} muted loop playsInline preload="none" disablePictureInPicture tabIndex={-1} aria-hidden="true" />}
          <span className="ja-sand" aria-hidden="true"><b>{num}</b></span>
        </span>
        <span className="ja-caption">{letter ? <><b>{letter}</b> {lock.virtue}</> : isNext ? "החקירה הבאה" : "מכוסה בחול"}</span>
      </button>
    </li>
  );
}

export function JourneyAlbum({ locks, completed, photos, current, onOpen }) {
  const found = Object.keys(completed).length;
  return (
    <section className="journey-album" aria-labelledby="album-title">
      <header><h2 id="album-title">אלבום המסע</h2><p>{found === 12 ? "כל 12 התמונות נחשפו מתחת לחול." : "כל מנעול שנפתח מסיר את החול מעל תמונה אחת."}</p></header>
      <ol>{locks.map((lock, i) => <Photo key={lock.id} lock={lock} src={photos[i]} letter={completed[lock.id]} isNext={lock.id === current} onOpen={onOpen} />)}</ol>
    </section>
  );
}
