/*
 * Cuts an orange tree and a bed of roses out of the picture of the front page,
 * for the film to have the same ones: `node tools/palace/plants.mjs`. What is a
 * plant there is in the green of the masks. The stone and the sky that came with
 * it are pale and have little colour, so they are told by that.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [IN, OUT] = ["public/landing/palace", "public/landing/way"];
const dir = mkdtempSync(join(tmpdir(), "plants-"));
for (const n of ["day-front", "masks"]) execFileSync("dwebp", ["-quiet", `${IN}/${n}.webp`, "-o", join(dir, `${n}.png`)]);
const clamp = (n) => Math.min(1, Math.max(0, n));
for (const [name, w, h, x, y, keep] of [
  ["tree", 300, 480, 640, 702, (px, py) => (py > 350 ? clamp((px - 66) / 4) * clamp((222 - px) / 4) : 1)],
  // Without the kerb that it grows behind.
  ["roses", 400, 330, 236, 1110, (px, py) => clamp((300 - (px - 340) * 0.812 - py) / 14) * clamp(px / 30) * clamp((398 - px) / 16)],
]) {
  const raw = execFileSync("ffmpeg", ["-v", "error", "-i", join(dir, "day-front.png"), "-i", join(dir, "masks.png"), "-filter_complex", `[1]extractplanes=g,scale=2560:1440:flags=bicubic,crop=${w}:${h}:${x}:${y}[a];[0]format=rgb24,crop=${w}:${h}:${x}:${y}[c];[c][a]alphamerge,format=rgba`, "-frames:v", "1", "-f", "rawvideo", "-"], { maxBuffer: 1 << 26 });
  for (let i = 0; i < w * h; i++) {
    const [r, g, b] = raw.subarray(i * 4, i * 4 + 3);
    const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)];
    const pale = clamp((least - 112) / 40) * clamp(((name === "roses" ? 0.22 : 0.36) - (most - least) / most) / 0.1);
    raw[i * 4 + 3] = Math.round(raw[i * 4 + 3] * (1 - pale) * keep(i % w, Math.floor(i / w)));
  }
  writeFileSync(join(dir, "raw"), raw);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-i", join(dir, "raw"), join(dir, `${name}.png`)]);
  execFileSync("cwebp", ["-quiet", "-m", "6", "-q", "86", "-alpha_q", "95", join(dir, `${name}.png`), "-o", `${OUT}/${name}.webp`]);
}
rmSync(dir, { recursive: true });
