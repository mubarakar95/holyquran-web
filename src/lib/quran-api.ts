import { PageData, TOTAL_PAGES, MALAYALAM_EDITION, Reciter } from "./types";
import { ayahsOfPage } from "./pages";
import { globalAyah } from "./surahs";

const API_BASE = "https://api.alquran.cloud/v1";

const pageCache = new Map<number, PageData>();
const translationCache = new Map<number, Map<string, string>>();

let dbPromise: Promise<typeof import("./db") | null> | null = null;
function getDb(): Promise<typeof import("./db") | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = import("./db").catch(() => null);
  }
  return dbPromise;
}

async function fetchWithRetry(url: string, retries = 2): Promise<Response> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("offline");
  }
  for (let i = 0; i <= retries; i++) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
      if (i === retries) return response;
    } catch {
      if (i === retries) throw new Error("Network error. Please check your internet connection.");
    }
    await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
  }
  throw new Error("Network error. Please check your internet connection.");
}

/*
 * The service follows an older printing of the mushaf, in which some pages begin
 * a few ayahs earlier or later than the one drawn here. So a page is put together
 * from the service's own page and, where that falls short, the ones beside it.
 */
async function gather<T>(page: number, read: (page: number) => Promise<T>, numbers: (data: T) => number[]): Promise<T[]> {
  const [from, until] = ayahsOfPage(page);
  const found = [await read(page)];
  for (let p = page - 1; p >= 1 && Math.min(...numbers(found[0])) > from; p--) found.unshift(await read(p));
  for (let p = page + 1; p <= TOTAL_PAGES && Math.max(...numbers(found[found.length - 1])) < until - 1; p++) found.push(await read(p));
  return found;
}

const numberOf = (key: string) => {
  const [surah, ayah] = key.split(":").map(Number);
  return globalAyah(surah, ayah);
};

/** The service puts the bismillah before the first ayah of a surah, where it would be counted among its words. */
function withoutBismillah({ surah, numberInSurah, text }: PageData["ayahs"][number]) {
  const words = text.trim().split(/\s+/);
  return numberInSurah === 1 && surah.number !== 1 && surah.number !== 9 && words.length > 4 ? words.slice(4).join(" ") : text;
}

/** The ayahs of a page as it is drawn. */
export async function fetchPage(pageNumber: number): Promise<PageData> {
  const parts = await gather(pageNumber, fetchServicePage, (d) => d.ayahs.map((a) => a.number));
  const [from, until] = ayahsOfPage(pageNumber);
  const ayahs = parts.flatMap((d) => d.ayahs).filter((a) => a.number >= from && a.number < until);
  return { number: pageNumber, ayahs: ayahs.map((a) => ({ ...a, text: withoutBismillah(a) })) };
}

const drawnTranslations = new Map<number, Map<string, string>>();

/** The translation of every ayah on a page as it is drawn. */
export async function fetchTranslationPage(pageNumber: number): Promise<Map<string, string>> {
  const kept = drawnTranslations.get(pageNumber);
  if (kept) return kept;
  const parts = await gather(pageNumber, fetchServiceTranslation, (d) => [...d.keys()].map(numberOf));
  const [from, until] = ayahsOfPage(pageNumber);
  const drawn = new Map(parts.flatMap((d) => [...d]).filter(([key]) => numberOf(key) >= from && numberOf(key) < until));
  drawnTranslations.set(pageNumber, drawn);
  return drawn;
}

async function fetchServicePage(pageNumber: number): Promise<PageData> {
  if (pageNumber < 1 || pageNumber > TOTAL_PAGES) {
    throw new Error(`Page number must be between 1 and ${TOTAL_PAGES}`);
  }

  if (pageCache.has(pageNumber)) {
    return pageCache.get(pageNumber)!;
  }

  const db = await getDb();
  if (db) {
    const cached = await db.getAyahPageData(pageNumber);
    if (cached) {
      const pageData = cached as PageData;
      pageCache.set(pageNumber, pageData);
      return pageData;
    }
  }

  const response = await fetchWithRetry(`${API_BASE}/page/${pageNumber}/quran-uthmani`);
  if (!response.ok) {
    throw new Error(`Failed to load page ${pageNumber}. Please try again.`);
  }

  const data = await response.json();
  const pageData: PageData = {
    number: data.data.number,
    ayahs: data.data.ayahs,
  };

  pageCache.set(pageNumber, pageData);

  if (db) {
    try { await db.storeAyahPageData(pageNumber, pageData); } catch { /* ignore */ }
  }

  return pageData;
}

export function getAudioUrl(reciter: Reciter, surahNumber: number, ayahInSurah: number, globalAyahNumber: number): string {
  if (reciter.audioFormat === "global") {
    return `${reciter.audioBase}/${globalAyahNumber}.mp3`;
  }
  const s = surahNumber.toString().padStart(3, "0");
  const a = ayahInSurah.toString().padStart(3, "0");
  return `${reciter.audioBase}/${s}${a}.mp3`;
}

export function getSurahListUrl(): string {
  return `${API_BASE}/surah`;
}

async function fetchServiceTranslation(pageNumber: number): Promise<Map<string, string>> {
  if (pageNumber < 1 || pageNumber > TOTAL_PAGES) {
    throw new Error(`Page number must be between 1 and ${TOTAL_PAGES}`);
  }

  if (translationCache.has(pageNumber)) {
    return translationCache.get(pageNumber)!;
  }

  const db = await getDb();
  if (db) {
    const cached = await db.getTranslationPageData(pageNumber);
    if (cached) {
      const map = new Map(Object.entries(cached as Record<string, string>));
      translationCache.set(pageNumber, map);
      return map;
    }
  }

  const response = await fetchWithRetry(`${API_BASE}/page/${pageNumber}/${MALAYALAM_EDITION}`);
  if (!response.ok) {
    throw new Error(`Failed to load translation for page ${pageNumber}. Please try again.`);
  }

  const data = await response.json();
  const translationMap = new Map<string, string>();

  for (const ayah of data.data.ayahs) {
    const key = `${ayah.surah.number}:${ayah.numberInSurah}`;
    translationMap.set(key, ayah.text);
  }

  translationCache.set(pageNumber, translationMap);

  if (db) {
    try { await db.storeTranslationPageData(pageNumber, Object.fromEntries(translationMap)); } catch { /* ignore */ }
  }

  return translationMap;
}

export const LALITHASARAM_AUDIO_BASE = "https://lalithasaram.net/audio/qtaud/transl";

export function getMalayalamAyahAudioUrl(surahNumber: number, ayahInSurah: number): string {
  const s = surahNumber.toString().padStart(3, "0");
  const a = ayahInSurah.toString().padStart(3, "0");
  return `${LALITHASARAM_AUDIO_BASE}/${s}_${a}.mp3`;
}