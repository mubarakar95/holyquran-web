import * as THREE from "three";
import { sky } from "./look";
import { some } from "./time";

/** One soft puff, worked out once. Red is how much of it there is, green how much light it has from above. */
function puff(): THREE.Texture {
  const n = 192;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = n;
  const pen = canvas.getContext("2d")!;
  const dots = pen.createImageData(n, n);
  const at = (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - i, y - j].map((f) => f * f * (3 - 2 * f));
    const k = (a: number, b: number) => some(a * 1.7 + b * 57.3);
    return (k(i, j) * (1 - u) + k(i + 1, j) * u) * (1 - v) + (k(i, j + 1) * (1 - u) + k(i + 1, j + 1) * u) * v;
  };
  const cloud = (x: number, y: number) => [1, 2, 4, 8, 16].reduce((sum, f) => sum + at(x * 4 * f + f * 9, y * 4 * f + f * 5) / f / 1.9, 0);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const [u, v] = [x / n, y / n];
      const r = Math.hypot((u - 0.5) * 2, (v - 0.5) * 2.5);
      const c = cloud(u, v);
      const much = Math.max(0, Math.min(1, (c * 1.35 - r * 0.92 + 0.08) * 2.1));
      const lit = Math.max(0, Math.min(1, 0.62 + (cloud(u, v + 0.05) - c) * -2.4 + (0.5 - v) * 0.75));
      dots.data.set([much * 255, lit * 255, 0, 255], (y * n + x) * 4);
    }
  pen.putImageData(dots, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

export interface Puff { x: number; y: number; z: number; big: number; much: number }

/** Clouds to go through, and clouds to look down on. */
export function clouds(where: Puff[]) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(quad.index);
  geometry.setAttribute("position", quad.attributes.position);
  geometry.setAttribute("uv", quad.attributes.uv);
  geometry.instanceCount = where.length;
  // From the far ones to the near.
  const sorted = [...where].sort((a, b) => a.z - b.z);
  geometry.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(sorted.flatMap((c) => [c.x, c.y, c.z, c.big])), 4));
  geometry.setAttribute("aMuch", new THREE.InstancedBufferAttribute(new Float32Array(sorted.map((c) => c.much)), 1));
  const uniforms = { uTop: sky.uTop, uMid: sky.uMid, uLow: sky.uLow, uGlow: sky.uGlow, uTime: sky.uTime, uPuff: { value: null as THREE.Texture | null }, uMuch: { value: 1 }, uDark: { value: 0 } };
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      vertexShader: /* glsl */ `
attribute vec4 aAt; attribute float aMuch; uniform float uTime, uMuch; varying vec2 vOn; varying float vMuch;
void main() {
  float k = fract(sin(dot(aAt.xz, vec2(12.9, 78.2))) * 43758.5);
  vec3 p = aAt.xyz; p.x += sin(uTime * 0.05 + k * 30.0) * aAt.w * 0.12;
  vec4 at = viewMatrix * vec4(p, 1.0);
  float turn = (k - 0.5) * 0.7, c = cos(turn), s = sin(turn);
  vec2 q = position.xy * vec2(1.5, 0.95) * aAt.w; q.x *= k > 0.5 ? 1.0 : -1.0;
  at.xy += mat2(c, s, -s, c) * q;
  vOn = uv; vMuch = aMuch * uMuch * smoothstep(1.0, aAt.w * 0.55 + 4.0, -at.z);
  if (vMuch < 0.004) at = vec4(0.0, 0.0, 9.0, 1.0);
  gl_Position = projectionMatrix * at;
}`,
      fragmentShader: /* glsl */ `
uniform sampler2D uPuff; uniform vec3 uTop, uMid, uLow, uGlow; uniform float uDark; varying vec2 vOn; varying float vMuch;
void main() {
  vec4 t = texture2D(uPuff, vOn); float a = t.r * vMuch; if (a < 0.004) discard;
  vec3 shade = mix(mix(uMid, uTop, 0.35), uLow, 0.25), bright = mix(mix(uGlow, vec3(1.0), 0.5), uGlow * vec3(0.72, 0.66, 0.86), uDark);
  gl_FragColor = vec4(mix(shade, bright, smoothstep(0.1, 0.95, t.g)), a);
  #include <colorspace_fragment>
}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return { mesh, uniforms, puff };
}
