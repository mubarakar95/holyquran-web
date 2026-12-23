import "server-only";
import text from "../../public/quran-text.json";
import pages from "../../public/verse-page-map.json";
import words from "../../public/malayalam-wbw.json";
import mushtabihat from "../../public/mushtabihat.json";
import { shareInBuild } from "./build-share";
import { globalAyah, SURAHS } from "./surahs";
import { EDITIONS, type Lang } from "./translations";
import { groupAyahWords } from "./word-groups";

/** The Quran as the pages of the site need it, on the server. */

export interface Ayah {
  key: string;
  surah: number;
  number: number;
  arabic: string;
  page: number;
  en: string;
  ml: string;
}

const pageOf = pages as Record<string, number>;
const meanings = words as Record<string, string[]>;

const API = "https://api.alquran.cloud/v1";

type Ayahs = { text: string }[];
const textsOf = (ayahs: Ayahs) => ayahs.map((a) => a.text.trim());

/** Asks again, after longer and longer, when the service turns a request away. */
async function ask<T>(path: string): Promise<T> {
  let status = "no answer";
  for (let wait = 1000; wait <= 16000; wait *= 2) {
    const res = await fetch(API + path, { cache: "force-cache" }).catch(() => null);
    if (res?.ok) {
      const body = await res.json().catch(() => null);
      if (body?.data) return body.data as T;
    }
    if (res) status = `${res.status}`;
    await new Promise((r) => setTimeout(r, wait * (0.75 + Math.random() / 2)));
  }
  throw new Error(`Could not load ${path}: ${status}`);
}

function whole(surah: number, texts: string[] | undefined): string[] {
  if (texts?.length !== SURAHS[surah - 1].ayahs) throw new Error(`The translation of surah ${surah} is incomplete`);
  return texts;
}

/** Runs once for each key. One that failed is run again next time. */
function once<K, V>(run: (key: K) => Promise<V>) {
  const kept = new Map<K, Promise<V>>();
  return (key: K) => {
    let found = kept.get(key);
    if (!found) {
      found = run(key);
      found.catch(() => kept.delete(key));
      kept.set(key, found);
    }
    return found;
  };
}

const building = process.env.NEXT_PHASE === "phase-production-build";

async function loadEdition(lang: Lang) {
  const { surahs } = await ask<{ surahs: { ayahs: Ayahs }[] }>(`/quran/${EDITIONS[lang].id}`);
  return SURAHS.map(({ id }) => whole(id, surahs[id - 1] && textsOf(surahs[id - 1].ayahs)));
}

/** A whole translation, surah by surah. */
export const getEdition = once((lang: Lang) =>
  building ? shareInBuild(EDITIONS[lang].id, () => loadEdition(lang)) : loadEdition(lang),
);

const getTranslation = once(async (surah: number): Promise<Record<Lang, string[]>> => {
  // A build needs every surah, and asking for each in turn is more than the service allows.
  if (building) {
    const [en, ml] = await Promise.all([getEdition("en"), getEdition("ml")]);
    return { en: en[surah - 1], ml: ml[surah - 1] };
  }
  const [en, ml] = await ask<{ ayahs: Ayahs }[]>(`/surah/${surah}/editions/${EDITIONS.en.id},${EDITIONS.ml.id}`);
  return { en: whole(surah, textsOf(en.ayahs)), ml: whole(surah, textsOf(ml.ayahs)) };
});

export async function getAyahs(surah: number, from = 1, to = SURAHS[surah - 1].ayahs): Promise<Ayah[]> {
  const { en, ml } = await getTranslation(surah);
  return text[surah - 1].verses.slice(from - 1, to).map(({ id, text: arabic }) => ({
    key: `${surah}:${id}`,
    surah,
    number: id,
    arabic,
    page: pageOf[`${surah}:${id}`],
    en: en[id - 1],
    ml: ml[id - 1],
  }));
}

export const arabicOf = (surah: number, ayah: number) => text[surah - 1].verses[ayah - 1].text;

/** Words and phrases with their meanings. Null where the two do not line up, rather than a wrong meaning. */
export function getWords(surah: number, ayah: number): { arabic: string; ml: string | null }[] | null {
  const arabic = arabicOf(surah, ayah);
  const ml = meanings[`${surah}:${ayah}`];
  if (ml?.length !== arabic.split(/\s+/).filter(Boolean).length) return null;
  return groupAyahWords(arabic, ml).map((g) => ({ arabic: g.arabicWords.join(" "), ml: g.meaning }));
}

// Some notes in the data are about how to show a pair rather than about its ayahs.
const noteOf = (note: string) => (note.startsWith("Show context") ? "" : note);

/** Ayahs easily mistaken for this one when reciting from memory. */
export function getSimilar(key: string): { key: string; note: string }[] {
  const found = new Map<string, string>();
  for (const { ayah1, ayah2, note } of mushtabihat.pairs) {
    if (ayah1 === key) found.set(ayah2, noteOf(note));
    else if (ayah2 === key) found.set(ayah1, noteOf(note));
  }
  return [...found].map(([k, note]) => ({ key: k, note }));
}

/** The ayahs from one to another that have others like them, with how many. */
export function getSimilarIn(ayahs: Ayah[]): { key: string; others: string[] }[] {
  return ayahs.map(({ key }) => ({ key, others: getSimilar(key).map((s) => s.key) })).filter((s) => s.others.length > 0);
}

/** The words and phrases that come back most often in these ayahs. */
export function getRecurring(ayahs: Ayah[], most: number): { arabic: string; ml: string; times: number }[] {
  const found = new Map<string, { arabic: string; ml: string; times: number }>();
  for (const { surah, number } of ayahs) {
    for (const { arabic, ml } of getWords(surah, number) ?? []) {
      if (!ml) continue;
      // Without the marks for pausing, which change from place to place.
      const word = arabic.replace(/[\u06d6-\u06dc\u06de\u06e9]/g, "").trim();
      const now = found.get(word);
      if (now) now.times++;
      else found.set(word, { arabic: word, ml, times: 1 });
    }
  }
  return [...found.values()].sort((a, b) => b.times - a.times).slice(0, most);
}

/** A pair of similar ayahs, short enough to compare at a glance, that changes each day. */
export function pairOfTheDay() {
  const short = mushtabihat.pairs.filter((p) => {
    const [a, b] = [p.ayah1, p.ayah2].map((k) => arabicOf(...(k.split(":").map(Number) as [number, number])));
    return a !== b && a.length < 170 && b.length < 170;
  });
  const { ayah1, ayah2 } = short[Math.floor(Date.now() / 86_400_000) % short.length];
  return [ayah1, ayah2].map((key) => {
    const [s, a] = key.split(":").map(Number);
    return { key, surah: s, ayah: a, arabic: arabicOf(s, a) };
  });
}

export const PAIRS = mushtabihat.pairs.length;

/** Where an ayah stands in the whole Quran, from 0 to 1. */
export const placeOf = (surah: number, ayah: number) => +(globalAyah(surah, ayah) / 6236).toFixed(4);
/** The two places of every similar pair. */
export const alike = () =>
  mushtabihat.pairs.map(({ ayah1, ayah2 }) => [ayah1, ayah2].map((key) => placeOf(...(key.split(":").map(Number) as [number, number]))) as [number, number]);
