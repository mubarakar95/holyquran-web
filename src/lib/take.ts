import { useSyncExternalStore } from "react";
import { kept } from "./reading";
import { canRecite, drop, finish, recite, type Mistake, type Passage, type Reason, type Word } from "./recite";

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
  reason?: Reason;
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
export const loudness = { hear: null as ((level: number) => void) | null };

const known = kept("quran-recite-ready", false);
const hidden = kept("quran-recite-hidden", false);
/** Whether words stay hidden until they are recited. */
export const useHidden = hidden.use;
export const setHidden = hidden.write;

export const isOpen = (take: Take | null) => !!take && take.status !== "asking" && take.status !== "done" && take.status !== "failed";
export const after = (a: Word, b: Word) => a.surah - b.surah || a.ayah - b.ayah || a.word - b.word;
export const nameOf = (w: Word) => `${w.surah}:${w.ayah}:${w.word}`;

/** Once all has been recited it ends of itself, unless something more is said. */
let ending: ReturnType<typeof setTimeout> | undefined;

/** Asks first where the checker has not been fetched yet. */
export function offerTake(passage: Passage) {
  if (known.read() || !canRecite()) startTake(passage);
  else show({ passage, status: "asking", share: 0, current: null, furthest: null, mistakes: [] });
}

/** Call it from a press. */
export function startTake(passage: Passage) {
  clearTimeout(ending);
  show({ passage, status: "loading", share: 0, current: null, furthest: null, mistakes: [] });
  recite(passage, (e) => {
    if (e.type === "level") return loudness.hear?.(e.level);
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
      show({ ...now, mistakes: [...now.mistakes.filter((m) => m.id !== e.mistake.id), e.mistake] });
    } else if (e.type === "cleared") {
      if (now.mistakes.some((m) => m.id === e.id)) show({ ...now, mistakes: now.mistakes.filter((m) => m.id !== e.id) });
    } else if (e.type === "done") {
      show({ ...now, status: "done", mistakes: [...e.mistakes].sort((a, b) => after(a.at, b.at)) });
    } else show({ ...now, status: "failed", reason: e.reason });
  });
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
