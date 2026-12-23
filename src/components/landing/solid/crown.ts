import { SURAHS } from "@/lib/surahs";
import { between, camera, cross, ease, project, sub, times, unit, type Mat, type Vec } from "./maths";
import { hour, IN, LIGHT, type Kiln, type Value } from "./kiln";
import type { Scene } from "./Stage";

/** How far from the middle the blades stand. */
const FOOT = 0.6;
const long = (ayahs: number) => 0.12 + 0.86 * Math.sqrt(ayahs / 286);
const WIDE = 0.0125;

const BLADES: [string, string] = [
  `${IN}
uniform mat4 uSee; uniform float uOpen, uGrown, uOn, uFlip, uTime;
out vec3 vAt, vFace, vColour; out float vUp, vOn;
void main() {
  float id = aOwn.x, angle = id / 114.0 * 6.2831853;
  vec3 radial = vec3(sin(angle), 0.0, cos(angle)), side = vec3(cos(angle), 0.0, -sin(angle)), up = vec3(0.0, 1.0, 0.0);
  vOn = 1.0 - min(1.0, abs(id - uOn));
  // They open one after another, like petals, and breathe a little.
  float open = smoothstep(0.0, 1.0, clamp(uOpen * 1.5 - 0.5 * (0.5 + 0.5 * cos(angle)), 0.0, 1.0));
  float lean = mix(0.10, 1.5707, open) + 0.02 * sin(uTime * 0.8 + id * 0.35) * (1.0 - open);
  vec3 way = up * cos(lean) + radial * sin(lean), out_ = radial * cos(lean) - up * sin(lean);
  float len = aOwn.y * smoothstep(0.0, 1.0, clamp(uGrown * 3.0 - id / 57.0, 0.0, 1.0)) * (1.0 + 0.1 * vOn);
  float spread = 1.0 + 0.9 * aAt.y * len * sin(lean) + vOn * 0.9;
  vec3 p = radial * ${FOOT.toFixed(2)} + side * aAt.x * spread + way * aAt.y * len - out_ * aAt.z * (1.0 + vOn);
  p.y += 0.015;
  vFace = side * aFace.x + way * aFace.y - out_ * aFace.z;
  p.y *= uFlip; vFace.y *= uFlip;
  vAt = p; vColour = aColour; vUp = aAt.y;
  gl_Position = uSee * vec4(p, 1.0);
}`,
  `${LIGHT}
in vec3 vAt, vFace, vColour; in float vUp, vOn; out vec4 colour;
uniform float uAlpha, uFlip;
void main() {
  vec3 base = mix(vColour, vec3(1.0), vOn);
  // Glass: lit from the light in the middle, most at its foot.
  vec3 c = lit(base, normalize(vFace), vAt, 0.25, 0.18) * 0.75;
  c += base * mix(1.15, 0.42, vUp) + vec3(1.0, 0.72, 0.4) * 0.8 * pow(1.0 - vUp, 5.0);
  float a = uAlpha * (uFlip < 0.0 ? exp(vAt.y * 2.6) : 1.0);
  colour = vec4(film(c), 1.0) * a;
}`,
];

/** The 604 pages, as dust around the light, and the 30 juzs, as stars among them. */
const DUST: [string, string] = [
  `layout(location=0) in vec4 aAt; uniform mat4 uSee; uniform float uOut, uTime, uBig, uClear; out float vJuz; out float vSeen;
void main() {
  float turn = aAt.x + uTime * 0.025 * (1.0 + aAt.w) + (1.0 - uOut) * 2.4;
  float r = mix(0.35, aAt.y, uOut);
  vec4 p = uSee * vec4(sin(turn) * r, aAt.z * (0.4 + uOut * 0.6) + 0.02 * sin(uTime + aAt.x * 9.0), cos(turn) * r, 1.0);
  vJuz = aAt.w; vSeen = uOut;
  // The words on the left are kept clear.
  vSeen *= mix(1.0, smoothstep(-0.34, 0.02, p.x / p.w), uClear);
  gl_Position = p; gl_PointSize = uBig * mix(1.0, 3.2, aAt.w) / p.w;
}`,
  `in float vJuz, vSeen; out vec4 colour;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = length(q);
  float cross_ = max(0.0, 1.0 - d) * (exp(-abs(q.x) * 14.0) + exp(-abs(q.y) * 14.0));
  float a = mix(smoothstep(1.0, 0.3, d), min(1.0, cross_ + smoothstep(0.42, 0.18, d)), vJuz) * vSeen;
  colour = vec4(mix(vec3(1.0, 0.78, 0.66), vec3(1.0, 0.9, 0.62), vJuz), 1.0) * a;
}`,
];

const blades = (kiln: Kiln) =>
  kiln.once("blades", () => {
    const points: number[] = [];
    SURAHS.forEach(({ ayahs, madinan }, id) => {
      const colour: Vec = madinan ? [0.08, 0.78, 0.6] : [1, 0.38, 0.22];
      // A blade with a bevelled front and a pointed top.
      const outline: [number, number][] = [[-1, 0], [-1, 0.93], [0, 1], [1, 0.93], [1, 0]];
      const [front, back] = [0.013, -0.013];
      const at = (x: number, y: number, z: number): Vec => [x * WIDE, y, z];
      const add = (a: Vec, b: Vec, c: Vec) => {
        const n = unit(cross(sub(b, a), sub(c, a)));
        // Their length is a matter for the shader, which would flatten a face that leans along it.
        for (const v of [a, b, c]) points.push(...v, ...n, ...colour, id, long(ayahs));
      };
      for (let i = 0; i < outline.length - 1; i++) {
        const [[x1, y1], [x2, y2]] = [outline[i], outline[i + 1]];
        add(at(x1, y1, back), at(x1, y1, 0), at(x2, y2, 0));
        add(at(x1, y1, back), at(x2, y2, 0), at(x2, y2, back));
        add(at(x1, y1, 0), at(0, Math.min(y1, 0.9), front), at(0, Math.min(y2, 0.9), front));
        add(at(x1, y1, 0), at(0, Math.min(y2, 0.9), front), at(x2, y2, 0));
      }
      add(at(-1, 0, back), at(1, 0.93, back), at(-1, 0.93, back));
      add(at(-1, 0, back), at(1, 0, back), at(1, 0.93, back));
    });
    return kiln.buffer(points, [3, 3, 3, 2]);
  });

const dust = (kiln: Kiln) =>
  kiln.once("dust", () => {
    const some = (n: number) => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1;
    const points: number[] = [];
    for (let i = 0; i < 604; i++) points.push((i / 604) * Math.PI * 2, 1.66 + some(i) * 0.75, (some(i + 700) - 0.5) * 0.34, 0);
    for (let i = 0; i < 30; i++) points.push((i / 30) * Math.PI * 2, 1.74, 0, 1);
    return kiln.buffer(points, [4]);
  });

export interface Crown {
  on: number;
  /** Where each blade is on the canvas: its foot and its tip. */
  rays: Float32Array;
}

/** Every surah as a blade of glass. They stand as a crown, and open into a sun. */
export const crown: Scene<Crown> = ({ kiln, gl, canvas, w, h, p, t, x, y, dark, state }) => {
  const wide = w / h;
  const tall = wide < 0.9;
  const open = ease(0.1, 0.62, p);
  const rise = between(0.2, 1.47, ease(0.04, 0.7, p)) - y * 0.05 * (1 - open);
  const round = t * 0.03 * (1 - open) + p * 0.9 + x * 0.12;
  const far = between(tall ? 5 : 3.3, tall ? 7.9 : 5.1, open) * (tall ? Math.max(1, 0.5 / wide) : 1);
  const eye: Vec = [Math.sin(round) * Math.cos(rise) * far, Math.sin(rise) * far, Math.cos(round) * Math.cos(rise) * far];
  const aim: Vec = [0, between(0.42, 0, open), 0];
  // The words stand to the left on a wide screen, and the crown makes room.
  const [dx, dy] = tall ? [0, -0.15] : [between(0.34, 0.36, open), 0.02];
  const lens = camera(eye, aim, 0.62, wide, [Math.sin(round) * -0.02, 1, Math.cos(round) * -0.02]);
  const see: Mat = times(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, dx, dy, 0, 1]), lens);
  const grown = ease(-0.02, 0.1, p + 0.08);
  const values: Record<string, Value> = {
    uSee: see, uEye: eye, uSun: unit([0.3, 0.8, 0.4]), ...hour(true), uSunlight: [1, 0.72, 0.6], uLow: dark ? [0.4, 0.34, 0.8] : [0.85, 0.4, 0.62],
    uOpen: open, uGrown: grown, uOn: state.on, uTime: t,
  };
  const all = blades(kiln);
  // Under it the floor is polished.
  kiln.use("blades", BLADES, { ...values, uFlip: -1, uAlpha: 0.3 * (1 - open) });
  if (open < 1) kiln.draw(all);
  kiln.glow(see, [0, 0.05, 0], between(1.5, 1.15, open), [1, 0.42, 0.16], 0.85, wide, 2.2);
  kiln.glow(see, [0, 0.12, 0], between(0.75, 0.62, open), [1, 0.78, 0.42], 0.9, wide, 1.6);
  kiln.use("dust", DUST, { uSee: see, uOut: ease(0.02, 0.6, p), uTime: t, uClear: +!tall, uBig: (canvas.width / w) * (tall ? 14 : 19) });
  gl.depthMask(false);
  kiln.draw(dust(kiln), gl.POINTS);
  gl.depthMask(true);
  kiln.use("blades", BLADES, { ...values, uFlip: 1, uAlpha: 1 });
  kiln.draw(all);
  // Something dark before the light, for the name to stand on.
  const [cx, cy, depth] = project(see, [0, between(0.16, 0.02, open), 0], w, h);
  const size = ((FOOT * 0.94) / Math.tan(0.31) / depth) * h * between(0.55, 1, open);
  const box = canvas.parentElement!.style;
  box.setProperty("--cx", `${cx.toFixed(1)}px`);
  box.setProperty("--cy", `${cy.toFixed(1)}px`);
  box.setProperty("--core", `${size.toFixed(1)}px`);
  box.setProperty("--named", ease(0.22, 0.42, p).toFixed(3));

  for (let i = 0; i < SURAHS.length; i++) {
    const a = (i / SURAHS.length) * Math.PI * 2;
    const e = Math.min(1, Math.max(0, open * 1.5 - 0.5 * (0.5 + 0.5 * Math.cos(a))));
    const lean = between(0.1, Math.PI / 2, e * e * (3 - 2 * e));
    const l = long(SURAHS[i].ayahs);
    const r = FOOT + Math.sin(lean) * l;
    const [x1, y1] = project(see, [Math.sin(a) * FOOT, 0, Math.cos(a) * FOOT], w, h);
    const [x2, y2] = project(see, [Math.sin(a) * r, Math.cos(lean) * l, Math.cos(a) * r], w, h);
    state.rays.set([x1, y1, x2, y2], i * 4);
  }
};
