// Collects every narration line the game speaks, and records each one with a natural Hebrew voice.
// Run: npm run narration   (needs Python with: pip install edge-tts imageio-ffmpeg)
import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { cleanNarration, narrationKey } from "./narration-key.js";
import { ROOM_OPENINGS, ROOM_FINALES, SECTION_LINES, STORY_LINES, GATE_LINES, WAKE_LINE, CALL_LINE, CHEST_INTRO, CROSSWORD_LINE, RAPID_LINE, BEFORE_OPEN_LINE, FINALE_LINES } from "../src/rooms/narration-lines.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(path.join(root, "src/main.jsx"), "utf8");

// Evaluate the story data block (HEROINE … LOCKS) with harmless stand-ins for images and photos.
const start = source.indexOf("const HEROINE");
const end = source.indexOf("function createInitialState");
const block = source.slice(start, end);
const anything = new Proxy({}, { get: () => "" });
const names = [...new Set(source.slice(0, start).match(/\b[A-Za-z_]\w*\b/g))].filter((n) => !/^(import|from|const|function|return|React|let|var)$/.test(n));
const evaluate = new Function(...names, `${block}\nreturn { HEROINE, PROLOGUE, STORY, LOCKS };`);
const { HEROINE, PROLOGUE, STORY, LOCKS } = evaluate(...names.map(() => anything));

// Every line, with a clear file name (by its place in the game) and its mood: the mood sets the voice's pace,
// pitch and the pauses between sentences (see MOODS in scripts/tts.py).
const lines = [];
const add = (name, text, mood) => { if (text) lines.push({ name, text, mood }); };
const two = (n) => String(n).padStart(2, "0");
// The opening, in the order it is told.
STORY_LINES.forEach((t, i) => add(`opening-${i + 1}-story`, t, "opening"));
add("opening-3-chest-sand", GATE_LINES[2], "discovery");
add("opening-4-chest-locks", GATE_LINES[3], "mystery");
add("opening-5-chest-engraving", GATE_LINES[4], "mystery");
add("opening-6-chest-wakes", WAKE_LINE, "mystery");
add("opening-7-call", CALL_LINE, "invite");
add("chest-intro", CHEST_INTRO, "invite");
// Same rules as roomOpening() / roomFinale() in main.jsx.
LOCKS.forEach((lock) => {
  add(`room-${two(lock.id)}-opening`, ROOM_OPENINGS[lock.id] || `${lock.virtue}. ${STORY[lock.id]?.chapter || ""} ${lock.intro}`, lock.kind === "rapid" ? "alarm" : lock.id === 12 ? "mystery" : "room");
  add(`room-${two(lock.id)}-success`, ROOM_FINALES[lock.id] || `המנעול נפתח. ${STORY[lock.id]?.reveal || ""}`, lock.id === 12 ? "ending" : "success");
});
Object.entries(SECTION_LINES).forEach(([section, t]) => add(`task-${section}`, t, "room"));
add("task-crossword", CROSSWORD_LINE, "success");
add("task-speed", RAPID_LINE, "alarm");
add("finale-1-before-open", BEFORE_OPEN_LINE, "ending");
FINALE_LINES.forEach((t, i) => add(`finale-${i + 2}`, t, "ending"));
// Fixed lines written directly as narrate(`...`) in the code (main.jsx and the room components).
const roomDir = path.join(root, "src/rooms");
const worldDir = path.join(root, "src/world");
// The older 3D finale files are not imported by the game: their lines are not recorded.
const unused = /^(ChestFinale3D|ChestFinaleCinema)\.jsx$/;
const jsxIn = (dir) => readdirSync(dir).filter((f) => f.endsWith(".jsx") && !unused.test(f)).map((f) => readFileSync(path.join(dir, f), "utf8"));
const sources = [source, ...jsxIn(roomDir), ...jsxIn(worldDir), ...jsxIn(path.join(worldDir, "finale-photo"))].join("\n");
for (const match of sources.matchAll(/narrate\(\s*[`"]([^`"]*)[`"]\s*\)/g)) {
  const text = match[1];
  const placeholders = text.match(/\$\{[^}]+\}/g) || [];
  if (placeholders.every((p) => p === "${HEROINE}")) {
    const t = text.replaceAll("${HEROINE}", HEROINE);
    add(`extra-${narrationKey(t)}`, t, "room");
  }
}

// One file per distinct text (the first name wins when two places say the same words).
const items = [...new Map(lines.map((l) => [narrationKey(l.text), { key: narrationKey(l.text), name: l.name, mood: l.mood, text: cleanNarration(l.text) }])).values()];
const outDir = path.join(root, "public/narration");
const listPath = path.join(root, "scripts/narration-texts.json");
writeFileSync(listPath, JSON.stringify(items, null, 2));
console.log(`${items.length} narration lines`);

const python = process.platform === "win32" ? "python" : "python3";
execFileSync(python, [path.join(root, "scripts/tts.py"), listPath, outDir], { stdio: "inherit" });

// Remove recordings that no longer belong to a line, and write the manifest the game reads (text key → file name).
const keep = new Set(items.map((i) => `${i.name}.mp3`));
if (existsSync(outDir)) readdirSync(outDir).forEach((f) => { if (f.endsWith(".mp3") && !keep.has(f)) unlinkSync(path.join(outDir, f)); });
const ready = Object.fromEntries(items.filter((i) => existsSync(path.join(outDir, `${i.name}.mp3`))).map((i) => [i.key, i.name]));
writeFileSync(path.join(root, "src/narration-manifest.json"), JSON.stringify(ready, null, 1));
const missing = items.filter((i) => !ready[i.key]);
console.log(`${Object.keys(ready).length} of ${items.length} recordings ready`);
if (missing.length) console.log("still missing (run again):", missing.map((i) => i.name).join(", "));
