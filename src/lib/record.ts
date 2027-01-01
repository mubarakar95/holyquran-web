import { useMemo } from "react";
import { kept } from "./reading";
import { ayahsOfPage, PAGES } from "./pages";
import { globalAyah, SURAHS } from "./surahs";

/** Which ayahs have been read, and how many on each day, kept in the reader's own browser. */
interface Kept {
  /** A bit for each of the 6,236 ayahs, in base 64. */
  all: string;
  /** The same for one day, so that an ayah counts once in it. */
  today: string;
  day: string;
  days: Record<string, number>;
}

const EMPTY: Kept = { all: "", today: "", day: "", days: {} };
const BYTES = Math.ceil(6236 / 8);
const record = kept<Kept>("quran-read", EMPTY);

function unpack(text: string): Uint8Array {
  const bits = new Uint8Array(BYTES);
  try {
    const raw = atob(text);
    for (let i = 0; i < Math.min(BYTES, raw.length); i++) bits[i] = raw.charCodeAt(i);
  } catch {}
  return bits;
}
const pack = (bits: Uint8Array) => btoa(String.fromCharCode(...bits));
const has = (bits: Uint8Array, at: number) => (bits[at >> 3] >> (at & 7)) & 1;

/** A day as the reader's clock has it, such as 2026-12-23. */
export const dayName = (d = new Date()) =>
  `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, "0")}-${`${d.getDate()}`.padStart(2, "0")}`;

/** Notes ayahs such as "2:255" as read today. */
export function markRead(keys: string[]) {
  const now = record.read();
  const day = dayName();
  const all = unpack(now.all);
  const today = unpack(now.day === day ? now.today : "");
  let more = 0;
  for (const key of keys) {
    const [s, a] = key.split(":").map(Number);
    if (!(a >= 1 && a <= SURAHS[s - 1]?.ayahs)) continue;
    const at = globalAyah(s, a) - 1;
    if (has(today, at)) continue;
    today[at >> 3] |= 1 << (at & 7);
    all[at >> 3] |= 1 << (at & 7);
    more++;
  }
  if (!more) return;
  record.write({ all: pack(all), today: pack(today), day, days: { ...now.days, [day]: (now.days[day] ?? 0) + more } });
}

/** How many pages of the mushaf were read today, each to its end. */
export function usePagesToday() {
  const { day, today } = record.use();
  return useMemo(() => {
    if (day !== dayName()) return 0;
    const bits = unpack(today);
    let n = 0;
    for (let page = 1; page <= PAGES; page++) {
      const [from, until] = ayahsOfPage(page);
      let at = from;
      while (at < until && has(bits, at - 1)) at++;
      if (at === until) n++;
    }
    return n;
  }, [day, today]);
}

export function useRecord() {
  const now = record.use();
  return useMemo(() => {
    const bits = unpack(now.all);
    const isRead = (surah: number, ayah: number) => has(bits, globalAyah(surah, ayah) - 1) === 1;
    const inSurah = SURAHS.map((s) => {
      let n = 0;
      for (let a = 1; a <= s.ayahs; a++) if (isRead(s.id, a)) n++;
      return n;
    });
    return {
      isRead,
      /** The same, by an ayah’s number from the start of the Quran. */
      isReadAt: (at: number) => has(bits, at - 1) === 1,
      /** How many ayahs of each surah have been read, from the first. */
      inSurah,
      ayahs: inSurah.reduce((a, b) => a + b, 0),
      surahs: SURAHS.filter((s, i) => inSurah[i] === s.ayahs).length,
      days: now.days ?? {},
    };
  }, [now]);
}
