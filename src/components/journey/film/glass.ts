import * as THREE from "three";
import { ARCHWAY, AT, FOOT, MID } from "./gate";
import { drawing } from "./kit";
import { clamp, some } from "./time";

/*
 * A window of coloured glass in a gateway, with the next place behind it. It
 * cracks as the mushaf comes near, and opens before the mushaf is there: every
 * piece goes outward, so that nothing ever touches it. How far it has come is
 * told in metres and not in seconds, and it goes back as you do.
 */

/** Half a pane across, and half of it up. */
const [ACROSS, UPWARD] = [0.42, 0.62];
/** How long before the mushaf is at the window the first piece goes, in metres. */
export const AHEAD = 3.5;

const FLY = /* glsl */ `
attribute vec2 middle; attribute vec4 seed; attribute vec4 bar; attribute vec3 tone;
uniform float went, time, heart; varying vec2 vFrom; varying vec3 vTone, vNormal_, vTo, vTo_; varying vec4 vBar, vAt; varying float vGone, vSeed;
mat3 turn(vec3 n, float a) { float s = sin(a), c = cos(a), o = 1.0 - c; return mat3(o*n.x*n.x+c, o*n.x*n.y+n.z*s, o*n.z*n.x-n.y*s, o*n.x*n.y-n.z*s, o*n.y*n.y+c, o*n.y*n.z+n.x*s, o*n.z*n.x+n.y*s, o*n.y*n.z-n.x*s, o*n.z*n.z+c); }
void main() {
  vec2 from = middle - vec2(0.0, heart); float d = max(length(from), 0.05);
  // The ones in the middle go first.
  float s = max(0.0, went - d * 0.3 * (0.6 + seed.w * 0.8)), k = 1.0 - exp(-s * 0.62);
  vec2 way = normalize(from + (seed.xy - 0.5) * 0.3);
  vec3 to = vec3(way * k * (0.9 + 2.2 * seed.x + 1.5 * max(0.0, 2.3 - d)), k * (0.35 + 4.6 * seed.y * seed.y));
  to.y -= min(s, 12.0) * min(s, 12.0) * 0.014 * (0.4 + seed.z);
  mat3 r = turn(normalize(vec3(seed.xyz - 0.5) + vec3(0.01)), k * (1.5 + 6.0 * seed.z) + k * time * (seed.w - 0.5) * 1.3);
  vec4 p = modelMatrix * vec4(r * vec3(position.xy - middle, 0.0) * mix(1.0, 0.86, k) + vec3(middle, 0.0) + to, 1.0);
  vFrom = position.xy; vTone = tone; vBar = bar; vGone = k; vSeed = seed.x; vNormal_ = r * vec3(0.0, 0.0, 1.0); vTo_ = cameraPosition - p.xyz; vTo = normalize(vTo_);
  vAt = projectionMatrix * viewMatrix * p; gl_Position = vAt;
}`;
const PANE = /* glsl */ `
uniform sampler2D map, shape; uniform float clear, crack, wide, heart, shine; uniform vec3 keep, lead, glow;
varying vec2 vFrom; varying vec3 vTone, vNormal_, vTo, vTo_; varying vec4 vBar, vAt; varying float vGone, vSeed; uniform vec3 haze; uniform float thick;
float some(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(some(i), some(i + vec2(1.0, 0.0)), f.x), mix(some(i + vec2(0.0, 1.0)), some(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float a = texture2D(shape, vec2(vFrom.x / 6.4 + 0.5, vFrom.y / 8.0)).r;
  if (a < 0.01) discard;
  // What is behind it, bent as glass bends it. The mushaf is never seen in it.
  vec2 at = vAt.xy / vAt.w * 0.5 + 0.5;
  vec2 wave = vec2(noise(vFrom * 5.0), noise(vFrom * 5.0 + 7.0)) - 0.5;
  at += wave * 0.022 + (vec2(vSeed, fract(vSeed * 7.0)) - 0.5) * 0.03 + vNormal_.xy * 0.05 * vGone;
  vec2 off = (at - keep.xy) * vec2(wide, 1.0); float r = length(off);
  if (r < keep.z) at = keep.xy + off / max(r, 0.001) * keep.z / vec2(wide, 1.0);
  vec3 far = mix(glow, texture2D(map, clamp(at, 0.002, 0.998)).rgb, clear);
  float face = abs(dot(normalize(vNormal_), vTo));
  vec3 c = far * mix(vTone * 1.5, mix(vec3(1.0), vTone, 0.55), vGone) + vTone * shine * (0.55 + 0.5 * noise(vFrom * 1.7)) * (1.0 - vGone * 0.8);
  // It shines where it is turned to the light.
  vec3 h = normalize(vTo + normalize(vec3(-0.4, 0.7, 0.55)));
  c += (pow(max(0.0, abs(dot(normalize(vNormal_), h))), 60.0) * 2.4 + pow(1.0 - face, 3.0) * 0.7) * vGone * mix(vec3(1.0), vTone, 0.35);
  // Lead between the panes, and light along what is broken.
  float seam = 1.0 - smoothstep(0.016, 0.03, vBar.z * vBar.w);
  c = mix(c, lead, seam * (1.0 - vGone));
  float cut = min(min(vBar.x, vBar.y) * 0.4, vBar.z * vBar.w), here = max(smoothstep(0.0, 0.5, crack * 5.6 - length(vFrom - vec2(0.0, heart))) , vGone);
  // The same mist is before it as before its wall.
  c = mix(c, haze, (1.0 - exp(-length(vTo_) * thick)) * (1.0 - vGone));
  c += (1.0 - smoothstep(0.0, 0.016, cut)) * here * mix(vec3(1.0, 0.97, 0.9), vTone, 0.25) * mix(0.75, 0.9, vGone);
  gl_FragColor = vec4(c, a * mix(1.0, 0.8, vGone));
}`;

/** A window in a gateway that has this edge. `behind` is the next place as it is seen from here, and `glow` the light of it from too far off to see it. */
export function glass(behind: THREE.Texture, glow: string, haze: { value: THREE.Color }, thick: { value: number }, tones: string[], leading: string, shine: number, small: boolean, edge: number[][] = ARCHWAY) {
  const [a, b] = small ? [ACROSS * 1.25, UPWARD * 1.25] : [ACROSS, UPWARD];
  const lists: Record<"position" | "middle" | "seed" | "bar" | "tone", number[]> = { position: [], middle: [], seed: [], bar: [], tone: [] };
  const colours = tones.map((t) => new THREE.Color(t));
  let n = 0;
  for (let j = 0; j * b < 8.6; j++)
    for (let i = -5; i <= 5; i++) {
      const [x, y] = [i * 2 * a + (j % 2) * a, j * b];
      if (Math.abs(x) > 3.6) continue;
      const seed = Math.abs(Math.round((x / a) * 1)) * 13.7 + j * 4.1;
      const tone = colours[Math.floor(some(seed) * colours.length)];
      const corners = [[x + a, y], [x, y + b], [x - a, y], [x, y - b]];
      // Where it breaks from is never quite in the middle.
      const heart = [x + (some(n * 1.3) - 0.5) * a * 0.9, y + (some(n * 2.7) - 0.5) * b * 0.9];
      corners.forEach((from, k) => {
        const to = corners[(k + 1) % 4];
        const part = 0.3 + some(n * 3.1 + k) * 0.4;
        const mid = [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part];
        const tall = Math.abs((to[0] - from[0]) * (from[1] - heart[1]) - (from[0] - heart[0]) * (to[1] - from[1])) / Math.hypot(to[0] - from[0], to[1] - from[1]);
        for (const [p, q] of [[from, mid], [mid, to]]) {
          const three = [p, q, heart];
          const middle = [0, 1].map((d) => (p[d] + q[d] + heart[d]) / 3);
          const s = [some(n * 1.7), some(n * 2.9), some(n * 4.3), some(n * 6.1)];
          three.forEach((v, m) => {
            lists.position.push(v[0], v[1], 0);
            lists.middle.push(...middle);
            lists.seed.push(...s);
            lists.bar.push(m === 0 ? 1 : 0, m === 1 ? 1 : 0, m === 2 ? 1 : 0, tall);
            lists.tone.push(tone.r, tone.g, tone.b);
          });
          n++;
        }
      });
    }
  const g = new THREE.BufferGeometry();
  for (const [name, wide] of [["position", 3], ["middle", 2], ["seed", 4], ["bar", 4], ["tone", 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(lists[name], wide));
  const shape = drawing(256, 320, (pen) => {
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, 256, 320);
    pen.fillStyle = "#fff";
    const line = edge.map(([x, y]) => [(MID - x) * AT, (FOOT - y) * AT]);
    pen.beginPath();
    for (const [x, y] of [...line.map(([x, y]) => [-x, y]).reverse(), ...line]) pen.lineTo((x / 6.4 + 0.5) * 256, (1 - y / 8) * 320);
    pen.fill();
  }, false);
  const own = { map: { value: behind }, shape: { value: shape }, went: { value: -9 }, crack: { value: 0 }, time: { value: 0 }, clear: { value: 0 }, glow: { value: new THREE.Color(glow) }, haze, thick, wide: { value: 1.6 }, heart: { value: 3.6 }, shine: { value: shine }, keep: { value: new THREE.Vector3(0.5, 0.5, 0) }, lead: { value: new THREE.Color(leading) } };
  const none = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  none.needsUpdate = true;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: FLY, fragmentShader: PANE, uniforms: own, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return {
    mesh,
    /** `went` is how far the mushaf is past where the glass opens for it, `heart` how high it goes through, `keep` where it is in the window, and how large, and `clear` how well one sees through it: less than nothing is not at all, from another place. */
    set(went: number, heart: number, clear: number, time: number, wide: number, keep: THREE.Vector3) {
      // What it shows is being drawn, when this is only seen from another place.
      own.map.value = clear < 0 ? none : behind;
      own.clear.value = Math.max(0, clear);
      own.went.value = went;
      own.crack.value = clamp((went + 2.6) / 2.6);
      own.heart.value = heart;
      own.time.value = time;
      own.wide.value = wide;
      own.keep.value.copy(keep);
    },
  };
}
export type Glass = ReturnType<typeof glass>;
