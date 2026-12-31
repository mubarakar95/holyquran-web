import * as THREE from "three";
import { drawn, VERTEX } from "./view";

const DEEP = 12;
/** How large the letters are drawn, in pixels. */
export const EM = 340;

/** A word in gold, as thin sheets one behind another. `fit` tells how large a pixel of it is, of so many across and down, and `deep` how thick it is. */
export function solid(word: string, family: string, fit: (wide: number, high: number) => number, deep = 0.2) {
  const em = EM;
  const edge = 40;
  const font = `${em}px ${family}`;
  const pen = document.createElement("canvas").getContext("2d")!;
  pen.font = font;
  pen.direction = "rtl";
  pen.textAlign = "left";
  const m = pen.measureText(word);
  const [l, r, up, down] = [m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent];
  const [w, h] = [Math.ceil(l + r) + edge * 2, Math.ceil(up + down) + edge * 2];
  const map = drawn(w, h, (p) => {
    p.font = font;
    p.direction = "rtl";
    p.textAlign = "left";
    p.fillStyle = "#fff";
    p.fillText(word, edge + l, edge + up);
  });
  map.anisotropy = 4;
  const size = fit(w, h);
  const plane = new THREE.PlaneGeometry(w * size, h * size);
  const group = new THREE.Group();
  const skins = Array.from({ length: DEEP }, (_, i) => {
    const front = i === DEEP - 1;
    const skin = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { map: { value: map }, on: { value: 0 }, front: { value: front ? 1 : 0 }, k: { value: i / (DEEP - 1) }, time: { value: 0 }, step: { value: new THREE.Vector2(3 / w, 3 / h) } },
      vertexShader: VERTEX,
      fragmentShader: `varying vec2 v; uniform sampler2D map; uniform float on, front, k, time; uniform vec2 step;
void main() {
  float a = texture2D(map, v).a;
  float e = fwidth(a) * 0.75 + 0.03;
  float is = smoothstep(0.5 - e, 0.5 + e, a) * on;
  if (is < 0.01) discard;
  vec2 g = vec2(texture2D(map, v + vec2(step.x, 0.0), 2.0).a - texture2D(map, v - vec2(step.x, 0.0), 2.0).a, texture2D(map, v + vec2(0.0, step.y), 2.0).a - texture2D(map, v - vec2(0.0, step.y), 2.0).a);
  float lit = clamp(0.62 + dot(-g, normalize(vec2(-0.6, 0.8))) * 0.9, 0.0, 1.0);
  vec3 face = mix(vec3(0.80, 0.42, 0.10), vec3(1.0, 0.88, 0.55), lit) + 0.35 * pow(0.5 + 0.5 * sin(v.x * 5.0 - v.y * 2.0 - time * 1.1), 14.0);
  vec3 side = mix(vec3(0.22, 0.08, 0.02), vec3(0.62, 0.31, 0.08), k);
  gl_FragColor = vec4(mix(side, face, front), is);
}`,
    });
    const mesh = new THREE.Mesh(plane, skin);
    mesh.position.z = (i / (DEEP - 1) - 1) * deep;
    mesh.renderOrder = 4 + i * 0.01;
    group.add(mesh);
    return skin;
  });
  return { group, skins };
}
