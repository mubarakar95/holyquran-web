/*
 * Cuts the pictures of the palace into layers for the landing page.
 *
 *   node bake.mjs <folder> <out>
 *
 * <folder> holds day.png and night.png, made from the render of shape.ts, and
 * day-open.png and night-open.png, the same without what stands in front. It
 * also holds how far off each part is, as rendered from the same place:
 * palace.u16, middle.u16 and gate.u16, 1360 by 765, in 256ths.
 */
import fs from "node:fs";
import { blur, clamp, far, fill, from, GRID, H, N, onGrid, out, reach, read, run, save, spread, step, W, webp } from "./lib.mjs";

const pictures = Object.fromEntries(["day", "day-open", "night", "night-open"].map((n) => [n, read(n)]));
const depth = Object.fromEntries(["palace", "middle", "gate"].map((n) => [n, far(n)]));
const solid = (name) => Float32Array.from(depth[name], (d) => (d ? 1 : 0));

// What is in the picture and not in the open one stands in front.
const differs = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const [a, b] = [pictures.day, pictures["day-open"]];
  differs[i] = Math.hypot(a[i * 3] - b[i * 3], a[i * 3 + 1] - b[i * 3 + 1], a[i * 3 + 2] - b[i * 3 + 2]);
}
const g = solid("gate");
const [gIn, gOut] = [spread(g, 3, false), spread(g, 4)];
const gate = Float32Array.from(g, (_, i) => Math.max(gIn[i], gOut[i] * step(14, 40, differs[i])));

const m = solid("middle");
const [close, wide] = [spread(m, 4), spread(m, 26)];
const might = new Float32Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  const [u, v] = [Math.min(x, W - 1 - x) / W, y / H];
  // The beds of roses go down to the bottom of the picture, with a kerb along them.
  const bed = v > 0.74 && u < (v < 0.885 ? 0.24 + (v - 0.78) * 0.6 : 0.31 - (v - 0.885) * 0.65);
  const leaves = v < 0.7 && u < 0.4;
  might[i] = bed ? 1 : leaves ? wide[i] : close[i];
}
let middle = Float32Array.from(might, (k, i) => k * step(10, 34, differs[i]) * (1 - gIn[i]));
// Small gaps in the stone and the leaves are only where the two are of one colour.
middle = spread(spread(middle, 3), 3, false).map((v, i) => Math.max(v, middle[i]));
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (y / H > 0.7 || (x / W > 0.4 && x / W < 0.6)) {
  const i = y * W + x;
  if (m[i] && spreadOne(m, x, y, 4)) middle[i] = Math.max(middle[i], 1 - gIn[i]);
}
function spreadOne(mask, x, y, r) {
  return mask[y * W + Math.max(0, x - r)] && mask[y * W + Math.min(W - 1, x + r)] && mask[Math.max(0, y - r) * W + x] && mask[Math.min(H - 1, y + r) * W + x];
}

const palace = solid("palace");
const lit = new Float32Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  if (y / H > 0.838) palace[i] = 1;
  // The lanterns, which are only lit at night, hang from the arches.
  const p = pictures["night-open"];
  if (!palace[i] && y / H > 0.44 && y / H < 0.6 && x / W > 0.2 && x / W < 0.8) lit[i] = step(50, 90, p[i * 3] - p[i * 3 + 2]) * step(150, 190, p[i * 3]);
}

spread(lit, 5).forEach((v, i) => (palace[i] = Math.max(palace[i], v)));

const masks = [blur(palace, 1), blur(middle, 1), blur(gate, 1)];
save("masks", W, H, Buffer.from(Float32Array.from({ length: N * 3 }, (_, k) => masks[k % 3][(k / 3) | 0] * 255)));
webp("masks", "masks", ["-lossless", "-z", "9"]);

const front = blur(spread(Float32Array.from(gate, (v, i) => Math.max(v, middle[i])), 7), 4);
const known = Float32Array.from(spread(palace, 6), (v) => (v > 0.02 ? 0 : 1));
for (const t of ["day", "night"]) {
  const [a, b] = [pictures[t], pictures[`${t}-open`]];
  // The sky and the clouds, with nothing standing before them.
  const sky = fill(Float32Array.from(b), 3, known, W, H);
  save(`${t}-far`, W, H, Buffer.from(Uint8ClampedArray.from(sky)));
  webp(`${t}-far`, `${t}-far`, ["-q", "84"]);
  // The palace, as it is in the picture, but for what is behind something there.
  const big = [2720, 1530];
  const full = (n) => run(["-i", `${from}/${n}.png`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  const [A, B] = [full(t), full(`${t}-open`)];
  for (let y = 0; y < big[1]; y++) for (let x = 0; x < big[0]; x++) {
    const k = clamp(front[(y >> 1) * W + (x >> 1)]);
    const i = (y * big[0] + x) * 3;
    for (let c = 0; c < 3; c++) B[i + c] = A[i + c] + (B[i + c] - A[i + c]) * k;
  }
  save(`${t}-palace`, ...big, B);
  for (const [name, wide_, q] of [["", "2560", "82"], ["-small", "1600", "78"]]) {
    webp(`${t}-palace`, `${t}-palace${name}`, ["-resize", wide_, "0", "-q", q]);
    webp(t, `${t}-front${name}`, ["-resize", wide_, "0", "-q", q]);
  }
}

// How far off everything is, on a grid, going on past the edge of each part.
const [gw, gh] = GRID;
const grid = new Uint16Array(gw * gh * 3);
const [EY, DOWN, HALF] = [2.7, Math.atan2(3.35 - 2.7, 17), Math.tan((20 * Math.PI) / 180)];
["palace", "middle", "gate"].forEach((name, layer) => {
  const d = Float32Array.from(depth[name]);
  if (name === "palace") for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!d[y * W + x] && y / H > 0.8) {
    // The floor goes on to the edges.
    const up = (1 - (2 * (y + 0.5)) / H) * HALF;
    const drop = up * Math.cos(DOWN) + Math.sin(DOWN);
    d[y * W + x] = (-(EY + 0.2) / drop) * 256;
  }
  onGrid(grid, layer, reach(d));
});
fs.writeFileSync(`${out}/depth.bin`, Buffer.from(grid.buffer));
