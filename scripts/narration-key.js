// Shared by the game and the build script: turns a narration text into a stable file name.
export function cleanNarration(text) {
  return String(text || "").replace(/[״"]/g, "").replace(/\s+/g, " ").trim();
}

export function narrationKey(text) {
  const clean = cleanNarration(text);
  let h = 0x811c9dc5;
  for (let i = 0; i < clean.length; i += 1) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}
