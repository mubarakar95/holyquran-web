"use client";

import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";
import { RECITERS } from "@/lib/types";
import type { Kind } from "./nature";
import type { Asked, Worked } from "./nature.worker";
import { COURT, run, TERRACE } from "./passages";
import { boxOf, measures, standing } from "./place";

/*
 * What is heard on the first page. Every section is a place with sounds of its
 * own, and with a passage and a reciter of its own. How loud each is follows
 * where the page stands: one voice has gone before the next one comes, so two
 * are never heard at once. Nature grows quiet while the Quran is recited.
 */

export type Place = "palace" | "hall" | "school" | "court" | "iwan" | "terrace" | "arches" | "garden" | "lake";

interface Heard {
  /** Who recites here, of RECITERS. In the court it is the one that was chosen. */
  by: number | null;
  /** The ayahs, one after another. In the court each voice has its own. */
  ayahs: string[];
  /** Whether it is heard once, and then rests until the page comes back. */
  once?: true;
  /** Whether its ayahs run on from one into the next, as they were recited. */
  flows?: true;
  /** How loud each sound is by day and by night. */
  day: Partial<Record<Kind, number>>;
  night: Partial<Record<Kind, number>>;
  /** How long it answers, how bright, and how much of it there is. */
  echo: [long: number, bright: number, much: number];
}

export const PLACES: Record<Place, Heard> = {
  // "We have made the Quran easy to remember", which is what the first screen says, and on until it has been said for the last time.
  palace: { by: 4, ayahs: run(54, 17, 40), day: { wind: 0.4, fountain: 0.34, birds: 0.42 }, night: { wind: 0.42, fountain: 0.3, crickets: 0.22 }, echo: [1.3, 0.5, 0.14] },
  // The first page of the mushaf, which lies open there.
  hall: { by: 3, ayahs: run(1, 1, 7), once: true, day: { room: 0.42, fountain: 0.2, birds: 0.1 }, night: { room: 0.42, fountain: 0.2 }, echo: [3, 0.42, 0.24] },
  // The page that is said from memory. Its words come back as they are recited.
  school: { by: 6, ayahs: [...run(112, 1, 4), ...run(113, 1, 5), ...run(114, 1, 6)], day: { room: 0.36, wind: 0.2, birds: 0.14 }, night: { room: 0.36, wind: 0.2, crickets: 0.22 }, echo: [2.6, 0.4, 0.22] },
  // Every voice in its turn, each with an ayah of its own.
  court: { by: null, ayahs: [], day: { lapping: 0.5, fountain: 0.3, birds: 0.3 }, night: { lapping: 0.55, fountain: 0.26, crickets: 0.22 }, echo: [1.8, 0.5, 0.17] },
  // "Recite in the name of your Lord", where a recitation is listened to.
  iwan: { by: 7, ayahs: ["96:1", "96:2"], day: { wind: 0.5, room: 0.24, birds: 0.14 }, night: { wind: 0.5, room: 0.24, crickets: 0.12 }, echo: [2.9, 0.44, 0.23] },
  // The words that are on the Earth.
  terrace: { by: 9, ayahs: TERRACE, flows: true, day: { wind: 0.55, birds: 0.42 }, night: { wind: 0.5, crickets: 0.3 }, echo: [0.9, 0.5, 0.1] },
  // The two that are nearly the same.
  arches: { by: 8, ayahs: ["12:22", "28:14"], day: { room: 0.4, fountain: 0.22, birds: 0.12 }, night: { room: 0.4, fountain: 0.2, crickets: 0.12 }, echo: [2.8, 0.42, 0.22] },
  // "Recite the Quran in a measured way", wherever one is, and on to "this is a reminder".
  garden: { by: 2, ayahs: run(73, 4, 19), day: { birds: 0.5, wind: 0.3, fountain: 0.2 }, night: { crickets: 0.34, wind: 0.3, fountain: 0.2 }, echo: [0.8, 0.5, 0.09] },
  // The night, until the break of dawn.
  lake: { by: 1, ayahs: run(97, 1, 5), day: { lapping: 0.6, crickets: 0.32, wind: 0.25 }, night: { lapping: 0.6, crickets: 0.32, wind: 0.25 }, echo: [1.7, 0.45, 0.16] },
};
const ORDER = Object.keys(PLACES) as Place[];

/** Where each voice is kept with leave for a page to listen to it, in the order of RECITERS, and whose face there is a picture of. */
const VOICES: [base: string, face: string | null][] = [
  ["https://everyayah.com/data/Alafasy_128kbps", "alafasy"],
  ["https://verses.quran.com/Sudais/mp3", "sudais"],
  ["https://everyayah.com/data/Hudhaify_128kbps", "hudhaify"],
  ["https://everyayah.com/data/Husary_128kbps", "husary"],
  ["https://everyayah.com/data/Abu_Bakr_Ash-Shaatree_128kbps", null],
  ["https://everyayah.com/data/Husary_128kbps_Mujawwad", "husary"],
  ["https://verses.quran.com/Minshawi/Murattal/mp3", "minshawi"],
  ["https://everyayah.com/data/ahmed_ibn_ali_al_ajamy_128kbps", "ajamy"],
  ["https://verses.quran.com/Shuraym/mp3", "shuraim"],
  ["https://everyayah.com/data/Abdullah_Matroud_128kbps", "matroud"],
];
const next = (voice: number) => (voice + 1) % VOICES.length;
export const faceOf = (voice: number) => VOICES[voice][1];

/** Said by the reader once, and kept. It is on until then. */
/** What the reader asked for. It is for this visit: the next one begins with the sound on again. */
export const wish = {
  read() {
    try {
      return sessionStorage.getItem("sound");
    } catch {
      return null;
    }
  },
  write(to: "on" | "off") {
    try {
      sessionStorage.setItem("sound", to);
    } catch {}
  },
};
/** How loud the voice is, how loud nature is beside it, and how much of nature is left while it recites. */
const [VOICE, NATURE, UNDER] = [0.85, 0.5, 0.36];
/** The breath between two ayahs, and between two times that a passage is heard, in seconds. */
const [BREATH, REST] = [0.45, 1.4];
/** Where ayahs run on: how long before the end of one the next is set to begin, by how much they are laid over each other, and the breath before another surah. */
const [AHEAD, OVER, TURN] = [0.6, 0.03, 0.35];
/** How long one has to stay in a place before its voice begins. One who only passes hears nothing of it. */
const STAYS = 0.3;
/** How many windows a second is a hurry. */
const FAST = 1.4;

interface Now {
  /** Whether anything is heard. */
  on: boolean;
  /** Whether it is to be heard, and the browser holds it back until the page is pressed. */
  waits: boolean;
  /** Whether a voice is reciting. */
  reciting: boolean;
  /** Whether the voice was asked to be still. */
  held: boolean;
  /** Whether the voice could not be fetched. */
  failed: boolean;
  key: string;
  /** Which of RECITERS was chosen in the court. */
  voice: number;
  /** Which of them is heard here. */
  by: number;
}
const START: Now = { on: false, waits: false, reciting: false, held: false, failed: false, key: PLACES.palace.ayahs[0], voice: 0, by: PLACES.palace.by! };

let now = START;
const listeners = new Set<() => void>();
const tell = (change: Partial<Now>) => {
  if (Object.entries(change).every(([k, v]) => now[k as keyof Now] === v)) return;
  now = { ...now, ...change };
  listeners.forEach((f) => f());
};

/** The voice of one place. */
interface Channel {
  /** Follows how much of the place is seen. */
  gain: GainNode;
  /** What is heard of it now. */
  source: AudioBufferSourceNode | null;
  /** Lets it begin and end without a click. */
  edge: GainNode | null;
  /** What is set to follow it without a pause, and when. */
  then: { source: AudioBufferSourceNode; edge: GainNode; begun: number; at: number } | null;
  /** Which ayah it is at, when that began, and how long it is, by the clock of the sound. */
  at: number;
  begun: number;
  long: number;
  /** Not before this is it heard again. */
  after: number;
  /** Since when the page has stood here. */
  since: number;
  /** Whether it waits for its ayah. */
  waits: boolean;
  share: number;
}
interface Engine {
  ctx: AudioContext;
  all: GainNode;
  /** All of nature, which goes down while a voice recites. */
  garden: GainNode;
  ear: AnalyserNode;
  data: Float32Array<ArrayBuffer>;
  kinds: Map<Kind, GainNode>;
  voices: Map<Place, Channel>;
  /** Every ayah that was fetched, for the places that are near. */
  ayahs: Map<string, Promise<AudioBuffer>>;
  /** Works out the sounds of nature and of the rooms. */
  work: (of: Omitted) => Promise<AudioBuffer>;
  end: () => void;
}
type Omitted = { kind: Kind } | { long: number; bright: number };
let engine: Engine | null = null;
/** Whether it is to be heard, whatever the browser says to that, and whether the page is not looked at. */
let wanted = false;
let resting = false;
let place: Place = "palace";
/** Where the page stands: how much of the voice and of the sounds of each place is heard. */
let shares: { voice: number; nature: number }[] = ORDER.map((_, i) => ({ voice: +!i, nature: +!i }));
let loud = 0;
/** Until when the page counts as hurrying by. */
let hurry = 0;
/** What was last made ready. */
let ready = "";

const night = () => document.documentElement.classList.contains("dark");
/** Goes to a value in about `over` seconds. */
const goals = new WeakMap<AudioParam, number>();
const to = (gain: AudioParam, value: number, over: number) => {
  if (goals.get(gain) === value) return;
  goals.set(gain, value);
  gain.setTargetAtTime(value, engine!.ctx.currentTime, over / 3);
};
const reciter = (of: Place) => PLACES[of].by ?? now.voice;
const ayahsOf = (of: Place, by = now.voice) => (of === "court" ? COURT[by] : PLACES[of].ayahs);

function working(ctx: AudioContext): Pick<Engine, "work" | "end"> {
  const worker = new Worker(new URL("./nature.worker.ts", import.meta.url), { type: "module" });
  const waiting: ((ears: Worked["ears"]) => void)[] = [];
  worker.onmessage = ({ data }: MessageEvent<Worked>) => waiting[data.id](data.ears);
  const made = new Map<string, Promise<AudioBuffer>>();
  const work = (of: Omitted) => {
    const key = JSON.stringify(of);
    let got = made.get(key);
    if (!got) {
      got = new Promise<Worked["ears"]>((done) => {
        worker.postMessage({ ...of, id: waiting.push(done) - 1, rate: ctx.sampleRate } satisfies Asked);
      }).then((ears) => {
        const buffer = ctx.createBuffer(ears.length, ears[0].length, ctx.sampleRate);
        ears.forEach((x, ear) => buffer.copyToChannel(x, ear));
        return buffer;
      });
      made.set(key, got);
    }
    return got;
  };
  return { work, end: () => worker.terminate() };
}

function build(): Engine {
  const ctx = new AudioContext();
  const all = ctx.createGain();
  all.gain.value = 0;
  all.connect(ctx.destination);
  const garden = ctx.createGain();
  garden.gain.value = NATURE;
  garden.connect(all);
  const ear = ctx.createAnalyser();
  ear.fftSize = 1024;
  ctx.onstatechange = () => engine?.ctx === ctx && heed();
  const { work, end } = working(ctx);
  // What is heard first is ready by the time that it may be.
  const [long, bright] = PLACES[place].echo;
  for (const kind of Object.keys(PLACES[place][night() ? "night" : "day"]) as Kind[]) void work({ kind });
  void work({ long, bright });
  return { work, end, ctx, all, garden, ear, data: new Float32Array(ear.fftSize), kinds: new Map(), voices: new Map(), ayahs: new Map() };
}

function channel(of: Place): Channel {
  const mine = engine!;
  const { ctx, all, ear, voices } = mine;
  const got = voices.get(of);
  if (got) return got;
  const [gain, wet, room] = [ctx.createGain(), ctx.createGain(), ctx.createConvolver()];
  const [long, bright, much] = PLACES[of].echo;
  gain.gain.value = 0;
  wet.gain.value = much * 3;
  void mine.work({ long, bright }).then((answer) => engine === mine && (room.buffer = answer));
  gain.connect(all);
  gain.connect(ear);
  gain.connect(wet).connect(room).connect(all);
  const made: Channel = { gain, source: null, edge: null, then: null, at: 0, begun: 0, long: 0, after: 0, since: 0, waits: false, share: 0 };
  voices.set(of, made);
  return made;
}

const urlOf = (of: Place, i: number, by = reciter(of)) => {
  const [s, a] = ayahsOf(of, by)[i].split(":").map((n) => n.padStart(3, "0"));
  return `${VOICES[by][0]}/${s}${a}.mp3`;
};
/** Has an ayah ready before it is wanted. */
function bring(url: string) {
  const { ctx, ayahs } = engine!;
  let got = ayahs.get(url);
  if (!got) {
    got = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(url)))).then((b) => ctx.decodeAudioData(b));
    got.catch(() => ayahs.delete(url));
    ayahs.set(url, got);
  }
  return got;
}

/** Lets a voice go. */
function still(of: Channel, over = 0.25) {
  const { source, edge, then } = of;
  of.source = of.edge = of.then = null;
  if (then) {
    then.source.onended = null;
    then.edge.gain.cancelScheduledValues(0);
    to(then.edge.gain, 0, over);
    then.source.stop(engine!.ctx.currentTime + over * 1.6);
  }
  if (!source || !edge) return;
  source.onended = null;
  to(edge.gain, 0, over);
  source.stop(engine!.ctx.currentTime + over * 1.6);
}

/** What comes when an ayah has been heard. */
function ends(of: Place, c: Channel) {
  const mine = engine!;
  const { ctx } = mine;
  const ayahs = ayahsOf(of);
  const [source, url] = [c.source!, urlOf(of, c.at)];
  source.onended = () => {
    if (c.source !== source) return;
    // Another is set to follow it, and only waits for its breath.
    if (c.then) return;
    c.source = c.edge = null;
    // What has been heard of a long passage is let go of: kept whole, it would be many megabytes.
    if (ayahs.length > 8) mine.ayahs.delete(url);
    c.at = (c.at + 1) % ayahs.length;
    const whole = c.at === 0;
    c.after = !whole ? ctx.currentTime + BREATH : PLACES[of].once ? Infinity : ctx.currentTime + REST;
    // In the court the next voice begins with its own.
    if (whole && of === "court") {
      c.after = ctx.currentTime + 1.6;
      tell({ voice: next(now.voice) });
    }
    mix();
  };
}

async function recite(of: Place) {
  const mine = engine!;
  const c = channel(of);
  const ayahs = ayahsOf(of);
  const [i, url] = [c.at, urlOf(of, c.at)];
  c.waits = true;
  try {
    const buffer = await bring(url);
    // The page may have gone on, or another may have been chosen.
    if (engine !== mine || c.source || c.at !== i || url !== urlOf(of, i) || !c.share || !now.on || now.held) return;
    const { ctx } = mine;
    const [source, edge] = [ctx.createBufferSource(), ctx.createGain()];
    source.buffer = buffer;
    edge.gain.value = 0;
    edge.gain.setTargetAtTime(1, ctx.currentTime, 0.03);
    source.connect(edge).connect(c.gain);
    Object.assign(c, { source, edge, begun: ctx.currentTime, long: buffer.duration });
    ends(of, c);
    source.start();
    tell({ failed: false });
    if (i + 1 < ayahs.length) void bring(urlOf(of, i + 1)).catch(() => {});
  } catch {
    if (engine !== mine) return;
    c.after = mine.ctx.currentTime + 6;
    // One that cannot be reached does not hold up the others.
    if (of === "court" && url === urlOf(of, i)) {
      c.at = 0;
      c.after = mine.ctx.currentTime + 2;
      tell({ voice: next(now.voice) });
    }
    if (place === of) tell({ failed: true });
  } finally {
    c.waits = false;
  }
}

/** Sets the next ayah to begin in the very moment that this one ends. They were cut out of one recitation, so together they are that again. */
async function follow(of: Place, c: Channel) {
  const mine = engine!;
  const { ctx } = mine;
  const { source, at } = c;
  const ayahs = ayahsOf(of);
  const next = (at + 1) % ayahs.length;
  let buffer: AudioBuffer;
  try {
    buffer = await bring(urlOf(of, next));
  } catch {
    return;
  }
  if (engine !== mine || c.source !== source || c.then || !now.on || now.held) return;
  const same = ayahs[next].split(":")[0] === ayahs[at].split(":")[0] || next === 0;
  const begun = c.begun + c.long + (same ? -OVER : TURN);
  // It came too late for that, and begins as any other does.
  if (begun < ctx.currentTime + 0.02) return;
  const [after, edge] = [ctx.createBufferSource(), ctx.createGain()];
  after.buffer = buffer;
  edge.gain.value = 0;
  edge.gain.setValueAtTime(0, begun);
  edge.gain.linearRampToValueAtTime(1, begun + OVER);
  after.connect(edge).connect(c.gain);
  after.start(begun);
  c.then = { source: after, edge, begun, at: next };
}
/** The one that was set to follow is the one that is heard now. */
function pass(of: Place, c: Channel) {
  const { ctx, ayahs } = engine!;
  const { then, source } = c;
  if (!then || ctx.currentTime < then.begun) return;
  if (source) source.onended = null;
  if (ayahsOf(of).length > 8) ayahs.delete(urlOf(of, c.at));
  Object.assign(c, then, { then: null, long: then.source.buffer!.duration });
  ends(of, c);
  void bring(urlOf(of, (c.at + 1) % ayahsOf(of).length)).catch(() => {});
}

/** Sets everything by where the page stands. */
function mix() {
  if (!engine || !now.on) return;
  const { ctx, kinds, garden, voices, ayahs } = engine;
  const t = ctx.currentTime;
  let voice = 0;
  ORDER.forEach((of, i) => {
    const share = shares[i].voice;
    if (!share && !voices.has(of)) return;
    const c = channel(of);
    if (!c.share) c.since = t;
    if (c.share !== share) {
      c.share = share;
      to(c.gain.gain, share * VOICE, 0.22);
    }
    if (!share) {
      // Once it has faded, it is let go of, and begins from its beginning another time.
      if (c.source) still(c, 0.4);
      c.at = 0;
      c.after = 0;
      return;
    }
    if (c.then) pass(of, c);
    else if (c.source && PLACES[of].flows && c.begun + c.long - t < AHEAD) void follow(of, c);
    if (c.source) voice = Math.max(voice, share);
    else if (share > 0.2 && !now.held && !c.waits && t >= c.after && t - c.since > STAYS && performance.now() > hurry) void recite(of);
  });
  const here = engine.voices.get(place);
  tell({ reciting: !!here?.source, key: ayahsOf(place)[here?.at ?? 0], by: reciter(place) });

  // The sounds of two places run into each other between them.
  const mode = night() ? "night" : "day";
  const wanted = new Map<Kind, number>();
  ORDER.forEach((of, i) => {
    if (!shares[i].nature) return;
    for (const [kind, k] of Object.entries(PLACES[of][mode]) as [Kind, number][]) wanted.set(kind, (wanted.get(kind) ?? 0) + k * shares[i].nature);
  });
  for (const kind of wanted.keys()) {
    if (kinds.has(kind)) continue;
    const [gain, mine] = [ctx.createGain(), engine];
    gain.gain.value = 0;
    gain.connect(garden);
    kinds.set(kind, gain);
    void mine.work({ kind }).then((made) => {
      if (engine !== mine) return;
      const loop = ctx.createBufferSource();
      loop.buffer = made;
      loop.loop = true;
      loop.connect(gain);
      loop.start();
    });
  }
  for (const [kind, gain] of kinds) to(gain.gain, wanted.get(kind) ?? 0, 0.6);
  to(garden.gain, NATURE * (1 - (1 - UNDER) * voice), 1);

  // What comes next is made ready, and what is far off is not kept.
  if (ready === `${place} ${now.voice}`) return;
  ready = `${place} ${now.voice}`;
  const at = ORDER.indexOf(place);
  const near = ORDER.filter((_, i) => Math.abs(i - at) < 2);
  for (const of of near) void bring(urlOf(of, 0)).catch(() => {});
  const keep = new Set(near.flatMap((of) => ayahsOf(of).map((_, i) => urlOf(of, i))));
  if (place === "court") {
    const after = urlOf("court", 0, next(now.voice));
    void bring(after).catch(() => {});
    keep.add(after);
  }
  for (const url of ayahs.keys()) if (!keep.has(url)) ayahs.delete(url);
}

/** Sees whether the browser lets it be heard, and says so: what only waits for a press does not look as if it were on. */
function heed() {
  if (!engine || !wanted || resting) return;
  if (engine.ctx.state !== "running") return tell({ on: false, waits: true, reciting: false });
  if (now.on) return;
  tell({ on: true, waits: false, held: false });
  to(engine.all.gain, 1, 1.4);
  mix();
}

export const sound = {
  get now() {
    return now;
  },
  /** Begins, if the reader has not asked for quiet. Before any press most browsers hold it back, and each press asks again. */
  wake() {
    if (!now.on && wish.read() !== "off") this.set(true, false);
  },
  set(on: boolean, said = true) {
    if (said) wish.write(on ? "on" : "off");
    wanted = on;
    if (on === now.on && !now.waits) return;
    if (!on) {
      tell({ on: false, waits: false, reciting: false });
      if (!engine) return;
      to(engine.all.gain, 0, 0.6);
      const mine = engine;
      setTimeout(() => engine === mine && !wanted && void mine.ctx.suspend(), 800);
      return;
    }
    try {
      engine ??= build();
    } catch {
      return;
    }
    if (engine.ctx.state !== "running") engine.ctx.resume().catch(() => {});
    heed();
  },
  /** Where the page stands. */
  stand(here: Place, by: typeof shares, speed = 0) {
    if (speed > FAST) hurry = performance.now() + 260;
    shares = by;
    if (here !== place) {
      place = here;
      tell({ held: false, failed: false });
    }
    mix();
  },
  /** Plays or stills the voice, and leaves nature as it is. It turns the sound on if it is off. */
  play() {
    if (!now.on) {
      this.set(true);
      return;
    }
    const c = engine!.voices.get(place);
    if (now.reciting && c) {
      tell({ held: true });
      still(c);
    } else {
      tell({ held: false });
      if (c) c.after = 0;
    }
    mix();
  },
  choose(voice: number) {
    if (voice === now.voice && now.reciting) return;
    tell({ voice, held: false });
    try {
      localStorage.setItem("quran-reciter", RECITERS[voice].id);
    } catch {}
    if (!now.on) {
      this.set(true);
      return;
    }
    const c = engine!.voices.get("court");
    if (c) {
      still(c);
      Object.assign(c, { at: 0, after: engine!.ctx.currentTime + 0.35, waits: false });
    }
    mix();
  },
  /** How loud the voice is at this moment, from 0 to 1. */
  level() {
    if (!engine || !now.reciting) return (loud *= 0.9);
    engine.ear.getFloatTimeDomainData(engine.data);
    let sum = 0;
    for (const v of engine.data) sum += v * v;
    const got = Math.min(1, Math.sqrt(sum / engine.data.length) * 6.5);
    return (loud += (got - loud) * (got > loud ? 0.5 : 0.14));
  },
  /** How far along the ayah it is, from 0 to 1. */
  far() {
    const c = engine?.voices.get(place);
    return c?.source ? Math.min(1, (engine!.ctx.currentTime - c.begun) / c.long) : 0;
  },
  /** The page is not looked at, or is again. It goes on from where it was. */
  rest(is: boolean) {
    if (!engine || !wanted) return;
    resting = is;
    void (is ? engine.ctx.suspend() : engine.ctx.resume());
    // If it may not go on by itself, it says so.
    if (!is) setTimeout(heed, 500);
  },
  end() {
    engine?.end();
    void engine?.ctx.close();
    engine = null;
    wanted = resting = false;
    ready = "";
    place = "palace";
    now = { ...START, voice: now.voice };
  },
};

export const useSound = () => useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => now, () => START);

const between = (from: number, to: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return k * k * (3 - 2 * k);
};

/** Hears each section as it comes, and gives what hears it, [data-hears], the voice as --voice. `open` is whether the page is shown yet. */
export function useHeard(root: RefObject<HTMLElement | null>, open: boolean): Place {
  const { on } = useSound();
  const [here, setHere] = useState<Place>("palace");
  useEffect(() => {
    try {
      const saved = RECITERS.findIndex((r) => r.id === localStorage.getItem("quran-reciter"));
      if (saved > 0) tell({ voice: saved });
    } catch {}
    return () => sound.end();
  }, []);

  useEffect(() => {
    if (!open) return;
    const el = root.current!;
    const places = ORDER.map((p) => el.querySelector<HTMLElement>(`[data-place="${p}"]`)!);
    let [frame, last, found] = [0, 0, -999];
    let hears: HTMLElement[] = [];
    let told = ["", ""];
    const done = measures();
    let [y, when] = [standing().y, performance.now()];
    const look = () => {
      // How far down the window each section has its top. It goes up over the one before it.
      const tops = places.map((p) => boxOf(p).top / standing().tall);
      const at = Math.max(0, tops.findLastIndex((t) => t < 0.52));
      setHere(ORDER[at]);
      const [toY, now] = [standing().y, performance.now()];
      const speed = Math.abs(toY - y) / standing().tall / Math.max(0.016, (now - when) / 1000);
      [y, when] = [toY, now];
      sound.stand(ORDER[at], tops.map((t, i) => {
        const next = tops[i + 1] ?? 9;
        const come = i ? 1 - between(0.2, 0.5, t) : 1;
        return {
          // The voice of the last one has gone when that of this one comes.
          voice: come * between(0.54, 0.9, next),
          nature: (i ? 1 - between(0.15, 0.9, t) : 1) * between(0.15, 0.9, next),
        };
      }), speed);
    };
    const scroll = () => sound.now.on || look();
    look();
    window.addEventListener("scroll", scroll, { passive: true });
    const draw = (t: number) => {
      frame = requestAnimationFrame(draw);
      if (!sound.now.on) return;
      if (t - found > 300) {
        found = t;
        hears = [...el.querySelectorAll<HTMLElement>("[data-hears]")].filter((e) => e.closest<HTMLElement>("[data-track]")?.hasAttribute("data-seen") ?? true);
      }
      const [voice, far] = [sound.level().toFixed(2), sound.far().toFixed(3)];
      if (voice !== told[0] || far !== told[1])
        for (const { style } of hears) {
          style.setProperty("--voice", voice);
          style.setProperty("--far", far);
        }
      told = [voice, far];
      if (t - last < 60) return;
      last = t;
      look();
    };
    if (on) frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scroll);
      done();
      hears.forEach(({ style }) => style.setProperty("--voice", "0"));
    };
  }, [root, open, on]);

  useEffect(() => {
    if (!open) return;
    // A browser lets a page be heard only once it has been pressed.
    // What turns the sound on and off itself is left to do so.
    const wake = (e?: Event) => (e?.target as Element | undefined)?.closest?.("[data-sound]") || sound.wake();
    // One who drew the circle in the film has done that already, and some browsers let a page that is known be heard at once.
    wake();
    const asks = ["pointerdown", "pointerup", "touchend", "click", "keydown"] as const;
    asks.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    const hide = () => sound.rest(document.hidden);
    document.addEventListener("visibilitychange", hide);
    return () => {
      asks.forEach((e) => window.removeEventListener(e, wake));
      document.removeEventListener("visibilitychange", hide);
    };
  }, [root, open]);

  return here;
}
