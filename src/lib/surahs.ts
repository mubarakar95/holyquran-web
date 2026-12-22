export interface Surah {
  id: number;
  arabic: string;
  name: string;
  meaning: string;
  ayahs: number;
  madinan: boolean;
  /** Its place in the order of revelation. */
  order: number;
  /** The page of the mushaf it begins on. */
  page: number;
}

/** Name, transliteration, meaning, ayahs, Madinan, order of revelation, page. */
const TABLE: [string, string, string, number, number, number, number][] = [
  ["الفاتحة", "Al-Fatihah", "The Opener", 7, 0, 5, 1],
  ["البقرة", "Al-Baqarah", "The Cow", 286, 1, 87, 2],
  ["آل عمران", "Ali 'Imran", "Family of Imran", 200, 1, 89, 50],
  ["النساء", "An-Nisa", "The Women", 176, 1, 92, 77],
  ["المائدة", "Al-Ma'idah", "The Table Spread", 120, 1, 112, 106],
  ["الأنعام", "Al-An'am", "The Cattle", 165, 0, 55, 128],
  ["الأعراف", "Al-A'raf", "The Heights", 206, 0, 39, 151],
  ["الأنفال", "Al-Anfal", "The Spoils of War", 75, 1, 88, 177],
  ["التوبة", "At-Tawbah", "The Repentance", 129, 1, 113, 187],
  ["يونس", "Yunus", "Jonah", 109, 0, 51, 208],
  ["هود", "Hud", "Hud", 123, 0, 52, 221],
  ["يوسف", "Yusuf", "Joseph", 111, 0, 53, 235],
  ["الرعد", "Ar-Ra'd", "The Thunder", 43, 1, 96, 249],
  ["ابراهيم", "Ibrahim", "Abraham", 52, 0, 72, 255],
  ["الحجر", "Al-Hijr", "The Rocky Tract", 99, 0, 54, 262],
  ["النحل", "An-Nahl", "The Bee", 128, 0, 70, 267],
  ["الإسراء", "Al-Isra", "The Night Journey", 111, 0, 50, 282],
  ["الكهف", "Al-Kahf", "The Cave", 110, 0, 69, 293],
  ["مريم", "Maryam", "Mary", 98, 0, 44, 305],
  ["طه", "Taha", "Ta-Ha", 135, 0, 45, 312],
  ["الأنبياء", "Al-Anbya", "The Prophets", 112, 0, 73, 322],
  ["الحج", "Al-Hajj", "The Pilgrimage", 78, 1, 103, 332],
  ["المؤمنون", "Al-Mu'minun", "The Believers", 118, 0, 74, 342],
  ["النور", "An-Nur", "The Light", 64, 1, 102, 350],
  ["الفرقان", "Al-Furqan", "The Criterion", 77, 0, 42, 359],
  ["الشعراء", "Ash-Shu'ara", "The Poets", 227, 0, 47, 367],
  ["النمل", "An-Naml", "The Ant", 93, 0, 48, 377],
  ["القصص", "Al-Qasas", "The Stories", 88, 0, 49, 385],
  ["العنكبوت", "Al-'Ankabut", "The Spider", 69, 0, 85, 396],
  ["الروم", "Ar-Rum", "The Romans", 60, 0, 84, 404],
  ["لقمان", "Luqman", "Luqman", 34, 0, 57, 411],
  ["السجدة", "As-Sajdah", "The Prostration", 30, 0, 75, 415],
  ["الأحزاب", "Al-Ahzab", "The Combined Forces", 73, 1, 90, 418],
  ["سبإ", "Saba", "Sheba", 54, 0, 58, 428],
  ["فاطر", "Fatir", "Originator", 45, 0, 43, 434],
  ["يس", "Ya-Sin", "Ya Sin", 83, 0, 41, 440],
  ["الصافات", "As-Saffat", "Those who set the Ranks", 182, 0, 56, 446],
  ["ص", "Sad", "The Letter Saad", 88, 0, 38, 453],
  ["الزمر", "Az-Zumar", "The Troops", 75, 0, 59, 458],
  ["غافر", "Ghafir", "The Forgiver", 85, 0, 60, 467],
  ["فصلت", "Fussilat", "Explained in Detail", 54, 0, 61, 477],
  ["الشورى", "Ash-Shuraa", "The Consultation", 53, 0, 62, 483],
  ["الزخرف", "Az-Zukhruf", "The Ornaments of Gold", 89, 0, 63, 489],
  ["الدخان", "Ad-Dukhan", "The Smoke", 59, 0, 64, 496],
  ["الجاثية", "Al-Jathiyah", "The Crouching", 37, 0, 65, 499],
  ["الأحقاف", "Al-Ahqaf", "The Wind-Curved Sandhills", 35, 0, 66, 502],
  ["محمد", "Muhammad", "Muhammad", 38, 1, 95, 507],
  ["الفتح", "Al-Fath", "The Victory", 29, 1, 111, 511],
  ["الحجرات", "Al-Hujurat", "The Rooms", 18, 1, 106, 515],
  ["ق", "Qaf", "The Letter Qaf", 45, 0, 34, 518],
  ["الذاريات", "Adh-Dhariyat", "The Winnowing Winds", 60, 0, 67, 520],
  ["الطور", "At-Tur", "The Mount", 49, 0, 76, 523],
  ["النجم", "An-Najm", "The Star", 62, 0, 23, 526],
  ["القمر", "Al-Qamar", "The Moon", 55, 0, 37, 528],
  ["الرحمن", "Ar-Rahman", "The Beneficent", 78, 1, 97, 531],
  ["الواقعة", "Al-Waqi'ah", "The Inevitable", 96, 0, 46, 534],
  ["الحديد", "Al-Hadid", "The Iron", 29, 1, 94, 537],
  ["المجادلة", "Al-Mujadila", "The Pleading Woman", 22, 1, 105, 542],
  ["الحشر", "Al-Hashr", "The Exile", 24, 1, 101, 545],
  ["الممتحنة", "Al-Mumtahanah", "She that is to be examined", 13, 1, 91, 549],
  ["الصف", "As-Saf", "The Ranks", 14, 1, 109, 551],
  ["الجمعة", "Al-Jumu'ah", "The Congregation, Friday", 11, 1, 110, 553],
  ["المنافقون", "Al-Munafiqun", "The Hypocrites", 11, 1, 104, 554],
  ["التغابن", "At-Taghabun", "The Mutual Disillusion", 18, 1, 108, 556],
  ["الطلاق", "At-Talaq", "The Divorce", 12, 1, 99, 558],
  ["التحريم", "At-Tahrim", "The Prohibition", 12, 1, 107, 560],
  ["الملك", "Al-Mulk", "The Sovereignty", 30, 0, 77, 562],
  ["القلم", "Al-Qalam", "The Pen", 52, 0, 2, 564],
  ["الحاقة", "Al-Haqqah", "The Reality", 52, 0, 78, 566],
  ["المعارج", "Al-Ma'arij", "The Ascending Stairways", 44, 0, 79, 568],
  ["نوح", "Nuh", "Noah", 28, 0, 71, 570],
  ["الجن", "Al-Jinn", "The Jinn", 28, 0, 40, 572],
  ["المزمل", "Al-Muzzammil", "The Enshrouded One", 20, 0, 3, 574],
  ["المدثر", "Al-Muddaththir", "The Cloaked One", 56, 0, 4, 575],
  ["القيامة", "Al-Qiyamah", "The Resurrection", 40, 0, 31, 577],
  ["الانسان", "Al-Insan", "The Man", 31, 1, 98, 578],
  ["المرسلات", "Al-Mursalat", "The Emissaries", 50, 0, 33, 580],
  ["النبإ", "An-Naba", "The Tidings", 40, 0, 80, 582],
  ["النازعات", "An-Nazi'at", "Those who drag forth", 46, 0, 81, 583],
  ["عبس", "'Abasa", "He Frowned", 42, 0, 24, 585],
  ["التكوير", "At-Takwir", "The Overthrowing", 29, 0, 7, 586],
  ["الإنفطار", "Al-Infitar", "The Cleaving", 19, 0, 82, 587],
  ["المطففين", "Al-Mutaffifin", "The Defrauding", 36, 0, 86, 587],
  ["الإنشقاق", "Al-Inshiqaq", "The Sundering", 25, 0, 83, 589],
  ["البروج", "Al-Buruj", "The Mansions of the Stars", 22, 0, 27, 590],
  ["الطارق", "At-Tariq", "The Nightcommer", 17, 0, 36, 591],
  ["الأعلى", "Al-A'la", "The Most High", 19, 0, 8, 591],
  ["الغاشية", "Al-Ghashiyah", "The Overwhelming", 26, 0, 68, 592],
  ["الفجر", "Al-Fajr", "The Dawn", 30, 0, 10, 593],
  ["البلد", "Al-Balad", "The City", 20, 0, 35, 594],
  ["الشمس", "Ash-Shams", "The Sun", 15, 0, 26, 595],
  ["الليل", "Al-Layl", "The Night", 21, 0, 9, 595],
  ["الضحى", "Ad-Duhaa", "The Morning Hours", 11, 0, 11, 596],
  ["الشرح", "Ash-Sharh", "The Relief", 8, 0, 12, 596],
  ["التين", "At-Tin", "The Fig", 8, 0, 28, 597],
  ["العلق", "Al-'Alaq", "The Clot", 19, 0, 1, 597],
  ["القدر", "Al-Qadr", "The Power", 5, 0, 25, 598],
  ["البينة", "Al-Bayyinah", "The Clear Proof", 8, 1, 100, 598],
  ["الزلزلة", "Az-Zalzalah", "The Earthquake", 8, 1, 93, 599],
  ["العاديات", "Al-'Adiyat", "The Courser", 11, 0, 14, 599],
  ["القارعة", "Al-Qari'ah", "The Calamity", 11, 0, 30, 600],
  ["التكاثر", "At-Takathur", "The Rivalry in world increase", 8, 0, 16, 600],
  ["العصر", "Al-'Asr", "The Declining Day", 3, 0, 13, 601],
  ["الهمزة", "Al-Humazah", "The Traducer", 9, 0, 32, 601],
  ["الفيل", "Al-Fil", "The Elephant", 5, 0, 19, 601],
  ["قريش", "Quraysh", "Quraysh", 4, 0, 29, 602],
  ["الماعون", "Al-Ma'un", "The Small kindnesses", 7, 0, 17, 602],
  ["الكوثر", "Al-Kawthar", "The Abundance", 3, 0, 15, 602],
  ["الكافرون", "Al-Kafirun", "The Disbelievers", 6, 0, 18, 603],
  ["النصر", "An-Nasr", "The Divine Support", 3, 1, 114, 603],
  ["المسد", "Al-Masad", "The Palm Fiber", 5, 0, 6, 603],
  ["الإخلاص", "Al-Ikhlas", "The Sincerity", 4, 0, 22, 604],
  ["الفلق", "Al-Falaq", "The Daybreak", 5, 0, 20, 604],
  ["الناس", "An-Nas", "Mankind", 6, 0, 21, 604],
];

export const SURAHS: Surah[] = TABLE.map(([arabic, name, meaning, ayahs, madinan, order, page], i) => ({
  id: i + 1,
  arabic,
  name,
  meaning,
  ayahs,
  madinan: madinan === 1,
  order,
  page,
}));

/** How many ayahs come before each surah. */
const BEFORE = SURAHS.reduce<number[]>((sums, s) => [...sums, sums[sums.length - 1] + s.ayahs], [0]);

/** An ayah’s number counted from the start of the Quran, by which some recitations are filed. */
export const globalAyah = (surah: number, ayah: number) => BEFORE[surah - 1] + ayah;

/** The ayah each juz begins with. */
export const JUZ_STARTS: [surah: number, ayah: number][] = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41],
  [9, 93], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
  [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
];

export function juzOf(surah: number, ayah: number): number {
  const at = globalAyah(surah, ayah);
  return JUZ_STARTS.findLastIndex(([s, a]) => globalAyah(s, a) <= at) + 1;
}

export interface Span {
  surah: Surah;
  from: number;
  to: number;
}

/** The surahs, or parts of them, that make up a juz. */
export function spansOfJuz(juz: number): Span[] {
  const [s1, a1] = JUZ_STARTS[juz - 1];
  const [s2, a2] = JUZ_STARTS[juz] ?? [115, 1];
  return SURAHS.filter((s) => s.id >= s1 && (s.id < s2 || (s.id === s2 && a2 > 1))).map((surah) => ({
    surah,
    from: surah.id === s1 ? a1 : 1,
    to: surah.id === s2 ? a2 - 1 : surah.ayahs,
  }));
}
