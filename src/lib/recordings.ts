import { getMalayalamAyahAudioUrl } from "./quran-api";
import { globalAyah } from "./surahs";

/** A recording of the meaning in a language, with a file for each ayah. The same ones as in the phone app. */
export interface Spoken {
  reader: string;
  url: (surah: number, ayah: number) => string;
}

const network = (reader: string, edition: string, bitrate: number): Spoken => ({
  reader,
  url: (surah, ayah) => `https://cdn.islamic.network/quran/audio/${bitrate}/${edition}/${globalAyah(surah, ayah)}.mp3`,
});

export const SPOKEN: Record<string, Spoken> = {
  zh: network("Chinese recording", "zh.chinese", 128),
  en: network("Ibrahim Walk", "en.walk", 192),
  fr: network("Youssouf Leclerc", "fr.leclerc", 128),
  ml: { reader: "Lalithasaram", url: getMalayalamAyahAudioUrl },
  fa: network("Hedayatfar", "fa.hedayatfarfooladvand", 40),
  ru: network("1MuslimApp", "ru.kuliev-audio", 128),
  tr: network("Diyanet Vakfı", "tr.vakfi-audio", 128),
  ur: network("Shamshad Ali Khan", "ur.khan", 64),
  uz: network("Muhammad Sodik Muhammad Yusuf", "uz.sodik-audio", 128),
};
