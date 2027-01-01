import { useSyncExternalStore } from "react";

/*
 * One word, said by itself. Quran.com has a recording of every word alone, which
 * is clearer than one cut out of a recitation, where each runs into the next.
 * They are numbered as its words are. What its service says of where they are
 * counts the signs for pausing too, and is often of a file that is not there.
 */

/** Ayahs in which the mushaf and the text here have two words, the second at this place, and the recordings one. */
const PARTED: Record<string, number> = { "2:181": 4, "8:6": 5, "13:37": 9, "37:130": 4 };
/** Ayahs in whose text the word at this place is two in the mushaf and in the recordings. */
const JOINED: Record<string, number> = { "15:7": 1, "27:20": 4, "36:22": 1, "37:164": 1, "41:47": 25 };

/** Which words of the mushaf a word in the text of the other pages is. Each is counted from 1. */
export function inMushafOf(ayah: string, word: number): number[] {
  // Here one is written as two.
  if (ayah === "2:72") return [word < 5 ? word : word - 1];
  const at = JOINED[ayah];
  return !at || word < at ? [word] : word === at ? [word, word + 1] : [word + 1];
}
/** Which word of the mushaf one of Quran.com's is. */
export const ofService = (ayah: string, word: number) => (word >= PARTED[ayah] ? word + 1 : word);
/** Gives the words of an ayah as Quran.com has them the places that they have in the mushaf. */
export function asInMushaf(ayah: string, words: string[]) {
  const at = PARTED[ayah];
  return at ? [...words.slice(0, at - 1), "", ...words.slice(at - 1)] : words;
}

function urlOf(ayah: string, word: number) {
  const [s, a] = ayah.split(":");
  const file = [s, a, `${word >= PARTED[ayah] ? word - 1 : word}`].map((n) => n.padStart(3, "0")).join("_");
  return `https://audio.qurancdn.com/wbw/${file}.mp3`;
}

/** The word that is said now, as "2:255:3". */
let now: string | null = null;
let audio: HTMLAudioElement | null = null;
const heard = new Set<() => void>();
const before = new Set<() => void>();
function tell(to: string | null) {
  now = to;
  heard.forEach((f) => f());
}

/** Says a word of the mushaf, or a few that belong together, and nothing after them. */
export function sayWords(ayah: string, words: number[]) {
  hush();
  // Two that are one in the recordings are said once.
  const all = words.filter((w, i) => !i || urlOf(ayah, w) !== urlOf(ayah, words[i - 1]));
  if (!all.length) return;
  before.forEach((f) => f());
  const mine = (audio = new Audio());
  let at = 0;
  const go = () => {
    if (audio !== mine) return;
    if (at >= all.length) return hush();
    const word = all[at++];
    tell(`${ayah}:${word}`);
    mine.src = urlOf(ayah, word);
    // One that is not there is passed over by onerror.
    mine.play().catch(() => audio === mine && !mine.error && hush());
  };
  mine.onended = mine.onerror = go;
  go();
}
export function hush() {
  audio?.pause();
  audio = null;
  if (now) tell(null);
}
/** Is told before a word is said, for a recitation to pause. */
export function beforeWord(f: () => void) {
  before.add(f);
  return () => void before.delete(f);
}
const listen = (f: () => void) => {
  heard.add(f);
  return () => void heard.delete(f);
};
export const useSaid = () => useSyncExternalStore(listen, () => now, () => null);
