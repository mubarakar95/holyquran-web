import * as THREE from "three";
import { clamp } from "./time";

/** The light at one moment: the sky from its top to its foot, the sun's glow, the sea, and how many stars. */
interface Look { at: number; top: string; mid: string; low: string; glow: string; sea: string; stars: number; sun: number }

const LIGHT: Look[] = [
  { at: 0, top: "#8a86ff", mid: "#e3b4f0", low: "#ffd0b0", glow: "#fff0c4", sea: "#7a5fd0", stars: 0, sun: 0.1 },
  { at: 2.6, top: "#8f93ff", mid: "#f3bfe0", low: "#ffdcb8", glow: "#fff4d6", sea: "#7d6ad6", stars: 0, sun: 0.13 },
  { at: 4.6, top: "#9db0ff", mid: "#e6d3ff", low: "#ffe9d4", glow: "#fffaf0", sea: "#7f86e0", stars: 0, sun: 0.17 },
  { at: 5.8, top: "#3a2a86", mid: "#b0629c", low: "#ff9b66", glow: "#ffc27a", sea: "#3b2470", stars: 0.15, sun: 0.02 },
  { at: 7, top: "#070522", mid: "#1c1766", low: "#5b3aa8", glow: "#f59ab4", sea: "#0d0c3c", stars: 1, sun: -0.07 },
  { at: 10.02, top: "#05031c", mid: "#15114e", low: "#3a2c8c", glow: "#8f6be8", sea: "#090830", stars: 1, sun: -0.1 },
  { at: 10.5, top: "#a9a8ff", mid: "#f0dcff", low: "#fff0e6", glow: "#ffffff", sea: "#a99bea", stars: 0, sun: 0.25 },
  { at: 11.7, top: "#6497ff", mid: "#b7d2ff", low: "#dfeaff", glow: "#fff6e2", sea: "#1791c6", stars: 0, sun: 0.2 },
  { at: 14, top: "#4a86ff", mid: "#9ec8ff", low: "#cfe6ff", glow: "#fff2d4", sea: "#0a86bf", stars: 0, sun: 0.17 },
];
const DARK: Look[] = [
  { at: 0, top: "#070428", mid: "#20166c", low: "#6b41b4", glow: "#ff9fae", sea: "#0e0a3e", stars: 0.8, sun: 0.02 },
  { at: 2.6, top: "#08052c", mid: "#271a76", low: "#7a4ab8", glow: "#ffaeb2", sea: "#110d48", stars: 0.7, sun: 0.04 },
  { at: 4.6, top: "#050318", mid: "#150e42", low: "#46297a", glow: "#a99bff", sea: "#0b0630", stars: 0.8, sun: 0.03 },
  { at: 7, top: "#05020f", mid: "#120c40", low: "#40247a", glow: "#d9789a", sea: "#080524", stars: 1, sun: -0.07 },
  { at: 10.02, top: "#04020d", mid: "#0f0a38", low: "#2c1f6a", glow: "#7a5ad6", sea: "#06041e", stars: 1, sun: -0.1 },
  { at: 10.5, top: "#1a1452", mid: "#4a3f98", low: "#9a86d6", glow: "#e6ddff", sea: "#1c1450", stars: 0.3, sun: 0.2 },
  { at: 11.7, top: "#070632", mid: "#1a1a70", low: "#3f3aa0", glow: "#a99cff", sea: "#0b1460", stars: 0.8, sun: 0.16 },
  { at: 14, top: "#05042a", mid: "#151664", low: "#322f90", glow: "#a99cff", sea: "#08125a", stars: 0.9, sun: 0.14 },
];

/** What the sky, the sea and the mountains all look at, so that one is always seen in the other. */
export const sky = {
  uTop: { value: new THREE.Color() },
  uMid: { value: new THREE.Color() },
  uLow: { value: new THREE.Color() },
  uGlow: { value: new THREE.Color() },
  uSea: { value: new THREE.Color() },
  uSun: { value: new THREE.Vector3(0, 0.1, -1) },
  uStars: { value: 0 },
  uTime: { value: 0 },
  uGrain: { value: null as THREE.Texture | null },
};
const COLOURS = [["uTop", "top"], ["uMid", "mid"], ["uLow", "low"], ["uGlow", "glow"], ["uSea", "sea"]] as const;
const other = new THREE.Color();

/** Sets the light for a moment of the journey. */
export function light(t: number, dark: boolean, creme: boolean) {
  const looks = dark ? DARK : LIGHT;
  const next = Math.max(1, looks.findIndex((l) => l.at >= t));
  const [a, b] = [looks[next - 1], looks[next]];
  const k = clamp((t - a.at) / (b.at - a.at));
  for (const [uniform, of] of COLOURS) sky[uniform].value.set(a[of]).lerp(other.set(b[of]), k);
  sky.uStars.value = a.stars + (b.stars - a.stars) * k;
  if (creme) {
    // The same day, on warmer paper.
    const day = 1 - sky.uStars.value;
    sky.uTop.value.lerp(other.set("#f0a878"), day * 0.5);
    sky.uMid.value.lerp(other.set("#ffdcae"), day * 0.55);
    sky.uLow.value.lerp(other.set("#fff0d2"), day * 0.5);
  }
  sky.uSun.value.set(0.04, a.sun + (b.sun - a.sun) * k, -1).normalize();
}

/** The sky in any direction, as GLSL. */
export const SKY = /* glsl */ `
uniform vec3 uTop, uMid, uLow, uGlow, uSun; uniform float uStars, uTime; uniform sampler2D uGrain;
float some(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 clearOf(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.26, h));
  c = mix(c, uTop, smoothstep(0.14, 0.8, h));
  float near = max(dot(d, uSun), 0.0);
  return mix(c, uGlow, (pow(near, 9.0) * 0.42 + pow(near, 90.0) * 0.45) * (1.0 - 0.5 * uStars));
}
vec3 skyOf(vec3 d) {
  vec3 c = clearOf(d); float h = max(d.y, 0.0);
  // Thin cloud, on a ceiling that goes off to the horizon.
  vec2 at = d.xz / (h + 0.16);
  float veil = texture2D(uGrain, at * 0.055 + uTime * vec2(0.0007, 0.0004)).r * 0.62 + texture2D(uGrain, at * vec2(0.21, 0.12) - uTime * 0.0006).a * 0.38;
  veil = smoothstep(0.47, 0.74, veil) * smoothstep(0.015, 0.14, h) * smoothstep(0.95, 0.35, h);
  return mix(c, mix(uLow, uGlow, (0.25 + 0.6 * max(dot(d, uSun), 0.0)) * (1.0 - 0.72 * uStars)), veil * (0.55 - uStars * 0.34));
}
vec3 starsOf(vec3 d) {
  if (uStars < 0.01 || d.y < 0.0) return vec3(0.0);
  vec2 at = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0))) * 46.0; at.x *= max(0.2, cos(at.y / 46.0));
  vec2 cell = floor(at); float k = some(cell);
  float r = length(fract(at) - 0.5 - (vec2(some(cell + 3.1), some(cell + 9.7)) - 0.5) * 0.7);
  float twinkle = 0.65 + 0.35 * sin(uTime * (0.6 + k * 2.0) + k * 40.0);
  return vec3(0.9, 0.92, 1.0) * smoothstep(0.62, 1.0, k) * smoothstep(0.11, 0.0, r) * twinkle * uStars * smoothstep(0.02, 0.3, d.y) * 0.9;
}
`;

/** For things that make their own colour. */
export const OUT = /* glsl */ `
#include <colorspace_fragment>
`;
