import { fire, type Kiln } from "./kiln";
import type { Scene } from "./Stage";

// The ground is worked out once, onto a map of the whole moon. Doing it for every
// dot of every frame is far too much for a sharp screen.
const GROUND: [string, string] = [
  `out vec2 vAt; void main() { vAt = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(vAt * 2.0 - 1.0, 0.0, 1.0); }`,
  `in vec2 vAt; out vec4 colour;
float some(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(some(i), some(i + vec3(1,0,0)), f.x), mix(some(i + vec3(0,1,0)), some(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(some(i + vec3(0,0,1)), some(i + vec3(1,0,1)), f.x), mix(some(i + vec3(0,1,1)), some(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float rough(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 3.1; a *= 0.5; } return s; }
// How high the ground is, with a bowl and a rim wherever something struck.
float ground(vec3 p) {
  float h = rough(p * 3.0) * 0.05, size = 4.4, deep = 0.03;
  for (int o = 0; o < 3; o++) {
    vec3 c = floor(p * size); float best = 9.0, r = 0.3;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 q = c + vec3(x, y, z); float k = some(q);
      vec3 m = q + 0.25 + 0.5 * vec3(k, some(q + 7.0), some(q + 13.0));
      float d = length(p * size - m) / (0.12 + 0.34 * k * k);
      best = min(best, d);
    }
    h += deep * (smoothstep(0.55, 1.0, best) - 1.0 + 0.55 * exp(-pow((best - 1.0) * 5.0, 2.0)));
    size *= 2.3; deep *= 0.42;
  }
  return h;
}
void main() {
  float a = (vAt.x * 2.0 - 1.0) * 3.14159265, b = (vAt.y - 0.5) * 3.14159265;
  vec3 p = vec3(sin(a) * cos(b), sin(b), cos(a) * cos(b));
  // Asked for in one place, for the program to stay small.
  float e = 0.012, h[4];
  for (int i = 0; i < 4; i++) h[i] = ground(p + e * vec3(i == 1, i == 2, i == 3));
  vec3 lean = vec3(h[1] - h[0], h[2] - h[0], h[3] - h[0]) / e;
  vec3 east = vec3(cos(a), 0.0, -sin(a)), north = cross(p, east);
  // Its slope to the east and the north, its dark seas, and its grain.
  colour = vec4(vec2(dot(lean, east), dot(lean, north)) * 0.25 + 0.5, smoothstep(0.46, 0.6, rough(p * 1.7 + 4.0)), rough(p * 14.0));
}`,
];
const MOON: [string, string] = [
  `out vec2 vAt; void main() { vAt = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; gl_Position = vec4(vAt, 0.0, 1.0); }`,
  `in vec2 vAt; out vec4 colour; uniform vec3 uFrom; uniform sampler2D uGround; uniform float uTurn, uBeat, uDots, uStrong, uReady;
void main() {
  float r = length(vAt) / 0.8;
  float air = exp(-max(r - 1.0, 0.0) * 9.0) * smoothstep(1.25, 1.02, r);
  vec4 halo = vec4(0.82, 0.84, 1.0, 1.0) * air * (0.32 + 0.3 * uBeat);
  if (r > 1.0) { colour = halo * uReady; return; }
  vec3 n = vec3(vAt / 0.8, sqrt(1.0 - r * r));
  float c = cos(uTurn), s = sin(uTurn);
  mat3 spin = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  vec3 p = spin * n;
  vec4 there = textureLod(uGround, vec2(atan(p.x, p.z) / 6.2831853, asin(clamp(p.y, -1.0, 1.0)) / 3.14159265) + 0.5, 0.0);
  vec3 east = normalize(vec3(p.z, 0.0, -p.x)), north = cross(p, east);
  vec2 slope = (there.xy - 0.5) * 4.0;
  vec3 m = normalize(n - transpose(spin) * (east * slope.x + north * slope.y) * 0.72);
  vec3 base = mix(vec3(0.98, 0.95, 0.92), vec3(0.58, 0.57, 0.68), there.z * 0.72) * (0.86 + 0.3 * there.a);
  float light = max(dot(m, normalize(uFrom)), 0.0);
  vec3 lit = base * (min(1.0, pow(light, 0.6) * uStrong) * 1.12 + vec3(0.09, 0.095, 0.19)) + vec3(0.3, 0.32, 0.6) * pow(1.0 - n.z, 3.0) * 0.35;
  float edge = smoothstep(1.0, 1.0 - 3.0 / uDots, r);
  colour = mix(halo, vec4(min(lit, 1.0), 1.0), edge) * uReady;
}`,
];

const MONTH = 29.530588853;
/** How far the moon is through its month, from one new moon to the next. */
export const phase = (when = Date.now()) => ((when - Date.UTC(2000, 0, 6, 18, 14)) / 86_400_000 / MONTH) % 1;

export interface Moon { phase: number; playing: boolean; beat: number }

const [WIDE, HIGH, STRIPS] = [2048, 1024, 16];
interface Map { picture: WebGLTexture; into: WebGLFramebuffer; done: number }

/** The map of the ground. While the page moves it is made a strip at a time, so that no frame is late. */
function ground(kiln: Kiln, strips: number): Map {
  const { gl } = kiln;
  const map = kiln.once<Map>("the moon's ground", () => {
    const [picture, into] = [gl.createTexture()!, gl.createFramebuffer()!];
    gl.bindTexture(gl.TEXTURE_2D, picture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, WIDE, HIGH);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { picture, into, done: 0 };
  });
  if (map.done < STRIPS) {
    const [view, cut] = [gl.getParameter(gl.VIEWPORT), gl.getParameter(gl.SCISSOR_BOX)];
    const next = Math.min(STRIPS, map.done + strips);
    // Nothing may read the map while it is drawn on.
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, map.into);
    gl.viewport(0, 0, WIDE, HIGH);
    gl.scissor(0, (map.done * HIGH) / STRIPS, WIDE, ((next - map.done) * HIGH) / STRIPS);
    gl.enable(gl.SCISSOR_TEST);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(kiln.once("nothing", () => gl.createVertexArray()));
    kiln.use("ground", GROUND, {});
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(view[0], view[1], view[2], view[3]);
    gl.scissor(cut[0], cut[1], cut[2], cut[3]);
    map.done = next;
  }
  return map;
}

/** Makes the map while nothing else is going on, well before the moon is reached. */
export function prepare(): () => void {
  const [later, never] = window.requestIdleCallback
    ? [(f: () => void) => window.requestIdleCallback(f, { timeout: 4000 }), window.cancelIdleCallback]
    : [(f: () => void) => window.setTimeout(f, 200), window.clearTimeout];
  const work = () => {
    const kiln = fire();
    if (kiln && ground(kiln, 1).done < STRIPS) next = later(work);
  };
  let next = later(work);
  return () => never(next);
}

/** The moon, lit as it is on the day. */
export const moon: Scene<Moon> = ({ kiln, gl, canvas, t, x, state, full }) => {
  const a = state.phase * Math.PI * 2;
  state.beat += ((state.playing ? 0.55 + 0.45 * Math.sin(t * 2.6) : 0) - state.beat) * 0.08;
  gl.disable(gl.DEPTH_TEST);
  gl.bindVertexArray(kiln.once("nothing", () => gl.createVertexArray()));
  const map = ground(kiln, full ? 1 : STRIPS);
  kiln.use("moon", MOON, { uGround: map.picture, uReady: map.done === STRIPS ? 1 : 0, uFrom: [Math.sin(a), 0.16, -Math.cos(a)], uTurn: 0.4 + Math.sin(t * 0.05) * 0.25 + x * 0.25, uStrong: 1 + 0.9 * Math.max(0, Math.cos(a)), uBeat: state.beat, uDots: canvas.width });
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
};
