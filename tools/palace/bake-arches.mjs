/*
 * The same as bake.mjs for the hall of many arches, and for the school: node bake-arches.mjs <folder> <out>
 * <folder> holds day.png, night.png, near.u16 and deep.u16, all from the view in arches.ts or school.ts.
 */
import fs from "node:fs";
import { blur, far, fill, GRID, H, N, onGrid, out, reach, read, save, spread, W, webp } from "./lib.mjs";

const [near, deep] = [far("near"), far("deep")];
// The first line of columns on each side, as far as one can tell that it moves.
const front = Float32Array.from(near, (d, i) => (d && d < 22 * 256 && (!deep[i] || d <= deep[i]) ? 1 : 0));
const mask = blur(front, 1);
save("masks", W, H, Buffer.from(Float32Array.from({ length: N * 3 }, (_, k) => mask[(k / 3) | 0] * 255)));
webp("masks", "masks", ["-lossless", "-z", "9"]);
const known = Float32Array.from(spread(mask, 4), (v) => (v > 0.02 ? 0 : 1));
for (const t of ["day", "night"]) {
  save(`${t}-far`, W, H, Buffer.from(Uint8ClampedArray.from(fill(Float32Array.from(read(t)), 3, known, W, H))));
  webp(`${t}-far`, `${t}-far`, ["-q", "88"]);
  webp(t, t, ["-resize", "2560", "0", "-q", "80"]);
  webp(t, `${t}-small`, ["-resize", "1600", "0", "-q", "78"]);
}
const grid = new Uint16Array(GRID[0] * GRID[1] * 2);
onGrid(grid, 0, reach(Float32Array.from(deep, (d, i) => d || near[i])));
onGrid(grid, 1, reach(Float32Array.from(near, (d, i) => (front[i] ? d : 0))));
fs.writeFileSync(`${out}/depth.bin`, Buffer.from(grid.buffer));
