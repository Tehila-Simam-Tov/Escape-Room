// MEDIA_MANIFEST: every picture and recording of the escape room, in one place.
// Each scene has: id, title, aspectRatio, palette, lighting, promptEn (for an image / video generator),
// localPath (the file in the project), src (the file the app serves) and fallbackGradient
// (shown behind the picture, and instead of it if the file is missing, so a picture never shows as broken).
//
// To replace a picture: put the new file in the project and change its import below (or its localPath + import).
// The real recordings of room 5 and the real trios of room 10 can also be set from the game master drawer
// (Ctrl+Shift+M), without editing code.
import { DESERT } from "./desert.js";
import { loadOverrides, cleanLink } from "./overrides.js";
import room01 from "../img/pictures-extra_image2.webp";
import room02 from "../img/pictures-extra_image3.webp";
import room03 from "../img/pictures-extra_image5.webp";
import room04 from "../img/pictures_image9.webp";
import room05 from "../img/escape-room_image2.webp";
import room06 from "../img/pictures_image16.webp";
import room07 from "../img/escape-room_image25.webp";
import room08 from "../img/pictures_image7.webp";
import room09 from "../img/pictures_image11.webp";
import room10 from "../img/pictures_image15.webp";
import room11 from "../img/escape-room_image20.webp";
import room12 from "../img/pictures_image22.webp";
import stationImage from "../img/pictures_image1.webp";
import scrollImage from "../img/pictures_image6.webp";

const BASE = import.meta.env.BASE_URL;
const PUBLIC = (path) => `${BASE}${path}`;

const STYLE = "cinematic dramatic lighting, shallow depth of field, warm gold-brown-black grade, ancient Judean desert, photorealistic, no text, no watermark";

// ---------------------------------------------------------------- the opening
export const GATE = {
  id: "gate",
  title: "שער המדבר",
  aspectRatio: "16:9",
  palette: ["#2B1C10", "#070504", "#F7D67C"],
  lighting: "late afternoon sun, long shadows, wind lifting sand",
  promptEn: `Wide Judean desert dunes in late afternoon, wind moving sand, an ancient wooden chest half buried, a sun glint on its metal with the number 12 engraved, ${STYLE}`,
  localPath: "img/desert/plain.jpg",
  src: DESERT.plain,
  fallbackGradient: "linear-gradient(180deg, #2B1C10 0%, #16100B 55%, #070504 100%)",
};

export const PROLOGUE_MEDIA = [
  { id: "prologue-1", title: "רוח מן המדבר", photo: DESERT.hills, localPath: "img/desert/hills.jpg", lighting: "high sun, heat haze", palette: ["#3A2716", "#C8963E", "#F7D67C"], promptEn: `Golden hills of the Judean desert under a high sun, heat haze, a faint golden bell glow in the distance, ${STYLE}` },
  { id: "prologue-2", title: "השביל שבין הצוקים", photo: DESERT.wadi, localPath: "img/desert/wadi.jpg", lighting: "honey-colored cliffs, side light", palette: ["#2B1C10", "#B07A3A", "#EAD9B7"], promptEn: `A narrow wadi between honey-colored cliffs, an ibex standing on a rock ledge looking down, a hidden path climbing the cliff, ${STYLE}` },
  { id: "prologue-3", title: "המערה הנסתרת", photo: DESERT.canyon, localPath: "img/desert/canyon.jpg", lighting: "amber light from a crack in the rock (#FF9424)", palette: ["#120B08", "#FF9424", "#6F4E2B"], promptEn: `Inside a hidden desert cave, cool shadows, warm amber light pouring from a crack in the wall, hands brushing sand off warm metal, ${STYLE}` },
  { id: "prologue-4", title: "התיבה", photo: DESERT.plateau, localPath: "img/desert/plateau.jpg", lighting: "dust in a single beam of light", palette: ["#241911", "#C8963E", "#070504"], promptEn: `An ancient dark cedar chest covered in desert dust, twelve brass locks on its front, golden engraved letters on the lid, ${STYLE}` },
  { id: "prologue-5", title: "התיבה מתעוררת", photo: DESERT.hills, localPath: "img/desert/hills.jpg", lighting: "flickering metal, sound waves of light", palette: ["#070504", "#F7D67C", "#FF9424"], promptEn: `The ancient chest awakening, its brass locks flickering with light, golden sound waves rippling through a dark cave, ${STYLE}` },
].map((scene) => ({ aspectRatio: "16:9", fallbackGradient: `radial-gradient(ellipse at 50% 30%, ${scene.palette[1]}55, transparent 60%), linear-gradient(180deg, ${scene.palette[0]}, #070504)`, src: scene.photo, ...scene }));

export const HUB = {
  id: "hub",
  title: "תחנת המחקר",
  aspectRatio: "16:9",
  palette: ["#16100B", "#C8963E", "#EAD9B7"],
  lighting: "lantern light over a desk, the chest in the center",
  promptEn: `An old desert research station built around a found chest, a map of the desert with twelve stations joined by lines of light, a printer's type case, ${STYLE}`,
  localPath: "img/pictures_image1.png",
  src: stationImage,
  fallbackGradient: "radial-gradient(ellipse at 50% 40%, #3B2618, #16100B 70%, #070504)",
};

// ---------------------------------------------------------------- the twelve rooms
// bg / accent are the room's own colors (they tint the room's screens, frames and light).
const ROOM_SPECS = [
  { id: 1, src: room01, localPath: "img/pictures-extra_image2.png", bg: "#1A140F", accent: "#F8DC88", aspectRatio: "4:3", lighting: "lens light over an investigator's desk", promptEn: `An investigator's desk with a large brass magnifying glass, photographs and close-ups pinned around, lens light, ${STYLE}`, inQuestions: "Close-ups: even light on the object so it is recognizable once solved, no watermarks." },
  { id: 2, src: room02, localPath: "img/pictures-extra_image3.png", bg: "#261911", accent: "#DDA94B", aspectRatio: "4:3", lighting: "gold spotlights on framed portraits", promptEn: `A warm wooden gallery with gilded frames of expressive faces, gold spotlights, ${STYLE}`, inQuestions: "Face reading: a clear desert line illustration with anchor points (x, y in %) for the pulsing marker." },
  { id: 3, src: room03, localPath: "img/pictures-extra_image5.png", bg: "#12100E", accent: "#D9C39E", aspectRatio: "3:4", lighting: "a soft beam on a dark case file", promptEn: `A dark leather case file with a portrait photograph under a soft beam of light, charcoal stone background, ${STYLE}` },
  { id: 4, src: room04, localPath: "img/pictures_image9.png", bg: "#100906", accent: "#FF9A24", danger: "#D63426", aspectRatio: "16:9", lighting: "amber alarm lights, turning gears", promptEn: `Dark rock wall with turning brass gears and glowing amber alarm lamps, golden keys scattered, ${STYLE}` },
  { id: 5, src: room05, localPath: "img/escape-room_image2.png", bg: "#1F160E", accent: "#F6D27A", aspectRatio: "16:9", lighting: "champagne-gold echoing hall", promptEn: `A resonant ancient hall in dark champagne gold, floating musical notes of light, an old recording device, ${STYLE}` },
  { id: 6, src: room06, localPath: "img/pictures_image16.png", bg: "#19100B", accent: "#FFF3D4", aspectRatio: "3:4", lighting: "a single ray of light on a central book", promptEn: `A tall dark mahogany library of holy books, a single ray of light falling on one open book in the center, ${STYLE}` },
  { id: 7, src: room07, localPath: "img/escape-room_image25.png", bg: "#231811", accent: "#DFC79A", seal: "#8B1D1D", aspectRatio: "3:4", lighting: "archive lamp over open drawers", promptEn: `An old archive with open wooden drawers, parchment files tied with string, red wax seals, ${STYLE}` },
  { id: 8, src: room08, localPath: "img/pictures_image7.png", bg: "#161310", accent: "#DDA94B", aspectRatio: "4:3", lighting: "engraved bronze board, mechanical", promptEn: `A mechanical engraved dark bronze board with rows of letter tiles, gears behind it, ${STYLE}` },
  { id: 9, src: room09, localPath: "img/pictures_image11.png", bg: "#1E150D", accent: "#C8963E", aspectRatio: "1:1", lighting: "metallic sparkle on coins", promptEn: `A simple bowl of gold coins glowing softly on dark wood, restraint and calm, ${STYLE}` },
  { id: 10, src: room10, localPath: "img/pictures_image15.png", bg: "#241B14", accent: "#F5E9CE", aspectRatio: "1:1", lighting: "soft light on a wall of albums", promptEn: `A soft cream and wood wall of family photo albums gently lit, ${STYLE}`, inQuestions: "Childhood trios: identical frame for the 3 photos, object-fit cover, object-position top so heads are never cut." },
  { id: 11, src: room11, localPath: "img/escape-room_image20.png", bg: "#17100B", accent: "#C5A672", seal: "#8B1D1D", panel: "#2E2016", aspectRatio: "4:3", lighting: "a giant open leather book", promptEn: `A giant open dark leather book with a red ribbon bookmark and a copper clasp, on a flat desert rock at sunset, ${STYLE}`, inQuestions: "Derech eretz: a clean, clear illustration of the situation, with the Torah source tag at the bottom of the card." },
  { id: 12, src: room12, localPath: "img/pictures_image22.png", bg: "#241C13", accent: "#FFF3D4", dawn: "#FFF3D4", aspectRatio: "16:9", lighting: "soft dawn gold, a gently lit sanctuary", promptEn: `A gently lit ancient sanctuary in soft dawn gold, a glowing heart-shaped lock, ${STYLE}` },
];

export const ROOM_MEDIA = Object.fromEntries(ROOM_SPECS.map((room) => [room.id, {
  ...room,
  id: `room-${String(room.id).padStart(2, "0")}`,
  palette: [room.bg, room.accent, room.danger || room.seal || room.dawn].filter(Boolean),
  fallbackGradient: room.dawn
    ? `radial-gradient(ellipse at 50% 20%, ${room.dawn}66, transparent 60%), linear-gradient(180deg, ${room.bg}, #070504)`
    : `radial-gradient(ellipse at 50% 35%, ${room.accent}33, transparent 62%), linear-gradient(180deg, ${room.bg}, #070504)`,
}]));

// The CSS variables that give each room its colors.
export function roomPaletteStyle(lockId) {
  const room = ROOM_MEDIA[lockId];
  if (!room) return {};
  return {
    "--room-bg": room.bg,
    "--room-accent": room.accent,
    "--room-fallback": room.fallbackGradient,
    ...(room.danger ? { "--room-danger": room.danger } : {}),
    ...(room.seal ? { "--room-seal": room.seal } : {}),
    ...(room.panel ? { "--room-panel": room.panel } : {}),
  };
}

// ---------------------------------------------------------------- the finale
export const FINALE = {
  id: "finale",
  title: "פתיחת התיבה",
  aspectRatio: "16:9",
  palette: ["#261E14", "#FFF0C2", "#F7D67C"],
  lighting: "first light of dawn over the desert mountains",
  promptEn: `The ancient chest opening at dawn, twelve locks glowing one by one, an illuminated scroll tied with a golden ribbon rising from the chest, golden light particles, ${STYLE}`,
  localPath: "img/pictures_image6.png",
  src: scrollImage,
  backdrop: DESERT.palms,
  fallbackGradient: "radial-gradient(ellipse at 50% 30%, #FFF0C255, transparent 60%), linear-gradient(180deg, #261E14, #070504)",
};

// ---------------------------------------------------------------- room 5: the greeting recordings
// The files in public/rooms/voices/ are simulations. Replace them with the real recordings of Abba, Ima
// and the sister (same file names), or set a link for each one in the game master drawer.
export const VOICE_PEOPLE = ["אבא", "אמא", "אחות"];
const DEFAULT_RECORDINGS = [
  { file: "voice-01.mp3", who: "אמא" },
  { file: "voice-02.mp3", who: "אבא" },
  { file: "voice-03.mp3", who: "אחות" },
  { file: "voice-04.mp3", who: "אבא" },
  { file: "voice-05.mp3", who: "אמא" },
  { file: "voice-06.mp3", who: "אחות" },
  { file: "voice-07.mp3", who: "אבא" },
  { file: "voice-08.mp3", who: "אמא" },
  { file: "voice-09.mp3", who: "אחות" },
  { file: "voice-10.mp3", who: "אבא" },
];

// ---------------------------------------------------------------- room 10: the childhood trios
// photoSlots: the 3 pictures; realName: the 3 names revealed to the audience.
// The pictures in public/rooms/trios/ are temporary placeholders.
const DEFAULT_TRIPLETS = Array.from({ length: 10 }, (_, i) => {
  const n = String(i + 1).padStart(2, "0");
  return {
    photoSlots: [1, 2, 3].map((k) => `rooms/trios/trio-${n}-${k}.svg`),
    realName: [`שם ${i * 3 + 1}`, `שם ${i * 3 + 2}`, `שם ${i * 3 + 3}`],
    note: "",
  };
});

// The manifest merged with what the game master set (read once when the app loads).
const overrides = typeof window !== "undefined" ? loadOverrides() : { recordings: {}, triplets: {}, narration: {} };

export const recordings = DEFAULT_RECORDINGS.map((rec, i) => {
  const o = overrides.recordings[i] || {};
  const link = cleanLink(o.src);
  return {
    id: `recording-${String(i + 1).padStart(2, "0")}`,
    src: link || PUBLIC(`rooms/voices/${rec.file}`),
    who: VOICE_PEOPLE.includes(o.who) ? o.who : rec.who,
    isPlaceholder: !link,
  };
});

export const triplets = DEFAULT_TRIPLETS.map((trio, i) => {
  const o = overrides.triplets[i] || {};
  const photos = trio.photoSlots.map((path, k) => cleanLink(o.photoSlots?.[k]) || PUBLIC(path));
  const names = trio.realName.map((name, k) => (typeof o.realName?.[k] === "string" && o.realName[k].trim()) || name);
  const replaced = trio.photoSlots.map((_, k) => Boolean(cleanLink(o.photoSlots?.[k])));
  const named = trio.realName.map((_, k) => Boolean(typeof o.realName?.[k] === "string" && o.realName[k].trim()));
  return {
    id: `trio-${String(i + 1).padStart(2, "0")}`,
    photoSlots: photos,
    realName: names,
    note: typeof o.note === "string" ? o.note : trio.note,
    pending: photos.map((_, k) => !replaced[k] || !named[k]),
  };
});

export const DEFAULTS = { recordings: DEFAULT_RECORDINGS, triplets: DEFAULT_TRIPLETS };

export const MEDIA_MANIFEST = {
  gate: GATE,
  prologue: PROLOGUE_MEDIA,
  hub: HUB,
  rooms: ROOM_MEDIA,
  finale: FINALE,
  recordings,
  triplets,
};

// A CSS background that shows the picture over its fallback gradient.
export function backdrop(src, fallback) {
  return src ? `url("${src}"), ${fallback}` : fallback;
}
