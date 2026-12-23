import * as THREE from "three";
import { TINTS } from "@/components/glass/kit";
import { court, gate, house, lectern, materials, observatory, spiral, stand, twins, type Extra } from "./landmarks";
import { sky } from "./look";
import type { Lettering } from "./mushaf";
import { PLACES } from "./places";
import { FINIAL, pierced, Solid } from "./solid";
import { some } from "./time";

export const CITY = new THREE.Vector3(0, 0, -430);
/** How far the island in the middle goes, how far off the others lie, and how big they are. */
const [MIDDLE, OUT, ISLE] = [13.4, 26.4, 8.8];
/** How high the middle, the others and the ring round them lie. */
const [HIGH, LOW, QUAY] = [1.5, 1, 0.8];
/** The ring that keeps the sea out, and the half of its way in, which is towards you. */
const [IN, REACH, MOUTH] = [40, 42.8, 0.62];

/** Which way from the middle each of the others lies. The way of 0 is towards you. */
const TURN: Record<number, number> = { [PLACES.mushaf]: 0, [PLACES.learn]: -1.2566, [PLACES.similar]: 1.2566, [PLACES.bookmarks]: 2.5133, [PLACES.search]: -2.5133 };

export interface Building { id: number; x: number; z: number; top: number; wide: number; isle: number; ground: number }

/** Four by four windows with pointed heads. The second picture is only their light. */
function facade(): [THREE.Texture, THREE.Texture] {
  const [w, h] = [128, 180];
  const make = () => {
    const c = document.createElement("canvas");
    c.width = w * 4;
    c.height = h * 4;
    return c;
  };
  const [wall, glow] = [make(), make()];
  const [a, b] = [wall.getContext("2d")!, glow.getContext("2d")!];
  a.fillStyle = "#fff";
  a.fillRect(0, 0, w * 4, h * 4);
  b.fillStyle = "#000";
  b.fillRect(0, 0, w * 4, h * 4);
  const arch = (pen: CanvasRenderingContext2D, x: number, y: number, wide: number, tall: number) => {
    const spring = y + wide * 0.62;
    pen.beginPath();
    pen.moveTo(x, y + tall);
    pen.lineTo(x, spring);
    pen.quadraticCurveTo(x, y + wide * 0.2, x + wide / 2, y);
    pen.quadraticCurveTo(x + wide, y + wide * 0.2, x + wide, spring);
    pen.lineTo(x + wide, y + tall);
    pen.closePath();
  };
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      const [x, y] = [i * w, j * h];
      a.fillStyle = "#e9d8cb";
      a.fillRect(x, y + h - 9, w, 9);
      a.fillStyle = "#fffaf4";
      a.fillRect(x, y + h - 12, w, 3);
      arch(a, x + 22, y + 24, 84, 134);
      a.fillStyle = "#ecdccf";
      a.fill();
      arch(a, x + 32, y + 40, 64, 118);
      const deep = a.createLinearGradient(0, y + 40, 0, y + 158);
      deep.addColorStop(0, "#43305e");
      deep.addColorStop(1, "#7a5f86");
      a.fillStyle = deep;
      a.fill();
      a.save();
      a.clip();
      a.strokeStyle = "#c9b3b8";
      a.lineWidth = 2.4;
      a.beginPath();
      for (let k = -8; k < 14; k++) {
        a.moveTo(x + k * 16, y + 30);
        a.lineTo(x + k * 16 + 140, y + 170);
        a.moveTo(x + k * 16, y + 170);
        a.lineTo(x + k * 16 + 140, y + 30);
      }
      a.stroke();
      a.restore();
      const much = some(i * 7 + j * 31);
      if (much > 0.42) {
        arch(b, x + 32, y + 40, 64, 118);
        const warm = b.createLinearGradient(0, y + 40, 0, y + 158);
        warm.addColorStop(0, much > 0.7 ? "#a8622c" : "#6e4026");
        warm.addColorStop(1, much > 0.7 ? "#ffd48a" : "#d18a4a");
        b.fillStyle = warm;
        b.fill();
      }
    }
  const made = (c: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return [made(wall), made(glow)];
}

/** The floor: eight-pointed stars and the crosses between them. */
function paving(): THREE.Texture {
  const n = 256;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const pen = c.getContext("2d")!;
  pen.fillStyle = "#f2dcc6";
  pen.fillRect(0, 0, n, n);
  const star = (x: number, y: number, r: number) => {
    pen.beginPath();
    for (let i = 0; i < 16; i++) {
      const [a, far] = [(i / 16) * Math.PI * 2, i % 2 ? r * 0.76 : r];
      pen.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
    }
    pen.closePath();
  };
  pen.lineWidth = 5;
  pen.strokeStyle = "#dcb99c";
  for (const [x, y] of [[n / 2, n / 2], [0, 0], [n, 0], [0, n], [n, n]]) {
    star(x, y, 74);
    pen.fillStyle = "#fff1e0";
    pen.fill();
    pen.stroke();
    star(x, y, 34);
    pen.fillStyle = "#eab99a";
    pen.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A sail and a hull, for boats that go round the water between the islands. */
function boat(): THREE.BufferGeometry {
  const s = new Solid();
  const n = new THREE.Vector3();
  const [long, many] = [1.5, 10];
  const at = (i: number, side: number, up: number): [number, number, number] => {
    const t = (i / many) * 2 - 1;
    const wide = 0.42 * (1 - Math.abs(t) ** 2.4) * (0.55 + up * 0.45);
    return [side * wide, 0.05 + up * (0.34 + t * t * 0.3), t * long * (0.86 + up * 0.14)];
  };
  const face = (p: [number, number, number][]) => {
    n.subVectors(new THREE.Vector3(...p[1]), new THREE.Vector3(...p[0])).cross(new THREE.Vector3(...p[2]).sub(new THREE.Vector3(...p[0])));
    if (n.lengthSq() < 1e-9) n.set(0, 1, 0);
    n.normalize();
    for (const k of [0, 1, 2, 0, 2, 3]) s.corner(...p[k], n);
  };
  for (let i = 0; i < many; i++) {
    s.dye("#8a5236");
    for (const side of [-1, 1]) {
      const p = [at(i, side, 0), at(i, side, 1), at(i + 1, side, 1), at(i + 1, side, 0)];
      face(side > 0 ? p : p.reverse());
    }
    s.dye("#d9a36f");
    const deck = [at(i, -1, 0.8), at(i + 1, -1, 0.8), at(i + 1, 1, 0.8), at(i, 1, 0.8)];
    face(deck);
  }
  s.dye("#8a5236").box(0.06, 2.5, 0.06, 0, 0.3, 0.15);
  // The sail is filled by the wind.
  s.dye("#fff6e8");
  const sail = (u: number, v: number): [number, number, number] => [Math.sin(u * Math.PI) * (1 - v) * 0.46, 0.75 + v * 2.1 + u * (1 - v) * 0.1, 1.15 - u * (1 - v * 0.86) * 2.25 - v * 0.7];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) face([sail(i / 6, j / 5), sail((i + 1) / 6, j / 5), sail((i + 1) / 6, (j + 1) / 5), sail(i / 6, (j + 1) / 5)]);
  return s.done();
}

/** A city on the water with one building for each place of the site, and each looks like what is in it. */
export function city({ opening, family }: Pick<Lettering, "opening" | "family">) {
  const group = new THREE.Group();
  group.position.copy(CITY);
  const own = { uTime: sky.uTime, uDark: { value: 0 }, uStrong: { value: 1 } };
  const on = { uOn: { value: 0 }, uLit: { value: 0 } };
  /** Lets a building light up on its own, by what is written in its corners or by its number. */
  const lift = <M extends THREE.MeshStandardMaterial>(material: M, id?: number): M => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, on);
      shader.vertexShader = `${id ? `const float aId = ${id}.0;` : "attribute float aId;"} uniform float uOn, uLit; varying float vPicked;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvPicked = abs(aId - uOn) < 0.5 ? uLit : 0.0;");
      shader.fragmentShader = `varying float vPicked;\n${shader.fragmentShader}`.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += (diffuseColor.rgb * 0.5 + vec3(0.16, 0.1, 0.03)) * vPicked;");
    };
    material.customProgramCacheKey = () => `lift${id ?? ""}`;
    return material;
  };

  const kit = materials();
  const { plain, glaze, gold, lamp, floor, green } = kit;
  const buildings: Building[] = [];
  const moving: ((time: number) => void)[] = [];
  const isles: THREE.Vector3[] = [new THREE.Vector3(0, 0, MIDDLE)];

  /** Round ground out of the water, with a pavement and a garden at its edge. */
  const ground = (r: number, y: number, ways: number[]) => {
    plain.dye("#e2b698").walls(0, 0, 72, r + 0.5, r, y - 2.4, y - 0.3);
    plain.dye("#fff0df").walls(0, 0, 72, r + 0.12, r + 0.12, y - 0.3, y + 0.12).flat(0, 0, 72, r - 0.2, r + 0.12, y + 0.12);
    floor.flat(0, 0, 72, 0, r - 0.1, y);
    green.dye("#6fae6a");
    const gap = 1.9 / r;
    const all = [...ways].sort((a, b) => a - b);
    all.forEach((from, i) => {
      const to = (all[i + 1] ?? all[0] + Math.PI * 2) - gap;
      if (to > from + gap) green.arc(r - 1.55, r - 0.35, y, y + 0.09, from + gap, to, Math.ceil((to - from) * 10));
    });
  };
  const build = (id: number, x: number, z: number, y: number, turn: number, make: () => Extra) => {
    stand(kit, id, x, y, z, turn);
    const { top, wide, things = [], update } = make();
    const here = new THREE.Group();
    here.position.set(x, y, z);
    here.rotation.y = turn;
    if (things.length) group.add(here.add(...things));
    if (update) moving.push(update);
    buildings.push({ id, x: x + CITY.x, z: z + CITY.z, top: y + top, wide, isle: id === PLACES.quran ? MIDDLE : ISLE, ground: y });
  };

  // The middle.
  stand(kit, PLACES.quran, 0, HIGH, 0);
  ground(MIDDLE, 0, Object.values(TURN));
  build(PLACES.quran, 0, 0, HIGH, 0, () => court(kit, opening[0].ayahs, family, own));
  const words = [...new Set(opening.flatMap((s) => s.ayahs).flatMap((a) => a.split(/\s+/)).filter((w) => w.length > 4))];
  const makers: Record<number, () => Extra> = {
    [PLACES.mushaf]: () => lectern(kit, { opening, family }, lift, PLACES.mushaf),
    [PLACES.learn]: () => spiral(kit, words, family, lift, PLACES.learn),
    [PLACES.similar]: () => twins(kit),
    [PLACES.bookmarks]: () => gate(kit, own, lift, PLACES.bookmarks),
    [PLACES.search]: () => observatory(kit, lift, PLACES.search),
  };
  const trees: [x: number, z: number, y: number, size: number, palm: boolean][] = [];
  for (const [key, turn] of Object.entries(TURN)) {
    const id = +key;
    const [x, z] = [Math.sin(turn) * OUT, Math.cos(turn) * OUT];
    isles.push(new THREE.Vector3(x, z, ISLE));
    stand(kit, id, x, LOW, z);
    const back = turn + Math.PI;
    ground(ISLE, 0, [back]);
    // Each looks towards you, and a little towards the middle.
    build(id, x, z, LOW, -Math.sin(turn) * 0.42, makers[id]);
    for (let i = 0; i < 26; i++) {
      const a = back + ((i + 1) / 27) * Math.PI * 2;
      if (Math.abs(Math.sin((a - back) / 2)) < 0.17) continue;
      const r = ISLE - 0.95 + (some(i + id * 40) - 0.5) * 0.5;
      // In front they are low, for the building to be seen over them.
      const facing = Math.cos(a) > 0.35;
      if (facing && i % 2) continue;
      trees.push([x + Math.sin(a) * r, z + Math.cos(a) * r, LOW, (facing ? 0.62 : 0.95) + some(i * 3 + id) * 0.4, some(i * 7 + id * 3) > 0.5]);
    }

    // A bridge to it.
    stand(kit, 0, 0, 0, 0, turn);
    const [from, to] = [MIDDLE - 0.35, OUT - ISLE + 0.35];
    const long = to - from;
    const many = 10;
    const rise = (t: number) => HIGH + (LOW - HIGH) * t + Math.sin(t * Math.PI) * 0.75;
    const line: [number, number][] = [[-long / 2, 0], [long / 2, 0]];
    for (let i = many; i >= 0; i--) line.push([(i / many - 0.5) * long, rise(1 - i / many) + 0.3]);
    plain.dye("#fff0df");
    const span = pierced(line, [[0, 1.9, 1.75, 0.02], [-long * 0.36, 0.85, 1.05, 0.02], [long * 0.36, 0.85, 1.05, 0.02]], 2.3).rotateY(Math.PI / 2);
    plain.add(span, 0, -0.3, (from + to) / 2);
    for (let i = 0; i < many; i++) {
      const [a, b] = [rise(i / many), rise((i + 1) / many)];
      for (const side of [-1, 1]) {
        const rail = new THREE.BoxGeometry(0.16, 0.42, long / many + 0.05).rotateX(-Math.atan((b - a) / (long / many)));
        plain.dye("#fffaf2").add(rail, side * 1.12, (a + b) / 2 + 0.16, from + ((i + 0.5) / many) * long);
      }
    }
    for (const end of [from + 0.2, to - 0.2])
      for (const side of [-1, 1]) {
        plain.dye("#fffaf2").box(0.36, 1.1, 0.36, side * 1.14, rise(end < 15 ? 0 : 1), end);
        gold.dye("#ffd27a").turned(side * 1.14, end, rise(end < 15 ? 0 : 1) + 1.1, FINIAL, 6, 0.6, 0.6);
      }
  }

  // Houses, between the bridges and the court, and all along the ring round the water.
  stand(kit, 0, 0, 0, 0);
  const ways = Object.values(TURN);
  const near = (a: number, from: number) => Math.abs(Math.atan2(Math.sin(a - from), Math.cos(a - from)));
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + 0.1;
    if (ways.some((w) => near(a, w) < 0.17)) continue;
    // None before the court, where they would hide it.
    if (near(a, 0) < 0.75) trees.push([Math.sin(a) * 12.4, Math.cos(a) * 12.4, HIGH, 0.7 + some(i) * 0.3, i % 3 === 0]);
    else if (some(i * 5) > 0.24) house(kit, Math.sin(a) * 11.5, Math.cos(a) * 11.5, HIGH, a, i + 60);
    else trees.push([Math.sin(a) * 11.6, Math.cos(a) * 11.6, HIGH, 1.1, true]);
    trees.push([Math.sin(a + 0.1) * 12.7, Math.cos(a + 0.1) * 12.7, HIGH, 0.6 + some(i * 3) * 0.4, some(i * 9) > 0.6]);
  }
  plain.dye("#e2b698").arc(IN - 0.4, REACH + 0.4, -1.2, QUAY - 0.25, MOUTH - 0.01, Math.PI * 2 - MOUTH + 0.01, 120);
  plain.dye("#fff0df").arc(IN - 0.12, REACH + 0.12, QUAY - 0.25, QUAY, MOUTH, Math.PI * 2 - MOUTH, 120);
  floor.arc(IN + 0.1, REACH - 0.1, QUAY + 0.02, QUAY + 0.02, MOUTH, Math.PI * 2 - MOUTH, 120);
  const homes = 118;
  for (let i = 0; i < homes; i++) {
    const a = MOUTH + 0.09 + ((i + 0.5) / homes) * (Math.PI * 2 - MOUTH * 2 - 0.18);
    const k = some(i * 11 + 4);
    if (k > 0.3) house(kit, Math.sin(a) * 41.6, Math.cos(a) * 41.6, QUAY, a, i);
    else trees.push([Math.sin(a) * 41.4, Math.cos(a) * 41.4, QUAY, 1.1 + k, true]);
    if (i % 2) trees.push([Math.sin(a + 0.022) * 40.35, Math.cos(a + 0.022) * 40.35, QUAY, 0.62 + k * 0.5, k > 0.5]);
  }
  // A tower at each side of the way in.
  for (const side of [-1, 1]) {
    const [x, z] = [Math.sin(MOUTH * side) * 41.4, Math.cos(MOUTH) * 41.4];
    plain.dye("#fff0df").drum(x, z, 8, 2.2, -1, 1.3).walls(x, z, 8, 1.25, 0.95, 1.3, 5.2);
    glaze.dye(TINTS.rose).walls(x, z, 8, 1.2, 1.14, 2.4, 3).walls(x, z, 8, 1.07, 1, 4, 4.6);
    plain.dye("#fffaf2").drum(x, z, 8, 1.35, 5.2, 5.45);
    lamp.walls(x, z, 8, 0.6, 0.6, 5.45, 6.5);
    plain.drum(x, z, 8, 0.95, 6.5, 6.7);
    glaze.dye(TINTS.rose).dome(x, z, 6.7, 0.8, 0.95, 8);
    gold.dye("#ffd27a").turned(x, z, 8, FINIAL, 6, 0.8, 0.9);
  }

  const [wall, glow] = facade();
  const made = {
    walls: lift(new THREE.MeshStandardMaterial({ map: wall, emissiveMap: glow, emissive: "#ffffff", bumpMap: wall, bumpScale: 1.4, vertexColors: true, roughness: 0.82 })),
    plain: lift(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })),
    glaze: lift(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.6 })),
    gold: lift(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.27, metalness: 0.92, envMapIntensity: 2.4 })),
    lamp: lift(new THREE.MeshStandardMaterial({ color: "#7d4f58", emissive: "#ff9d45", roughness: 1 })),
    floor: lift(new THREE.MeshStandardMaterial({ map: paving(), roughness: 0.75 })),
    water: lift(new THREE.MeshPhysicalMaterial({ color: "#3cc6d0", roughness: 0.06, metalness: 0.25, clearcoat: 1 })),
    green: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
  };
  for (const [name, solid] of Object.entries(kit) as [keyof typeof made, Solid][]) {
    const mesh = new THREE.Mesh(solid.done(), made[name]);
    mesh.castShadow = !["floor", "water", "green", "lamp"].includes(name);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const cypress = new THREE.LatheGeometry([[0.05, 0], [0.05, 0.16], [0.24, 0.3], [0.3, 0.7], [0.24, 1.25], [0.12, 1.8], [0, 2.2]].map(([x, y]) => new THREE.Vector2(x, y)), 7);
  const spot = new THREE.Object3D();
  for (const [isPalm, geometry, material] of [
    [false, cypress, new THREE.MeshStandardMaterial({ color: "#3f8a63", roughness: 0.9 })],
    [true, palmTree(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })],
  ] as const) {
    const these = trees.filter((t) => t[4] === isPalm);
    const mesh = new THREE.InstancedMesh(geometry, material, these.length);
    these.forEach(([x, z, y, size], i) => {
      spot.position.set(x, y, z);
      spot.rotation.y = some(i * 11) * 6.28;
      spot.scale.setScalar(size * (isPalm ? 1.05 : 0.9));
      spot.updateMatrix();
      mesh.setMatrixAt(i, spot.matrix);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Boats: some between the islands and the ring, and bigger ones out at sea, away from where the words are.
  const fleet = Array.from({ length: 26 }, (_, i) => {
    const inside = i < 11;
    return { r: inside ? 37.2 + (i % 2) * 0.9 : 50 + some(i * 3) * 30, a: inside ? (i / 11) * Math.PI * 2 + some(i) * 0.4 : ((i - 11) / 15) * 4.2 - 1.2, way: inside || i < 19 ? 1 : -1, size: inside ? 0.85 : 1.5 + some(i * 9) * 0.8 };
  });
  const boats = new THREE.InstancedMesh(boat(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), fleet.length);
  const tint = new THREE.Color();
  fleet.forEach((_, i) => boats.setColorAt(i, tint.set(["#ffffff", "#ffe2c8", "#ffd3c2", "#d8f0ee"][i % 4])));
  boats.frustumCulled = false;
  group.add(boats);
  moving.push((time) => {
    fleet.forEach(({ r, a, way, size }, i) => {
      const turn = a + (way * time * 0.42) / r;
      spot.position.set(Math.sin(turn) * r, Math.sin(time * 0.9 + i) * 0.05, Math.cos(turn) * r);
      spot.rotation.set(0, turn + (way * Math.PI) / 2, Math.sin(time * 0.7 + i * 2) * 0.05);
      spot.scale.setScalar(size);
      spot.updateMatrix();
      boats.setMatrixAt(i, spot.matrix);
    });
    boats.instanceMatrix.needsUpdate = true;
  });

  // The water is shallow between the islands, and breaks on every shore.
  const foam = new THREE.Mesh(
    new THREE.CircleGeometry(60, 96).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...own, uIsles: { value: isles } },
      vertexShader: `varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
uniform float uTime, uDark; uniform vec3 uIsles[6]; varying vec3 vAt;
float some(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(some(i), some(i + vec2(1, 0)), f.x), mix(some(i + vec2(0, 1)), some(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vAt.xz; float r = length(p), shore = 99.0;
  for (int i = 0; i < 6; i++) shore = min(shore, length(p - uIsles[i].xy) - uIsles[i].z - 0.4);
  // The ring ends in a round tower on either side of the way in.
  if (abs(atan(p.x, p.y)) > ${MOUTH.toFixed(2)}) shore = min(shore, abs(r - ${((IN + REACH) / 2).toFixed(1)}) - ${((REACH - IN) / 2 + 0.4).toFixed(1)});
  shore = min(shore, length(vec2(abs(p.x), p.y) - vec2(${(Math.sin(MOUTH) * 41.4).toFixed(2)}, ${(Math.cos(MOUTH) * 41.4).toFixed(2)})) - 2.2);
  shore += (noise(p * 0.9 + uTime * 0.2) - 0.5) * 0.9;
  float shoal = max(smoothstep(6.0, 0.0, shore) * 0.72, 0.4 * smoothstep(42.0, 34.0, r));
  float line = smoothstep(0.72, 1.0, sin(shore * 2.6 + uTime * 0.8 + noise(p * 0.4) * 4.0)) * smoothstep(4.4, 0.2, shore) * noise(p * 1.7 + uTime * 0.1) + smoothstep(0.5, 0.0, shore) * 0.5;
  // Light that is bent by the ripples, on the bed of it.
  float net = pow(1.0 - abs(noise(p * 1.1 + uTime * 0.25) * 2.0 - 1.0), 5.0) * pow(1.0 - abs(noise(p * 1.4 - uTime * 0.21) * 2.0 - 1.0), 2.0);
  vec3 c = mix(vec3(0.16, 0.72, 0.76), vec3(0.08, 0.26, 0.55), uDark) + net * mix(0.4, 0.2, uDark);
  gl_FragColor = vec4(mix(c, vec3(1.0), clamp(line * 1.3, 0.0, 1.0) * (1.0 - uDark * 0.6)), max(shoal, line * 0.9));
  #include <colorspace_fragment>
}`,
    }),
  );
  foam.position.y = 0.03;
  foam.renderOrder = -7;
  group.add(foam);

  // A ring of light round the one you are pointing at.
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.98, 1.3, 96, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...own, uLit: on.uLit },
      vertexShader: `varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uLit, uTime; varying vec3 vAt; void main() { float r = length(vAt.xz); float a = smoothstep(1.3, 1.03, r) * (0.75 + 0.25 * sin(uTime * 2.4)) ; gl_FragColor = vec4(1.0, 0.86, 0.5, a * a * uLit * 0.95);\n#include <colorspace_fragment>\n}`,
    }),
  );
  halo.renderOrder = -6;
  halo.position.y = 0.06;
  group.add(halo);

  // What the lamps throw on the ground at night.
  const spill = new Solid();
  for (const b of buildings) spill.flat(b.x - CITY.x, b.z - CITY.z, 48, 0, b.isle - 0.3, b.ground + 0.07);
  const spilt = spill.done();
  const [on_, mid] = [spilt.attributes.uv, spilt.attributes.position];
  buildings.forEach((b, i) => {
    const many = mid.count / buildings.length;
    for (let k = i * many; k < (i + 1) * many; k++) on_.setXY(k, Math.hypot(mid.getX(k) - b.x + CITY.x, mid.getZ(k) - b.z + CITY.z) / b.isle, 0);
  });
  const pool = new THREE.Mesh(
    spilt,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: own,
      vertexShader: `varying float vFar; void main() { vFar = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uDark; varying float vFar; void main() { gl_FragColor = vec4(vec3(1.0, 0.5, 0.2) * pow(max(0.0, 1.0 - vFar), 0.8) * 0.75 * uDark, 1.0); }`,
    }),
  );
  pool.renderOrder = 1;
  group.add(pool);

  // Thirty lamps on the water, one for a juz.
  const lamps: number[] = [];
  const buoys = new Solid().dye("#ffc56b");
  for (let i = 0; i < 30; i++) {
    const isle = isles[1 + (i % 5)];
    const a = Math.atan2(isle.x, isle.y) + (Math.floor(i / 5) / 5 - 0.5) * 3.4;
    const [x, z] = [isle.x + Math.sin(a) * (ISLE + 1.7), isle.y + Math.cos(a) * (ISLE + 1.7)];
    lamps.push(x, 0.7, z);
    buoys.turned(x, z, 0, [[1.4, 0], [1.4, 0.12], [0.7, 0.18], [0.75, 0.7], [0.4, 0.9], [0, 1.1]], 8, 0.24, 0.74);
  }
  group.add(new THREE.Mesh(buoys.done(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: "#ffb35c", emissiveIntensity: 0.6 })));
  const shine = new THREE.BufferGeometry();
  shine.setAttribute("position", new THREE.Float32BufferAttribute(lamps, 3));
  const shining = new THREE.Points(
    shine,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...own, uPix: { value: 1 } },
      vertexShader: `uniform float uPix, uDark, uTime; void main() { vec4 at = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * at; gl_PointSize = (2.6 + 0.3 * sin(uTime * 1.3 + position.x * 3.0)) * mix(0.8, 1.5, uDark) * uPix * 900.0 / -at.z; }`,
      fragmentShader: `uniform float uDark; void main() { float r = length(gl_PointCoord * 2.0 - 1.0); gl_FragColor = vec4(vec3(1.0, 0.66, 0.3) * exp(-r * 4.2) * (1.0 - r) * step(r, 1.0) * mix(0.55, 1.3, uDark), 1.0); }`,
    }),
  );
  shining.renderOrder = 7;
  group.add(shining);

  const sun = new THREE.DirectionalLight("#fff", 3);
  sun.position.set(-52, 58, 34);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 10, far: 170 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  const air = new THREE.HemisphereLight("#fff", "#fff", 1);
  group.add(sun, sun.target, air);
  const pages: THREE.MeshStandardMaterial[] = [];
  group.traverse((o) => void (o.name === "page" && pages.push((o as THREE.Mesh).material as THREE.MeshStandardMaterial)));
  let wanted = 0;

  return {
    group,
    buildings,
    shining: (shining.material as THREE.ShaderMaterial).uniforms.uPix,
    strong: own.uStrong,
    /** Which building is lit. */
    light(id: number) {
      wanted = id;
      const b = buildings.find((one) => one.id === id);
      if (!b) return;
      on.uOn.value = id;
      halo.position.set(b.x - CITY.x, 0.06, b.z - CITY.z);
      halo.scale.set(b.isle + 0.4, 1, b.isle + 0.4);
    },
    update(time: number, past: number) {
      on.uLit.value += (+(wanted > 0) - on.uLit.value) * Math.min(1, past * 9);
      halo.visible = on.uLit.value > 0.01;
      for (const move of moving) move(time);
    },
    theme(dark: boolean) {
      own.uDark.value = +dark;
      pool.visible = dark;
      sun.color.set(dark ? "#aab4ff" : "#ffe6c6");
      sun.intensity = dark ? 1.5 : 4.4;
      air.color.set(dark ? "#5b55b8" : "#cfe0ff");
      air.groundColor.set(dark ? "#2a1546" : "#ecc2ab");
      air.intensity = dark ? 0.9 : 0.95;
      made.walls.emissiveIntensity = dark ? 2.1 : 0.35;
      made.lamp.emissiveIntensity = dark ? 1.9 : 0.34;
      made.water.color.set(dark ? "#2a63b8" : "#2fc0cc");
      for (const page of pages) page.emissiveIntensity = dark ? 0.62 : 0.12;
    },
  };
}

function palmTree(): THREE.BufferGeometry {
  const s = new Solid();
  s.dye("#a5714c");
  const lean = 0.18;
  const [high, sides] = [1.9, 5];
  const n = new THREE.Vector3();
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < sides; j++)
      for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
        const [t, turn] = [(i + a) / 4, ((j + b) / sides) * Math.PI * 2];
        const r = 0.085 * (1 - t * 0.4);
        n.set(Math.sin(turn), 0.1, Math.cos(turn));
        s.corner(Math.sin(turn) * r + lean * t * t, t * high, Math.cos(turn) * r, n);
      }
  for (let f = 0; f < 10; f++) {
    const a = (f / 10) * Math.PI * 2 + (f % 2) * 0.2;
    const [dx, dz, up] = [Math.sin(a), Math.cos(a), f % 2 ? 0.42 : 0.16];
    s.dye(f % 2 ? "#62a558" : "#4a9152");
    const at = (t: number, side: number): [number, number, number] => {
      const wide = 0.17 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) * side;
      const out = t * 0.98;
      return [lean + dx * out + dz * wide, high + up * t * 1.6 - t * t * (0.72 + up * 0.8) - Math.abs(side) * 0.06, dz * out - dx * wide];
    };
    n.set(dx * 0.4, 0.9, dz * 0.4).normalize();
    for (let i = 0; i < 5; i++)
      for (const side of [-1, 1])
        for (const [t, k] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) s.corner(...at((i + t) / 5, k * side), n);
  }
  return s.done();
}
