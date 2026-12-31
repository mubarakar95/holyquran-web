/** The other languages that the meaning can be read in, as in the phone app, by their English names. */
export interface Language {
  code: string;
  /** In its own script, as its readers look for it. */
  name: string;
  english: string;
  /** At Al Quran Cloud. */
  edition: string;
  by: string;
  /** Whether Quran.com has a meaning for each word in it. Where it has none, English is shown. */
  words?: boolean;
  rtl?: boolean;
}

export const LANGUAGES: Language[] = [
  { code: "sq", name: "Shqip", english: "Albanian", edition: "sq.ahmeti", by: "Sherif Ahmeti" },
  { code: "bn", name: "বাংলা", english: "Bengali", edition: "bn.bengali", by: "Muhiuddin Khan", words: true },
  { code: "bs", name: "Bosanski", english: "Bosnian", edition: "bs.korkut", by: "Besim Korkut" },
  { code: "zh", name: "中文", english: "Chinese", edition: "zh.jian", by: "Ma Jian" },
  { code: "nl", name: "Nederlands", english: "Dutch", edition: "nl.siregar", by: "Sofian Siregar" },
  { code: "fr", name: "Français", english: "French", edition: "fr.hamidullah", by: "Muhammad Hamidullah" },
  { code: "de", name: "Deutsch", english: "German", edition: "de.bubenheim", by: "Bubenheim and Elyas" },
  { code: "ha", name: "Hausa", english: "Hausa", edition: "ha.gumi", by: "Abubakar Mahmoud Gumi" },
  { code: "hi", name: "हिन्दी", english: "Hindi", edition: "hi.hindi", by: "Suhel Farooq Khan and Saifur Rahman Nadwi", words: true },
  { code: "id", name: "Bahasa Indonesia", english: "Indonesian", edition: "id.indonesian", by: "Al Quran Cloud, translator not named", words: true },
  { code: "it", name: "Italiano", english: "Italian", edition: "it.piccardo", by: "Hamza Roberto Piccardo" },
  { code: "ms", name: "Bahasa Melayu", english: "Malay", edition: "ms.basmeih", by: "Abdullah Muhammad Basmeih" },
  { code: "ps", name: "پښتو", english: "Pashto", edition: "ps.abdulwali", by: "Abdul Wali", rtl: true },
  { code: "fa", name: "فارسی", english: "Persian", edition: "fa.fooladvand", by: "Mohammad Mahdi Fooladvand", words: true, rtl: true },
  { code: "pt", name: "Português", english: "Portuguese", edition: "pt.elhayek", by: "Samir El-Hayek" },
  { code: "ru", name: "Русский", english: "Russian", edition: "ru.kuliev", by: "Elmir Kuliev" },
  { code: "so", name: "Soomaali", english: "Somali", edition: "so.abduh", by: "Mahmud Muhammad Abduh" },
  { code: "es", name: "Español", english: "Spanish", edition: "es.garcia", by: "Isa García" },
  { code: "sw", name: "Kiswahili", english: "Swahili", edition: "sw.barwani", by: "Ali Muhsin Al-Barwani" },
  { code: "ta", name: "தமிழ்", english: "Tamil", edition: "ta.tamil", by: "Jan Trust Foundation", words: true },
  { code: "tr", name: "Türkçe", english: "Turkish", edition: "tr.diyanet", by: "Diyanet İşleri", words: true },
  { code: "ur", name: "اردو", english: "Urdu", edition: "ur.jalandhry", by: "Fateh Muhammad Jalandhry", words: true, rtl: true },
  { code: "uz", name: "Oʻzbekcha", english: "Uzbek", edition: "uz.sodik", by: "Muhammad Sodik Muhammad Yusuf" },
];

/** These, and English and Malayalam. */
export const MANY = LANGUAGES.length + 2;
export const languageOf = (code: string) => LANGUAGES.find((l) => l.code === code);
