// The recitation checker. Takes audio in, tells of words and mistakes. See src/lib/recite.ts.
import { createTilawa } from "@tilawa/core/web";

const base = new URL("./", self.location.href).href;
const tell = (take, heard) => self.postMessage({ take, ...heard });

let checker = null;
let loading = null;
/** Told how much has come, for whoever waits now. */
let waiting = 0;
let session = null;
let told = null;
let current = 0;
/** What is heard while the checker is still loading. */
let early = [];

let sounds = [];
let placeOf = new Map();

async function load() {
  loading ??= (async () => {
    const reply = await fetch(`${base}v6/reference/ref-v6-45.json`);
    if (!reply.ok) throw new Error(`${reply.status} for the reference`);
    const reference = await reply.json();
    sounds = reference.packedAyahs.map(([surah, ayah, words]) => ({ surah, ayah, words: words.map((w) => reference.dict[w][1]), entries: words.map((w) => reference.dict[w]) }));
    placeOf = new Map(sounds.map((a, i) => [`${a.surah}:${a.ayah}`, i]));
    checker = await createTilawa({
      assetBase: `${base}v6/`,
      wasmPaths: base,
      reference,
      // It would count takes for its makers. Nothing is sent from here.
      telemetry: false,
      onProgress: ({ stage, fraction }) => stage === "model" && tell(waiting, { type: "loading", share: fraction }),
    });
  })().catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

/** A mistake names its first word, and spells all of them. This goes on from there until that is used up. */
function lastOf(from, expected) {
  let left = (expected ?? "").replaceAll("|", "").length;
  let end = from;
  let word = from.word - 1;
  for (let i = placeOf.get(`${from.surah}:${from.ayah}`) ?? sounds.length; left > 0 && i < sounds.length; i++, word = 0) {
    const { surah, ayah, words } = sounds[i];
    for (; left > 0 && word < words.length; word++) {
      left -= words[word].length;
      // The ends of words change with what comes after them, so a word mostly spelt counts.
      if (end !== from && left < -words[word].length / 2) return end;
      end = { surah, ayah, word: word + 1 };
    }
  }
  return end;
}

const mistakeOf = (e) => ({
  id: e.id,
  kind: e.errorClass,
  at: e.location,
  to: e.errorClass === "omitted_word" || e.errorClass === "skipped_passage" ? lastOf(e.location, e.expected) : e.location,
  ...(!KINDS.has(e.errorClass) && { want: e.expected, heard: e.observed }),
});
const nameOf = (w) => `${w.surah}:${w.ayah}:${w.word}`;
const KINDS = new Set(["wrong_word", "omitted_word", "added_word", "skipped_passage"]);

/** The rules of tajweed that a word holds, by the marks that the reference has on its sounds. */
const MADD = ["", "tabii", "munfasil", "muttasil", "lazim", "aarid", "leen", "muttasil"];
function rulesOf([, , shadda = "", nasal = "", madd = "", echo = "", heavy = ""]) {
  const found = new Set();
  // The longest madd first: it is what a reader has to think of.
  for (const kind of [...new Set(madd)].sort().reverse()) if (MADD[+kind]) found.add(MADD[+kind]);
  if (/1/.test(nasal)) found.add("ghunna");
  if (/[12]/.test(echo)) found.add("qalqalah");
  if (/1/.test(shadda)) found.add("shadda");
  if (/2/.test(heavy)) found.add("heavy");
  return [...found];
}
/** Every word of a passage up to the last that was reached. */
function lookedAt({ surah, from }, last, unsure, held) {
  const all = [];
  for (let i = placeOf.get(`${surah}:${from}`); last && i < sounds.length; i++) {
    const { ayah, entries, surah: s } = sounds[i];
    if (s !== last.surah || ayah > last.ayah) break;
    entries.forEach((e, k) => {
      const at = { surah: s, ayah, word: k + 1 };
      if (ayah < last.ayah || k < last.word) all.push({ at, text: e[0], rules: rulesOf(e), ...(unsure.has(nameOf(at)) && { unsure: true }), ...(held.has(nameOf(at)) && { held: held.get(nameOf(at)) }) });
    });
  }
  return all;
}

/**
 * Whether a note on a sound is more likely the ear's slip than the reader's. Right recitations by many reciters were
 * marked where a sound was only missing from what was heard, or only added to it, and where what was heard had run into
 * the next word. Nothing is told of such a word but that it was not clear.
 */
function doubtful({ errorClass, expected = "", observed = "" }) {
  if (KINDS.has(errorClass)) return false;
  let a = 0;
  while (a < expected.length && expected[a] === observed[a]) a++;
  let b = 0;
  while (b < Math.min(expected.length, observed.length) - a && expected.at(-1 - b) === observed.at(-1 - b)) b++;
  const [want, heard] = [expected.length - a - b, observed.length - a - b];
  if (errorClass === "missing_shadda") return want !== 1 || heard !== 0;
  if (errorClass === "madd_natural" || errorClass === "ghunna") return want > 1 || heard > 1;
  return want !== 1 || heard !== 1;
}

/** The madds that are held for longer than an ordinary one. */
const LONG = ["lazim", "muttasil"];
/**
 * How many times as long as an ordinary madd of the same reader each long one was held, from what was heard of every
 * 20 ms. It is told as it was measured, and not as a mistake: nine reciters differ too much for a line between them.
 */
function heldOf({ words, frames }) {
  const held = frames.flatMap((f) => Array.from({ length: f.length / 3 }, (_, i) => f[i * 3 + 2] > 0.5));
  const plainOnes = [];
  const long = new Map();
  for (const { ref, aligned, start10, end10 } of words) {
    const entry = sounds[placeOf.get(`${ref.surah}:${ref.ayah}`)]?.entries[ref.word - 1];
    if (!entry || !aligned) continue;
    const runs = [0];
    for (let i = start10 >> 1, on = false; i < (end10 >> 1) + 6; i++) {
      if (held[i]) on ? runs[runs.length - 1]++ : runs.push(1);
      on = held[i];
    }
    if (rulesOf(entry).some((r) => LONG.includes(r))) {
      // Said more than once, the best of them counts.
      long.set(nameOf(ref), Math.max(...runs, long.get(nameOf(ref)) ?? 0));
    } else if (/^[01]*1[01]*$/.test(entry[4] ?? "")) plainOnes.push(...runs.filter((n) => n > 2));
  }
  if (plainOnes.length < 3) return new Map();
  const ordinary = plainOnes.sort((a, b) => a - b)[plainOnes.length >> 1];
  return new Map([...long].filter(([, most]) => most).map(([name, most]) => [name, Math.round((most / ordinary) * 10) / 10]));
}

const within = (w, { at, to }) => w.surah === at.surah && (w.ayah - at.ayah || w.word - at.word) >= 0 && (w.ayah - to.ayah || w.word - to.word) <= 0;

async function start(take, passage, fine) {
  current = take;
  waiting = take;
  early = [];
  session?.dispose();
  session = null;
  try {
    await load();
  } catch (e) {
    console.error(e);
    return tell(take, { type: "error", reason: "load" });
  }
  if (take !== current) return;
  const { surah, from, to } = passage ?? {};
  const many = passage ? sounds[placeOf.get(`${surah}:${to}`)].words.length : 0;
  const now = passage
    ? checker.startMemorization({ surah, fromAyah: from, toAyah: to }, { confirm: { after: "next-word" }, pronunciation: fine })
    : checker.startFreeRecitation();
  /** For what is told at the end: how far it came, and what could not be judged. */
  told = { passage: fine ? passage : null, last: null, unsure: new Set(), owed: new Map(), noted: new Map() };
  const mine = told;
  now.subscribe((e) => {
    if (take !== current) return;
    if (e.type === "position" && e.state === "locked" && e.observed[0]) {
      const { word } = e.observed[0];
      for (const o of mine.owed.values()) for (const { word: w } of e.observed) if (within(w, o.mistake)) o.said = true;
      if (word.surah === surah && word.ayah <= to && word.ayah >= from && (!mine.last || word.ayah > mine.last.ayah || (word.ayah === mine.last.ayah && word.word > mine.last.word))) mine.last = word;
      tell(take, { type: "position", word, end: word.surah === surah && word.ayah === to && word.word === many });
    }
    else if (e.type === "checker" && passage) {
      const name = nameOf(e.location);
      if (e.state === "uncertain" || (e.state === "confirmed" && doubtful(e))) mine.unsure.add(name);
      if (doubtful(e)) return;
      if (e.state === "confirmed" && !KINDS.has(e.errorClass)) {
        // Two notes on one word gainsay each other more often than both are true.
        const other = mine.noted.get(name);
        mine.noted.set(name, e.id);
        if (other) {
          mine.unsure.add(name);
          tell(take, { type: "cleared", id: other });
          return;
        }
      }
      if (e.state === "confirmed" || e.due) {
        const mistake = mistakeOf(e);
        if (e.due) mine.owed.set(e.id, { mistake, said: false });
        else mine.owed.delete(e.id);
        tell(take, { type: "mistake", mistake });
      } else if (e.state !== "suspected") {
        // It takes the same words in a later ayah for going back. Only one that was heard after all is let go.
        const owed = mine.owed.get(e.id);
        if (owed && !owed.said && (e.state === "resolved" || e.confidence > 0.99)) return;
        mine.owed.delete(e.id);
        tell(take, { type: "cleared", id: e.id });
      }
    }
  });
  session = now;
  tell(take, { type: "listening" });
  for (const { samples, rate } of early) push(take, samples, rate);
  early = [];
}

function push(take, samples, rate) {
  if (take !== current) return;
  if (!session) {
    // About a minute of it: on a slow connection nobody recites on and on to a checker that is not there.
    if (early.push({ samples, rate }) > 700) early.shift();
    return;
  }
  session.pushAudio(samples, rate).catch((e) => {
    if (take !== current || e.name === "SessionEndedError") return;
    console.error(e);
    tell(take, { type: "error", reason: "failed" });
  });
}

async function stop(take) {
  if (take !== current) return;
  // Stopped before it could begin: there is still what was said meanwhile.
  await loading?.catch(() => {});
  const ending = session;
  if (!ending) return tell(take, { type: "done", mistakes: [] });
  try {
    await ending.end();
    const { passage, last, unsure, owed } = told;
    const mistakes = ending.mistakes().filter((e) => !doubtful(e) && (KINDS.has(e.errorClass) || !unsure.has(nameOf(e.location)))).map(mistakeOf);
    for (const [id, { mistake, said }] of owed) if (!said && !mistakes.some((m) => m.id === id)) mistakes.push(mistake);
    tell(take, { type: "done", mistakes, ...(passage && { words: lookedAt(passage, last, unsure, heldOf(globalThis.heldIn())), whole: !!last && last.word === sounds[placeOf.get(`${last.surah}:${last.ayah}`)].words.length }) });
  } catch (e) {
    console.error(e);
    tell(take, { type: "error", reason: "failed" });
  }
}

self.onmessage = ({ data }) => {
  if (data.type === "start") start(data.take, data.passage, !!data.sounds);
  else if (data.type === "audio") push(data.take, data.samples, data.rate);
  else if (data.type === "stop") stop(data.take);
  else if (data.type === "drop" && data.take === current) {
    current = 0;
    early = [];
    session?.dispose();
    session = null;
  }
};
