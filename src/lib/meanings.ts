import type { Language } from "./languages";

/** Meanings in the reader's own language, asked for as they are needed and kept while the page is open. */
const kept = new Map<string, Promise<unknown>>();

function ask<T>(url: string, read: (body: never) => T): Promise<T> {
  let found = kept.get(url) as Promise<T> | undefined;
  if (!found) {
    found = fetch(url).then(async (res) => {
      if (!res.ok) throw new Error(`The meaning could not be loaded (${res.status})`);
      return read((await res.json()) as never);
    });
    found.catch(() => kept.delete(url));
    kept.set(url, found);
  }
  return found;
}

/** A surah in a language, ayah by ayah. */
export const surahIn = ({ edition }: Language, surah: number) =>
  ask(`https://api.alquran.cloud/v1/surah/${surah}/${edition}`, (body: { data: { ayahs: { text: string }[] } }) => body.data.ayahs.map((a) => a.text.trim()));

export interface Word {
  arabic: string;
  meaning: string;
}
/** The words of an ayah, each with its meaning. */
export const wordsIn = (code: string, surah: number, ayah: number) =>
  ask(
    `https://api.quran.com/api/v4/verses/by_key/${surah}:${ayah}?words=true&word_fields=text_uthmani&language=${code}`,
    (body: { verse: { words: { char_type_name: string; text_uthmani: string; translation: { text: string } }[] } }): Word[] =>
      body.verse.words.filter((w) => w.char_type_name === "word").map((w) => ({ arabic: w.text_uthmani, meaning: w.translation.text })),
  );
