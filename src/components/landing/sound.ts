"use client";

import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";
import { kept } from "@/lib/reading";
import { RECITERS } from "@/lib/types";
import { echo, nature, type Kind } from "./nature";

/*
 * What is heard on the first page. Every section is a place with sounds of its
 * own and an ayah that is recited in it, and the place answers the voice as a
 * hall or a garden would. Nature grows quiet while the Quran is recited.
 */

export type Place = "palace" | "hall" | "school" | "court" | "terrace" | "arches" | "lake";

interface Heard {
  /** The ayahs, one after another. */
  ayahs: string[];
  /** How loud each sound is by day and by night. */
  day: Partial<Record<Kind, number>>;
  night: Partial<Record<Kind, number>>;
  /** How long it answers, how bright, and how much of it there is. */
  echo: [long: number, bright: number, much: number];
}

export const PLACES: Record<Place, Heard> = {
  // We have made the Quran easy to remember.
  palace: { ayahs: ["54:17"], day: { wind: 0.4, fountain: 0.34, birds: 0.42 }, night: { wind: 0.42, fountain: 0.3, crickets: 0.22 }, echo: [1.3, 0.5, 0.14] },
  // And recite the Quran in measure.
  hall: { ayahs: ["73:4"], day: { room: 0.42, fountain: 0.2, birds: 0.1 }, night: { room: 0.42, fountain: 0.2 }, echo: [3, 0.42, 0.24] },
  // It is clear signs in the hearts of those given knowledge.
  school: { ayahs: ["29:49"], day: { room: 0.36, wind: 0.2, birds: 0.14 }, night: { room: 0.36, wind: 0.2, crickets: 0.22 }, echo: [2.6, 0.4, 0.22] },
  // Which of your Lord's blessings will you deny? It is asked again and again in its surah.
  court: { ayahs: ["55:13"], day: { lapping: 0.5, fountain: 0.3, birds: 0.3 }, night: { lapping: 0.55, fountain: 0.26, crickets: 0.22 }, echo: [1.8, 0.5, 0.17] },
  // With hardship goes ease.
  terrace: { ayahs: ["94:5"], day: { wind: 0.55, birds: 0.42 }, night: { wind: 0.5, crickets: 0.3 }, echo: [0.9, 0.5, 0.1] },
  // The two that are nearly the same.
  arches: { ayahs: ["12:22", "28:14"], day: { room: 0.4, fountain: 0.22, birds: 0.12 }, night: { room: 0.4, fountain: 0.2, crickets: 0.12 }, echo: [2.8, 0.42, 0.22] },
  // Peace it is, until the break of dawn.
  lake: { ayahs: ["97:5"], day: { lapping: 0.6, crickets: 0.32, wind: 0.25 }, night: { lapping: 0.6, crickets: 0.32, wind: 0.25 }, echo: [1.7, 0.45, 0.16] },
};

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
export const faceOf = (voice: number) => VOICES[voice][1];

/** Said by the reader once, and kept. It is on until then. */
const wish = kept<"on" | "off" | null>("landing-sound", null);
/** How many times an ayah is heard in the court before it rests. */
export const TIMES = 5;
/** How loud the voice is, how loud nature is beside it, and how much of nature is left while it recites. */
const [VOICE, NATURE, UNDER] = [0.8, 0.5, 0.4];

interface Now {
  /** Whether anything is heard. */
  on: boolean;
  /** Whether the voice is reciting. */
  reciting: boolean;
  /** Whether the voice was asked to be still. */
  held: boolean;
  /** Whether the voice could not be fetched. */
  failed: boolean;
  key: string;
  /** Which of RECITERS it is. */
  voice: number;
  /** How many times the ayah has been heard here. */
  heard: number;
}
const START: Now = { on: false, reciting: false, held: false, failed: false, key: PLACES.palace.ayahs[0], voice: 0, heard: 0 };

let now = START;
const listeners = new Set<() => void>();
const tell = (change: Partial<Now>) => {
  now = { ...now, ...change };
  listeners.forEach((f) => f());
};

interface Engine {
  ctx: AudioContext;
  all: GainNode;
  /** All of nature, which goes down while the voice recites. */
  garden: GainNode;
  voice: GainNode;
  wet: GainNode;
  room: ConvolverNode;
  ear: AnalyserNode;
  data: Float32Array<ArrayBuffer>;
  kinds: Map<Kind, GainNode>;
  echoes: Map<Place, AudioBuffer>;
  audio: HTMLAudioElement;
}
let engine: Engine | null = null;
let place: Place = "palace";
let [turn, timer, at] = [0, 0, 0];
let loud = 0;

const night = () => document.documentElement.classList.contains("dark");
const to = (gain: AudioParam, value: number, over: number) => {
  const t = engine!.ctx.currentTime;
  gain.cancelScheduledValues(t);
  gain.setTargetAtTime(value, t, over / 3);
};

function build(): Engine {
  const ctx = new AudioContext();
  const gain = (value: number, into: AudioNode) => {
    const g = ctx.createGain();
    g.gain.value = value;
    g.connect(into);
    return g;
  };
  const all = gain(0, ctx.destination);
  const [garden, voice] = [gain(NATURE, all), gain(0, all)];
  const room = ctx.createConvolver();
  room.connect(all);
  const wet = gain(0, room);
  voice.connect(wet);
  const audio = new Audio();
  audio.crossOrigin = "anonymous";
  audio.preload = "auto";
  const source = ctx.createMediaElementSource(audio);
  source.connect(voice);
  const ear = ctx.createAnalyser();
  ear.fftSize = 1024;
  source.connect(ear);
  audio.addEventListener("playing", () => tell({ reciting: true, failed: false }));
  audio.addEventListener("pause", () => tell({ reciting: false }));
  audio.addEventListener("ended", ended);
  audio.addEventListener("error", () => tell({ reciting: false, failed: true }));
  return { ctx, all, garden, voice, wet, room, ear, data: new Float32Array(ear.fftSize), kinds: new Map(), echoes: new Map(), audio };
}

/** Sets the sounds of the place, each fading into what it is to be. */
function setGarden() {
  const { ctx, kinds, garden } = engine!;
  const wanted = PLACES[place][night() ? "night" : "day"];
  for (const kind of Object.keys(wanted) as Kind[]) {
    if (kinds.has(kind)) continue;
    const [gain, loop] = [ctx.createGain(), ctx.createBufferSource()];
    gain.gain.value = 0;
    gain.connect(garden);
    loop.buffer = nature(ctx, kind);
    loop.loop = true;
    loop.connect(gain);
    loop.start();
    kinds.set(kind, gain);
  }
  for (const [kind, gain] of kinds) to(gain.gain, wanted[kind] ?? 0, 2.6);
}

function recite() {
  clearTimeout(timer);
  if (!engine || !now.on || now.held || document.hidden) return;
  const { audio, ctx, echoes, room, voice, wet, garden } = engine;
  const { ayahs, echo: [long, bright, much] } = PLACES[place];
  if (!echoes.has(place)) echoes.set(place, echo(ctx, long, bright));
  if (room.buffer !== echoes.get(place)) room.buffer = echoes.get(place)!;
  const key = ayahs[at % ayahs.length];
  const [s, a] = key.split(":").map((n) => n.padStart(3, "0"));
  const src = `${VOICES[now.voice][0]}/${s}${a}.mp3`;
  tell({ key });
  if (audio.src !== src) audio.src = src;
  audio.currentTime = 0;
  to(voice.gain, VOICE, 0.3);
  to(wet.gain, much * 3, 0.3);
  to(garden.gain, NATURE * UNDER, 1.4);
  audio.play().catch(() => {});
}

function ended() {
  at++;
  const done = place === "court" ? now.heard + 1 >= TIMES : at % PLACES[place].ayahs.length === 0;
  tell({ reciting: false, heard: Math.min(TIMES, now.heard + 1) });
  const rests = done ? 9000 : 1100;
  if (done && engine) to(engine.garden.gain, NATURE, 3);
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    if (done) tell({ heard: 0 });
    recite();
  }, rests);
}

/** Lets the voice go down, and then does `next`. */
function hush(next?: () => void) {
  clearTimeout(timer);
  const mine = ++turn;
  if (!engine) return next?.();
  const { audio, voice, garden } = engine;
  const was = !audio.paused;
  to(voice.gain, 0, 0.5);
  to(garden.gain, NATURE, 2);
  timer = window.setTimeout(() => {
    if (mine !== turn) return;
    audio.pause();
    next?.();
  }, was ? 520 : 0);
}

export const sound = {
  get now() {
    return now;
  },
  /** Begins, if the reader has not asked for quiet. It has to follow a press. */
  wake() {
    if (!now.on && wish.read() !== "off") this.set(true, false);
  },
  set(on: boolean, said = true) {
    if (said) wish.write(on ? "on" : "off");
    if (on === now.on) return;
    if (!on) {
      tell({ on: false, reciting: false });
      if (!engine) return;
      to(engine.all.gain, 0, 0.6);
      hush(() => engine && !now.on && void engine.ctx.suspend());
      return;
    }
    try {
      engine ??= build();
    } catch {
      return;
    }
    void engine.ctx.resume();
    tell({ on: true, held: false });
    to(engine.all.gain, 1, 2);
    setGarden();
    clearTimeout(timer);
    ++turn;
    timer = window.setTimeout(recite, 900);
  },
  /** Into another place. The voice of the last one is let go of gently. */
  enter(next: Place) {
    if (next === place) return;
    place = next;
    at = 0;
    tell({ key: PLACES[next].ayahs[0], held: false, heard: 0 });
    if (!now.on) return;
    setGarden();
    hush(() => {
      timer = window.setTimeout(recite, 1300);
    });
  },
  /** Plays or stills the voice, and leaves nature as it is. It turns the sound on if it is off. */
  play() {
    if (!now.on) {
      this.set(true);
      return;
    }
    if (now.reciting) {
      tell({ held: true });
      hush();
      return;
    }
    tell({ held: false, heard: now.heard >= TIMES ? 0 : now.heard });
    ++turn;
    recite();
  },
  choose(voice: number) {
    if (voice === now.voice && now.reciting) return;
    tell({ voice, heard: 0, held: false });
    try {
      localStorage.setItem("quran-reciter", RECITERS[voice].id);
    } catch {}
    if (!now.on) this.set(true);
    else hush(recite);
  },
  /** How loud the voice is at this moment, from 0 to 1. */
  level() {
    if (!engine || !now.reciting) return (loud *= 0.9);
    engine.ear.getFloatTimeDomainData(engine.data);
    let sum = 0;
    for (const v of engine.data) sum += v * v;
    const got = Math.min(1, Math.sqrt(sum / engine.data.length) * 5.5);
    return (loud += (got - loud) * (got > loud ? 0.5 : 0.14));
  },
  /** How far along the ayah it is, from 0 to 1. */
  far() {
    const a = engine?.audio;
    return a && a.duration > 0 && now.reciting ? a.currentTime / a.duration : 0;
  },
  end() {
    clearTimeout(timer);
    ++turn;
    engine?.audio.pause();
    void engine?.ctx.close();
    engine = null;
    place = "palace";
    now = { ...START, voice: now.voice };
  },
};

export const useSound = () => useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => now, () => START);

/** Hears each section as it comes, and gives the page the voice as --voice. `open` is whether the page is shown yet. */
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
    const places = [...root.current!.querySelectorAll<HTMLElement>("[data-place]")];
    let soon = 0;
    const look = () => {
      const here = places.findLast((el) => el.getBoundingClientRect().top < window.innerHeight * 0.45) ?? places[0];
      setHere(here.dataset.place as Place);
      // One who only passes through hears nothing of it.
      clearTimeout(soon);
      soon = window.setTimeout(() => sound.enter(here.dataset.place as Place), 500);
    };
    look();
    window.addEventListener("scroll", look, { passive: true });
    // A browser lets a page be heard only once it has been pressed.
    // What turns the sound on and off itself is left to do so.
    const wake = (e?: Event) => (e?.target as Element | undefined)?.closest?.("[data-sound]") || sound.wake();
    // One who drew the circle in the film has done that already.
    if (navigator.userActivation?.hasBeenActive) wake();
    const asks = ["click", "keyup"] as const;
    asks.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    const hide = () => {
      if (!engine || !sound.now.on) return;
      if (document.hidden) {
        hush(() => void engine?.ctx.suspend());
      } else {
        void engine.ctx.resume();
        recite();
      }
    };
    document.addEventListener("visibilitychange", hide);
    const theme = new MutationObserver(() => engine && now.on && setGarden());
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      clearTimeout(soon);
      window.removeEventListener("scroll", look);
      asks.forEach((e) => window.removeEventListener(e, wake));
      document.removeEventListener("visibilitychange", hide);
      theme.disconnect();
    };
  }, [root, open]);

  useEffect(() => {
    if (!on) return;
    const el = root.current!;
    let frame = 0;
    const draw = () => {
      el.style.setProperty("--voice", sound.level().toFixed(3));
      el.style.setProperty("--far", sound.far().toFixed(4));
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      el.style.setProperty("--voice", "0");
    };
  }, [root, on]);

  return here;
}
