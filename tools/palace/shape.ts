import * as THREE from "three";

/*
 * The palace gate over the clouds, in plain shapes. It is built twice from the
 * same numbers: tools/palace renders it for a picture to be made from, and the
 * landing page lays that picture back over it, so the camera can move about in it.
 */

/** Where the picture was taken from. */
export const EYE = { at: [0, 2.7, 17], to: [0, 3.35, 0], fov: 40, wide: 16 / 9 } as const;
/** The top of the stand, where the mushaf is. */
export const STAND: [x: number, y: number, z: number] = [0, 1.62, 0];

export type Part = [name: string, colour: string, geometry: THREE.BufferGeometry];

export const moved = (g: THREE.BufferGeometry, x: number, y: number, z: number, turn = 0) => g.rotateY(turn).translate(x, y, z);

/** The outline of a pointed arch, from the foot on one side to the other. */
function arch(half: number, spring: number, apex: number, steps = 14): THREE.Vector2[] {
  // Two circles, each drawn about a point beyond the middle.
  const rise = Math.max(apex - spring, half * 1.2);
  // One that is broad for its height is the same, pressed down.
  const low = (apex - spring) / rise;
  const r = (half * half + rise * rise) / (2 * half);
  const end = Math.atan2(rise, r - half);
  const side = Array.from({ length: steps + 1 }, (_, i) => {
    const a = (end * i) / steps;
    return new THREE.Vector2(half - r + r * Math.cos(a), spring + r * Math.sin(a) * low);
  });
  return [new THREE.Vector2(half, 0), ...side, ...side.slice(0, -1).reverse().map((p) => new THREE.Vector2(-p.x, p.y)), new THREE.Vector2(-half, 0)];
}

/** A wall with an arch through it. */
export function wall(wide: number, tall: number, deep: number, half: number, spring: number, apex: number) {
  const shape = new THREE.Shape([new THREE.Vector2(-wide / 2, 0), ...arch(half, spring, apex).reverse(), new THREE.Vector2(wide / 2, 0), new THREE.Vector2(wide / 2, tall), new THREE.Vector2(-wide / 2, tall)]);
  return new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2);
}

/** A band that stands out round an arch. */
export function band(half: number, spring: number, apex: number, thick: number, deep: number) {
  const shape = new THREE.Shape([...arch(half + thick, spring, apex + thick * 1.25), ...arch(half - 0.03, spring, apex - 0.04).reverse()]);
  return new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2);
}

export function column(h: number, r: number) {
  return new THREE.LatheGeometry([[0, 0], [r * 1.7, 0], [r * 1.7, h * 0.04], [r * 1.25, h * 0.08], [r, h * 0.11], [r * 0.88, h * 0.86], [r * 1.15, h * 0.89], [r * 1.75, h * 0.96], [r * 1.75, h], [0, h]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
}

export function dome(r: number) {
  const line = [[1, 0], [1.08, 0.28], [1.02, 0.6], [0.78, 0.95], [0.42, 1.24], [0.12, 1.46], [0.03, 1.72], [0, 1.95]];
  return new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x * r, y * r)), 20);
}

/** The same lumps each time. */
export function lots(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
export function lump(r: number, detail: number, seed: number, flat = 1) {
  const any = lots(seed);
  const g = new THREE.IcosahedronGeometry(r, detail);
  const at = g.attributes.position;
  const kept = new Map<string, number>();
  for (let i = 0; i < at.count; i++) {
    const key = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => v.toFixed(3)).join();
    if (!kept.has(key)) kept.set(key, 0.86 + any() * 0.26);
    const k = kept.get(key)!;
    at.setXYZ(i, at.getX(i) * k, at.getY(i) * k * flat, at.getZ(i) * k);
  }
  return g;
}

export const STONE = "#efc7b2";
export const PALE = "#f8dfcf";
export const TILE = "#3f8f86";
export const GOLD = "#e0a24e";

export function palace(): Part[] {
  const parts: Part[] = [];
  const add = (name: string, colour: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, turn = 0) => parts.push([name, colour, moved(g, x, y, z, turn)]);

  // The gate that the picture is seen through.
  add("gate", STONE, wall(26, 14, 1.4, 5.15, 3.5, 6.55), 0, -0.6, 8);
  add("gate-band", TILE, band(5.15, 3.5, 6.55, 0.34, 1.5), 0, -0.6, 8);
  add("gate-floor", PALE, new THREE.BoxGeometry(12, 0.6, 6), 0, -0.75, 9);

  // The path, with water down the middle of it.
  add("path", PALE, new THREE.BoxGeometry(6.4, 0.5, 12), 0, -0.45, 4);
  add("water", "#8fd0d6", new THREE.BoxGeometry(1.5, 0.06, 7.2), 0, -0.19, 5.6);
  for (const s of [-1, 1]) add("rim", STONE, new THREE.BoxGeometry(0.22, 0.16, 7.4), s * 0.86, -0.14, 5.6);

  // The round terrace, and the stand on it.
  for (const [r, y] of [[9.4, -0.75], [8.9, -0.5], [8.4, -0.25]]) add("terrace", PALE, new THREE.CylinderGeometry(r, r, 0.25, 48), 0, y - 0.125 + 0.05, -3);
  add("terrace-ring", TILE, new THREE.RingGeometry(3.1, 3.5, 48).rotateX(-Math.PI / 2), 0, -0.185, -1);
  for (const [r, h, y] of [[2.1, 0.26, -0.2], [1.65, 0.26, 0.06], [1.2, 0.26, 0.32]]) add("steps", STONE, new THREE.CylinderGeometry(r, r + 0.06, h, 8), 0, y + h / 2, 0, Math.PI / 8);
  add("stand", PALE, new THREE.CylinderGeometry(0.72, 0.8, 0.78, 8), 0, 0.97, 0, Math.PI / 8);
  add("stand-top", GOLD, new THREE.CylinderGeometry(0.95, 0.78, 0.18, 8), 0, 1.45, 0, Math.PI / 8);

  // An arcade in a half ring behind it, tallest in the middle.
  const many = 7;
  for (let i = 0; i < many; i++) {
    const a = ((i - (many - 1) / 2) / (many - 1)) * Math.PI * 0.94;
    const mid = i === (many - 1) / 2;
    const [x, z] = [Math.sin(a) * 7.6, -3 - Math.cos(a) * 7.6];
    const tall = mid ? 5.5 : 4.4;
    add("arcade", STONE, wall(3.75, tall, 0.7, 1.32, mid ? 2.7 : 2.2, mid ? 4.45 : 3.6), x, -0.2, z, -a);
    add("arcade-band", TILE, band(1.32, mid ? 2.7 : 2.2, mid ? 4.45 : 3.6, 0.2, 0.84), x, -0.2, z, -a);
    add("cornice", PALE, new THREE.BoxGeometry(3.95, 0.24, 0.95), x, tall - 0.1, z, -a);
  }
  for (let i = 0; i <= many; i++) {
    const a = ((i - many / 2) / (many - 1)) * Math.PI * 0.94;
    add("column", PALE, column(4.3, 0.2), Math.sin(a) * 7.25, -0.2, -3 - Math.cos(a) * 7.25);
  }
  add("dome", TILE, dome(1.35), 0, 5.5, -10.6);
  add("drum", PALE, new THREE.CylinderGeometry(1.45, 1.55, 0.5, 20), 0, 5.4, -10.6);
  add("finial", GOLD, new THREE.ConeGeometry(0.09, 0.9, 8), 0, 8.4, -10.6);

  // Orange trees, and roses at the foot of the gate.
  for (const s of [-1, 1]) {
    add("pot", "#c77a54", new THREE.CylinderGeometry(0.52, 0.36, 0.72, 10), s * 3.75, 0.16, 1.6);
    add("trunk", "#7b5136", new THREE.CylinderGeometry(0.07, 0.1, 1.2, 6), s * 3.75, 1.05, 1.6);
    add("tree", "#4f8a4a", lump(1.02, 2, s > 0 ? 11 : 29), s * 3.75, 2.35, 1.6);
    const any = lots(s > 0 ? 5 : 77);
    for (let i = 0; i < 9; i++) {
      const [u, v] = [any() * Math.PI * 2, any() * 1.5 - 0.5];
      add("orange", "#f08a24", new THREE.IcosahedronGeometry(0.11, 1), s * 3.75 + Math.cos(u) * Math.cos(v) * 0.98, 2.35 + Math.sin(v) * 0.95, 1.6 + Math.sin(u) * Math.cos(v) * 0.98);
    }
    add("roses", "#e58aa0", lump(0.75, 2, s > 0 ? 3 : 41, 0.7), s * 3.9, 0.05, 6.4);
    add("roses", "#d9758f", lump(0.55, 2, s > 0 ? 8 : 52, 0.8), s * 4.5, 0.35, 6.9);
  }

  // Far off, others like it stand in the clouds.
  for (const [x, y, z, k] of [[-19, -1.2, -34, 1.5], [22, 0.6, -46, 1.7], [-34, 1, -70, 2.2], [40, -1, -78, 2.4]]) {
    add("far", STONE, new THREE.CylinderGeometry(2.6 * k, 2.8 * k, 0.6 * k, 12), x, y, z);
    for (let i = 0; i < 8; i++) add("far", PALE, column(3 * k, 0.18 * k), x + Math.sin((i * Math.PI) / 4) * 2.1 * k, y + 0.3 * k, z + Math.cos((i * Math.PI) / 4) * 2.1 * k);
    add("far", STONE, new THREE.CylinderGeometry(2.5 * k, 2.4 * k, 0.5 * k, 12), x, y + 3.5 * k, z);
    add("far", TILE, dome(1.9 * k), x, y + 3.7 * k, z);
  }

  // The clouds that it stands on.
  const any = lots(1234);
  for (let i = 0; i < 90; i++) {
    const far = i > 34;
    const a = any() * Math.PI * 2;
    const r = far ? 0 : 10.5 + any() * 5;
    const [x, z] = far ? [(any() - 0.5) * 150, -18 - any() * 90] : [Math.sin(a) * r, -3 + Math.cos(a) * r];
    if (!far && z > 6) continue;
    const k = far ? 4 + any() * 5 : 1.8 + any() * 1.6;
    add("cloud", "#fff1ea", lump(k, 2, 100 + i, 0.55), x, (far ? -5 : -2.6) + any() * 0.8, z);
  }
  return parts;
}
