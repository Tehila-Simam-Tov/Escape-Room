import React from "react";

// The twelve locks, 01 on the right (RTL). Each cell is "locked", "unlocked" or "justUnlocked".
// The counter is counted from the same cells, so the bar and the number can never disagree.
export function lockCells(locks, completed, justId, anchored) {
  return locks.map((lock) => {
    if (!completed[lock.id]) return "locked";
    if (lock.id === justId) return anchored ? "justUnlocked" : "locked";
    return "unlocked";
  });
}

export function LockStripBar({ locks, completed, cells, slotRef, justId }) {
  const open = cells.filter((c) => c !== "locked").length;
  return (
    <div className="kr-strip">
      <ol className="kr-locks" aria-label={`${open} מתוך 12 מנעולים פתוחים`}>
        {locks.map((lock, i) => {
          const state = cells[i];
          return (
            <li key={lock.id} ref={lock.id === justId ? slotRef : undefined} className={`kr-lock is-${state}`}>
              {state === "locked" ? (
                <svg className="kr-shackle" viewBox="0 0 20 24" aria-hidden="true">
                  <path d="M5.5 11V7.5a4.5 4.5 0 0 1 9 0V11" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                  <rect x="3" y="10.5" width="14" height="11" rx="2.2" fill="currentColor" />
                  <circle cx="10" cy="15.2" r="1.6" fill="#120D0A" />
                </svg>
              ) : (
                <b>{completed[lock.id]}</b>
              )}
              <small>{String(lock.id).padStart(2, "0")}</small>
            </li>
          );
        })}
      </ol>
      <p className="kr-count" aria-live="polite"><b>{open}</b> מתוך 12 מפתחות נאספו</p>
    </div>
  );
}
