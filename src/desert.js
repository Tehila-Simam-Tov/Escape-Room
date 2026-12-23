// Real photographs of the Judean Desert (Wikimedia Commons) used as cinematic backdrops.
import plain from "../img/desert/plain.webp";
import plateau from "../img/desert/plateau.webp";
import hills from "../img/desert/hills.webp";
import canyon from "../img/desert/canyon.webp";
import palms from "../img/desert/palms.webp";
import wadi from "../img/desert/wadi.webp";
import spring from "../img/desert/spring.webp";

export const DESERT = { plain, plateau, hills, canyon, palms, wadi, spring };

// Backdrop for each of the 12 rooms: [photo, light]. (canyon and palms show fields and a planted grove: not used.)
export const ROOM_SCENES = {
  1: [plateau, "day"],
  2: [wadi, "day"],
  3: [spring, "day"],
  4: [wadi, "day"],
  5: [hills, "golden"],
  6: [hills, "day"],
  7: [plateau, "day"],
  8: [plateau, "golden"],
  9: [wadi, "golden"],
  10: [wadi, "golden"],
  11: [hills, "golden"],
  12: [plain, "golden"],
};

export const PHOTO_CREDITS = [
  { name: "מישור במדבר יהודה", author: "Mujaddara", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:-_panoramio_(2902).jpg" },
  { name: "רמת המדבר", author: "Manigal", license: "Public domain", url: "https://commons.wikimedia.org/wiki/File:Desertplateau1.jpg" },
  { name: "מצוקי דרגות", author: "Gilgamesh", license: "Public domain", url: "https://commons.wikimedia.org/wiki/File:Dragot.JPG" },
  { name: "עין אל-גרבה", author: "Uri", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Ein_Al_Garbana.JPG" },
  { name: "תמרים בעין גדי", author: "PikiWiki Israel", license: "CC BY 2.5", url: "https://commons.wikimedia.org/wiki/File:132053_dates_in_ein_gedi_PikiWiki_Israel.jpg" },
  { name: "נחל בעין גדי", author: "Jan Helebrant", license: "CC0", url: "https://commons.wikimedia.org/wiki/File:2010-06-18_09-06-37_Israel_Ejn_Gedi_JH_(52783022586).jpg" },
  { name: "מפתח עתיק (נצבע בזהב)", author: "Pethrus, Adiblol", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Ancient_warded_lock_key_transparent.png" },
  { name: "מפל בעין גדי", author: "Jan Helebrant", license: "CC0", url: "https://commons.wikimedia.org/wiki/File:2010-06-18_09-24-46_Israel_Ejn_Gedi_JH_(52782662492).jpg" },
];
