/*
 * The same as bake.mjs for the lake: node bake-lake.mjs <folder> <out>
 * <folder> holds night.png, near.u16 and far.u16, all from the view in lake.ts.
 */
import fs from "node:fs";
import { blur, far, fill, from, GRID, H, N, onGrid, out, reach, read, run, save, spread, W, webp } from "./lib.mjs";

const [near, shore] = [far("near"), far("far")];
const mask = blur(spread(Float32Array.from(near, (d) => (d ? 1 : 0)), 1), 1);
save("masks", W, H, Buffer.from(Float32Array.from({ length: N * 3 }, (_, k) => mask[(k / 3) | 0] * 255)));
webp("masks", "masks", ["-lossless", "-z", "9"]);
const known = Float32Array.from(spread(mask, 4), (v) => (v > 0.02 ? 0 : 1));
save("night-far", W, H, Buffer.from(Uint8ClampedArray.from(fill(Float32Array.from(read("night")), 3, known, W, H))));
// The palace itself is on the far sheet, so only what the pavilions hid is made up, and the rest is the picture as it was.
const png = (name) => ["-i", `${from}/${name}.png`];
run([...png("night"), ...png("night-far"), ...png("masks"), "-filter_complex", "[0]scale=2560:1440[a];[2]scale=2560:1440,format=gray,lut=y='gt(val,3)*255',dilation,dilation,gblur=3[m];[1]scale=2560:1440[b];[b][m]alphamerge[c];[a][c]overlay=format=gbrp", "-frames:v", "1", `${from}/night-behind.png`]);
webp("night-behind", "night-far", ["-q", "84"]);
webp("night", "night", ["-resize", "2560", "0", "-q", "80"]);
webp("night", "night-small", ["-resize", "1600", "0", "-q", "78"]);
const grid = new Uint16Array(GRID[0] * GRID[1] * 2);
// The sky is as far off as the palace before it, so that nothing is drawn out between them.
onGrid(grid, 0, reach(Float32Array.from(shore, (d, i) => (i / N > 0.817 ? d : 76 * 256))));
onGrid(grid, 1, reach(Float32Array.from(near)));
fs.writeFileSync(`${out}/depth.bin`, Buffer.from(grid.buffer));
