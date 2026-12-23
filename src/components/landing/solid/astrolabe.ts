import { SURAHS } from "@/lib/surahs";
import { camera, ease, grow, times, turn, unit, type Mat, type Vec } from "./maths";
import { hour, type Kiln } from "./kiln";
import type { Scene } from "./Stage";

const BRASS: Vec = [1, 0.68, 0.36];
const CORAL: Vec = [1, 0.42, 0.24];
const JADE: Vec = [0.1, 0.72, 0.55];

/** The outer hoop, with a mark for every surah, as long as its ayahs. */
const surahs = (kiln: Kiln) =>
  kiln.shape("astrolabe surahs", (s) => {
    s.hoop(1, 0.07, 0.035, BRASS);
    s.hoop(0.915, 0.012, 0.05, BRASS);
    SURAHS.forEach(({ ayahs, madinan }, i) => {
      const angle = (i / SURAHS.length) * Math.PI * 2;
      s.spoke(angle, 0.99, 1.03 + 0.17 * Math.sqrt(ayahs / 286), 0.02, 0.022, madinan ? JADE : CORAL, i, 0.35);
    });
  });
/** The next one in, with a star for every juz. */
const juzs = (kiln: Kiln) =>
  kiln.shape("astrolabe juzs", (s) => {
    s.hoop(0.86, 0.055, 0.03, BRASS);
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      s.star(0.034, 0.034, 0.05, [1, 0.86, 0.6], a, [Math.sin(a) * 0.8325, 0, Math.cos(a) * 0.8325], 0.25);
    }
  });
const hoop = (kiln: Kiln) => kiln.shape("astrolabe hoop", (s) => s.hoop(0.76, 0.022, 0.09, BRASS));
/** The ornament of the site, one star inside another. */
const stars = (kiln: Kiln) =>
  kiln.shape("astrolabe stars", (s) => {
    s.star(0.7, 0.045, 0.035, BRASS);
    s.star(0.46, 0.034, 0.05, BRASS, Math.PI / 8);
    s.star(0.27, 0.022, 0.07, BRASS);
  });
const lamp = (kiln: Kiln) => kiln.shape("astrolabe lamp", (s) => s.ball(0.085, [1, 0.86, 0.6], 1.6));

interface Pose {
  /** From the middle of the canvas, in half its height. */
  at: (p: number, tall: boolean) => [number, number];
  size: (p: number, tall: boolean) => number;
  /** How much of the air is before it by day, and by night. */
  far?: [number, number];
}

/**
 * An astrolabe, as Muslims have found the hour of prayer with, but its marks
 * are the Quran's own: 114 surahs around the outer hoop, and 30 juzs on the next.
 */
const astrolabe = ({ at, size, far = [0, 0] }: Pose): Scene => ({ kiln, w, h, p, t, x, y, dark }) => {
  const wide = w / h;
  const lens = camera([0, 0, 5], [0, 0, 0], 0.5, wide);
  const [dx, dy] = at(p, wide < 0.8);
  const see = times(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, dx / wide, dy, 0, 1]), lens);
  const all = times(turn("x", 0.25 - y * 0.12), turn("y", x * 0.22), grow(size(p, wide < 0.8)));
  // Every hoop goes its own way, and as the page goes by they come into line.
  const apart = 1 - ease(0, 0.7, p) * 0.75;
  const facing = turn("x", Math.PI / 2);
  const put = (...way: Mat[]) => times(all, ...way, facing);
  const values = { uSee: see, uEye: [0, 0, 5], uSun: unit([0.45, 0.35, dark ? 0.7 : 0.25]), ...hour(dark), uRough: 0.3, uFar: far[+dark], uHaze: dark ? [0.3, 0.24, 0.56] : [0.96, 0.8, 0.86] };
  const spin = t * 0.05 + p * 1.6;
  kiln.solid(surahs(kiln), { ...values, uPut: put(turn("y", 0.5 * apart * Math.sin(t * 0.16)), turn("x", -0.55 * apart), turn("z", spin)) });
  kiln.solid(juzs(kiln), { ...values, uPut: put(turn("x", 0.95 * apart), turn("y", 0.35 * apart * Math.cos(t * 0.13)), turn("z", -spin * 1.7)) });
  kiln.solid(hoop(kiln), { ...values, uPut: put(turn("y", 1.15 * apart + t * 0.07), turn("x", 0.3)) });
  kiln.solid(stars(kiln), { ...values, uPut: put(turn("y", 0.42 * apart * Math.sin(t * 0.21 + 1)), turn("x", 0.3 * apart), turn("z", t * 0.04)) });
  kiln.solid(lamp(kiln), { ...values, uPut: all });
  const warm: Vec = dark ? [0.75, 0.72, 1] : [1, 0.82, 0.5];
  kiln.glow(see, [0, 0, 0], 0.62 * size(p, wide < 0.8), warm, 0.95, wide, 2.6);
};

/** Behind the first words, coming up from the mountains with the sun. */
export const overMountains = astrolabe({
  at: (p, tall) => (tall ? [0, 0.08 + p * 0.3] : [0, 0.06 + p * 0.34]),
  size: (p, tall) => (tall ? 0.5 : 1) + p * 0.16,
  far: [0.56, 0.5],
});
/** Beside the questions, near to. */
export const besideQuestions = astrolabe({ at: () => [0, 0], size: () => 0.95 });
/** Over the last mountains. */
export const overTheEnd = astrolabe({
  at: (p, tall) => [0, (tall ? -0.5 : -0.62) + p * 0.7],
  size: (_, tall) => (tall ? 0.4 : 0.62),
});
