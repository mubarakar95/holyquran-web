import * as THREE from "three";
import { GOLD, lump, moved, PALE, STONE, TILE, type Part } from "./shape";

/**
 * A phone on a carved stand, to be set before the palace. It is seen without
 * perspective, so what is on its screen only has to be slanted to lie on it.
 */
export const PHONE_EYE = { at: [0, 2.6, 10], to: [0, 1.32, 0], high: 2.86, wide: 16 / 9 } as const;
/** The screen, how it is turned, and where its middle is. */
const [W, H, R] = [0.86, 1.86, 0.13];
const PLACE = new THREE.Matrix4()
  .makeTranslation(0, 1.72, 0.02)
  .multiply(new THREE.Matrix4().makeRotationY(-0.36))
  .multiply(new THREE.Matrix4().makeRotationX(-0.1));

const plate = (w: number, h: number, r: number) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0, false);
  s.lineTo(w / 2, h / 2 - r);
  s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, false);
  s.lineTo(-w / 2 + r, h / 2);
  s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-w / 2, -h / 2 + r);
  s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
};

export function phone(): Part[] {
  const parts: Part[] = [];
  const add = (name: string, colour: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, turn = 0) => parts.push([name, colour, moved(g, x, y, z, turn)]);
  const on = (name: string, colour: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0) => parts.push([name, colour, g.translate(x, y, z).applyMatrix4(PLACE)]);

  on("body", "#8d8794", new THREE.ExtrudeGeometry(plate(W + 0.07, H + 0.07, R + 0.035), { depth: 0.07, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.014, bevelSegments: 3, curveSegments: 14 }), 0, 0, -0.09);
  on("glass", "#08070c", new THREE.ShapeGeometry(plate(W + 0.052, H + 0.052, R + 0.026), 14), 0, 0, -0.0045);
  on("screen", "#000000", new THREE.ShapeGeometry(plate(W, H, R), 14), 0, 0, 0.001);
  for (const [y, h] of [[0.52, 0.1], [0.32, 0.19], [0.08, 0.19]]) on("key", "#a19aa8", new THREE.BoxGeometry(0.02, h, 0.03), -W / 2 - 0.052, y, -0.05);
  on("key", "#a19aa8", new THREE.BoxGeometry(0.02, 0.28, 0.03), W / 2 + 0.052, 0.28, -0.05);

  // A brass rest holds it from under and behind.
  const turned = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z).rotateY(-0.36);
  parts.push(["rest", GOLD, turned(new THREE.BoxGeometry(0.62, 0.07, 0.3), 0, 0.735, 0.1)]);
  parts.push(["rest", GOLD, turned(new THREE.BoxGeometry(0.62, 0.06, 0.03), 0, 0.745, 0.25)]);
  parts.push(["rest", GOLD, turned(new THREE.BoxGeometry(0.3, 0.9, 0.04), 0, 1.15, -0.26)]);

  // The plinth has eight sides, with a band of tiles round it, as the stand of the mushaf has.
  const eight = (r0: number, r1: number, h: number, y: number, name: string, colour: string) => add(name, colour, new THREE.CylinderGeometry(r1, r0, h, 8), 0, y + h / 2, 0, Math.PI / 8);
  eight(1.12, 1.06, 0.12, 0, "plinth", STONE);
  eight(0.94, 0.9, 0.1, 0.12, "plinth", PALE);
  eight(0.74, 0.74, 0.3, 0.22, "plinth", STONE);
  eight(0.755, 0.755, 0.12, 0.31, "band", TILE);
  eight(0.76, 0.92, 0.09, 0.52, "plinth", GOLD);
  eight(0.94, 0.94, 0.09, 0.61, "plinth", PALE);
  // Roses at its foot.
  for (const [x, z, r, k] of [[-1.02, 0.62, 0.3, 3], [-1.36, 0.3, 0.24, 9], [1.06, 0.6, 0.27, 5], [1.38, 0.22, 0.21, 14]]) {
    add("leaves", "#4f8a4a", lump(r, 2, k, 0.8), x, 0.14, z);
    for (let i = 0; i < 6; i++) add("roses", "#e58aa0", lump(0.075, 1, k + i, 1), x + Math.cos(i * 1.9 + k) * r * 0.72, 0.2 + (i % 3) * 0.075, z + r * 0.62 + Math.sin(i * 2.3) * 0.05);
  }
  return parts;
}

/** The corners of the screen in the picture, from its upper left: upper left, upper right and lower left. */
export function corners() {
  const eye = new THREE.OrthographicCamera((-PHONE_EYE.high * PHONE_EYE.wide) / 2, (PHONE_EYE.high * PHONE_EYE.wide) / 2, PHONE_EYE.high / 2, -PHONE_EYE.high / 2, 0.1, 40);
  eye.position.set(...PHONE_EYE.at);
  eye.lookAt(...PHONE_EYE.to);
  eye.updateMatrixWorld();
  return [[-W / 2, H / 2], [W / 2, H / 2], [-W / 2, -H / 2]].map(([x, y]) => {
    const p = new THREE.Vector3(x, y, 0.001).applyMatrix4(PLACE).project(eye);
    return [(p.x + 1) / 2, (1 - p.y) / 2];
  });
}
