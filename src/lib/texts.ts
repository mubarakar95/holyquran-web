import type { Script } from "./search";

/** Every ayah in one language, surah by surah, fetched once. For searching and for bookmarks. */
const loaded = new Map<Script, Promise<string[][]>>();

async function fetchTexts(script: Script): Promise<string[][]> {
  const res = await fetch(script === "ar" ? "/quran-text.json" : `/quran-data/${script}`);
  if (!res.ok) throw new Error(`The text could not be loaded (${res.status})`);
  const data = await res.json();
  return script === "ar" ? data.map((s: { verses: { text: string }[] }) => s.verses.map((v) => v.text)) : data;
}

export function loadTexts(script: Script) {
  let found = loaded.get(script);
  if (!found) {
    found = fetchTexts(script);
    found.catch(() => loaded.delete(script));
    loaded.set(script, found);
  }
  return found;
}
