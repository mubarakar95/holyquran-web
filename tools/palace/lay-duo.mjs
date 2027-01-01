/*
 * Lays what the Duo shows on its glass: node lay-duo.mjs <screens> <public/landing/devices>
 * <screens> holds pages-light.png, surah-dark.png and so on, as sharp as the glass
 * is. They are laid flat and even, with no light of their own where it folds: the
 * two halves are lit by the page, and while it is open no line is to be seen there.
 * The glass has the shape that the pictures before these had.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [, , from, dir] = process.argv;
const [W, H] = [1610, 1160];
const raw = (file, pix, size) => execFileSync("ffmpeg", ["-v", "error", "-i", file, ...(size ? ["-vf", `scale=${size}:flags=lanczos`] : []), "-f", "rawvideo", "-pix_fmt", pix, "-"], { maxBuffer: 1e9 });
// Where the shell is clear, and a little under its rim.
const shell = raw(join(dir, "open.webp"), "rgba");
const clear = (x, y) => shell[(y * W + x) * 4 + 3] < 250;
const mid = [W >> 1, H >> 1];
const walk = (dx, dy) => { let [x, y] = mid; while (clear(x + dx, y + dy)) { x += dx; y += dy; } return dx ? x : y; };
const [UNDER, l, r, t, b] = [5, walk(-1, 0), walk(1, 0), walk(0, -1), walk(0, 1)];
const [x0, y0, w, h] = [l - UNDER, t - UNDER, r - l + 1 + UNDER * 2, b - t + 1 + UNDER * 2];
const ROUND = 92;
for (const name of readdirSync(from).filter((f) => /^(pages|surah)-\w+\.png$/.test(f))) {
  const got = raw(join(from, name), "rgb24", `${w}:${h}`);
  const made = Buffer.alloc(W * H * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [i, o] = [(y * w + x) * 3, ((y + y0) * W + x + x0) * 4];
    got.copy(made, o, i, i + 3);
    const [cx, cy] = [Math.max(0, ROUND - x, x - (w - 1 - ROUND)), Math.max(0, ROUND - y, y - (h - 1 - ROUND))];
    made[o + 3] = 255 * Math.min(1, Math.max(0, ROUND - Math.hypot(cx, cy) + 0.5));
  }
  const file = join(from, `${name}.rgba`);
  writeFileSync(file, made);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-i", file, `${file}.png`]);
  execFileSync("cwebp", ["-quiet", "-m", "6", "-q", "84", "-alpha_q", "95", `${file}.png`, "-o", join(dir, `glass-${name.replace(".png", ".webp")}`)]);
  for (const f of [file, `${file}.png`]) rmSync(f);
}
console.log("glass", x0, y0, w, h);
