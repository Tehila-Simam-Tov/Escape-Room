import { useEffect } from "react";

// The keys of the keyboard do what the buttons on the screen do, on every screen:
//   ←  (or Page Down, as on a presenter's remote)  the button that goes on: next, continue, skip the narration
//   →  (or Page Up)                                 the button that goes back
//   ↓ ↑   between the answers, and between the lines that are typed in
//   1–9   choose an answer by its number
//   Enter in a line that is typed in: down to the next line; anywhere else: the button that goes on
// A screen with keys of its own (data-keys="own") keeps the arrows for itself.
const NEXT = [
  ".enter-skip", "[data-next]", ".question-continue", ".win-continue", ".briefing-start", ".briefing-next",
  ".kr-actions.is-shown .primary-button", ".cr-archive.is-shown .primary-button", ".kr-actions-top .kr-quiet", ".cr-skip", ".film-skip",
  ".cs-next", ".finale-actions .primary-button", ".finale-skip",
  ".prologue-controls .ghost-button:not(.prologue-skip)", ".cine-start", ".cine-chips .ghost-button:last-child",
  ".roster-open", ".intro-wait", ".shot-chest .primary-button", ".stage .primary-button", ".primary-button",
];
const BACK = ["[data-prev]", ".back-link", ".kr-actions.is-shown .ghost-button", ".cr-archive.is-shown .ghost-button"];
const CHOICES = ".answer-option, .person-card, .bonus-option";
const LINES = "[data-enter=next], .nb-team-line input, .gm-teams input";
const KEEP_IN = new Set(["4", "7", "8"]); // leaving these rooms in the middle loses what was done: only with a click

const shown = (el) => !el.disabled && !el.closest("[inert], [aria-hidden=true]") && (el.checkVisibility ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : el.getClientRects().length > 0);
const first = (scope, list) => { for (const s of list) { const el = [...scope.querySelectorAll(s)].find(shown); if (el) return el; } return null; };

function press(el) {
  el.classList.remove("is-key-pressed");
  void el.offsetWidth;
  el.classList.add("is-key-pressed");
  window.setTimeout(() => el.classList.remove("is-key-pressed"), 420);
  el.click();
}
function step(list, from, by) {
  const at = list.indexOf(from);
  const next = at < 0 ? list[by > 0 ? 0 : list.length - 1] : list[at + by];
  next?.focus();
  next?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  return next;
}

function onKey(event) {
  if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
  if (document.documentElement.classList.contains("gm-open") && !event.target.closest?.(".gm-drawer")) return;
  const target = event.target instanceof Element ? event.target : document.body;
  const field = target.closest("input:not([type=checkbox], [type=range], [type=file]), textarea, select, [contenteditable=true]");
  const key = event.key;

  if (field) {
    if (!field.matches(LINES)) return; // the crossword and the like have an Enter of their own
    const by = key === "Enter" || key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0;
    if (!by) return;
    event.preventDefault();
    const lines = [...document.querySelectorAll(LINES)].filter(shown);
    const next = step(lines, field, by);
    if (next) next.select?.();
    else if (by > 0) field.closest("form")?.querySelector("[type=submit]")?.focus();
    return;
  }
  if (target.closest(".gm-drawer")) return;
  const scope = document.querySelector(".bonus-layer") || document.querySelector(".scene-stage");
  if (!scope) return;
  const own = scope.querySelector("[data-keys=own]");
  const choices = [...scope.querySelectorAll(CHOICES)].filter(shown);

  if (/^[1-9]$/.test(key) && choices[key - 1]) { event.preventDefault(); if (!event.repeat) { choices[key - 1].focus(); press(choices[key - 1]); } return; }
  if (own) return;
  if ((key === "ArrowDown" || key === "ArrowUp") && choices.length) { event.preventDefault(); step(choices, target, key === "ArrowDown" ? 1 : -1); return; }
  const onButton = target.closest("button, a, summary, [role=button]");
  const goesOn = key === "ArrowLeft" || key === "PageDown" || (key === "Enter" && !onButton);
  const goesBack = key === "ArrowRight" || key === "PageUp";
  if ((!goesOn && !goesBack) || (event.repeat && (goesOn || goesBack))) return;
  if (goesBack && !document.querySelector(".bonus-layer") && KEEP_IN.has(scope.dataset.room)) return;
  const button = scope.matches(".bonus-layer") ? scope.querySelector(".bonus-back") : first(scope, goesOn ? NEXT : BACK);
  if (!button) return;
  event.preventDefault();
  press(button);
}

export function useKeyboard() {
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
