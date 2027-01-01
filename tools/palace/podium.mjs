/*
 * Cuts the carved stand out of the picture of the front page, with the step that
 * it is on, so that the phone beside the mushaf has one like it: `node
 * tools/palace/podium.mjs`. Its outline was read off the picture, five times as
 * large.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DIR = "public/landing/palace";
const [X, Y, W, H] = [1130, 915, 300, 190];
/** It is made larger once here, and with care, and not by the browser. */
const UP = 2;
const LINE = [[247, 99], [266, 70], [345, 66], [560, 52], [935, 52], [1155, 66], [1224, 70], [1252, 99], [1224, 158], [1178, 206], [1152, 228], [1155, 576], [1192, 612], [1378, 620], [1426, 696], [1414, 838], [1035, 892], [456, 890], [88, 828], [82, 686], [127, 615], [318, 605], [349, 572], [349, 230], [312, 186]].map(([x, y]) => [(x / 5) * UP, (y / 5) * UP]);
const inside = (x, y) => LINE.reduce((is, [a, b], i) => {
  const [c, d] = LINE[(i + 1) % LINE.length];
  return b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a ? !is : is;
}, false);

const dir = mkdtempSync(join(tmpdir(), "podium-"));
const [w, h] = [W * UP, H * UP];
for (const t of ["day", "night"]) {
  execFileSync("dwebp", ["-quiet", `${DIR}/${t}-front.webp`, "-o", join(dir, "all.png")]);
  const raw = execFileSync("ffmpeg", ["-v", "error", "-i", join(dir, "all.png"), "-vf", `crop=${W}:${H}:${X}:${Y},scale=${w}:${h}:flags=lanczos,unsharp=5:5:0.7,format=rgba`, "-frames:v", "1", "-f", "rawvideo", "-"], { maxBuffer: 1 << 26 });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let in_ = 0;
    for (let k = 0; k < 16; k++) in_ += inside(x + ((k % 4) + 0.5) / 4, y + ((k >> 2) + 0.5) / 4);
    raw[(y * w + x) * 4 + 3] = Math.round((in_ / 16) * 255);
  }
  writeFileSync(join(dir, "raw"), raw);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-i", join(dir, "raw"), join(dir, "one.png")]);
  execFileSync("cwebp", ["-quiet", "-m", "6", "-q", "88", "-alpha_q", "95", join(dir, "one.png"), "-o", `${DIR}/podium-${t}.webp`]);
}
rmSync(dir, { recursive: true });
