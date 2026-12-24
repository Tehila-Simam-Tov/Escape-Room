import React, { useEffect, useRef, useState } from "react";
import { sound, narrate, stopNarration } from "../audio.js";
import { ChestFinaleCinema } from "./ChestFinaleCinema.jsx";
import { T, createFinaleScene, preloadFinale, webglAvailable } from "./finale3d/scene.js";

// The finale in real 3D (WebGL). One requestAnimationFrame drives the scene, the sounds and the words.
// If WebGL is missing or the model cannot load, the earlier 2D film plays instead.
export function ChestFinale3D({ locks, completed, heroine, onMap }) {
  const [mode, setMode] = useState(() => (webglAvailable() ? "loading" : "fallback"));
  const [assets, setAssets] = useState(null);

  useEffect(() => {
    if (mode !== "loading") return undefined;
    let alive = true;
    preloadFinale().then((a) => { if (alive) { setAssets(a); setMode("3d"); } }).catch((error) => { console.error("The 3D finale could not load.", error); if (alive) setMode("fallback"); });
    return () => { alive = false; };
  }, [mode]);

  if (mode === "fallback") return <ChestFinaleCinema locks={locks} completed={completed} heroine={heroine} onMap={onMap} />;
  return <Finale3DStage assets={assets} locks={locks} completed={completed} heroine={heroine} onMap={onMap} onFail={() => setMode("fallback")} />;
}

function Finale3DStage({ assets, locks, completed, heroine, onMap, onFail }) {
  const canvasRef = useRef(null);
  const rootRef = useRef(null);
  const skipRef = useRef(null);
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState(0);
  const [lit, setLit] = useState(0);
  const [epilogue, setEpilogue] = useState(false);
  const still = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const letters = locks.map((lock) => completed[lock.id] || lock.letter);

  useEffect(() => {
    document.body.classList.add("is-finale");
    return () => document.body.classList.remove("is-finale");
  }, []);

  useEffect(() => {
    if (!assets) return undefined;
    let scene;
    try {
      scene = createFinaleScene(canvasRef.current, assets, {
        letters,
        onCue: (name) => {
          if (name === "lock") sound.play("tick");
          if (name === "lastLock") { sound.play("unlock"); sound.play("lockChord"); }
          if (name === "hush") sound.hush?.(0.9);
          if (name === "lid") sound.play("chest");
          if (name === "narrate") narrate("עם הקרן הראשונה של השחר, המכסה עלה לאט. בתוך התיבה לא חיכו זהב ולא מטבעות. חיכה שם לב מאיר. בני, מה אני מבקש מכם? שתהיו אוהבים זה את זה, ומכבדים זה את זה. לב טוב פותח הכל.");
          if (name === "heart") sound.play("swell");
          if (name === "words") sound.play("page");
        },
      });
    } catch (error) {
      console.error("The 3D finale could not start.", error);
      onFail();
      return undefined;
    }
    sound.setMood?.("treasure");
    let start = performance.now() - (still ? T.idle : 0);
    let frame = 0;
    let shownPhase = -1;
    let shownLit = -1;
    const root = rootRef.current;
    // the chest stays between the strip of letters and the words: the band is measured from the page itself
    const measure = () => {
      const h = window.innerHeight || 1;
      const strip = root.querySelector(".finale-locks")?.getBoundingClientRect();
      const words = root.querySelector(".finale-words h1")?.getBoundingClientRect();
      const actions = root.querySelector(".finale-actions")?.getBoundingClientRect();
      const top = (strip ? strip.bottom : h * 0.14) / h + 0.035;
      const early = (actions ? actions.top : h * 0.86) / h - 0.03;
      const late = (words ? words.top : h * 0.66) / h - 0.025;
      scene.setBand([top, early], [top, late]);
    };
    measure();
    const onResize = () => { scene.resize(); measure(); };
    window.addEventListener("resize", onResize);
    // ?finaleAt=7000 in the address holds the film at one moment (for checking a frame)
    const hold = Number(new URLSearchParams(window.location.search).get("finaleAt"));
    const tick = (now) => {
      const ms = Number.isFinite(hold) && hold > 0 ? hold : now - start;
      const p = ms >= T.idle ? 4 : ms >= T.words ? 3 : ms >= T.heart ? 2 : ms >= T.lid ? 1 : 0;
      if (p !== shownPhase) { shownPhase = p; setPhase(p); }
      const l = Math.max(0, Math.min(12, Math.floor((ms - T.locks) / T.lockStep) + 1));
      if (l !== shownLit) { shownLit = l; setLit(l); }
      // the vignette opens with the camera
      root.style.setProperty("--open", Math.min(1, ms / T.open).toFixed(3));
      scene.render(ms);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    skipRef.current = () => { if (performance.now() - start < T.idle) start = performance.now() - T.idle; };
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", onResize); scene.dispose(); skipRef.current = null; };
  }, [assets, run]);

  const replay = () => { stopNarration(); setEpilogue(false); setPhase(0); setLit(0); setRun((r) => r + 1); };

  return (
    <main ref={rootRef} className={`screen finale-cinema finale-3d finale-phase-${phase} ${epilogue ? "has-epilogue" : ""} ${assets ? "" : "is-loading"}`} dir="rtl" id="main-content" tabIndex="-1" aria-label="פתיחת התיבה">
      <canvas className="finale-gl" ref={canvasRef} aria-hidden="true" />
      <div className="finale-vignette" aria-hidden="true" />
      {!assets && <p className="finale-loading" role="status">התיבה נחשפת מן החול…</p>}

      <ol className="finale-locks" aria-label={`${lit} מתוך 12 מנעולים נפתחו`}>
        {locks.map((lock, i) => (
          <li key={lock.id} className={i < lit ? "is-lit" : ""}>
            <b>{i < lit ? letters[i] : ""}</b>
            <small>{String(lock.id).padStart(2, "0")}</small>
          </li>
        ))}
      </ol>

      <div className="finale-spacer" />

      {/* the words are laid out from the start (hidden), so the camera knows where they will stand */}
      <section className={`finale-words ${phase >= 3 ? "is-shown" : ""}`} aria-live="polite" aria-hidden={phase < 3}>
        <h1>לב טוב פותח הכל</h1>
        <blockquote>
          <span>״בני, מה אני מבקש מכם —</span>
          <span>שתהיו אוהבים זה את זה ומכבדים זה את זה.״</span>
        </blockquote>
      </section>

      <div className="finale-actions">
        {phase < 4 ? (
          <button type="button" className="ghost-button finale-skip" onClick={() => skipRef.current?.()}>דלג <span aria-hidden="true">←</span></button>
        ) : (
          <>
            <button type="button" className="primary-button" onClick={onMap}>חזרה אל התיבה <span aria-hidden="true">←</span></button>
            <button type="button" className="ghost-button" onClick={() => setEpilogue((v) => !v)} aria-expanded={epilogue}>{epilogue ? "סגירה" : "המשך"}</button>
            <button type="button" className="ghost-button" onClick={replay}>↺ לצפות שוב</button>
          </>
        )}
      </div>

      {epilogue && (
        <section className="finale-epilogue" aria-label="המידות שהתגלו במסע">
          <h2>12 המפתחות שמצאתן</h2>
          <ul>{locks.map((lock, index) => <li key={lock.id} style={{ "--i": index }}><span>{String(index + 1).padStart(2, "0")}</span>{lock.virtue}</li>)}</ul>
          <p>לאורך המסע ראיתן, הקשבתן, התחשבתן, ויתרתן ובחרתן בטוב. בתיבה לא חיכה זהב — חיכה בה הלב הטוב, הקשר, האהבה והכבוד שבין האנשים.</p>
          <p>התיבה חיכתה ל{heroine} — והיא מצאה בה את מה שהיה בתוכה מההתחלה. המסע במדבר הסתיים — ההפתעות שהוכנו לאירוע מחכות לכן עכשיו.</p>
        </section>
      )}
    </main>
  );
}
