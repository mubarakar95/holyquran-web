/*
 * Takes the blue from round the phone of phone.ts: node bake-phone.mjs <folder> <out>
 * <folder> holds day.png and night.png, both over (0, 0, 255). Also says where its screen is.
 */
import { clamp, from, run, webp } from "./lib.mjs";

const [w, h] = [2560, 1440];
for (const name of ["day", "night"]) {
  const got = run(["-i", `${from}/${name}.png`, "-vf", `scale=${w}:${h}:flags=lanczos`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  const made = Buffer.alloc(w * h * 4);
  const blue = Float32Array.from({ length: w * h }, (_, i) => (got[i * 3 + 2] - Math.max(got[i * 3], got[i * 3 + 1])) / 255);
  // Only what is beside the blue lets it through.
  const edge = (i) => {
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (blue[i + y * w + x] > 0.85) return true;
    return false;
  };
  for (let i = 0; i < w * h; i++) {
    const [r, g, b] = got.subarray(i * 3, i * 3 + 3);
    const a = blue[i] < 0.6 && !edge(i) ? 1 : 1 - clamp((blue[i] + 0.12) / 0.8);
    if (a < 0.02) continue;
    const [r1, g1, b1] = [r / a, g / a, (b - (1 - a) * 255) / a];
    // What is left of the blue goes too: by day nothing here is violet, and by night the moon is a little blue.
    const most = name === "day" ? Math.min(r1, g1) + Math.abs(r1 - g1) * 0.35 : Math.max(r1, g1) * (a < 0.98 ? 1.05 : 1.3);
    made.set([Math.min(255, r1), Math.min(255, g1), clamp(Math.min(b1, most), 0, 255), a * 255], i * 4);
  }
  run(["-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-i", "-", `${from}/${name}-cut.png`], made);
  webp(`${name}-cut`, name, ["-q", "84", "-alpha_q", "92"]);
  // The black glass: its edges on some lines across, and on some lines down.
  const dark = (x, y) => Math.max(...got.subarray((y * w + x) * 3, (y * w + x) * 3 + 3)) < 26;
  const run1 = (at, from1, to) => { let i = from1; const d = Math.sign(to - from1); while (i !== to && at(i)) i += d; return i - d; };
  const mid = 1290;
  console.log(name, "across", [300, 500, 700].map((y) => [y, run1((x) => dark(x, y), mid, 0), run1((x) => dark(x, y), mid, w)]).join(" | "), "down", [1200, 1290, 1380].map((x) => [x, run1((y) => dark(x, y), 500, 0), run1((y) => dark(x, y), 500, h)]).join(" | "));
}
