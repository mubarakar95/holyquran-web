/*
 * Takes the old phone off the marble stand of public/landing/phone, so that the
 * one of the page can stand in its holder: `node tools/palace/stand.mjs`. The top
 * of the stand is turned round, as that phone looks the other way. What is in
 * front of the phone, the lip of the holder, is a picture of its own.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [W, H] = [2560, 1440];
/** The stand is the same on both sides of this. */
const MID = 1280.5;
/** All read off the picture. The top, as far as its front edge: */
const TOP = [[852, 1006], [1060, 977], [1118, 970], [1443, 970], [1501, 977], [1709, 1006], [1710, 1046], [1458, 1080], [1104, 1080], [851, 1046]];
/** The holder, and its lip, which the phone is behind. */
const HOLDER = [[1086, 992], [1400, 1004], [1438, 1016], [1438, 1042], [1382, 1053], [1085, 1040]];
const LIP = [[1088, 995], [1395, 1008], [1400, 1020], [1437, 1019], [1435, 1040], [1381, 1050], [1087, 1037]];
const within = (line) => (x, y) => line.reduce((is, [a, b], i) => {
  const [c, d] = line[(i + 1) % line.length];
  return b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a ? !is : is;
}, false);
const [top, holder, lip] = [TOP, HOLDER, LIP].map(within);
/** How much of a dot is in it, so that its edge is smooth. */
const share = (is, x, y) => { let n = 0; for (let i = 0; i < 16; i++) n += is(x + (i % 4) / 4 - 0.375, y + (i >> 2) / 4 - 0.375); return n / 16; };

const dir = mkdtempSync(join(tmpdir(), "stand-"));
for (const hour of ["day", "night"]) {
  const png = join(dir, `${hour}.png`);
  execFileSync("dwebp", ["-quiet", `public/landing/phone/${hour}.webp`, "-o", png]);
  const was = execFileSync("ffmpeg", ["-v", "error", "-i", png, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 1 << 28 });
  const at = (x, y) => (y * W + x) * 4;
  // The phone goes. What it hid of the marble is the marble at its two sides, with the grain of what is before it.
  const bare = Buffer.from(was);
  for (let y = 0; y < 1030; y++) {
    const [l, r] = [1034, 1532];
    const side = (x0) => [0, 1, 2].map((c) => { let n = 0; for (let x = x0 - 8; x <= x0 + 8; x++) n += was[at(x, Math.max(y, 996)) + c]; return n / 17; });
    const [a, b] = [side(l - 12), side(r + 12)];
    for (let x = l; x <= r; x++) {
      if (holder(x, y)) continue;
      const i = at(x, y);
      const k = (x - l) / (r - l);
      const g = at(1120 + ((x * 1) % 330), 1056 + (y % 20));
      const mean = at(1120 + ((x * 1) % 330), 1066);
      for (let c = 0; c < 3; c++) bare[i + c] = Math.max(0, Math.min(255, a[c] + (b[c] - a[c]) * k + (was[g + c] - was[mean + c]) * 0.5));
      bare[i + 3] = share(top, x, y) * 255;
    }
  }
  const made = Buffer.from(bare);
  const front = Buffer.alloc(was.length);
  for (let y = 960; y < 1085; y++) for (let x = 840; x < 1722; x++) {
    const from = at(Math.round(2 * MID - x), y);
    const k = y > 1070 ? 0 : share(top, 2 * MID - x, y) || (y < 1000 ? 1 : 0);
    const i = at(x, y);
    if (k) for (let c = 0; c < 4; c++) made[i + c] = bare[from + c] * k + bare[i + c] * (1 - k);
    const f = share(lip, 2 * MID - x, y);
    if (f) { was.copy(front, i, from, from + 3); front[i + 3] = f * 255; }
  }
  for (const [name, dots] of [["stand", made], ["holder", front]]) {
    const out = join(dir, "out.png");
    writeFileSync(join(dir, "raw"), dots);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-i", join(dir, "raw"), out]);
    execFileSync("cwebp", ["-quiet", "-q", "86", "-alpha_q", "95", out, "-o", `public/landing/palace/${name}-${hour}.webp`]);
  }
}
rmSync(dir, { recursive: true });
