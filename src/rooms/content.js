// Room content: questions, pictures, answers and explanations.
// Change a picture by replacing its file in public/rooms/…, or by changing `src` here.
import credits from "./credits.json";
import { SONGS } from "./songs.js";

const R = (path) => `${import.meta.env.BASE_URL}rooms/${path}`;
const credit = (key) => credits[key] || null;

// Shuffle-free option helper: puts the right answer at a chosen position (0-2).
const pick = (right, wrong, at) => {
  const options = [...wrong];
  options.splice(at, 0, right);
  return { options, answer: at };
};

// ---------------------------------------------------------------- room 1
// Each close-up: the photo, where to zoom in ([x, y] as 0–1 of the photo) and how much.
const ZOOM = [
  ["comb", "מסרק", ["מקלדת", "גדר"], [0.5, 0.58], 6],
  ["zipper", "רוכסן", ["שרשרת", "סוליית נעל"], [0.5, 0.45], 5],
  ["padlock", "צרור מפתחות", ["מזלג", "מסמר"], [0.2, 0.62], 5],
  ["toothbrush", "מברשת שיניים", ["מטאטא", "מברשת צבע"], [0.27, 0.4], 4],
  ["keyboard", "מקלדת", ["מחשבון", "טלפון"], [0.22, 0.86], 5],
  ["pencil", "עיפרון", ["עט", "מסמר"], [0.54, 0.66], 6],
  ["umbrella", "מטרייה", ["כובע", "אוהל"], [0.7, 0.42], 3.5],
  ["safety-pin", "סיכת ביטחון", ["מהדק", "מפתח"], [0.82, 0.55], 6],
  ["strawberry", "תות שדה", ["עגבנייה", "דובדבן"], [0.58, 0.55], 6],
  ["pineapple", "אננס", ["אצטרובל", "קקטוס"], [0.5, 0.38], 5],
  ["fork", "מזלג", ["מסרק", "מגרפה"], [0.13, 0.33], 5],
  ["paper-clip", "מהדקי נייר", ["גומיות", "קשיות"], [0.42, 0.62], 5],
  ["bulb", "נורה", ["כוס זכוכית", "בקבוק"], [0.5, 0.42], 5],
  ["honeycomb", "חלת דבש", ["ספוג", "רשת"], [0.62, 0.5], 4],
  ["orange", "תפוז", ["לימון", "אשכולית"], [0.76, 0.45], 6],
  ["broccoli", "ברוקולי", ["עץ", "חסה"], [0.3, 0.2], 6],
  ["scissors", "מספריים", ["משקפיים", "מלקחיים"], [0.7, 0.5], 5],
  ["whisk", "מטרפה", ["כף", "מסננת"], [0.42, 0.3], 5],
  ["grater", "פומפייה", ["מסננת", "פח"], [0.4, 0.5], 4],
  ["sunflower", "חמנייה", ["אצטרובל", "עוגה"], [0.46, 0.34], 6],
].map(([file, name, wrong, focus, scale], i) => ({
  section: "zoom",
  sectionTitle: "ZOOM: מה מסתתר בתיבה?",
  media: { type: "zoom", src: R(`zoom/${file}.jpg`), focus, scale, credit: credit(`zoom/${file}`) },
  prompt: "מה החפץ שמסתתר בתקריב?",
  hint: "רמז: התמונה התרחקה מעט. הביטו בצורה ובחומר.",
  reveal: `זה ${name}!`,
  ...pick(name, wrong, i % 3),
}));

const ILLUSIONS = [
  ["duck-rabbit.png", "ברווז", "ארנב", "המקור של הברווז הוא האוזניים של הארנב."],
  ["rubin-vase.png", "אגרטל", "שני פרצופים זה מול זה", "הצבע הבהיר הוא אגרטל, והחלקים הכהים הם שני פרופילים.", { bFilter: "invert(1)" }],
  ["tree-animals.png", "עץ גדול", "בעלי חיים בין הענפים", "בין הענפים מסתתרים אריה, פיל, קוף ובעלי חיים נוספים."],
  ["forest-animals.png", "יער של עצים", "בעלי חיים שמסתתרים בין הגזעים", "קווי הגזעים והענפים משרטטים גם בעלי חיים."],
  ["necker-cube.png", "קובייה שמביטים בה מלמעלה", "קובייה שמביטים בה מלמטה", "אותם קווים בדיוק, אבל המוח בוחר כל פעם איזו פאה קרובה יותר.", { bTransform: "scaleX(-1)" }],
  ["schroeder-stairs.png", "מדרגות שעולים בהן", "מדרגות הפוכות שתלויות מהתקרה", "כשמסובבים את הציור, אותן מדרגות נראות כמו תקרה.", { bTransform: "rotate(180deg)" }],
  ["trident.png", "שלוש שיניים עגולות", "שתי שיניים מרובעות", "בצד אחד יש שלושה צינורות, ובצד השני רק שניים. זהו חפץ בלתי אפשרי."],
  ["kanizsa.png", "שלושה עיגולים חסרים וקווים", "משולש לבן שמרחף מעל", "אין שם משולש אמיתי. העין משלימה אותו בעצמה."],
  ["penrose-stairs.png", "מדרגות שעולות בלי סוף", "מדרגות שיורדות בלי סוף", "המדרגות חוזרות לנקודת ההתחלה. זוהי אשליה."],
  ["blocks.png", "קוביות שמביטים בהן מלמעלה", "קוביות שמביטים בהן מלמטה", "הפאה הבהירה יכולה להיות גג של קובייה, או רצפה שלה.", { bTransform: "rotate(180deg)" }],
].map(([file, a, b, note, extra = {}]) => ({
  section: "illusion",
  sectionTitle: "תעתועי ראייה",
  oral: true,
  media: { type: "illusion", src: R(`illusions/${file}`), a, b, note, ...extra, credit: credit(`illusions/${file.replace(/\.png$/, "")}`) },
  prompt: "מה מסתתר כאן? אמרו בקול שתי אפשרויות ראייה.",
}));

// ---------------------------------------------------------------- room 2
// Face pictures: an illustrated boy. To use other pictures (for example AI images),
// put files named face-01.png … face-20.png in public/rooms/faces/ and set FACE_FILES to true.
export const FACE_FILES = false;

const FEATURES = [
  ["highForehead", "מה מיוחס לאדם בעל מצח גבוה?", ["חשיבה מעמיקה וסקרנות", "חוסר סבלנות", "ביישנות קיצונית"], 0],
  ["dimples", "מה מיוחס לאדם עם גומות בלחיים?", ["רצינות ונוקשות", "חביבות ושמחת חיים", "חשדנות"], 1],
  ["thickBrows", "מה מיוחס לגבות עבות?", ["נחישות והחלטיות", "חוסר ביטחון", "פיזור דעת"], 0],
  ["strongChin", "מה מיוחס לסנטר בולט?", ["רגישות יתר", "חוסר החלטיות", "כוח רצון והתמדה"], 2],
  ["bigEyes", "מה מיוחס לעיניים גדולות?", ["פתיחות וסקרנות", "אדישות", "עקשנות"], 0],
  ["roundFace", "מה מיוחס לפנים עגולות?", ["ריחוק חברתי", "חמימות וחברותיות", "קפדנות יתר"], 1],
  ["straightNose", "מה מיוחס לאף ישר?", ["חוסר סבלנות", "פחדנות", "איזון וסדר"], 2],
  ["unibrow", "מה מיוחס לגבות מחוברות?", ["ריכוז ועוצמת מחשבה", "קלילות וחוסר רצינות", "ביישנות"], 0],
  ["fullLips", "מה מיוחס לשפתיים מלאות?", ["איפוק וריחוק", "חום ונדיבות", "נוקשות"], 1],
  ["weakChin", "מה מיוחס לסנטר שקוע?", ["דומיננטיות", "נחישות מוחלטת", "עדינות והיסוס"], 2],
].map(([feature, prompt, options, answer]) => ({
  section: "faces",
  sectionTitle: "קריאת פנים • חידת התאמה לפי מפתח המשחק",
  media: { type: "face", feature },
  prompt,
  options,
  answer,
  hint: "רמז: הביטו באזור המסומן ובחרו את התכונה החיובית לפי מפתח המשחק.",
}));

const FEELINGS = [
  ["joy", "שמחה", ["כעס", "עייפות"]],
  ["sad", "עצב", ["שמחה", "גאווה"]],
  ["surprise", "הפתעה", ["שעמום", "כעס"]],
  ["worry", "דאגה", ["גאווה", "שמחה"]],
  ["angry", "כעס", ["הקלה", "הפתעה"]],
  ["shy", "מבוכה", ["כעס", "שמחה גדולה"]],
  ["tired", "עייפות", ["התרגשות", "כעס"]],
  ["proud", "גאווה וסיפוק", ["פחד", "עצב"]],
  ["thinking", "מחשבה וריכוז", ["כעס", "שמחה"]],
  ["relief", "הקלה", ["דאגה", "כעס"]],
].map(([expression, feeling, wrong], i) => ({
  section: "feelings",
  sectionTitle: "מה הוא מרגיש?",
  media: { type: "face", expression },
  prompt: "מה כנראה מרגיש הילד שבתמונה?",
  hint: "רמז: הביטו בעיניים, בגבות ובפה.",
  reveal: `${feeling}. ובכל זאת, הבעה היא רק רמז. כדי לדעת באמת, שואלים בעדינות ומקשיבים.`,
  ...pick(feeling, wrong, (i + 1) % 3),
}));

// ---------------------------------------------------------------- room 6
const RABBIS = [
  ["chafetz-chaim", "רבי ישראל מאיר הכהן, החפץ חיים"],
  ["chazon-ish", "רבי אברהם ישעיהו קרליץ, החזון איש"],
  ["ovadia-yosef", "רבי עובדיה יוסף"],
  ["elyashiv", "רבי יוסף שלום אלישיב"],
  ["shach", "רבי אלעזר מנחם מן שך"],
  ["feinstein", "רבי משה פיינשטיין"],
  ["kanievsky", "רבי חיים קניבסקי"],
  ["shteinman", "רבי אהרן יהודה לייב שטיינמן"],
  ["wosner", "רבי שמואל הלוי ואזנר, בעל שבט הלוי"],
  ["sonnenfeld", "רבי יוסף חיים זוננפלד"],
];
const RABBI_QUESTIONS = RABBIS.map(([file, name], i) => {
  const others = RABBIS.filter((r) => r[1] !== name);
  const wrong = [others[(i * 3 + 1) % others.length][1], others[(i * 7 + 4) % others.length][1]];
  return {
    section: "rabbis",
    sectionTitle: "מזהים את הרב",
    media: { type: "portrait", src: R(`rabbis/${file}.jpg`), credit: credit(`rabbis/${file}`) },
    prompt: "מי הרב שבתמונה?",
    reveal: name,
    ...pick(name, wrong, i % 3),
  };
});

const ACRONYMS = [
  ["רש״י", "רבי שלמה יצחקי"],
  ["רמב״ם", "רבי משה בן מימון"],
  ["רמב״ן", "רבי משה בן נחמן"],
  ["רשב״א", "רבי שלמה בן אדרת"],
  ["רא״ש", "רבנו אשר בן יחיאל"],
  ["רי״ף", "רבי יצחק אלפסי"],
  ["רמ״א", "רבי משה איסרליש"],
  ["חיד״א", "רבי חיים יוסף דוד אזולאי"],
  ["הגר״א", "הגאון רבי אליהו מווילנא"],
  ["רמח״ל", "רבי משה חיים לוצאטו"],
];
// Wrong options are always other real names from the same list.
const ACRONYM_WRONG = {
  "רש״י": ["רבי שלמה בן אדרת", "רבי יצחק אלפסי"],
  "רמב״ם": ["רבי משה בן נחמן", "רבי משה איסרליש"],
  "רמב״ן": ["רבי משה בן מימון", "רבי משה חיים לוצאטו"],
  "רשב״א": ["רבי שלמה יצחקי", "רבנו אשר בן יחיאל"],
  "רא״ש": ["הגאון רבי אליהו מווילנא", "רבי יצחק אלפסי"],
  "רי״ף": ["רבי שלמה יצחקי", "רבי חיים יוסף דוד אזולאי"],
  "רמ״א": ["רבי משה בן מימון", "רבי משה חיים לוצאטו"],
  "חיד״א": ["רבי משה חיים לוצאטו", "רבנו אשר בן יחיאל"],
  "הגר״א": ["רבנו אשר בן יחיאל", "רבי חיים יוסף דוד אזולאי"],
  "רמח״ל": ["רבי משה בן נחמן", "רבי משה איסרליש"],
};
const ACRONYM_QUESTIONS = ACRONYMS.map(([letters, full], i) => ({
  section: "acronyms",
  sectionTitle: "ראשי תיבות וכינויים",
  media: { type: "letters", text: letters },
  prompt: `מה פירוש ראשי התיבות ${letters}?`,
  reveal: `${letters} = ${full}`,
  ...pick(full, ACRONYM_WRONG[letters], (i + 2) % 3),
}));

const BOOKS = [
  ["משנה תורה", "הרמב״ם", ["רבי יוסף קארו", "החפץ חיים"]],
  ["שולחן ערוך", "רבי יוסף קארו", ["הרמב״ם", "רבי שלמה גנצפריד"]],
  ["משנה ברורה", "החפץ חיים", ["רבי משה פיינשטיין", "רבי יוסף קארו"]],
  ["מסילת ישרים", "הרמח״ל", ["רבי יהודה הלוי", "רבנו בחיי אבן פקודה"]],
  ["חובות הלבבות", "רבנו בחיי אבן פקודה", ["הרמח״ל", "הרמב״ם"]],
  ["ספר הכוזרי", "רבי יהודה הלוי", ["רבנו בחיי אבן פקודה", "רבי יוסף חיים מבגדאד"]],
  ["קיצור שולחן ערוך", "רבי שלמה גנצפריד", ["רבי יוסף קארו", "החפץ חיים"]],
  ["בן איש חי", "רבי יוסף חיים מבגדאד", ["רבי עובדיה יוסף", "רבי יהודה הלוי"]],
  ["אגרות משה", "רבי משה פיינשטיין", ["רבי עובדיה יוסף", "הרמח״ל"]],
  ["יביע אומר", "רבי עובדיה יוסף", ["רבי יוסף חיים מבגדאד", "רבי משה פיינשטיין"]],
];
const BOOK_QUESTIONS = BOOKS.map(([book, author, wrong], i) => ({
  section: "books",
  sectionTitle: "מי חיבר את הספר?",
  media: { type: "book", title: book, color: ["#7a1f2b", "#1f4e5f", "#2f5a2a", "#4b2a6b", "#6b3d12"][i % 5] },
  prompt: `מי חיבר את הספר „${book}”?`,
  reveal: `את „${book}” חיבר ${author}.`,
  ...pick(author, wrong, (i + 1) % 3),
}));

// ---------------------------------------------------------------- room 11
// `source` is shown only when it was checked; otherwise it is left empty.
const ETIQUETTE = [
  { scene: ["🍽️", "🙂", "🥖"], caption: "אדם יושב ליד שולחן הסעודה ופיו סגור", rule: "אין משיחין בשעת הסעודה", wrong: ["מותר לדבר בפה מלא כשממהרים", "אוכלים תמיד בעמידה"], explain: "בזמן שאוכלים לא מדברים, כדי שהאוכל לא ייכנס לקנה, ומתוך כבוד לשולחן.", source: "תלמוד בבלי, תענית ה׳ ע״ב" },
  { scene: ["🧓", "🚪", "🧍"], caption: "אדם מבוגר נכנס לחדר", rule: "קמים מפני זקן ומכבדים אותו", wrong: ["ממשיכים לשבת כאילו לא נכנס איש", "קמים רק אם הוא מבקש"], explain: "התורה מצווה לקום מפני אדם מבוגר ולהדר את פניו.", source: "ויקרא י״ט, ל״ב: ״מפני שיבה תקום והדרת פני זקן״" },
  { scene: ["🚪", "😊", "🤝"], caption: "אדם מקבל אורח בפתח הבית", rule: "מקבלים כל אדם בסבר פנים יפות", wrong: ["פותחים את הדלת בלי להביט", "מחכים שהאורח ידבר ראשון"], explain: "פנים מאירות ומחייכות הן החלק הראשון של קבלת אורחים.", source: "משנה, אבות א׳, ט״ו" },
  { scene: ["🗣️", "👂", "🙂"], caption: "שני אנשים משוחחים", rule: "מקשיבים לדברי החבר עד שיסיים", wrong: ["מתכוננים לענות בזמן שהוא מדבר", "מסיימים לו את המשפט"], explain: "מכבדים את הדובר: מקשיבים לו, ולא נכנסים לתוך דבריו.", source: "משנה, אבות ה׳, ז׳: ״ואינו נכנס לתוך דברי חברו״" },
  { scene: ["🧍", "↔️", "🧍"], caption: "אדם מבקש לעבור לפני אדם אחר", rule: "מבקשים רשות בנימוס", wrong: ["דוחפים בעדינות ועוברים", "עוברים מהר כדי לא להפריע"], explain: "בקשה קטנה כמו ״סליחה, אפשר לעבור?״ שומרת על כבודו של האחר.", source: "" },
  { scene: ["🏠", "✊", "🚪"], caption: "אדם נכנס לבית", rule: "לא נכנסים פתאום, אלא דופקים ומחכים לרשות", wrong: ["נכנסים מיד אם הדלת פתוחה", "קוראים בקול מהחלון"], explain: "גם לבית עצמו לא נכנסים בפתאומיות, וכל שכן לבית של אחרים.", source: "תלמוד בבלי, פסחים קי״ב ע״א" },
  { scene: ["📚", "📢", "🤫"], caption: "אדם מדבר בקול רם במקום שבו אחרים לומדים", rule: "שומרים על שקט ומתחשבים באחרים", wrong: ["מדברים עוד יותר חזק כדי שישמעו", "ממשיכים כי זה לא מפריע לנו"], explain: "כשאחרים לומדים, מנמיכים את הקול ושומרים על השקט שלהם.", source: "" },
  { scene: ["🎁", "😊", "🙏"], caption: "אדם מקבל מתנה", rule: "מכירים טובה ואומרים תודה", wrong: ["פותחים ומניחים בצד בלי מילה", "אומרים שהיה עדיף משהו אחר"], explain: "הכרת הטוב היא לזכור את הטובה ולהודות עליה. ״בירא דשתית מיניה לא תשדי ביה קלא״.", source: "תלמוד בבלי, בבא קמא צ״ב ע״ב" },
  { scene: ["📖", "✨", "🧍"], caption: "אדם עומד מול ספר קודש", rule: "נוהגים כבוד בספרי קודש", wrong: ["מניחים אותו על הרצפה", "משתמשים בו כמשענת"], explain: "ספרי קודש מחזיקים בכבוד: מניחים אותם במקום מכובד ונזהרים בהם.", source: "שולחן ערוך, יורה דעה, סימן רפ״ב" },
  { scene: ["🗣️", "💬", "🙊"], caption: "אדם משוחח עם חברו בזמן שאדם אחר מדבר", rule: "מקשיבים ומכבדים את הדובר", wrong: ["ממשיכים לדבר בשקט", "מדברים רק אם זה חשוב"], explain: "כשמישהו מדבר, לא מנהלים שיחה צדדית. מקשיבים לו בכבוד.", source: "משנה, אבות ה׳, ז׳" },
].map((item, i) => ({
  section: "etiquette",
  sectionTitle: "הלכות דרך ארץ בתמונות",
  media: { type: "scene", scene: item.scene, caption: item.caption },
  prompt: `${item.caption}. איזה כלל מתאים?`,
  hint: "רמז: חשבו מה יגרום לאחרים להרגיש מכובדים.",
  reveal: item.rule,
  explain: item.explain,
  source: item.source,
  ...pick(item.rule, item.wrong, i % 3),
}));

// ---------------------------------------------------------------- room 5
const MELODIES = SONGS.filter((song) => song.title).map((song, i) => ({
  section: "melody",
  sectionTitle: "זיהוי מנגינות",
  media: { type: "melody", src: R(`songs/${song.file}`), start: song.start || 0, seconds: song.seconds || 10 },
  prompt: "הקשיבו היטב למנגינה. האם תצליחו לזהות אותה?",
  reveal: `זה השיר „${song.title}”.`,
  hint: "רמז: השמיעו שוב והקשיבו לפתיחה.",
  ...pick(song.title, song.wrong.filter(Boolean).length === 2 ? song.wrong : ["שיר אחר", "עוד שיר"], i % 3),
}));

// ---------------------------------------------------------------- room 5, activity 1: who is wishing mazal tov?
// The files in public/rooms/voices/ are simulations. To use the real recordings, replace voice-01.mp3 … voice-10.mp3
// with files of the same names, and set `who` here to the person who really speaks in each one.
export const VOICE_PEOPLE = ["אבא", "אמא", "אחות"];
const VOICES = [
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
const VOICE_QUESTIONS = VOICES.map((v, i) => ({
  section: "voices",
  sectionTitle: "מי מאחל מזל טוב?",
  media: { type: "voice", src: R(`voices/${v.file}`), label: `הקלטה ${i + 1}` },
  prompt: "מי מאחל/ת לבת המצווה מזל טוב בהקלטה?",
  hint: "רמז: השמיעו שוב והקשיבו לגובה הקול ולמילים.",
  reveal: `נכון! זו הייתה ${v.who}.`,
  options: VOICE_PEOPLE,
  answer: VOICE_PEOPLE.indexOf(v.who),
}));

// ---------------------------------------------------------------- room 5, activity 2: songs played backwards
// The songs are in the project folder sing/. scripts/make-reversed-songs.py cuts a clip from each one
// into public/rooms/sing/: <name>-back.mp3 (backwards) and <name>-clip.mp3 (forwards).
// The clip plays backwards first; once the song is guessed, it plays forwards.
const REVERSED = [
  { name: "shaarei-shamayim", title: "שערי שמים", wrong: ["אדון עולם", "יה ריבון"] },
  { name: "ochila", title: "אוחילה לאל", wrong: ["צור משלו", "לכה דודי"] },
  { name: "yedid-nefesh", title: "ידיד נפש", wrong: ["אשת חיל", "שלום עליכם"] },
];
const REVERSED_QUESTIONS = REVERSED.map((song, i) => ({
  section: "reverse",
  sectionTitle: "השיר ההפוך",
  media: { type: "reverse", back: R(`sing/${song.name}-back.mp3`), forward: R(`sing/${song.name}-clip.mp3`) },
  prompt: "השיר מתנגן מהסוף להתחלה. איזה שיר זה?",
  hint: "רמז: השמיעו שוב. נסו לזמזם את המנגינה בראש.",
  reveal: `זה השיר „${song.title}”! עכשיו שומעים אותו כרגיל.`,
  ...pick(song.title, song.wrong, (i + 1) % 3),
}));

// ---------------------------------------------------------------- room 10: who is the trio? (childhood pictures)
// Each question shows 3 pictures at once. The pictures in public/rooms/trios/ are temporary:
// replace trio-01-1.svg … trio-10-3.svg with real pictures (any name, also .jpg), change `photos` below,
// and write the real names in `names`.
const TRIOS = Array.from({ length: 10 }, (_, i) => {
  const n = String(i + 1).padStart(2, "0");
  return {
    photos: [1, 2, 3].map((k) => `trios/trio-${n}-${k}.svg`),
    names: [`שם ${i * 3 + 1}`, `שם ${i * 3 + 2}`, `שם ${i * 3 + 3}`],
    note: "",
  };
});
const TRIO_QUESTIONS = TRIOS.map((trio, i) => ({
  section: "trios",
  sectionTitle: "מי השלישייה?",
  oral: true,
  media: { type: "trio", photos: trio.photos.map((p) => R(p)), names: trio.names, note: trio.note, number: i + 1 },
  prompt: "שלוש תמונות מהילדות. מי השלישייה שיושבת איתנו בקהל?",
}));

export const ROOM_CONTENT = {
  1: { title: "העדות שנעלמה מהתמונה", intro: "20 תקריבים מתוך התיבה, ואחריהם 10 תעתועי ראייה. הביטו היטב בפרטים הקטנים.", questions: [...ZOOM, ...ILLUSIONS] },
  2: { title: "גלריית הרגשות", intro: "20 דיוקנאות: עשר חידות התאמה לפי מפתח המשחק, ועשר הבעות פנים. מה מספרת כל הבעה?", questions: [...FEATURES, ...FEELINGS] },
  5: { title: "היכל הצלילים", intro: "שתי פעילויות: עשר הקלטות של ברכות מזל טוב, ושירים שמתנגנים מהסוף להתחלה.", questions: [...VOICE_QUESTIONS, ...REVERSED_QUESTIONS, ...MELODIES] },
  10: { title: "מי השלישייה?", intro: "עשר שלישיות של תמונות מהילדות. מי מהקהל מסתתר בכל שלישייה?", questions: TRIO_QUESTIONS },
  6: { title: "הספרייה שננעלה", intro: "שלוש פעילויות: מזהים את הרב, מפענחים ראשי תיבות, וגלו מי חיבר כל ספר.", questions: [...RABBI_QUESTIONS, ...ACRONYM_QUESTIONS, ...BOOK_QUESTIONS] },
  11: { title: "ספר החוקים שננעל", intro: "עשר תמונות מחיי היום־יום. בכל תמונה מסתתר כלל של דרך ארץ.", questions: ETIQUETTE },
};

export const ROOM_CREDITS = credits;
