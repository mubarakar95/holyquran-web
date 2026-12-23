import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { drawing, star, studio, clear } from "./kit";
import { SKY } from "./look";
import { mushaf, type Lettering } from "./mushaf";
import type { Lens } from "./stage";
import { BREAK, clamp, ease, lerp, some, through } from "./time";

export interface Moment {
  t: number;
  time: number;
  /** How much of the hold is held. */
  share: number;
  /** Where the pointer leans, from -1 to 1 both ways. */
  x: number;
  y: number;
  /** How much taller than it should be the window is. 1 for one that lies down. */
  slim: number;
  dark: boolean;
  creme: boolean;
}

const AIR = {
  light: { top: "#6f78ff", mid: "#d9b4f6", low: "#ffd0b4", glow: "#fff0c8", sea: "#8f7be0", haze: "#f7dcec", stone: "#fff6ef", stars: 0, sun: "#ffd9ac", room: "#c9b8ff" },
  creme: { top: "#dd8d62", mid: "#ffc98e", low: "#ffe8bd", glow: "#fffbe2", sea: "#b98c62", haze: "#fff0cf", stone: "#fff0d8", stars: 0, sun: "#ffd08e", room: "#ffe0b4" },
  dark: { top: "#060322", mid: "#241a78", low: "#7445bd", glow: "#ffc6a8", sea: "#1a1258", haze: "#3a2a86", stone: "#8d83c9", stars: 0.85, sun: "#b9a8ff", room: "#4a3fa8" },
};

/** The line of an opening with a pointed head, w across, from its left foot over to its right. */
function pointed(w: number, spring: number, top: number) {
  const path = new THREE.Path();
  path.moveTo(-w / 2, 0);
  path.lineTo(-w / 2, spring);
  path.bezierCurveTo(-w / 2 - w * 0.02, lerp(spring, top, 0.48), -w * 0.24, lerp(spring, top, 0.82), 0, top);
  path.bezierCurveTo(w * 0.24, lerp(spring, top, 0.82), w / 2 + w * 0.02, lerp(spring, top, 0.48), w / 2, spring);
  path.lineTo(w / 2, 0);
  return path.getPoints(26);
}

/** Eight-pointed stars and the crosses between them, for floors and for the bands round arches. */
const tiles = (ground: string, lines: string, stars: string, heart: string, thin = 5) => {
  const n = 256;
  const t = drawing(n, n, (pen) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, n, n);
    pen.lineWidth = thin;
    pen.strokeStyle = lines;
    for (const [x, y] of [[n / 2, n / 2], [0, 0], [n, 0], [0, n], [n, n]]) {
      star(pen, x, y, 88);
      pen.fillStyle = stars;
      pen.fill();
      pen.stroke();
      star(pen, x, y, 40);
      pen.fillStyle = heart;
      pen.fill();
      pen.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

const PETAL = 7;

/** The first act. A mushaf in the morning air, with the thirty parts of it going round, which then opens in a court of still water. */
export async function garden(renderer: THREE.WebGLRenderer, letters: Lettering, grain: THREE.Texture, small: boolean) {
  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2("#fff", 0.01);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(36, 1, 0.12, 320);
  const air = {
    uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
    uSea: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 0.075, -1).normalize() }, uStars: { value: 0 }, uTime: { value: 0 }, uGrain: { value: grain },
    uHaze: { value: 1 }, uAir: { value: fog.color },
  };

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(300, 40, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: air,
      vertexShader: `varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `${SKY} uniform float uHaze; uniform vec3 uAir; varying vec3 vAt;
void main() {
  vec3 d = normalize(vAt), up = vec3(d.x, abs(d.y), d.z), c = skyOf(up) + starsOf(up);
  float near = max(dot(d, uSun), 0.0);
  c = mix(c, uAir * (0.92 + 0.25 * near), uHaze);
  c += uGlow * (smoothstep(0.9986, 0.9993, near) * 2.6 + pow(near, 340.0) * 1.1 + pow(near, 40.0) * 0.35) * (1.0 - 0.45 * uStars);
  gl_FragColor = vec4(c, 1.0);
}`,
    }),
  );
  dome.renderOrder = -10;
  scene.add(dome);

  // The mountains are the ones of the front page, one behind the other.
  const load = new THREE.TextureLoader();
  const layers = (small ? [0, 2] : [0, 1, 2, 3]).map((n, i, all) => {
    const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false });
    const far = 150 - (n / 3) * 70;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(far * 1.75, far * 0.98), material);
    mesh.position.set((n - 1.5) * 4, far * [0.045, 0.02, -0.02, -0.115][n], -far);
    mesh.renderOrder = -9 + i / all.length;
    scene.add(mesh);
    return { n, material };
  });
  const art: Partial<Record<"day" | "night", THREE.Texture[]>> = {};
  const paint = async (kind: "day" | "night") => {
    art[kind] ??= await Promise.all(layers.map(async ({ n }) => {
      const t = await load.loadAsync(`/landing/${kind}-${n}.webp`);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    }));
    return art[kind];
  };

  const court = new THREE.Group();
  scene.add(court);
  const rough = grain.clone();
  rough.needsUpdate = true;
  rough.repeat.set(0.35, 0.35);
  const stone = new THREE.MeshStandardMaterial({ roughness: 0.62, bumpMap: rough, bumpScale: 1.6 });
  const trim = new THREE.MeshStandardMaterial({ color: "#f3bd66", metalness: 1, roughness: 0.3 });
  const glazed = new THREE.MeshPhysicalMaterial({ map: tiles("#0f6f69", "#f6cf83", "#e86a4c", "#123f73", 9), roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.2, metalness: 0.1 });
  glazed.map!.repeat.set(2.1, 2.1);
  const wall = (w: number, high: number, opening: [number, number, number], deep: number, material: THREE.Material) => {
    // One line all the way round: up the outside, and back down through the opening.
    const shape = new THREE.Shape([new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, high), new THREE.Vector2(-w / 2, high), new THREE.Vector2(-w / 2, 0), ...pointed(...opening)]);
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), material);
    mesh.position.z = -deep / 2;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  /** A band that follows the head of an arch. */
  const band = ([w, spring, top]: [number, number, number], from: number, wide: number, deep: number, material: THREE.Material) => {
    const grow = (by: number) => pointed(w + by * 2, spring, top + by * 1.25);
    const shape = new THREE.Shape([...grow(from + wide), ...grow(from).reverse()]);
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), material);
    mesh.receiveShadow = true;
    return mesh;
  };
  const gate: [number, number, number] = [4.5, 2.9, 5.7];
  const front = new THREE.Group();
  front.position.z = -4.4;
  front.add(wall(15, 7.6, gate, 0.9, stone));
  for (const [from, wide, deep, material] of [[0.02, 0.09, 0.1, trim], [0.11, 0.44, 0.05, glazed], [0.55, 0.07, 0.09, trim]] as const) {
    const mesh = band(gate, from, wide, deep, material);
    mesh.position.z = 0.45;
    front.add(mesh);
  }
  for (const [y, tall, material] of [[6.92, 0.07, trim], [7.0, 0.42, glazed], [7.44, 0.07, trim]] as const) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(15, tall, 0.1), material);
    strip.position.set(0, y, 0.5);
    front.add(strip);
  }
  court.add(front);

  const line: [number, number][] = [[0.36, 0], [0.36, 0.12], [0.3, 0.16], [0.33, 0.24], [0.24, 0.32], [0.215, 0.42], [0.205, 2.1], [0.2, 2.2], [0.25, 2.26], [0.21, 2.33], [0.24, 2.44], [0.36, 2.72], [0.4, 2.76], [0.4, 2.9], [0, 2.9]];
  const column = new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), 28);
  const ring = new THREE.TorusGeometry(0.235, 0.026, 10, 30).rotateX(Math.PI / 2);
  const spots: [number, number][] = [];
  for (const x of [-3.7, 3.7]) for (const z of [-3.2, -0.6, 2, 4.6]) spots.push([x, z]);
  const columns = new THREE.InstancedMesh(column, stone, spots.length);
  const rings = new THREE.InstancedMesh(ring, trim, spots.length * 2);
  const put = new THREE.Matrix4();
  spots.forEach(([x, z], i) => {
    columns.setMatrixAt(i, put.makeTranslation(x, 0, z));
    rings.setMatrixAt(i * 2, put.makeTranslation(x, 0.4, z));
    rings.setMatrixAt(i * 2 + 1, put.makeTranslation(x, 2.2, z));
  });
  columns.castShadow = columns.receiveShadow = true;
  court.add(columns, rings);
  const bay: [number, number, number] = [1.95, 0, 1.55];
  for (const x of [-3.7, 3.7])
    for (const z of [-1.9, 0.7, 3.3]) {
      const side = new THREE.Group();
      const panel = wall(2.6, 3.4, bay, 0.5, stone);
      side.add(panel);
      for (const way of [-1, 1]) {
        const edge = band(bay, 0.02, 0.2, 0.05, glazed);
        edge.position.z = way > 0 ? 0.28 : -0.33;
        side.add(edge);
      }
      side.position.set(x, 2.9, z);
      side.rotation.y = Math.PI / 2;
      court.add(side);
    }

  // The steps in the middle, with the stand on them.
  const step = (r: number, y: number, h: number) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.02, r, h, 8, 1).rotateY(Math.PI / 8), stone);
    mesh.position.y = y + h / 2;
    mesh.castShadow = mesh.receiveShadow = true;
    const edge = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.008, r + 0.008, 0.028, 8, 1, true).rotateY(Math.PI / 8), trim);
    edge.position.y = y + h - 0.03;
    court.add(mesh, edge);
  };
  step(1.75, 0, 0.16);
  step(1.45, 0.16, 0.16);
  step(1.15, 0.32, 0.16);
  const grained = drawing(512, 512, (pen) => {
    pen.fillStyle = "#6a3218";
    pen.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 240; i++) {
      const y = some(i) * 512;
      pen.strokeStyle = `rgba(${some(i + 5) > 0.5 ? "30, 10, 4" : "190, 104, 52"}, ${0.08 + some(i + 9) * 0.22})`;
      pen.lineWidth = 0.6 + some(i + 3) * 3;
      pen.beginPath();
      for (let x = 0; x <= 512; x += 16) pen.lineTo(x, y + Math.sin(x * 0.011 + i) * 9 + Math.sin(x * 0.031 + i * 2) * 3);
      pen.stroke();
    }
  });
  grained.wrapS = grained.wrapT = THREE.RepeatWrapping;
  const wood = new THREE.MeshPhysicalMaterial({ map: grained, roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 0.55 });
  // Two boards let into each other, cut through with stars and an arch for the feet.
  const plank = new THREE.Shape();
  const [hw, up, low] = [0.72, 0.92, -0.78];
  plank.moveTo(-hw, low);
  plank.lineTo(-hw, up - 0.24);
  plank.quadraticCurveTo(-hw, up - 0.06, -hw * 0.5, up - 0.04);
  plank.quadraticCurveTo(-0.12, up, 0, up + 0.1);
  plank.quadraticCurveTo(0.12, up, hw * 0.5, up - 0.04);
  plank.quadraticCurveTo(hw, up - 0.06, hw, up - 0.24);
  plank.lineTo(hw, low);
  plank.lineTo(hw - 0.2, low);
  plank.bezierCurveTo(hw - 0.2, low + 0.34, 0.16, low + 0.36, 0, low + 0.56);
  plank.bezierCurveTo(-0.16, low + 0.36, -hw + 0.2, low + 0.34, -hw + 0.2, low);
  const cut = (x: number, y: number, r: number) => {
    const p = new THREE.Path();
    for (let i = 0; i < 16; i++) p[i ? "lineTo" : "moveTo"](x + Math.cos((i / 8) * Math.PI) * (i % 2 ? r * 0.72 : r), y + Math.sin((i / 8) * Math.PI) * (i % 2 ? r * 0.72 : r));
    plank.holes.push(p);
  };
  for (const [x, y, r] of [[-0.42, 0.44, 0.13], [0.42, 0.44, 0.13], [0, 0.56, 0.17], [-0.23, 0.2, 0.07], [0.23, 0.2, 0.07]]) cut(x, y, r);
  const sheet = new THREE.ExtrudeGeometry(plank, { depth: 0.045, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 12 });
  const stand = new THREE.Group();
  for (const way of [-1, 1]) {
    const leaf = new THREE.Mesh(sheet, wood);
    leaf.rotation.set(0, Math.PI / 2, 0);
    const arm = new THREE.Group();
    arm.rotation.z = way * 0.86;
    arm.add(leaf);
    leaf.castShadow = leaf.receiveShadow = true;
    stand.add(arm);
  }
  stand.position.set(0, 1.02, 0);
  court.add(stand);

  const book = mushaf(letters);
  scene.add(book.group);

  // The thirty parts, each a gold rosette with its number.
  const many = small ? 18 : 30;
  const lobes = new THREE.Shape();
  for (let i = 0; i < 12; i++) {
    const [a, b] = [(i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2];
    if (!i) lobes.moveTo(1, 0);
    lobes.quadraticCurveTo(Math.cos((a + b) / 2) * 1.3, Math.sin((a + b) / 2) * 1.3, Math.cos(b), Math.sin(b));
  }
  const rim = Object.assign(trim.clone(), { fog: false, envMapIntensity: 1.5 });
  const coin = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(lobes, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 5 }).translate(0, 0, -0.06), rim, many);
  const numbers = drawing(1200, 1000, (pen) => {
    const [n, r] = [200, 92];
    for (let i = 0; i < 30; i++) {
      const [x, y] = [(i % 6) * n + n / 2, Math.floor(i / 6) * n + n / 2];
      pen.fillStyle = ["#0f6f69", "#c8402f", "#1c4c8c"][i % 3];
      pen.fillRect(x - n / 2, y - n / 2, n, n);
      pen.strokeStyle = pen.fillStyle = "#ffdf9e";
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        pen.beginPath();
        pen.arc(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, 6, 0, 7);
        pen.fill();
      }
      pen.lineWidth = 4;
      star(pen, x, y, r * 0.68, 8, 0.8);
      pen.stroke();
      pen.font = `76px ${letters.family}`;
      pen.textAlign = "center";
      pen.textBaseline = "alphabetic";
      pen.fillText((i + 1).toLocaleString("ar-EG", { useGrouping: false }), x, y + 26);
    }
  });
  const enamel = new THREE.MeshPhysicalMaterial({ map: numbers, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12, fog: false });
  enamel.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute vec2 aCell;\n${shader.vertexShader}`.replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = (uv + aCell) / vec2(6.0, 5.0);");
  };
  const face = new THREE.CircleGeometry(0.93, 32).translate(0, 0, 0.113);
  const faces = [0, 1].map((back) => {
    const g = back ? face.clone().rotateY(Math.PI) : face;
    g.setAttribute("aCell", new THREE.InstancedBufferAttribute(Float32Array.from({ length: many * 2 }, (_, i) => (i % 2 ? 4 - Math.floor((i >> 1) / 6) : (i >> 1) % 6)), 2));
    return new THREE.InstancedMesh(g, enamel, many);
  });
  const parts = [coin, ...faces];
  for (const p of parts) p.frustumCulled = false;
  scene.add(...parts);
  const one = new THREE.Object3D();

  // Petals.
  const quad = new THREE.PlaneGeometry(1, 1, PETAL, PETAL);
  const petals = new THREE.InstancedBufferGeometry();
  petals.setIndex(quad.index);
  petals.setAttribute("position", quad.attributes.position);
  petals.instanceCount = small ? 90 : 190;
  petals.setAttribute("aAt", new THREE.InstancedBufferAttribute(Float32Array.from({ length: petals.instanceCount * 4 }, (_, i) => {
    const k = i >> 2;
    // A few of them come close by.
    const near = k % 9 === 0;
    return [(some(i) - 0.5) * (near ? 5 : 11), some(i) * 7, near ? 2.4 + some(i) * 2.6 : -7 + some(i) * 10, some(i)][i % 4];
  }), 4));
  const drift = { uDrift: { value: 0 }, uRise: { value: 0 }, uLeaf: { value: new THREE.Color() }, uLit: { value: new THREE.Color() }, uAir: air.uAir, uThick: { value: 0.01 }, uSunAt: air.uSun };
  const petal = new THREE.Mesh(
    petals,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: drift,
      vertexShader: /* glsl */ `
attribute vec4 aAt; uniform float uDrift, uRise; varying vec3 vN, vD; varying float vFar, vAcross, vKind;
vec3 turn(vec3 p, vec3 a, float t) { float c = cos(t), s = sin(t); return p * c + cross(a, p) * s + a * dot(a, p) * (1.0 - c); }
vec3 cup(vec2 q) { float l = q.y + 0.5, w = pow(sin(3.1416 * pow(clamp(l * 0.94 + 0.03, 0.0, 1.0), 0.72)), 0.8); vec2 p = vec2(q.x * w * 0.86, q.y + abs(q.x) * abs(q.x) * step(0.4, l) * -0.12); return vec3(p, (p.x * p.x * 1.5 + l * l * 0.34) * 0.9); }
void main() {
  float k = aAt.w, t = uDrift * (0.6 + k * 0.7) + k * 80.0;
  vec3 a = normalize(vec3(sin(k * 91.0), cos(k * 53.0), sin(k * 37.0) + 0.3));
  vec3 p = cup(position.xy), x = cup(position.xy + vec2(0.02, 0.0)) - p, y = cup(position.xy + vec2(0.0, 0.02)) - p;
  vec3 n = turn(cross(x, y), a, t * 1.1);
  float size = 0.07 + 0.09 * fract(k * 17.0);
  vec3 at = aAt.xyz; at.y = mod(aAt.y - uDrift * (0.16 + 0.2 * k) + uRise * (1.0 + k), 7.0) - 0.05;
  at.x += sin(t * 0.7) * 0.5; at.z += cos(t * 0.5) * 0.35;
  vec4 w = vec4(at + turn(p, a, t * 1.1) * size, 1.0), v = viewMatrix * w;
  vN = normalize(n); vD = normalize(w.xyz - cameraPosition); vFar = -v.z; vAcross = position.y + 0.5; vKind = fract(k * 7.0);
  gl_Position = projectionMatrix * v;
}`,
      fragmentShader: /* glsl */ `
uniform vec3 uLeaf, uLit, uAir, uSunAt; uniform float uThick; varying vec3 vN, vD; varying float vFar, vAcross, vKind;
void main() {
  vec3 n = normalize(vN); if (dot(n, vD) > 0.0) n = -n;
  float front = 0.5 + 0.5 * dot(n, normalize(vec3(-0.4, 0.7, 0.6))), through = pow(max(dot(vD, uSunAt), 0.0), 6.0) * 0.9 + 0.2 * max(dot(-n, uSunAt), 0.0);
  vec3 c = mix(uLeaf, vec3(1.0, 0.93, 0.9), vKind > 0.6 ? 0.82 : smoothstep(0.75, 0.0, vAcross) * 0.35);
  c = c * (0.35 + 0.85 * front) * mix(vec3(1.0), uLit, 0.5) + c * uLit * through;
  c = mix(uAir, c, exp(-pow(vFar * uThick, 2.0)));
  gl_FragColor = vec4(c, 1.0);
}`,
    }),
  );
  petal.frustumCulled = false;
  scene.add(petal);

  // Still water over the marble, which has the whole court in it once more.
  const floor = tiles("#f4dcc9", "#d9a47e", "#fff3e6", "#e0906c");
  const water = new Reflector(new THREE.PlaneGeometry(400, 400), {
    textureWidth: small ? 512 : 1024,
    textureHeight: small ? 512 : 640,
    multisample: 2,
    shader: {
      name: "Water",
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vAt; void main() { vUv = textureMatrix * vec4(position, 1.0); vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`,
      fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse, uGrain, uTile; uniform float uTime, uHaze, uDrop, uShine; uniform vec3 uAir, uSea, uStone, uGlow, uSunAt; varying vec4 vUv; varying vec3 vAt;
void main() {
  vec3 to = vAt - cameraPosition; float far = length(to); vec3 d = to / far;
  vec2 lean = texture2D(uGrain, vAt.xz * 0.05 + uTime * vec2(0.004, 0.007)).gb + texture2D(uGrain, vAt.zx * 0.17 - uTime * vec2(0.012, 0.006)).gb * 0.6 - 0.8;
  // Rings go out from the steps.
  float r = length(vAt.xz); lean += normalize(vAt.xz + 1e-4) * sin(r * 9.0 - uTime * 2.2) * 0.06 * exp(-abs(r - 1.9) * 0.9) * uDrop;
  vec2 at = vUv.xy / vUv.w + lean * vec2(0.045, 0.09) / (1.0 + far * 0.05);
  vec3 back = min(texture2D(tDiffuse, at).rgb, vec3(0.12 + uShine * 1.2));
  float edge = pow(1.0 - max(-d.y, 0.0), 3.2), inside = smoothstep(7.5, 4.6, abs(vAt.x)) * smoothstep(-8.0, -4.6, vAt.z);
  vec3 bed = texture2D(uTile, vAt.xz * 0.5 + lean * 0.05).rgb * uStone * (0.42 + 0.35 * exp(-r * 0.25));
  vec3 c = mix(mix(uSea * 0.5, bed, inside), back, clamp(0.2 + 0.78 * edge, 0.0, 1.0));
  vec3 half_ = normalize(uSunAt - d); c += uGlow * pow(max(half_.y + lean.x * 0.12, 0.0), 420.0) * uShine;
  c = mix(c, uAir, max(uHaze, smoothstep(22.0, 110.0, far) * 0.75));
  gl_FragColor = vec4(c, 1.0);
}`,
    },
  });
  const pool = (water.material as THREE.ShaderMaterial).uniforms;
  Object.assign(pool, { uGrain: air.uGrain, uTime: air.uTime, uHaze: air.uHaze, uAir: air.uAir, uSea: air.uSea, uGlow: air.uGlow, uSunAt: air.uSun, uTile: { value: floor }, uStone: { value: new THREE.Color() }, uDrop: { value: 0 }, uShine: { value: 1 } });
  water.rotation.x = -Math.PI / 2;
  water.renderOrder = -8;
  scene.add(water);

  const sun = new THREE.DirectionalLight("#fff", 3);
  sun.position.set(-3.6, 8.5, -7.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -7, near: 1, far: 26 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  const key = new THREE.DirectionalLight("#fff", 1);
  key.position.set(-3, 4, 7);
  scene.add(sun, sun.target, key);

  let room: THREE.WebGLRenderTarget | null = null;
  let look = AIR.light;
  let last = 0;
  const [eye, to, spot] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  const it = {
    scene,
    camera,
    async theme(dark: boolean, creme: boolean) {
      look = dark ? AIR.dark : creme ? AIR.creme : AIR.light;
      const pictures = await paint(dark ? "night" : "day");
      layers.forEach(({ material }, i) => {
        material.map = pictures[i];
        material.color.set(creme && !dark ? "#ffe2b8" : "#ffffff").multiplyScalar(dark ? 0.9 : 1);
        material.needsUpdate = true;
      });
      for (const k of ["top", "mid", "low", "glow", "sea"] as const) air[`u${k[0].toUpperCase()}${k.slice(1)}` as "uTop"].value.set(look[k]);
      air.uStars.value = look.stars;
      fog.color.set(look.haze);
      stone.color.set(look.stone);
      pool.uStone.value.set(look.stone);
      sun.color.set(look.sun);
      sun.intensity = dark ? 3.2 : 5;
      pool.uShine.value = dark ? 0.35 : 1;
      key.color.set(dark ? "#8f86ff" : "#ffe9da");
      key.intensity = dark ? 1.3 : 1.7;
      drift.uLeaf.value.set(dark ? "#e0648f" : creme ? "#ff8a5c" : "#ff7391");
      drift.uLit.value.set(look.glow).multiplyScalar(dark ? 0.7 : 1);
      room?.dispose();
      room = studio(renderer, look.room, look.low, dark ? "#1a1040" : "#b98ab0", [
        [0, 9, 6, 12, 3, "#fff4e2", dark ? 3.4 : 5],
        [-10, 4, 5, 2.4, 11, "#ffe6cc", dark ? 4 : 6.5],
        [10, 3, 3, 2, 12, dark ? "#a99cff" : "#ffd2c0", 4.5],
        [0, 2, -12, 12, 5, look.glow, dark ? 3 : 7],
      ], dark ? 0.8 : 0.9);
      scene.environment = room.texture;
      scene.environmentIntensity = dark ? 0.5 : 0.62;
    },

    /** Sets everything for a moment, and says how it is to be seen. */
    update({ t, time, share, x, y, slim, dark }: Moment, lens: Lens) {
      air.uTime.value = time;
      const held = Math.max(share, ease(BREAK - 0.16, BREAK - 0.02, t) * +(t > BREAK - 0.02));
      const open = ease(2.15, 3.2, t) * (1 - ease(0.05, 0.62, held));
      const near = 1 - ease(1.75, 2.75, t);
      const glow = 0.34 * ease(2.6, 3.3, t) * (1 - ease(0.1, 0.55, held));

      // It comes out of the light, turns once about, and lies back to be read.
      const float = Math.sin(time * 0.7) * 0.035;
      const lie = ease(2.1, 3.1, t);
      book.group.position.set(0, lerp(2.36, 1.98, lie) + float, lerp(0, 0.12, lie));
      book.group.rotation.set(lerp(0.06, -0.82, lie) + Math.sin(time * 0.5) * 0.015, through([[0, -0.7], [0.9, -0.42], [1.7, 0.36], [2.5, 0]], t) + Math.sin(time * 0.4) * 0.05 * (1 - lie), lerp(-0.07, 0, lie));
      book.group.scale.setScalar(lerp(1, 1.18, lie));
      book.update(open, glow);

      const out = ease(1.9, 3, t);
      for (let i = 0; i < many; i++) {
        const inner = i % 3;
        const a = (i / many) * Math.PI * 2 * 3 + time * (0.1 - inner * 0.02) + t * (0.75 - inner * 0.12);
        const r = [1.35, 1.95, 2.7][inner] * lerp(1, 1.75, out);
        const size = [0.14, 0.18, 0.23][inner] * lerp(1, 0.8, out) * ease(0.35, 1.1, t - some(i) * 0.3);
        one.position.set(Math.sin(a) * r, 2.3 + Math.cos(a) * r * 0.62 + Math.sin(time * 0.6 + i) * 0.05 + out * 0.9, Math.cos(a * 1.3 + i) * 0.9 + Math.sin(a + inner) * 0.8 - out * 1.6);
        one.rotation.set(Math.sin(time * 0.3 + i * 2) * 0.5, Math.sin(time * 0.22 + i * 1.7) * 1.1 + t * 0.7, Math.sin(i) * 0.4);
        one.scale.setScalar(Math.max(0.0001, size));
        one.updateMatrix();
        for (const p of parts) p.setMatrixAt(i, one.matrix);
      }
      for (const p of parts) p.instanceMatrix.needsUpdate = true;

      const still = 1 - 0.85 * ease(0, 0.6, held);
      drift.uDrift.value += clamp(time - last, 0, 0.1) * still;
      last = time;
      drift.uRise.value = t * 0.22;
      petal.visible = t > 0.7;
      fog.density = lerp(0.012, 0.42, near ** 1.6);
      drift.uThick.value = lerp(0.012, 0.075, near);
      air.uHaze.value = near ** 0.7;
      court.visible = near < 0.97;
      for (const { material } of layers) material.opacity = 1 - ease(0.05, 0.75, near);
      pool.uDrop.value = 1 - near;

      eye.set(through([[0, -0.5], [0.9, -1.55], [1.75, 1.25], [2.7, 0.7], [3.4, 0], [4.2, 0]], t), through([[0, 2.45], [0.9, 2.1], [1.75, 2.62], [2.7, 2.75], [3.4, 2.7], [4.2, 2.55]], t), through([[0, 6.4], [0.9, 4.5], [1.75, 4.2], [2.7, 6.3], [3.4, 7.1], [4.2, 5.9]], t));
      to.set(0, through([[0, 2.36], [1.75, 2.34], [3, 2.42], [4.2, 2.2]], t), 0);
      eye.sub(to).multiplyScalar(1 + (slim - 1) * 0.55).add(to);
      to.y -= (slim - 1) * 0.15;
      camera.fov = lerp(36, 47, clamp(slim - 1));
      camera.updateProjectionMatrix();
      camera.position.copy(eye);
      camera.lookAt(to);
      camera.translateX(x * 0.22);
      camera.translateY(-y * 0.12);
      camera.lookAt(to);
      camera.updateMatrixWorld();
      dome.position.copy(camera.position);

      spot.copy(air.uSun.value).multiplyScalar(200).add(camera.position).project(camera);
      lens.sun = [(spot.x + 1) / 2, (spot.y + 1) / 2];
      lens.focus = camera.position.distanceTo(book.group.position) - 0.25;
      lens.soft = lerp(1.15, 0.85, 1 - near);
      lens.bloom = dark ? 0.5 : 0.34;
      lens.from = dark ? 0.7 : 1.05;
      lens.rays = (dark ? 0.55 : 0.42) * (1 - ease(0.3, 0.8, held));
      lens.colour = 1.08 + 0.2 * ease(0, 0.5, held);
      // Held, the day goes down, red and then out.
      const dusk = ease(0, 0.55, held);
      lens.tint.setRGB(1, lerp(1, 0.3, dusk), lerp(1, 0.32, dusk));
      lens.bright = (dark ? 1.12 : 1) * lerp(1, 0.55, dusk) * (1 - ease(0.42, 0.8, held));
      lens.vignette = lerp(0.12, 0.5, dusk) + (dark ? 0.2 : 0);
      lens.grain = 0.022;
      lens.sandy = 0;
      // What is to come shows through a little, behind the first words.
      lens.covered = (1 - 0.2 * ease(0, 0.3, t)) * (1 - ease(0.42, 1.02, t));
      lens.over.set(dark ? "#2b2070" : "#fffaf3");
      renderer.shadowMap.needsUpdate = true;
    },
    dispose() {
      clear(scene);
      water.dispose();
      room?.dispose();
      for (const t of Object.values(art).flat()) t?.dispose();
    },
  };
  return it;
}
