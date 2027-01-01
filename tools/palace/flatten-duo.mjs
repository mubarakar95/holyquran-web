/*
 * Lays the Duo flat: node flatten-duo.mjs <public/landing/devices>
 * Its photograph was taken while it was a little bent, so its lower edge goes up
 * to the hinge. Each half is drawn out into a true rectangle here, so that the two
 * lie on each other when it is shut. duo*.webp become open*.webp.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
const [W, H, OUT] = [1610, 1180, 1160];
/** The corners of each half as they are in the photograph: upper left, upper right, lower right, lower left. */
const HALVES = [
  [[2.5, 2.5], [804, 2.5], [804, 1135.5], [14.5, 1186]],
  [[804, 2.5], [1606, 3.5], [1592, 1156], [804, 1135.5]],
];
for (const name of readdirSync(dir).filter((f) => /^duo.*\.webp$/.test(f))) {
  const file = join(dir, name);
  const from = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 1e9 });
  const to = Buffer.alloc(W * OUT * 4);
  for (let x = 0; x < W; x++) {
    const [a, b, c, d] = HALVES[x < W / 2 ? 0 : 1];
    const u = ((x + 0.5) % (W / 2)) / (W / 2);
    const [tx, ty, bx, by] = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, d[0] + (c[0] - d[0]) * u, d[1] + (c[1] - d[1]) * u];
    for (let y = 0; y < OUT; y++) {
      const v = (y + 0.5) / OUT;
      const [sx, sy] = [Math.max(0, Math.min(W - 1.001, tx + (bx - tx) * v - 0.5)), Math.max(0, Math.min(H - 1.001, ty + (by - ty) * v - 0.5))];
      const [x0, y0] = [Math.floor(sx), Math.floor(sy)];
      const [fx, fy] = [sx - x0, sy - y0];
      const sum = [0, 0, 0, 0];
      for (const [i, j, k] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) {
        const at = ((y0 + j) * W + x0 + i) * 4;
        const alpha = (from[at + 3] / 255) * k;
        for (let n = 0; n < 3; n++) sum[n] += from[at + n] * alpha;
        sum[3] += alpha;
      }
      const at = (y * W + x) * 4;
      for (let n = 0; n < 3; n++) to[at + n] = sum[3] ? sum[n] / sum[3] : 0;
      to[at + 3] = sum[3] * 255;
    }
  }
  const [raw, png] = [`${file}.rgba`, `${file}.png`];
  writeFileSync(raw, to);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${OUT}`, "-i", raw, png]);
  execFileSync("cwebp", ["-quiet", "-q", "88", "-alpha_q", "95", png, "-o", join(dir, name.replace(/^duo/, "open"))]);
  for (const f of [raw, png, file]) rmSync(f);
}
