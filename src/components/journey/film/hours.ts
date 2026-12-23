import * as THREE from "three";
import { SHAPES } from "@/components/glass/DotNumber";
import { clear, curve, drawing, studio, type Pen } from "./kit";
import type { Moment } from "./garden";
import type { Lens } from "./stage";
import { between, BREAK, clamp, ease, lerp, some, through } from "./time";

/** What there is to learn, and what there is to learn it with. */
const FACTS: [figure: string, lines: string[]][] = [
  ["6,236", ["ayahs to learn"]],
  ["604", ["pages to keep"]],
  ["20", ["months, at", "a page a day"]],
  ["30", ["juz, after work", "and after dinner"]],
  ["1", ["of you"]],
];

type Dot = [number, number];
/** A shape turned on a wheel, whose outline can change. */
class Turned {
  geometry = new THREE.BufferGeometry();
  constructor(private many: number, private sides = 56) {
    const n = many * (sides + 1);
    this.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const faces: number[] = [];
    for (let i = 0; i < many - 1; i++)
      for (let j = 0; j < sides; j++) {
        const k = i * (sides + 1) + j;
        faces.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1);
      }
    this.geometry.setIndex(faces);
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3);
  }
  /** From its foot upwards, on the outside. */
  set(line: Dot[]) {
    const { position, normal, uv } = this.geometry.attributes;
    line.forEach(([r, y], i) => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(this.many - 1, i + 1)]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nr, ny] = [(b[1] - a[1]) / long, (a[0] - b[0]) / long];
      for (let j = 0; j <= this.sides; j++) {
        const turn = (j / this.sides) * Math.PI * 2;
        const [s, c, k] = [Math.sin(turn), Math.cos(turn), i * (this.sides + 1) + j];
        position.setXYZ(k, s * r, y, c * r);
        normal.setXYZ(k, s * nr, ny, c * nr);
        uv.setXY(k, (j / this.sides) * 4, y * 1.4 + r);
      }
    });
    for (const a of [position, normal, uv]) a.needsUpdate = true;
  }
}

const TALL = 1.3;
/** How wide the glass is at a height. */
const girth = (y: number) => {
  const u = clamp(Math.abs(y) / TALL);
  return 0.055 + 0.8 * (Math.sin(Math.min(1, u * 1.02) ** 0.82 * Math.PI * 0.66) / Math.sin(Math.PI * 0.5)) ** 1.55 * (u < 0.08 ? u / 0.08 : 1);
};

/** A pane of black glass, in the pieces it will break into, set out round the middle. */
function pane() {
  const places: number[] = [];
  const normals: number[] = [];
  const mids: number[] = [];
  const seeds: number[] = [];
  const spokes = 15;
  const rings = [0, 0.09, 0.24, 0.46, 0.78, 1.25, 2.3];
  const at = (i: number, j: number): Dot => {
    if (!j) return [0, 0];
    const k = i % spokes;
    const a = ((k + (some(k * 3 + j * 17) - 0.5) * 0.75 + (j % 2) * 0.35) / spokes) * Math.PI * 2;
    const r = rings[j] * (0.8 + some(k * 7 + j * 5) * 0.42);
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  const thick = 0.022;
  const piece = (p: Dot[], seed: number) => {
    const mid = p.reduce(([x, y], q) => [x + q[0] / p.length, y + q[1] / p.length] as Dot, [0, 0] as Dot);
    const put = (x: number, y: number, z: number, n: [number, number, number]) => {
      places.push(x, y, z);
      normals.push(...n);
      mids.push(mid[0], mid[1], 0);
      seeds.push(seed);
    };
    for (let i = 1; i < p.length - 1; i++)
      for (const [z, order, n] of [[thick / 2, [0, i, i + 1], 1], [-thick / 2, [0, i + 1, i], -1]] as const) for (const k of order) put(p[k][0], p[k][1], z, [0, 0, n]);
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const n: [number, number, number] = [(b[1] - a[1]) / long, -(b[0] - a[0]) / long, 0];
      const c: [number, number, number][] = [[...a, -thick / 2], [...b, -thick / 2], [...b, thick / 2], [...a, thick / 2]];
      for (const k of [0, 1, 2, 0, 2, 3]) put(...c[k], n);
    });
  };
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < spokes; i++) {
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      const seed = some(i * 13 + j * 29);
      if (!j) piece([a, d, c], seed);
      else if (seed > 0.45) {
        piece([a, d, c], seed);
        piece([a, c, b], some(seed * 91));
      } else piece([a, d, c, b], seed);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(places, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute("aMid", new THREE.Float32BufferAttribute(mids, 3));
  g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seeds, 1));
  return g;
}

/** A slab of glass with rough edges, w by h. */
function slab(w: number, h: number, seed: number, deep = 0.09) {
  const shape = new THREE.Shape();
  const corner: Dot[] = [[-1, -0.7], [-0.45, -1], [0.55, -0.92], [1, -0.55], [0.94, 0.62], [0.35, 1], [-0.62, 0.9], [-0.97, 0.35]];
  corner.forEach(([x, y], i) => {
    const p: Dot = [x * (0.88 + some(seed + i) * 0.22) * w * 0.5, y * (0.86 + some(seed + i + 40) * 0.26) * h * 0.5];
    shape[i ? "lineTo" : "moveTo"](...p);
  });
  const g = new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.022, bevelSegments: 2 });
  g.translate(0, 0, -deep / 2);
  return g;
}

/** A figure in the site's dots, with its words under it. */
function fact([figure, lines]: (typeof FACTS)[number]) {
  const [w, h] = [1024, 720];
  return drawing(w, h, (pen: Pen) => {
    pen.fillStyle = "#fff";
    const wide = [...figure].reduce((sum, c) => sum + SHAPES[c][0].length + 1, -1);
    const dot = Math.min(52, 900 / wide);
    let x = (w - wide * dot) / 2;
    for (const c of figure) {
      SHAPES[c].forEach((row, j) => [...row].forEach((on, i) => {
        if (on !== "#") return;
        pen.beginPath();
        pen.arc(x + (i + 0.5) * dot, 60 + (j + 0.5) * dot, dot * 0.43, 0, 7);
        pen.fill();
      }));
      x += (SHAPES[c][0].length + 1) * dot;
    }
    pen.font = `700 74px system-ui, -apple-system, "Segoe UI", sans-serif`;
    pen.textAlign = "center";
    lines.forEach((line, i) => pen.fillText(line, w / 2, 60 + dot * 7 + 100 + i * 82));
  });
}

/** The second act. The dark breaks like glass, and behind it is time, going by. */
export function hours(renderer: THREE.WebGLRenderer, grain: THREE.Texture, small: boolean) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.08, 80);
  scene.add(camera);

  const wall = { uGrain: { value: grain }, uTime: { value: 0 }, uDeep: { value: new THREE.Color() }, uCore: { value: new THREE.Color() }, uWarm: { value: new THREE.Color() }, uGo: { value: 0 } };
  const curtain = new THREE.Mesh(
    new THREE.PlaneGeometry(64, 36),
    new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: wall,
      vertexShader: `varying vec2 vOn; void main() { vOn = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
uniform sampler2D uGrain; uniform float uTime, uGo; uniform vec3 uDeep, uCore, uWarm; varying vec2 vOn;
void main() {
  float y = vOn.y * 0.004 + uGo * 0.03;
  float a = texture2D(uGrain, vec2(vOn.x * 0.028 + uTime * 0.0016, y)).r, b = texture2D(uGrain, vec2(vOn.x * 0.09 - uTime * 0.003, y * 1.7 + 0.3)).a, c = texture2D(uGrain, vec2(vOn.x * 0.31 + uTime * 0.004, y * 2.0 + 0.7)).a;
  float fold = smoothstep(0.32, 0.72, a) * 0.75 + smoothstep(0.4, 0.75, b) * 0.4; fold *= 0.62 + 0.5 * smoothstep(0.3, 0.7, c);
  float mid = exp(-pow(vOn.x * 0.085, 2.0)), low = smoothstep(-13.0, 6.0, vOn.y);
  vec3 col = mix(uDeep * 0.45, uCore, clamp(fold * (0.32 + 0.95 * mid), 0.0, 1.0));
  col = mix(col, uWarm * 1.35, pow(clamp(fold * mid * 1.05, 0.0, 1.0), 3.2) * 0.8);
  gl_FragColor = vec4(col * (0.16 + 0.95 * low), 1.0);
}`,
    }),
  );
  curtain.position.z = -13;
  curtain.renderOrder = -10;
  scene.add(curtain);

  // The hourglass.
  const clock = new THREE.Group();
  scene.add(clock);
  const brass = new THREE.MeshStandardMaterial({ color: "#f2b867", metalness: 1, roughness: 0.24 });
  const glass = new THREE.MeshPhysicalMaterial({ transmission: small ? 0 : 1, transparent: small, opacity: small ? 0.22 : 1, thickness: 0.16, roughness: 0.015, ior: 1.32, metalness: 0, envMapIntensity: 1.5, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.02 });
  const bulb = new Turned(61, 72);
  bulb.set(Array.from({ length: 61 }, (_, i) => {
    const y = lerp(-TALL, TALL, i / 60);
    return [girth(y), y];
  }));
  clock.add(new THREE.Mesh(bulb.geometry, glass));
  const sandy = grain.clone();
  sandy.needsUpdate = true;
  sandy.repeat.set(3, 3);
  const gold = new THREE.MeshStandardMaterial({ color: "#ffc862", roughness: 0.85, bumpMap: sandy, bumpScale: 5, emissive: "#ff9a24", emissiveIntensity: 0.42, side: THREE.DoubleSide });
  const [above, below] = [new Turned(20, 48), new Turned(20, 48)];
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.012, 1, 10).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb84f").multiplyScalar(2.2) }));
  clock.add(new THREE.Mesh(above.geometry, gold), new THREE.Mesh(below.geometry, gold), stream);
  // Its frame: an eight-pointed plate above and below, and eight turned pillars.
  const plate = new THREE.Shape();
  for (let i = 0; i < 16; i++) plate[i ? "lineTo" : "moveTo"](Math.cos((i / 8) * Math.PI) * (i % 2 ? 1.06 : 1.32), Math.sin((i / 8) * Math.PI) * (i % 2 ? 1.06 : 1.32));
  const disc = new THREE.ExtrudeGeometry(plate, { depth: 0.09, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 4 }).rotateX(Math.PI / 2);
  const mould = (r: number, tube: number, y: number) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 14, 72).rotateX(Math.PI / 2), brass);
    ring.position.y = y;
    clock.add(ring);
  };
  for (const way of [-1, 1]) {
    const cap = new THREE.Mesh(disc, brass);
    cap.position.y = way * (TALL + 0.13) + 0.045;
    clock.add(cap);
    mould(girth(TALL) + 0.03, 0.055, way * TALL);
    mould(0.72, 0.03, way * (TALL + 0.2));
    const knob = new THREE.Mesh(new THREE.LatheGeometry(curve([[0.62, 0], [0.5, 0.06], [0.3, 0.1], [0.12, 0.2], [0.17, 0.3], [0.1, 0.4], [0, 0.5]], 30), 40), brass);
    knob.position.y = way * (TALL + 0.17);
    knob.scale.y = way;
    if (way < 0) knob.material = Object.assign(brass.clone(), { side: THREE.BackSide });
    clock.add(knob);
  }
  mould(0.085, 0.03, 0);
  const pillar = new THREE.LatheGeometry(curve([[0.07, -1.34], [0.045, -1.2], [0.075, -1.08], [0.03, -0.96], [0.036, -0.5], [0.062, -0.12], [0.04, 0], [0.062, 0.12], [0.036, 0.5], [0.03, 0.96], [0.075, 1.08], [0.045, 1.2], [0.07, 1.34]], 80), 18);
  const pillars = new THREE.InstancedMesh(pillar, brass, 8);
  const put = new THREE.Matrix4();
  for (let i = 0; i < 8; i++) pillars.setMatrixAt(i, put.makeTranslation(Math.cos((i / 4) * Math.PI) * 1.1, 0, Math.sin((i / 4) * Math.PI) * 1.1));
  clock.add(pillars);

  // The glass that comes up past you, some of it with a figure in it.
  const clearGlass = new THREE.MeshPhysicalMaterial({ transmission: small ? 0 : 1, transparent: small, opacity: small ? 0.26 : 1, color: "#fff2ee", thickness: 0.55, roughness: 0.13, ior: 1.46, envMapIntensity: 2.1, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.05, emissive: "#ffb9a6", emissiveIntensity: 0.075 });
  const slabs = FACTS.map((f, i) => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(slab(2.75, 1.95, i * 11 + 3), clearGlass));
    const words = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 1.44), new THREE.MeshBasicMaterial({ map: fact(f), transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(1.5, 1.45, 1.4) }));
    words.position.z = 0.085;
    words.renderOrder = 5;
    group.add(words);
    scene.add(group);
    return group;
  });
  const bits = Array.from({ length: small ? 7 : 15 }, (_, i) => {
    const k = 0.24 + some(i * 5) * 0.55;
    const mesh = new THREE.Mesh(slab(k, k * (0.6 + some(i) * 0.7), i * 7 + 90, 0.05), clearGlass);
    scene.add(mesh);
    return { mesh, x: (some(i + 3) - 0.5) * 9, z: -2.5 + some(i + 8) * 6.4, at: 4.7 + some(i + 14) * 2.6, spin: some(i + 20) * 4 - 2 };
  });

  // Dust in the light.
  const motes = new THREE.BufferGeometry();
  motes.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 260 * 3 }, (_, i) => (some(i * 1.7) - 0.5) * [13, 9, 9][i % 3]), 3));
  const dust = new THREE.Points(
    motes,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: wall.uTime, uWarm: wall.uWarm, uPix: { value: 1 }, uGo: wall.uGo },
      vertexShader: `uniform float uTime, uPix, uGo; varying float vK; void main() { vec3 p = position; float k = fract(p.x * 7.3 + p.y * 3.1); p.y = mod(p.y + uTime * (0.05 + k * 0.08) + uGo * 1.6 + 4.5, 9.0) - 4.5; p.x += sin(uTime * 0.3 + k * 40.0) * 0.2; vec4 at = modelViewMatrix * vec4(p, 1.0); vK = 0.3 + 0.7 * k; gl_Position = projectionMatrix * at; gl_PointSize = (0.012 + 0.02 * k) * uPix / -at.z; }`,
      fragmentShader: `uniform vec3 uWarm; varying float vK; void main() { float r = length(gl_PointCoord * 2.0 - 1.0); gl_FragColor = vec4(uWarm * smoothstep(1.0, 0.2, r) * vK * 0.9, 1.0); }`,
    }),
  );
  scene.add(dust);

  // The dark, which is glass.
  const burst = { uBurst: { value: 0 }, uCrack: { value: 0 }, uCore: wall.uCore, uWarm: wall.uWarm };
  const black = new THREE.Mesh(
    pane(),
    new THREE.ShaderMaterial({
      uniforms: burst,
      vertexShader: /* glsl */ `
attribute vec3 aMid; attribute float aSeed; uniform float uBurst, uCrack; varying vec3 vN, vD; varying float vHot;
vec3 turn(vec3 p, vec3 a, float t) { float c = cos(t), s = sin(t); return p * c + cross(a, p) * s + a * dot(a, p) * (1.0 - c); }
void main() {
  float far = length(aMid.xy), b = max(0.0, uBurst * 1.5 - far * 0.14), k = smoothstep(far * 0.55, far * 0.55 + 0.25, uCrack * 1.6);
  vec3 a = normalize(vec3(sin(aSeed * 70.0), cos(aSeed * 41.0), sin(aSeed * 23.0) * 0.6));
  vec3 p = position - aMid; p.xy *= 1.0 - k * (0.012 + 0.02 * aSeed) / (0.35 + far);
  p = turn(p, a, b * (2.0 + aSeed * 5.0) + k * (aSeed - 0.5) * 0.05); vec3 n = turn(normal, a, b * (2.0 + aSeed * 5.0) + k * (aSeed - 0.5) * 0.05);
  vec3 at = aMid + p;
  at.xy += normalize(aMid.xy + 1e-4) * b * (0.9 + aSeed * 1.3); at.y -= b * b * 1.5; at.z += b * (aSeed * 2.1 - 0.7);
  vec4 v = modelViewMatrix * vec4(at, 1.0); vN = normalize(normalMatrix * n); vD = normalize(-v.xyz); vHot = k;
  gl_Position = projectionMatrix * v;
}`,
      fragmentShader: /* glsl */ `
uniform vec3 uCore, uWarm; varying vec3 vN, vD; varying float vHot;
void main() {
  vec3 n = normalize(vN); float f = 1.0 - abs(dot(n, vD));
  vec3 r = reflect(-vD, n);
  vec3 c = uCore * pow(f, 3.0) * 0.9 + uWarm * smoothstep(0.86, 1.0, r.y * 0.8 + r.x * 0.5) * 0.9 * vHot;
  c += mix(uCore, uWarm, 0.6) * smoothstep(0.55, 1.0, f) * vHot * 1.6;
  gl_FragColor = vec4(c + vec3(0.004, 0.001, 0.004), 1.0);
}`,
    }),
  );
  black.position.z = -2;
  black.frustumCulled = false;
  camera.add(black);

  const lamp = new THREE.DirectionalLight("#ffe6c4", 2.4);
  lamp.position.set(-4, 5, 5);
  const rim = new THREE.DirectionalLight("#ff5a5a", 5);
  rim.position.set(3, 2, -6);
  const inner = new THREE.PointLight("#ffc060", 5, 5, 1.8);
  inner.position.y = -0.5;
  clock.add(inner);
  scene.add(lamp, rim);
  const room = studio(renderer, "#5a0f2c", "#e23a48", "#1c0212", [
    [0, 9, 4, 9, 2.4, "#ffe2cc", 6],
    [-9, 2, 3, 1.5, 12, "#ffd0b8", 9],
    [9, 1, 2, 1.1, 12, "#ff7a5c", 9],
    [4, -3, 9, 3, 1.4, "#ffb48a", 3],
    [0, 1, -11, 7, 9, "#ff5a4c", 3.2],
  ]);
  scene.environment = room.texture;
  const [eye, to] = [new THREE.Vector3(), new THREE.Vector3()];
  let sand = -1;

  return {
    scene,
    camera,
    theme(dark: boolean, creme: boolean) {
      wall.uDeep.value.set(dark ? "#22021f" : creme ? "#3c0a10" : "#34051f");
      wall.uCore.value.set(dark ? "#c41c47" : creme ? "#e2412a" : "#e42a48");
      wall.uWarm.value.set(creme ? "#ffb067" : "#ff8d5e");
    },
    update({ t, time, share, x, y, slim, dark }: Moment, lens: Lens) {
      wall.uTime.value = time;
      wall.uGo.value = t;
      const gone = clamp((t - BREAK) / 0.66);
      burst.uBurst.value = gone;
      burst.uCrack.value = t < BREAK + 0.02 ? ease(0.8, 1, Math.max(share, t < BREAK ? 0 : 1)) : 1;
      black.visible = gone < 1;

      // The sand runs with the scroll, and never quite runs out.
      const run = clamp(0.1 + ease(4.4, 7.3, t) * 0.74);
      if (Math.abs(run - sand) > 0.0008) {
        sand = run;
        const rim_ = (h: number) => Math.max(0.012, girth(h) - 0.028);
        const [top, floor] = [lerp(TALL * 0.8, 0.14, run), -TALL * 0.96];
        const dip = 0.2 * (1 - run * 0.4);
        above.set(Array.from({ length: 20 }, (_, i): Dot => (i < 14 ? [rim_(lerp(0.02, top, i / 13)), lerp(0.02, top, i / 13)] : [rim_(top) * (1 - (i - 13) / 6), top - dip * ((i - 13) / 6) ** 1.6])));
        const level = lerp(floor + 0.03, -TALL * 0.42, run);
        const peak = Math.min(-0.16, level + 0.42);
        below.set(Array.from({ length: 20 }, (_, i): Dot => (i < 10 ? [rim_(lerp(floor, level, i / 9)), lerp(floor, level, i / 9)] : [rim_(level) * (1 - (i - 9) / 10), lerp(level, peak, ((i - 9) / 10) ** 1.15)])));
        stream.scale.y = -peak + 0.02;
      }
      stream.scale.x = stream.scale.z = 1 + Math.sin(time * 21) * 0.12;
      clock.rotation.set(0.05, t * 0.85 + time * 0.06, through([[4.2, 0.2], [5, -0.1], [6.2, 0.06], [7.4, 0]], t));
      clock.position.set(through([[4.2, 0.9], [4.7, 1.25], [5.3, 0], [7.4, 0]], t) / slim, Math.sin(time * 0.6) * 0.03, 0);

      slabs.forEach((s, i) => {
        const at = t - (5.62 + i * 0.33);
        const side = i % 2 ? 1 : -1;
        s.visible = Math.abs(at) < 0.95;
        s.position.set((side * 1.22) / slim ** 1.5 + at * side * 0.25, at * 4.7 + Math.sin(time * 0.5 + i) * 0.03, 1.9 + (i % 3) * 0.2);
        s.rotation.set(-at * 0.42 + Math.sin(time * 0.4 + i * 2) * 0.03, -side * 0.24 + Math.sin(time * 0.33 + i) * 0.05, side * -0.09 + at * side * 0.2);
        s.scale.setScalar(lerp(1, 0.8, clamp(slim - 1)));
      });
      for (const b of bits) {
        const at = t - b.at;
        b.mesh.position.set(b.x / slim ** 0.6, at * (3 + b.z * 0.7), b.z);
        b.mesh.rotation.set(at * b.spin + time * 0.1, at * 1.6 + time * 0.13 * b.spin, b.spin);
        b.mesh.visible = Math.abs(b.mesh.position.y) < 4.5;
      }

      eye.set(through([[4.2, 0], [5, -0.4], [6.2, 0.5], [6.9, 0.1], [7.4, 0]], t), through([[4.2, 0.2], [5.4, 0.1], [6.7, 0.25], [7.4, -0.5]], t), through([[4.2, 6.2], [4.9, 7.2], [6.5, 6.9], [6.95, 5], [7.4, 1.25]], t));
      to.set(0, through([[4.2, 0], [6.7, 0], [7.4, -0.72]], t), 0);
      eye.z = lerp(eye.z, eye.z * (1 + (slim - 1) * 0.36), 1 - ease(6.8, 7.3, t));
      camera.fov = lerp(34, 44, clamp(slim - 1));
      camera.updateProjectionMatrix();
      camera.position.copy(eye);
      camera.position.x += x * 0.3;
      camera.position.y -= y * 0.18;
      camera.lookAt(to);
      camera.updateMatrixWorld();
      (dust.material as THREE.ShaderMaterial).uniforms.uPix.value = renderer.getDrawingBufferSize(size).y * 1.6;

      lens.sun = [0.5, 0.92];
      lens.focus = lerp(2, lerp(camera.position.z - 0.6, camera.position.z - 2, between(5.1, 5.5, 6.9, 7.1, t)), ease(0.1, 0.7, gone));
      lens.soft = lerp(0.2, 1.25, ease(0.2, 0.8, gone));
      lens.bloom = 0.42;
      lens.from = 1.05;
      lens.rays = 0.26;
      lens.colour = 1.06;
      lens.tint.setRGB(1, 1, 1);
      lens.bright = dark ? 0.9 : 1;
      lens.vignette = 0.62;
      lens.grain = 0.05;
      lens.sandy = 1;
      lens.covered = ease(7.02, 7.36, t);
      lens.over.set("#e99a3f");
    },
    dispose() {
      clear(scene);
      room.dispose();
    },
  };
}

const size = new THREE.Vector2();
