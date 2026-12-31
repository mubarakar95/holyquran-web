/*
 * The sounds of the garden: wind, a fountain, still water, birds, crickets and
 * the quiet of a hall. They are worked out here rather than recorded, each as
 * a loop without a seam.
 */

export type Kind = "wind" | "fountain" | "lapping" | "birds" | "crickets" | "room";
const TAU = Math.PI * 2;
/** How long each loop is, in seconds. None goes evenly into another, so together they do not repeat. */
const LONG: Record<Kind, number> = { wind: 17, fountain: 11, lapping: 13, birds: 29, crickets: 9, room: 7 };

/** The same numbers each time, from 0 to 1. */
export function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Noise with less in it the higher it goes, whose end meets its beginning. */
export function soft(n: number, roll: () => number) {
  const over = 8192;
  const raw = new Float32Array(n + over);
  let [a, b, c] = [0, 0, 0];
  for (let i = 0; i < raw.length; i++) {
    const w = roll() * 2 - 1;
    a = 0.997 * a + w * 0.0297;
    b = 0.963 * b + w * 0.074;
    c = 0.57 * c + w * 0.21;
    raw[i] = (a * 3 + b + c) * 0.5;
  }
  for (let i = 0; i < over; i++) {
    const k = i / over;
    raw[i] = raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k);
  }
  return raw.subarray(0, n);
}

/** Lets through what is lower than `hz`, going round twice so that the loop still closes. */
export function low(x: Float32Array, hz: number, rate: number) {
  const k = 1 - Math.exp((-TAU * hz) / rate);
  let y = 0;
  for (let turn = 0; turn < 2; turn++)
    for (let i = 0; i < x.length; i++) {
      y += (x[i] - y) * k;
      if (turn) x[i] = y;
    }
  return x;
}

/** Adds a note to a loop, going round its end. `pitch` and `loud` are told how far along it is, from 0 to 1. */
export function note(x: Float32Array, rate: number, at: number, long: number, pitch: (k: number) => number, loud: (k: number) => number) {
  const many = Math.floor(long * rate);
  const from = Math.floor(at * rate);
  let turn = 0;
  for (let i = 0; i < many; i++) {
    const k = i / many;
    turn += (TAU * pitch(k)) / rate;
    x[(from + i) % x.length] += Math.sin(turn) * loud(k);
  }
}

function side(kind: Kind, rate: number, ear: number): Float32Array {
  const n = LONG[kind] * rate;
  // What is heard now and then is in both ears, and the air is a little different in each.
  const [air, roll] = [dice(kind.length * 977 + ear * 31), dice(kind.length * 71)];
  const wave = (i: number, turns: number, shift = 0) => 0.5 + 0.5 * Math.sin((i / n) * TAU * turns + shift);
  if (kind === "wind") {
    const [deep, thin] = [low(soft(n, air), 420, rate), soft(n, air)];
    for (let i = 0; i < n; i++) deep[i] = deep[i] * (0.35 + 0.65 * wave(i, 2, ear * 0.6) * (0.5 + 0.5 * wave(i, 5))) * 1.7 + thin[i] * 0.05 * wave(i, 3, 2);
    return deep;
  }
  if (kind === "room") return low(soft(n, air), 190, rate);
  if (kind === "fountain" || kind === "lapping") {
    const still = kind === "lapping";
    const x = low(soft(n, air), still ? 700 : 5200, rate);
    const under = low(x.slice(), still ? 130 : 700, rate);
    for (let i = 0; i < n; i++) x[i] = (x[i] - under[i]) * (still ? 0.2 + 1.1 * (wave(i, 4) * wave(i, 7, 1)) ** 1.5 : 0.34);
    // Drops, each a small bubble that rings higher as it closes.
    for (let i = 0, all = LONG[kind] * (still ? 2.2 : 34); i < all; i++) {
      const [at, hz, much, place] = [roll() * LONG[kind], 380 + roll() ** 2 * (still ? 700 : 1700), roll() ** 2, roll()];
      note(x, rate, at, 0.03 + roll() * 0.06, (k) => hz * (1 + k * 0.5), (k) => much * (still ? 0.16 : 0.1) * (ear ? place : 1 - place) * Math.min(1, k * 14) * (1 - k) ** 2);
    }
    return x;
  }
  const x = new Float32Array(n);
  if (kind === "crickets") {
    for (const [hz, gap, place, much] of [[4180, 0.9, 0.25, 0.09], [4620, 1.125, 0.8, 0.06], [3890, 1.5, 0.55, 0.04]])
      for (let t = gap * place; t < LONG.crickets; t += gap)
        for (let p = 0; p < 4; p++) note(x, rate, t + p * 0.045, 0.034, () => hz, (k) => much * (ear ? place : 1 - place) * Math.sin(k * Math.PI) ** 2);
    return x;
  }
  // Birds: a few that sing now and then, each with its own phrase, some of them far off.
  for (let bird = 0; bird < 13; bird++) {
    let at = roll() * LONG.birds;
    const [hz, place, much, way, notes] = [2300 + roll() * 2300, roll(), 0.03 + roll() ** 2 * 0.12, roll() - 0.35, 2 + Math.floor(roll() * 5)];
    for (let i = 0; i < notes; i++) {
      const [long, up, shake] = [0.06 + roll() * 0.13, way * (0.5 + roll()) * 0.5, roll() * 0.03];
      note(x, rate, at, long, (k) => hz * (1 + up * k + shake * Math.sin(k * 34) + 0.08 * Math.sin(k * Math.PI)), (k) => much * (ear ? place : 1 - place) * Math.sin(k * Math.PI) ** 1.4);
      at += long + 0.03 + roll() * 0.09;
    }
  }
  return x;
}

/** One of the sounds, for each ear, and all of them as loud as one another. How loud each is in a place is told there. */
export function loop(kind: Kind, rate: number) {
  const ears = [0, 1].map((ear) => side(kind, rate, ear));
  const most = Math.max(...ears.map((x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
  return ears.map((x) => x.map((v) => (v / most) * 0.7) as Float32Array<ArrayBuffer>);
}
export function nature(ctx: BaseAudioContext, kind: Kind) {
  const buffer = ctx.createBuffer(2, LONG[kind] * ctx.sampleRate, ctx.sampleRate);
  loop(kind, ctx.sampleRate).forEach((x, ear) => buffer.copyToChannel(x, ear));
  return buffer;
}

/** How a place answers a voice: for how long, in seconds, and how bright it still is then. */
export function echo(ctx: BaseAudioContext, long: number, bright: number) {
  const n = Math.floor(long * ctx.sampleRate);
  const buffer = ctx.createBuffer(2, n, ctx.sampleRate);
  for (const ear of [0, 1]) {
    const roll = dice(401 + ear * 17);
    const x = new Float32Array(n);
    let y = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      y += (roll() * 2 - 1 - y) * (bright * (1 - k * 0.8));
      // It comes a moment after the voice, so that the words stay clear.
      x[i] = i < ctx.sampleRate * 0.022 ? 0 : y * (1 - k) ** 2 * Math.exp(-k * 4.2);
    }
    buffer.copyToChannel(x, ear);
  }
  return buffer;
}
