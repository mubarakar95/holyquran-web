import * as THREE from "three";
import { band, column, GOLD, lots, lump, moved, PALE, STONE, TILE, wall, type Part } from "./shape";

/** The round hall within the palace, where the thirty parts of the mushaf are. It is made as shape.ts is. */
export const HALL_EYE = { at: [0, 2.9, 11.6], to: [0, 4.1, 0], fov: 56, wide: 16 / 9 } as const;

const R = 12.4;
const MANY = 16;

export function hall(): Part[] {
  const parts: Part[] = [];
  const add = (name: string, colour: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, turn = 0) => parts.push([name, colour, moved(g, x, y, z, turn)]);

  // The floor, with rings of tile let into it, and a low dais in the middle.
  add("floor", PALE, new THREE.CylinderGeometry(R + 1, R + 1, 0.3, 64), 0, -0.15);
  for (const [a, b] of [[4.1, 4.5], [8.6, 9.3]]) add("inlay", TILE, new THREE.RingGeometry(a, b, 64).rotateX(-Math.PI / 2), 0, 0.012);
  const star = new THREE.Shape(Array.from({ length: 32 }, (_, i) => new THREE.Vector2(Math.cos((i * Math.PI) / 16), Math.sin((i * Math.PI) / 16)).multiplyScalar(i % 2 ? 5.6 : 8)));
  add("inlay", "#d9a58d", new THREE.ShapeGeometry(star).rotateX(-Math.PI / 2), 0, 0.008);
  for (const [r, y] of [[3.3, 0.12], [2.9, 0.36]]) add("dais", y > 0.2 ? PALE : STONE, new THREE.CylinderGeometry(r, r + 0.05, 0.24, 48), 0, y);
  add("dais-rim", GOLD, new THREE.TorusGeometry(2.9, 0.045, 8, 64).rotateX(Math.PI / 2), 0, 0.48);

  // Arches all round, a gallery of small ones over them, and a dome.
  for (let i = 0; i < MANY; i++) {
    const a = (i / MANY) * Math.PI * 2;
    const [x, z] = [Math.sin(a) * R, Math.cos(a) * R];
    if (z > 9) continue;
    const wide = 2 * R * Math.tan(Math.PI / MANY) + 0.12;
    add("wall", STONE, wall(wide, 6.4, 0.8, 1.62, 2.9, 5.2), x, 0, z, a);
    add("band", TILE, band(1.62, 2.9, 5.2, 0.26, 0.95), x, 0, z, a);
    add("frieze", TILE, new THREE.BoxGeometry(wide, 0.5, 0.95), x, 6.35, z, a);
    add("cornice", PALE, new THREE.BoxGeometry(wide + 0.2, 0.22, 1.5), x, 6.7, z, a);
    add("gallery", STONE, wall(wide, 2.5, 0.6, 0.62, 0.9, 1.75), x * 0.985, 6.8, z * 0.985, a);
    const b = ((i + 0.5) / MANY) * Math.PI * 2;
    const [cx, cz] = [Math.sin(b) * (R - 0.75), Math.cos(b) * (R - 0.75)];
    if (cz < 8.6) add("column", PALE, column(6.6, 0.3), cx, 0, cz);
  }
  add("cornice", PALE, new THREE.TorusGeometry(R - 0.3, 0.22, 6, 64).rotateX(Math.PI / 2), 0, 9.35);
  const round = Array.from({ length: 13 }, (_, i) => {
    const k = (i / 12) * 1.36;
    return new THREE.Vector2(Math.cos(k) * (R - 0.4), 9.3 + Math.sin(k) * 7);
  });
  add("dome", TILE, new THREE.LatheGeometry(round, 32));
  for (let i = 0; i < MANY; i++) {
    const line = new THREE.CatmullRomCurve3(round.map((p) => new THREE.Vector3(Math.sin(((i + 0.5) / MANY) * Math.PI * 2) * (p.x - 0.12), p.y - 0.05, Math.cos(((i + 0.5) / MANY) * Math.PI * 2) * (p.x - 0.12))));
    add("rib", GOLD, new THREE.TubeGeometry(line, 20, 0.11, 5));
  }

  // The clouds outside.
  const any = lots(77);
  for (let i = 0; i < 46; i++) {
    const a = Math.PI + (any() - 0.5) * 3.6;
    const r = 24 + any() * 46;
    add("cloud", "#fff1ea", lump(4 + any() * 5, 2, 300 + i, 0.55), Math.sin(a) * r, -4.6 + any() * 2.4, Math.cos(a) * r);
  }
  return parts;
}
