/*
 * Takes the maker's star off the pictures: node clean.mjs <public/landing> <folder to write to>
 * The star is laid over the picture as a thin sheet of white, so what is under
 * it can be worked out again: seen = (1 - k) * under + k * white. How thick the
 * sheet is comes from the points on either side of its edge. By night it is too
 * thick for that, so there the cleaned day is lit as the night round it is.
 * Give it pictures that still have the star: one that is clean would get a dark star.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const [from, to] = process.argv.slice(2);
const run = (args, input) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { input, maxBuffer: 1e9 });
const sizeOf = (f) => execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", f]).toString().trim().split(",").map(Number);
const read = (name) => {
  const f = `${from}/${name}.webp`;
  const [w, h] = sizeOf(f);
  return { w, h, d: Float32Array.from(run(["-i", f, "-f", "rawvideo", "-pix_fmt", "rgba", "-"])) };
};
const write = (p, name, q, resize) => {
  fs.mkdirSync(`${to}/${name}`.replace(/\/[^/]*$/, ""), { recursive: true });
  const png = `${to}/${name.replace("/", "-")}.png`;
  run(["-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${p.w}x${p.h}`, "-i", "-", png], Buffer.from(Uint8ClampedArray.from(p.d)));
  execFileSync("cwebp", ["-quiet", "-mt", "-m", "6", "-q", String(q), ...(resize ? ["-resize", String(resize), "0"] : []), png, "-o", `${to}/${name}${resize ? "-small" : ""}.webp`]);
  fs.rmSync(png);
};

/** The star: where its middle is, and how far it reaches, as a share of the width. Its sides curve in. */
const STAR = { wide: { x: 2320 / 2560, y: 1200 / 1440, r: 48 / 2560 }, tall: { x: 800 / 960, y: 1280 / 1440, r: 32.5 / 960 } };
const cut = (p) => {
  const s = p.w > p.h ? STAR.wide : STAR.tall;
  const r = s.r * p.w;
  const n = Math.ceil(r * 1.5);
  return { cx: s.x * p.w, cy: s.y * p.h, r, x0: Math.round(s.x * p.w) - n, y0: Math.round(s.y * p.h) - n, n: n * 2 };
};
const patch = (p, c) => {
  const o = new Float32Array(c.n * c.n * 3);
  for (let y = 0; y < c.n; y++) for (let x = 0; x < c.n; x++) for (let k = 0; k < 3; k++) o[(y * c.n + x) * 3 + k] = p.d[((y + c.y0) * p.w + x + c.x0) * 4 + k];
  return o;
};
const put = (p, c, o) => {
  for (let y = 0; y < c.n; y++) for (let x = 0; x < c.n; x++) for (let k = 0; k < 3; k++) p.d[((y + c.y0) * p.w + x + c.x0) * 4 + k] = o[(y * c.n + x) * 3 + k];
};
/** How far inside the star a point is, in points: under 0 is outside. An astroid-like curve, |x|^e + |y|^e = r^e. */
const E = 0.62;
const inside = (c) => {
  const o = new Float32Array(c.n * c.n);
  const f = (x, y) => c.r - (Math.abs(x) ** E + Math.abs(y) ** E) ** (1 / E);
  for (let y = 0; y < c.n; y++) for (let x = 0; x < c.n; x++) {
    const [u, v] = [x + c.x0 + 0.5 - c.cx, y + c.y0 + 0.5 - c.cy];
    const g = Math.hypot(f(u + 0.5, v) - f(u - 0.5, v), f(u, v + 0.5) - f(u, v - 0.5)) || 1;
    o[y * c.n + x] = f(u, v) / g;
  }
  return o;
};
/** Fills what is not known from its edges, as heat spreads. */
const spread = (v, many, known, n, rounds = 900) => {
  const sum = new Float64Array(many);
  let m = 0;
  for (let i = 0; i < n * n; i++) if (known[i]) { m++; for (let k = 0; k < many; k++) sum[k] += v[i * many + k]; }
  for (let i = 0; i < n * n; i++) if (!known[i]) for (let k = 0; k < many; k++) v[i * many + k] = sum[k] / m;
  const todo = [];
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) if (!known[y * n + x]) todo.push(y * n + x);
  for (let r = 0; r < rounds; r++) for (const i of todo) for (let k = 0; k < many; k++) {
    const mean = (v[(i - 1) * many + k] + v[(i + 1) * many + k] + v[(i - n) * many + k] + v[(i + n) * many + k]) / 4;
    v[i * many + k] += (mean - v[i * many + k]) * 1.85;
  }
  return v;
};

/** The sheet, measured off a picture that is dark and plain under it. */
const sheets = {};
function sheet(kind) {
  if (sheets[kind]) return sheets[kind];
  const p = read(kind === "tall" ? "keep/night" : "arches/night");
  const c = cut(p);
  const [a, deep] = [patch(p, c), inside(c)];
  const known = Uint8Array.from(deep, (v) => (v < -4 ? 1 : 0));
  const under = spread(Float32Array.from(a), 3, known, c.n);
  const g = new Float32Array(c.n * c.n);
  const mid = [];
  for (let i = 0; i < g.length; i++) {
    g[i] = (a[i * 3] + a[i * 3 + 1] + a[i * 3 + 2] - under[i * 3] - under[i * 3 + 1] - under[i * 3 + 2]) / 3 / (255 - (under[i * 3] + under[i * 3 + 1] + under[i * 3 + 2]) / 3);
    if (deep[i] > 5) mid.push(g[i]);
  }
  mid.sort((x, y) => x - y);
  const top = mid[mid.length >> 1];
  return (sheets[kind] = { n: c.n, a: g.map((v, i) => (known[i] ? 0 : deep[i] > 4 ? 1 : Math.min(1, Math.max(0, v / top)))) });
}
/** The same, as large as it is in this picture. */
const laid = (p, c) => {
  const s = sheet(p.w > p.h ? "wide" : "tall");
  if (s.n === c.n) return s.a;
  const o = new Float32Array(c.n * c.n);
  for (let y = 0; y < c.n; y++) for (let x = 0; x < c.n; x++) {
    const [u, v] = [((x + 0.5) * s.n) / c.n - 0.5, ((y + 0.5) * s.n) / c.n - 0.5].map((q) => Math.max(0, Math.min(s.n - 1.001, q)));
    const [i, j, f, g] = [u | 0, v | 0, u % 1, v % 1];
    o[y * c.n + x] = (s.a[j * s.n + i] * (1 - f) + s.a[j * s.n + i + 1] * f) * (1 - g) + (s.a[(j + 1) * s.n + i] * (1 - f) + s.a[(j + 1) * s.n + i + 1] * f) * g;
  }
  return o;
};

/** Keeps what is drawn inside the star, and takes its colours from what is round it, so no outline is left. */
function join(o, star, n) {
  const f = Float32Array.from(o);
  const core = Uint8Array.from(star, (v) => (v >= 0.93 ? 1 : 0));
  const todo = [];
  // Two points more, for what the picture's own making smeared over the edge.
  const wide = (x, y) => { for (let d = -2; d <= 2; d++) for (let e = -2; e <= 2; e++) if (star[(y + d) * n + x + e] > 0.04) return true; return false; };
  for (let y = 3; y < n - 3; y++) for (let x = 3; x < n - 3; x++) if (wide(x, y)) todo.push(y * n + x);
  const deep = Uint8Array.from(core, (v, i) => (v && core[i - 2] && core[i + 2] && core[i - 2 * n] && core[i + 2 * n] ? 1 : 0));
  for (let r = 0; r < 1500; r++) for (const i of todo) for (let k = 0; k < 3; k++) {
    let sum = 0;
    for (const j of [i - 1, i + 1, i - n, i + n]) sum += f[j * 3 + k] + (deep[i] && deep[j] ? o[i * 3 + k] - o[j * 3 + k] : 0);
    f[i * 3 + k] += (sum / 4 - f[i * 3 + k]) * 1.9;
  }
  return f;
}

/** Lifts the sheet off, and mends its edge. */
function lift(name, p) {
  const c = cut(p);
  const [a, star] = [patch(p, c), laid(p, c)];
  const n = c.n;
  // Points on either side of the edge, which are of one thing: inside = (1 - k) * outside + k * white.
  const pairs = [];
  const reach = Math.max(3, Math.round(c.r * 0.1));
  for (let y = reach; y < n - reach; y++) for (let x = reach; x < n - reach; x++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const [i, j] = [y * n + x, (y + dy * reach) * n + x + dx * reach];
    if (star[i] > 0.97 && star[j] < 0.02) for (let k = 0; k < 3; k++) pairs.push([a[j * 3 + k], a[i * 3 + k]]);
  }
  let best = [1e18, 0];
  for (let k = 0.02; k < 0.9; k += 0.005) {
    // The middle one counts, so a thing that ends at the edge of the star does not.
    const off = pairs.map(([o, s]) => Math.abs((s - 255 * k) / (1 - k) - o) * Math.min(1, 1 - k + 0.35)).sort((x, y) => x - y);
    const e = off[off.length >> 1] + off[(off.length * 0.7) | 0] * 0.5;
    if (e < best[0]) best = [e, k];
  }
  const k = best[1];
  const o = Float32Array.from(a, (v, i) => Math.max(0, (v - 255 * k * star[(i / 3) | 0]) / (1 - k * star[(i / 3) | 0])));
  // The far layers are soft, so their edge is wider.
  const soft = p.w < 2000 && p.w > p.h;
  const near = star.map((v, i) => { if (!soft) return v > 0.04 && v < 0.93 ? 1 : 0; let [a, b] = [1, 0]; const [x, y] = [i % n, (i / n) | 0]; for (let d = -2; d <= 2; d++) for (let e = -2; e <= 2; e++) { const t = star[Math.min(n - 1, Math.max(0, y + d)) * n + Math.min(n - 1, Math.max(0, x + e))]; a = Math.min(a, t); b = Math.max(b, t); } return b - a > 0.1 ? 1 : 0; });
  const edge = Uint8Array.from(near, (v) => (v ? 0 : 1));
  put(p, c, p.w > p.h ? spread(o, 3, edge, n, 120) : join(o, star, n));
  console.log(name.padEnd(22), "thickness", k.toFixed(3), "off by", best[0].toFixed(1));
  return p;
}
/** Lights the clean day as the night round the star is lit. */
function relight(name, p, day) {
  const c = cut(p);
  const [a, b, star] = [patch(p, c), patch(day, c), laid(p, c)];
  const known = Uint8Array.from(star, (v) => (v > 0.01 ? 0 : 1));
  // Wider by two points, for the sheet was sharpened.
  const wide = known.map((_, i) => { for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (known[i + y * c.n + x] === 0) return 0; return 1; });
  const share = spread(Float32Array.from(a, (v, i) => (v + 4) / (b[i] + 4)), 3, wide, c.n);
  put(p, c, Float32Array.from(a, (v, i) => (wide[(i / 3) | 0] ? v : Math.max(0, (b[i] + 4) * share[i] - 4))));
  console.log(name.padEnd(22), "lit as the night is");
  return p;
}
/** Fills the place of the star from round it. For what is only cloud or blur. */
function smooth(name, p, grow = 4) {
  const c = cut(p);
  const deep = inside(c);
  put(p, c, spread(patch(p, c), 3, Uint8Array.from(deep, (v) => (v < -grow ? 1 : 0)), c.n));
  console.log(name.padEnd(22), "filled");
  return p;
}
const big = (name, p) => { write(p, name, 84); write(p, name, 80, 2000); };

const only = process.env.ONLY?.split(",");
const does = (n) => !only || only.includes(n);
for (const place of ["arches", "court", "hall", "iwan", "school", "terrace"]) if (does(place)) {
  const day = lift(`${place}/day`, read(`${place}/day`));
  big(`${place}/day`, day);
  big(`${place}/night`, relight(`${place}/night`, read(`${place}/night`), day));
}
for (const layer of ["front", "palace"]) if (does("palace")) {
  const day = lift(`palace/day-${layer}`, read(`palace/day-${layer}`));
  big(`palace/day-${layer}`, day);
  big(`palace/night-${layer}`, relight(`palace/night-${layer}`, read(`palace/night-${layer}`), day));
}
for (const place of ["arches", "school"]) if (does(place)) {
  const day = lift(`${place}/day-far`, read(`${place}/day-far`));
  write(day, `${place}/day-far`, 86);
  write(relight(`${place}/night-far`, read(`${place}/night-far`), day), `${place}/night-far`, 86);
}
if (does("palace")) write(smooth("palace/night-far", read("palace/night-far"), 8), "palace/night-far", 88);
if (does("garden")) {
  const day = lift("garden-day", read("garden-day"));
  write(day, "garden-day", 84);
  write(relight("garden-night", read("garden-night"), day), "garden-night", 84);
}
if (does("lake")) {
  big("lake/night", lift("lake/night", read("lake/night")));
  write(smooth("lake/night-far", read("lake/night-far")), "lake/night-far", 84);
}
for (const t of ["amber", "dusk", "ember", "night", "orchid", "plum", "rose", "teal"]) if (does("keep")) write(lift(`keep/${t}`, read(`keep/${t}`)), `keep/${t}`, 86);
// On what is cut out, the star stands by itself.
for (const name of ["palace/stand-night"]) if (does("stand")) {
  const p = read(name);
  const c = cut(p);
  for (let y = 0; y < c.n; y++) for (let x = 0; x < c.n; x++) p.d[((y + c.y0) * p.w + x + c.x0) * 4 + 3] = 0;
  write(p, name, 84);
  console.log(name.padEnd(22), "cleared");
}
