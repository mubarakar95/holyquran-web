// The recitation checker. Takes audio in, tells of words and mistakes. See src/lib/recite.ts.
import { createTilawa } from "@tilawa/core/web";

const base = new URL("./", self.location.href).href;
const tell = (take, heard) => self.postMessage({ take, ...heard });

let checker = null;
let loading = null;
/** Told how much has come, for whoever waits now. */
let waiting = 0;
let session = null;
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
    sounds = reference.packedAyahs.map(([surah, ayah, words]) => ({ surah, ayah, words: words.map((w) => reference.dict[w][1]) }));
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
});
const KINDS = new Set(["wrong_word", "omitted_word", "added_word", "skipped_passage"]);

async function start(take, passage) {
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
  const { surah, from, to } = passage;
  const { words } = sounds[placeOf.get(`${surah}:${to}`)];
  const now = checker.startMemorization({ surah, fromAyah: from, toAyah: to }, { confirm: { after: "next-word" } });
  now.subscribe((e) => {
    if (take !== current) return;
    if (e.type === "position" && e.state === "locked" && e.observed[0]) {
      const { word } = e.observed[0];
      tell(take, { type: "position", word, end: word.surah === surah && word.ayah === to && word.word === words.length });
    }
    else if (e.type === "checker" && KINDS.has(e.errorClass)) {
      if (e.state === "confirmed" || e.due) tell(take, { type: "mistake", mistake: mistakeOf(e) });
      else if (e.state !== "suspected") tell(take, { type: "cleared", id: e.id });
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
    tell(take, { type: "done", mistakes: ending.mistakes().filter((m) => KINDS.has(m.errorClass)).map(mistakeOf) });
  } catch (e) {
    console.error(e);
    tell(take, { type: "error", reason: "failed" });
  }
}

self.onmessage = ({ data }) => {
  if (data.type === "start") start(data.take, data.passage);
  else if (data.type === "audio") push(data.take, data.samples, data.rate);
  else if (data.type === "stop") stop(data.take);
  else if (data.type === "drop" && data.take === current) {
    current = 0;
    early = [];
    session?.dispose();
    session = null;
  }
};
