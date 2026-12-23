import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { sound, narrate, stopNarration } from "./audio.js";
import { Atmosphere, Chest, DesertScene, LightBurst, Particles, SoundHud } from "./cinema.jsx";
import { DESERT, PHOTO_CREDITS, ROOM_SCENES } from "./desert.js";
import { ROOM_CONTENT } from "./rooms/content.js";
import { ROOM_OPENINGS, ROOM_FINALES, SECTION_LINES } from "./rooms/narration-lines.js";
import { Stage, IllusionStage, TrioStage } from "./rooms/Stage.jsx";
import { GateEmblem, GoldenKey, GATE_THEMES, GATE_IMAGES, FX, gateStyle } from "./rooms/GateArt.jsx";
import { RapidGame } from "./rooms/RapidGame.jsx";
import { Crossword } from "./rooms/Crossword.jsx";
import { ThemedStage, THEMED_ROOMS } from "./rooms/ThemedStage.jsx";
import { Chest3D } from "./Chest3D.jsx";
import { MEDIA_MANIFEST, roomPaletteStyle, backdrop } from "./media-manifest.js";
import { loadOverrides } from "./overrides.js";
import { GameMasterDrawer, Captions, CaptionedText, useSkipNarration } from "./GameMaster.jsx";
import { DesertWorld, GROUND_F, Padlock } from "./world/DesertWorld.jsx";
import { Sparks } from "./world/Sparks.jsx";
import { setSky, paletteAt } from "./world/timeofday.js";
import chestClean from "./assets/fx/chest-closed-clean.webp";
// where the sand meets the chest, as a fraction of the desert frame; the station's 3D chest stands on it too
if (typeof document !== "undefined") document.documentElement.style.setProperty("--ground-f", String(GROUND_F));
import { Lantern } from "./world/Night.jsx";
import { SandStorm, storm, isStorming } from "./world/Storm.jsx";
import { SandTitle } from "./world/SandTitle.jsx";
import { requestTilt } from "./world/motion.js";
import "./styles.css";
import "./upgrade.css";
import "./calm.css";
import "./world.css";
import "./immersive.css";
import "./design-system.css";
import "./world/world-cinema.css";

const STORAGE_KEY = "secret-box-progress-v1";
const SECRET = "האהבה היא אוצר";
// Every picture comes from the central MEDIA_MANIFEST (src/media-manifest.js).
const EVIDENCE_IMAGES = Array.from({ length: 12 }, (_, i) => MEDIA_MANIFEST.rooms[i + 1].src);
const ROOM_FALLBACK = (id) => MEDIA_MANIFEST.rooms[id]?.fallbackGradient || "#16100B";
const stationImage = MEDIA_MANIFEST.hub.src;
const scrollImage = MEDIA_MANIFEST.finale.src;
// Narration texts the game master replaced (read once when the app loads).
const NARRATION_OVERRIDES = loadOverrides().narration;

function roomBackground(lockId) {
  return { "--room-scene": `url("${EVIDENCE_IMAGES[lockId - 1]}")`, ...roomPaletteStyle(lockId) };
}

const HEROINE = "תמר";
// The placeholder shown instead of a picture that is missing.
const MISSING_IMAGE = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E2016"/><stop offset="1" stop-color="#0E0A08"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><rect x="14" y="14" width="372" height="272" fill="none" stroke="#B88432" stroke-width="2" rx="8"/><text x="200" y="165" text-anchor="middle" font-size="56" fill="#DDA94B">✦</text></svg>')}`;

const PROLOGUE = [
  {
    time: "יום לפני בת המצווה",
    title: "רוח מן המדבר",
    photo: DESERT.hills,
    tone: "day",
    text: `השמש עמדה גבוה מעל הרי מדבר יהודה, והאוויר רטט מחום. בטיול המשפחתי, רגע לפני בת המצווה, ${HEROINE} שמעה צליל שלא שמעה מעולם — דק, רחוק, כמו פעמון של זהב. והוא קרא בשמה.`,
  },
  {
    time: "השעה 15:42",
    title: "השביל שבין הצוקים",
    photo: DESERT.wadi,
    tone: "day",
    text: "היא הלכה אחרי הצליל אל תוך ואדי צר. סלעים בצבע דבש התנשאו משני צדדיה, ויעל אחת עמדה על מדף סלע והביטה בה — כאילו מראה לה את הדרך. השביל טיפס במעלה הצוק — שביל שלא הופיע באף מפה.",
  },
  {
    time: "בלב הצוק",
    title: "המערה הנסתרת",
    photo: DESERT.wadi,
    tone: "golden",
    text: `מאחורי סלע גדול נגלה פתח של מערה. בפנים היה קריר ושקט, ומתוך סדק בקיר בקע אור ענברי. ${HEROINE} הזיזה חול ואבנים — ואצבעותיה נגעו במתכת חמה.`,
  },
  {
    time: "חבויה מאות שנים",
    title: "התיבה",
    photo: DESERT.plateau,
    tone: "golden",
    text: "תיבת עץ עתיקה, מכוסה אבק מדבר, ועל חזיתה שנים עשר מנעולים. על המכסה, חרוט באותיות זהב: ״לבת שתגיע ביום שבו תיכנס לעול מצוות.״",
  },
  {
    time: "00:00:12",
    title: "התיבה מתעוררת",
    photo: DESERT.hills,
    tone: "golden",
    text: "כשנגעה במנעול הראשון, התיבה רעדה. קול עמוק עלה מתוכה והדהד בין הצוקים: ״זוהו 12 מנעולים. כל מנעול — מבחן. ניסיון פתיחה שגוי עלול למחוק את כל מה שנאסף...״",
  },
];

const STORY = {
  1: {
    chapter: `${HEROINE} מקרבת את הפנס אל דופן המערה. המנעול הראשון עשוי זכוכית עכורה, ובתוכה מרצדות תמונות מטושטשות של המדבר עצמו. ככל שמתבוננים — הפרטים הקטנים מתחילים לנשום.`,
    reveal: "מי שמסתכל היטב מגלה דברים שאחרים מפספסים.",
  },
  2: {
    chapter: "בגומחה שבקיר המערה, עטוף בבד פשתן ישן, מחכה יומן. הדפים צהובים מחול והכתב רועד — מישהו כתב כאן על אנשים שאיש לא שם לב אליהם.",
    reveal: "קל לראות את מי שעומדת מולך. קשה יותר להבין מה עובר עליה.",
  },
  3: {
    chapter: "האדם שהחזיק במפתח השלישי לא אמר מילה. כל מה שהשאיר אחריו היו הבעות פנים. האם תוכלו לפענח אותן?",
    reveal: "פנים מאירות פותחות לבבות עוד לפני שנאמרה מילה.",
  },
  4: {
    chapter: "גלגלי שיניים מתחילים לנוע בתוך הסלע, ונורות ענבר נדלקות בזו אחר זו. מנגנון ההגנה של התיבה התעורר.",
    reveal: "המפתח הרביעי שייך למי שאינה מחכה שההזדמנות תחלוף.",
  },
  5: {
    chapter: "בתיבה נמצאה הקלטה ישנה, אך הקובץ פגום. המילים התערבבו זו בזו.",
    reveal: "המפתח החמישי ניתן למי שיודעת שלא כל דבר ששומעים צריך להעביר הלאה.",
  },
  6: {
    chapter: "במעלה הצוק נפתחת מערה נוספת. לאורך הקירות עומדים כדי חרס עתיקים, ובתוכם ספרים שמורים בכבוד — אבל כל הכותרות נמחקו.",
    reveal: "המפתח השישי שמור למי שמבינה שהאדם אינו חי רק לפי רצונו, אלא גם מתוך מחויבות לערכיו.",
  },
  7: {
    chapter: "מגירה בארכיון נפתחת מעצמה, ומתוכה נופלים תיקים ישנים. השמות והמעשים התערבבו זה בזה.",
    reveal: "מעשה חסד אמיתי משאיר חותם גם אחרי שנים רבות.",
  },
  8: {
    chapter: "תשבץ המנעול: מורידים אות ומגלים סוד. בכל שורה חסרה אות אחת — ומי שתשלים את כולן, תגלה את המילים שהלוח שומר.",
    reveal: "לפעמים כדי לקבל משהו גדול, צריך לדעת לוותר על משהו קטן.",
  },
  9: {
    chapter: "המנעול הזה נפתח רק למי שתדע למצוא את המשותף, ולא תתפתה לקחת את כל מה שנוצץ.",
    reveal: "לא תמיד מי שאוסף יותר הוא מי שמחזיק באוצר הגדול ביותר.",
  },
  10: {
    chapter: "כל אדם נברא בצלם אלוקים. לכל פנים יש סיפור, ולכל אדם יש ערך.",
    reveal: "לכל אדם יש ערך, ולכל פנים יש סיפור.",
  },
  11: {
    chapter: `השמש שוקעת וצובעת את ההרים בוורוד ובזהב. ${HEROINE} חוזרת אל פתח המערה, ושם, על סלע שטוח, מונח ספר כבד הנעול באבזם נחושת — ספר הכללים של המדבר.`,
    reveal: "המפתח הזה אינו נמצא בספרים בלבד. הוא נמצא בדרך שבה מתנהגים זה לזה.",
  },
  12: {
    chapter: "עברתם אחד עשר מבחנים. ראיתם, הקשבתם, זיהיתם, מיהרתם, ויתרתם ולמדתם. אך לפני שאגלה לכם את המפתח האחרון, עליכם להוכיח שאתם מבינים מהו לב טוב.",
    reveal: "האוצר הגדול באמת אינו בתוך התיבה — הוא בתוך הלב.",
  },
};

const LOCKS = [
  {
    id: 1,
    title: "העדות שנעלמה מהתמונה",
    virtue: "עין טובה",
    intro: "תיעוד חזותי נפגע. הפרטים הקטנים הם המפתח להבין את התמונה כולה.",
    letter: "ה",
    questions: [
      { prompt: "בתקריב רואים שורה של שיניים קטנות וגוף צר. מה נמצא בתמונה?", options: ["מסרק", "מפתח", "דף מספר"], answer: 0 },
      { prompt: "קליפה כתומה עם נקבוביות קטנות היא כנראה...", options: ["כפתור", "תפוז", "סוליה"], answer: 1 },
      { prompt: "בתקריב נראים שיניים מתכתיות וראש עגול. מהו החפץ?", options: ["מפתח", "כפתור", "גרגיר תירס"], answer: 0 },
      { prompt: "רואים מחוג דק ולוח עם סימונים זעירים. מהו הפרט?", options: ["חלק משעון", "דף מספר", "קליפת תפוז"], answer: 0 },
      { prompt: "המרקם מחוספס, ובקצה נראים קווים עמוקים. מה זה יכול להיות?", options: ["סוליית נעל", "מסרק", "כפתור"], answer: 0 },
      { prompt: "רואים שורות מודפסות וקצה של דף. מה נמצא בתקריב?", options: ["דף מספר", "קליפת תפוז", "מפתח"], answer: 0 },
      { prompt: "באיור אפשר לראות גביע או שני פרופילים. מה נכון?", options: ["אפשר לראות גם גביע וגם שני פנים", "יש רק תשובה אחת נכונה", "זו תמונה של מפתח"], answer: 0, scene: "◐", sceneLabel: "אשליית ראייה: שתי צורות באיור אחד" },
      { prompt: "מישהי עומדת בצד של קבוצה. איזו מסקנה משאירה מקום לתמונה שלמה?", options: ["היא לא רוצה להיות כאן", "אולי עוד לא מצאה דרך להצטרף", "אף אחת לא שמה לב"], answer: 1 },
      { prompt: "איזו אמירה מתארת חברה בעין טובה, בלי להמציא עליה סיפור?", options: ["היא תמיד מושלמת", "היא פינתה מקום לאחרות ליד השולחן", "היא בטח לא רוצה לדבר"], answer: 1 },
    ],
  },
  {
    id: 2,
    title: "היומן שאף אחת לא קראה",
    virtue: "רגישות לזולת",
    intro: "ביומן נשמרו רגעים קטנים שאחרים כמעט פספסו. צריך לקרוא בין השורות, בלי לנחש ובלי לחשוף סיפור אישי.",
    evidenceTitle: "יומן אישי • עמוד חסר",
    caseNote: "קל לראות מי עומדת מולנו. קשה יותר להבין מה עובר עליה.",
    letter: "א",
    questions: [
      { prompt: "מישהי חדשה נשארת ליד הדלת. מה יעזור לה להרגיש שייכת?", options: ["להמשיך בשיחה שלנו", "לגשת, להציג את עצמנו ולשאול אם תרצה להצטרף", "להסביר לה איך כולם מכירים"], answer: 1 },
      { prompt: "חברה שקטה מהרגיל. מה עדיף לעשות?", options: ["לשאול בעדינות אם מתאים לה לדבר", "להחליט בשבילה מה קרה", "לספר לאחרות כדי שיבינו"], answer: 0 },
      { prompt: "מישהי חדשה עדיין לא מכירה אף אחת. מה אפשר לעשות?", options: ["להציג אותה לאחרות ולשאול מה נוח לה", "לשאול אותה מול כולן למה היא שקטה", "להחליט בשבילה עם מי תשב"], answer: 0 },
      { prompt: "איך מגלים מה מישהי מרגישה?", options: ["מנחשים לפי המראה", "מקשיבים ושואלים בלי ללחוץ", "אומרים לה מה היא צריכה להרגיש"], answer: 1 },
    ],
  },
  {
    id: 3,
    title: "פניו של החשוד",
    virtue: "מאור פנים",
    intro: "נשארו רק הבעות ורמזים. הבעה יכולה לרמוז — אבל רק שיחה מגלה מה באמת עובר על מישהו.",
    evidenceTitle: "פענוח הבעה • רמז, לא מסקנה",
    caseNote: "הבעות הן רמזים בלבד. לא מסיקים מהן אופי — מקשיבים ושואלים.",
    letter: "ה",
    questions: [
      { prompt: "מישהי מחייכת כשהיא מצטרפת לקבוצה. מה אפשר להסיק בזהירות?", options: ["היא בטוח מכירה את כולן", "נראה שנעים לה כרגע, ואפשר להמשיך לקבל את פניה", "היא רוצה להיות במרכז"], answer: 1 },
      { prompt: "מישהו משפיל מבט ואינו מדבר. מה תגובה מאירת פנים?", options: ["לשאול בשקט אם הכול בסדר", "לדרוש שיסביר מיד", "להעיר על ההבעה שלו"], answer: 0 },
      { prompt: "מה נכון לזכור כשמנסים לקרוא הבעה?", options: ["הפנים מספרות בוודאות את כל הסיפור", "הבעה היא רמז, לא אבחנה", "אפשר לדעת אופי לפי תווי פנים"], answer: 1 },
    ],
  },
  {
    id: 4,
    title: "מערכת האזעקה הופעלה",
    virtue: "זריזות",
    intro: "האזעקה החלה. אספו את מפתחות הזהב, והיזהרו מתיבות האזהרה.",
    letter: "ב",
    kind: "rapid",
    target: 15,
    seconds: 20,
    secondRoundTarget: 8,
    secondRoundSeconds: 15,
  },
  {
    id: 5,
    title: "ההקלטה האסורה",
    virtue: "שמירת הלשון",
    intro: "קטעי הקלטה התערבבו. צריך להבחין בין מילים שבונות למילים שכדאי לעצור לפניהן.",
    evidenceTitle: "קובץ קולי פגום • 00:17",
    caseNote: "לא כל מה ששומעים צריך להעביר הלאה. עצרו ובדקו אם המילים אמת, נחוצות ומכבדות.",
    letter: "ה",
    questions: [
      { prompt: "איזה משפט הוא מילה בונה שכדאי לומר?", options: ["\"היא תמיד עושה צרות\"", "\"תודה, העזרה שלך שינתה לי\"", "\"שמעת מה היא עשתה?\""], answer: 1 },
      { prompt: "איזה משפט עלול לפגוע וכדאי לעצור לפני שאומרים אותו?", options: ["\"רוצה שאעזור לך?\"", "\"היא תמיד עושה צרות\"", "\"תודה שהקשבת לי\""], answer: 1 },
      { prompt: "הודעה שנכתבה בכעס. מה כדאי לעשות לפני ששולחים?", options: ["לשלוח מהר כדי לא להתחרט", "לעצור, לקרוא שוב ולנסח בכבוד", "להעביר לקבוצה אחרת"], answer: 1 },
      { prompt: "איך אפשר להפוך את \"את אף פעם לא עוזרת\" להודעה מכבדת?", options: ["\"את לא מועילה בכלל\"", "\"אשמח לעזרה שלך כשיתאפשר לך\"", "\"כולן יודעות שאי אפשר לסמוך עלייך\""], answer: 1 },
      { prompt: "חברה שיתפה משהו אישי. מה שומר על האמון?", options: ["לספר למי שלא מכירה אותה", "לשמור את הדברים לעצמנו, אלא אם צריך עזרה ממבוגר אחראי", "להפוך את זה לבדיחה"], answer: 1 },
    ],
  },
  {
    id: 6,
    title: "הספרייה שננעלה",
    virtue: "יראת שמיים",
    intro: "כותרות הספרים נמחקו. התאימו בין ספרים למחבריהם וגלו מה נשמר בספרייה.",
    evidenceTitle: "מדף ספרים • כותרות שנמחקו",
    caseNote: "הספרים נשארו. הערכים שמאחוריהם ממשיכים להאיר גם מחוץ לספרייה.",
    letter: "ה",
    questions: [
      { prompt: "מי חיבר את \"משנה תורה\"?", options: ["הרמב\"ם", "החפץ חיים", "בעל התניא"], answer: 0 },
      { prompt: "איזה ספר מזוהה עם החפץ חיים?", options: ["משנה ברורה", "ספר התניא", "בן איש חי"], answer: 0 },
      { prompt: "איזה ספר חיבר בעל התניא?", options: ["ספר התניא", "משנה תורה", "בן איש חי"], answer: 0 },
      { prompt: "איזה ספר מזוהה עם הבן איש חי?", options: ["בן איש חי", "משנה ברורה", "ספר התניא"], answer: 0 },
      { prompt: "איזה שם הוא גם שם ספרו של החזון איש?", options: ["חזון איש", "משנה תורה", "מורה נבוכים"], answer: 0 },
      { prompt: "הכינוי \"החפץ חיים\" מתייחס למי?", options: ["ישראל מאיר הכהן", "משה בן מימון", "שניאור זלמן מלאדי"], answer: 0 },
      { prompt: "איזו בחירה מבטאת מחויבות לערכים גם כשאיש אינו רואה?", options: ["לפעול רק כשיש פרס", "לעשות את הדבר הנכון מתוך אמונה ואחריות", "לוותר על כל שאלה"], answer: 1 },
    ],
  },
  {
    id: 7,
    title: "תיקי החסד שנעלמו",
    virtue: "גמילות חסדים",
    intro: "שמות ומעשים התערבבו בארכיון. חברו כל דמות למעשה החסד שלה.",
    kind: "matching",
    evidenceTitle: "ארכיון מעשי חסד • תשעה עשר תיקים",
    caseNote: "מעשה חסד אמיתי משאיר חותם גם אחרי שנים רבות.",
    letter: "י",
    pairs: [
      { person: "רבקה", deed: "השקתה את אליעזר ואת גמליו." },
      { person: "רחב", deed: "החביאה את שני המרגלים בביתה." },
      { person: "רחל", deed: "לפי המסורת, מסרה ללאה את הסימנים כדי שלא תתבייש." },
      { person: "האישה השונמית", deed: "הכינה לאלישע עליית קיר עם מיטה, שולחן, כיסא ומנורה." },
      { person: "האלמנה מצרפת", deed: "אפתה לאליהו עוגה מהקמח והשמן האחרונים שנשארו לה." },
      { person: "בת פרעה", deed: "הצילה את משה מן היאור וגידלה אותו." },
      { person: "אברהם", deed: "הכניס את שלושת אורחיו לאוהלו והאכילם." },
      { person: "לוט", deed: "הכניס את האורחים לביתו והציע להם מקום ללון." },
      { person: "בועז", deed: "הגן על רות ודאג שתוכל ללקט בשדה." },
      { person: "אביגיל", deed: "הביאה לדוד ולאנשיו לחם, יין, צאן ודבלים." },
      { person: "רות", deed: "דבקה בנעמי חמותה, ליקטה בשדה ופרנסה אותה." },
      { person: "יהושבע", deed: "הצילה את יואש התינוק מיד עתליה והסתירה אותו." },
      { person: "מרים", deed: "שמרה מרחוק על אחיה התינוק שהונח בתיבה ביאור." },
      { person: "שפרה ופועה", deed: "המיילדות שלא שמעו לפרעה והחיו את הילדים." },
      { person: "נעמי", deed: "דאגה לכלתה ואמרה לה: ״בתי, הלא אבקש לך מנוח אשר ייטב לך״." },
      { person: "מיכל בת שאול", deed: "הורידה את דוד בעד החלון והצילה אותו מאנשי שאול." },
      { person: "רצפה בת איה", deed: "שמרה על גופות בניה יום ולילה מעוף השמים ומחיית השדה." },
      { person: "הנערה הקטנה בבית נעמן", deed: "אף שנשבתה, דאגה לאדוניה החולה ושלחה אותו אל הנביא שירפא אותו." },
      { person: "אסתר המלכה", deed: "נכנסה אל המלך שלא כדת, ״וכאשר אבדתי אבדתי״, כדי להציל את עמה." },
    ],
    questions: [
      { prompt: "מי נתנה מים לאליעזר ולעשרת גמליו?", options: ["רבקה", "רות", "בת פרעה"], answer: 0 },
      { prompt: "מי החביאה את שני המרגלים בביתה?", options: ["רחב", "רחל", "אשת עובדיה"], answer: 0 },
      { prompt: "מי הגנה על רות ודאגה שתוכל ללקט בשדה?", options: ["בועז", "אליהו", "אליעזר"], answer: 0 },
    ],
  },
  {
    id: 8,
    title: "תשבץ המנעול",
    virtue: "ותרנות",
    intro: "לפעמים צריך לפנות מקום כדי לגלות מילה חדשה. בכל מצב, חפשו פתרון שמכבד את שני הצדדים.",
    kind: "wordplay",
    evidenceTitle: "תשבץ המנעול • אותיות חסרות",
    caseNote: "לפעמים כדי לקבל משהו גדול, צריך לדעת לוותר על משהו קטן.",
    letter: "א",
    // Riddles in the style of "קפד ראשו, קפד זנבו": the first letter of every answer spells תמר בת מצווה.
    wordRows: [
      { answer: "תבור", whole: "הר בגליל, שעליו כינס ברק את אנשיו (שופטים ד׳)", head: "קפד ראשו: חפירה ריקה, אין בה מים — לשם הושלך יוסף", hint: "4 אותיות. קפד ראשו: ב_ר" },
      { answer: "מלך", whole: "שאול היה הראשון לישראל", head: "קפד ראשו: ״___ לך מארצך״ — הציווי לאברהם", tail: "קפד זנבו: מה שעשה אברהם ליצחק בן שמונה ימים", hint: "3 אותיות. קפד ראשו: ל_" },
      { answer: "ראש", whole: "___ השנה, ___ חודש", head: "קפד ראשו: ״הנה ה___ והעצים, ואיה השה לעולה?״", hint: "3 אותיות. קפד ראשו: א_" },
      { answer: "בצל", whole: "בני ישראל זכרו במדבר את הקישואים, האבטיחים, החציר וה___ים", head: "קפד ראשו: ״ה׳ ___ך על יד ימינך״ (תהלים קכ״א)", hint: "3 אותיות. קפד ראשו: צ_" },
      { answer: "תשובה", whole: "חוזרים בה בעשרת הימים שבין ראש השנה ליום כיפור", head: "קפד ראשו: ״___ ישראל עד ה׳ אלוקיך״ (הושע י״ד)", tail: "קפד זנבו: ״כי עפר אתה ואל עפר ___״ (בראשית ג׳)", hint: "5 אותיות. קפד ראשו: ש_בה" },
      { answer: "מים", whole: "על פניהם ריחפה רוח אלוקים ביום הראשון", head: "קפד ראשו: נקרע לשניים, ובני ישראל הלכו בתוכו ביבשה", tail: "קפד זנבו: ״___ כמוכה באלים ה׳״", hint: "3 אותיות. קפד ראשו: י_" },
      { answer: "צחוק", whole: "״___ עשה לי אלוקים״ — אמרה שרה כשנולד יצחק", head: "קפד ראשו: מצווה שאין לה טעם גלוי, כמו פרה אדומה", hint: "4 אותיות. קפד ראשו: ח_ק" },
      { answer: "ורד", whole: "פרח ריחני, ושמו גם צבע", head: "קפד ראשו: ״קום ___ מהר מזה״ — אמר ה׳ למשה על ההר", hint: "3 אותיות. קפד ראשו: ר_" },
      { answer: "ושתי", whole: "המלכה שסירבה לבוא למשתה, ובמקומה נבחרה אסתר", head: "קפד ראשו: יעקב עבד ארבע עשרה שנה ב___ בנות לבן", hint: "4 אותיות. קפד ראשו: ש_י" },
      { answer: "המן", whole: "הרשע שביקש להשמיד את היהודים, ובסוף נתלה על העץ", head: "קפד ראשו: הלחם שירד לבני ישראל מן השמים ארבעים שנה", hint: "3 אותיות. קפד ראשו: מ_" },
    ],
    questions: [
      { prompt: "שתי חברות רוצות לבחור ראשונות. איזו מילה מסמנת פתרון משותף?", options: ["פשרה", "התעקשות", "שתיקה"], answer: 0 },
      { prompt: "מהו ויתור ששומר גם על גבולות?", options: ["לוותר תמיד על מה שחשוב לנו", "לחפש פשרה הוגנת ולדבר בכנות", "להסכים ואז לכעוס"], answer: 1 },
      { prompt: "לפעמים כדי לקבל משהו גדול, כדאי לדעת לוותר על...", options: ["משהו קטן", "כל מה שחשוב", "האפשרות לדבר"], answer: 0 },
    ],
  },
  {
    id: 9,
    title: "האוצר שאינו זקוק לעוד",
    virtue: "הסתפקות במועט",
    intro: "שלוש מילים, ומילה אחת שמחברת את כולן. מצאו את המשותף — רובו מתוך פסוקי התנ״ך.",
    kind: "category",
    evidenceTitle: "מציאת המשותף • שלוש מילים, מילה אחת",
    caseNote: "לא תמיד מי שאוספים יותר מחזיקים באוצר הגדול ביותר.",
    letter: "א",
    questions: [
      { words: ["חודש", "יום", "לב"], prompt: "מה משותף לחודש, יום ולב?", options: ["טוב", "חדש", "שמח"], answer: 0, explain: "חודש טוב, יום טוב, לב טוב. ״טוב לב משתה תמיד״ (משלי ט״ו, ט״ו)." },
      { words: ["ארון", "לוחות", "ספר"], prompt: "מה משותף לארון, לוחות וספר?", options: ["העדות", "הברית", "הקודש"], answer: 1, explain: "ארון הברית, לוחות הברית, ספר הברית (שמות כ״ד, ז׳)." },
      { words: ["מזבח", "עגל", "תפוחי"], prompt: "מה משותף למזבח, עגל ותפוחי...?", options: ["נחושת", "כסף", "זהב"], answer: 2, explain: "מזבח הזהב, עגל הזהב, ״תפוחי זהב במשכיות כסף״ (משלי כ״ה, י״א)." },
      { words: ["עמוד", "לפיד", "רכב"], prompt: "מה משותף לעמוד, לפיד ורכב?", options: ["אש", "ענן", "אור"], answer: 0, explain: "עמוד האש, ״לפיד אש״ (בראשית ט״ו, י״ז), ״רכב אש וסוסי אש״ (מלכים ב׳ ב׳, י״א)." },
      { words: ["אהרן", "האלוקים", "לחם"], prompt: "מה משותף לאהרן, האלוקים ולחם?", options: ["כהן", "מטה", "בית"], answer: 1, explain: "מטה אהרן שפרח, ״מטה האלוקים״ בידי משה (שמות ד׳, כ׳), ״כל מטה לחם שבר״ (תהלים ק״ה, ט״ז)." },
      { words: ["שבע", "לחי רואי", "מים חיים"], prompt: "מה משותף לשבע, לחי רואי ומים חיים?", options: ["מעיין", "נחל", "באר"], answer: 2, explain: "באר שבע, באר לחי רואי (בראשית ט״ז, י״ד), ״באר מים חיים״ (שיר השירים ד׳, ט״ו)." },
      { words: ["השירים", "המעלות", "חדש"], prompt: "מה משותף לשירים, למעלות ולחדש?", options: ["מזמור", "שיר", "תהילה"], answer: 1, explain: "שיר השירים, שיר המעלות, ״שירו לה׳ שיר חדש״ (תהלים צ״ו, א׳)." },
      { words: ["אל", "לחם", "שמש"], prompt: "מה משותף לאל, לחם ושמש?", options: ["עיר", "הר", "בית"], answer: 2, explain: "בית אל, בית לחם, בית שמש — שלוש ערים בתנ״ך." },
      { words: ["סיני", "המוריה", "הכרמל"], prompt: "מה משותף לסיני, המוריה והכרמל?", options: ["הר", "מדבר", "נחל"], answer: 0, explain: "הר סיני, הר המוריה (בראשית כ״ב), הר הכרמל (מלכים א׳ י״ח)." },
      { words: ["החיים", "הדעת", "השדה"], prompt: "מה משותף לחיים, לדעת ולשדה?", options: ["גן", "עץ", "פרי"], answer: 1, explain: "עץ החיים, עץ הדעת (בראשית ב׳, ט׳), ״כי האדם עץ השדה״ (דברים כ׳, י״ט)." },
    ],
  },
  {
    id: 10,
    title: "האדם שמאחורי התמונה",
    virtue: "כבוד הבריות",
    intro: "בארכיון מופיעים אנשים בלי שמות. אין צורך לזהות פנים אמיתיות; המשימה היא לזכור שלכל אדם יש ערך וסיפור.",
    kind: "dignity",
    evidenceTitle: "תמונה בארכיון • פרטים מושחרים",
    caseNote: "כבוד לאדם אינו תלוי במראה, בגיל, במעמד או בהישגים.",
    letter: "ו",
    questions: [
      { prompt: "מישהי טעתה מול כולם. איך שומרים על כבודה?", options: ["לצחוק כדי להקליל", "לעזור לה לתקן בלי להשפיל", "לספר על כך שוב"], answer: 1 },
      { prompt: "על מה מבוסס כבוד לאדם?", options: ["מראה, גיל או מעמד", "הערך האנושי שלו", "ההישגים שלו בלבד"], answer: 1 },
      { prompt: "איך נכון לפנות למישהי שאיננו מכירים?", options: ["בכבוד, בלי להניח עליה הנחות", "לפי המראה שלה", "רק אם היא יכולה לעזור לנו"], answer: 0 },
    ],
  },
  {
    id: 11,
    title: "ספר החוקים שננעל",
    virtue: "דרך ארץ",
    intro: "ספר הכללים נפתח רק למי שמזהה איך נראית התחשבות ביום־יום.",
    kind: "etiquette",
    evidenceTitle: "ספר כללים • מצבים יומיומיים",
    caseNote: "המפתח אינו נמצא בספרים בלבד. הוא נמצא בדרך שבה מתנהגים זה לזה.",
    letter: "צ",
    questions: [
      { scene: "💬", sceneLabel: "מישהי מדברת בקבוצה", prompt: "מישהי מדברת. איך מצטרפים לשיחה בדרך ארץ?", options: ["ממתינים לתור ומקשיבים", "מדברים חזק יותר", "משנים נושא באמצע"], answer: 0 },
      { scene: "🚪", sceneLabel: "דלת חדר סגורה", prompt: "נכנסים לחדר שבו הדלת סגורה. מה עושים?", options: ["דופקים ומחכים לרשות", "נכנסים מיד", "קוראים לכולם מבחוץ"], answer: 0 },
      { scene: "🍽️", sceneLabel: "יושבים לארוחה משותפת", prompt: "בארוחה משותפת, מה מראה התחשבות?", options: ["מחכים שכולם יקבלו לפני שלוקחים עוד", "לוקחים הכול לפני האחרות", "מדברים בפה מלא"], answer: 0 },
      { scene: "🤝", sceneLabel: "פוגשים אורחת חדשה", prompt: "מהו המפתח לדרך ארץ?", options: ["כללים שנועדו רק למבוגרים", "הדרך שבה מתייחסים זה לזה", "לזכור בעל פה כל חוק"], answer: 1 },
    ],
  },
  {
    id: 12,
    title: "המפתח שלא היה בתיבה",
    virtue: "לב טוב",
    intro: "המנעול האחרון שואל שאלה פשוטה: מה מחבר בין יום, מזל וחודש?",
    kind: "final",
    evidenceTitle: "המגילה האחרונה • מקור ורעיון",
    caseNote: "רבן יוחנן בן זכאי אמר על דברי רבי אלעזר בן ערך: ״שבכלל דבריו דבריכם״. (פרקי אבות, ב׳, ט׳)",
    letter: "ר",
    questions: [
      { prompt: "איזו מילה מתחברת ליום, מזל וחודש?", options: ["טוב", "גדול", "ישן"], answer: 0 },
      { prompt: "במעשה הבריאה, על מה נאמר ״כי טוב״ ביום הראשון?", options: ["על האור", "על הזהב", "על התיבה"], answer: 0 },
      { prompt: "איזה פסוק מתהילים כולל את המילה \"טוב\"?", options: ["טוב לי תורת פיך מאלפי זהב וכסף", "על נהרות בבל", "שיר למעלות"], answer: 0 },
      { prompt: "מי נאמר עליו במגילת אסתר \"זכור לטוב\"?", options: ["חרבונה", "מרדכי", "אחשוורוש"], answer: 0 },
      { prompt: "מי הוא האיש הנושא את רות במגילה?", options: ["בועז", "אליעזר", "שמואל"], answer: 0 },
      { prompt: "בפרקי אבות, איזו מידה בחר רבי אלעזר בן ערך?", options: ["לב טוב", "עושר רב", "תהילה"], answer: 0 },
      { prompt: "איזה פסוק מקהלת משבח שם טוב?", options: ["טוב שם משמן טוב", "טוב יום המות מיום הולדו", "טוב ארך אפים מגיבור"], answer: 0 },
      { prompt: "איזה פסוק מקהלת משווה בין יום המוות ליום הלידה?", options: ["טוב יום המות מיום הולדו", "טוב שם משמן טוב", "טוב לי תורת פיך"], answer: 0 },
      { prompt: "מה נאמר במשלי על ארך אפיים?", options: ["טוב ארך אפים מגיבור", "טוב מעט ביראת ה'", "טוב שם משמן טוב"], answer: 0 },
      { prompt: "איזה פסוק משבח מעט עם יראת ה'?", options: ["טוב מעט ביראת ה' מאוצר רב ומהומה בו", "טוב שם משמן טוב", "טוב יום המות מיום הולדו"], answer: 0 },
      { prompt: "מהו האוצר הגדול באמת?", options: ["להיות העשירים ביותר בחדר", "לגרום לאחרים להרגיש אהובים, מכובדים ושייכים", "לנצח בכל ויכוח"], answer: 1 },
    ],
  },
];

// Rooms with full activities (pictures, close-ups, portraits) take their questions from src/rooms/content.js.
LOCKS.forEach((lock) => {
  const room = ROOM_CONTENT[lock.id];
  if (room) { lock.title = room.title; lock.questions = room.questions; lock.kind = undefined; if (room.intro) lock.intro = room.intro; }
});

function roomOpening(lock) {
  const custom = NARRATION_OVERRIDES[lock.id]?.trim();
  if (custom) return custom;
  return (ROOM_CONTENT[lock.id] && ROOM_OPENINGS[lock.id]) || `${lock.virtue}. ${STORY[lock.id]?.chapter || ""} ${lock.intro}`;
}
// What the briefing shows on screen: the same words the narrator says, without the virtue prefix (it is in the kicker).
function roomBriefingText(lock) {
  const custom = NARRATION_OVERRIDES[lock.id]?.trim();
  if (custom) return custom;
  if (ROOM_CONTENT[lock.id] && ROOM_OPENINGS[lock.id]) return ROOM_OPENINGS[lock.id];
  return [STORY[lock.id]?.chapter, lock.intro].filter(Boolean).join(" ");
}
function roomFinale(lock) {
  return ROOM_CONTENT[lock.id] && ROOM_FINALES[lock.id] ? `המנעול נפתח. ${ROOM_FINALES[lock.id]}` : `המנעול נפתח. ${STORY[lock.id]?.reveal || ""}`;
}

function createInitialState() {
  return {
    name: "",
    started: false,
    completed: {},
    questionByLock: {},
    unlockedThrough: 1,
    screen: "intro",
    activeLockId: 1,
    chestOpened: false,
    // A different team can investigate every room: the name typed at the door of each room.
    teamNames: {},
  };
}

function normalizeSavedState(saved) {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
    console.warn("Saved treasure-box progress had an invalid shape.");
    return createInitialState();
  }
  const completed = {};
  const savedLetters = saved.completed && typeof saved.completed === "object" ? saved.completed : {};
  LOCKS.forEach((lock) => {
    if (savedLetters[lock.id] === lock.letter) completed[lock.id] = lock.letter;
  });

  const questionByLock = {};
  const savedQuestions = saved.questionByLock && typeof saved.questionByLock === "object" ? saved.questionByLock : {};
  LOCKS.forEach((lock) => {
    const index = savedQuestions[lock.id];
    if (Array.isArray(lock.questions) && lock.questions.length && Number.isInteger(index) && index >= 0 && index < lock.questions.length && !completed[lock.id]) {
      questionByLock[lock.id] = index;
    }
  });

  const teamNames = {};
  const savedTeams = saved.teamNames && typeof saved.teamNames === "object" && !Array.isArray(saved.teamNames) ? saved.teamNames : {};
  LOCKS.forEach((lock) => {
    if (typeof savedTeams[lock.id] === "string") teamNames[lock.id] = savedTeams[lock.id].trim().slice(0, 28);
  });

  const validScreens = ["intro", "map", "room", "reveal", "password", "treasure"];
  const started = saved.started === true;
  const name = typeof saved.name === "string" ? saved.name.trim().slice(0, 28) : "";
  const activeLockId = Number.isInteger(saved.activeLockId) && LOCKS.some((lock) => lock.id === saved.activeLockId) ? saved.activeLockId : 1;
  const nextLock = LOCKS.find((lock) => !completed[lock.id]);
  const legacyUnlockedThrough = nextLock ? nextLock.id : LOCKS.length;
  const savedUnlockedThrough = Number.isInteger(saved.unlockedThrough) && saved.unlockedThrough >= 1 && saved.unlockedThrough <= LOCKS.length
    ? saved.unlockedThrough
    : legacyUnlockedThrough;
  const furthestAvailable = Math.max(savedUnlockedThrough, ...Object.keys(completed).map(Number), 1);
  let screen = validScreens.includes(saved.screen) ? saved.screen : (started ? "map" : "intro");

  if (!started) screen = "intro";
  if (screen === "room" && activeLockId > furthestAvailable) screen = "map";
  if ((screen === "password" || screen === "treasure") && Object.keys(completed).length !== LOCKS.length) screen = "map";
  if (screen === "reveal" && !completed[activeLockId]) screen = "map";

  return {
    name,
    started,
    completed,
    questionByLock,
    unlockedThrough: furthestAvailable,
    screen,
    activeLockId,
    chestOpened: saved.chestOpened === true && Object.keys(completed).length === LOCKS.length,
    teamNames,
  };
}

function readSavedState() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return { state: createInitialState(), warning: "" };
    const parsed = JSON.parse(saved);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !parsed.completed || typeof parsed.completed !== "object" || Array.isArray(parsed.completed)) {
      console.warn("Saved treasure-box progress had an invalid shape.");
      return { state: createInitialState(), warning: "נתוני ההתקדמות הקודמים לא היו תקינים, ולכן המסע מתחיל מחדש." };
    }
    return { state: normalizeSavedState(parsed), warning: "" };
  } catch (error) {
    console.error("Could not read the saved treasure-box progress.", error);
    return { state: createInitialState(), warning: "לא ניתן לשחזר התקדמות קודמת מהמכשיר הזה." };
  }
}

const PROLOGUE_SFX = ["goldBell", "whoosh", "swell", "chest", "rumble"];

// The opening shot: a wide desert, the camera moves down to an old dig, the wind uncovers a closed chest,
// a ray of sun catches its metal and the engraved mark 12 appears. Every narrated line has its matching picture and sound.
const GATE_BEATS = [0, 1500, 3000, 7400, 10400, 13600];
const GATE_CAPTIONS = [
  "מדבר רחב, בשעת אחר הצהריים.",
  "מדבר רחב, בשעת אחר הצהריים.",
  "רוח חמה מזיזה את החול... ומתחתיו מתגלה תיבה עתיקה.",
  "קרן שמש פוגעת במתכת. על התיבה חרוט סימן: 12.",
  "התיבה נמצאה. 12 מנעולים עדיין נעולים.",
];

function Gate({ onEnter }) {
  const [run, setRun] = useState(0);
  const [beat, setBeat] = useState(0);
  const [launching, setLaunching] = useState(false);
  const [withSound, setWithSound] = useState(false);
  // Browsers block sound until the first tap: the entrance asks for it with one clear button.
  const [askAudio, setAskAudio] = useState(true);
  // Once skipped, the remaining beats of the shot must not play (nor speak) any more.
  const skipped = useRef(false);
  const titleRef = useRef(null);
  const [formed, setFormed] = useState(false);

  useEffect(() => {
    // The shot waits behind the sound question, so it is seen from its first frame whatever the answer.
    if (askAudio) { setBeat(0); return undefined; }
    setFormed(false);
    let alive = true;
    skipped.current = false;
    const timers = [];
    const at = (ms, fn) => timers.push(window.setTimeout(() => alive && !skipped.current && fn(), ms));
    // Without sound the shot runs a little faster; with sound it follows the narration.
    const k = withSound ? 1 : 0.62;
    setBeat(0);
    sound.setMood("desert");
    at(200, () => { sound.play("gust"); if (withSound) narrate("מדבר רחב, בשעת אחר הצהריים."); });
    at(GATE_BEATS[1] * k, () => setBeat(1));
    at(GATE_BEATS[2] * k, () => { setBeat(2); sound.play("sand"); sound.play("gust"); if (withSound) narrate("רוח חמה מזיזה את החול, ומתחתיו מתגלה תיבה עתיקה."); });
    at(GATE_BEATS[3] * k, () => { setBeat(3); sound.play("glint"); if (withSound) narrate("קרן שמש פוגעת במתכת. על התיבה חרוט סימן: שתים עשרה."); });
    at(GATE_BEATS[4] * k, () => { setBeat(4); sound.play("mechanism"); sound.play("boom"); if (withSound) narrate("התיבה נמצאה. שנים עשר מנעולים עדיין נעולים."); });
    at(GATE_BEATS[5] * k, () => { setBeat(5); if (withSound) narrate("נדרשים שנים עשר מפתחות כדי לחשוף את המטמון."); });
    return () => { alive = false; timers.forEach(window.clearTimeout); };
  }, [run, askAudio]);

  const playWithSound = () => {
    sound.init();
    stopNarration();
    setWithSound(true);
    setRun((r) => r + 1);
  };
  const skip = () => { skipped.current = true; stopNarration(); setBeat(5); };
  useSkipNarration(skip);
  const launch = () => {
    if (launching) return;
    sound.init();
    stopNarration();
    sound.play("unlock");
    sound.play("steps");
    skipped.current = true;
    setBeat(5);
    setLaunching(true);
    // the camera dives toward the chest, then the sandstorm carries the journey on
    window.setTimeout(() => storm(onEnter), 850);
  };

  return (
    <main className={`screen screen-gate cine beat-${beat} ${launching ? "is-launching" : ""}`} dir="rtl" tabIndex="-1" style={{ "--ground-f": GROUND_F }}>
      <div className="cine-world" key={`${run}-${askAudio ? "wait" : "go"}`} aria-hidden="true">
        <DesertWorld
          chest={{
            src: chestClean,
            buried: beat < 2,
            locks: 0,
            children: (
              <>
                <span className="cine-glint" />
                <div className="cine-spray">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ "--i": i }} />)}</div>
              </>
            ),
          }}
        />
        {/* shot 4: a ray of the low sun reaches the chest and catches the engraved 12 */}
        <div className="gate-ray" />
        <div className={`dw-dusk ${askAudio ? "is-waiting" : ""}`} />
      </div>
      {/* the film's letterbox: closed in the dark, it opens on the desert, and lifts away for the title */}
      <div className="gate-bar gate-bar-top" aria-hidden="true" />
      <div className="gate-bar gate-bar-bottom" aria-hidden="true" />
      {launching && <div className="cine-flash" aria-hidden="true" />}

      <section className="cine-title" aria-live="polite">
        {beat >= 5 ? (
          <>
            <SandTitle targetRef={titleRef} onFormed={() => setFormed(true)} />
            <p className="gate-kicker">הפקה מיוחדת לבת המצווה של {HEROINE}</p>
            <h1 ref={titleRef} className={`gold-title cine-heading ${formed ? "is-formed" : "is-forming"}`}>התיבה הסודית<span><span className="dw-sr-dash"> – </span>12 המפתחות למטמון</span></h1>
            <p className="cine-found">התיבה נמצאה. 12 מנעולים עדיין נעולים.<br />נדרשים 12 מפתחות כדי לחשוף את המטמון.</p>
            <button type="button" className={`gate-button cine-start ${launching ? "is-glowing" : ""}`} onClick={launch}>
              <span className="gate-play" aria-hidden="true">✦</span>
              <span className="gate-label">מתחילים את המסע</span>
            </button>
            <p className="gate-tip">🔊 הגבירו את הרמקולים · החוויה כוללת מוזיקה, אפקטים וקריינות</p>
          </>
        ) : (
          <p className="cine-caption" key={GATE_CAPTIONS[beat]}>{GATE_CAPTIONS[beat]}</p>
        )}
      </section>
      {askAudio && !launching && (
        <div className="audio-gate" role="dialog" aria-modal="true" aria-labelledby="audio-gate-title">
          <div className="audio-gate-card">
            <h2 id="audio-gate-title">התיבה הסודית</h2>
            <p>החוויה כוללת מוזיקה, אפקטים וקריינות. הגבירו את הרמקולים.</p>
            <button type="button" className="primary-button" autoFocus onClick={() => { requestTilt(); setAskAudio(false); playWithSound(); }}>
              <span aria-hidden="true">🔊</span> הפעל שמע וחוויה
            </button>
            <button type="button" className="text-button" onClick={() => { requestTilt(); sound.init(); setAskAudio(false); }}>המשך בלי קול</button>
          </div>
        </div>
      )}
      {!launching && !askAudio && (
        <div className="cine-chips">
          {!withSound && <button type="button" className="ghost-button" onClick={playWithSound}>🔊 צפייה עם צליל וקריינות</button>}
          {beat < 5 && <button type="button" className="ghost-button" onClick={skip}>דלגו ⏭</button>}
        </div>
      )}
    </main>
  );
}

function Prologue({ onDone }) {
  const [index, setIndex] = useState(0);
  const scene = PROLOGUE[index];
  const isLast = index === PROLOGUE.length - 1;
  const next = () => {
    stopNarration();
    if (isLast) { sound.play("whoosh"); onDone(); } else setIndex((current) => current + 1);
  };
  useSkipNarration(next);

  useEffect(() => {
    let alive = true;
    let timer;
    sound.play(PROLOGUE_SFX[index]);
    const started = Date.now();
    narrate(`${scene.title}. ${scene.text}`).then(() => {
      if (!alive) return;
      const wait = Math.max(1600, 7600 - (Date.now() - started));
      timer = window.setTimeout(() => alive && next(), wait);
    });
    return () => { alive = false; window.clearTimeout(timer); };
  }, [index]);

  return (
    <main className={`screen screen-prologue scene-${index}`} dir="rtl" tabIndex="-1" onClick={next}>
      <div className="prologue-backdrop" key={`bg-${index}`}><DesertScene photo={scene.photo} tone={scene.tone} /></div>
      <div className="letterbox letterbox-top" aria-hidden="true" />
      <div className="letterbox letterbox-bottom" aria-hidden="true" />
      {index >= 3 && <div className="prologue-chest" key={`chest-${index}`}><Chest open={false} size="medium" /></div>}
      {index === 4 && <LightBurst intensity={0.7} />}
      <section className="prologue-scene" key={index} aria-live="polite">
        <p className="prologue-time">{scene.time}</p>
        <h1 className="gold-title">{scene.title}</h1>
        <CaptionedText className="prologue-text" text={scene.text} />
      </section>
      <div className="prologue-controls" onClick={(event) => event.stopPropagation()}>
        <div className="prologue-dots" aria-label={`סצנה ${index + 1} מתוך ${PROLOGUE.length}`}>
          {PROLOGUE.map((_, dot) => <span key={dot} className={dot < index ? "is-on" : dot === index ? "is-now" : ""} />)}
        </div>
        <button type="button" className="ghost-button" onClick={next}>{isLast ? "פותחים את המסע" : "המשך"} <span aria-hidden="true">←</span></button>
        <button type="button" className="ghost-button prologue-skip" onClick={() => { stopNarration(); onDone(); }}>דלגו על הפתיח</button>
      </div>
    </main>
  );
}

// The expedition roster: an old parchment ledger. Each of the twelve rooms gets the name of the team
// that will investigate it, written once here, so no one has to type at the door of a room.
function TeamRoster({ teams, setTeams, onBack, onSubmit }) {
  const filled = LOCKS.filter((lock) => (teams[lock.id] || "").trim()).length;
  const set = (id, value) => setTeams((current) => ({ ...current, [id]: value.slice(0, 28) }));
  const copyDown = () => {
    let last = "";
    setTeams((current) => Object.fromEntries(LOCKS.map((lock) => {
      const v = (current[lock.id] || "").trim();
      if (v) last = v;
      return [lock.id, v || last];
    })));
    sound.play("write");
  };
  return (
    <main className="screen screen-roster" dir="rtl" tabIndex="-1">
      <form className="roster-scroll" onSubmit={onSubmit}>
        <div className="roster-rod roster-rod-top" aria-hidden="true"><i /><i /></div>
        <div className="roster-sheet">
          <p className="roster-kicker">יומן המשלחת · מדבר יהודה</p>
          <h1 className="roster-title">מגילת הצוותות</h1>
          <p className="roster-lead">שנים עשר חדרים, שנים עשר מנעולים. רשמו מי תחקור כל חדר — והשם יחכה לצוות על דלת החדר.</p>
          <div className="roster-seal" aria-hidden="true"><span>✦</span></div>
          <ol className="roster-list">
            {LOCKS.map((lock, i) => (
              <li key={lock.id} className={`roster-row ${(teams[lock.id] || "").trim() ? "is-signed" : ""}`} style={{ animationDelay: `${300 + i * 70}ms` }}>
                <span className="roster-num">{String(lock.id).padStart(2, "0")}</span>
                <span className="roster-room"><b>{lock.virtue}</b><small>{lock.title}</small></span>
                <input
                  value={teams[lock.id] || ""}
                  onChange={(event) => set(lock.id, event.target.value)}
                  maxLength={28}
                  autoComplete="off"
                  placeholder="שם הצוות"
                  aria-label={`שם הצוות שתחקור את חדר ${lock.id}: ${lock.virtue}`}
                />
              </li>
            ))}
          </ol>
          <div className="roster-foot">
            <span className="roster-count">{filled} מתוך 12 חדרים נרשמו</span>
            <button type="button" className="ghost-button roster-copy" onClick={copyDown} title="חדר ריק יקבל את שם הצוות שמעליו">↓ מילוי חדרים ריקים</button>
          </div>
          <div className="roster-actions">
            <button type="submit" className="primary-button">יוצאות אל המדבר <span aria-hidden="true">←</span></button>
            <button type="button" className="ghost-button" onClick={onBack}>חזרה</button>
          </div>
          <p className="roster-note">אפשר להשאיר שורה ריקה, ולתקן שמות גם אחר כך ביומן החקירה.</p>
        </div>
        <div className="roster-rod roster-rod-bottom" aria-hidden="true"><i /><i /></div>
      </form>
    </main>
  );
}

// At the door of a room: a brass plate hanging on two chains, the team's name engraved in gold.
function TeamCrest({ name, lockId }) {
  if (!name) return null;
  return (
    <div className="team-crest" role="note" aria-label={`את חדר ${lockId} חוקרת: ${name}`}>
      <span className="crest-chain crest-chain-r" aria-hidden="true" />
      <span className="crest-chain crest-chain-l" aria-hidden="true" />
      <div className="crest-plate">
        <small>חוקרות את החדר הזה</small>
        <strong aria-hidden="true">{[...name].map((ch, i) => <span key={i} style={{ animationDelay: `${1300 + i * 55}ms` }}>{ch === " " ? "\u00a0" : ch}</span>)}</strong>
        <i className="crest-shine" aria-hidden="true" />
      </div>
    </div>
  );
}

function Opening({ onStart, savedTeams = {} }) {
  const [stage, setStage] = useState("gate");
  const [teams, setTeams] = useState(() => Object.fromEntries(LOCKS.map((lock) => [lock.id, savedTeams[lock.id] || ""])));

  const submit = (event) => {
    event.preventDefault();
    stopNarration();
    sound.play("unlock");
    const clean = Object.fromEntries(LOCKS.map((lock) => [lock.id, (teams[lock.id] || "").trim().slice(0, 28)]));
    onStart(clean);
  };

  useEffect(() => {
    if (stage === "title") {
      sound.play("boom");
      narrate(`${HEROINE} לא תוכל לפתוח את התיבה לבד. היא צריכה צוות. אתן מוכנות?`);
    }
  }, [stage]);

  if (stage === "gate") return <Gate onEnter={() => { sound.init(); sound.setMood("desert"); setStage("prologue"); }} />;
  if (stage === "prologue") return <Prologue onDone={() => setStage("title")} />;
  if (stage === "roster") return <TeamRoster teams={teams} setTeams={setTeams} onBack={() => setStage("title")} onSubmit={submit} />;

  return (
    <main className="screen screen-intro" dir="rtl" tabIndex="-1">
      <header className="archive-brand">
        <span className="brand-seal" aria-hidden="true">✦</span>
        <div><strong>יומן המסע במדבר יהודה</strong><span>תיבה 012 / נמצאה במערה שבין הצוקים</span></div>
      </header>
      <div className="intro-layout">
        <section className="intro-copy">
          <p className="eyebrow"><span className="status-light" /> התיבה התעוררה</p>
          <h1 className="gold-title hero-title">התיבה<br /><em>הסודית</em></h1>
          <p className="intro-lead">12 מנעולים. 12 מבחנים. יום ולילה אחד במדבר — ואוצר שאיש לא ציפה למצוא.</p>
          <p className="intro-story">
            {HEROINE} מצאה אותה במדבר יהודה, חבויה במערה נסתרת בין הצוקים: תיבה שחיכתה דווקא לה, ליום שבו היא נכנסת לעול מצוות. אבל שנים עשר המנעולים לא ייפתחו בכוח — רק בלב, בעין ובמעשים. ולבד היא לא תצליח. היא צריכה צוות.
          </p>
          <div className="system-message" role="note">
            <span className="message-mark" aria-hidden="true">❝</span>
            <p><strong>הקול מתוך התיבה</strong><br />״זוהו 12 מנעולים נעולים. כל מנעול שייפתח יחשוף אות אחת. רק מי שתאסוף את כולן תגלה מה אני שומרת.״</p>
          </div>
          <button type="button" className="primary-button roster-open" onClick={() => { sound.play("page"); setStage("roster"); }}>רושמות את הצוותות <span aria-hidden="true">←</span></button>
          <button type="button" className="ghost-button replay-prologue" onClick={() => setStage("prologue")}>↺ לצפות שוב בפתיח</button>
        </section>
        <div className="intro-illustration">
          <Chest size="large" />
          <div className="floating-note">חרוט על המכסה<br /><b>״לבת שתגיע ביום שבו תיכנס לעול מצוות.״</b></div>
        </div>
      </div>
      <footer className="intro-footer"><span>המקום: מדבר יהודה, מערה בין הצוקים</span><span>התיבה נפתחת רק בלילה אחד</span></footer>
      <details className="photo-credits">
        <summary>צילומים — קרדיטים</summary>
        <ul>{PHOTO_CREDITS.map((c) => <li key={c.url}><a href={c.url} target="_blank" rel="noreferrer">{c.name}</a> · {c.author} · {c.license}</li>)}</ul>
      </details>
    </main>
  );
}

function KeyMeter({ count }) {
  return (
    <div className="key-meter" aria-label={`${count} מתוך 12 מפתחות`}>
      <span className="key-meter-fill" style={{ width: `${(count / 12) * 100}%` }} />
      <GoldenKey className="key-meter-key" />
    </div>
  );
}

// The letter board: a plank of wood with 12 engraved places; each found letter is a small stamped metal plate.
function ProgressBoard({ completed }) {
  return (
    <div className="progress-board" aria-label="לוח האותיות שנאספו">
      {LOCKS.map((lock) => (
        <div className={`letter-slot ${completed[lock.id] ? "has-letter" : ""}`} key={lock.id} aria-label={completed[lock.id] ? `מנעול ${lock.id}: ${completed[lock.id]}` : `מנעול ${lock.id}: טרם נחשפה אות`}>
          <span>{completed[lock.id] || ""}</span><small>{String(lock.id).padStart(2, "0")}</small>
        </div>
      ))}
    </div>
  );
}

// The letter board on the station: a printer's type case in a heavy wooden frame.
// Its twelve carved places are grouped like the words of the secret sentence, so the shape of the
// sentence shows before its letters do. Every letter found is a brass type block that drops into place.
const SECRET_WORDS = SECRET.split(" ").map((w) => w.length);
function TypeCase({ completed }) {
  const found = Object.keys(completed).length;
  let n = 0;
  const groups = SECRET_WORDS.map((len) => Array.from({ length: len }, () => { n += 1; return LOCKS[n - 1]; }));
  let order = 0;
  return (
    <section className="typecase" aria-labelledby="typecase-title">
      <div className="tc-plate">
        <i aria-hidden="true" /><h2 id="typecase-title">לוח האותיות</h2><i aria-hidden="true" />
      </div>
      <div className="tc-tray" role="list" aria-label="לוח האותיות שנאספו">
        {groups.map((word, w) => (
          <div className="tc-word" key={w}>
            {word.map((lock) => {
              const letter = completed[lock.id];
              const delay = letter ? 250 + (order += 1) * 110 : 0;
              return (
                <div role="listitem" key={lock.id} className={`tc-slot ${letter ? "has-letter" : ""}`} aria-label={letter ? `מנעול ${lock.id}: ${letter}` : `מנעול ${lock.id}: טרם נחשפה אות`}>
                  {letter ? <span className="tc-sort" style={{ animationDelay: `${delay}ms` }}><b>{letter}</b></span> : <span className="tc-empty" aria-hidden="true">?</span>}
                  <small>{String(lock.id).padStart(2, "0")}</small>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="tc-caption">
        {found === 12 ? "כל 12 האותיות במקומן. המשפט הסודי שלם." : `${found} מתוך 12 אותיות במקומן · המשפט הסודי מתגלה אות אחר אות`}
      </p>
    </section>
  );
}

// Inside a room, the header holds the name of the team investigating that room (each room its own team).
const RoomTeam = createContext(null);
// the letters found so far ({ lockId: letter }), for the lock meter in every header
const Progress = createContext(null);

// Twelve small padlocks: copper while locked, glowing gold once open. Always in the header.
function LockMeter() {
  const completed = useContext(Progress) || {};
  const n = Object.keys(completed).length;
  return (
    <span className="lock-meter" role="img" aria-label={`${n} מתוך 12 מנעולים נפתחו`}>
      {LOCKS.map((lock) => <Padlock key={lock.id} open={Boolean(completed[lock.id])} />)}
    </span>
  );
}

function ArchiveHeader({ name, completedCount, onMap }) {
  const team = useContext(RoomTeam);
  return (
    <header className="game-header">
      <div className="archive-wordmark">
        <span className="wordmark-icon" aria-hidden="true">✦</span>
        <span><strong>התיבה הסודית</strong><small>12 המפתחות למטמון</small></span>
      </div>
      <div className="header-status">{team ? <span className="header-team"><small>חדר {team.lockId}</small><b>{team.value.trim() || "צוות החקירה"}</b></span> : <span>{name || "צוות החקירה"}</span>}</div>
      <div className="header-progress">
        <LockMeter />
        <span>נפתחו <b>{completedCount}</b> · נותרו <b>{12 - completedCount}</b></span>
        {onMap && <button type="button" className="header-map" onClick={onMap}>אל התיבה</button>}
      </div>
    </header>
  );
}

// The command centre: an old research station built around the place where the chest was found.
// The chest stands in the middle; hovering a lock names its investigation, clicking enters it.
// The investigation log: a leather notebook lying open on the desk. Six cases on each page.
// A solved case has the room's photo taped in, its insight written by hand and a red stamp with the letter.
// A case not yet reached is a classified file: its title is blacked out.
function CaseNotebook({ state, completedCount, onOpenLock, onTeamName }) {
  const page = (locks) => (
    <ol className="nb-cases">
      {locks.map((lock) => {
        const done = Boolean(state.completed[lock.id]);
        const available = done || lock.id <= state.unlockedThrough;
        const kind = done ? "is-done" : available ? "is-open" : "is-sealed";
        return (
          <li key={lock.id} className={`nb-case ${kind}`}>
            <button type="button" disabled={!available} onClick={() => onOpenLock(lock.id)} aria-label={`חקירה ${lock.id}, ${lock.title}${done ? ", הושלמה" : available ? ", זמינה" : ", נעולה"}`}>
              <span className="nb-num">תיק {String(lock.id).padStart(2, "0")}</span>
              {done ? (
                <span className="nb-photo" aria-hidden="true"><img src={EVIDENCE_IMAGES[lock.id - 1]} alt="" /></span>
              ) : (
                <span className="nb-photo is-empty" aria-hidden="true" />
              )}
              <span className="nb-body">
                {available ? <strong>{lock.title}</strong> : <strong className="nb-redacted">{"█".repeat(Math.max(6, Math.round(lock.title.length * 0.7)))}</strong>}
                <small>{available ? lock.virtue : "חסוי · ייפתח בהמשך"}</small>
                {done && STORY[lock.id]?.reveal && <span className="nb-hand">{STORY[lock.id].reveal}</span>}
                {!done && available && <span className="nb-hand is-todo">החקירה ממתינה לך. להיכנס ←</span>}
              </span>
              <span className="nb-stamp" aria-hidden="true">
                {done ? <><em>פוענח</em><b>{state.completed[lock.id]}</b></> : available ? <em>בחקירה</em> : <em>חסוי</em>}
              </span>
            </button>
            <label className="nb-team-line">
              <span>חוקרות:</span>
              <input
                value={state.teamNames?.[lock.id] || ""}
                onChange={(event) => onTeamName(lock.id, event.target.value.slice(0, 28))}
                maxLength={28}
                autoComplete="off"
                placeholder="שם הצוות לחדר הזה"
                aria-label={`שם הצוות שחוקר את חדר ${lock.id}`}
              />
            </label>
          </li>
        );
      })}
    </ol>
  );
  return (
    <section className="case-notebook" aria-labelledby="log-title">
      <span className="nb-ribbon" aria-hidden="true" />
      <div className="nb-spread">
        <div className="nb-page is-right">
          <header className="nb-head">
            <span className="nb-classified">סודי ביותר</span>
            <h2 id="log-title">יומן החקירות</h2>
            <p>פתחה את התיק: <b>{state.name || "—"}</b></p>
            <p>פוענחו <b>{completedCount}</b> תיקים מתוך 12</p>
          </header>
          {page(LOCKS.slice(0, 6))}
        </div>
        <div className="nb-gutter" aria-hidden="true" />
        <div className="nb-page is-left">
          {page(LOCKS.slice(6))}
          <p className="nb-foot">12 תיקים · 12 אותיות · תיבה אחת</p>
        </div>
      </div>
    </section>
  );
}

// the station's 3D chest is lit by the same hour as the desert behind it
function chestLight(keys) {
  const p = paletteAt(keys);
  return { sunX: p["sun-x"], sunY: p["sun-y"], night: p.night, warm: p.warm };
}

function MapScreen({ state, onOpenLock, onEnterFinal, onReset, onTeamName }) {
  const completedCount = Object.keys(state.completed).length;
  const nextLock = LOCKS.find((lock) => !state.completed[lock.id]);
  const names = Object.fromEntries(LOCKS.map((lock) => [lock.id, `${String(lock.id).padStart(2, "0")} · ${lock.title}`]));

  return (
    <main className="screen screen-map screen-station" dir="rtl" id="main-content" tabIndex="-1">
      <ArchiveHeader name={state.name} completedCount={completedCount} />
      <section className="station-chest" aria-label="התיבה">
        <Chest3D
          light={chestLight(completedCount)}
          completed={state.completed}
          current={nextLock?.id ?? null}
          names={names}
          onLock={onOpenLock}
          fallback={<Chest completed={state.completed} current={nextLock?.id ?? null} onLock={onOpenLock} size="large" names={names} />}
        />
        <p className="station-status">
          {completedCount === 12 ? "כל 12 המפתחות זוהו. התיבה מוכנה לפתיחה." : `נפתחו ${completedCount} מנעולים. ${12 - completedCount} עדיין נעולים.`}
        </p>
        {completedCount === 12 ? (
          <button className="primary-button" onClick={onEnterFinal}>פותחים את התיבה <span aria-hidden="true">←</span></button>
        ) : nextLock && (
          <button className="primary-button" onClick={() => onOpenLock(nextLock.id)}>
            החקירה הבאה: {nextLock.title} <span aria-hidden="true">←</span>
          </button>
        )}
      </section>
      <section className="station-desk">
        <TypeCase completed={state.completed} />
        <CaseNotebook state={state} completedCount={completedCount} onOpenLock={onOpenLock} onTeamName={onTeamName} />
      </section>
      <footer className="screen-footer">
        <span>המסע נשמר במכשיר הזה בלבד</span>
        <button type="button" className="text-button reset-progress-button" onClick={onReset}>איפוס ההתקדמות</button>
      </footer>
    </main>
  );
}


// The room comes first: its picture fills the screen and the narrator sets the scene.
// The activity opens only after the narration has finished. With narration off (or no voice),
// the text stays on screen and a button opens the activity.
// The sound each room makes as it appears (archive pages, the mechanism, the recorder...).
const ROOM_SOUNDS = { 1: "focus", 2: "page", 3: "glint", 4: "mechanism", 5: "static", 6: "page", 7: "page", 8: "write", 9: "coin", 10: "glint", 11: "page", 12: "swell" };

function RoomBriefing({ kicker, title, text, narration, photo, fallback, section = false, sfx, onDone }) {
  const [phase, setPhase] = useState("speaking");
  const team = useContext(RoomTeam);
  const typing = useRef(false);
  const done = useRef(false);
  const left = useRef(false);
  // Opens the activity once: when the fade-out ends, or by a timer if the animation does not report.
  const leave = () => { if (!left.current) { left.current = true; onDone(); } };
  const finish = () => {
    if (done.current) return;
    done.current = true;
    stopNarration();
    setPhase("leaving");
    window.setTimeout(leave, 900);
  };
  useSkipNarration(finish);

  useEffect(() => {
    let alive = true;
    const timers = [];
    if (sfx) timers.push(window.setTimeout(() => sound.play(sfx), 250));
    timers.push(window.setTimeout(() => {
      narrate(narration || text).then((ok) => {
        if (!alive || done.current) return;
        if (ok && !typing.current) timers.push(window.setTimeout(() => alive && !typing.current && finish(), 900));
        else if (ok) setPhase("silent");
        else setPhase("silent");
      });
    }, section ? 300 : 900));
    // Safety net: never keep the room closed if the audio hangs.
    timers.push(window.setTimeout(() => alive && !done.current && setPhase("silent"), 12000 + (narration || text).length * 110));
    return () => { alive = false; timers.forEach(window.clearTimeout); stopNarration(); };
  }, []);

  // A lantern in the hand: the light follows the pointer and the room shifts gently, as if seen through a doorway.
  const roomRef = useRef(null);
  const onMove = (event) => {
    const el = roomRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (event.clientX - r.left) / r.width;
    const y = (event.clientY - r.top) / r.height;
    el.style.setProperty("--lx", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--ly", `${(y * 100).toFixed(1)}%`);
    el.style.setProperty("--px", (x - 0.5).toFixed(3));
    el.style.setProperty("--py", (y - 0.5).toFixed(3));
  };

  return (
    <div ref={roomRef} onPointerMove={onMove} className={`room-briefing ${section ? "is-section" : ""} ${phase === "leaving" ? "is-leaving" : ""}`} dir="rtl" role="region" aria-label={title} onAnimationEnd={(event) => { if (event.animationName === "briefing-out") leave(); }}>
      <div className="briefing-depth" aria-hidden="true"><div className="briefing-photo" style={{ backgroundImage: backdrop(photo, fallback || "linear-gradient(#16100B, #090705)") }} /></div>
      <div className="briefing-shade" aria-hidden="true" />
      <div className="briefing-rays" aria-hidden="true"><i /><i /><i /><i /></div>
      <div className="briefing-motes" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ "--i": i, left: `${(i * 37) % 100}%`, animationDelay: `${-(i * 1.7) % 14}s`, animationDuration: `${11 + (i % 7) * 2}s` }} />)}</div>
      <div className="briefing-lantern" aria-hidden="true" />
      <div className="briefing-copy">
        <p className="briefing-kicker">{kicker}</p>
        <h1 className="briefing-title">{title}</h1>
        <div className="briefing-rule" aria-hidden="true" />
        <CaptionedText className="briefing-text" text={text} />
        {team && !section && <TeamCrest name={team.value.trim()} lockId={team.lockId} />}
        <div className="briefing-foot">
          {phase === "speaking" && (
            <>
              <span className="briefing-listening" aria-hidden="true"><i /><i /><i /> הקריינות מתנגנת</span>
              <button type="button" className="ghost-button briefing-next" onClick={finish} aria-label="הבא, דילוג על הקריינות">הבא <span aria-hidden="true">←</span></button>
            </>
          )}
          {phase === "silent" && (
            <button type="button" className="primary-button briefing-start" onClick={finish}>
              {section ? "ממשיכות" : "נכנסות לחקירה"} <span aria-hidden="true">←</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// A room: first the briefing, then the activity. A room that was already opened goes straight in.
function RoomScreen({ state, lock, onMap, onAnswer }) {
  const [briefed, setBriefed] = useState(Boolean(state.completed[lock.id]));
  if (!briefed) {
    return (
      <RoomBriefing
        kicker={`חדר ${String(lock.id).padStart(2, "0")} · ${lock.virtue}`}
        title={lock.title}
        text={roomBriefingText(lock)}
        narration={roomOpening(lock)}
        photo={EVIDENCE_IMAGES[lock.id - 1]}
        fallback={ROOM_FALLBACK(lock.id)}
        sfx={ROOM_SOUNDS[lock.id]}
        onDone={() => setBriefed(true)}
      />
    );
  }
  return <InvestigationScreen state={state} lock={lock} onMap={onMap} onAnswer={onAnswer} />;
}

// The room title during the activity: no story text next to the questions.
function CaseTitle({ eyebrow, title }) {
  return (
    <section className="case-heading is-compact">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
    </section>
  );
}

function MatchingChallenge({ state, lock, onMap, onComplete }) {
  const [selectedPerson, setSelectedPerson] = useState(null);
  const [matches, setMatches] = useState({});
  const [feedback, setFeedback] = useState("");
  const matchedCount = Object.keys(matches).length;
  const deeds = lock.pairs.map((pair, index) => ({ ...pair, pairIndex: index })).reverse();

  const chooseDeed = (deedIndex) => {
    if (selectedPerson === null) {
      setFeedback("בחרו תחילה דמות, ואז את המעשה המתאים.");
      return;
    }
    if (selectedPerson === deedIndex) {
      const nextMatches = { ...matches, [selectedPerson]: deedIndex };
      setMatches(nextMatches);
      setSelectedPerson(null);
      setFeedback("התאמה נמצאה. החסד נשמר בארכיון.");
      if (Object.keys(nextMatches).length === lock.pairs.length) onComplete(lock.id, lock.questions.length);
      return;
    }
    setSelectedPerson(null);
    setFeedback("החיבור הזה לא מתאים. קראו שוב את התיק ונסו צמד אחר.");
  };

  return (
    <main className="screen screen-investigation screen-matching" dir="rtl" id="main-content" tabIndex="-1" style={roomBackground(lock.id)}>
      <ArchiveHeader name={state.name} completedCount={Object.keys(state.completed).length} />
      <button className="back-link" type="button" onClick={onMap}><span aria-hidden="true">→</span> לוח התיבה</button>
      <CaseTitle eyebrow={`תיק התאמות • מנעול 07 מתוך 12`} title={lock.title} />
      <section className="matching-panel">
        <div className="matching-heading">
          <div><p className="question-label">חיבור בין דמות למעשה</p><h2>מי עשתה חסד עם מי?</h2></div>
          <div className="match-counter" aria-live="polite"><strong>{matchedCount}</strong><span> / {lock.pairs.length}</span></div>
        </div>
        <div className="scroll-box" aria-hidden="true">{lock.pairs.map((pair, index) => <span key={pair.person} className={`mini-scroll ${Object.prototype.hasOwnProperty.call(matches, index) ? "is-open" : ""}`} />)}</div>
        <p className="matching-instruction">בחרו שם בעמודה אחת, ואז את המעשה המתאים בעמודה השנייה.</p>
        <div className="matching-columns">
          <div className="matching-column" role="group" aria-label="דמויות">
            <h3>הדמות</h3>
            {lock.pairs.map((pair, index) => {
              const isMatched = Object.prototype.hasOwnProperty.call(matches, index);
              return (
                <button key={pair.person} type="button" className={`match-card person-card ${selectedPerson === index ? "match-selected" : ""} ${isMatched ? "match-done" : ""}`} onClick={() => { if (!isMatched) { setSelectedPerson(index); setFeedback(""); } }} disabled={isMatched} aria-pressed={selectedPerson === index}>
                  <span>{pair.person}</span><small>{isMatched ? "הותאם ✓" : "בחירה"}</small>
                </button>
              );
            })}
          </div>
          <div className="matching-column deeds-column" role="group" aria-label="מעשי חסד">
            <h3>המעשה</h3>
            {deeds.map((item) => {
              const isMatched = Object.prototype.hasOwnProperty.call(matches, item.pairIndex);
              return (
                <button key={item.deed} type="button" className={`match-card deed-card ${isMatched ? "match-done" : ""}`} onClick={() => { if (!isMatched) chooseDeed(item.pairIndex); }} disabled={isMatched}>
                  <span>{item.deed}</span><small>{isMatched ? "נמצא הצמד ✓" : "התאמה"}</small>
                </button>
              );
            })}
          </div>
        </div>
        {feedback && <p className="answer-feedback" role="status" aria-live="polite">{feedback}</p>}
      </section>
      <footer className="screen-footer"><span>כל צמד נכון חושף עוד חלק מהארכיון</span><span>מנעול 07 / גמילות חסדים</span></footer>
    </main>
  );
}

// Questions whose answers appear only after the recording was heard.
const LISTEN_FIRST = ["melody", "voice", "reverse"];

function InvestigationScreen({ state, lock, onMap, onAnswer }) {
  const [selected, setSelected] = useState(null);
  const [misses, setMisses] = useState(0);
  const [heard, setHeard] = useState(false);
  const questionIndex = state.questionByLock[lock.id] || 0;
  const questions = Array.isArray(lock.questions) ? lock.questions : [];
  const question = questions[questionIndex];
  const section = question?.section;
  const newSection = Boolean(section) && (questionIndex === 0 || questions[questionIndex - 1]?.section !== section);
  const isComplete = Boolean(state.completed[lock.id]);
  const isCorrect = selected === question?.answer;
  const isZoomCase = lock.id === 1 && !question?.media;
  const isRecordingCase = lock.id === 5;
  const isLibraryCase = lock.id === 6 && !question?.media;
  const isWordplayCase = lock.kind === "wordplay";
  const isCategoryCase = lock.kind === "category";
  const isDignityCase = lock.kind === "dignity";
  const isEtiquetteCase = lock.kind === "etiquette";
  const hasStage = Boolean(question?.media);
  const sectionCount = questions.filter((q) => q.section === section).length;
  const sectionIndex = questions.slice(0, questionIndex).filter((q) => q.section === section).length;
  const isFinalCase = lock.kind === "final";

  // A new activity inside the room gets its own short spoken introduction, before its questions appear.
  const [briefedAt, setBriefedAt] = useState(-1);
  const needsSectionIntro = newSection && questionIndex > 0 && Boolean(SECTION_LINES[section]) && briefedAt !== questionIndex;

  useEffect(() => { setSelected(null); setMisses(0); setHeard(false); }, [lock.id, questionIndex]);
  const choose = (index) => {
    if (isCorrect && selected !== null) return;
    setSelected(index);
    if (index !== question.answer) setMisses((n) => n + 1);
  };

  if (isComplete) {
    return (
      <main className="screen screen-investigation" dir="rtl" tabIndex="-1" style={roomBackground(lock.id)}>
        <ArchiveHeader name={state.name} completedCount={Object.keys(state.completed).length} />
        <section className="case-complete-card">
          <p className="eyebrow">תיק החקירה כבר נפתח</p>
          <span className="revealed-letter">{state.completed[lock.id]}</span>
          <h1>{lock.virtue}</h1>
          <p>האות הזו כבר נשמרה בלוח המפתחות.</p>
          <button className="primary-button" onClick={onMap}>חזרה ללוח התיבה</button>
        </section>
      </main>
    );
  }

  if (lock.kind === "rapid") {
    return (
      <RapidGame
        lock={lock}
        onMap={onMap}
        onComplete={() => onAnswer(lock.id, null)}
        header={<ArchiveHeader name={state.name} completedCount={Object.keys(state.completed).length} />}
        heading={(
          <CaseTitle eyebrow={`התראת אבטחה • מנעול 04 מתוך 12`} title={lock.title} />
        )}
      />
    );
  }
  if (lock.kind === "matching") {
    return <MatchingChallenge state={state} lock={lock} onMap={onMap} onComplete={onAnswer} />;
  }
  if (lock.kind === "wordplay") {
    return (
      <Crossword
        lock={lock}
        onMap={onMap}
        onComplete={onAnswer}
        header={<ArchiveHeader name={state.name} completedCount={Object.keys(state.completed).length} />}
        heading={(
          <CaseTitle eyebrow={`תיק חקירה 008 • מנעול 8 מתוך 12`} title={lock.title} />
        )}
      />
    );
  }

  if (!question) {
    return (
      <main className="screen screen-investigation" dir="rtl" tabIndex="-1" style={roomBackground(lock.id)}>
        <ArchiveHeader name={state.name} completedCount={Object.keys(state.completed).length} />
        <section className="case-complete-card">
          <p className="eyebrow">החקירה הבאה נבנית</p>
          <h1>מנעול {lock.id}: {lock.title}</h1>
          <p>אפשר לחזור ללוח התיבה. החקירה תיפתח אחרי השלמת המנעול הקודם.</p>
          <button className="primary-button" onClick={onMap}>חזרה ללוח התיבה</button>
        </section>
      </main>
    );
  }

  if (needsSectionIntro) {
    return (
      <RoomBriefing
        key={`section-${questionIndex}`}
        section
        kicker={`חדר ${String(lock.id).padStart(2, "0")} · פעילות חדשה`}
        title={question.sectionTitle || lock.title}
        text={SECTION_LINES[section]}
        photo={EVIDENCE_IMAGES[lock.id - 1]}
        fallback={ROOM_FALLBACK(lock.id)}
        onDone={() => setBriefedAt(questionIndex)}
      />
    );
  }

  return (
    <main className="screen screen-investigation" dir="rtl" id="main-content" tabIndex="-1" style={roomBackground(lock.id)}>
      <ArchiveHeader name={state.name} completedCount={Object.keys(state.completed).length} />
      <button className="back-link" type="button" onClick={onMap}><span aria-hidden="true">→</span> לוח התיבה</button>
      <CaseTitle eyebrow={`תיק חקירה ${String(lock.id).padStart(3, "0")} • מנעול ${lock.id} מתוך 12`} title={lock.title} />
      {hasStage && newSection && <div className="section-banner" key={`sec-${section}`}><span>פעילות</span><strong>{question.sectionTitle}</strong></div>}
      <div className={`investigation-layout ${hasStage ? "has-stage" : ""}`}>
        {hasStage && (question.oral
          ? (question.media.type === "trio"
            ? <TrioStage question={question} onDone={() => onAnswer(lock.id, questionIndex)} />
            : <IllusionStage question={question} onDone={() => onAnswer(lock.id, questionIndex)} />)
          : <Stage question={question} index={questionIndex} solved={isCorrect} misses={misses} onPlayed={() => setHeard(true)} />)}
        {!hasStage && THEMED_ROOMS.includes(lock.id) && <ThemedStage lockId={lock.id} index={questionIndex} total={questions.length} solved={isCorrect} misses={misses} />}
        {!hasStage && !THEMED_ROOMS.includes(lock.id) && <aside className="case-file">
          <div className="case-file-top"><span>מסמך ארכיוני</span><span className="file-status">נבדק</span></div>
          <div className="evidence-illustration">
            <img className="evidence-photo" src={EVIDENCE_IMAGES[lock.id - 1]} alt="" />
            <span className="evidence-label">ראיה {String(questionIndex + 1).padStart(2, "0")}</span>
          </div>
          <p className="evidence-caption">{isZoomCase ? ["תקריב: שיני מסרק", "תקריב: קליפת תפוז", "תקריב: ראש מפתח", "תקריב: פרט בשעון", "תקריב: סוליית נעל", "תקריב: דף מספר", "אשליית ראייה", "הרחבת שדה הראייה", "אמירה בעין טובה"][questionIndex] : lock.evidenceTitle || lock.virtue}</p>
          <div className="file-rule" />
          <p className="file-note"><span aria-hidden="true">“</span>{isZoomCase ? "מי שמסתכל היטב מגלה דברים שאחרים מפספסים." : lock.caseNote || "בדקו את הפרטים. השאירו מקום לסיפור המלא."}</p>
          <div className="file-index"><span>ארכיון מרכזי</span><span>עמוד {questionIndex + 1} / {questions.length}</span></div>
        </aside>}
        <section className="question-panel" aria-labelledby="question-title">
          {hasStage ? (
            <div className="question-meter">
              <div className="meter-track"><span style={{ width: `${((questionIndex + (isCorrect ? 1 : 0)) / questions.length) * 100}%` }} /></div>
              {sectionCount <= 20 && (
                <div className={`section-dots section-${section}`} aria-hidden="true">
                  {Array.from({ length: sectionCount }, (_, i) => <i key={i} className={i < sectionIndex || (i === sectionIndex && isCorrect) ? "is-done" : i === sectionIndex ? "is-now" : ""} />)}
                </div>
              )}
              <small>בפעילות זו: {sectionIndex + 1} מתוך {sectionCount}</small>
              <small>שאלה {questionIndex + 1} מתוך {questions.length}</small>
            </div>
          ) : (
          <div className="question-progress">
            {questions.map((_, index) => <span key={index} className={index <= questionIndex ? "progress-active" : ""} />)}
            <small>רמז {String(questionIndex + 1).padStart(2, "0")} / {String(questions.length).padStart(2, "0")}</small>
          </div>
          )}
          <p className="question-label">{hasStage ? question.sectionTitle : isRecordingCase ? "שחזור הודעה" : isLibraryCase ? "שיוך ספר למחבר" : isWordplayCase ? "תשבץ המנעול" : isCategoryCase ? "מציאת המשותף" : isDignityCase ? "הסיפור מאחורי התמונה" : isEtiquetteCase ? "בחירת דרך ארץ" : isFinalCase ? "המפתח האחרון" : "פענוח ראיה"}</p>
          {question.scene && !hasStage && <div className="scene-illustration" role="img" aria-label={question.sceneLabel}><span aria-hidden="true">{question.scene}</span><small>{question.sceneLabel}</small></div>}
          {question.words && (
            <div className="common-words" aria-label={`המילים: ${question.words.join(", ")}`}>
              {question.words.map((word, i) => <span key={word} style={{ "--i": i }}>{word}{selected !== null && isCorrect ? <b> {question.options[question.answer]}</b> : null}</span>)}
            </div>
          )}
          <h2 id="question-title">{question.prompt}</h2>
          {question.banner && <p className="parchment-banner listening-banner">{question.banner}</p>}
          {question.oral && <p className="oral-note">{question.media?.type === "trio" ? "מנחשות בקול מי בתמונות, ואז לוחצות על „גלו מי השלישייה”." : "אומרות בקול שתי אפשרויות, ואז לוחצות על „גלו את הפתרון”."}</p>}
          {LISTEN_FIRST.includes(question.media?.type) && !heard && <p className="oral-note">לחצו על „השמעה” והקשיבו. אפשרויות התשובה יופיעו אחרי ההשמעה.</p>}
          {!question.oral && (!LISTEN_FIRST.includes(question.media?.type) || heard) && <div className={`answer-list ${question.media?.type === "voice" ? "answer-people" : ""}`}>
            {question.options.map((option, index) => (
              <button
                type="button"
                key={option}
                className={`answer-option ${selected === index ? (isCorrect ? "answer-correct" : "answer-wrong") : ""}`}
                onClick={() => choose(index)}
                aria-pressed={selected === index}
              >
                <span className="answer-index">{String.fromCharCode(65 + index)}</span><span>{option}</span>
              </button>
            ))}
          </div>}
          {selected !== null && hasStage && (
            <div className={`answer-feedback stage-feedback ${isCorrect ? "feedback-success" : "feedback-retry"}`} role="status" aria-live="polite">
              {isCorrect ? (
                <>
                  <strong>{question.reveal || "נכון!"}</strong>
                  {question.explain && <p>{question.explain}</p>}
                  {question.source && <small className="rule-source">מקור: {question.source}</small>}
                </>
              ) : <span>{question.hint || "לא בדיוק. הביטו שוב ונסו אפשרות אחרת."}</span>}
            </div>
          )}
          {selected !== null && !hasStage && (
            <p className={`answer-feedback ${isCorrect ? "feedback-success" : "feedback-retry"}`} role="status" aria-live="polite">
              {isCorrect ? (isZoomCase ? "נכון. הפרטים הקטנים מחברים את העדות." : "נכון. הרמז הובן.") : "לא בדיוק. הביטו שוב בפרטים ונסו אפשרות אחרת."}
              {isCorrect && question.explain && <><br /><small className="rule-source">{question.explain}</small></>}
              {isCorrect && lock.id === 3 && <span className="conclusion-seal">הבעה היא רמז, לא אבחנה</span>}
            </p>
          )}
          {isCorrect && (
            <button type="button" className="primary-button question-continue" onClick={() => onAnswer(lock.id, questionIndex)}>
              {questionIndex === questions.length - 1 ? "פענוח המנעול" : "לראיה הבאה"} <span aria-hidden="true">←</span>
            </button>
          )}
        </section>
      </div>
      <footer className="screen-footer"><span>כל תשובה שגויה נשארת ללא קנס</span><span>תיק {String(lock.id).padStart(3, "0")}</span></footer>
    </main>
  );
}

function RoomSkipButton({ activeLock, onSkip }) {
  if (activeLock.id >= LOCKS.length) return null;
  return (
    <button className="skip-room-button" type="button" onClick={onSkip}>
      דלג לחדר הבא <span aria-hidden="true">←</span>
    </button>
  );
}

// What happens in each room when its lock opens: the room's own mechanism, then the letter on a small metal plate.
const UNLOCK_MOMENTS = {
  1: { sfx: "focus", lines: ["התמונה מתבהרת, והעדשה מתקרבת אל אחד הפרטים הקטנים.", "מי שמסתכל היטב מגלה דברים שאחרים מפספסים."] },
  2: { sfx: "page", lines: ["היומן נסגר.", "חותמת שעווה מוטבעת עליו.", "מתוך היומן נשלפת פיסת מתכת עם האות."] },
  3: { sfx: "glint", lines: ["כל מסגרות התמונות מוארות באור יום.", "אחת המסגרות נפתחת מעט, ומאחוריה מתגלה האות."] },
  4: { sfx: "mechanism", lines: ["הגלגלים נעצרים.", "נשמע צליל שחרור מכני.", "מנגנון קטן נפתח מתוך הקיר, והאות הרביעית מתגלה."] },
  5: { sfx: "static", lines: ["הסליל נעצר, וההקלטה הופכת ברורה.", "נפתח תא קטן במכשיר, ובתוכו האות."] },
  6: { sfx: "page", lines: ["ספר גדול נפתח על השולחן.", "אור שמש פוגע בדף המרכזי.", "מתחת לדף מתגלה האות השישית."] },
  7: { sfx: "page", lines: ["כל המסמכים חוזרים למקומם, והתיקים מסודרים.", "תיק אחד נפתח, ובתוכו האות השביעית."] },
  8: { sfx: "mechanism", lines: ["הלוח מתקפל פנימה כמו מנגנון מכני.", "מאחוריו מופיעה האות השמינית."] },
  9: { sfx: "coin", lines: ["כל המטבעות מפסיקים לנוע.", "מגירה קטנה נפתחת, ומתוכה מתגלה האות התשיעית."] },
  10: { sfx: "glint", lines: ["כל התמונות בגלריה מוארות.", "״כי בצלם אלקים עשה את האדם״ (בראשית ט, ו).", "מסגרת מרכזית נפתחת ומגלה את האות העשירית."] },
  11: { sfx: "page", lines: ["הספר נפתח, ודפיו מתרוממים באיטיות.", "מתחת לכריכה מופיעה האות האחת עשרה."] },
  12: { sfx: "swell", lines: ["הלב שעל התיבה מתחיל להאיר.", "כל 12 המנעולים מוארים.", "כל 12 המפתחות זוהו. התיבה מוכנה לפתיחה."] },
};

// The lock opens inside the room: the room's mechanism, the letter plate, then it flies to its place on the board.
function KeyReveal({ lock, completed, team, onMap, onNext }) {
  const completedCount = Object.keys(completed).length;
  const nextLock = LOCKS.find((item) => !completed[item.id]);
  const moment = UNLOCK_MOMENTS[lock.id] || { sfx: "unlock", lines: [] };
  const [line, setLine] = useState(0);
  const [phase, setPhase] = useState(0);
  const [flight, setFlight] = useState({ dx: 0, dy: 0 });
  const plateRef = useRef(null);
  const slotRef = useRef(null);

  useEffect(() => {
    let alive = true;
    const timers = [];
    const at = (ms, fn) => timers.push(window.setTimeout(() => alive && fn(), ms));
    const quick = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const step = quick ? 0 : 1500;
    sound.play(moment.sfx);
    moment.lines.forEach((_, i) => at(400 + i * step, () => setLine(i + 1)));
    const t = 400 + moment.lines.length * step;
    at(t, () => { setPhase(1); sound.play("mechanism"); });
    // the shackle springs open: a click, sparks and a gentle shake of the ground
    at(t + (quick ? 0 : 380), () => { sound.play("unlock"); sound.play("spark"); sound.play("lockChord"); });
    at(t + (quick ? 50 : 1600), () => {
      const k = plateRef.current?.getBoundingClientRect();
      const g = slotRef.current?.getBoundingClientRect();
      if (k && g) setFlight({ dx: g.left + g.width / 2 - (k.left + k.width / 2), dy: g.top + g.height / 2 - (k.top + k.height / 2) });
      setPhase(2);
      sound.play("keyFly");
    });
    at(t + (quick ? 100 : 2500), () => { setPhase(3); sound.play("click"); });
    at(t + (quick ? 150 : 3300), () => setPhase(4));
    return () => { alive = false; timers.forEach(window.clearTimeout); };
  }, [lock.id]);

  return (
    <main className={`screen screen-reveal unlock-room unlock-${lock.id} reveal-phase-${phase}`} dir="rtl" tabIndex="-1" style={{ ...gateStyle(lock.id), ...roomPaletteStyle(lock.id) }}>
      <div className="unlock-photo" style={{ backgroundImage: backdrop(EVIDENCE_IMAGES[lock.id - 1], ROOM_FALLBACK(lock.id)) }} aria-hidden="true" />
      <div className="unlock-shade" aria-hidden="true" />
      <div className="reveal-strip" aria-label="לוח האותיות">
        {LOCKS.map((item) => {
          const isThis = item.id === lock.id;
          const shown = completed[item.id] && (!isThis || phase >= 3);
          return (
            <span key={item.id} ref={isThis ? slotRef : undefined} className={`strip-slot ${shown ? "has-letter" : ""} ${isThis && phase >= 3 ? "just-opened" : ""}`}>
              <b>{shown ? completed[item.id] : ""}</b>
              <small>{String(item.id).padStart(2, "0")}</small>
            </span>
          );
        })}
      </div>

      <div className="unlock-lines" aria-live="polite">
        {moment.lines.slice(0, line).map((text, i) => <p key={i} className={i === moment.lines.length - 1 ? "is-last" : ""}>{text}</p>)}
      </div>

      {phase === 1 && (
        <div className="unlock-lock" aria-hidden="true">
          <Padlock className="unlock-padlock" />
          <Sparks className="unlock-sparks" count={90} delay={380} />
        </div>
      )}

      {phase >= 1 && phase < 3 && (
        <div className={`unlock-plate ${phase >= 2 ? "is-flying" : ""}`} ref={plateRef} style={{ "--dx": `${flight.dx}px`, "--dy": `${flight.dy}px` }} aria-hidden="true">
          <span>{lock.letter}</span>
        </div>
      )}

      {phase >= 4 && <div className="reveal-copyblock">
        <p className="reveal-stamp">מנעול {String(lock.id).padStart(2, "0")} נפתח · {lock.virtue}{team ? ` · בידי ${team}` : ""}</p>
        <p className="reveal-copy">{STORY[lock.id]?.reveal}</p>
        <p className="reveal-count">{completedCount} מתוך 12 מפתחות נאספו</p>
        <div className="reveal-actions">
          <button className="primary-button" onClick={onMap}>חוזרות אל התיבה <span aria-hidden="true">←</span></button>
          {nextLock && <button className="ghost-button" onClick={() => onNext(nextLock.id)}>ישר לחקירה הבאה: {nextLock.title}</button>}
        </div>
      </div>}
    </main>
  );
}

// Between the map and a room: the screen fades to dark and the room appears.
// The final code: the twelve brass letters are laid out of order; tap (or drag) each one into its place
// to build the sentence. Typing the code is still possible, under "להקליד את הקוד".
const TILE_ORDER = [7, 2, 10, 0, 5, 11, 3, 8, 1, 9, 4, 6];
const SECRET_PLAIN = SECRET.normalize("NFC").replace(/\s/g, "");

function LetterArranger({ letters, onSolved }) {
  const [slots, setSlots] = useState(() => Array(letters.length).fill(null));
  const [status, setStatus] = useState("");
  const [drag, setDrag] = useState(null);
  const used = new Set(slots.filter((v) => v !== null));
  const word = slots.map((v) => (v === null ? "" : letters[v])).join("");

  useEffect(() => {
    if (slots.some((v) => v === null)) { setStatus(""); return undefined; }
    if (word === SECRET_PLAIN) {
      setStatus("solved");
      sound.play("lockChord");
      const t = window.setTimeout(onSolved, 1300);
      return () => window.clearTimeout(t);
    }
    setStatus("wrong");
    sound.play("wrong");
    return undefined;
  }, [slots]);

  const place = (tile, at = null) => {
    if (status === "solved") return;
    setSlots((current) => {
      const next = current.map((v) => (v === tile ? null : v));
      const target = at ?? next.findIndex((v) => v === null);
      if (target < 0) return current;
      next[target] = tile;
      return next;
    });
    sound.play("click");
  };
  const lift = (at) => {
    if (status === "solved" || slots[at] === null) return;
    setSlots((current) => current.map((v, i) => (i === at ? null : v)));
  };

  let n = -1;
  return (
    <div className={`arranger is-${status || "building"}`}>
      <div className="arranger-slots" aria-label="המשפט הסודי">
        {SECRET_WORDS.map((len, w) => (
          <div className="arranger-word" key={w}>
            {Array.from({ length: len }, () => {
              n += 1;
              const at = n;
              const tile = slots[at];
              return (
                <button
                  type="button"
                  key={at}
                  className={`arranger-slot ${tile !== null ? "is-filled" : ""}`}
                  onClick={() => lift(at)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => { event.preventDefault(); if (drag !== null) place(drag, at); setDrag(null); }}
                  aria-label={tile !== null ? `מקום ${at + 1}: ${letters[tile]}. לחיצה מחזירה את האות` : `מקום ${at + 1}: ריק`}
                >
                  {tile !== null ? <b>{letters[tile]}</b> : <i aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="arranger-tray" aria-label="האותיות שנאספו">
        {TILE_ORDER.filter((i) => i < letters.length).map((tile) => (
          <button
            type="button"
            key={tile}
            className={`arranger-tile ${used.has(tile) ? "is-used" : ""}`}
            disabled={used.has(tile) || status === "solved"}
            draggable={!used.has(tile)}
            onDragStart={() => setDrag(tile)}
            onDragEnd={() => setDrag(null)}
            onClick={() => place(tile)}
            aria-label={`האות ${letters[tile]}`}
          >
            <b>{letters[tile]}</b>
          </button>
        ))}
      </div>
      <p className="arranger-status" role="status" aria-live="polite">
        {status === "solved" ? "המשפט שלם. התיבה נפתחת…" : status === "wrong" ? "האותיות לא מסתדרות למשפט. לחצו על אות כדי להחזיר אותה, ונסו סדר אחר." : "לחצו על אות (או גררו אותה) כדי להניח אותה במקום הבא."}
      </p>
      {slots.some((v) => v !== null) && status !== "solved" && (
        <button type="button" className="ghost-button arranger-clear" onClick={() => setSlots(Array(letters.length).fill(null))}>↺ מתחילות מחדש</button>
      )}
    </div>
  );
}

function PasswordScreen({ state, onBack, onOpenChest }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const letters = LOCKS.map((lock) => state.completed[lock.id] || lock.letter);

  const submit = (event) => {
    event.preventDefault();
    const normalized = password.normalize("NFC").replace(/\s/g, "");
    if (normalized === SECRET_PLAIN) {
      setError("");
      onOpenChest();
      return;
    }
    setError("הקוד לא פתח את התיבה. בדקו את הרצף שהרכבתם ונסו שוב.");
  };

  return (
    <main className="screen screen-password" dir="rtl" id="main-content" tabIndex="-1">
      <ArchiveHeader name={state.name} completedCount={Object.keys(state.completed).length} />
      <button className="back-link" type="button" onClick={onBack}><span aria-hidden="true">→</span> לוח התיבה</button>
      <section className="password-panel">
        <div className="password-seal" aria-hidden="true">⚿</div>
        <p className="eyebrow">כל 12 המפתחות זוהו. התיבה מוכנה לפתיחה.</p>
        <h1>מהו הקוד לתיבה?</h1>
        <p className="password-copy">כל שנים עשר המנעולים זוהרים. סדרו את 12 האותיות שאספתן למשפט אחד — שלוש מילים — והתיבה תיפתח.</p>
        <LetterArranger letters={letters} onSolved={onOpenChest} />
        <details className="password-typed">
          <summary>להקליד את הקוד</summary>
          <form className="password-form" onSubmit={submit}>
            <label htmlFor="treasure-password">הקוד הסודי</label>
            <input id="treasure-password" value={password} onChange={(event) => { setPassword(event.target.value); setError(""); }} autoComplete="off" autoCapitalize="off" spellCheck="false" aria-describedby={error ? "password-error" : undefined} placeholder="אפשר להקליד גם עם רווחים" />
            {error && <p className="password-error" id="password-error" role="alert">{error}</p>}
            <button type="submit" className="primary-button">מנסים לפתוח <span aria-hidden="true">←</span></button>
          </form>
        </details>
        <p className="password-footnote">ניסיון שגוי לא מוחק את המידע שנאסף.</p>
      </section>
    </main>
  );
}

const SCROLL_LINES = [
  "״בני, מה אני מבקש מכם?",
  "שתהיו אוהבים זה את זה",
  "ומכבדים זה את זה...״",
];

function TreasureScreen({ state, onMap }) {
  const virtues = LOCKS.map((lock) => lock.virtue);
  const [phase, setPhase] = useState(0);
  const [lit, setLit] = useState(0);
  const [run, setRun] = useState(0);

  useEffect(() => {
    let alive = true;
    const timers = [];
    const at = (ms, fn) => timers.push(window.setTimeout(() => alive && fn(), ms));
    setPhase(0);
    setLit(0);
    setSky("night", 1200);
    // a moment of silence in the dark desert night, and then the twelve locks open one by one
    sound.hush(1.2);
    at(1200, () => sound.play("swell"));
    for (let i = 1; i <= 12; i += 1) at(1100 + i * 260, () => { setLit(i); sound.play(i === 12 ? "unlock" : "click"); if (i === 12) { sound.play("lockChord"); sound.play("spark"); } });
    // the lid rises with the first light: the night turns to dawn over six seconds
    at(4600, () => { setPhase(1); sound.play("chest"); setSky("dawn", 6000); });
    at(8000, () => {
      setPhase(2);
      sound.play("page");
      narrate(`עם הקרן הראשונה של השחר, המכסה עלה לאט. ובתוך התיבה, מעל הזהב, חיכתה מגילה עתיקה. בני, מה אני מבקש מכם? שתהיו אוהבים זה את זה, ומכבדים זה את זה. האוצר האמיתי הוא אהבה. האוצר האמיתי הוא כבוד. והאוצר האמיתי הוא הלב הטוב.`);
    });
    at(10900, () => setPhase(3));
    return () => { alive = false; timers.forEach(window.clearTimeout); };
  }, [run]);
  useEffect(() => () => setSky(null), []);

  return (
    <main className={`screen screen-treasure phase-${phase}`} dir="rtl" id="main-content" tabIndex="-1">
      <ArchiveHeader name={state.name} completedCount={Object.keys(state.completed).length} />
      <section className="treasure-stage" aria-label="פתיחת התיבה">
        {phase >= 1 && <LightBurst intensity={0.6} />}
        {phase >= 1 && <Sparks className="treasure-sparks" y={0.42} count={120} spread={1.2} />}
        <Chest completed={phase >= 1 ? state.completed : {}} lit={lit} open={phase >= 1} size="hero" />
        <div className="treasure-label">{phase === 0 ? `${lit} / 12 מנעולים נפתחים...` : "כל 12 המנעולים נפתחו"}</div>
      </section>
      {phase >= 2 && (
        <section className="treasure-layout">
          <div className="opened-chest-scene">
            <img className="opened-chest-image" src={scrollImage} alt="מגילה עתיקה עם חותם שעווה" />
          </div>
          <article className="scroll-panel">
            <p className="eyebrow">המגילה הסודית <span>•</span> נפתחה</p>
            <h1 className="gold-title">האוצר האמיתי</h1>
            <div className="scroll-rule" aria-hidden="true"><i /><span>✦</span><i /></div>
            <blockquote>{SCROLL_LINES.map((line, i) => <span key={line} style={{ "--d": `${0.4 + i * 0.9}s` }}>{line}</span>)}</blockquote>
            <p className="scroll-explanation">עם הקרן הראשונה של השחר, המכסה עלה לאט. אור זהוב הציף את הרי המדבר — ובתוך התיבה, מעל הזהב, חיכתה מגילה עתיקה קשורה בסרט זהוב.</p>
            <p className="scroll-explanation">לאורך המסע ראיתן, הקשבתן, התחשבתן, ויתרתן ובחרתן בטוב. הזהב שבתיבה הוא רק סמל — האוצר האמיתי הוא הקשר, האהבה והכבוד שבין האנשים.</p>
            {phase >= 3 && (
              <>
                <section className="virtue-summary" aria-label="המידות שהתגלו במסע">
                  <h2>12 המפתחות שמצאתן</h2>
                  <ul>{virtues.map((virtue, index) => <li key={virtue} style={{ "--i": index }}><span>{String(index + 1).padStart(2, "0")}</span>{virtue}</li>)}</ul>
                </section>
                <p className="treasure-question">הצלחתן לפתוח את התיבה. אבל האם תצליחו לשמור על האוצר שמצאתן גם לאחר שהמשחק יסתיים?</p>
                <p className="event-treasure-note">התיבה חיכתה ל{HEROINE} — והיא מצאה בה את מה שהיה בתוכה מההתחלה. המסע במדבר הסתיים — המטמון וההפתעות שהוכנו לאירוע מחכים לכן עכשיו.</p>
                <div className="treasure-actions">
                  <button type="button" className="primary-button" onClick={onMap}>לחזור אל התיבה <span aria-hidden="true">←</span></button>
                  <button type="button" className="ghost-button" onClick={() => { stopNarration(); setRun((r) => r + 1); }}>↺ לצפות שוב בפתיחה</button>
                </div>
              </>
            )}
          </article>
        </section>
      )}
      <footer className="screen-footer"><span>הגיע הזמן לקחת את האוצר איתכן</span><span>טוב לב פותח הכול</span></footer>
    </main>
  );
}

function App() {
  const [saved] = useState(readSavedState);
  const [state, setState] = useState(saved.state);
  const [storageWarning, setStorageWarning] = useState(saved.warning);

  useEffect(() => {
    if (!state.started) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      setStorageWarning("");
    } catch (error) {
      console.error("Could not save the treasure-box progress.", error);
      setStorageWarning("שמירת ההתקדמות אינה זמינה כרגע. אפשר להמשיך לשחק, אך הנתונים לא יישמרו.");
    }
  }, [state]);

  useEffect(() => {
    document.querySelector(".screen")?.focus({ preventScroll: true });
  }, [state.screen]);

  // A picture that fails to load is replaced by a quiet framed placeholder, never a broken image.
  useEffect(() => {
    const onError = (event) => {
      const img = event.target;
      if (!(img instanceof HTMLImageElement) || img.dataset.fallback) return;
      img.dataset.fallback = "1";
      img.classList.add("media-missing");
      img.src = MISSING_IMAGE;
    };
    document.addEventListener("error", onError, true);
    return () => document.removeEventListener("error", onError, true);
  }, []);

  // Audio needs a user gesture: wake the engine on the first touch anywhere.
  useEffect(() => {
    const wake = () => sound.init();
    window.addEventListener("pointerdown", wake, { once: true });
    window.addEventListener("keydown", wake, { once: true });
    const clickSound = (event) => {
      const button = event.target.closest?.("button, [role=button]");
      if (button && !button.disabled && !button.classList.contains("game-object")) sound.play("click");
    };
    document.addEventListener("click", clickSound, true);
    return () => document.removeEventListener("click", clickSound, true);
  }, []);

  // A very soft brass tick when the pointer comes over a button (mouse only, never more than one in 140 ms).
  useEffect(() => {
    if (!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) return undefined;
    let last = 0;
    let current = null;
    const onOver = (event) => {
      const button = event.target.closest?.(".primary-button, .ghost-button, .sound-hud button, .answer-option, .cine-start");
      if (button === current) return;
      current = button;
      if (!button || button.disabled) return;
      const now = performance.now();
      if (now - last < 140) return;
      last = now;
      sound.play("hover");
    };
    document.addEventListener("pointerover", onOver, { passive: true });
    return () => document.removeEventListener("pointerover", onOver);
  }, []);

  // Success / failure sounds follow the feedback that appears on screen.
  useEffect(() => {
    let last = 0;
    const fire = (name) => {
      const now = Date.now();
      if (now - last < 250) return;
      last = now;
      sound.play(name);
    };
    const inspect = (el) => {
      if (!(el instanceof Element)) return;
      if (el.matches(".feedback-success, .answer-correct, .wordplay-result")) fire("correct");
      else if (el.matches(".feedback-retry, .answer-wrong, .password-error")) fire("wrong");
      else if (el.matches(".answer-feedback")) {
        if (/נמצאה/.test(el.textContent)) fire("correct");
        else if (/לא מתאים|בחרו תחילה/.test(el.textContent)) fire("wrong");
      }
    };
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((m) => {
        if (m.type === "attributes") inspect(m.target);
        if (m.type === "characterData") inspect(m.target.parentElement);
        m.addedNodes.forEach((node) => inspect(node));
      });
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"], characterData: true });
    return () => observer.disconnect();
  }, []);

  // Score, effects and narration for each scene.
  useEffect(() => {
    const lock = LOCKS.find((item) => item.id === state.activeLockId);
    let timer;
    if (state.screen === "intro") return undefined;
    if (state.screen === "map") {
      // the music of the station follows the hour of the desert
      const keys = Object.keys(state.completed).length;
      sound.setMood(keys >= 12 ? "mapNight" : keys >= 9 ? "mapDusk" : keys >= 5 ? "mapSunset" : "map");
      sound.play("whoosh");
      stopNarration();
    }
    if (state.screen === "room" && lock) {
      sound.setMood(lock.kind === "rapid" ? "alarm" : lock.id === 12 ? "heart" : lock.id === 1 ? "lab" : lock.kind === "wordplay" ? "puzzle" : "room");
      sound.play("whoosh");
      // The room's opening narration is spoken by its briefing (RoomScreen), before the activity appears.
    }
    if (state.screen === "reveal" && lock) {
      sound.setMood("map");
      sound.play("magic");
      timer = window.setTimeout(() => { sound.play("reveal"); narrate(roomFinale(lock)); }, 900);
    }
    if (state.screen === "password") {
      sound.setMood("heart");
      narrate("כל שנים עשר המנעולים זוהרים. התיבה מחכה למילה אחת אחרונה.");
    }
    if (state.screen === "treasure") sound.setMood("treasure");
    return () => window.clearTimeout(timer);
  }, [state.screen, state.activeLockId]);

  // Every move between the great places of the journey goes through a short sandstorm (world/Storm.jsx).
  const start = (teams) => storm(() => setState((current) => ({ ...current, name: "צוות החקירה", teamNames: { ...(current.teamNames || {}), ...teams }, started: true, screen: "map" })));
  const openLock = (id) => setState((current) => {
    const canOpen = current.completed[id] || id <= current.unlockedThrough;
    return canOpen ? { ...current, activeLockId: id, screen: "room" } : current;
  });
  const finishLock = (id) => setState((current) => {
    const lock = LOCKS.find((item) => item.id === id);
    if (!lock || current.completed[id] || id > current.unlockedThrough) return current;
    return {
      ...current,
      completed: { ...current.completed, [id]: lock.letter },
      unlockedThrough: Math.max(current.unlockedThrough, Math.min(LOCKS.length, id + 1)),
      activeLockId: id,
      screen: "reveal",
    };
  });
  const skipToNextRoom = () => storm(() => setState((current) => {
    const nextLock = LOCKS.find((lock) => lock.id === current.activeLockId + 1);
    if (!nextLock) return current;
    return {
      ...current,
      unlockedThrough: Math.max(current.unlockedThrough, nextLock.id),
      activeLockId: nextLock.id,
      screen: "room",
    };
  }));
  const answerQuestion = (id, index) => {
    const lock = LOCKS.find((item) => item.id === id);
    if (!lock) return;
    if (index === null || index >= lock.questions.length - 1) {
      finishLock(id);
      return;
    }
    setState((current) => ({ ...current, questionByLock: { ...current.questionByLock, [id]: index + 1 } }));
  };
  const backToMap = () => { stopNarration(); storm(() => { sound.play("steps"); setState((current) => ({ ...current, screen: "map" })); }); };
  const setTeamName = (id, name) => setState((current) => ({ ...current, teamNames: { ...(current.teamNames || {}), [id]: name } }));
  // Entering a room through its gate (from the map, the chest or the reveal screen).
  const portalBusy = useRef(false);
  const enterRoom = (id, rect) => {
    const canOpen = state.completed[id] || id <= state.unlockedThrough;
    if (!canOpen || portalBusy.current) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { openLock(id); return; }
    // Into the room through the sandstorm: the room's briefing takes over from here.
    portalBusy.current = true;
    stopNarration();
    if (!storm(() => openLock(id))) { portalBusy.current = false; return; }
    window.setTimeout(() => { portalBusy.current = false; }, 1300);
  };
  const enterFinalCode = () => {
    storm(() => setState((current) => Object.keys(current.completed).length === LOCKS.length ? { ...current, screen: "password" } : current));
  };
  // the treasure opens in silence: no storm, only the dark of night before the dawn
  const openTreasure = () => setState((current) => Object.keys(current.completed).length === LOCKS.length ? ({
    ...current,
    screen: "treasure",
    chestOpened: true,
  }) : current);
  const resetProgress = () => {
    if (!window.confirm("לאפס את כל ההתקדמות, השם והאותיות שנאספו? אי אפשר לבטל פעולה זו.")) return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      setStorageWarning("");
    } catch (error) {
      console.error("Could not remove the saved treasure-box progress.", error);
      setStorageWarning("המשחק אופס, אך לא ניתן למחוק את ההתקדמות השמורה מהמכשיר.");
    }
    stopNarration();
    setState(createInitialState());
  };
  // The game master's controls: jump anywhere, open or close a lock by hand, reset.
  const gmActions = {
    jumpTo: (id) => { stopNarration(); setState((current) => ({ ...current, started: true, name: current.name || "צוות החקירה", activeLockId: id, unlockedThrough: Math.max(current.unlockedThrough, id), screen: "room" })); },
    toggleOpen: (id) => setState((current) => {
      const lock = LOCKS.find((item) => item.id === id);
      if (!lock) return current;
      const completed = { ...current.completed };
      if (completed[id]) delete completed[id]; else completed[id] = lock.letter;
      const all = Object.keys(completed).length === LOCKS.length;
      const screen = (current.screen === "password" || current.screen === "treasure") && !all ? "map" : current.screen;
      return { ...current, started: true, completed, unlockedThrough: Math.max(current.unlockedThrough, Math.min(LOCKS.length, id + 1)), chestOpened: all && current.chestOpened, screen };
    }),
    goScreen: (screen) => { stopNarration(); setState((current) => {
      if ((screen === "password" || screen === "treasure") && Object.keys(current.completed).length !== LOCKS.length) return current;
      return { ...current, started: screen === "intro" ? current.started : true, name: current.name || "צוות החקירה", screen, chestOpened: screen === "treasure" ? true : current.chestOpened };
    }); },
    setTeamName: (id, name) => setTeamName(id, name),
    reset: () => resetProgress(),
  };
  const activeLock = LOCKS.find((lock) => lock.id === state.activeLockId);
  const atmosphere = (() => {
    if ((state.screen === "room" || state.screen === "reveal") && activeLock) {
      const [photo, tone] = ROOM_SCENES[activeLock.id];
      if (state.screen === "reveal") return { variant: "reveal", photo, tone: "golden", particles: "gold" };
      return { variant: "room", photo: EVIDENCE_IMAGES[activeLock.id - 1], tone: activeLock.kind === "rapid" ? "alert" : "study", particles: "gold" };
    }
    if (state.screen === "treasure") return { variant: "treasure", photo: DESERT.palms, tone: "golden", particles: "gold" };
    if (state.screen === "password") return { variant: "desert", photo: DESERT.hills, tone: "golden", particles: "gold" };
    if (state.screen === "map") return { variant: "room", photo: stationImage, tone: "study", particles: "dust" };
    return { variant: "desert", photo: DESERT.hills, tone: "golden", particles: "dust" };
  })();
  const sceneKey = `${state.screen}-${state.screen === "room" ? state.activeLockId : ""}`;
  // The open desert: the station, the final code and the treasure stand in it, and the hour moves with the keys.
  const keysFound = Object.keys(state.completed).length;
  const inDesert = state.screen === "map" || state.screen === "password" || state.screen === "treasure";
  const desertTime = state.screen === "treasure" ? "night" : keysFound;
  // the lantern: at the station from the ninth key on, and in the last three rooms
  const lantern = (state.screen === "map" && keysFound >= 9) || (state.screen === "room" && state.activeLockId >= 10);
  const withStorageNotice = (screen) => (
    <>
      {inDesert
        ? <DesertWorld key="open-desert" time={desertTime} className={`dw-${state.screen}`} />
        : <Atmosphere key={`${atmosphere.photo}-${atmosphere.tone}`} {...atmosphere} />}
      {lantern && <Lantern strength={state.screen === "map" ? 0.35 + (keysFound - 9) * 0.1 : 0.5} />}
      {storageWarning && <div className="storage-warning" role="status" aria-live="polite">{storageWarning}</div>}
      <Progress.Provider value={state.completed}><div className="scene-stage" key={sceneKey} data-screen={state.screen} data-room={state.screen === "room" ? state.activeLockId : undefined} style={state.screen === "room" ? { ...gateStyle(state.activeLockId), ...roomPaletteStyle(state.activeLockId) } : undefined}>{screen}</div></Progress.Provider>
      {!isStorming() && <div className="scene-curtain" key={`curtain-${sceneKey}`} aria-hidden="true" />}
      <SandStorm />
      <SoundHud />
      <Captions />
      <GameMasterDrawer state={state} locks={LOCKS} openings={Object.fromEntries(LOCKS.map((lock) => [lock.id, roomBriefingText({ ...lock, id: lock.id })]))} actions={gmActions} />
    </>
  );

  if (state.screen === "intro") return withStorageNotice(<Opening onStart={start} savedTeams={state.teamNames || {}} />);
  if (state.screen === "map") return withStorageNotice(<MapScreen state={state} onOpenLock={enterRoom} onEnterFinal={enterFinalCode} onReset={resetProgress} onTeamName={setTeamName} />);
  if (state.screen === "room" && activeLock) return withStorageNotice(
    <RoomTeam.Provider value={{ lockId: activeLock.id, value: state.teamNames?.[activeLock.id] || "", onChange: (v) => setTeamName(activeLock.id, v) }}>
      <RoomScreen
        key={activeLock.id}
        state={{ ...state, name: state.teamNames?.[activeLock.id] || state.name }}
        lock={activeLock}
        onMap={backToMap}
        onAnswer={answerQuestion}
      />
      <RoomSkipButton activeLock={activeLock} onSkip={skipToNextRoom} />
    </RoomTeam.Provider>,
  );
  if (state.screen === "reveal" && activeLock) return withStorageNotice(<KeyReveal lock={activeLock} completed={state.completed} team={state.teamNames?.[activeLock.id]?.trim()} onMap={backToMap} onNext={enterRoom} />);
  if (state.screen === "password") return withStorageNotice(<PasswordScreen state={state} onBack={backToMap} onOpenChest={openTreasure} />);
  if (state.screen === "treasure") return withStorageNotice(<TreasureScreen state={state} onMap={backToMap} />);
  return withStorageNotice(<MapScreen state={state} onOpenLock={enterRoom} onEnterFinal={enterFinalCode} onReset={resetProgress} onTeamName={setTeamName} />);
}

createRoot(document.getElementById("root")).render(<App />);
