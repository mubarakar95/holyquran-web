import { useSyncExternalStore } from "react";
import { learn } from "./hifz";
import { isWord } from "./slips";
import { kept } from "./reading";
import { hush } from "./word-audio";
import { canRecite, drop, finish, recite, type Looked, type Mistake, type Passage, type Reason, type Word } from "./recite";

/** One recitation that is being checked, or was. There is never more than one. */
export interface Take {
  passage: Passage;
  /** It asks once, before the checker is first fetched. */
  status: "asking" | "loading" | "listening" | "finishing" | "done" | "failed";
  /** How much of the checker has come, 0 to 1. */
  share: number;
  /** The word last heard, and the furthest there was. */
  current: Word | null;
  furthest: Word | null;
  mistakes: Mistake[];
  /** Every word that was recited, once it is over. */
  words: Looked[];
  reason?: Reason;
  /** It belongs to a lesson of hifz, which shows it in its own place. */
  lesson?: boolean;
}

let now: Take | null = null;
const heard = new Set<() => void>();
const show = (next: Take | null) => {
  now = next;
  heard.forEach((h) => h());
};
const listen = (changed: () => void) => {
  heard.add(changed);
  return () => {
    heard.delete(changed);
  };
};
export const useTake = () => useSyncExternalStore(listen, () => now, () => null);

/** How loud it is, 0 to 1, told many times a second and so apart from the rest. */
export const loudness = {
  ears: new Set<(level: number) => void>(),
  /** Gives what stops it. */
  hear(ear: (level: number) => void) {
    this.ears.add(ear);
    return () => void this.ears.delete(ear);
  },
};

const known = kept("quran-recite-ready", false);
const hidden = kept("quran-recite-hidden", false);
/** Whether words stay hidden until they are recited. */
export const useHidden = hidden.use;
export const setHidden = hidden.write;
/** Whether the letters, the vowels and the tajweed of each word are checked, and not only the words. */
const sounds = kept("quran-recite-sounds", true);
export const useSounds = sounds.use;
export const setSounds = sounds.write;

export const isOpen = (take: Take | null) => !!take && take.status !== "asking" && take.status !== "done" && take.status !== "failed";
export const after = (a: Word, b: Word) => a.surah - b.surah || a.ayah - b.ayah || a.word - b.word;
export const nameOf = (w: Word) => `${w.surah}:${w.ayah}:${w.word}`;

/** How a word was said is nothing to speak of where the word itself was not. */
const plain = (all: Mistake[]) => all.filter((m) => isWord(m.kind) || !all.some((w) => isWord(w.kind) && after(m.at, w.at) >= 0 && after(m.at, w.to) <= 0));

/** Once all has been recited it ends of itself, unless something more is said. */
let ending: ReturnType<typeof setTimeout> | undefined;

/** Asks first where the checker has not been fetched yet. */
export function offerTake(passage: Passage, lesson = false) {
  if (known.read() || !canRecite()) startTake(passage, lesson);
  else show({ passage, lesson, status: "asking", share: 0, current: null, furthest: null, mistakes: [], words: [] });
}

/** Call it from a press. */
export function startTake(passage: Passage, lesson = false) {
  clearTimeout(ending);
  hush();
  show({ passage, lesson, status: "loading", share: 0, current: null, furthest: null, mistakes: [], words: [] });
  recite(passage, (e) => {
    if (e.type === "level") return loudness.ears.forEach((ear) => ear(e.level));
    if (!now) return;
    if (e.type === "loading") show({ ...now, share: e.share });
    else if (e.type === "listening") {
      known.write(true);
      if (now.status === "loading") show({ ...now, status: "listening" });
    } else if (e.type === "position") {
      const { word } = e;
      const { surah, from, to } = passage;
      if (word.surah !== surah || word.ayah < from || word.ayah > to) return;
      clearTimeout(ending);
      if (e.end && now.status === "listening") ending = setTimeout(stopTake, 3000);
      show({ ...now, current: word, furthest: now.furthest && after(word, now.furthest) < 0 ? now.furthest : word });
    } else if (e.type === "mistake") {
      show({ ...now, mistakes: plain([...now.mistakes.filter((m) => m.id !== e.mistake.id), e.mistake]) });
    } else if (e.type === "cleared") {
      if (now.mistakes.some((m) => m.id === e.id)) show({ ...now, mistakes: now.mistakes.filter((m) => m.id !== e.id) });
    } else if (e.type === "done") {
      const mistakes = plain([...e.mistakes]).sort((a, b) => after(a.at, b.at));
      show({ ...now, status: "done", mistakes, words: e.words ?? [] });
      if (e.words) learn(passage, e.words, mistakes, !!e.whole);
    } else show({ ...now, status: "failed", reason: e.reason });
  }, sounds.read());
}

export function stopTake() {
  clearTimeout(ending);
  // Still being fetched, there is nothing to check it with.
  if (now?.status === "loading") return closeTake();
  if (now?.status !== "listening") return;
  show({ ...now, status: "finishing" });
  finish();
}

export function closeTake() {
  clearTimeout(ending);
  if (!now) return;
  drop();
  show(null);
}

/** Fetches nothing and keeps nothing: it only finds out where in the Quran what is recited is. */
export function findPlace(tell: (found: { loading?: number; listening?: true; at?: Word; sure?: boolean; failed?: Reason }) => void) {
  closeTake();
  let [last, times] = ["", 0];
  recite(null, (e) => {
    if (e.type === "level") loudness.ears.forEach((ear) => ear(e.level));
    else if (e.type === "loading") tell({ loading: e.share });
    else if (e.type === "listening") {
      known.write(true);
      tell({ listening: true });
    } else if (e.type === "position") {
      // One word more that fits the same ayah, and it is sure.
      const key = `${e.word.surah}:${e.word.ayah}`;
      times = key === last ? times + 1 : 1;
      last = key;
      tell({ at: e.word, sure: times > 1 });
    } else if (e.type === "error") tell({ failed: e.reason });
  });
  return drop;
}
