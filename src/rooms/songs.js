// Room 5 — the melody game ("היכל הצלילים").
//
// How to add a song:
//   1. Put the audio file in  public/rooms/songs/  (for example song-01.mp3).
//      Use only songs you have permission to use.
//   2. Fill in the entry below: the real name in `title`, two other song names in `wrong`.
//   3. `start` = the second in the file where the clip begins; `seconds` = clip length (about 10).
//
// While no entry has a title, the room keeps its current questions.
export const SONGS = [
  { file: "song-01.mp3", title: "", wrong: ["", ""], start: 0, seconds: 10 },
  { file: "song-02.mp3", title: "", wrong: ["", ""], start: 0, seconds: 10 },
  { file: "song-03.mp3", title: "", wrong: ["", ""], start: 0, seconds: 10 },
  { file: "song-04.mp3", title: "", wrong: ["", ""], start: 0, seconds: 10 },
  { file: "song-05.mp3", title: "", wrong: ["", ""], start: 0, seconds: 10 },
  { file: "song-06.mp3", title: "", wrong: ["", ""], start: 0, seconds: 10 },
  { file: "song-07.mp3", title: "", wrong: ["", ""], start: 0, seconds: 10 },
  { file: "song-08.mp3", title: "", wrong: ["", ""], start: 0, seconds: 10 },
  { file: "song-09.mp3", title: "", wrong: ["", ""], start: 0, seconds: 10 },
  { file: "song-10.mp3", title: "", wrong: ["", ""], start: 0, seconds: 10 },
];
