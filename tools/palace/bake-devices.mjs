/*
 * Cuts the phones of devices.ts out of their pictures: node bake-devices.mjs <folder> <out>
 * <folder> holds phones.png and duo.png, on (0, 0, 255) and with (0, 255, 0) for
 * their screens. What was green is clear, so what a phone shows lies under its
 * picture. In <folder>/screens is what they show: front-*.png and duo-*.png, which
 * are laid on the glass as it stands, each as large as the phone it is for.
 */
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { clamp, from, out, run } from "./lib.mjs";

const size = (name) => execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", `${from}/${name}.png`]).toString().trim().split(",").map(Number);

function cut(name) {
  const [w, h] = size(name);
  const got = run(["-i", `${from}/${name}.png`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  const [made, green] = [Buffer.alloc(w * h * 4), new Float32Array(w * h)];
  for (let i = 0; i < w * h; i++) {
    let [r, g, b] = got.subarray(i * 3, i * 3 + 3);
    // How much of it is what is behind, and how much is the screen.
    const back = clamp((b - Math.max(r, g) - 26) / 200);
    const lit = clamp((g - Math.max(r, b) - 26) / 200);
    green[i] = lit;
    const a = 1 - Math.max(back, lit);
    if (a < 0.02) continue;
    if (back) b = (b - back * 255) / a;
    if (lit) g = (g - lit * 255) / a;
    // Nothing on a phone is as blue or as green as that. What is left of it is shed by what was round it.
    b = Math.min(b, a < 0.97 ? Math.max(r, g) * 0.86 : Math.max(r, g) + 14);
    g = Math.min(g, Math.max(r, b) + 4);
    made.set([clamp(r / (back || lit ? a : 1), 0, 255), clamp(g, 0, 255), clamp(b, 0, 255), a * 255], i * 4);
  }
  return { w, h, made, green };
}

/** What stands between two columns of the picture. */
function box({ w, h, made }, from, to) {
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (let y = 0; y < h; y++) for (let x = from; x < to; x++) if (made[(y * w + x) * 4 + 3] > 128) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return [x0 - 3, y0 - 3, x1 - x0 + 7, y1 - y0 + 7];
}
/** The line that is nearest to all of these. */
function line(points) {
  const n = points.length;
  const [mx, my] = [0, 1].map((k) => points.reduce((s, p) => s + p[k], 0) / n);
  let [a, b] = [0, 0];
  for (const [x, y] of points) { a += (x - mx) * (y - my); b += (x - mx) ** 2; }
  return [a / b, my - (a / b) * mx];
}
const meet = ([a, b], [c, d]) => { const y = (c * b + d) / (1 - a * c); return [a * y + b, y]; };

/** The corners of the screen that is between two columns: upper left, upper right, lower right and lower left. */
function corners({ w, green }, [x0, y0, bw, bh], l = 0, r = 1) {
  const on = (x, y) => green[Math.round(y) * w + Math.round(x)] > 0.5;
  const walk = (x, y, dx, dy) => { while (on(x + dx, y + dy)) { x += dx; y += dy; } return [x, y]; };
  const [cx, cy] = [x0 + bw * (l + r) / 2, y0 + bh / 2];
  const share = Array.from({ length: 60 }, (_, i) => 0.24 + (i / 59) * 0.52);
  const side = (d) => line(share.map((s) => walk(cx, y0 + bh * s, d, 0)).map(([x, y]) => [y, x]));
  // A camera may stand in its upper edge, so that is looked for from both sides of it.
  const edge = (d) => line(share.filter((s) => d > 0 || r - l < 1 || s < 0.3 || s > 0.7).map((s) => walk(x0 + bw * (l + (r - l) * s), cy, 0, d)));
  const fold = (at) => [0, x0 + bw * at];
  const [left, right, up, down] = [l ? fold(l) : side(-1), r < 1 ? fold(r) : side(1), edge(-1), edge(1)];
  const of = (a, b) => { const [x, y] = meet(a, b); return [((x - x0) / bw).toFixed(4), ((y - y0) / bh).toFixed(4)].map(Number); };
  return [of(left, up), of(right, up), of(right, down), of(left, down)];
}
function save({ w, h, made }, name, [x, y, bw, bh], tall) {
  run(["-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-i", "-", "-vf", `crop=${bw}:${bh}:${x}:${y},scale=-2:${tall}:flags=lanczos`, `${from}/${name}-cut.png`], made);
  execFileSync("cwebp", ["-quiet", "-mt", "-m", "6", "-q", "86", "-alpha_q", "95", `${from}/${name}-cut.png`, "-o", `${out}/${name}.webp`]);
}

/** What takes the corners of the picture to these four. */
function onto([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const [dx1, dx2, dx3] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3];
  const [dy1, dy2, dy3] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3];
  const d = dx1 * dy2 - dx2 * dy1;
  const [g, h] = [(dx3 * dy2 - dx2 * dy3) / d, (dx1 * dy3 - dx3 * dy1) / d];
  const [a, b, c, e, f, i] = [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0];
  // And back again.
  const m = [f - i * h, c * h - b, b * i - c * f, i * g - e, a - c * g, c * e - a * i, e * h - f * g, b * g - a * h, a * f - b * e];
  return (x, y) => { const w = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]; };
}
/** Lays what is shown on the glass. `parts` are the flat parts of it: the corners of each, and from where to where of the picture it shows. */
function show({ w, green }, [x0, y0, bw, bh], parts, name, tall) {
  // A little under the rim, so that no line is left between them.
  const on = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (green[(y + y0) * w + x + x0] > 0.02) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
    const [u, v] = [x + i, y + j];
    if (u >= 0 && v >= 0 && u < bw && v < bh) on[v * bw + u] = 1;
  }
  const flat = parts.map((p) => ({ ...p, back: onto(p.at.map(([x, y]) => [x * bw, y * bh])) }));
  for (const file of fs.readdirSync(`${from}/screens`).filter((f) => f.startsWith(`${name}-`) && f.endsWith(".png"))) {
    const [sw, sh] = size(`screens/${file.slice(0, -4)}`);
    const got = run(["-i", `${from}/screens/${file}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
    const made = Buffer.alloc(bw * bh * 4);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      if (!on[y * bw + x]) continue;
      const p = flat.find((q) => x / bw < q.until) ?? flat.at(-1);
      const sum = [0, 0, 0];
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const [u, v] = p.back(x + (i + 0.5) / 4, y + (j + 0.5) / 4);
        const at = (clamp(Math.floor(v * sh), 0, sh - 1) * sw + clamp(Math.floor((p.of[0] + u * (p.of[1] - p.of[0])) * sw), 0, sw - 1)) * 3;
        for (let c = 0; c < 3; c++) sum[c] += got[at + c];
      }
      // The light is from the left, so one side of the fold has less of it, and the glass has a little of the sky.
      const far = Math.abs(x / bw - (flat[1] ? flat[0].until : -9));
      const lit = (flat[1] && x / bw < flat[0].until ? 0.955 : 1) * (1 - 0.1 * Math.exp(-((far / 0.016) ** 2)));
      const sky = 11 * clamp(1 - (x / bw * 0.9 + y / bh * 1.1) / 0.8);
      const i = (y * bw + x) * 4;
      for (let c = 0; c < 3; c++) made[i + c] = clamp((sum[c] / 16) * lit + sky, 0, 255);
      made[i + 3] = 255;
    }
    const to = file.slice(0, -4);
    run(["-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${bw}x${bh}`, "-i", "-", "-vf", `scale=-2:${tall}:flags=lanczos`, `${from}/${to}-laid.png`], made);
    execFileSync("cwebp", ["-quiet", "-mt", "-m", "6", "-q", "84", `${from}/${to}-laid.png`, "-o", `${out}/${to}.webp`]);
  }
}

const phones = cut("phones");
const [front, back] = [box(phones, 0, phones.w >> 1), box(phones, phones.w >> 1, Math.round(phones.w * 0.86))];
save(phones, "front", front, Math.min(1300, front[3]));
save(phones, "back", back, Math.min(1300, back[3]));
show(phones, front, [{ at: corners(phones, front), of: [0, 1], until: 1 }], "front", Math.min(1300, front[3]));
const duo = cut("duo");
const open = box(duo, 0, Math.round(duo.w * 0.92));
save(duo, "duo", open, Math.min(1180, open[3]));
// Where it folds is where its lower edge is highest.
let [at, best] = [0.5, 1e9];
for (let s = 0.42; s < 0.58; s += 0.002) {
  const x = Math.round(open[0] + open[2] * s);
  let y = open[1] + (open[3] >> 1);
  while (duo.green[y * duo.w + x] > 0.5) y++;
  if (y < best) [at, best] = [s, y];
}
show(duo, open, [{ at: corners(duo, open, 0, at), of: [0, 0.5], until: at }, { at: corners(duo, open, at, 1), of: [0.5, 1], until: 1 }], "duo", Math.min(1180, open[3]));
console.log("front", front, "back", back, "duo", open);
