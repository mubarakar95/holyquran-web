import { camera, ease, type Vec } from "./maths";
import type { Kiln } from "./kiln";
import type { Scene } from "./Stage";

const STEPS = 48;
const ARCH: [string, string] = [
  `layout(location=0) in vec4 aEnds; layout(location=1) in vec4 aOwn;
uniform mat4 uSee; uniform float uWide, uSpan, uTall, uFlip, uThin, uTime; out float vAlong, vSide, vHue, vOn, vId;
vec3 at(float u) {
  float a = u * 3.14159265, mid = (aEnds.x + aEnds.y) * 0.5, half_ = (aEnds.y - aEnds.x) * 0.5;
  float high = uTall * (0.10 + 0.9 * pow(abs(half_) * 2.0, 0.62));
  return vec3((mid - cos(a) * half_) * uSpan, sin(a) * high * uFlip, aEnds.z);
}
void main() {
  float u = aOwn.x;
  vec4 a = uSee * vec4(at(u), 1.0), b = uSee * vec4(at(u + 0.012), 1.0);
  vec2 way = normalize((b.xy / b.w - a.xy / a.w) * vec2(uWide, 1.0) + 1e-6);
  float thick = uThin * (1.0 + aOwn.z * 2.6);
  a.xy += vec2(-way.y / uWide, way.x) * aOwn.y * thick * a.w;
  vAlong = u; vSide = aOwn.y; vHue = aEnds.w; vOn = aOwn.z; vId = aOwn.w;
  gl_Position = a;
}`,
  `in float vAlong, vSide, vHue, vOn, vId; out vec4 colour; uniform float uDrawn, uTime, uAlpha, uDark;
void main() {
  // Each is thrown across in its turn, and light runs along it now and then.
  float here = clamp(uDrawn * 1.7 - vId * 0.7, 0.0, 1.0);
  if (vAlong > here) discard;
  float soft = 1.0 - smoothstep(0.25, 1.0, abs(vSide));
  float run = fract(uTime * 0.09 + vId * 7.0) * 1.6 - 0.3;
  float spark = exp(-pow((vAlong - run) * 14.0, 2.0));
  vec3 c = mix(mix(vec3(1.0, 0.42, 0.16), vec3(0.92, 0.12, 0.52), smoothstep(0.0, 0.5, vHue)), vec3(0.36, 0.24, 0.98), smoothstep(0.5, 1.0, vHue));
  c = mix(c, vec3(1.0, 0.86, 0.62), uDark * 0.35);
  c = mix(c, vec3(1.0), max(spark * 0.75, vOn));
  colour = vec4(c, 1.0) * soft * uAlpha * min(1.0, 0.5 + spark + vOn) * mix(1.0, 0.8, vOn);
}`,
];

/** Where two ayahs that are alike stand in the Quran, from 0 to 1. */
export type Alike = [number, number];
export interface Arches { pairs: Alike[]; shown: Alike }

const lines = (kiln: Kiln, { pairs, shown }: Arches) =>
  kiln.once(pairs, () => {
    const points: number[] = [];
    [...pairs, shown].forEach(([a, b], i) => {
      const on = +(i === pairs.length);
      // The Quran is read from the right.
      const ends = [0.5 - Math.max(a, b), 0.5 - Math.min(a, b), on ? 0.1 : ((i * 0.618) % 1) * -1.6, on ? 0.5 : (i * 0.381) % 1];
      const id = i / pairs.length;
      for (let s = 0; s < STEPS; s++)
        for (const [u, side] of [[s, -1], [s, 1], [s + 1, 1], [s, -1], [s + 1, 1], [s + 1, -1]]) points.push(...ends, u / STEPS, side, on, on ? 0.3 : id);
    });
    return kiln.buffer(points, [4, 4]);
  });

/** An arch over the water for every two ayahs that are alike. */
export const arches: Scene<Arches> = ({ kiln, gl, w, h, p, t, x, dark, state }) => {
  const wide = w / h;
  const angle = 0.5;
  const eye: Vec = [x * 0.35, 0.58, 6];
  // The water's edge lies a little under the middle of the picture.
  const see = camera(eye, [x * 0.05, 0.34, 0], angle, wide);
  const across = Math.tan(angle / 2) * 6 * 2 * wide;
  const all = lines(kiln, state);
  const values = { uSee: see, uWide: wide, uSpan: across * 0.94, uTall: Math.min(1.02, 0.4 + across * 0.13), uThin: Math.max(0.0022, 1.5 / h), uTime: t, uDrawn: ease(0.1, 0.5, p), uDark: +dark };
  gl.disable(gl.DEPTH_TEST);
  kiln.use("arch", ARCH, { ...values, uFlip: -0.5, uAlpha: dark ? 0.22 : 0.2 });
  kiln.draw(all);
  kiln.use("arch", ARCH, { ...values, uFlip: 1, uAlpha: 0.95 });
  kiln.draw(all);
  gl.enable(gl.DEPTH_TEST);
};
