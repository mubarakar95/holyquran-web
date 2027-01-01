/**
 * The journey is measured in moments. Everything in it, the camera, the light,
 * the words over it, is worked out from how many have gone by.
 */
/** Where the lamps are all out, which waits for the first of them to be lit again. */
export const DOOR = 13.6;
/** Where the way up is lost in cloud, and the way down to the city begins. */
export const CLOUDS = 14.6;
export const END = 20.6;
/** Where the clouds open on the front page, which comes instead of the city there. */
export const PAGE = 15.8;
export const HOLDS: readonly number[] = [DOOR];
/** The city keeps a clock of its own, which is this far behind. */
export const BEHIND = 6.6;

/** When you come into each place on the way, and out of it. Before, between and after them there is the palace. */
export const PLACES = { garden: [4.1, 5.5], library: [8.3, 9.5], red: [9.5, 11.3] } as const;
/** From where until where the curtain is drawn and the screens are folded, in metres. The mushaf is in the gateway at 3.5. */
export const DRAWN = [-7, 1.9] as const;
export const FOLDED = [-8, 1] as const;
/** The palace keeps a clock of its own, which stands still while you are elsewhere. */
export function palace(t: number) {
  const keys = [[0, 0], [4.1, 4.1], [4.9, 4.12], [5.5, 4.16], [8.3, 7], [8.301, 7.95], [10.8, 7.98], [11.3, 8.1], [END, END - 3.2]];
  const i = Math.max(1, keys.findIndex(([at]) => at > t) >= 0 ? keys.findIndex(([at]) => at > t) : keys.length - 1);
  const [[a, from], [b, to]] = [keys[i - 1], keys[i]];
  return from + ((to - from) * (t - a)) / (b - a);
}

/** The parts, for the ruler, and where each is best seen from. */
export const STATIONS = [
  { name: "The promise", at: 0, stand: 2.8 },
  { name: "The days", at: 4.1, stand: 7.4 },
  { name: "The forgetting", at: 8.3, stand: 10.4 },
  { name: "The answer", at: DOOR, stand: 15.3 },
  { name: "The city", at: 18.5, stand: END },
] as const;

/** Where a calm film stands still. It goes from one to the next as you scroll. */
export const STANDS = [0, 0.95, 1.85, 2.85, 3.62, 4.65, 5.85, 6.5, 7.1, 7.7, 8.75, 9.95, 10.45, 12, 12.95, DOOR, 15.3, 16.3, 17.3, 18.4, END];

export const clamp = (n: number, from = 0, to = 1) => Math.min(to, Math.max(from, n));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** From 0 to 1 as t goes from a to b, slow at both ends. */
export const ease = (a: number, b: number, t: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
/** Up from a to b, held, and down again from c to d. */
export const between = (a: number, b: number, c: number, d: number, t: number) => ease(a, b, t) * (1 - ease(c, d, t));

/** A number from 0 to 1 that is always the same for the same place. */
export const some = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** A smooth line through numbers that are each set at a moment. */
export function through(keys: readonly (readonly [at: number, value: number])[], t: number) {
  let i = keys.findIndex(([at]) => at > t);
  if (i < 0) return keys[keys.length - 1][1];
  i = Math.max(1, i);
  const [p, a, b, n] = [keys[Math.max(0, i - 2)], keys[i - 1], keys[i], keys[Math.min(keys.length - 1, i + 1)]];
  const long = b[0] - a[0];
  const x = clamp((t - a[0]) / long);
  // A curve through every key, that leaves each one the way it came.
  const ma = a === p ? 0 : ((b[1] - p[1]) / (b[0] - p[0])) * long;
  const mb = b === n ? 0 : ((n[1] - a[1]) / (n[0] - a[0])) * long;
  const [x2, x3] = [x * x, x * x * x];
  return (2 * x3 - 3 * x2 + 1) * a[1] + (x3 - 2 * x2 + x) * ma + (3 * x2 - 2 * x3) * b[1] + (x3 - x2) * mb;
}
