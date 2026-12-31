/*
 * Cuts the pictures of the places on the way: `node tools/palace/worlds.mjs
 * garden.png library.png red.png walnut.png redgate.png`, all 2720 by 1530. Each
 * is the same on either side, so the left half is kept and the page mirrors it.
 * The green in the gateway is made clear, and where its edge is gets written out.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [W, H, HALF] = [2720, 1530, 1360];
const OUT = "public/landing/way";
const [garden, library, red, walnut, gate] = process.argv.slice(2);
const web = (from, name, how) => execFileSync("cwebp", ["-quiet", "-m", "6", ...how, from, "-o", `${OUT}/${name}.webp`]);
for (const [from, name, quality] of [[garden, "garden", "80"], [library, "library", "80"], [red, "red", "80"]]) web(from, name, ["-q", quality, "-crop", "0", "0", `${HALF}`, `${H}`]);
web(walnut, "walnut", ["-q", "82", "-crop", "0", "0", `${HALF}`, `${H}`, "-resize", "900", "0"]);

const dir = mkdtempSync(join(tmpdir(), "worlds-"));
const seen = execFileSync("ffmpeg", ["-v", "error", "-i", gate, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 1 << 28 });
const clear = Buffer.alloc(HALF * H * 4);
const edge = [];
for (let y = 0; y < H; y++) {
  let first = -1;
  for (let x = 0; x < HALF; x++) {
    const [i, o] = [(y * W + x) * 4, (y * HALF + x) * 4];
    const [r, g, b] = [seen[i], seen[i + 1], seen[i + 2]];
    const a = 1 - Math.min(1, Math.max(0, (g - Math.max(r, b) - 14) / 90));
    if (a < 0.5 && first < 0) first = x;
    clear[o] = a > 0.02 ? Math.min(255, r / Math.max(a, 0.35)) : 60;
    clear[o + 1] = a > 0.02 ? Math.min(g, Math.max(r, b)) : 26;
    clear[o + 2] = a > 0.02 ? b : 26;
    clear[o + 3] = Math.round(a * 255);
  }
  if (first >= 0) edge.push([first, y]);
}
writeFileSync(join(dir, "raw"), clear);
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${HALF}x${H}`, "-i", join(dir, "raw"), join(dir, "gate.png")]);
web(join(dir, "gate.png"), "redgate", ["-q", "82", "-alpha_q", "95", "-resize", "1160", "0"]);
console.log(JSON.stringify([edge[0], ...edge.filter((_, i) => i && i % 40 === 0), edge.at(-1)]));
rmSync(dir, { recursive: true });
