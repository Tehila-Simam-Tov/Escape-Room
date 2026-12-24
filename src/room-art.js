// Five pictures for each of the 12 rooms (img/rooms-art/room-XX-N.webp).
// 1-4 drift slowly behind the room; 5 (the lit passage out) is behind the key reveal.
const files = import.meta.glob("../img/rooms-art/*.webp", { eager: true, import: "default" });

export const ROOM_ART = Object.fromEntries(
  Array.from({ length: 12 }, (_, i) => {
    const id = i + 1;
    const list = [1, 2, 3, 4, 5].map((n) => files[`../img/rooms-art/room-${String(id).padStart(2, "0")}-${n}.webp`]).filter(Boolean);
    return [id, { slides: list.slice(0, 4), exit: list[4] }];
  }),
);
