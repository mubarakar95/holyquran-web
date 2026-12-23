import * as THREE from "three";
import { sky } from "./look";
import { PAGES, places } from "./pages";
import { some } from "./time";

export const STAR = new THREE.Vector3(0, 20, -268);
const R = 12.6;
const polar = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];

/** Along the lines from corner to corner, and on to the first again. */
const along = (corners: [number, number][], many: number): [number, number][] =>
  Array.from({ length: many }, (_, i) => {
    const t = (i / many) * corners.length;
    const [a, b] = [corners[Math.floor(t)], corners[(Math.floor(t) + 1) % corners.length]];
    const k = t - Math.floor(t);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  });

const eighth = Math.PI / 4;
const square = (turn: number, r: number) => [0, 1, 2, 3].map((i) => polar(turn + i * 2 * eighth, r));
const star = [0, 3, 6, 1, 4, 7, 2, 5].map((i) => polar(i * eighth + eighth / 2, R * 0.7654));
/** The 604 lights as an eight-pointed star: two squares, a star that joins where they cross, and a ring round them. */
const figure: [number, number][] = [
  ...along(square(0, R), 120),
  ...along(square(eighth, R), 120),
  ...along(star, 200),
  ...Array.from({ length: 114 }, (_, i) => polar((i / 114) * Math.PI * 2, R * 1.14)),
  ...Array.from({ length: 50 }, (_, i) => polar((i / 50) * Math.PI * 2, R * 0.2)),
];

/** A light for each page. They go out one by one, and come back while you hold. */
export function lights() {
  const group = new THREE.Group();
  const from: number[] = [];
  const over: number[] = [];
  const into: number[] = [];
  const seed: number[] = [];
  for (let i = 0; i < PAGES; i++) {
    const p = places[i];
    from.push(p.x, p.y, p.z);
    const a = (some(i + 31) - 0.5) * 2.1;
    const r = 42 + some(i + 77) * 70;
    over.push(Math.sin(a) * r, 3 + some(i + 5) ** 1.35 * 46, -212 - Math.cos(a) * r);
    // Which of them goes where is mixed, for the star to come together from all over.
    const [x, y] = figure[(i * 233) % PAGES];
    into.push(x + STAR.x, y + STAR.y, STAR.z + (some(i + 13) - 0.5) * 0.5);
    seed.push(some(i + 211), Math.hypot(x, y) / (R * 1.14), i % 20 === 1 ? 1 : 0);
  }
  const uniforms = { uTime: sky.uTime, uBorn: { value: 0 }, uGone: { value: 0 }, uBack: { value: 0 }, uOut: { value: 0 }, uPix: { value: 1 }, uSide: { value: 1 } };
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(over, 3));
  geometry.setAttribute("aFrom", new THREE.Float32BufferAttribute(from, 3));
  geometry.setAttribute("aInto", new THREE.Float32BufferAttribute(into, 3));
  geometry.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 3));
  const make = (side: 1 | -1) => {
    const points = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: side > 0,
        blending: THREE.AdditiveBlending,
        uniforms: { ...uniforms, uSide: { value: side } },
        vertexShader: /* glsl */ `
attribute vec3 aFrom, aInto, aSeed; uniform float uTime, uBorn, uGone, uBack, uOut, uPix, uSide; varying float vOn, vBig; varying vec3 vColour;
void main() {
  float born = smoothstep(aSeed.x * 0.5, aSeed.x * 0.5 + 0.5, uBorn);
  vec3 p = mix(aFrom, position, born * born * (3.0 - 2.0 * born));
  p += vec3(sin(uTime * 0.31 + aSeed.x * 50.0), sin(uTime * 0.27 + aSeed.x * 90.0), 0.0) * 0.35;
  // Coming back: first it is lit, then it goes to its place.
  float lit = smoothstep(aSeed.y * 0.55, aSeed.y * 0.55 + 0.12, uBack);
  float go = smoothstep(0.12 + aSeed.x * 0.35, 0.62 + aSeed.x * 0.35, uBack);
  p = mix(p, aInto, go * go * (3.0 - 2.0 * go));
  float left = 1.0 - smoothstep(aSeed.x * 0.86, aSeed.x * 0.86 + 0.1, uGone);
  float twinkle = 0.8 + 0.2 * sin(uTime * (1.0 + aSeed.x * 2.0) + aSeed.x * 70.0);
  vOn = born * mix(max(left, 0.045), 1.0, lit) * twinkle * (1.0 - uOut);
  float spark = lit * (1.0 - smoothstep(aSeed.y * 0.55 + 0.12, aSeed.y * 0.55 + 0.4, uBack));
  vBig = aSeed.z;
  vColour = mix(mix(vec3(1.0, 0.72, 0.42), vec3(0.86, 0.84, 1.0), step(0.55, fract(aSeed.x * 7.0))), vec3(1.0, 0.88, 0.62), lit) + spark;
  p.y *= uSide;
  vec4 at = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * at;
  float size = (1.9 + aSeed.z * 3.4 + spark * 3.0 + go * 1.1) * mix(0.55, 1.0, vOn);
  gl_PointSize = clamp(size * uPix * 260.0 / -at.z, 1.5, 190.0) * (uSide < 0.0 ? 1.7 : 1.0);
  if (uSide < 0.0) vOn *= 0.3;
}`,
        fragmentShader: /* glsl */ `
uniform float uSide; varying float vOn, vBig; varying vec3 vColour;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; if (uSide < 0.0) q.x *= 2.4;
  float r = length(q); if (r > 1.0) discard;
  float a = exp(-r * r * 26.0) * 1.5 + exp(-r * 5.0) * 0.36;
  a += vBig * (exp(-abs(q.x) * 34.0) * exp(-abs(q.y) * 4.5) + exp(-abs(q.y) * 34.0) * exp(-abs(q.x) * 4.5)) * 0.7;
  gl_FragColor = vec4(vColour * a * (1.0 - r) * vOn * 1.5, 1.0);
}`,
      }),
    );
    points.frustumCulled = false;
    points.renderOrder = side > 0 ? 6 : 1;
    return points;
  };
  // The lines between them, drawn as they come home.
  const lines: number[] = [];
  const order: number[] = [];
  const line = (corners: [number, number][], from: number) => {
    const cut = 26;
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length];
      for (let k = 0; k < cut; k++)
        for (const t of [k / cut, (k + 1) / cut]) {
          lines.push(STAR.x + a[0] + (b[0] - a[0]) * t, STAR.y + a[1] + (b[1] - a[1]) * t, STAR.z);
          order.push(from + ((i + t) / corners.length) * 0.24);
        }
    });
  };
  line(square(0, R), 0.7);
  line(square(eighth, R), 0.7);
  line(star, 0.62);
  line(Array.from({ length: 48 }, (_, i) => polar((i / 48) * Math.PI * 2, R * 1.14)), 0.74);
  line(Array.from({ length: 32 }, (_, i) => polar((i / 32) * Math.PI * 2, R * 0.2)), 0.58);
  const thread = new THREE.BufferGeometry();
  thread.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
  thread.setAttribute("aAt", new THREE.Float32BufferAttribute(order, 1));
  const threads = new THREE.LineSegments(
    thread,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms,
      vertexShader: `attribute float aAt; uniform float uBack, uOut; varying float vOn; void main() { vOn = smoothstep(aAt, aAt + 0.06, uBack) * (1.0 - uOut); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying float vOn; void main() { gl_FragColor = vec4(vec3(1.0, 0.8, 0.55) * vOn * 0.75, 1.0); }`,
    }),
  );
  threads.renderOrder = 5;
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(R * 5, R * 5),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms,
      vertexShader: `varying vec2 v; void main() { v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uBack, uOut; varying vec2 v; void main() { float r = length(v); gl_FragColor = vec4((vec3(1.0, 0.62, 0.32) * exp(-r * 9.0) * 0.6 + vec3(0.5, 0.36, 1.0) * exp(-r * 2.6) * 0.34) * (1.0 - smoothstep(0.7, 1.0, r)) * uBack * uBack * (1.0 - uOut), 1.0); }`,
    }),
  );
  halo.position.set(STAR.x, STAR.y, STAR.z - 1);
  halo.renderOrder = 4;
  group.add(halo, make(-1), make(1), threads);
  return { group, uniforms };
}
