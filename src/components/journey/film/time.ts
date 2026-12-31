/**
 * The journey is measured in moments. Everything in it, the camera, the light,
 * the words over it, is worked out from how many have gone by.
 */
/** Where the lamps are all out, which waits for the first of them to be lit again. */
export const DOOR = 10.4;
/** Where the way up is lost in cloud, and the way down to the city begins. */
export const CLOUDS = 11.4;
export const END = 17.4;
/** Where the clouds open on the front page, which comes instead of the city there. */
export const PAGE = 12.6;
export const HOLDS: readonly number[] = [DOOR];
/** The city keeps a clock of its own, which is this far behind. */
export const BEHIND = 3.4;

/** The parts, for the ruler, and where each is best seen from. */
export const STATIONS = [
  { name: "The promise", at: 0, stand: 2.5 },
  { name: "The days", at: 4.2, stand: 6.1 },
  { name: "The forgetting", at: 7.4, stand: 8.5 },
  { name: "The answer", at: DOOR, stand: 12.1 },
  { name: "The city", at: 15.3, stand: END },
] as const;

/** Where a calm film stands still. It goes from one to the next as you scroll. */
export const STANDS = [0, 0.95, 2.5, 3.6, 4.55, 5.2, 5.78, 6.34, 6.86, 8.3, 9.1, 9.85, DOOR, 12.1, 13.1, 14.1, 15.2, END];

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
