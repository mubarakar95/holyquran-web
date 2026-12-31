/*
 * The same as bake.mjs for the hall: node bake-hall.mjs <folder> <out>
 * <folder> holds day.png, night.png and hall.u16, all from the view in hall.ts.
 */
import fs from "node:fs";
import { blur, far, fill, from, GRID, H, N, onGrid, out, reach, read, save, spread, step, W, webp } from "./lib.mjs";

const depth = far("hall");
const stone = Float32Array.from(depth, (d) => (d ? 1 : 0));
const night = read("night");
const lit = new Float32Array(N);
// The lanterns, which are only lit at night, hang from the arches.
for (let i = 0; i < N; i++) if (!stone[i] && i > N * 0.46 && i < N * 0.62) lit[i] = step(20, 60, night[i * 3] - night[i * 3 + 2]) * step(110, 150, night[i * 3]);
const [byDay, byNight] = [stone, spread(lit, 4).map((v, i) => Math.max(stone[i], v))].map((m) => blur(m, 1));
// Red is where the hall is by day, and green by night.
save("masks", W, H, Buffer.from(Float32Array.from({ length: N * 3 }, (_, k) => [byDay, byNight, byDay][k % 3][(k / 3) | 0] * 255)));
webp("masks", "masks", ["-lossless", "-z", "9"]);
const known = Float32Array.from(spread(byNight, 5), (v) => (v > 0.02 ? 0 : 1));
for (const t of ["day", "night"]) {
  save(`${t}-far`, W, H, Buffer.from(Uint8ClampedArray.from(fill(Float32Array.from(read(t)), 3, known, W, H))));
  webp(`${t}-far`, `${t}-far`, ["-q", "84"]);
  webp(t, t, ["-resize", "2560", "0", "-q", "80"]);
  webp(t, `${t}-small`, ["-resize", "1600", "0", "-q", "78"]);
}
const grid = new Uint16Array(GRID[0] * GRID[1]);
onGrid(grid, 0, reach(Float32Array.from(depth)));
fs.writeFileSync(`${out}/depth.bin`, Buffer.from(grid.buffer));
