// Temporary pictures for room 10 (public/rooms/trios/trio-NN-K.svg): old-photo style frames with a child's silhouette.
// Replace them with the real childhood pictures (and update TRIOS in src/rooms/content.js).
import { writeFileSync, mkdirSync } from "node:fs";
const out = new URL("../public/rooms/trios/", import.meta.url);
mkdirSync(out, { recursive: true });
const tones = [["#e9d8b8", "#b89466", "#6e5236"], ["#dfe3dc", "#9aa79a", "#4f5a52"], ["#efd9c4", "#c49a7c", "#74503c"], ["#e4dccb", "#a99c84", "#5e5444"]];
for (let q = 1; q <= 10; q += 1) {
  for (let k = 1; k <= 3; k += 1) {
    const [paper, mid, ink] = tones[(q + k) % tones.length];
    const seed = q * 7 + k * 13;
    const headX = 120 + ((seed * 17) % 30) - 15;
    const headR = 34 + (seed % 9);
    const sh = 118 + (seed % 22);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 300" width="480" height="600">
  <defs>
    <radialGradient id="g" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="${paper}"/><stop offset="1" stop-color="${mid}"/></radialGradient>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${seed}"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .22  0 0 0 0 .12  0 0 0 .22 0"/></filter>
  </defs>
  <rect width="240" height="300" fill="url(#g)"/>
  <circle cx="${headX}" cy="112" r="${headR}" fill="${ink}" opacity=".78"/>
  <path d="M${headX - sh / 2 - 20} 300 C ${headX - sh / 2} ${170 + headR / 2} ${headX + sh / 2} ${170 + headR / 2} ${headX + sh / 2 + 20} 300Z" fill="${ink}" opacity=".78"/>
  <rect width="240" height="300" filter="url(#grain)"/>
  <rect x="6" y="6" width="228" height="288" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>
  <text x="120" y="40" text-anchor="middle" direction="rtl" font-family="Arial, sans-serif" font-size="17" font-weight="700" fill="${ink}">תמונה זמנית</text>
  <text x="120" y="276" text-anchor="middle" direction="rtl" font-family="Arial, sans-serif" font-size="15" fill="${ink}">שלישייה ${q} · תמונה ${k}</text>
</svg>`;
    writeFileSync(new URL(`trio-${String(q).padStart(2, "0")}-${k}.svg`, out), svg);
  }
}
console.log("30 placeholders written");
