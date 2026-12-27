import film from "../../../img/finale/finale.mp4";
export const FINALE_FILM = film;

let asked = false;
// Brings the film into the browser's cache while the last code is being solved.
export function preloadFinale() {
  if (asked) return;
  asked = true;
  fetch(film).then((r) => r.blob()).catch(() => { asked = false; });
}
