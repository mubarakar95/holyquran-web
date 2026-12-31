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
/** How thick it is. */
const THICK = 0.02;
/** How long before the mushaf is at the window the first piece goes, in metres. */
export const AHEAD = 3.5;

const FLY = /* glsl */ `
attribute vec2 middle; attribute vec4 seed; attribute vec2 rim;
uniform float went, time, heart; varying vec2 vFrom, vRim; varying vec3 vFlat, vNormal_, vTo_; varying vec4 vAt; varying float vGone, vSeed;
mat3 turn(vec3 n, float a) { float s = sin(a), c = cos(a), o = 1.0 - c; return mat3(o*n.x*n.x+c, o*n.x*n.y+n.z*s, o*n.z*n.x-n.y*s, o*n.x*n.y-n.z*s, o*n.y*n.y+c, o*n.y*n.z+n.x*s, o*n.z*n.x+n.y*s, o*n.y*n.z-n.x*s, o*n.z*n.z+c); }
void main() {
  // A chip is there only once the glass round it has gone.
  float chip = step(1.5, rim.y);
  vec2 from = middle - vec2(0.0, heart); float d = max(length(from), 0.05);
  // It goes from where it was struck, and a piece farther out holds a little longer.
  float s = max(0.0, went - d * 0.34 * (0.7 + seed.w * 0.6)), k = 1.0 - exp(-s * mix(0.62, 0.85, chip));
  vec2 way = normalize(from + (seed.xy - 0.5) * 0.35);
  vec3 to = vec3(way * k * (0.9 + 2.0 * seed.x + 1.5 * max(0.0, 2.3 - d) + chip * 1.3 * seed.z), k * (0.3 + 4.8 * seed.y * seed.y + chip * 2.0 * seed.w));
  float fall = min(s, 14.0); to.y += k * 0.5 * seed.z - fall * fall * 0.03 * (0.6 + 0.8 * seed.w);
  // The small ones spin, and the large ones only lean over.
  float light = mix(1.0, 2.6, chip) * (0.5 + 1.2 * seed.z);
  mat3 r = turn(normalize(vec3(seed.x - 0.5, seed.y - 0.5, (seed.z - 0.5) * 0.4) + vec3(0.01)), k * (0.6 + 2.6 * light) + k * time * (seed.w - 0.5) * light);
  vec3 own = r * vec3(position.xy - middle, position.z) * mix(1.0, step(0.001, s), chip);
  vec3 at = vec3(middle, 0.0) + to;
  // What comes down to the floor stays there, and lies flat on it.
  float down = smoothstep(0.55, 0.0, at.y) * step(0.001, s);
  at.y = max(at.y, 0.015 + seed.x * 0.02); own.y *= mix(1.0, 0.04, down);
  vec4 p = modelMatrix * vec4(at + own, 1.0);
  vFrom = position.xy; vRim = rim; vGone = k; vSeed = seed.x; vFlat = normal;
  vNormal_ = normalize(mix(r * normal, vec3(0.0, 1.0, 0.0), down * 0.9)); vTo_ = cameraPosition - p.xyz;
  vAt = projectionMatrix * viewMatrix * p; gl_Position = vAt;
}`;
const PANE = /* glsl */ `
uniform sampler2D map, shape; uniform float clear, crack, wide, heart, shine, thick; uniform vec3 keep, lead, glow, haze, tones[6]; uniform vec2 half_;
varying vec2 vFrom, vRim; varying vec3 vFlat, vNormal_, vTo_; varying vec4 vAt; varying float vGone, vSeed;
float some(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(some(i), some(i + vec2(1.0, 0.0)), f.x), mix(some(i + vec2(0.0, 1.0)), some(i + vec2(1.0, 1.0)), f.x), f.y); }
// Blown glass is never flat: it has waves, and long streaks from when it was drawn out.
float wave(vec2 p) { return noise(p * 2.6) * 0.5 + noise(p * vec2(9.0, 1.7) + 4.0) * 0.22 + noise(p * 11.0) * 0.05; }
/** What the place it is in looks like in it: light over it, dark under it, and two tall windows. */
vec3 room(vec3 d) {
  float up = d.y * 0.5 + 0.5;
  vec3 c = mix(haze * 0.25, haze * 1.1 + 0.18, smoothstep(0.3, 0.95, up));
  float x = atan(d.x, d.z);
  return c + vec3(1.0, 0.95, 0.86) * smoothstep(0.17, 0.1, abs(abs(x) - 0.62)) * smoothstep(0.1, 0.24, d.y) * smoothstep(0.9, 0.7, d.y) * 3.4;
}
void main() {
  float a = texture2D(shape, vec2(vFrom.x / 6.4 + 0.5, vFrom.y / 8.0)).r;
  if (a < 0.01) discard;
  // Which pane it is part of, and how far that is from its lead.
  vec2 g = vFrom / half_, pq = vec2(g.x + g.y, g.y - g.x) * 0.5, id = floor(pq + 0.5), f = abs(pq - id);
  float line = (0.5 - max(f.x, f.y)) * 2.0 * half_.x * half_.y / length(half_);
  vec2 key = vec2(abs(id.x - id.y), id.x + id.y);
  float own = some(key + 0.37);
  vec3 tone = tones[int(floor(some(key * 1.31 + 2.0) * 5.999))];
  float face = step(0.5, abs(vFlat.z)), broken = smoothstep(0.0, 0.5, crack * 7.2 - length(vFrom - vec2(0.0, heart)));
  broken = max(broken, vGone);
  // Its waves, its rise toward the lead, and the lean of each piece once it has cracked.
  vec2 q = vFrom + own * 17.0; float e = 0.012, h = wave(q);
  vec2 slope = vec2(wave(q + vec2(e, 0.0)) - h, wave(q + vec2(0.0, e)) - h) / e * 0.055;
  slope += (vec2(vSeed, fract(vSeed * 7.3)) - 0.5) * 0.34 * broken * (1.0 - vGone);
  vec3 n = normalize(normalize(vNormal_) + vec3(slope, 0.0) * face), to = normalize(vTo_);
  if (dot(n, to) < 0.0) n = -n;
  float front = dot(n, to), fresnel = 0.05 + 0.95 * pow(1.0 - front, 5.0);

  // What is behind it, bent as glass bends it, and each colour by a little more. The mushaf is never seen in it.
  vec2 at = vAt.xy / vAt.w * 0.5 + 0.5, lean = -(n.xy - to.xy * 0.2) * vec2(1.0 / wide, 1.0) * mix(0.05, 0.075, vGone);
  vec2 off = (at + lean - keep.xy) * vec2(wide, 1.0); float r = length(off);
  at = r < keep.z ? keep.xy + off / max(r, 0.001) * keep.z / vec2(wide, 1.0) : at + lean;
  vec3 seen = vec3(texture2D(map, clamp(at - lean * 0.12, 0.002, 0.998)).r, texture2D(map, clamp(at, 0.002, 0.998)).g, texture2D(map, clamp(at + lean * 0.12, 0.002, 0.998)).b);
  vec3 far = mix(glow, seen, clear);
  // The thicker it is, the deeper its colour.
  float deep = mix(0.75 + 0.5 * own + (h - 0.4) * 1.1, 0.35, vGone);
  vec3 through = pow(max(tone, 0.012), vec3(deep));
  vec3 c = far * through * mix(1.5, 1.15, vGone) + through * glow * (0.25 + 0.5 * h) + through * shine * (0.5 + 1.3 * h);
  // Small bubbles that were left in it.
  vec2 b = q * 13.0, cell = floor(b); float bead = length(fract(b) - 0.5 - (vec2(some(cell), some(cell + 5.0)) - 0.5) * 0.7) - 0.03 - 0.05 * some(cell + 9.0);
  c *= 1.0 + step(0.9, some(cell + 3.0)) * (smoothstep(0.05, 0.0, abs(bead)) * 0.7 - smoothstep(0.02, -0.02, bead) * 0.25);
  // It is darker along its lead.
  c *= mix(1.0, 0.42 + 0.58 * smoothstep(0.018, 0.085, line), 1.0 - vGone);
  vec3 mirror = room(reflect(-to, n));
  c += mirror * fresnel * mix(1.0, 1.7, vGone);
  float glint = pow(max(0.0, dot(n, normalize(to + normalize(vec3(-0.45, 0.75, 0.5))))), 220.0);
  c += vec3(1.0, 0.97, 0.9) * glint * mix(0.6, 5.0, vGone);

  // The lead is round, and is soldered where it meets.
  float knot = length(0.5 - f) * 0.62, bar = min(line, max(0.0, knot - 0.026));
  float metal = (1.0 - smoothstep(0.017, 0.022, bar)) * (1.0 - smoothstep(0.0, 0.03, vGone)) * face;
  float over = clamp(bar / 0.02, 0.0, 1.0);
  c = mix(c, lead * (1.3 - over) + (haze * 0.3 + 0.1) * pow(1.0 - over, 3.0) * (0.6 + 0.8 * noise(vFrom * 22.0)), metal);

  // A crack is a wall inside the glass: a bright line where it takes the light, a dark one where it does not.
  float cut = vRim.x, lit = 0.35 + 0.65 * noise(vFrom * 3.1 + vSeed * 9.0);
  float still = broken * (1.0 - smoothstep(0.0, 0.05, vGone)) * face * (1.0 - metal * 0.7);
  c = mix(c, c * 0.35, (1.0 - smoothstep(0.004, 0.014, abs(cut - 0.009))) * still * 0.7);
  c += (far * 0.7 + 0.35) * (1.0 - smoothstep(0.0, 0.0055, cut)) * still * lit * lit * 1.5;
  // Where it broke the light that is caught inside it comes out.
  float side = 1.0 - face;
  vec3 rim = mix(pow(max(tone, 0.02), vec3(0.6)), vec3(1.0), 0.16) * (0.25 + 1.0 * lit) + mirror * 0.5 + glint * 3.0;
  c = mix(c, rim, side);
  c += (1.0 - smoothstep(0.0, 0.012, cut)) * face * vGone * step(vRim.y, 1.5) * rim * 0.55;
  // The same mist is before it as before its wall.
  c = mix(c, haze, (1.0 - exp(-length(vTo_) * thick)) * (1.0 - vGone));
  // In the window it is all that there is. In the air it is clear, but for what shines on it.
  float solid = mix(1.0, clamp(0.34 + fresnel * 0.9 + glint * 2.0 + dot(mirror, vec3(0.06)) + side * 0.6 + (1.0 - smoothstep(0.0, 0.014, cut)) * 0.35, 0.0, 1.0), smoothstep(0.0, 0.3, vGone));
  gl_FragColor = vec4(c, a * solid);
}`;

type Point = [x: number, y: number];
/** Half of a turn, and as far out as the farthest corner of a window. */
const RINGS = [0.16, 0.4, 0.74, 1.14, 1.62, 2.2, 2.9, 3.75, 4.8, 6.2, 8];

/** Where it breaks: long lines out from where it is struck, joined by others across them, closer together near the middle. */
function pieces(heart: number, small: boolean) {
  const many = small ? 20 : 30;
  const at: Point[][] = RINGS.map((r, j) =>
    Array.from({ length: many }, (_, i) => {
      // A line out keeps its way, but not quite.
      const turn = ((i + (some(i * 3.7) - 0.5) * 0.7 + (some(i * 1.9 + j * 7.3) - 0.5) * 0.34) / many) * Math.PI * 2;
      const far = r * (1 + (some(i * 5.1 + j * 2.7) - 0.5) * 0.36);
      return [Math.cos(turn) * far, heart + Math.sin(turn) * far];
    }),
  );
  const all: Point[][] = [];
  const add = (one: Point[]) => {
    const [xs, ys] = [one.map((p) => p[0]), one.map((p) => p[1])];
    if (Math.min(...xs) < 3.1 && Math.max(...xs) > -3.1 && Math.max(...ys) > 0 && Math.min(...ys) < 8) all.push(one);
  };
  for (let j = 0; j < RINGS.length; j++) {
    // There is no room for all of the lines in the middle.
    const step = j < 2 ? 2 : 1;
    for (let i = 0; i < many; i += step) {
      const [a, b] = [i, (i + step) % many];
      const out = step > 1 ? [at[j][b], at[j][i + 1], at[j][a]] : [at[j][b], at[j][a]];
      if (!j) {
        add([[0, heart], ...out.reverse()]);
        continue;
      }
      const piece = [at[j - 1][a], ...out.reverse(), at[j - 1][b]];
      if (step > 1) piece.push(at[j - 1][i + 1]);
      // Here and there one line across is missing, or there is one more.
      const n = some(i * 2.3 + j * 11.9);
      if (step > 1 || n > 0.78) add(piece);
      else if (n < 0.4) {
        add([piece[0], piece[1], piece[2]]);
        add([piece[0], piece[2], piece[3]]);
      } else {
        add([piece[0], piece[1], piece[3]]);
        add([piece[1], piece[2], piece[3]]);
      }
    }
  }
  return all;
}

/** A window in a gateway that has this edge. `behind` is the next place as it is seen from here, and `glow` the light of it from too far off to see it. It is struck at the height of `heart`. */
export function glass(behind: THREE.Texture, glow: string, haze: { value: THREE.Color }, thick: { value: number }, tones: string[], leading: string, shine: number, small: boolean, edge: number[][] = ARCHWAY, heart = 3.6) {
  const lists: Record<"position" | "normal" | "middle" | "seed" | "rim", number[]> = { position: [], normal: [], middle: [], seed: [], rim: [] };
  let n = 0;
  const put = (p: Point, z: number, normal: number[], middle: Point, cut: number, chip = 0) => {
    lists.position.push(p[0], p[1], z);
    lists.normal.push(...normal);
    lists.middle.push(...middle);
    lists.seed.push(some(n * 1.7), some(n * 2.9), some(n * 4.3), some(n * 6.1));
    lists.rim.push(cut, chip);
  };
  const [front, back] = [[0, 0, 1], [0, 0, -1]];
  const z = THICK / 2;
  const shards = pieces(heart, small);
  for (const one of shards) {
    // They go round to the left, seen from before.
    const twice = one.reduce((sum, p, i) => sum + p[0] * one[(i + 1) % one.length][1] - one[(i + 1) % one.length][0] * p[1], 0);
    const round = twice > 0 ? one : [...one].reverse();
    const middle: Point = [0, 1].map((d) => round.reduce((sum, p) => sum + p[d], 0) / round.length) as Point;
    round.forEach((p, i) => {
      const q = round[(i + 1) % round.length];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const out = [(q[1] - p[1]) / long, (p[0] - q[0]) / long, 0];
      const tall = Math.abs((middle[0] - p[0]) * out[0] + (middle[1] - p[1]) * out[1]);
      put(p, z, front, middle, 0); put(q, z, front, middle, 0); put(middle, z, front, middle, tall);
      put(q, -z, back, middle, 0); put(p, -z, back, middle, 0); put(middle, -z, back, middle, tall);
      for (const [v, deep] of [[p, z], [p, -z], [q, -z], [p, z], [q, -z], [q, z]] as [Point, number][]) put(v, deep, out, middle, 0);
    });
    n++;
  }
  // And what is too small to be a piece.
  for (let i = 0; i < (small ? 150 : 380); i++, n++) {
    const from = shards[Math.floor(some(i * 7.9) * shards.length)];
    const [p, q, k] = [from[0], from[1], some(i * 3.1)];
    const [x, y, big] = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, 0.012 + some(i * 5.7) ** 3 * 0.06];
    const three = [0, 1, 2].map((v): Point => [x + Math.cos(v * 2.1 + some(i + v)) * big, y + Math.sin(v * 2.1 + some(i + v)) * big * (0.6 + some(i * 9.1))]);
    for (const v of three) put(v, 0, front, [x, y], 0.004, 2);
    for (const v of three.reverse()) put(v, 0, back, [x, y], 0.004, 2);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, wide] of [["position", 3], ["normal", 3], ["middle", 2], ["seed", 4], ["rim", 2]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(lists[name], wide));
  const shape = drawing(256, 320, (pen) => {
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, 256, 320);
    pen.fillStyle = "#fff";
    const line = edge.map(([x, y]) => [(MID - x) * AT, (FOOT - y) * AT]);
    pen.beginPath();
    for (const [x, y] of [...line.map(([x, y]) => [-x, y]).reverse(), ...line]) pen.lineTo((x / 6.4 + 0.5) * 256, (1 - y / 8) * 320);
    pen.fill();
  }, false);
  const own = { map: { value: behind }, shape: { value: shape }, went: { value: -9 }, crack: { value: 0 }, time: { value: 0 }, clear: { value: 0 }, glow: { value: new THREE.Color(glow) }, haze, thick, wide: { value: 1.6 }, heart: { value: heart }, half_: { value: new THREE.Vector2(ACROSS, UPWARD) }, tones: { value: Array.from({ length: 6 }, (_, i) => new THREE.Color(tones[i % tones.length])) }, shine: { value: shine }, keep: { value: new THREE.Vector3(0.5, 0.5, 0) }, lead: { value: new THREE.Color(leading) } };
  const none = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  none.needsUpdate = true;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: FLY, fragmentShader: PANE, uniforms: own, transparent: true, depthWrite: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return {
    mesh,
    /** `went` is how far the mushaf is past where the glass opens for it, `keep` where it is in the window, and how large, and `clear` how well one sees through it: less than nothing is not at all, from another place. */
    set(went: number, clear: number, time: number, wide: number, keep: THREE.Vector3) {
      // What it shows is being drawn, when this is only seen from another place.
      own.map.value = clear < 0 ? none : behind;
      own.clear.value = Math.max(0, clear);
      own.went.value = went;
      own.crack.value = clamp((went + 2.6) / 2.6);
      own.time.value = time;
      own.wide.value = wide;
      own.keep.value.copy(keep);
    },
  };
}
export type Glass = ReturnType<typeof glass>;
