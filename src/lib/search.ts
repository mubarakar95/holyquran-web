import { JUZ_STARTS, SURAHS, type Surah } from "./surahs";
import type { Lang } from "./translations";

export const surahHref = (surah: number, ayah?: number) => `/surah/${surah}${ayah ? `/${ayah}` : ""}`;

/** Where a key such as 2:255 is read, among the ayahs around it. */
export function inSurahHref(key: string) {
  const [s, a] = key.split(":");
  return `/surah/${s}#${s}:${a}`;
}

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** So that "Al Baqara", "baqarah" and "al-baqarah" are one name, as are "Yaseen" and "Ya-Sin". */
const loose = (s: string) => plain(s).replace(/^(al|an|as|at|ad|ar|az|ash|adh|aal)(?=.{3})/, "").replace(/ee/g, "i").replace(/oo/g, "u").replace(/(.)\1/g, "$1").replace(/h$/, "");

export function findSurahs(query: string): Surah[] {
  const q = plain(query);
  if (!q) {
    const arabic = fold(query).text.trim();
    return arabic ? SURAHS.filter((s) => fold(s.arabic).text.includes(arabic)) : [];
  }
  if (/^\d+$/.test(q)) return SURAHS.filter((s) => s.id === +q);
  const l = loose(query);
  const rank = (s: Surah) => {
    const name = loose(s.name);
    if (name === l || plain(s.name) === q) return 0;
    if (plain(s.name).startsWith(q) || (l && name.startsWith(l))) return 1;
    if (plain(s.name).includes(q) || (l.length > 2 && name.includes(l))) return 2;
    return q.length > 2 && plain(s.meaning).includes(q) ? 3 : 9;
  };
  return SURAHS.filter((s) => rank(s) < 9).sort((a, b) => rank(a) - rank(b) || a.id - b.id);
}

export interface Place {
  href: string;
  label: string;
  note: string;
}

/** A place named outright: "2:255", "baqarah 255", "juz 30" or "page 50". */
export function findPlace(query: string): Place | null {
  const q = query.trim().toLowerCase();
  const part = /^(juz|para|page|p)\.?\s*(\d+)$/.exec(q);
  if (part) {
    const n = +part[2];
    if (part[1] === "juz" || part[1] === "para") {
      return n >= 1 && n <= JUZ_STARTS.length ? { href: `/juz/${n}`, label: `Juz ${n}`, note: "Read this juz" } : null;
    }
    return n >= 1 && n <= 604 ? { href: `/page/${n}`, label: `Page ${n}`, note: "Open in the mushaf" } : null;
  }
  const ayah = /^(.*?)[\s:.,/-]+(\d+)$/.exec(q);
  if (!ayah) return null;
  const surah = findSurahs(ayah[1])[0];
  const n = +ayah[2];
  return surah && n >= 1 && n <= surah.ayahs
    ? { href: surahHref(surah.id, n), label: `${surah.name} ${surah.id}:${n}`, note: surah.meaning }
    : null;
}

/** Text as it is searched, and where each of its characters stood in the original. */
interface Folded {
  text: string;
  at: number[];
}

const SAME: Record<string, string> = { "ٱ": "ا", "أ": "ا", "إ": "ا", "آ": "ا", "ة": "ه", "ى": "ي", "ؤ": "و", "ئ": "ي" };
/** Vowels, signs of recitation, tatweel and joiners, which few people type. */
const SILENT = /[\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed\u200b-\u200f\ufeff]/;

function fold(source: string, dropAlef = false): Folded {
  const at: number[] = [];
  let text = "";
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (SILENT.test(c)) continue;
    const same = SAME[c] ?? c.toLowerCase();
    if (dropAlef && (same === "ا" || same === "ء")) continue;
    // A waw that is read as an alef, as in "ٱلصَّلَوٰةَ".
    if (dropAlef && same === "و" && source[i + 1] === "\u0670") continue;
    const gap = !/[\p{L}\p{N}\p{M}]/u.test(same);
    if (gap && text.endsWith(" ")) continue;
    // A lower-case letter can be longer than its capital; one place is kept for each.
    text += gap ? " " : same[0];
    at.push(i);
  }
  return { text, at };
}

export type Script = "ar" | Lang;

export const scriptOf = (query: string): Script =>
  /[\u0600-\u06ff]/.test(query) ? "ar" : /[\u0d00-\u0d7f]/.test(query) ? "ml" : "en";

export interface Hit {
  surah: number;
  ayah: number;
  text: string;
  /** The part that matches. */
  from: number;
  to: number;
}

/** `texts` holds every ayah, surah by surah. */
export function searchTexts(texts: string[][], query: string, script: Script): Hit[] {
  const exact = fold(query.trim()).text.trim();
  if (exact.length < 2) return [];
  // The mushaf leaves out many an alef that is written elsewhere, as in "العالمين".
  const bare = script === "ar" ? fold(query.trim(), true).text.trim() : "";
  const hits: Hit[] = [];
  const near: Hit[] = [];

  texts.forEach((ayahs, s) =>
    ayahs.forEach((text, a) => {
      const look = (needle: string, { text: folded, at }: Folded, into: Hit[]) => {
        // English is matched from the start of a word.
        const i = script === "en" ? ` ${folded}`.indexOf(` ${needle}`) : folded.indexOf(needle);
        if (i < 0) return false;
        let to = at[i + needle.length - 1] + 1;
        while (to < text.length && SILENT.test(text[to])) to++;
        into.push({ surah: s + 1, ayah: a + 1, text, from: at[i], to });
        return true;
      };
      if (!look(exact, fold(text), hits) && bare.length > 2) look(bare, fold(text, true), near);
    }),
  );
  return [...hits, ...near];
}
