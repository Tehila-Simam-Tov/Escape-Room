// Real photographs of the Judean Desert (Wikimedia Commons) used as cinematic backdrops.
import plain from "../IMG/desert/plain.jpg";
import plateau from "../IMG/desert/plateau.jpg";
import hills from "../IMG/desert/hills.jpg";
import canyon from "../IMG/desert/canyon.jpg";
import palms from "../IMG/desert/palms.jpg";
import wadi from "../IMG/desert/wadi.jpg";
import spring from "../IMG/desert/spring.jpg";

export const DESERT = { plain, plateau, hills, canyon, palms, wadi, spring };

// Backdrop for each of the 12 rooms: [photo, light].
export const ROOM_SCENES = {
  1: [plateau, "day"],
  2: [canyon, "day"],
  3: [spring, "day"],
  4: [wadi, "day"],
  5: [canyon, "golden"],
  6: [hills, "day"],
  7: [palms, "day"],
  8: [plateau, "golden"],
  9: [canyon, "golden"],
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
