import * as THREE from "three";
import { band, column, dome, GOLD, lots, lump, moved, PALE, STONE, TILE, wall, type Part } from "./shape";

/** The terrace of the palace that is open to the whole sky, where the globe is. It is made as shape.ts is. */
export const TERRACE_EYE = { at: [0, 2.6, 13], to: [0, 3.5, 0], fov: 50, wide: 16 / 9 } as const;

/** How high the stand of the globe is. */
export const STAND_TOP = 1.02;

export function terrace(): Part[] {
  const parts: Part[] = [];
  const add = (name: string, colour: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, turn = 0) => parts.push([name, colour, moved(g, x, y, z, turn)]);
  const flat = (points: THREE.Vector2[]) => new THREE.ShapeGeometry(new THREE.Shape(points)).rotateX(-Math.PI / 2);
  const rays = (many: number, far: number, near: number) => Array.from({ length: many * 2 }, (_, i) => new THREE.Vector2(Math.sin((i * Math.PI) / many), Math.cos((i * Math.PI) / many)).multiplyScalar(i % 2 ? near : far));

  // A round floor, with a rose of the winds let into it.
  add("floor", PALE, new THREE.CylinderGeometry(9.6, 9.6, 0.4, 72), 0, -0.2);
  add("floor", PALE, new THREE.BoxGeometry(19.2, 0.4, 16), 0, -0.2, 8);
  add("inlay", TILE, new THREE.RingGeometry(6.5, 7.1, 72).rotateX(-Math.PI / 2), 0, 0.01);
  add("inlay", GOLD, new THREE.RingGeometry(7.2, 7.28, 72).rotateX(-Math.PI / 2), 0, 0.01);
  add("inlay", "#d9a58d", flat(rays(16, 5.2, 2.6)), 0, 0.008);
  add("inlay", TILE, flat(rays(8, 6.3, 1.7)), 0, 0.012);

  // The stand that the globe is over.
  for (const [r, h, y, c] of [[2.5, 0.2, 0, STONE], [2.05, 0.2, 0.2, PALE]] as const) add("stand", c, new THREE.CylinderGeometry(r, r + 0.05, h, 8), 0, y + h / 2, 0, Math.PI / 8);
  add("stand", PALE, new THREE.CylinderGeometry(1.05, 1.35, 0.46, 8), 0, 0.63, 0, Math.PI / 8);
  add("stand-top", GOLD, new THREE.CylinderGeometry(1.32, 1.05, 0.16, 8), 0, 0.94, 0, Math.PI / 8);

  // A low rail round the far side, open in the middle where steps go down into the clouds.
  const R = 9.1;
  for (let i = 0; i <= 26; i++) {
    const a = Math.PI + ((i - 13) / 13) * 1.75;
    if (Math.abs(a - Math.PI) < 0.2) continue;
    const [x, z] = [Math.sin(a) * R, Math.cos(a) * R];
    const post = i % 4 === 1;
    add("rail", post ? STONE : PALE, post ? new THREE.BoxGeometry(0.5, 1.15, 0.5) : column(0.8, 0.09), x, post ? 0.57 : 0.06, z, a);
    if (post) add("rail", GOLD, new THREE.SphereGeometry(0.17, 12, 8), x, 1.3, z);
  }
  for (const s of [-1, 1]) {
    const line = new THREE.CatmullRomCurve3(Array.from({ length: 20 }, (_, i) => {
      const a = Math.PI + s * (0.24 + (i / 19) * 1.5);
      return new THREE.Vector3(Math.sin(a) * R, 0.93, Math.cos(a) * R);
    }));
    add("rail", STONE, new THREE.TubeGeometry(line, 60, 0.13, 6));
  }

  // On both sides a wing of the palace, each with a small dome, and the sky left free between.
  for (const s of [-1, 1]) {
    for (const [i, z] of [5.4, 1.2, -3].entries()) {
      const x = s * (10.3 - i * 0.35);
      add("wing", STONE, wall(4.22, 6.2, 0.8, 1.5, 2.9, 4.8), x, 0, z, s * (-Math.PI / 2 + 0.08));
      add("wing-band", TILE, band(1.5, 2.9, 4.8, 0.22, 0.95), x, 0, z, s * (-Math.PI / 2 + 0.08));
      add("wing-column", PALE, column(5.9, 0.22), x - s * 0.55, 0, z - 2.1);
      add("cornice", PALE, new THREE.BoxGeometry(4.4, 0.28, 1.3), x, 6.3, z, s * (-Math.PI / 2 + 0.08));
      add("frieze", TILE, new THREE.BoxGeometry(4.24, 0.4, 0.92), x, 5.9, z, s * (-Math.PI / 2 + 0.08));
      add("behind", "#c98f7c", new THREE.BoxGeometry(0.3, 6.3, 4.6), s * 13.4, 3.1, z);
    }
    // A tower at the end of each, open under its dome.
    const [x, z] = [s * 9.5, -6.7];
    add("tower", STONE, new THREE.CylinderGeometry(1.25, 1.4, 6.6, 8), x, 3.3, z, Math.PI / 8);
    add("tower-band", TILE, new THREE.CylinderGeometry(1.33, 1.33, 0.5, 8), x, 5.8, z, Math.PI / 8);
    add("cornice", PALE, new THREE.CylinderGeometry(1.6, 1.35, 0.3, 8), x, 6.75, z, Math.PI / 8);
    for (let i = 0; i < 8; i++) add("tower", PALE, column(1.9, 0.1), x + Math.sin((i * Math.PI) / 4) * 1.1, 6.9, z + Math.cos((i * Math.PI) / 4) * 1.1);
    add("cornice", PALE, new THREE.CylinderGeometry(1.4, 1.4, 0.24, 16), x, 8.9, z);
    add("tower-dome", TILE, dome(1.15), x, 9, z);
    add("finial", GOLD, new THREE.ConeGeometry(0.07, 0.7, 8), x, 11.5, z);

    // Orange trees in pots, and roses by the rail.
    for (const [i, [tx, tz]] of [[6.6, 3.2], [7, -2.4]].entries()) {
      add("pot", "#c77a54", new THREE.CylinderGeometry(0.58, 0.42, 0.85, 10), s * tx, 0.43, tz);
      add("trunk", "#7b5136", new THREE.CylinderGeometry(0.08, 0.11, 1.3, 6), s * tx, 1.45, tz);
      add("tree", "#4f8a4a", lump(1.05, 2, 13 + i * 9 + s, 1.02), s * tx, 2.75, tz);
      const any = lots(9 + i * 17 + s * 3);
      for (let k = 0; k < 10; k++) {
        const [u, v] = [any() * Math.PI * 2, any() * 1.5 - 0.5];
        add("orange", "#f08a24", new THREE.IcosahedronGeometry(0.115, 1), s * tx + Math.cos(u) * Math.cos(v), 2.75 + Math.sin(v) * 0.98, tz + Math.sin(u) * Math.cos(v));
      }
    }
    add("roses", "#e58aa0", lump(0.66, 2, 33 + s, 0.75), s * 5, 0.42, -6.6);
    add("roses", "#d9758f", lump(0.5, 2, 57 + s, 0.8), s * 5.9, 0.36, -6.1);
  }

  // Other palaces, near and far, all over the world of clouds.
  for (const [x, y, z, k] of [[-13, -3.4, -44, 1.5], [15, -2.4, -58, 1.9], [-30, -2, -84, 2.7], [4, -3.6, -96, 2.4], [38, -4, -100, 3.1], [-9, -4.4, -128, 2.6], [26, -5, -140, 3]]) {
    add("far", STONE, new THREE.CylinderGeometry(2.6 * k, 2.8 * k, 0.6 * k, 12), x, y, z);
    for (let i = 0; i < 8; i++) add("far", PALE, column(3 * k, 0.18 * k), x + Math.sin((i * Math.PI) / 4) * 2.1 * k, y + 0.3 * k, z + Math.cos((i * Math.PI) / 4) * 2.1 * k);
    add("far", STONE, new THREE.CylinderGeometry(2.5 * k, 2.4 * k, 0.5 * k, 12), x, y + 3.5 * k, z);
    add("far", TILE, dome(1.9 * k), x, y + 3.7 * k, z);
  }
  const any = lots(2468);
  for (let i = 0; i < 90; i++) {
    const z = -20 - any() * 120;
    add("cloud", "#fff1ea", lump(4 + any() * 6, 2, 500 + i, 0.5), (any() - 0.5) * 220, -7 + any() * 2.8, z);
  }
  return parts;
}
