import { useEffect, useState } from "react";
import { LANGUAGES, languageOf, type Language } from "./languages";
import { fetchMalayalamWBW } from "./malayalam-wbw";
import { surahIn } from "./meanings";
import { ayahsOfPage } from "./pages";
import { fetchTranslationPage } from "./quran-api";
import type { Prefs } from "./prefs";
import { prefsNow, setPrefs, usePrefs } from "./reading";
import { globalAyah, SURAHS } from "./surahs";
import { EDITIONS } from "./translations";
import { asInMushaf } from "./word-audio";

/*
 * The language that the mushaf is explained in. It has room for one: what an
 * ayah says, and what each word of it means. The other pages show it too.
 */

const ENGLISH: Language = { code: "en", name: "English", english: "English", edition: EDITIONS.en.id, by: EDITIONS.en.by, words: true };
const MALAYALAM: Language = { code: "ml", name: "മലയാളം", english: "Malayalam", edition: EDITIONS.ml.id, by: EDITIONS.ml.by, words: true };
/** All that the meaning can be read in. */
export const TONGUES: Language[] = [ENGLISH, MALAYALAM, ...LANGUAGES].sort((a, b) => a.english.localeCompare(b.english));

export const useTongue = () => tongueIn(usePrefs());
/** Whether it is the one that was chosen, and not that which the server drew with, which is not worth asking for. */
export const isChosen = (t: Language) => tongueIn(prefsNow()) === t;
function tongueIn({ tongue, other, ml }: Prefs): Language {
  const code = tongue || other || (ml ? "ml" : "en");
  return code === "ml" ? MALAYALAM : (languageOf(code) ?? ENGLISH);
}
/** Chooses it for the whole site. Malayalam goes when another is chosen, and can be turned on again beside it. */
export function speak(code: string) {
  setPrefs({ tongue: code, other: languageOf(code) ? code : "", ml: code === "ml", ...(code === "en" && { en: true }) });
}
/** The language that there are meanings of single words in. */
export const wordsOf = (t: Language) => (t.words ? t : ENGLISH);

/** The ayahs of a page as it is drawn, as [surah, ayah]. */
function ayahsOn(page: number) {
  const [from, until] = ayahsOfPage(page);
  const found: [number, number][] = [];
  for (const { id: number, ayahs } of SURAHS) {
    const first = globalAyah(number, 1);
    for (let a = Math.max(1, from - first + 1); a <= ayahs && first + a - 1 < until; a++) found.push([number, a]);
  }
  return found;
}

const drawn = new Map<string, Promise<Map<string, string>>>();
/** What every ayah on a page says, in a language. */
export function pageOf(t: Language, page: number): Promise<Map<string, string>> {
  // That in Malayalam is kept for reading offline.
  if (t.code === "ml") return fetchTranslationPage(page);
  const name = `${t.code} ${page}`;
  let got = drawn.get(name);
  if (!got) {
    got = (async () => {
      const on = ayahsOn(page);
      const surahs = [...new Set(on.map(([s]) => s))];
      const texts = new Map(await Promise.all(surahs.map(async (s) => [s, await surahIn(t, s)] as const)));
      return new Map(on.map(([s, a]) => [`${s}:${a}`, texts.get(s)![a - 1]]));
    })();
    got.catch(() => drawn.delete(name));
    drawn.set(name, got);
  }
  return got;
}

type Words = Record<string, string[]>;
interface Answer {
  verses: { verse_key: string; words: { char_type_name: string; translation: { text: string | null } }[] }[];
  pagination: { next_page: number | null };
}
const asked = new Map<string, Promise<Words>>();
/** A page as Quran.com has it, which is not always as it is drawn here. */
function servicePage(code: string, page: number): Promise<Words> {
  const name = `${code} ${page}`;
  let got = asked.get(name);
  if (!got) {
    got = (async () => {
      const words: Words = {};
      for (let at: number | null = 1; at; ) {
        const res: Response = await fetch(`https://api.quran.com/api/v4/verses/by_page/${page}?words=true&language=${code}&per_page=50&page=${at}`);
        if (!res.ok) throw new Error(`The meanings could not be loaded (${res.status})`);
        const body: Answer = await res.json();
        for (const v of body.verses) words[v.verse_key] = asInMushaf(v.verse_key, v.words.filter((w) => w.char_type_name === "word").map((w) => w.translation.text ?? ""));
        at = body.pagination.next_page;
      }
      return words;
    })();
    got.catch(() => asked.delete(name));
    asked.set(name, got);
  }
  return got;
}
async function wordsOn(code: string, page: number): Promise<Words> {
  if (code === "ml") return fetchMalayalamWBW();
  const keys = ayahsOn(page).map(([s, a]) => `${s}:${a}`);
  let words: Words = {};
  for (const p of [page, page - 1, page + 1]) {
    if (p < 1 || p > 604) continue;
    words = { ...words, ...(await servicePage(code, p)) };
    if (keys.every((k) => words[k])) break;
  }
  return words;
}

/** What each word on a page means, by ayah, or null until that has come. */
export function useWords(t: Language, page: number): Words | null {
  const { code } = wordsOf(t);
  const about = code === "ml" ? code : `${code} ${page}`;
  const [got, setGot] = useState<{ about: string; words: Words } | null>(null);
  useEffect(() => {
    if (!isChosen(t)) return;
    let left = false;
    wordsOn(code, page).then((words) => left || setGot({ about, words }), () => {});
    return () => {
      left = true;
    };
  }, [about, code, page, t]);
  return got?.about === about ? got.words : null;
}
