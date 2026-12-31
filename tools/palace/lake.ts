import * as THREE from "three";
import { column, GOLD, lump, moved, PALE, STONE, TILE, type Part } from "./shape";

/** The still lake at the end of the day, with the palace along its far shore and nothing over it but the sky. It is made as shape.ts is. */
export const LAKE_EYE = { at: [0, 2.2, 14], to: [0, 5.9, 0], fov: 50, wide: 16 / 9 } as const;

export function lake(): Part[] {
  const parts: Part[] = [];
  const add = (name: string, colour: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, turn = 0) => parts.push([name, colour, moved(g, x, y, z, turn)]);
  add("water", "#4a5f9a", new THREE.BoxGeometry(400, 0.1, 200), 0, -0.05, -80);

  // The palace: a great dome with lesser ones down both sides of it, on one long wall of arches.
  const dome = (x: number, z: number, r: number, base: number) => {
    add("palace", STONE, new THREE.CylinderGeometry(r * 0.94, r, r * 0.8, 20), x, base + r * 0.4, z);
    add("palace", TILE, new THREE.CylinderGeometry(r * 1.02, r * 1.02, r * 0.14, 20), x, base + r * 0.78, z);
    const line = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 12) * Math.PI * 0.5;
      return new THREE.Vector2(Math.max(0.001, Math.cos(a) * r * (1 + 0.1 * Math.sin(a * 2.4))), Math.sin(a) * r * 1.16);
    });
    add("palace", "#3f8f8c", new THREE.LatheGeometry(line, 24), x, base + r * 0.85, z);
    add("palace", GOLD, new THREE.ConeGeometry(r * 0.07, r * 0.6, 8), x, base + r * 2.26, z);
  };
  const Z = -62;
  add("palace", STONE, new THREE.BoxGeometry(76, 3.4, 5), 0, 1.7, Z);
  add("palace", TILE, new THREE.BoxGeometry(76.3, 0.35, 5.2), 0, 3.3, Z);
  for (let i = -14; i <= 14; i++) {
    const hole = new THREE.Shape();
    hole.moveTo(-0.85, 0);
    hole.lineTo(0.85, 0);
    hole.lineTo(0.85, 1.5);
    hole.quadraticCurveTo(0.8, 2.3, 0, 2.75);
    hole.quadraticCurveTo(-0.8, 2.3, -0.85, 1.5);
    add("light", "#ffcf87", new THREE.ShapeGeometry(hole), i * 2.55, 0.2, Z + 2.53);
  }
  dome(0, Z, 4.6, 3.4);
  for (const s of [-1, 1]) {
    dome(s * 9.6, Z, 2.5, 3.4);
    dome(s * 17.5, Z, 2, 3.4);
    dome(s * 27, Z, 2.7, 3.4);
    for (const x of [13.6, 36.6]) {
      add("palace", PALE, new THREE.CylinderGeometry(0.72, 0.95, 11, 10), s * x, 5.5, Z);
      add("palace", TILE, new THREE.CylinderGeometry(1.1, 1.1, 0.4, 10), s * x, 10.6, Z);
      dome(s * x, Z, 0.9, 11);
    }
    // Low hills behind, and gardens along the shore.
    for (let i = 0; i < 5; i++) add("hills", "#5b5a92", lump(9 + i * 1.6, 2, 40 + i * s, 0.42), s * (38 + i * 15), 0, Z - 26 + i * 3);
    for (let i = 0; i < 9; i++) add("trees", "#3c6655", lump(1.5 + (i % 3) * 0.4, 2, 70 + i * s, 1), s * (40 + i * 3.4), 1.3, Z + 4 + (i % 2) * 2);

    // A landing of marble on each side, close by, with a small pavilion on it.
    add("near", PALE, new THREE.BoxGeometry(9, 0.5, 10), s * 13.4, 0.25, -3);
    add("near", TILE, new THREE.BoxGeometry(9.05, 0.12, 10.05), s * 13.4, 0.42, -3);
    for (const [x, z] of [[10.4, -6], [13.8, -6], [10.4, -2.6], [13.8, -2.6]]) add("near", PALE, column(3, 0.17), s * x, 0.5, z);
    add("near", STONE, new THREE.BoxGeometry(4.5, 0.5, 4.5), s * 12.1, 3.75, -4.3);
    add("near", TILE, new THREE.BoxGeometry(4.56, 0.16, 4.56), s * 12.1, 3.75, -4.3);
    add("near", "#3f8f8c", new THREE.SphereGeometry(1.75, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.12, 1), s * 12.1, 4, -4.3);
    add("near", GOLD, new THREE.ConeGeometry(0.1, 0.9, 8), s * 12.1, 6.35, -4.3);
    add("near", GOLD, new THREE.SphereGeometry(0.24, 12, 8), s * 12.1, 2.9, -4.3);
    for (const [x, z] of [[9.6, 1], [9.6, -0.6]]) add("near", "#e39ab0", lump(0.42, 1, 11 + x + z, 0.8), s * x, 0.7, z);
  }
  // Steps go down from where one stands, into the water.
  for (let i = 0; i < 3; i++) add("steps", i % 2 ? STONE : PALE, new THREE.BoxGeometry(9 - i * 0.8, 0.2, 1), 0, 0.1 - i * 0.05, 9.2 - i * 0.95);
  return parts;
}
