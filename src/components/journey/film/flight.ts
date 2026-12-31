import { between, clamp, ease, END, lerp, PLACES, through } from "./time";
import type { Moment } from "./way";

/*
 * The one flight through all of the places. How far it has come never stops or
 * jumps, and every place is a stretch of it, so an arch between two of them
 * stands where it stands and is gone through at the speed that you have.
 */

/** How far the doors are left behind at each moment, in metres. Before them it is less than nothing. */
const FAR = [[1.3, -3], [1.9, -0.6], [3.2, 2.6], [3.6, 5.2], [4.1, 11.02], [4.8, 17.6], [5.5, 25], [6.1, 42], [6.9, 75], [7.7, 108], [8.3, 125], [8.9, 132.5], [9.5, 139], [10.2, 144.5], [10.9, 152], [11.3, 158], [11.8, 165], [12.8, 175], [13.6, 178.6], [14.4, 182], [15.2, 190], [15.8, 194], [END, 196]] as const;
const HIGH = [[0, 3.44], [1.3, 3.2], [3.2, 4.4], [3.6, 4.4], [4.1, 3.3], [4.8, 2.8], [5.5, 3], [6.5, 3.2], [8.3, 3], [8.9, 2.6], [9.5, 2.9], [10.3, 2.5], [11.3, 3.1], [11.9, 3.7], [12.8, 2.9], [13.6, 1.35], [14.1, 2.6], [14.6, 19], [15.1, 43], [15.5, 51], [15.8, 52]] as const;
/** Where each place begins, on the way. */
export const STARTS = { garden: 11.02, gallery: 25, library: 125, red: 139, lake: 158 } as const;
/** The table of the stand, and how its mushaf is seen: from how near, and looking how far down. */
export const REHAL = { z: -5.4, big: 1.55 };
const NEAR = [[1, 8.4], [1.5, 5.4], [1.9, 3.7], [2.4, 2.75], [3.15, 2.3], [3.5, 2.7]] as const;
const TIP = [[1, 0.06], [1.5, 0.3], [1.9, 0.56], [2.4, 0.9], [3.1, 0.98], [3.75, 0.42]] as const;

/** `start` is how far off it begins, and `low` how high the mushaf lies. */
export function fly(t: number, { time, x, y, calm }: Moment, aspect: number, start: number, low: number) {
  const slim = clamp((1.5 - aspect) / 1.05);
  const live = calm ? 0 : 1;
  const fast = between(5.3, 6.1, 7.6, 8.5, t);
  const press = between(9.95, 10.4, 10.6, 10.95, t);
  // It leans forward a little at every arch.
  const rush = [PLACES.garden[0], PLACES.garden[1], PLACES.library[0], PLACES.red[0], PLACES.red[1]].reduce((n, at) => Math.max(n, between(at - 0.55, at, at, at + 0.75, t)), 0);
  const fov = lerp(50, 57, slim * ease(1, 1.6, t)) + Math.max(fast * 7, rush * 9);
  const rise = between(14.15, 14.5, 14.75, 15.35, t);
  const over = between(1, 1.75, 3.15, 3.85, t);
  const tip = through(TIP, t);
  const near = through(NEAR, t) * lerp(1, 1.95, slim);
  // Over the table it is as far as it stands from it.
  const far = lerp(through([[0, -start], [0.45, -start * 0.86], ...FAR], t), -(REHAL.z + near * Math.cos(tip)), over);
  return {
    far, fov, over, near, slim, fast, press,
    x: lerp(x * 0.4, x * 0.22, over) + Math.sin(time * 0.31) * 0.05 * live + Math.sin(time * 7.3) * 0.01 * press * live,
    y: lerp(through(HIGH, t) + ease(14.9, 15.5, t) * clamp(aspect - 1.7) * 1.3 - y * 0.17 + Math.sin(time * 0.43) * 0.04 * live, low + near * Math.sin(tip), over),
    turn: [-tip * over + rise * 0.4 + ease(13.6, 14.1, t) * 0.03 + 0.02 * between(3.8, 4.2, 10.8, 11.4, t) - y * 0.012, -x * 0.035, -x * 0.012 + Math.sin(t * 2.1) * 0.014 * fast + Math.sin(time * 0.6) * 0.028 * press * live] as const,
  };
}
export type Pose = ReturnType<typeof fly>;

/** Where the mushaf is as you look ahead, until you come to the lake: how far off, how high and how large. */
const AWAY = [[3.2, 4.2], [3.6, 4.4], [4.1, 4.9], [4.8, 6], [5.5, 6.6], [6.5, 8], [8.3, 8], [8.8, 9.6], [9.4, 17], [9.9, 25], [10.8, 26], [11.3, 28], [12, 32]] as const;
/** Before the red halls it is low enough to go through the gate without touching the stone. */
const UP = [[3.2, 0], [4.1, 0.1], [4.6, -0.2], [5.2, -0.1], [5.8, 1.8], [7.8, 1.8], [8.3, 2.1], [8.8, 2.1], [9.08, 2.3], [9.4, 4.1], [9.9, 5.4], [10.8, 5], [11.3, 3.6], [12, 3.4]] as const;
const LARGE = [[3.2, 1.55], [4.1, 1.45], [8.3, 1.45], [9.4, 1.5], [9.9, 1.7], [10.8, 1.75], [11.3, 2.3], [12, 2.9]] as const;
export const ahead = (t: number) => ({ away: through(AWAY, t), up: through(UP, t), large: through(LARGE, t) });
