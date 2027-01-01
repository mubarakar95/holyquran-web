import { useSyncExternalStore } from "react";
import { wish } from "@/components/landing/sound";
import { clamp, DOOR, DRAWN, FOLDED, PLACES } from "./film/time";
import { rateOf, type Loop, type Name, type Once } from "./fx";

/*
 * What is heard as the film goes on. Each place has its own air, which runs
 * over into the next one, and what happens is heard when it is come to: the
 * doors, the pages, the curtain, the screens, the glass, the lantern. It is on until the reader says
 * otherwise, and what they said is the same for the page that comes after it.
 */

/** How loud each is, at each moment of the film. */
const AIR: Record<Loop, [at: number, loud: number][]> = {
  wind: [[0, 0.3], [1, 0.1], [3.8, 0.1], [4.2, 0.26], [5.4, 0.22], [6, 0.34], [7.7, 0.3], [8.4, 0.34], [9.4, 0.12], [11.2, 0.12], [11.6, 0.26], [13.6, 0.18], [14.2, 0.5], [14.7, 0.95], [15.5, 0.6], [16.5, 0.24], [20.6, 0.2]],
  fountain: [[0.8, 0], [1.6, 0.14], [3.7, 0.18], [4.2, 0.52], [5.2, 0.45], [5.7, 0.1], [6.4, 0]],
  birds: [[0.9, 0], [2, 0.08], [3.7, 0.14], [4.2, 0.55], [5.2, 0.45], [5.9, 0.16], [7, 0], [15, 0], [16, 0.2], [18.6, 0.34], [20.6, 0.34]],
  crickets: [[0, 0.16], [0.9, 0], [11.2, 0], [11.8, 0.22], [13.7, 0.22], [14.3, 0]],
  room: [[0.6, 0], [1.3, 0.4], [3.8, 0.36], [4.2, 0], [5.4, 0], [5.8, 0.34], [8, 0.34], [8.5, 0.5], [9.4, 0.4], [9.8, 0]],
  lapping: [[11, 0], [11.6, 0.5], [13.9, 0.5], [14.4, 0], [17.6, 0], [18.8, 0.4], [20.6, 0.4]],
  sand: [[7.9, 0], [8.5, 0.34], [9.3, 0.3], [9.6, 0]],
  dread: [[8.5, 0], [9.2, 0.2], [9.7, 0.62], [10.7, 0.7], [11.15, 0.3], [11.4, 0]],
  murmur: [[9.55, 0], [9.9, 0.34], [10.45, 0.62], [10.6, 0.5], [10.72, 0]],
};
/** What is heard once, as the film goes past a moment. `back` is whether it is heard going back, too. */
const MARKS: { at: number; what: Once; loud: number; back?: true }[] = [
  { at: 1.86, what: "page", loud: 0.5 },
  { at: 2.16, what: "page", loud: 0.65 },
  { at: 2.34, what: "page", loud: 0.45 },
  { at: 3.3, what: "page", loud: 0.6 },
  { at: 3.55, what: "shut", loud: 0.7 },
  ...[PLACES.garden[0], PLACES.garden[1], PLACES.library[0], PLACES.red[0], PLACES.red[1]].map((at) => ({ at: at - 0.05, what: "gust" as const, loud: 0.5, back: true as const })),
  { at: DOOR + 0.02, what: "kindle", loud: 0.95 },
  { at: DOOR + 0.14, what: "kindle", loud: 0.4 },
  { at: DOOR + 0.24, what: "kindle", loud: 0.3 },
  { at: 14.25, what: "gust", loud: 0.7, back: true },
];
/** The heart in the red halls, by the clock that they are lit by. */
const BEAT = 1.15;
const LOUD = 0.72;

const listeners = new Set<() => void>();
let on = false;
/** It is to be heard, and the browser holds it back until the page is pressed. */
let waits = false;
const tell = (is: boolean, held = false) => {
  if (is === on && held === waits) return;
  [on, waits] = [is, held];
  listeners.forEach((f) => f());
};
export const useScore = () => useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => (on ? "on" : waits ? "waits" : "off"), () => "waits");

export function score() {
  const kept = new Map<Name, Float32Array<ArrayBuffer>[]>();
  const buffers = new Map<Name, AudioBuffer>();
  const loops = new Map<Loop, { gain: GainNode; loud: number }>();
  let engine: { ctx: AudioContext; all: GainNode; ear: AnalyserNode; data: Float32Array<ArrayBuffer> } | null = null;
  let [was, went, beats, loud, over] = [-1, -99, 0, 0, false];
  let [wanted, resting] = [false, false];
  let worker: Worker | null = null;
  try {
    worker = new Worker(new URL("./fx.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<{ name: Name; ears: Float32Array<ArrayBuffer>[] }>) => void kept.set(data.name, data.ears);
  } catch {
    // It is a silent film then.
  }

  const buffer = (name: Name) => {
    const [had, ears] = [buffers.get(name), kept.get(name)];
    if (had || !ears || !engine) return had;
    const made = engine.ctx.createBuffer(2, ears[0].length, rateOf(name));
    ears.forEach((x, i) => made.copyToChannel(x, i));
    kept.delete(name);
    buffers.set(name, made);
    return made;
  };
  const play = (name: Once, much: number, pace = 1) => {
    const what = on && engine?.ctx.state === "running" && buffer(name);
    if (!what || !engine) return;
    const [source, gain] = [engine.ctx.createBufferSource(), engine.ctx.createGain()];
    source.buffer = what;
    source.playbackRate.value = pace;
    gain.gain.value = much;
    source.connect(gain).connect(engine.all);
    source.start();
  };
  const level = (keys: [number, number][], t: number) => {
    const i = keys.findIndex(([at]) => at > t);
    if (i < 0) return keys[keys.length - 1][1];
    if (!i) return keys[0][1];
    const [[a, p], [b, q]] = [keys[i - 1], keys[i]];
    return p + ((q - p) * (t - a)) / (b - a);
  };
  const set = (is: boolean, said = true) => {
    if (over) return;
    if (said) wish.write(is ? "on" : "off");
    wanted = is;
    if (is && !engine) {
      try {
        const ctx = new AudioContext();
        // It counts as on only once it is heard: most browsers hold it back until the page is pressed.
        ctx.onstatechange = () => !over && !resting && tell(wanted && ctx.state === "running", wanted && ctx.state !== "running");
        const [all, ear] = [ctx.createGain(), ctx.createAnalyser()];
        all.gain.value = 0;
        // Loud things at once are held down, and not cut off.
        const hold = ctx.createDynamicsCompressor();
        hold.threshold.value = -12;
        hold.ratio.value = 5;
        ear.fftSize = 512;
        all.connect(hold).connect(ctx.destination);
        hold.connect(ear);
        engine = { ctx, all, ear, data: new Float32Array(ear.fftSize) };
      } catch {
        return;
      }
    }
    if (!engine) return;
    if (is) void engine.ctx.resume();
    engine.all.gain.setTargetAtTime(is ? LOUD : 0, engine.ctx.currentTime, 0.25);
    tell(is && engine.ctx.state === "running", is && engine.ctx.state !== "running");
  };

  return {
    set,
    /** Begins, if the reader has not asked for quiet. Before any press most browsers hold it back, and each press asks again. */
    wake() {
      if (!on && wish.read() !== "off") set(true, false);
    },
    doors: () => play("doors", 0.9),
    /** Follows the film. `struck` is how far what is in the gateway before you has gone, and `under` is whether something else is listened to. */
    step(t: number, time: number, struck: number, calm: boolean, under: boolean) {
      const by = was < 0 ? 0 : t - was;
      const [from, glass] = [was, went];
      [was, went] = [t, struck];
      if (!on || !engine) return;
      const { ctx, all } = engine;
      for (const [name, keys] of Object.entries(AIR) as [Loop, [number, number][]][]) {
        const want = level(keys, t);
        let one = loops.get(name);
        if (!one) {
          const what = want > 0 && buffer(name);
          if (!what) continue;
          const [source, gain] = [ctx.createBufferSource(), ctx.createGain()];
          source.buffer = what;
          source.loop = true;
          gain.gain.value = 0;
          source.connect(gain).connect(all);
          source.start();
          loops.set(name, (one = { gain, loud: -1 }));
        }
        if (Math.abs(want - one.loud) < 0.004) continue;
        one.loud = want;
        one.gain.gain.setTargetAtTime(want, ctx.currentTime, 0.18);
      }
      const goal = under ? 0.12 : LOUD;
      if (Math.abs(goal - loud) > 0.01) {
        loud = goal;
        all.gain.setTargetAtTime(goal, ctx.currentTime, 0.3);
      }
      const beat = Math.floor(time * BEAT);
      if (beat !== beats && t > 9.6 && t < 11) play("beat", 0.75 * clamp((t - 9.6) * 3) * clamp((11 - t) * 4));
      beats = beat;
      // One who jumps has not gone through what is between, and a calm film has nothing that breaks.
      if (!by || Math.abs(by) > 0.35 || calm) return;
      for (const m of MARKS) if ((from < m.at && t >= m.at) || (m.back && from >= m.at && t < m.at)) play(m.what, m.loud, 0.94 + ((m.at * 7.3) % 0.12));
      if (by > 0 && glass > -90 && struck > -90) {
        // Each gateway opens in its own way.
        if (t < PLACES.garden[1] + 0.1) {
          if (glass < DRAWN[0] && struck >= DRAWN[0]) play("drape", 0.8);
        } else if (t < PLACES.library[1] + 0.1) {
          if (glass < FOLDED[0] && struck >= FOLDED[0]) play("screen", 0.8);
        } else {
          if (glass < -2.3 && struck >= -2.3) play("crack", 0.42);
          if (glass < -1 && struck >= -1) play("crack", 0.6, 1.12);
          if (glass < 0 && struck >= 0) play("shatter", 0.95, 0.94 + (t % 1) * 0.1);
        }
      }
    },
    /** How loud it is at this moment, from 0 to 1. */
    level() {
      if (!on || !engine) return 0;
      engine.ear.getFloatTimeDomainData(engine.data);
      let sum = 0;
      for (const v of engine.data) sum += v * v;
      return Math.min(1, Math.sqrt(sum / engine.data.length) * 7);
    },
    rest(is: boolean) {
      if (!wanted || !engine) return;
      resting = is;
      void (is ? engine.ctx.suspend() : engine.ctx.resume());
    },
    /** Goes, slowly enough for what comes after it to come up meanwhile. */
    end(slow = 1.6) {
      if (over) return;
      over = true;
      worker?.terminate();
      tell(false);
      if (!engine) return;
      const { ctx, all } = engine;
      all.gain.cancelScheduledValues(ctx.currentTime);
      all.gain.setTargetAtTime(0, ctx.currentTime, slow / 4);
      setTimeout(() => void ctx.close(), slow * 1400);
    },
  };
}
export type Score = ReturnType<typeof score>;
