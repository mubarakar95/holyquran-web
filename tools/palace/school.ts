import * as THREE from "three";
import { band, column, GOLD, moved, PALE, STONE, wall, type Part } from "./shape";

/** A school where the Quran is learned by heart, at dusk: the lamps that hang in it are drawn by palace/lamps.ts. It is made as shape.ts is. */
export const SCHOOL_EYE = { at: [0, 2.1, 13], to: [0, 3.35, 0], fov: 50, wide: 16 / 9 } as const;

const INDIGO = "#2f3f86";
const WOOD = "#7a4a30";
/** How far one bay is from the next, where the first is, and how many there are. */
const [STEP, FIRST, BAYS] = [4.2, 6.6, 8];
const HALF = 5.6;

export function school(): Part[] {
  const parts: Part[] = [];
  const add = (name: string, colour: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, turn = 0) => parts.push([name, colour, moved(g, x, y, z, turn)]);
  const end = FIRST - STEP * BAYS;

  // A polished floor with one long carpet down it.
  add("floor", "#d9b5a2", new THREE.BoxGeometry(40, 0.4, 60), 0, -0.2, -10);
  add("carpet", "#7a1f35", new THREE.BoxGeometry(3.3, 0.04, 44), 0, 0.02, -8);
  for (const s of [-1, 1]) add("carpet", GOLD, new THREE.BoxGeometry(0.12, 0.05, 44), s * 1.45, 0.02, -8);
  for (let i = 0; i < 10; i++) add("carpet", INDIGO, new THREE.CylinderGeometry(0.62, 0.62, 0.05, 8), 0, 0.025, 8 - i * 3.1, Math.PI / 8);

  for (const s of [-1, 1]) {
    // Down each side an arcade, with a niche of tiles behind each arch.
    for (let i = 0; i <= BAYS; i++) {
      const z = FIRST - i * STEP;
      const near = i === 0 ? "near" : "deep";
      add(`${near}-column`, PALE, column(3.7, 0.27), s * HALF, 0, z);
      add(`${near}-column`, STONE, new THREE.BoxGeometry(0.7, 0.5, 0.7), s * HALF, 3.9, z);
      if (i === BAYS) continue;
      const m = z - STEP / 2;
      add(`${near}-arch`, STONE, wall(STEP, 6.1, 0.5, 1.62, 2.6, 4.7), s * HALF, 0, m, Math.PI / 2);
      add(`${near}-arch`, INDIGO, band(1.62, 2.6, 4.7, 0.18, 0.62), s * HALF, 0, m, Math.PI / 2);
      add("niche", "#5a5f9a", new THREE.BoxGeometry(0.2, 6, STEP), s * (HALF + 1.9), 3, m);
      // Shelves of closed books in the niche, and a low desk before it to sit at.
      for (const y of [1.5, 2.35, 3.2]) add("shelf", WOOD, new THREE.BoxGeometry(0.5, 0.08, 2.5), s * (HALF + 1.6), y, m);
      for (const y of [1.54, 2.39]) for (let k = 0; k < 12; k++) add("books", ["#5c1a2e", "#23346f", "#8a5a2e", "#3a1f46"][(k * 7 + i) % 4], new THREE.BoxGeometry(0.34, 0.5 + ((k * 5) % 3) * 0.07, 0.15), s * (HALF + 1.6), y + 0.28, m - 1 + k * 0.18);
      add("desk", WOOD, new THREE.BoxGeometry(0.72, 0.07, 1.5), s * 3.7, 0.52, m);
      for (const k of [-1, 1]) add("desk", WOOD, new THREE.BoxGeometry(0.66, 0.5, 0.08), s * 3.7, 0.25, m + k * 0.62);
      add("cushion", i % 2 ? "#8c2c45" : "#33448c", new THREE.CylinderGeometry(0.44, 0.48, 0.16, 16), s * 4.7, 0.08, m);
    }
    add("cornice", INDIGO, new THREE.BoxGeometry(0.75, 0.5, STEP * BAYS + 6), s * HALF, 6.3, (FIRST + end) / 2);
    add("cornice", GOLD, new THREE.BoxGeometry(0.85, 0.08, STEP * BAYS + 6), s * HALF, 6.6, (FIRST + end) / 2);
  }

  // A round vault, with a rib over each pair of columns and stars between them.
  add("vault", "#33427f", new THREE.CylinderGeometry(HALF, HALF, STEP * BAYS + 8, 40, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), 0, 6.6, (FIRST + end) / 2);
  for (let i = 0; i <= BAYS; i++) {
    const z = FIRST - i * STEP;
    add(i ? "deep-rib" : "near-rib", STONE, new THREE.TorusGeometry(HALF - 0.05, 0.24, 8, 40, Math.PI), 0, 6.6, z);
    if (i < BAYS) for (const a of [0.5, 1.05, Math.PI / 2, Math.PI - 1.05, Math.PI - 0.5]) add("star", GOLD, new THREE.CylinderGeometry(0.42, 0.42, 0.06, 8).rotateZ(a - Math.PI / 2), Math.cos(a) * (HALF - 0.05), 6.6 + Math.sin(a) * (HALF - 0.05), z - STEP / 2);
  }

  // At the far end a tall arch looks out on a garden and the evening sky.
  add("end", STONE, wall(14, 13, 0.7, 2.2, 3.4, 6.6), 0, 0, end);
  add("end", INDIGO, band(2.2, 3.4, 6.6, 0.4, 0.9), 0, 0, end);
  add("sky", "#f3b98f", new THREE.PlaneGeometry(12, 12), 0, 5, end - 9);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add("cypress", "#3e6b48", new THREE.ConeGeometry(0.5, 4.4, 8), s * (1.1 + i * 0.5), 2.2, end - 2.5 - i * 2);
  return parts;
}
