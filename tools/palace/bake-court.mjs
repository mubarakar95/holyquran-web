/*
 * The same as bake-hall.mjs for the water court: node bake-court.mjs <folder> <out>
 * <folder> holds day.png, night.png, court.u16 and trees.u16, all from the view in court.ts.
 * The water is not cut out, as the page draws its own over it.
 */
import fs from "node:fs";
import { blur, far, fill, from, GRID, H, N, onGrid, out, reach, read, save, spread, step, W, webp } from "./lib.mjs";

const [court, trees] = [far("court"), far("trees")];
const [day, night] = [read("day"), read("night")];
const bright = (p, i) => (p[i * 3] + p[i * 3 + 1] + p[i * 3 + 2]) / 3;
const leaves = spread(Float32Array.from(trees, (d) => (d ? 1 : 0)), 12);
const stone = new Float32Array(N);
const lit = new Float32Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  // Nothing but stone and water is low in the picture.
  stone[i] = court[i] || y / H > 0.634 ? 1 : 0;
  // A leaf is dark before the sky.
  if (!stone[i] && leaves[i]) stone[i] = step(170, 120, bright(day, i));
  // The lanterns in the small arches, which are only there at night.
  const side = Math.abs(x / W - 0.5);
  if (!stone[i] && side > 0.14 && y / H > 0.46 && y / H < 0.58) lit[i] = step(10, 50, night[i * 3] - night[i * 3 + 2]) * step(90, 140, night[i * 3]);
}
const [byDay, byNight] = [stone, spread(lit, 4).map((v, i) => Math.max(stone[i], v))].map((m) => blur(m, 1));
// Red is where the court is by day, and green by night.
save("masks", W, H, Buffer.from(Float32Array.from({ length: N * 3 }, (_, k) => [byDay, byNight, byDay][k % 3][(k / 3) | 0] * 255)));
webp("masks", "masks", ["-lossless", "-z", "9"]);
const known = Float32Array.from(spread(byNight, 4), (v) => (v > 0.02 ? 0 : 1));
for (const t of ["day", "night"]) {
  save(`${t}-far`, W, H, Buffer.from(Uint8ClampedArray.from(fill(Float32Array.from(read(t)), 3, known, W, H))));
  webp(`${t}-far`, `${t}-far`, ["-q", "86"]);
  webp(t, t, ["-resize", "2560", "0", "-q", "80"]);
  webp(t, `${t}-small`, ["-resize", "1600", "0", "-q", "78"]);
}
// The trees stand before the stone, and whatever is not there is as far off as what is next to it.
const near = reach(Float32Array.from(court));
const wood = reach(Float32Array.from(trees));
const close = spread(Float32Array.from(trees, (d) => (d ? 1 : 0)), 5);
for (let i = 0; i < N; i++) if (close[i]) near[i] = Math.min(near[i] || Infinity, wood[i]);
const grid = new Uint16Array(GRID[0] * GRID[1]);
onGrid(grid, 0, near);
fs.writeFileSync(`${out}/depth.bin`, Buffer.from(grid.buffer));
