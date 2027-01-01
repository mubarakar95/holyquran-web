/*
 * Cuts the carved stand out of the picture of the front page, with the two steps
 * that it is on, so that the phone beside the mushaf has one like it: `node
 * tools/palace/podium.mjs`. Its outline was read off the picture, three times
 * as large and from its dot at 1000, 900.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DIR = "public/landing/palace";
const [X, Y, W, H] = [1088, 915, 384, 226];
/** It is made larger once here, and with care, and not by the browser. */
const UP = 2;
const LINE = [[538, 104], [550, 87], [597, 85], [726, 76], [951, 76], [1083, 85], [1124, 87], [1141, 104], [1124, 140], [1097, 169], [1081, 182], [1083, 391], [1105, 412], [1217, 417], [1246, 463], [1244, 499], [1360, 498], [1397, 548], [1394, 655], [1090, 704], [592, 704], [287, 652], [285, 566], [330, 493], [438, 491], [438, 463], [466, 414], [581, 408], [599, 388], [599, 183], [577, 157]].map(([x, y]) => [(x / 3 + 1000 - X) * UP, (y / 3 + 900 - Y) * UP]);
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
