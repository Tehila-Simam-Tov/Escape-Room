// Five pictures for each of the 12 rooms (img/rooms-art/room-XX-N.webp).
// 1-4 drift slowly (with room-XX-activity.webp first, when there is one) behind the room; 5 (the lit passage out) is behind the key reveal.
const files = import.meta.glob("../img/rooms-art/*.webp", { eager: true, import: "default" });

export const ROOM_ART = Object.fromEntries(
  Array.from({ length: 12 }, (_, i) => {
    const id = i + 1;
    // Each picture keeps its own place; a missing one (e.g. room-05-1) is null, and the room's own photo takes its turn instead.
    const list = [1, 2, 3, 4, 5].map((n) => files[`../img/rooms-art/room-${String(id).padStart(2, "0")}-${n}.webp`] || null);
    const activity = files[`../img/rooms-art/room-${String(id).padStart(2, "0")}-activity.webp`];
    // room-XX-activity.webp, when present, joins the turns behind the activity: it comes first, then 1-4 (each 14 seconds).
    const slides = list.some(Boolean) ? list.slice(0, 4) : [];
    return [id, { slides: activity ? [activity, ...slides] : slides, exit: list[4] }];
  }),
);
