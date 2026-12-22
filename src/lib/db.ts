import { SURAHS } from "./surahs";
const DB_NAME = "quran-easy-offline";
const DB_VERSION = 2;

const AUDIO_STORE = "audio";
const PAGE_STORE = "pages";
const FONT_STORE = "fonts";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE);
      }
      if (!db.objectStoreNames.contains(PAGE_STORE)) {
        db.createObjectStore(PAGE_STORE);
      }
      if (!db.objectStoreNames.contains(FONT_STORE)) {
        db.createObjectStore(FONT_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function audioKey(reciterId: string, surah: number, ayah: number): string {
  return `${reciterId}_${surah}_${ayah}`;
}

export async function storeAudioBlob(
  reciterId: string,
  surah: number,
  ayah: number,
  blob: Blob
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, "readwrite");
    tx.objectStore(AUDIO_STORE).put(blob, audioKey(reciterId, surah, ayah));
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function getAudioBlob(
  reciterId: string,
  surah: number,
  ayah: number
): Promise<Blob | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, "readonly");
    const req = tx.objectStore(AUDIO_STORE).get(audioKey(reciterId, surah, ayah));
    req.onsuccess = () => { db.close(); resolve(req.result ?? null); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

export async function hasAudioBlob(
  reciterId: string,
  surah: number,
  ayah: number
): Promise<boolean> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, "readonly");
    const req = tx.objectStore(AUDIO_STORE).count(audioKey(reciterId, surah, ayah));
    req.onsuccess = () => { db.close(); resolve(req.result > 0); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

export async function hasAudioForSurah(
  reciterId: string,
  surah: number,
  ayahCount: number
): Promise<boolean> {
  for (let a = 1; a <= ayahCount; a++) {
    const exists = await hasAudioBlob(reciterId, surah, a);
    if (!exists) return false;
  }
  return true;
}

export async function getDownloadedSurahs(
  reciterId: string,
  ayahCounts: number[]
): Promise<Map<number, boolean>> {
  const map = new Map<number, boolean>();
  try {
    const db = await openDB();
    const tx = db.transaction(AUDIO_STORE, "readonly");
    const store = tx.objectStore(AUDIO_STORE);

    const allKeys: string[] = await new Promise((resolve, reject) => {
      const req = store.getAllKeys();
      req.onsuccess = () => { resolve(req.result as string[]); };
      req.onerror = () => { reject(req.error); };
    });
    db.close();

    const prefix = `${reciterId}_`;
    const surahCounts = new Map<number, Set<number>>();

    for (const key of allKeys) {
      if (!key.startsWith(prefix)) continue;
      const rest = key.slice(prefix.length);
      const parts = rest.split("_");
      if (parts.length !== 2) continue;
      const surah = parseInt(parts[0]);
      const ayah = parseInt(parts[1]);
      if (isNaN(surah) || isNaN(ayah)) continue;
      if (!surahCounts.has(surah)) surahCounts.set(surah, new Set());
      surahCounts.get(surah)!.add(ayah);
    }

    for (let s = 1; s <= ayahCounts.length; s++) {
      const expected = ayahCounts[s - 1];
      const downloaded = surahCounts.get(s);
      map.set(s, downloaded ? downloaded.size >= expected : false);
    }
  } catch (e) {
    console.error("getDownloadedSurahs failed:", e);
    for (let s = 1; s <= ayahCounts.length; s++) {
      map.set(s, false);
    }
  }

  return map;
}

export async function storePageData(
  pageNum: number,
  data: unknown
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PAGE_STORE, "readwrite");
    tx.objectStore(PAGE_STORE).put(data, `page_${pageNum}`);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function storeAyahPageData(
  pageNum: number,
  data: unknown
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PAGE_STORE, "readwrite");
    tx.objectStore(PAGE_STORE).put(data, `ayahs_${pageNum}`);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function getAyahPageData(pageNum: number): Promise<unknown | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PAGE_STORE, "readonly");
    const req = tx.objectStore(PAGE_STORE).get(`ayahs_${pageNum}`);
    req.onsuccess = () => { db.close(); resolve(req.result ?? null); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

export async function storeTranslationPageData(
  pageNum: number,
  data: unknown
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PAGE_STORE, "readwrite");
    tx.objectStore(PAGE_STORE).put(data, `trans_${pageNum}`);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function getTranslationPageData(pageNum: number): Promise<unknown | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PAGE_STORE, "readonly");
    const req = tx.objectStore(PAGE_STORE).get(`trans_${pageNum}`);
    req.onsuccess = () => { db.close(); resolve(req.result ?? null); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

export async function getPageData(pageNum: number): Promise<unknown | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PAGE_STORE, "readonly");
    const req = tx.objectStore(PAGE_STORE).get(`page_${pageNum}`);
    req.onsuccess = () => { db.close(); resolve(req.result ?? null); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

export async function hasPageData(pageNum: number): Promise<boolean> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PAGE_STORE, "readonly");
    const req = tx.objectStore(PAGE_STORE).count(`page_${pageNum}`);
    req.onsuccess = () => { db.close(); resolve(req.result > 0); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

export async function getStorageEstimate(): Promise<{ used: number; quota: number }> {
  if (navigator.storage && navigator.storage.estimate) {
    const est = await navigator.storage.estimate();
    return { used: est.usage ?? 0, quota: est.quota ?? 0 };
  }
  return { used: 0, quota: 0 };
}

export async function clearAllOfflineData(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([AUDIO_STORE, PAGE_STORE, FONT_STORE], "readwrite");
    tx.objectStore(AUDIO_STORE).clear();
    tx.objectStore(PAGE_STORE).clear();
    tx.objectStore(FONT_STORE).clear();
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function storeFontData(
  fontName: string,
  data: ArrayBuffer
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FONT_STORE, "readwrite");
    tx.objectStore(FONT_STORE).put(data, fontName);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function getFontData(
  fontName: string
): Promise<ArrayBuffer | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FONT_STORE, "readonly");
    const req = tx.objectStore(FONT_STORE).get(fontName);
    req.onsuccess = () => { db.close(); resolve(req.result ?? null); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

export const SURAH_AYAH_COUNTS = SURAHS.map((s) => s.ayahs);
