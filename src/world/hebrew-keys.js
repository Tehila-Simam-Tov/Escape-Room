// The Hebrew keyboard. A key gives its letter even when the computer is still set to English.
export const KEY_ROWS = ["קראטופ", "שדגכעיחל", "זסבהנמצת"];
const BY_CODE = {
  KeyE: "ק", KeyR: "ר", KeyT: "א", KeyY: "ט", KeyU: "ו", KeyI: "נ", KeyO: "מ", KeyP: "פ",
  KeyA: "ש", KeyS: "ד", KeyD: "ג", KeyF: "כ", KeyG: "ע", KeyH: "י", KeyJ: "ח", KeyK: "ל", KeyL: "כ", Semicolon: "פ",
  KeyZ: "ז", KeyX: "ס", KeyC: "ב", KeyV: "ה", KeyB: "נ", KeyN: "מ", KeyM: "צ", Comma: "ת", Period: "צ",
};
const PLAIN = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
export const plainLetter = (letter) => PLAIN[letter] || letter;
export function hebrewLetter(event) {
  if (event.ctrlKey || event.altKey || event.metaKey) return null;
  if (/^[א-ת]$/.test(event.key)) return plainLetter(event.key);
  return /^[a-z]$/i.test(event.key) ? BY_CODE[event.code] || null : null;
}
