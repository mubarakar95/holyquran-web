/*
 * The same as bake-court.mjs for the open terrace: node bake-terrace.mjs <folder> <out>
 * <folder> holds day.png, night.png, stone.u16 and plants.u16, all from the view in terrace.ts.
 */
import fs from "node:fs";
import { blur, far, fill, GRID, H, N, onGrid, out, reach, read, save, spread, step, W, webp } from "./lib.mjs";

const [terrace, plants] = [far("stone"), far("plants")];
const day = read("day");
const bright = (i) => (day[i * 3] + day[i * 3 + 1] + day[i * 3 + 2]) / 3;
const leaves = spread(Float32Array.from(plants, (d) => (d ? 1 : 0)), 5);
// Nothing but the floor is low in the picture. A leaf is dark before the sky.
const stone = Float32Array.from(terrace, (d, i) => (d || (i / W | 0) / H > 0.722 ? 1 : leaves[i] ? step(172, 128, bright(i)) : 0));
const mask = blur(stone, 1);
save("masks", W, H, Buffer.from(Float32Array.from({ length: N * 3 }, (_, k) => mask[(k / 3) | 0] * 255)));
webp("masks", "masks", ["-lossless", "-z", "9"]);
// What is behind the rail is taken from the clouds over it.
const known = Float32Array.from(spread(mask, 5), (v, i) => (v > 0.02 || i / N > 0.655 ? 0 : 1));
for (const t of ["day", "night"]) {
  save(`${t}-far`, W, H, Buffer.from(Uint8ClampedArray.from(fill(Float32Array.from(read(t)), 3, known, W, H))));
  webp(`${t}-far`, `${t}-far`, ["-q", "88"]);
  webp(t, t, ["-resize", "2560", "0", "-q", "80"]);
  webp(t, `${t}-small`, ["-resize", "1600", "0", "-q", "78"]);
}
// The trees stand before the stone, and whatever is not there is as far off as what is next to it.
const near = reach(Float32Array.from(terrace));
const wood = reach(Float32Array.from(plants));
const close = spread(Float32Array.from(plants, (d) => (d ? 1 : 0)), 5);
for (let i = 0; i < N; i++) if (close[i]) near[i] = Math.min(near[i] || Infinity, wood[i]);
const grid = new Uint16Array(GRID[0] * GRID[1]);
onGrid(grid, 0, near);
fs.writeFileSync(`${out}/depth.bin`, Buffer.from(grid.buffer));
