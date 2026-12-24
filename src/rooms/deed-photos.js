// Room 7: one picture for each deed (img/deeds/<image>.webp, .png, .jpg or .svg — the `image` of each pair in main.jsx).
// A photo wins over the drawn .svg of the same name (scripts/make-deed-art.py draws the .svg set).
// The deeds are shown one at a time in DEED_ORDER; a missing file shows the archive placeholder instead.
import credits from "./deed-credits.json";

const files = import.meta.glob("../../img/deeds/*.{webp,png,jpg,jpeg,svg}", { eager: true, import: "default" });
const EXTENSIONS = ["webp", "png", "jpg", "jpeg", "svg"];

export const DEED_ORDER = [
  "crown", "remedies", "ravens", "window-rope", "bed", "newborns", "ark", "baby", "wheat", "provisions",
  "gleanings", "guest-house", "tent", "long-arm", "flour-oil", "upper-room", "bridal-gown", "red-cord", "camels",
];

export const deedPhoto = (key) => EXTENSIONS.map((ext) => files[`../../img/deeds/${key}.${ext}`]).find(Boolean) || null;

// { key: { name, author, license, url } } for the credits list on the opening screen.
export const DEED_CREDITS = Object.values(credits);
