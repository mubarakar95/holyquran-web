import * as THREE from "three";
import { band, column, dome, GOLD, lots, lump, moved, PALE, STONE, TILE, wall, type Part } from "./shape";

/** The water court of the palace, where the voices are. It is made as shape.ts is. The water lies at 0. */
export const COURT_EYE = { at: [0, 2.7, 13], to: [0, 3.1, 0], fov: 50, wide: 16 / 9 } as const;

/** Half the width of the pool, and where it ends. */
export const POOL = { half: 5.6, end: -9 } as const;
const KERB = 0.28;

export function court(): Part[] {
  const parts: Part[] = [];
  const add = (name: string, colour: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, turn = 0) => parts.push([name, colour, moved(g, x, y, z, turn)]);
  const { half, end } = POOL;

  // The pool runs from under the reader's feet to the great arch, with its far corners cut.
  const outline = (by: number) => {
    const cut = 2.2 + by * 0.4;
    return [[-half - by, -20], [half + by, -20], [half + by, -end - cut + by], [half + by - cut, -end + by], [-half - by + cut, -end + by], [-half - by, -end - cut + by]].map(([x, y]) => new THREE.Vector2(x, y));
  };
  const flat = (points: THREE.Vector2[], hole: THREE.Vector2[] | null, tall: number) => {
    const shape = new THREE.Shape(points);
    if (hole) shape.holes.push(new THREE.Path(hole));
    return new THREE.ExtrudeGeometry(shape, { depth: tall, bevelEnabled: false }).rotateX(-Math.PI / 2);
  };
  add("water", "#5fb9b4", new THREE.ShapeGeometry(new THREE.Shape(outline(0.02))).rotateX(-Math.PI / 2));
  add("ground", PALE, flat([[-30, -22], [30, -22], [30, 40], [-30, 40]].map(([x, y]) => new THREE.Vector2(x, y)), outline(0.6), 0.5), 0, KERB - 0.62);
  add("kerb", STONE, flat(outline(0.62), outline(0), 0.6), 0, KERB - 0.6);
  add("kerb-tile", TILE, flat(outline(1.15), outline(0.72), 0.02), 0, KERB - 0.11);

  // The great arch at the end, that the light comes through, and a stair of water from it.
  add("arch", STONE, wall(11.4, 10.4, 1.8, 3.1, 4.4, 8.1), 0, 0, -15);
  add("arch-band", TILE, band(3.1, 4.4, 8.1, 0.42, 2), 0, 0, -15);
  add("arch-top", TILE, new THREE.BoxGeometry(11.4, 0.6, 2), 0, 9.5, -15);
  add("cornice", PALE, new THREE.BoxGeometry(12, 0.3, 2.4), 0, 10.4, -15);
  for (const s of [-1, 1]) {
    add("tower", PALE, new THREE.CylinderGeometry(0.62, 0.72, 11.6, 10), s * 5.9, 5.8, -14.7);
    add("tower-dome", TILE, dome(0.78), s * 5.9, 11.6, -14.7);
    add("finial", GOLD, new THREE.ConeGeometry(0.06, 0.6, 8), s * 5.9, 13.3, -14.7);
  }
  for (let i = 0; i < 4; i++) {
    add("stair", PALE, new THREE.BoxGeometry(4.4, 0.3, 1.1), 0, 0.3 + i * 0.28, -9.9 - i * 1.05);
    add("fall", "#bfe6e2", new THREE.BoxGeometry(1.7, 0.06, 1.14), 0, 0.47 + i * 0.28, -9.9 - i * 1.05);
    add("fall", "#dff5f1", new THREE.BoxGeometry(1.7, 0.3, 0.05), 0, 0.32 + i * 0.28, -9.32 - i * 1.05);
  }

  // Arches along both sides, and beside the great one.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = 7.4 - i * 4;
      add("arcade", STONE, wall(4.02, 5.7, 0.7, 1.45, 2.7, 4.5), s * 10.4, 0, z, (s * -Math.PI) / 2);
      add("arcade-band", TILE, band(1.45, 2.7, 4.5, 0.2, 0.84), s * 10.4, 0, z, (s * -Math.PI) / 2);
      add("column", PALE, column(5.4, 0.2), s * 9.9, 0, z - 2);
    }
    add("cornice", PALE, new THREE.BoxGeometry(1.2, 0.26, 25), s * 10.3, 5.8, -2.4);
    add("frieze", TILE, new THREE.BoxGeometry(0.8, 0.36, 25), s * 10.35, 5.42, -2.4);
    add("behind", "#c98f7c", new THREE.BoxGeometry(0.3, 5.8, 26), s * 13.6, 2.9, -2.4);
    add("arcade", STONE, wall(4.7, 5.7, 0.7, 1.45, 2.7, 4.5), s * 8.2, 0, -14.6);
    add("arcade-band", TILE, band(1.45, 2.7, 4.5, 0.2, 0.84), s * 8.2, 0, -14.6);
    add("cornice", PALE, new THREE.BoxGeometry(4.9, 0.26, 1.2), s * 8.3, 5.8, -14.6);
    // Trees in pots along the water, with roses at their feet.
    for (const [i, z] of [3.4, -2.2, -7.8].entries()) {
      add("pot", "#c77a54", new THREE.CylinderGeometry(0.55, 0.4, 0.8, 10), s * 8, KERB + 0.3, z);
      add("trunk", "#7b5136", new THREE.CylinderGeometry(0.08, 0.11, 1.5, 6), s * 8, 1.6, z);
      add("tree", "#4f8a4a", lump(1.1, 2, 11 + i * 7 + s, 1.05), s * 8, 3, z);
      const any = lots(5 + i * 13 + s * 2);
      for (let k = 0; k < 9; k++) {
        const [u, v] = [any() * Math.PI * 2, any() * 1.5 - 0.5];
        add("orange", "#f08a24", new THREE.IcosahedronGeometry(0.11, 1), s * 8 + Math.cos(u) * Math.cos(v) * 1.06, 3 + Math.sin(v) * 1.05, z + Math.sin(u) * Math.cos(v) * 1.06);
      }
      add("roses", "#e58aa0", lump(0.62, 2, 31 + i * 5 + s, 0.7), s * 7.7, 0.55, z - 1.9);
      add("roses", "#d9758f", lump(0.46, 2, 52 + i * 5 + s, 0.8), s * 7.3, 0.48, z - 2.6);
    }
  }

  // Beyond the arch another stands in the clouds.
  add("far", STONE, new THREE.CylinderGeometry(4.6, 5, 1, 12), 0, 0.2, -62);
  for (let i = 0; i < 8; i++) add("far", PALE, column(5.4, 0.34), Math.sin((i * Math.PI) / 4) * 3.8, 0.6, -62 + Math.cos((i * Math.PI) / 4) * 3.8);
  add("far", STONE, new THREE.CylinderGeometry(4.5, 4.3, 0.9, 12), 0, 6.4, -62);
  add("far", TILE, dome(3.4), 0, 6.8, -62);
  const any = lots(4321);
  for (let i = 0; i < 60; i++) {
    const z = -26 - any() * 90;
    add("cloud", "#fff1ea", lump(4 + any() * 6, 2, 400 + i, 0.55), (any() - 0.5) * 170, -5 + any() * 2.6, z);
  }
  return parts;
}
