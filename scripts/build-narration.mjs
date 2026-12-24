// Collects every narration line the game speaks, and records each one with a natural Hebrew voice.
// Run: npm run narration   (needs Python with: pip install edge-tts)
import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { cleanNarration, narrationKey } from "./narration-key.js";
import { ROOM_OPENINGS, ROOM_FINALES, SECTION_LINES } from "../src/rooms/narration-lines.js";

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

const lines = [];
PROLOGUE.forEach((scene) => lines.push(`${scene.title}. ${scene.text}`));
// Same rules as roomOpening() / roomFinale() in main.jsx.
LOCKS.forEach((lock) => {
  lines.push(ROOM_OPENINGS[lock.id] || `${lock.virtue}. ${STORY[lock.id]?.chapter || ""} ${lock.intro}`);
  lines.push(ROOM_FINALES[lock.id] ? `המנעול נפתח. ${ROOM_FINALES[lock.id]}` : `המנעול נפתח. ${STORY[lock.id]?.reveal || ""}`);
});
Object.values(SECTION_LINES).forEach((line) => lines.push(line));
// Fixed lines written directly as narrate(`...`) in the code (main.jsx and the room components).
const roomDir = path.join(root, "src/rooms");
const worldDir = path.join(root, "src/world");
const jsxIn = (dir) => readdirSync(dir).filter((f) => f.endsWith(".jsx")).map((f) => readFileSync(path.join(dir, f), "utf8"));
const sources = [source, ...jsxIn(roomDir), ...jsxIn(worldDir), ...jsxIn(path.join(worldDir, "finale-photo"))].join("\n");
for (const match of sources.matchAll(/narrate\(\s*[`"]([^`"]*)[`"]\s*\)/g)) {
  const text = match[1];
  const placeholders = text.match(/\$\{[^}]+\}/g) || [];
  if (placeholders.every((p) => p === "${HEROINE}")) lines.push(text.replaceAll("${HEROINE}", HEROINE));
}

const items = [...new Map(lines.map((t) => [narrationKey(t), { key: narrationKey(t), text: cleanNarration(t) }])).values()];
const outDir = path.join(root, "public/narration");
const listPath = path.join(root, "scripts/narration-texts.json");
writeFileSync(listPath, JSON.stringify(items, null, 2));
console.log(`${items.length} narration lines`);

const python = process.platform === "win32" ? "python" : "python3";
execFileSync(python, [path.join(root, "scripts/tts.py"), listPath, outDir], { stdio: "inherit" });

// Remove recordings of lines that no longer exist, and write the manifest the game reads.
const keep = new Set(items.map((i) => i.key));
if (existsSync(outDir)) readdirSync(outDir).forEach((f) => { if (f.endsWith(".mp3") && !keep.has(f.slice(0, -4))) unlinkSync(path.join(outDir, f)); });
const ready = items.filter((i) => existsSync(path.join(outDir, `${i.key}.mp3`))).map((i) => i.key);
writeFileSync(path.join(root, "src/narration-manifest.json"), JSON.stringify(ready));
console.log(`${ready.length} recordings ready`);
