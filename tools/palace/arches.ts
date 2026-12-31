import * as THREE from "three";
import { column, GOLD, lump, moved, PALE, STONE, TILE, type Part } from "./shape";

/** The hall of many arches, where two ayahs that are nearly the same are laid together. It is made as shape.ts is. */
export const ARCHES_EYE = { at: [0, 2.5, 12.5], to: [0, 3.3, 0], fov: 50, wide: 16 / 9 } as const;

/** The lines of columns, from the nave outwards, and how far one column is from the next. */
const LINES = [5.4, 9, 12.6];
const [STEP, FIRST, ROWS] = [3.6, 5.4, 9];
const ROSE = "#c46a55";

/** An arch of wedges in two colours by turns, a little more than half round. */
function wedges(r: number, thick: number, deep: number, many: number): [colour: string, g: THREE.BufferGeometry][] {
  const [from, to] = [-0.32, Math.PI + 0.32];
  return Array.from({ length: many }, (_, i) => {
    const [a, b] = [from + ((to - from) * i) / many, from + ((to - from) * (i + 1)) / many];
    const shape = new THREE.Shape();
    shape.absarc(0, 0, r + thick, a, b, false);
    shape.absarc(0, 0, r, b, a, true);
    return [i % 2 ? PALE : ROSE, new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -deep / 2)];
  });
}

export function arches(): Part[] {
  const parts: Part[] = [];
  const add = (name: string, colour: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, turn = 0) => parts.push([name, colour, moved(g, x, y, z, turn)]);

  // A floor like still water, with a step across it that the panes stand on.
  add("floor", PALE, new THREE.BoxGeometry(60, 0.4, 70), 0, -0.2, -14);
  for (const s of [-1, 1]) add("inlay", TILE, new THREE.BoxGeometry(0.34, 0.02, 60), s * 4.3, 0.01, -14);
  for (let i = 0; i < 9; i++) {
    const star = new THREE.Shape(Array.from({ length: 16 }, (_, k) => new THREE.Vector2(Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)).multiplyScalar(k % 2 ? 0.8 : 1.15)));
    add("inlay", i % 2 ? "#d9a58d" : TILE, new THREE.ShapeGeometry(star).rotateX(-Math.PI / 2), 0, 0.012, 5.2 - i * 3.4);
  }
  add("step", STONE, new THREE.BoxGeometry(8, 0.24, 1.3), 0, 0.12, 0);
  add("step-line", GOLD, new THREE.BoxGeometry(7.7, 0.03, 0.16), 0, 0.25, 0);

  // Columns in lines, with two arches one over the other from each to the next, and from line to line.
  for (const s of [-1, 1]) {
    LINES.forEach((x, l) => {
      const near = l === 0 ? "near" : "deep";
      for (let i = 0; i < ROWS; i++) {
        const z = FIRST - i * STEP;
        add(`${near}-column`, l % 2 ? "#d9a58d" : "#e9d3c4", column(3.5, 0.24), s * x, 0, z);
        add(`${near}-column`, STONE, new THREE.BoxGeometry(0.62, 2.7, 0.62), s * x, 4.85, z);
        if (i < ROWS - 1) for (const y of [3.95, 5.55]) for (const [colour, g] of wedges(1.32, 0.44, 0.5, 13)) add(`${near}-arch`, colour, g, s * x, y, z - STEP / 2, Math.PI / 2);
        if (l < LINES.length - 1) for (const [colour, g] of wedges(1.32, 0.44, 0.5, 13)) add("deep-arch", colour, g, s * (x + STEP / 2), 3.95, z);
      }
      add(`${near}-wall`, STONE, new THREE.BoxGeometry(0.6, 1.5, 33), s * x, 7.95, -10);
      if (!l) add("near-wall", TILE, new THREE.BoxGeometry(0.66, 0.42, 33), s * x, 7.6, -10);
    });
    add("side", "#c98f7c", new THREE.BoxGeometry(0.4, 9, 40), s * 16.4, 4.5, -10);
  }

  // Beams and painted boards over the nave.
  add("roof", "#6d4030", new THREE.BoxGeometry(34, 0.3, 40), 0, 9.3, -10);
  for (let i = 0; i < 11; i++) add("beam", "#a5683f", new THREE.BoxGeometry(10.8, 0.44, 0.5), 0, 8.94, 6 - i * 3);

  // At the end a great arch of striped stone, and in it a window of pierced stone that the light comes through.
  const end = -25.2;
  add("end", STONE, new THREE.BoxGeometry(34, 10, 0.6), 0, 4.6, end - 0.6);
  for (const [colour, g] of wedges(2.7, 0.8, 0.9, 21)) add("end", colour, g, 0, 4.6, end);
  add("end", TILE, new THREE.TorusGeometry(3.66, 0.1, 6, 60, Math.PI + 0.64).rotateZ(-0.32), 0, 4.6, end + 0.45);
  add("window", "#ffe9c4", new THREE.CircleGeometry(2.7, 48), 0, 4.6, end - 0.2);
  add("window", "#ffe9c4", new THREE.PlaneGeometry(5.1, 3.8), 0, 1.9, end - 0.2);
  for (let i = 0; i < 6; i++) add("lattice", PALE, new THREE.TorusGeometry(0.5 + i * 0.42, 0.06, 5, 40), 0, 4.6, end - 0.1);
  for (let i = 0; i < 8; i++) add("lattice", PALE, new THREE.BoxGeometry(5.3, 0.1, 0.08).rotateZ((i * Math.PI) / 8), 0, 4.6, end - 0.1);
  for (const s of [-1, 1]) add("end-column", PALE, column(3.8, 0.28), s * 2.9, 0, end + 0.3);

  // Lamps on long chains, down both sides of the nave.
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const z = 0.6 - i * 6;
    add("lamp", GOLD, new THREE.CylinderGeometry(0.015, 0.015, 3.2, 5), s * 4.2, 7.4, z);
    add("lamp", GOLD, new THREE.SphereGeometry(0.27, 12, 10), s * 4.2, 5.7, z);
    add("lamp", GOLD, new THREE.ConeGeometry(0.2, 0.3, 10), s * 4.2, 6, z);
  }
  // Orange trees by the nearest columns.
  for (const s of [-1, 1]) {
    add("pot", "#c77a54", new THREE.CylinderGeometry(0.5, 0.36, 0.75, 10), s * 6.9, 0.38, 3.6);
    add("trunk", "#7b5136", new THREE.CylinderGeometry(0.07, 0.1, 1.1, 6), s * 6.9, 1.2, 3.6);
    add("tree", "#4f8a4a", lump(0.92, 2, 21 + s, 1.02), s * 6.9, 2.35, 3.6);
    for (let k = 0; k < 8; k++) add("orange", "#f08a24", new THREE.IcosahedronGeometry(0.1, 1), s * 6.9 + Math.cos(k * 2.4) * 0.85, 2 + (k / 8) * 1.1, 3.6 + Math.abs(Math.sin(k * 2.4)) * 0.85);
  }
  return parts;
}
