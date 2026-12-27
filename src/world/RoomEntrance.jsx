import React, { useEffect, useRef } from "react";
import { filmClip, filmStill, ROOM_FILMS } from "./Film.jsx";
import { sound } from "../audio.js";
import "./room-entrance.css";

// Entering a room, as one unbroken shot (films by scripts/make-room-flights.py). There is no door: from the first moment the
// camera is inside the room and flies between the things in it (enter-XX). It comes to rest at the heart of the room, the
// words appear, and the shot goes on behind them (stay-XX: it begins at the last picture of the flight, and repeats without
// a seam), so the room keeps moving for as long as it is on the screen.
const nameOf = (kind, room) => `${kind}-${String(room).padStart(2, "0")}`;
// What is heard on the way in: [second, sound]. Every room has a voice of its own.
const VOICE = { 1: "focus", 2: "page", 3: "glint", 4: "mechanism", 5: "ripple", 6: "page", 7: "page", 8: "mechanism", 9: "coin", 10: "glint", 11: "page", 12: "magic" };
const cues = (room) => [[0.05, "gust"], [0.5, "whoosh"], [1, "swell"], [1.7, VOICE[room]], [3.1, "boom"], [4.5, "glint"]];

const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
export const hasEntrance = (room) => Boolean(filmClip(nameOf("enter", room))) && !reduced();

// The next flight is brought in ahead of time, so that it begins at once.
export function preloadEntrance(room) {
  const src = room && !reduced() && filmClip(nameOf("enter", room));
  if (src) fetch(src, { priority: "low" }).then((r) => r.blob()).catch(() => {});
}

export function RoomFilm({ room, entering, onEntered }) {
  const flight = useRef(null);
  const stay = useRef(null);
  const entered = useRef(onEntered);
  entered.current = onEntered;

  // the way in, on the film's own clock
  useEffect(() => {
    const video = flight.current;
    if (!entering || !video) return undefined;
    const list = cues(room);
    let frame = 0;
    let next = 0;
    let last = -1;
    let ticked = performance.now();
    let waited = 0;
    const tick = () => {
      const now = performance.now();
      if (video.currentTime !== last) { last = video.currentTime; waited = 0; } else waited += Math.min(100, now - ticked); // a hidden tab is not a stalled film
      ticked = now;
      while (next < list.length && last >= list[next][0]) { sound.play(list[next][1]); next += 1; }
      // it ended, or it never came (a slow network, a file that cannot be played): the room opens anyway
      if (video.ended || video.error || waited > 6000) { entered.current(); return; }
      frame = requestAnimationFrame(tick);
    };
    video.play().catch(() => {});
    tick();
    return () => cancelAnimationFrame(frame);
  }, [entering, room]);

  useEffect(() => {
    if (!entering && !reduced()) stay.current?.play().catch(() => {});
  }, [entering, room]);

  const still = filmClip(nameOf("stay", room)) ? nameOf("stay", room) : ROOM_FILMS[room].film;
  const quiet = { muted: true, playsInline: true, preload: "auto", disablePictureInPicture: true, tabIndex: -1 };
  return (
    <div className={`film room-film is-on ${entering ? "is-entering" : ""}`} aria-hidden="true">
      <video ref={stay} src={filmClip(still)} poster={filmStill(still)} loop {...quiet} />
      {entering !== undefined && hasEntrance(room) && <video ref={flight} className="enter-film" src={filmClip(nameOf("enter", room))} poster={filmStill(nameOf("enter", room))} {...quiet} />}
    </div>
  );
}
