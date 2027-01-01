import { useSyncExternalStore } from "react";
import { PREFS, type Prefs } from "./prefs";

/** What a reader has chosen and kept, in their own browser. */

/** One value in localStorage, shared by everything on the page and by other tabs. */
export function kept<T>(name: string, empty: T) {
  const heard = new Set<() => void>();
  let raw: string | null = null;
  let value = empty;

  const read = (): T => {
    let now: string | null = null;
    try {
      now = localStorage.getItem(name);
    } catch {}
    if (now !== raw) {
      raw = now;
      try {
        value = now === null ? empty : JSON.parse(now);
      } catch {
        value = empty;
      }
    }
    return value;
  };
  const write = (next: T) => {
    try {
      localStorage.setItem(name, JSON.stringify(next));
    } catch {}
    heard.forEach((h) => h());
  };
  const listen = (changed: () => void) => {
    const other = (e: StorageEvent) => e.key === name && changed();
    heard.add(changed);
    window.addEventListener("storage", other);
    return () => {
      heard.delete(changed);
      window.removeEventListener("storage", other);
    };
  };
  return { read, write, use: () => useSyncExternalStore(listen, read, () => empty) };
}

const prefs = kept<Partial<Prefs>>("quran-site-prefs", {});
const bookmarks = kept<string[]>("quran-ayah-bookmarks", []);
const lastRead = kept<string | null>("quran-last-ayah", null);
const mushafPage = kept<number | null>("quran-page", null);

/** Dresses the page in the preferences. PREFS_SCRIPT does the same before it is first painted. */
function wear(p: Prefs) {
  const { dataset, style } = document.documentElement;
  dataset.en = p.en ? "on" : "off";
  dataset.ml = p.ml ? "on" : "off";
  dataset.other = p.other ? "on" : "off";
  dataset.flow = p.flow ? "on" : "off";
  style.setProperty("--arabic-size", `${p.arabic}px`);
  style.setProperty("--meaning-size", `${p.meaning}px`);
}

export function setPrefs(change: Partial<Prefs>) {
  const next = { ...PREFS, ...prefs.read(), ...change };
  prefs.write(next);
  wear(next);
}
export const prefsNow = (): Prefs => ({ ...PREFS, ...prefs.read() });
export const usePrefs = (): Prefs => ({ ...PREFS, ...prefs.use() });

export const useBookmarks = bookmarks.use;
export function toggleAyahBookmark(key: string) {
  const now = bookmarks.read();
  bookmarks.write(now.includes(key) ? now.filter((k) => k !== key) : [key, ...now]);
}

export const useLastRead = lastRead.use;
export const keepLastRead = lastRead.write;
/** The page the mushaf was left at. */
export const useMushafPage = mushafPage.use;
