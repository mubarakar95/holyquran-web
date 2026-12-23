import * as THREE from "three";
import { SURAHS } from "@/lib/surahs";
import { sky } from "./look";
import { some } from "./time";

export const CITY = new THREE.Vector3(0, 0, -430);
/** The terraces, from the middle outwards: how far each goes and how high it lies. */
const TERRACES = [[12, 2.7], [18, 2.2], [24, 1.7], [30.2, 1.2], [37, 0.7]] as const;
const RINGS = [8.6, 15, 21, 27, 33.4];
const [CORAL, TEAL, SAND, GOLD] = ["#ff7d55", "#12a596", "#fbe3cc", "#ffc56b"].map((c) => new THREE.Color(c));

export interface Tower { id: number; x: number; z: number; y: number; top: number; wide: number }

/** Faces, gathered for one draw. Each knows which surah it belongs to. */
class Solid {
  at: number[] = [];
  normal: number[] = [];
  uv: number[] = [];
  colour: number[] = [];
  id: number[] = [];
  now = 0;
  tint = SAND;

  corner(x: number, y: number, z: number, n: THREE.Vector3, u = 0, v = 0) {
    this.at.push(x, y, z);
    this.normal.push(n.x, n.y, n.z);
    this.uv.push(u, v);
    this.colour.push(this.tint.r, this.tint.g, this.tint.b);
    this.id.push(this.now);
  }

  /** Straight walls with n sides. A bay of the picture is `bay` wide and half as high again. */
  walls(cx: number, cz: number, n: number, below: number, above: number, y0: number, y1: number, turn: number, bay = 0) {
    const n3 = new THREE.Vector3();
    const [high, skip] = [bay ? Math.max(1, Math.round((y1 - y0) / (bay * 1.4))) / 4 : 0, bay ? Math.floor(some(cx * 3 + cz + y0) * 4) / 4 : 0];
    for (let i = 0; i < n; i++) {
      const [a, b] = [turn + ((i - 0.5) / n) * Math.PI * 2, turn + ((i + 0.5) / n) * Math.PI * 2];
      const [sa, ca, sb, cb] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b)];
      const wide = bay ? Math.max(1, Math.round((Math.hypot(sa - sb, ca - cb) * below) / bay)) / 4 : 0;
      const u = skip + i * wide;
      n3.set(Math.sin((a + b) / 2), (below - above) / Math.max(0.01, y1 - y0), Math.cos((a + b) / 2)).normalize();
      const p = [[sa * below, y0, ca * below, u, 0], [sb * below, y0, cb * below, u + wide, 0], [sb * above, y1, cb * above, u + wide, high], [sa * above, y1, ca * above, u, high]];
      for (const k of [0, 1, 2, 0, 2, 3]) this.corner(cx + p[k][0], p[k][1], cz + p[k][2], n3, p[k][3], p[k][4]);
    }
  }

  /** A flat top, or the ring of one. Its picture is laid on in units of the ground. */
  flat(cx: number, cz: number, n: number, inner: number, outer: number, y: number, turn = 0) {
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) {
      const [a, b] = [turn + ((i - 0.5) / n) * Math.PI * 2, turn + ((i + 0.5) / n) * Math.PI * 2];
      const p = [[Math.sin(a) * inner, Math.cos(a) * inner], [Math.sin(a) * outer, Math.cos(a) * outer], [Math.sin(b) * outer, Math.cos(b) * outer], [Math.sin(b) * inner, Math.cos(b) * inner]];
      for (const k of inner ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) this.corner(cx + p[k][0], y, cz + p[k][1], up, (cx + p[k][0]) / 3, (cz + p[k][1]) / 3);
    }
  }

  /** Turned as on a wheel: how wide it is at each height. */
  turned(cx: number, cz: number, y: number, line: readonly (readonly [number, number])[], sides: number, wide: number, tall: number) {
    const slope = line.map((_, i) => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      return new THREE.Vector2((b[1] - a[1]) * tall, (a[0] - b[0]) * wide).normalize();
    });
    const put = (i: number, j: number) => {
      const a = (j / sides) * Math.PI * 2;
      this.corner(cx + Math.sin(a) * line[i][0] * wide, y + line[i][1] * tall, cz + Math.cos(a) * line[i][0] * wide, new THREE.Vector3(Math.sin(a) * slope[i].x, slope[i].y, Math.cos(a) * slope[i].x));
    };
    for (let i = 0; i < line.length - 1; i++)
      for (let j = 0; j < sides; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) put(i + a, j + b);
  }

  /** A block lying out from the middle at an angle. */
  block(turn: number, from: number, to: number, side: number, wide: number, y0: number, y1: number) {
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const spot = (r: number, w: number): [number, number] => [s * r + c * w, c * r - s * w];
    const [a, b, d, e] = [spot(from, side - wide / 2), spot(to, side - wide / 2), spot(to, side + wide / 2), spot(from, side + wide / 2)];
    const up = new THREE.Vector3(0, 1, 0);
    for (const [x, z] of [a, b, d, a, d, e]) this.corner(x, y1, z, up, x / 3, z / 3);
    for (const [p, q] of [[a, b], [b, d], [d, e], [e, a]]) {
      const n = new THREE.Vector3(p[1] - q[1], 0, q[0] - p[0]).normalize();
      for (const [x, z, y] of [[...p, y0], [...q, y0], [...q, y1], [...p, y0], [...q, y1], [...p, y1]]) this.corner(x, y, z, n);
    }
  }

  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.colour, 3));
    g.setAttribute("aId", new THREE.Float32BufferAttribute(this.id, 1));
    return g;
  }
}

const DOME = [[1, 0], [1.07, 0.14], [1.08, 0.3], [1, 0.5], [0.84, 0.72], [0.6, 0.93], [0.35, 1.1], [0.16, 1.24], [0.05, 1.38], [0, 1.5]] as const;
const FINIAL = [[0.05, 0], [0.05, 0.3], [0.16, 0.4], [0.16, 0.5], [0.04, 0.6], [0.1, 0.72], [0.02, 0.82], [0, 1.2]] as const;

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
  const of = (c: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return [of(wall), of(glow)];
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

/** An ayah to go round a ring, as many times as it fits. */
function band(ayah: string, family: string): THREE.Texture {
  const [w, h] = [4096, 220];
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const pen = c.getContext("2d")!;
  pen.font = `112px ${family}`;
  pen.direction = "rtl";
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  pen.fillStyle = "#fff";
  const long = pen.measureText(ayah).width + 190;
  const times = Math.max(1, Math.floor(w / long));
  const fit = Math.min(1, w / long);
  for (let i = 0; i < times; i++) {
    const x = ((i + 0.5) / times) * w;
    pen.save();
    pen.translate(x, 142);
    pen.scale(fit, fit);
    pen.fillText(ayah, 0, 0);
    pen.restore();
    const [sx, sy] = [(i / times) * w, h / 2];
    for (const shift of [0, w]) {
      pen.beginPath();
      for (let k = 0; k < 16; k++) {
        const [a, r] = [(k / 16) * Math.PI * 2, k % 2 ? 19 : 26];
        pen.lineTo(sx + shift + Math.cos(a) * r, sy + Math.sin(a) * r);
      }
      pen.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** An island with a tower for each surah, as tall as its ayahs, in their order from the middle outwards. */
export function city(ayahs: string[], family: string) {
  const group = new THREE.Group();
  group.position.copy(CITY);
  const [walls, plain, floor, water, green] = [new Solid(), new Solid(), new Solid(), new Solid(), new Solid()];
  const towers: Tower[] = [];

  // The ground, a step lower with every ring.
  TERRACES.forEach(([far, y], i) => {
    const near = i ? TERRACES[i - 1][0] : 0;
    const below = TERRACES[i + 1]?.[1] ?? 0.16;
    floor.flat(0, 0, 96, near, far, y);
    plain.tint = new THREE.Color("#f3cfb2");
    plain.walls(0, 0, 96, far, far, below, y + 0.001, 0);
    plain.tint = new THREE.Color("#fff0df");
    plain.walls(0, 0, 96, far + 0.12, far + 0.12, y - 0.16, y + 0.12, 0);
    plain.flat(0, 0, 96, far - 0.2, far + 0.12, y + 0.12);
    green.tint = new THREE.Color("#6fae6a");
    for (let k = 0; k < 8; k++)
      for (let s = 0; s < 6; s++) {
        const half = (1.6 + far * 0.012) / far;
        const [a, b] = [(k + half * 1.2) * 1, k + 1 - half * 1.2].map((v) => (v * Math.PI) / 4);
        const [from, to] = [a + ((b - a) * s) / 6, a + ((b - a) * (s + 1)) / 6];
        const [r0, r1] = [far - 1.25, far - 0.3];
        const p = [[from, r0], [from, r1], [to, r1], [from, r0], [to, r1], [to, r0]];
        for (const [t, r] of p) green.corner(Math.sin(t) * r, y + 0.05, Math.cos(t) * r, new THREE.Vector3(0, 1, 0));
      }
  });
  plain.tint = new THREE.Color("#e8bd9e");
  plain.flat(0, 0, 96, 37, 40, 0.16);
  plain.walls(0, 0, 96, 40.6, 40, -1.2, 0.16, 0);

  // Water from the middle to the sea, eight ways.
  for (let k = 0; k < 8; k++) {
    const turn = (k * Math.PI) / 4;
    TERRACES.forEach(([far, y], i) => {
      const near = i ? TERRACES[i - 1][0] : 5;
      water.block(turn, near, far + 0.16, 0, 1.15, y - 0.2, y + 0.06);
      plain.tint = new THREE.Color("#fff3e6");
      for (const s of [-0.72, 0.72]) plain.block(turn, near + 0.1, far + 0.14, s, 0.26, y - 0.1, y + 0.15);
    });
    water.block(turn, 37, 40.2, 0, 1.15, -0.2, 0.2);
  }
  water.flat(0, 0, 64, 3.5, 5.1, 2.78);
  plain.tint = new THREE.Color("#fff3e6");
  plain.walls(0, 0, 64, 5.3, 5.3, 2.6, 2.95, 0);
  plain.flat(0, 0, 64, 5.06, 5.3, 2.95);

  // The towers.
  const spots: [number, number, number, number][] = [];
  RINGS.forEach((r, i) => {
    const many = 8 * (i + 1);
    // The way in is left open towards you.
    for (let j = i === 4 ? 3 : 0; j < (i === 4 ? 36 : many); j++) spots.push([r, ((j + 0.5) / many) * Math.PI * 2, TERRACES[i][1], i]);
  });
  SURAHS.slice(1).forEach((s, i) => {
    const [r, turn, y] = spots[i];
    const [x, z] = [Math.sin(turn) * r, Math.cos(turn) * r];
    const pages = (SURAHS[s.id]?.page ?? 605) - s.page;
    const tall = 1.15 + 11.6 * (s.ayahs / 286) ** 0.8;
    const wide = 0.98 + 0.165 * Math.sqrt(Math.max(0, pages));
    const k = some(s.id * 5);
    const main = s.madinan ? TEAL : CORAL;
    const wash = SAND.clone().lerp(main, 0.1 + k * 0.16);
    const sides = s.madinan ? 8 : 4;
    const steps = tall > 6 ? 3 : tall > 2.9 ? 2 : 1;
    for (const part of [walls, plain]) part.now = s.id;
    plain.tint = new THREE.Color("#fff0df");
    plain.walls(x, z, sides, wide * 1.22, wide * 1.22, y, y + 0.2, turn);
    plain.flat(x, z, sides, 0, wide * 1.22, y + 0.2, turn);
    let [foot, now] = [y + 0.2, wide];
    const share = [[1], [0.64, 0.36], [0.54, 0.29, 0.17]][steps - 1];
    share.forEach((part, step) => {
      const top = foot + tall * part;
      walls.tint = wash;
      walls.walls(x, z, sides, now, now * 0.965, foot, top, turn, 0.62);
      plain.tint = new THREE.Color("#fff6ea");
      plain.walls(x, z, sides, now * 1.0, now * 1.09, top - 0.1, top + 0.06, turn);
      plain.walls(x, z, sides, now * 1.09, now * 1.09, top + 0.06, top + 0.17, turn);
      plain.flat(x, z, sides, 0, now * 1.09, top + 0.17, turn);
      if (!step && steps > 1)
        for (let c = 0; c < 4; c++) {
          // A little tower at every corner of the first roof.
          const a = turn + ((c + 0.5) * Math.PI) / 2;
          const far = now * (sides === 4 ? 0.88 : 0.86);
          const [tx, tz, tw] = [x + Math.sin(a) * far, z + Math.cos(a) * far, now * 0.15];
          plain.tint = wash;
          plain.walls(tx, tz, 8, tw, tw, top + 0.1, top + 0.55 + now * 0.2, turn);
          plain.tint = main;
          plain.turned(tx, tz, top + 0.55 + now * 0.2, DOME, 10, tw * 1.05, tw * 1.3);
        }
      foot = top + 0.17;
      now *= 0.7;
    });
    const dome = (now / 0.7) * 0.72;
    plain.tint = wash;
    plain.walls(x, z, 16, dome * 0.98, dome * 0.98, foot, foot + dome * 0.42, turn);
    plain.tint = main;
    plain.turned(x, z, foot + dome * 0.42, DOME, 22, dome, dome * 0.98);
    plain.tint = GOLD;
    plain.turned(x, z, foot + dome * 1.82, FINIAL, 6, 0.5, 0.42 + dome * 0.35);
    towers.push({ id: s.id, x: x + CITY.x, z: z + CITY.z, y, top: foot + dome * 1.9, wide: wide * 1.2 });
  });

  // Al-Fatihah, the way in: an open house of eight pillars, with the light in it.
  plain.now = 1;
  plain.tint = new THREE.Color("#fff6ea");
  for (const [r, y] of [[3.3, 0.22], [2.95, 0.44], [2.6, 0.66]]) {
    plain.walls(0, 0, 8, r, r, 2.7, 2.7 + y, 0);
    plain.flat(0, 0, 8, 0, r, 2.7 + y, 0);
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    const [x, z] = [Math.sin(a) * 2.25, Math.cos(a) * 2.25];
    plain.turned(x, z, 3.36, [[1.5, 0], [1.5, 0.04], [1, 0.07], [0.86, 0.86], [1.5, 0.96], [1.6, 1]], 10, 0.17, 3.1);
  }
  plain.walls(0, 0, 8, 2.62, 2.75, 6.46, 6.95, 0);
  plain.walls(0, 0, 8, 1.86, 1.86, 6.46, 6.95, 0);
  plain.flat(0, 0, 8, 1.8, 2.75, 6.95, 0);
  plain.tint = GOLD;
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    plain.turned(Math.sin(a) * 2.4, Math.cos(a) * 2.4, 6.95, FINIAL, 6, 0.8, 0.7);
  }
  towers.push({ id: 1, x: CITY.x, z: CITY.z, y: 2.7, top: 8, wide: 3.2 });

  const on = { uOn: { value: 0 }, uOnGlow: { value: new THREE.Color("#ffcf7a") } };
  const lift = (material: THREE.MeshStandardMaterial) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, on);
      shader.vertexShader = `attribute float aId; uniform float uOn; varying float vPicked;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvPicked = uOn > 0.5 && abs(aId - uOn) < 0.5 ? 1.0 : 0.0;");
      shader.fragmentShader = `uniform vec3 uOnGlow; varying float vPicked;\n${shader.fragmentShader}`.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uOnGlow * vPicked * 0.42;");
    };
    return material;
  };
  const [wall, glow] = facade();
  const materials = {
    walls: lift(new THREE.MeshStandardMaterial({ map: wall, emissiveMap: glow, emissive: "#ffffff", bumpMap: wall, bumpScale: 1.4, vertexColors: true, roughness: 0.82 })),
    plain: lift(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })),
    floor: new THREE.MeshStandardMaterial({ map: paving(), vertexColors: false, roughness: 0.75 }),
    water: new THREE.MeshPhysicalMaterial({ color: "#3cc6d0", roughness: 0.06, metalness: 0.25, clearcoat: 1 }),
    green: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
  };
  for (const [solid, material] of [[walls, materials.walls], [plain, materials.plain], [floor, materials.floor], [water, materials.water], [green, materials.green]] as const) {
    const mesh = new THREE.Mesh(solid.done(), material);
    mesh.castShadow = solid === walls || solid === plain;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Cypresses and palms by the water, and a palm between every two towers.
  const trees: [x: number, z: number, y: number, size: number, palm: boolean][] = [];
  const levelOf = (r: number) => TERRACES.find(([far]) => r < far)?.[1] ?? 0.16;
  for (let k = 0; k < 8; k++)
    for (const side of [-1, 1])
      for (let r = 12.9, n = 0; r < 36.4; r += 1.62, n++) {
        const turn = (k * Math.PI) / 4;
        if (TERRACES.some(([far]) => Math.abs(r - far) < 0.45)) continue;
        const w = side * 1.36;
        trees.push([Math.sin(turn) * r + Math.cos(turn) * w, Math.cos(turn) * r - Math.sin(turn) * w, levelOf(r), 0.75 + some(k * 9 + n) * 0.35, n % 3 === 1]);
      }
  RINGS.forEach((ring, i) => {
    const many = 8 * (i + 1);
    for (let j = 0; j < many; j++) {
      if (j % (i + 1) === 0) continue;
      const turn = (j / many) * Math.PI * 2;
      for (const r of [ring + 1.5, ring - 1.3]) {
        if (r > 36 || levelOf(r) !== TERRACES[i][1]) continue;
        const size = 0.8 + some(j * 3 + i) * 0.45;
        trees.push([Math.sin(turn) * r, Math.cos(turn) * r, levelOf(r), size, some(j * 7 + i * 3 + r) > 0.45]);
      }
    }
  });
  for (let i = 0; i < 90; i++) {
    const a = some(i * 3) * Math.PI * 2;
    if (Math.abs(Math.sin(a * 4)) < 0.22) continue;
    trees.push([Math.sin(a) * 38.4, Math.cos(a) * 38.4, 0.16, 0.8 + some(i) * 0.6, true]);
  }
  const cypress = new THREE.LatheGeometry([[0.05, 0], [0.05, 0.16], [0.24, 0.3], [0.3, 0.7], [0.24, 1.25], [0.12, 1.8], [0, 2.2]].map(([x, y]) => new THREE.Vector2(x, y)), 7);
  const palm = palmTree();
  const spot = new THREE.Object3D();
  for (const [isPalm, geometry, material] of [
    [false, cypress, new THREE.MeshStandardMaterial({ color: "#3f8a63", roughness: 0.9 })],
    [true, palm, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })],
  ] as const) {
    const some_ = trees.filter((t) => t[4] === isPalm);
    const mesh = new THREE.InstancedMesh(geometry, material, some_.length);
    some_.forEach(([x, z, y, size], i) => {
      spot.position.set(x, y, z);
      spot.rotation.y = some(i * 11) * 6.28;
      spot.scale.setScalar(size * (isPalm ? 0.92 : 0.8));
      spot.updateMatrix();
      mesh.setMatrixAt(i, spot.matrix);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Foam where the island meets the sea.
  const own = { uTime: sky.uTime, uDark: { value: 0 }, uStrong: { value: 1 } };
  const foam = new THREE.Mesh(
    new THREE.RingGeometry(39.6, 47, 128, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: own,
      vertexShader: `varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
uniform float uTime, uDark; varying vec3 vAt;
float some(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(some(i), some(i + vec2(1, 0)), f.x), mix(some(i + vec2(0, 1)), some(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float r = length(vAt.xz) + noise(vAt.xz * 0.9 + uTime * 0.2) * 0.9;
  float shoal = smoothstep(47.0, 40.0, r) * 0.55;
  float line = smoothstep(0.75, 1.0, sin(r * 2.1 - uTime * 0.8 + noise(vAt.xz * 0.4) * 5.0)) * smoothstep(46.0, 40.5, r) * noise(vAt.xz * 1.7 + uTime * 0.1);
  vec3 c = mix(vec3(0.35, 0.86, 0.86), vec3(0.16, 0.3, 0.62), uDark);
  gl_FragColor = vec4(mix(c, vec3(1.0), clamp(line * 1.4, 0.0, 1.0) * (1.0 - uDark * 0.6)), max(shoal, line * 0.9));
  #include <colorspace_fragment>
}`,
    }),
  );
  foam.position.y = 0.03;
  foam.renderOrder = -7;
  group.add(foam);

  // The light over the middle, and the seven ayahs going round it.
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.5, 90, 40, 1, true).translate(0, 45, 0),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: own,
      vertexShader: `varying vec2 vOn; varying vec3 vN, vD; void main() { vOn = uv; vN = normalize(normalMatrix * normal); vec4 at = modelViewMatrix * vec4(position, 1.0); vD = normalize(-at.xyz); gl_Position = projectionMatrix * at; }`,
      fragmentShader: `uniform float uTime, uDark, uStrong; varying vec2 vOn; varying vec3 vN, vD; void main() { float a = pow(abs(dot(normalize(vN), vD)), 2.2) * pow(1.0 - vOn.y, 2.4) * (0.62 + 0.05 * sin(vOn.y * 190.0 - uTime * 2.0)); gl_FragColor = vec4(mix(vec3(1.0, 0.97, 0.86), vec3(1.0, 0.86, 0.6), uDark), a * uStrong * 0.8); }`,
    }),
  );
  beam.position.y = 3.2;
  beam.renderOrder = 9;
  group.add(beam);
  const rings = ayahs.map((ayah, i) => {
    const [r, tall] = [4.5 + (i % 2) * 0.35, 1.75];
    const ring = new THREE.Group();
    const shape = new THREE.CylinderGeometry(r, r, tall, 96, 1, true);
    const uniforms = { ...own, uBand: { value: band(ayah, family) } };
    const vertexShader = `varying vec2 vOn; void main() { vOn = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
    const edge = `float edge = smoothstep(0.045, 0.0, abs(abs(vOn.y - 0.5) - 0.455));`;
    // Only the side towards you has the words on it: from behind they would be the wrong way round.
    const front = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms, vertexShader, fragmentShader: `uniform sampler2D uBand; uniform float uDark, uStrong; varying vec2 vOn; void main() { ${edge} float a = texture2D(uBand, vOn).a; vec3 glass = mix(vec3(1.0, 0.98, 0.94), vec3(0.2, 0.13, 0.42), uDark), ink = mix(vec3(0.34, 0.05, 0.16), vec3(1.0, 0.88, 0.62), uDark); gl_FragColor = vec4(mix(mix(glass, vec3(1.0, 0.82, 0.5), edge), ink, a), max(max(a, edge * 0.9), mix(0.62, 0.5, uDark)) * uStrong);\n#include <colorspace_fragment>\n}` });
    const back = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, uniforms, vertexShader, fragmentShader: `uniform float uDark, uStrong; varying vec2 vOn; void main() { ${edge} gl_FragColor = vec4(mix(vec3(1.0, 0.94, 0.86), vec3(0.5, 0.36, 0.8), uDark), (0.2 + edge * 0.5) * uStrong); }` });
    const [a, b] = [new THREE.Mesh(shape, back), new THREE.Mesh(shape, front)];
    a.renderOrder = 8.5;
    b.renderOrder = 9.5;
    ring.add(a, b);
    // The first of them on top.
    ring.position.y = 11.6 + (ayahs.length - 1 - i) * 2.05;
    group.add(ring);
    return ring;
  });

  // Thirty lamps on the water, one for a juz.
  const lamps: number[] = [];
  const buoys = new Solid();
  buoys.tint = GOLD;
  for (let i = 0; i < 30; i++) {
    const [a, r] = [((i + 0.5) / 30) * Math.PI * 2, 45 + (i % 2) * 2.6];
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    lamps.push(x, 0.7, z);
    buoys.turned(x, z, 0, [[1.4, 0], [1.4, 0.12], [0.7, 0.18], [0.75, 0.7], [0.4, 0.9], [0, 1.1]], 8, 0.34, 1);
  }
  const buoy = new THREE.Mesh(buoys.done(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: "#ffb35c", emissiveIntensity: 0.6 }));
  group.add(buoy);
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
  sun.shadow.mapSize.set(3072, 3072);
  Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 10, far: 170 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  const air = new THREE.HemisphereLight("#fff", "#fff", 1);
  group.add(sun, sun.target, air);

  return {
    group,
    towers,
    shining: (shining.material as THREE.ShaderMaterial).uniforms.uPix,
    strong: own.uStrong,
    /** Which tower is lit. */
    light: (id: number) => void (on.uOn.value = id),
    update(time: number) {
      rings.forEach((ring, i) => (ring.rotation.y = time * (i % 2 ? -0.045 : 0.06) + i * 0.9));
    },
    theme(dark: boolean) {
      own.uDark.value = +dark;
      sun.color.set(dark ? "#aab4ff" : "#ffe0b8");
      sun.intensity = dark ? 1.5 : 4.4;
      air.color.set(dark ? "#5b55b8" : "#cfe0ff");
      air.groundColor.set(dark ? "#2a1546" : "#e8a98a");
      air.intensity = dark ? 0.9 : 0.95;
      materials.walls.emissiveIntensity = dark ? 2.1 : 0.35;
      materials.water.color.set(dark ? "#2a63b8" : "#2fc0cc");
    },
  };
}

function palmTree(): THREE.BufferGeometry {
  const s = new Solid();
  s.tint = new THREE.Color("#a5714c");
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
    s.tint = new THREE.Color(f % 2 ? "#62a558" : "#4a9152");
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
