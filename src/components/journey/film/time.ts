/**
 * The journey is measured in windows of scrolling. Everything in it, the
 * camera, the light, the words over it, is worked out from how many have gone.
 */
export const HOLD = 9.2;
export const END = 14;
/** Where each part is best seen from, for the ruler. */
export const STATIONS = [
  { name: "The word", at: 0, stand: 2 },
  { name: "The pages", at: 3, stand: 4.4 },
  { name: "The night", at: 6.7, stand: 7.6 },
  { name: "The return", at: HOLD, stand: 11.05 },
  { name: "The city", at: 12, stand: END },
] as const;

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
