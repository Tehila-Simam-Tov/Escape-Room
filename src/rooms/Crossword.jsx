import { useReportProgress } from "../world/Film.jsx";
import React, { useEffect, useRef, useState } from "react";
import { sound, narrate } from "../audio.js";
import { GoldenKey } from "./GateArt.jsx";
import { LightBurst } from "../cinema.jsx";
import { CROSSWORD_LINE } from "./narration-lines.js";

// Room 8: the crossword. Same clues, same answers, same check as before (type the whole word).
// The first letter of every answer sits in the golden column; read top to bottom they spell
// the sentence, so the sentence really comes out of the answers.

// Where the words of the secret sentence end (after these rows), e.g. תמר | בת | מצווה.
function wordBreaks(rows) {
  const letters = rows.map((row) => row.answer[0]);
  const sentence = "תמר בת מצווה";
  const breaks = [];
  let i = 0;
  for (const ch of sentence) {
    if (ch === " ") breaks.push(i - 1);
    else if (letters[i] === ch) i += 1;
    else return [];
  }
  return i === letters.length ? breaks : [];
}

export function Crossword({ lock, header, heading, onMap, onComplete }) {
  const rows = lock.wordRows;
  const [rowIndex, setRowIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [shake, setShake] = useState(0);
  const [misses, setMisses] = useState(0);
  const [lit, setLit] = useState(0);
  const [stage, setStage] = useState(rowIndex === rows.length ? "finale" : "solve");
  const inputRef = useRef(null);
  useReportProgress(rowIndex / rows.length);
  const cols = Math.max(...rows.map((row) => row.answer.length));
  const breaks = wordBreaks(rows);
  const groups = [];
  rows.forEach((row, i) => {
    if (!groups.length || breaks.includes(i - 1)) groups.push([]);
    groups[groups.length - 1].push(i);
  });

  useEffect(() => { if (stage === "solve") inputRef.current?.focus({ preventScroll: true }); }, [rowIndex, stage]);

  const finaleStarted = stage !== "solve";

  // The big moment: the letters light up one after another, then the sentence appears.
  useEffect(() => {
    if (stage !== "finale") return undefined;
    const timers = [];
    const at = (ms, fn) => timers.push(window.setTimeout(fn, ms));
    sound.play("swell");
    document.querySelector(".xw-reveal")?.scrollIntoView({ behavior: "smooth", block: "center" });
    rows.forEach((_, i) => at(700 + i * 280, () => { setLit(i + 1); sound.bell(i); }));
    const end = 700 + rows.length * 280;
    at(end + 300, () => { setStage("phrase"); sound.play("fanfare"); sound.play("magic"); });
    at(end + 900, () => narrate(CROSSWORD_LINE));
    at(end + 2200, () => { setStage("drawer"); sound.play("chest"); });
    at(end + 4200, () => setStage("done"));
    return () => timers.forEach(window.clearTimeout);
  }, [finaleStarted]);

  const checkAnswer = (event) => {
    event.preventDefault();
    // Niqqud, spaces and the final-letter forms do not count.
    const plain = (text) => text.normalize("NFC").replace(/[\u0591-\u05C7\s"'״׳]/g, "").replace(/[ךםןףץ]/g, (ch) => "כמנפצ"["ךםןףץ".indexOf(ch)]);
    if (plain(answer) !== plain(rows[rowIndex].answer)) {
      setFeedback(misses >= 1 ? "עדיין לא. הנה רמז קטן:" : "המילה עדיין לא מתאימה. חשבו: איזו מילה, כשמורידים לה את הראש, נותנת את המילה שבחידה?");
      setMisses((n) => n + 1);
      setShake((s) => s + 1);
      return;
    }
    setMisses(0);
    sound.play("write");
    window.setTimeout(() => sound.play("tap"), 180);
    window.setTimeout(() => sound.play("discover"), 420);
    setAnswer("");
    setFeedback("");
    const next = rowIndex + 1;
    setRowIndex(next);
    if (next === rows.length) window.setTimeout(() => setStage("finale"), 1300);
  };

  const climax = stage !== "solve";
  const glowAll = stage === "phrase" || stage === "drawer" || stage === "done";

  return (
    <main className={`screen screen-investigation screen-wordplay screen-crossword stage-${stage}`} dir="rtl" id="main-content" tabIndex="-1">
      {header}
      <button className="back-link" type="button" onClick={onMap}><span aria-hidden="true">→</span> לוח התיבה</button>
      {heading}

      <section className="xw-desk" aria-label="תשבץ המנעול">
        {glowAll && <LightBurst intensity={0.9} />}
        <div className="xw-board-wrap">
          <div className={`xw-board ${glowAll ? "is-glowing" : ""}`} role="grid" aria-label="התשבץ" style={{ "--cols": cols }}>
            <div className="xw-path-label" aria-hidden="true">המסלול הסודי ↓</div>
            {groups.map((group, g) => (
              <div className="xw-group" key={g}>
                {group.map((r) => {
                  const row = rows[r];
                  const solved = r < rowIndex;
                  const active = r === rowIndex && !climax;
                  return (
                    <div className={`xw-row ${solved ? "is-solved" : ""} ${active ? "is-active" : ""} ${r === rowIndex - 1 && !climax ? "just-solved" : ""}`} role="row" key={r} aria-label={`הגדרה ${r + 1}${solved ? `: ${row.answer}` : ""}`}>
                      <span className="xw-num" aria-hidden="true">{r + 1}</span>
                      {Array.from({ length: cols }, (_, c) => {
                        const letter = row.answer[c];
                        if (!letter) return <span className="xw-cell is-blank" key={c} aria-hidden="true" />;
                        const secret = c === 0;
                        // The grid starts completely empty: a row's letters appear only once it is solved.
                        const shown = solved;
                        return (
                          <span
                            role="gridcell"
                            key={c}
                            className={`xw-cell ${secret ? "is-secret" : ""} ${shown ? "has-letter" : ""} ${solved ? "is-filled" : "is-hint"} ${secret && lit > r ? "is-lit" : ""}`}
                            style={{ "--c": c }}
                          >
                            {shown ? letter : ""}
                          </span>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div className={`xw-drawer ${stage === "drawer" || stage === "done" ? "is-open" : ""}`} aria-hidden={!(stage === "drawer" || stage === "done")}>
            <span className="xw-drawer-light" />
            <GoldenKey className="xw-drawer-key" />
            <small>התא הסודי נפתח</small>
          </div>
        </div>

        <div className="xw-side">
          <div className={`xw-reveal ${climax ? "is-zoomed" : ""}`} aria-label="שורת הגילוי">
            <p className="question-label">שורת הגילוי</p>
            <div className="xw-reveal-row">
              {groups.map((group, g) => (
                <span className="xw-reveal-word" key={g}>
                  {group.map((r) => (
                    <span key={r} className={`xw-reveal-slot ${r < rowIndex ? "has-letter" : ""} ${lit > r ? "is-lit" : ""}`} style={{ "--i": r }}>
                      {r < rowIndex ? rows[r].answer[0] : ""}
                    </span>
                  ))}
                </span>
              ))}
            </div>
            {glowAll && <strong className="xw-phrase">תמר בת מצווה!</strong>}
          </div>

          {stage === "solve" && rowIndex < rows.length && (
            <form className="wordplay-form xw-clue" onSubmit={checkAnswer} key={rowIndex}>
              <div className="wordplay-progress"><span>הגדרה {rowIndex + 1} מתוך {rows.length}</span><strong>{rows.slice(0, rowIndex).map((row) => row.answer[0]).join(" · ") || "·"}</strong></div>
              <p className="question-label">קפד ראשו, קפד זנבו • מצאו את המילה השלמה</p>
              <div className="xw-clue-card xw-riddle">
                <span className="xw-clue-num" aria-hidden="true">{rowIndex + 1}</span>
                <div className="xw-riddle-lines">
                  <label htmlFor="wordplay-answer" className="xw-riddle-line is-whole"><b>כולו:</b> {rows[rowIndex].whole || rows[rowIndex].clue}</label>
                  {rows[rowIndex].head && <p className="xw-riddle-line is-head"><span aria-hidden="true">✂</span> {rows[rowIndex].head}</p>}
                  {rows[rowIndex].tail && <p className="xw-riddle-line is-tail"><span aria-hidden="true">✂</span> {rows[rowIndex].tail}</p>}
                </div>
              </div>
              <input
                id="wordplay-answer"
                ref={inputRef}
                className={shake ? "xw-input-shake" : ""}
                key={`in-${shake}`}
                value={answer}
                onChange={(event) => { setAnswer(event.target.value); setFeedback(""); sound.play("tap"); }}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck="false"
                placeholder="כתבו כאן את המילה המלאה"
              />
              {feedback && <p className="answer-feedback feedback-retry" role="alert">{feedback}{misses >= 2 && rows[rowIndex].hint ? <b className="xw-hint"> {rows[rowIndex].hint}</b> : null}</p>}
              <button type="submit" className="primary-button">בודקים את המילה <span aria-hidden="true">←</span></button>
            </form>
          )}

          {stage === "done" && (
            <div className="xw-result" role="status">
              <p>האותיות שהתגלו יוצרות את הסוד:</p>
              <strong>תמר בת מצווה</strong>
              <p>לפעמים כדי להגיע יחד למשהו גדול, כדאי לפנות מקום ולוותר על משהו קטן.</p>
              <button type="button" className="primary-button" onClick={() => onComplete(lock.id, lock.questions.length - 1)}>פענוח המנעול <span aria-hidden="true">←</span></button>
            </div>
          )}
        </div>
      </section>
      <footer className="screen-footer"><span>לפעמים ויתור קטן פותח דרך משותפת</span><span>מנעול 08 / ותרנות</span></footer>
    </main>
  );
}
