/* What bake.mjs and bake-hall.mjs cut the pictures up with. */
import { execFileSync } from "node:child_process";
import fs from "node:fs";

export const [from, out] = process.argv.slice(2);
export const [W, H] = [1360, 765];
export const N = W * H;
export const GRID = [192, 108];
export const run = (args, input) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { input, maxBuffer: 1e9 });
export const read = (name) => run(["-i", `${from}/${name}.png`, "-vf", `scale=${W}:${H}:flags=area`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
export const save = (name, w, h, data) => {
  run(["-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${w}x${h}`, "-i", "-", `${from}/${name}.png`], data);
};
export const webp = (name, to, args) => execFileSync("cwebp", ["-quiet", "-mt", "-m", "6", ...args, `${from}/${name}.png`, "-o", `${out}/${to}.webp`]);
export const far = (name) => new Uint16Array(new Uint8Array(fs.readFileSync(`${from}/${name}.u16`)).buffer);
export const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
export const step = (a, b, n) => { const t = clamp((n - a) / (b - a)); return t * t * (3 - 2 * t); };

/** The most (or least) of a mask within r of each point, in a square. */
export function spread(mask, r, most = true) {
  const pick = most ? Math.max : Math.min;
  let a = mask;
  for (const [dx, long, other] of [[1, W, H], [W, H, W]]) {
    const b = new Float32Array(N);
    const line = dx === 1 ? W : 1;
    for (let j = 0; j < other; j++) for (let i = 0; i < long; i++) {
      let v = a[j * line + i * dx];
      for (let k = Math.max(0, i - r); k <= Math.min(long - 1, i + r); k++) v = pick(v, a[j * line + k * dx]);
      b[j * line + i * dx] = v;
    }
    a = b;
  }
  return a;
}
export function blur(mask, r) {
  let a = mask;
  for (const [dx, long, other] of [[1, W, H], [W, H, W]]) {
    const b = new Float32Array(N);
    const line = dx === 1 ? W : 1;
    for (let j = 0; j < other; j++) for (let i = 0; i < long; i++) {
      let [sum, n] = [0, 0];
      for (let k = Math.max(0, i - r); k <= Math.min(long - 1, i + r); k++, n++) sum += a[j * line + k * dx];
      b[j * line + i * dx] = sum / n;
    }
    a = b;
  }
  return a;
}

/** Fills what is not known from what is round it, from coarse to fine. */
export function fill(data, many, known, w, h) {
  if (w < 2 || h < 2) return data;
  const [w2, h2] = [Math.ceil(w / 2), Math.ceil(h / 2)];
  const [small, sure] = [new Float32Array(w2 * h2 * many), new Float32Array(w2 * h2)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [i, j] = [y * w + x, (y >> 1) * w2 + (x >> 1)];
    sure[j] += known[i];
    for (let c = 0; c < many; c++) small[j * many + c] += data[i * many + c] * known[i];
  }
  for (let j = 0; j < sure.length; j++) {
    if (sure[j]) for (let c = 0; c < many; c++) small[j * many + c] /= sure[j];
    sure[j] = Math.min(1, sure[j]);
  }
  const under = fill(small, many, sure, w2, h2);
  const made = new Float32Array(data.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const [u, v] = [clamp((x - 0.5) / 2, 0, w2 - 1), clamp((y - 0.5) / 2, 0, h2 - 1)];
    const [x0, y0] = [Math.floor(u), Math.floor(v)];
    const [x1, y1] = [Math.min(w2 - 1, x0 + 1), Math.min(h2 - 1, y0 + 1)];
    const [fx, fy] = [u - x0, v - y0];
    for (let c = 0; c < many; c++) {
      const at = (X, Y) => under[(Y * w2 + X) * many + c];
      const soft = (at(x0, y0) * (1 - fx) + at(x1, y0) * fx) * (1 - fy) + (at(x0, y1) * (1 - fx) + at(x1, y1) * fx) * fy;
      made[i * many + c] = data[i * many + c] * known[i] + soft * (1 - known[i]);
    }
  }
  return made;
}

/** Goes on past the edge of what is known with the nearest that is, found ring by ring. */
export function reach(d) {
  let edge = [];
  const near = Float32Array.from(d);
  for (let i = 0; i < N; i++) if (near[i]) edge.push(i);
  while (edge.length) {
    const next = [];
    for (const i of edge) {
      const x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !near[j]) {
        near[j] = near[i];
        next.push(j);
      }
    }
    edge = next;
  }
  return near;
}
/** A layer's depth, on the grid. */
export function onGrid(grid, layer, near) {
  const [gw, gh] = GRID;
  const soft = blur(near, 2);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) grid[layer * gw * gh + y * gw + x] = soft[Math.round((y / (gh - 1)) * (H - 1)) * W + Math.round((x / (gw - 1)) * (W - 1))];
}
