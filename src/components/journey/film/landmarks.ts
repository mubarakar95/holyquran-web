import * as THREE from "three";
import { TINTS } from "@/components/glass/kit";
import { drawing, star } from "./kit";
import { painted, type Lettering } from "./mushaf";
import { doors, FINIAL, oblong, pierced, PILLAR, pointed, Solid } from "./solid";
import { clamp, ease, lerp, some } from "./time";

const [CREAM, WHITE, SAND, ROSE] = ["#fff9f0", "#ffffff", "#f7dcc2", "#f3cdb4"];

/** Everything still that the city is built of, by what it is made of. */
export const materials = () => ({ walls: new Solid(), plain: new Solid(), glaze: new Solid(), gold: new Solid(), lamp: new Solid(), floor: new Solid(), water: new Solid(), green: new Solid() });
export type Kit = ReturnType<typeof materials>;
/** The same few, wherever they are set down. */
export function stand(kit: Kit, id: number, x: number, y: number, z: number, turn = 0) {
  for (const solid of Object.values(kit)) {
    solid.place.makeRotationY(turn).setPosition(x, y, z);
    solid.now = id;
  }
  return kit;
}

export interface Extra {
  /** Where the sign over it is fixed, and how far it reaches. */
  top: number;
  wide: number;
  /** What is not of the kit, as seen from where the building stands. */
  things?: THREE.Object3D[];
  update?: (time: number) => void;
}
type Lift = (material: THREE.MeshStandardMaterial, id?: number) => THREE.MeshStandardMaterial;

function finial({ gold }: Kit, x: number, y: number, z: number, big: number) {
  gold.turned(x, z, y, FINIAL, 8, big * 0.9, big);
}

/** A slim tower with a gallery and a dome. */
function turret(kit: Kit, x: number, z: number, y: number, r: number, high: number, roof: string) {
  const { plain, glaze, lamp } = kit;
  plain.dye(CREAM).walls(x, z, 8, r, r * 0.9, y, y + high);
  plain.dye(WHITE).walls(x, z, 8, r * 0.95, r * 1.42, y + high - r * 0.5, y + high).drum(x, z, 8, r * 1.45, y + high, y + high + r * 0.22);
  lamp.walls(x, z, 8, r * 0.62, r * 0.62, y + high, y + high + r * 1.9);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    plain.box(r * 0.2, r * 1.9, r * 0.2, x + Math.sin(a) * r * 0.82, y + high, z + Math.cos(a) * r * 0.82, a);
  }
  plain.drum(x, z, 8, r * 1.12, y + high + r * 1.85, y + high + r * 2.1);
  glaze.dye(roof).dome(x, z, y + high + r * 2.1, r * 0.92, r * 1.15, 8);
  finial(kit, x, y + high + r * 3.7, z, r * 1.1);
}

/** Straight steps up to a door, coming down towards +z. */
function steps({ plain }: Kit, wide: number, high: number, many: number, z: number, x = 0) {
  plain.dye(WHITE);
  for (let i = 0; i < many; i++) plain.box(wide, (high * (many - i)) / many, 0.42, x, 0, z + i * 0.42);
}

/** An ayah to go round a ring, as many times as it fits. */
function band(ayah: string, family: string): THREE.Texture {
  const [w, h] = [4096, 220];
  const t = drawing(w, h, (pen) => {
    pen.font = `112px ${family}`;
    pen.direction = "rtl";
    pen.textAlign = "center";
    pen.textBaseline = "alphabetic";
    pen.fillStyle = pen.strokeStyle = "#fff";
    pen.lineWidth = 4;
    pen.lineJoin = "round";
    const long = pen.measureText(ayah).width + 190;
    const times = Math.max(1, Math.floor(w / long));
    const fit = Math.min(1, w / long);
    for (let i = 0; i < times; i++) {
      pen.save();
      pen.translate(((i + 0.5) / times) * w, 142);
      pen.scale(fit, fit);
      pen.fillText(ayah, 0, 0);
      // A little heavier than it is, since it is seen from so far.
      pen.strokeText(ayah, 0, 0);
      pen.restore();
      for (const shift of [0, w]) {
        star(pen, (i / times) * w + shift, h / 2, 26);
        pen.fill();
      }
    }
  }, false);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** The Quran: an open court, with the seven ayahs of its first surah rising out of the middle of it. */
export function court(kit: Kit, ayahs: string[], family: string, own: Record<string, THREE.IUniform>): Extra {
  const { plain, glaze, water, floor, gold } = kit;
  const roof = TINTS.fresh;
  for (const [r, y] of [[9.6, 0.3], [9.1, 0.6], [8.6, 0.9]]) plain.dye(WHITE).drum(0, 0, 8, r / Math.cos(Math.PI / 8), y - 0.3, y, Math.PI / 8);
  floor.flat(0, 0, 8, 0, 8.2, 0.94);
  // Eight sides, with three arches in each and a band of glaze over them.
  const [far, long] = [7.3, 2 * 7.3 * Math.tan(Math.PI / 8)];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const at = [Math.sin(a) * far, 0.9, Math.cos(a) * far, a] as const;
    plain.dye(CREAM).add(pierced(oblong(long, 4.3), doors(3, long - 0.7, 1.35, 3.25), 0.62), ...at);
    glaze.dye(roof).box(long, 0.46, 0.72, at[0], at[1] + 3.62, at[2], a);
    plain.dye(WHITE).box(long + 0.4, 0.2, 1.05, at[0], at[1] + 4.3, at[2], a);
    for (let k = 0; k < 9; k++) {
      const w = ((k + 0.5) / 9 - 0.5) * (long - 0.8);
      plain.box(0.3, 0.42, 0.26, at[0] + Math.cos(a) * w, at[1] + 4.5, at[2] - Math.sin(a) * w, a);
    }
    const b = a + Math.PI / 8;
    turret(kit, Math.sin(b) * 7.95, Math.cos(b) * 7.95, 0.9, 0.66, 6.4, roof);
  }
  // The water in the middle, and the light that stands in it.
  water.flat(0, 0, 48, 2.9, 5.1, 1.02);
  plain.dye(WHITE).arc(5.1, 5.5, 0.9, 1.2, 0, Math.PI * 2, 48).drum(0, 0, 32, 2.9, 0.9, 1.25).drum(0, 0, 32, 2.3, 1.25, 1.6);
  gold.arc(2.12, 2.3, 1.6, 1.85, 0, Math.PI * 2, 40);
  for (let i = 0; i < 4; i++) plain.box(1.3, 0.22, 2.4, Math.sin((i * Math.PI) / 2) * 4, 0.95, Math.cos((i * Math.PI) / 2) * 4, (i * Math.PI) / 2);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 1.6, 90, 40, 1, true).translate(0, 45, 0),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: own,
      vertexShader: `varying vec2 vOn; varying vec3 vN, vD; void main() { vOn = uv; vN = normalize(normalMatrix * normal); vec4 at = modelViewMatrix * vec4(position, 1.0); vD = normalize(-at.xyz); gl_Position = projectionMatrix * at; }`,
      fragmentShader: `uniform float uTime, uDark, uStrong; varying vec2 vOn; varying vec3 vN, vD; void main() { float a = pow(abs(dot(normalize(vN), vD)), 2.2) * pow(1.0 - vOn.y, 2.4) * (0.62 + 0.05 * sin(vOn.y * 190.0 - uTime * 2.0)); gl_FragColor = vec4(mix(vec3(1.0, 0.97, 0.86), vec3(1.0, 0.86, 0.6), uDark), a * uStrong * 0.8); }`,
    }),
  );
  beam.position.y = 1.7;
  beam.renderOrder = 9;
  const [tall, step, foot] = [1.5, 1.72, 4.1];
  const rings = ayahs.map((ayah, i) => {
    // The first of them on top, where the tower of them is narrowest.
    const up = ayahs.length - 1 - i;
    const r = 4.7 - up * 0.26;
    const ring = new THREE.Group();
    const shape = new THREE.CylinderGeometry(r - 0.08, r + 0.08, tall, 96, 1, true);
    const uniforms = { ...own, uBand: { value: band(ayah, family) } };
    const vertexShader = `varying vec2 vOn; void main() { vOn = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
    const edge = `float edge = smoothstep(0.045, 0.0, abs(abs(vOn.y - 0.5) - 0.455));`;
    // Only the side towards you has the words on it: from behind they would be the wrong way round.
    const front = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms, vertexShader, fragmentShader: `uniform sampler2D uBand; uniform float uDark, uStrong; varying vec2 vOn; void main() { ${edge} float a = texture2D(uBand, vOn).a; vec3 glass = mix(vec3(1.0, 0.98, 0.93), vec3(0.09, 0.2, 0.3), uDark), ink = mix(vec3(0.0, 0.13, 0.09), vec3(1.0, 0.88, 0.62), uDark); gl_FragColor = vec4(mix(mix(glass, vec3(1.0, 0.78, 0.42), edge), ink, a), max(max(a, edge * 0.9), mix(0.8, 0.55, uDark)) * uStrong);\n#include <colorspace_fragment>\n}` });
    const back = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, uniforms, vertexShader, fragmentShader: `uniform float uDark, uStrong; varying vec2 vOn; void main() { ${edge} gl_FragColor = vec4(mix(vec3(1.0, 0.92, 0.8), vec3(0.3, 0.42, 0.66), uDark), (0.3 + edge * 0.5) * uStrong); }` });
    const [a, b] = [new THREE.Mesh(shape, back), new THREE.Mesh(shape, front)];
    a.renderOrder = 8.5;
    b.renderOrder = 9.5;
    ring.add(a, b);
    ring.position.y = foot + up * step;
    return ring;
  });
  return { top: foot + ayahs.length * step + 0.9, wide: 8, things: [beam, ...rings], update: (time) => rings.forEach((ring, i) => (ring.rotation.y = time * (i % 2 ? -0.045 : 0.06) + i * 0.9)) };
}

/** The mushaf: a hall whose roof is one, lying open. */
export function lectern(kit: Kit, { opening, family }: Pick<Lettering, "opening" | "family">, lift: Lift, id: number): Extra {
  const { plain, glaze, gold, lamp } = kit;
  const [wide, deep, low, tilt] = [9.4, 6.6, 2.7, 0.56];
  const rise = deep * Math.tan(tilt);
  plain.dye(WHITE).box(12.4, 0.3, 9.6).box(11.6, 0.3, 8.8, 0, 0.3);
  steps(kit, 5.4, 0.6, 3, 4.6);
  // Lit from within, with a pierced wall on every side of it.
  const side = [[-deep / 2, 0], [deep / 2, 0], [deep / 2, low + rise], [-deep / 2, low]] as const;
  lamp.add(pierced(side.map(([z, y]) => [z * 0.93, y ? y - 0.12 : 0] as const), [], wide * 0.95), 0, 0.6, 0, Math.PI / 2);
  plain.dye(CREAM).add(pierced(oblong(wide, low), doors(5, wide - 0.5, 1.15, 2.1), 0.36), 0, 0.6, deep / 2);
  plain.add(pierced(oblong(wide, low + rise), [...doors(5, wide - 0.5, 1.15, 2.1), ...doors(5, wide - 0.5, 1.15, 2.6).map(([x, w, h]) => [x, w, h, 3] as const)], 0.36), 0, 0.6, -deep / 2);
  for (const way of [-1, 1]) plain.add(pierced(side, [0, 1, 2, 3].map((i) => [((i + 0.5) / 4 - 0.5) * (deep - 0.6), 1.05, 2 + i * 0.93] as const), 0.36), (way * wide) / 2, 0.6, 0, Math.PI / 2);
  for (const x of [-1, 1]) {
    turret(kit, x * (wide / 2 + 0.55), -deep / 2 - 0.3, 0.3, 0.6, 9.2, TINTS.teal);
    plain.dye(WHITE).drum(x * (wide / 2 + 0.4), deep / 2 + 0.45, 8, 0.42, 0.6, 1.5);
    gold.dye("#ffd27a").turned(x * (wide / 2 + 0.4), deep / 2 + 0.45, 1.5, [[0.6, 0], [0.9, 0.2], [0.9, 0.7], [0.4, 0.95], [0, 1.3]], 8, 0.36, 0.95);
  }

  // The book itself. Its middle lies along the slope, and its pages go up to both sides.
  const [W, H, many] = [5.9, 8.1, 18];
  const lean = new THREE.Matrix4().makeTranslation(0, 0.6 + low + rise / 2 + 0.42, 0.1).multiply(new THREE.Matrix4().makeRotationX(tilt));
  const height = (u: number) => 0.16 + u * 0.95 + (1 - Math.exp(-u * 10)) * (1 + 0.18 * Math.sin(Math.min(1, u * 1.1) * Math.PI)) * (1 - u * 0.35) * 0.62;
  const base = plain.place.clone();
  for (const solid of [glaze, gold]) solid.place.multiply(lean);
  const n = new THREE.Vector3();
  const quad = (solid: Solid, p: [number, number, number][]) => {
    n.subVectors(new THREE.Vector3(...p[1]), new THREE.Vector3(...p[0])).cross(new THREE.Vector3(...p[2]).sub(new THREE.Vector3(...p[0]))).normalize();
    for (const i of [0, 1, 2, 0, 2, 3]) solid.corner(...p[i], n);
  };
  const things: THREE.Object3D[] = [];
  for (const way of [1, -1]) {
    // The board under the pages, then their gilded edges.
    const board = (u: number, y: number) => y + u * 0.95 * 1.04;
    glaze.dye("#0b6f69");
    const [a, b, c] = [way * (W + 0.28), H / 2 + 0.26, 0.2];
    const top: [number, number, number][] = [[0, board(0, 0.02), b], [a, board(1, 0.02), b], [a, board(1, 0.02), -b], [0, board(0, 0.02), -b]];
    const under = top.map(([x, y, z]) => [x, y - c, z] as [number, number, number]);
    const turned = (p: [number, number, number][]) => (way > 0 ? p : [...p].reverse());
    quad(glaze, turned(top));
    quad(glaze, turned([...under].reverse()));
    for (let i = 0; i < 4; i++) quad(glaze, turned([under[i], under[(i + 1) % 4], top[(i + 1) % 4], top[i]]));
    gold.dye("#ffd48a");
    for (let i = 0; i < many; i++) {
      const [u, v] = [i / many, (i + 1) / many];
      for (const z of [H / 2, -H / 2]) {
        const p: [number, number, number][] = [[way * u * W, board(u, 0.03), z], [way * v * W, board(v, 0.03), z], [way * v * W, height(v), z], [way * u * W, height(u), z]];
        quad(gold, z * way > 0 ? p : [...p].reverse());
      }
    }
    quad(gold, turned([[way * W, board(1, 0.03), H / 2], [way * W, board(1, 0.03), -H / 2], [way * W, height(1), -H / 2], [way * W, height(1), H / 2]]));
    // The page, with the words of the opening on it.
    const page = new THREE.PlaneGeometry(1, H, many, 1);
    const at = page.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const u = at.getX(i) + 0.5;
      at.setXYZ(i, way > 0 ? u * W : (u - 1) * W, height(way > 0 ? u : 1 - u) + 0.015, -at.getY(i));
    }
    page.computeVertexNormals();
    const { name, ayahs } = opening[way > 0 ? 0 : 1];
    const map = painted(name, ayahs, family);
    const leaf = new THREE.Mesh(page, lift(new THREE.MeshStandardMaterial({ color: "#e6ded2", map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.1, roughness: 0.8 }), id));
    leaf.name = "page";
    leaf.matrixAutoUpdate = false;
    leaf.matrix.copy(lean);
    leaf.castShadow = leaf.receiveShadow = true;
    things.push(leaf);
  }
  for (const solid of [glaze, gold]) solid.place.copy(base);
  return { top: 11.4, wide: 6.6, things };
}

/** Words of the Quran, each on a card of its own. */
function cards(words: string[], family: string) {
  return drawing(2048, 1024, (pen) => {
    for (let i = 0; i < 48; i++) {
      const [x, y] = [(i % 8) * 256, Math.floor(i / 8) * 170.66];
      pen.fillStyle = "#fffaf0";
      pen.fillRect(x, y, 256, 171);
      pen.fillStyle = i % 3 ? TINTS.older : TINTS.recent;
      pen.fillRect(x, y, 256, 13);
      pen.fillRect(x, y + 157, 256, 14);
      pen.fillStyle = "#1d2b4a";
      pen.font = `74px ${family}`;
      pen.direction = "rtl";
      pen.textAlign = "center";
      pen.fillText(words[i % words.length], x + 128, y + 108, 226);
    }
  });
}

/** Learning: a tower you climb round and round, with a word at every few steps. */
export function spiral(kit: Kit, words: string[], family: string, lift: Lift, id: number): Extra {
  const { walls, plain, glaze, lamp } = kit;
  const roof = TINTS.older;
  plain.dye(WHITE).drum(0, 0, 4, 6.5 * Math.SQRT2 * 0.98, 0, 0.3, 0).drum(0, 0, 4, 6 * Math.SQRT2 * 0.98, 0.3, 0.6, 0);
  steps(kit, 3, 0.6, 3, 5.95);
  const [y0, high, turns, fine] = [0.6, 9.8, 4, 40];
  const total = turns * fine;
  const radius = (i: number) => lerp(5.2, 1.75, clamp(i / total));
  const level = (i: number) => y0 + high * clamp(i / total);
  // It starts at the front and goes up to the left, as the script does.
  const angle = (i: number) => -(i / fine) * Math.PI * 2 + 0.5;
  const n = new THREE.Vector3();
  const ring = (i: number, r: number) => [Math.sin(angle(i)) * r, Math.cos(angle(i)) * r] as const;
  for (let i = 0; i < total; i++) {
    const [r, s] = [radius(i), radius(i + 1)];
    const [a, b] = [ring(i, r), ring(i + 1, s)];
    const [low, next] = [Math.max(y0, level(i - fine)), Math.max(y0, level(i + 1 - fine))];
    const mid = (angle(i) + angle(i + 1)) / 2;
    walls.dye("#fffdf8");
    n.set(Math.sin(mid), 0.1, Math.cos(mid)).normalize();
    const [u, v] = [-(i / fine) * 5, -((i + 1) / fine) * 5];
    const tall = (from: number, to: number) => ((to - from) / 2.6) * 0.5;
    const p = [[b[0], next, b[1], v, 0], [a[0], low, a[1], u, 0], [a[0], level(i), a[1], u, tall(low, level(i))], [b[0], level(i + 1), b[1], v, tall(next, level(i + 1))]];
    for (const k of [0, 1, 2, 0, 2, 3]) walls.corner(p[k][0], p[k][1], p[k][2], n, p[k][3], p[k][4]);
    // The way up, and the low wall beside it.
    const up = new THREE.Vector3(0, 1, 0);
    const [c, d] = [ring(i, radius(i + fine) - 0.05), ring(i + 1, radius(i + 1 + fine) - 0.05)];
    plain.dye(SAND);
    for (const [q, y] of [[b, level(i + 1)], [a, level(i)], [c, level(i)], [b, level(i + 1)], [c, level(i)], [d, level(i + 1)]] as const) plain.corner(q[0], y, q[1], up);
    plain.dye(WHITE).add(new THREE.BoxGeometry(Math.hypot(a[0] - b[0], a[1] - b[1]) + 0.06, 0.34, 0.16), (a[0] + b[0]) / 2, (level(i) + level(i + 1)) / 2 + 0.05, (a[1] + b[1]) / 2, mid);
  }
  // A card at every so many steps, facing out.
  const faces = new Solid();
  faces.now = id;
  let [at, k] = [2, 0];
  while (at < total - 4) {
    const [r, a] = [radius(at) + 0.02, angle(at)];
    const wide = lerp(1.56, 1.02, at / total);
    const tall = wide * 0.72;
    const [x, z, y] = [Math.sin(a) * r, Math.cos(a) * r, level(at) + 0.2];
    glaze.dye(k % 3 ? roof : TINTS.recent).box(wide + 0.1, tall + 0.1, 0.1, x, y - 0.05, z, a);
    const card = new THREE.PlaneGeometry(wide, tall).translate(0, tall / 2, 0.07);
    const uv = card.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, ((k % 8) + uv.getX(i)) / 8, 1 - (Math.floor((k % 48) / 8) + 1 - uv.getY(i)) / 6);
    faces.add(card, x, y, z, a);
    at += ((wide + 0.42) / (Math.PI * 2 * r)) * fine;
    k++;
  }
  // Rest, at the top.
  const y = y0 + high;
  walls.dye("#fffdf8").walls(0, 0, 24, 1.78, 1.76, y - high / turns - 0.2, y, 0, 0.62);
  plain.dye(WHITE).drum(0, 0, 16, 1.95, y - 0.1, y + 0.12);
  lamp.walls(0, 0, 8, 0.6, 0.6, y, y + 1.9);
  for (let i = 0; i < 8; i++) plain.turned(Math.sin((i * Math.PI) / 4) * 1.3, Math.cos((i * Math.PI) / 4) * 1.3, y + 0.1, PILLAR, 8, 0.11, 1.8);
  plain.drum(0, 0, 16, 1.62, y + 1.9, y + 2.16);
  glaze.dye(roof).dome(0, 0, y + 2.16, 1.36, 1.7, 12);
  finial(kit, 0, y + 4.6, 0, 1.1);
  const map = cards(words, family);
  const face = new THREE.Mesh(faces.done(), lift(new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.1, roughness: 0.6 })));
  face.name = "page";
  return { top: y + 5.4, wide: 4.6, things: [face] };
}

/** Verses alike: two towers that are the same, but for one thing. */
export function twins(kit: Kit): Extra {
  const { walls, plain, glaze, gold, lamp } = kit;
  plain.dye(WHITE).box(12, 0.3, 8.4).box(11.2, 0.3, 7.6, 0, 0.3);
  steps(kit, 3.4, 0.6, 3, 4);
  for (const way of [-1, 1]) {
    const x = way * 3.05;
    let [foot, r] = [0.6, 2.3];
    for (const [tall, next] of [[5, 1.9], [3.6, 1.5], [2.2, 1.1]]) {
      // Each side of it is one tall arch, with windows only in the storey between.
      const long = 2 * r * Math.sin(Math.PI / 8);
      if (next === 1.5) walls.dye("#fffaf6").walls(x, 0, 8, r, r * 0.97, foot, foot + tall, Math.PI / 8, 1.2);
      else {
        lamp.walls(x, 0, 8, r * 0.9, r * 0.9, foot, foot + tall, Math.PI / 8);
        for (let i = 0; i < 8; i++) {
          const a = ((i + 0.5) * Math.PI) / 4;
          const out = r * Math.cos(Math.PI / 8) - 0.12;
          plain.dye(CREAM).add(pierced(oblong(long, tall), [[0, long * 0.5, tall * 0.74]], 0.24), x + Math.sin(a) * out, foot, Math.cos(a) * out, a);
        }
      }
      glaze.dye(TINTS.plum).walls(x, 0, 8, r * 1.0, r * 1.03, foot + tall - 0.3, foot + tall, Math.PI / 8);
      plain.dye(WHITE).walls(x, 0, 8, r * 1.0, r * 1.14, foot + tall, foot + tall + 0.14, Math.PI / 8).drum(x, 0, 8, r * 1.14, foot + tall + 0.14, foot + tall + 0.3, Math.PI / 8);
      foot += tall + 0.3;
      r = next;
    }
    lamp.walls(x, 0, 8, 0.62, 0.62, foot, foot + 1.2);
    for (let i = 0; i < 8; i++) plain.turned(x + Math.sin((i * Math.PI) / 4) * 0.95, Math.cos((i * Math.PI) / 4) * 0.95, foot, PILLAR, 6, 0.09, 1.2);
    plain.drum(x, 0, 16, 1.2, foot + 1.2, foot + 1.4);
    // Here is the one thing.
    if (way < 0) glaze.dye(TINTS.plum).dome(x, 0, foot + 1.4, 1.05, 1.35, 10);
    else gold.dye("#ffc56b").dome(x, 0, foot + 1.4, 1.05, 1.35, 10);
    finial(kit, x, foot + 3.35, 0, 0.95);
    for (const s of [-1, 1]) turret(kit, x + way * 1.9, s * 2.5, 0.6, 0.34, 3.4, TINTS.plum);
  }
  // Two ways across, for going from one to the other and back.
  for (const [y, wide] of [[3.2, 1.9], [7, 2.8]]) {
    plain.dye(CREAM).add(pierced(oblong(wide + 0.7, 1.7), doors(2, wide, wide * 0.36, 1.25), 1.3), 0, y, 0);
    plain.dye(WHITE).box(wide + 0.8, 0.16, 1.6, 0, y - 0.16, 0).box(wide + 0.8, 0.16, 1.6, 0, y + 1.7, 0);
    glaze.dye(TINTS.plum).box(wide + 0.5, 0.14, 1.36, 0, y + 1.42, 0);
  }
  return { top: 16.4, wide: 5 };
}

/** What you marked: a gate, with the ribbon of a mushaf hung in it. */
export function gate(kit: Kit, own: Record<string, THREE.IUniform>, lift: Lift, id: number): Extra {
  const { plain, glaze, gold, lamp, walls } = kit;
  const amber = TINTS.recent;
  plain.dye(WHITE).box(12, 0.3, 9.2).box(11.2, 0.3, 8.4, 0, 0.3);
  steps(kit, 4.6, 0.6, 3, 4.4);
  // The house behind it.
  walls.dye("#fffdf8").walls(0, -1.9, 4, 4.6, 4.6, 0.6, 5, Math.PI / 4, 0.9);
  plain.dye(WHITE).drum(0, -1.9, 4, 4.8, 5, 5.3, Math.PI / 4).drum(0, -1.9, 16, 2.7, 5.3, 6.5);
  glaze.dye(amber).dome(0, -1.9, 6.5, 2.5, 2.9, 14);
  finial(kit, 0, 10.7, -1.9, 1.5);
  // The gate.
  const [wide, high, z] = [8.2, 11.6, 2.6];
  plain.dye(CREAM).add(pierced(oblong(wide, high), [[0, 4.6, 9]], 1.7), 0, 0.6, z);
  lamp.add(new THREE.PlaneGeometry(5, 9).translate(0, 4.5, 0), 0, 0.6, z - 0.8);
  const front = z + 0.86;
  const rim = new THREE.Shape(oblong(wide - 0.3, high - 0.3).map(([x, y]) => new THREE.Vector2(x, y + 0.15)));
  rim.holes.push(new THREE.Path(oblong(wide - 1.3, high - 0.65).map(([x, y]) => new THREE.Vector2(x, y + 0.16))));
  glaze.dye(amber).add(new THREE.ExtrudeGeometry(rim, { depth: 0.12, bevelEnabled: false }), 0, 0.6, front - 0.02);
  const arch = new THREE.Shape();
  pointed(arch, 0, 0.05, 5.1, 9.35);
  arch.holes.push(pointed(new THREE.Path(), 0, 0.06, 4.6, 9));
  gold.dye("#ffd27a").add(new THREE.ExtrudeGeometry(arch, { depth: 0.14, bevelEnabled: false, curveSegments: 8 }), 0, 0.6, front - 0.02);
  for (const x of [-1, 1])
    for (const y of [1.1, 4, 6.9]) {
      const niche = new THREE.ExtrudeGeometry(new THREE.Shape(pointed(new THREE.Path(), 0, 0, 0.62, 2.1).getPoints(6)), { depth: 0.08, bevelEnabled: false });
      lamp.add(niche, x * 2.92, 0.6 + y, front);
    }
  plain.dye(WHITE).box(wide + 0.4, 0.26, 2.1, 0, 0.6 + high, z);
  for (let i = 0; i < 9; i++) plain.box(0.5, 0.62, 0.4, ((i + 0.5) / 9 - 0.5) * wide, 0.86 + high, z);
  for (const x of [-1, 1]) turret(kit, x * (wide / 2 + 0.7), z - 0.1, 0.6, 0.72, 10.4, amber);
  // Its ribbon, which the wind never quite leaves alone.
  const [w, h] = [2.5, 9.4];
  gold.dye("#ffd27a").add(new THREE.CylinderGeometry(0.1, 0.1, 5.4, 8).rotateZ(Math.PI / 2), 0, 10.1, front + 0.3);
  const cloth = new THREE.PlaneGeometry(w, h, 6, 36);
  const at = cloth.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const [x, y] = [at.getX(i), at.getY(i) - h / 2];
    at.setXYZ(i, x, y + (1 - Math.abs(x) / (w / 2)) * 1.15 * ease(-h * 0.8, -h, y), 0);
  }
  const map = drawing(256, 960, (pen) => {
    pen.fillStyle = "#e2432f";
    pen.fillRect(0, 0, 256, 960);
    pen.fillStyle = pen.strokeStyle = "#ffd48a";
    pen.fillRect(20, 0, 9, 960);
    pen.fillRect(227, 0, 9, 960);
    pen.lineWidth = 6;
    for (let i = 0; i < 7; i++) {
      star(pen, 128, 90 + i * 120, 40);
      pen.stroke();
      star(pen, 128, 90 + i * 120, 18);
      pen.fill();
    }
  });
  const silk = lift(new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.1, roughness: 0.5, side: THREE.DoubleSide }), id);
  const before = silk.onBeforeCompile;
  silk.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.uniforms.uTime = own.uTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`
      .replace("#include <beginnormal_vertex>", `float down = -position.y / ${h.toFixed(1)}, turn = position.y * 1.05 + uTime * 1.5 + position.x * 0.35;\nvec3 objectNormal = normalize(vec3(0.0, -cos(turn) * 0.36 * down, 1.0));`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.z += sin(turn) * 0.34 * down + 0.9 * down * down;");
  };
  const ribbon = new THREE.Mesh(cloth, silk);
  ribbon.name = "page";
  ribbon.position.set(0, 10.1, front + 0.42);
  ribbon.castShadow = true;
  return { top: 13.4, wide: 5.4, things: [ribbon] };
}

/** Looking for something: a round house for watching the sky, under rings of gold. */
export function observatory(kit: Kit, lift: Lift, id: number): Extra {
  const { plain, glaze, gold, lamp, walls } = kit;
  const roof = TINTS.rose;
  plain.dye(WHITE).drum(0, 0, 12, 6.2, 0, 0.3).drum(0, 0, 12, 5.8, 0.3, 0.6);
  steps(kit, 3.2, 0.6, 3, 5.6);
  const around = (sides: number, r: number, y: number, high: number, w: number, h: number) => {
    const long = 2 * r * Math.tan(Math.PI / sides);
    lamp.walls(0, 0, sides, (r - 0.5) / Math.cos(Math.PI / sides), (r - 0.5) / Math.cos(Math.PI / sides), y, y + high);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      plain.dye(CREAM).add(pierced(oblong(long, high), [[0, w, h]], 0.42), Math.sin(a) * r, y, Math.cos(a) * r, a);
    }
  };
  around(12, 4.9, 0.6, 3.5, 1.5, 2.8);
  glaze.dye(roof).walls(0, 0, 36, 5.6, 3.9, 4.1, 5.1);
  plain.dye(WHITE).walls(0, 0, 36, 5.1, 5.62, 3.95, 4.1).flat(0, 0, 36, 0, 3.95, 5.1);
  walls.dye("#fffdf8").walls(0, 0, 12, 3.7, 3.6, 5.1, 7.3, 0, 0.62);
  plain.walls(0, 0, 36, 3.6, 4.1, 7.2, 7.35).drum(0, 0, 36, 4.15, 7.35, 7.6);
  for (let i = 0; i < 18; i++) plain.box(0.14, 0.5, 0.14, Math.sin((i / 18) * Math.PI * 2) * 3.95, 7.6, Math.cos((i / 18) * Math.PI * 2) * 3.95);
  plain.arc(3.85, 4.05, 8.08, 8.2, 0, Math.PI * 2, 36);
  gold.dye("#ffd27a").turned(0, 0, 7.6, [[1.5, 0], [1.4, 0.08], [0.6, 0.2], [0.5, 0.75], [0.9, 0.9], [0, 0.95]], 16, 1, 1);
  // The cradle that the rings turn in.
  const middle = 11.5;
  gold.add(new THREE.TorusGeometry(3.25, 0.13, 8, 48, Math.PI).rotateZ(Math.PI), 0, middle, 0);
  gold.add(new THREE.TorusGeometry(3.25, 0.13, 8, 48, Math.PI).rotateZ(Math.PI), 0, middle, 0, Math.PI / 2);
  gold.add(new THREE.TorusGeometry(3.25, 0.17, 8, 64).rotateX(Math.PI / 2), 0, middle, 0);
  const brass = lift(new THREE.MeshStandardMaterial({ color: "#ffcf7a", metalness: 1, roughness: 0.24 }), id);
  const ringOf = (r: number, thick: number) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, thick, 8, 64), brass);
    ring.castShadow = true;
    return ring;
  };
  const [one, two, three] = [ringOf(2.95, 0.12), ringOf(2.6, 0.11), ringOf(2.25, 0.1)];
  // One that is broad and marked off, as the ring of the stars is.
  const broad = new THREE.Mesh(new THREE.CylinderGeometry(2.72, 2.72, 0.5, 64, 1, true), lift(new THREE.MeshStandardMaterial({ map: drawing(1024, 32, (pen) => {
    pen.fillStyle = "#b9364e";
    pen.fillRect(0, 0, 1024, 32);
    pen.fillStyle = "#ffd48a";
    for (let i = 0; i < 72; i++) pen.fillRect((i / 72) * 1024, 0, 4, i % 6 ? 11 : 32);
  }), metalness: 0.3, roughness: 0.4, side: THREE.DoubleSide }), id));
  const light = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), new THREE.MeshStandardMaterial({ color: "#fff3d6", emissive: "#ffcf7a", emissiveIntensity: 1.6 }));
  two.add(broad);
  broad.rotation.x = 1.1;
  one.add(two);
  two.add(three);
  const ball = new THREE.Group();
  ball.position.y = middle;
  ball.add(one, light);
  return {
    top: 15.4,
    wide: 5,
    things: [ball],
    update(time) {
      one.rotation.set(0.5, time * 0.22, 0);
      two.rotation.set(time * 0.17 + 0.8, 0.4, 0);
      three.rotation.set(1.2, 0, time * 0.3);
      light.rotation.y = time * 0.5;
    },
  };
}

/** A plain house, and there are many of them. */
export function house(kit: Kit, x: number, z: number, y: number, turn: number, k: number) {
  const { walls, plain, glaze } = kit;
  const [r, high] = [0.95 + some(k * 3) * 0.55, 1.1 + some(k * 7) * 1.5];
  const wash = [SAND, CREAM, ROSE, "#f6e2cb"][Math.floor(some(k * 13) * 4)];
  walls.dye(wash).walls(x, z, 4, r, r * 0.98, y, y + high, turn + Math.PI / 4, 0.62);
  plain.dye(WHITE).walls(x, z, 4, r * 1.05, r * 1.05, y + high, y + high + 0.2, turn + Math.PI / 4).flat(x, z, 4, 0, r * 0.94, y + high + 0.06, turn + Math.PI / 4);
  const kind = some(k * 17);
  if (kind > 0.62) {
    plain.dye(CREAM).drum(x, z, 12, r * 0.56, y + high, y + high + 0.3);
    glaze.dye(kind > 0.86 ? "#e98a5c" : WHITE).dome(x, z, y + high + 0.3, r * 0.5, r * 0.6, 8);
  } else if (kind > 0.3) {
    walls.dye(wash).walls(x - r * 0.2, z - r * 0.1, 4, r * 0.58, r * 0.56, y + high, y + high + 0.85, turn + Math.PI / 4, 0.62);
    plain.dye(WHITE).drum(x - r * 0.2, z - r * 0.1, 4, r * 0.62, y + high + 0.85, y + high + 1, turn + Math.PI / 4);
  }
}
