import * as THREE from "three";
import { OUT, sky, SKY } from "./look";
import { some } from "./time";

export const PAGES = 604;
/** The arcade runs from here, away from where the sun comes up. */
export const FROM = -36;
export const TO = -186;
export const AXIS = 7.2;
const ROUND = 7.6;
const PER = 9;

/** Where each page hangs: over an arcade that is open at the foot, for no page to be underfoot. */
export const places = Array.from({ length: PAGES }, (_, i) => {
  const arch = Math.floor(i / PER);
  const z = FROM + ((TO - FROM) * (i / PAGES) + (some(i) - 0.5) * 0.9);
  const shift = arch % 2 ? 0.5 : 0;
  const a = THREE.MathUtils.degToRad(-26 + (232 * ((i % PER) + 0.25 + shift * 0.9)) / (PER - 0.35));
  const r = ROUND + (some(i + 900) - 0.5) * 0.8;
  return { x: Math.cos(a) * r, y: AXIS + Math.sin(a) * r, z, a };
});

/** The pages of the mushaf, each upright and turned to whoever comes through. */
export function arcade(cellOf: (page: number) => number) {
  const [w, h] = [2.05, 3.26];
  const sheet = new THREE.PlaneGeometry(w, h, 10, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(sheet.index);
  geometry.setAttribute("position", sheet.attributes.position);
  geometry.setAttribute("uv", sheet.attributes.uv);
  geometry.instanceCount = PAGES;
  const at = new Float32Array(PAGES * 4);
  const cell = new Float32Array(PAGES * 2);
  places.forEach(({ x, y, z, a }, i) => {
    at.set([x, y, z, a], i * 4);
    const c = cellOf(i + 1);
    cell.set([c % 6, 4 - Math.floor(c / 6)], i * 2);
  });
  geometry.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 4));
  geometry.setAttribute("aCell", new THREE.InstancedBufferAttribute(cell, 2));
  const uniforms = { ...sky, uPages: { value: null as THREE.Texture | null }, uEye: { value: 0 }, uBorn: { value: 0 }, uGone: { value: 0 }, uDark: { value: 0 } };
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms,
      vertexShader: /* glsl */ `
attribute vec4 aAt; attribute vec2 aCell; uniform float uEye, uBorn, uGone, uTime; varying vec2 vOn; varying vec3 vN, vAt; varying float vFar;
mat3 about(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
void main() {
  vec3 inward = vec3(-cos(aAt.w), -sin(aAt.w), 0.0);
  float far = uEye - aAt.z, k = fract(sin(aAt.z * 91.7) * 4375.5);
  // They stand edge on until you come, and turn to you one after another.
  float open = smoothstep(62.0 + k * 16.0, 26.0 + k * 12.0, far);
  vec3 n = normalize(mix(inward, vec3(0.0, 0.0, 1.0), 0.62));
  vec3 up = normalize(vec3(0.0, 1.0, 0.0) - n * n.y), side = cross(up, n);
  float turn = (1.0 - open) * (0.85 + k * 0.5) * (aAt.x > 0.0 ? 1.0 : -1.0) + sin(uTime * 0.7 + k * 40.0) * 0.05;
  vec3 p = position; float bend = p.x / ${(w / 2).toFixed(3)};
  p.z += bend * bend * (0.16 + 0.07 * sin(uTime * 0.9 + k * 30.0));
  vec3 m = normalize(vec3(-bend * 0.34, 0.0, 1.0));
  p = about(turn) * p; m = about(turn) * m;
  float big = smoothstep(130.0, 95.0, far) * smoothstep(1.02, 0.72, uGone + k * 0.28);
  // The arcade is made as you come to it, from the near end to the far one.
  float born = clamp(uBorn * 2.2 - (aAt.z - ${FROM.toFixed(1)}) / ${(TO - FROM).toFixed(1)} * 1.1 - k * 0.3, 0.0, 1.0);
  p *= big * born * born * (3.0 - 2.0 * born);
  vec3 world = aAt.xyz + side * p.x + up * p.y + n * p.z;
  world.y += sin(uTime * 0.5 + k * 60.0) * 0.08;
  vN = side * m.x + up * m.y + n * m.z; vAt = world; vFar = far;
  vOn = (aCell + mix(vec2(0.012), vec2(0.988), uv)) / vec2(6.0, 5.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`,
      fragmentShader: /* glsl */ `
${SKY} uniform sampler2D uPages; uniform float uDark; varying vec2 vOn; varying vec3 vN, vAt; varying float vFar;
void main() {
  vec3 d = normalize(vAt - cameraPosition), n = normalize(vN);
  float front = gl_FrontFacing ? 1.0 : 0.0;
  vec3 paper = mix(uDark > 0.5 ? vec3(0.03, 0.026, 0.08) : vec3(0.93, 0.89, 0.8), texture2D(uPages, vOn).rgb, front);
  if (!gl_FrontFacing) n = -n;
  float lit = 0.72 + 0.28 * dot(n, normalize(vec3(0.0, 0.5, 0.8)));
  // The light at the end comes through the paper.
  float through = pow(max(dot(d, uSun), 0.0), 3.0);
  vec3 c = paper * mix(lit, 1.0, 0.25) * mix(vec3(1.0), mix(uLow, vec3(1.0), 0.55), 0.6) + uGlow * through * (uDark > 0.5 ? 0.05 : 0.1);
  c += uDark * 0.25 * paper;
  c = mix(c, clearOf(normalize(vec3(d.x, abs(d.y) + 0.02, d.z))), smoothstep(34.0, 112.0, vFar));
  gl_FragColor = vec4(c, 1.0); ${OUT}
}`,
    }),
  );
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}
