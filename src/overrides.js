// Edits made by the game master (team names live in the game state; everything else lives here):
// links to the real recordings, the real names and photos of the trios, and replacement narration texts.
// Stored in localStorage, and can be exported to / imported from a JSON file.

export const OVERRIDES_KEY = "secret-box-gm-v1";

const EMPTY = { recordings: {}, triplets: {}, narration: {} };

export function loadOverrides() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(OVERRIDES_KEY) || "null");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return structuredClone(EMPTY);
    return {
      recordings: raw.recordings && typeof raw.recordings === "object" ? raw.recordings : {},
      triplets: raw.triplets && typeof raw.triplets === "object" ? raw.triplets : {},
      narration: raw.narration && typeof raw.narration === "object" ? raw.narration : {},
    };
  } catch {
    return structuredClone(EMPTY);
  }
}

export function saveOverrides(overrides) {
  try {
    window.localStorage.setItem(OVERRIDES_KEY, JSON.stringify(overrides));
    return true;
  } catch (error) {
    console.error("Could not save the game master edits.", error);
    return false;
  }
}

// Only strings that look like a path or a web address are accepted as media links.
export function cleanLink(value) {
  const v = typeof value === "string" ? value.trim() : "";
  if (!v) return "";
  if (/^(https?:\/\/|\/|\.\/|data:audio\/|data:image\/|blob:)/i.test(v) || /^[\w\-./]+\.(mp3|m4a|wav|ogg|jpg|jpeg|png|webp|svg)$/i.test(v)) return v;
  return "";
}
