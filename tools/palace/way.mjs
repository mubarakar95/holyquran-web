/*
 * Cuts the pictures for the way in: `node tools/palace/way.mjs doors.png arch.png`,
 * both 2720 by 1530. Both are the same on either side, so the left half is kept
 * and the page mirrors it. The doors are cut out of their arch, for them to
 * open, and the green in the other arch is made clear.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [W, H, HALF] = [2720, 1530, 1360];
const OUT = "public/landing/way";
const dir = mkdtempSync(join(tmpdir(), "way-"));
const read = (file) => execFileSync("ffmpeg", ["-v", "error", "-i", file, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 1 << 28 });
const save = (name, w, h, data, to, quality = "82") => {
  const png = join(dir, `${name}.png`);
  writeFileSync(join(dir, "raw"), data);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-i", join(dir, "raw"), png]);
  execFileSync("cwebp", ["-quiet", "-q", quality, "-alpha_q", "95", "-resize", String(to), "0", png, "-o", `${OUT}/${name}.webp`]);
};
const [doors, arch] = process.argv.slice(2).map(read);

// Where the left door meets the stone, from its top to its foot, as traced by eye.
const TRACED = [[1360, 125], [1320, 132], [1280, 145], [1240, 162], [1200, 185], [1160, 214], [1120, 248], [1080, 288], [1048, 328], [1020, 372], [996, 416], [978, 460], [964, 504], [956, 544], [953, 584], [954, 624], [958, 664], [968, 704], [982, 746], [966, 764], [958, 792], [954, 800], [954, 1355]];
const [TOP, FOOT] = [125, 1354];
const edge = Array.from({ length: FOOT - TOP + 1 }, (_, i) => {
  const y = i + TOP;
  const n = Math.max(1, TRACED.findIndex((p) => p[1] >= y));
  const [[ax, ay], [bx, by]] = [TRACED[n - 1], TRACED[n]];
  return ax + ((bx - ax) * (y - ay)) / (by - ay);
});
const left = 953;

const half = Buffer.alloc(HALF * H * 4);
for (let y = 0; y < H; y++)
  for (let x = 0; x < HALF; x++) {
    const [i, o] = [(y * W + x) * 4, (y * HALF + x) * 4];
    doors.copy(half, o, i, i + 3);
    const e = edge[y - TOP];
    const inside = e === undefined ? 0 : Math.min(1, Math.max(0, x - e + 0.5));
    half[o + 3] = Math.round(255 * (1 - inside));
  }
save("wall", HALF, H, half, 1160);

const [dw, dh] = [HALF - left, FOOT - TOP];
const leaf = Buffer.alloc(dw * dh * 4);
for (let y = 0; y < dh; y++)
  for (let x = 0; x < dw; x++) {
    const o = (y * dw + x) * 4;
    const e = edge[y];
    const from = ((y + TOP) * W + Math.max(Math.ceil(e) + 4, x + left)) * 4;
    doors.copy(leaf, o, from, from + 3);
    leaf[o + 3] = 255 * Math.min(1, Math.max(0, x + left - e + 3));
  }
save("leaf", dw, dh, leaf, 440, "86");

const clear = Buffer.alloc(HALF * H * 4);
for (let y = 0; y < H; y++)
  for (let x = 0; x < HALF; x++) {
    const [i, o] = [(y * W + x) * 4, (y * HALF + x) * 4];
    const [r, g, b] = [arch[i], arch[i + 1], arch[i + 2]];
    const green = g - Math.max(r, b);
    const a = 1 - Math.min(1, Math.max(0, (green - 14) / 90));
    // Under the green there is stone, so no edge of it is green.
    clear[o] = a > 0.02 ? Math.min(255, r / Math.max(a, 0.35)) : 120;
    clear[o + 1] = a > 0.02 ? Math.min(g, Math.max(r, b)) : 92;
    clear[o + 2] = a > 0.02 ? b : 72;
    clear[o + 3] = Math.round(a * 255);
  }
save("arch", HALF, H, clear, 1160);
rmSync(dir, { recursive: true });
