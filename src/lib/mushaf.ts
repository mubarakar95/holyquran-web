import { useSyncExternalStore } from "react";
import { juzOfPage, surahOfPage } from "./pages";
import { kept } from "./reading";
import { SURAHS } from "./surahs";

/** What the mushaf is open at, for the rest of the site around it, which can turn its pages. */
export interface Opening {
  page: number;
  surah: number;
  juz: number;
}

let opening: Opening | null = null;
let picked: number | null = null;
let turn: ((page: number) => void) | null = null;
let settings: (() => void) | null = null;
const heard = new Set<() => void>();

const listen = (changed: () => void) => {
  heard.add(changed);
  return () => {
    heard.delete(changed);
  };
};

/** The surah a page belongs to: the one just picked if it begins there, or else the first on it. */
export function openingAt(page: number, last = page): Opening {
  const begins = picked && SURAHS[picked - 1].page;
  const surah = picked && begins && begins >= page && begins <= last ? picked : surahOfPage(page);
  return { page, surah, juz: juzOfPage(page) };
}

export function showOpening(next: Opening | null) {
  if (next && opening && next.page === opening.page && next.surah === opening.surah) return;
  opening = next;
  heard.forEach((h) => h());
}
export const useOpening = () => useSyncExternalStore(listen, () => opening, () => null);

/** Connects the mushaf on the screen. Returns what disconnects it. */
export function connect(turner: (page: number) => void, openSettings: () => void) {
  turn = turner;
  settings = openSettings;
  return () => {
    turn = settings = null;
    showOpening(null);
  };
}

/** Turns to a page. False where there is no mushaf on the screen to turn. */
export function turnTo(page: number, surah: number | null = null) {
  if (!turn) return false;
  picked = surah;
  turn(page);
  return true;
}
export const openMushafSettings = () => settings?.();

const whole = kept("quran-mushaf-whole", false);
/** Whether the mushaf has the window to itself. */
export const useWhole = whole.use;
export const setWhole = whole.write;

export const inMushaf = (path: string) => path === "/mushaf" || pageIn(path) !== null;
export const pageIn = (path: string) => {
  const page = +(/^\/page\/(\d{1,3})$/.exec(path)?.[1] ?? NaN);
  return page >= 1 && page <= 604 ? page : null;
};
