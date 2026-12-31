import * as THREE from "three";
import { drawing, star, studio } from "@/components/journey/film/kit";
import { ease, lerp, some } from "@/components/journey/film/time";
import { clear, depths, drawn, GRID, picture, VERTEX, view, WIDE, type Drawn } from "./view";

/*
 * The water court of the palace. Each voice is a lantern on the pool, and the
 * one that is chosen comes near. The court is a picture with depth, as view.ts
 * tells; the water is not. It is worked out as it moves: the voice, the
 * lanterns and the hand of the reader all make rings on it, and it shows the
 * court over it upside down.
 */

/** Where the pictures were taken from: tools/palace/court.ts. */
const EYE = new THREE.Vector3(0, 2.7, 13);
const LOOK = new THREE.Vector3(0, 3.1, 0);
const FOV = 50;
const { tan: TAN, sheet } = view(EYE, LOOK, FOV);
/** Half the width of the pool, where it ends, and where the page stops working it out. */
const [HALF, END, NEAR] = [5.6, -9, 11];
const [LONG, CELLS] = [NEAR - END, [168, 300]];
/** How many rings stay on the water, how near the first is and how far apart they are. */
export const RINGS = 7;
const DROPS = 12;
const GOLD = "#c98f3f";
/** How far a face that floats is turned to the middle of the window. */
const clampTurn = (x: number) => Math.max(-0.5, Math.min(0.5, -x));

/** As VERTEX, and where in the court it is. */
const PLACED = `varying vec2 v; varying vec3 w; void main() { v = uv; vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`;
const FAR = `varying vec2 v; uniform sampler2D map; uniform float time, night;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 c = texture2D(map, v).rgb;
  float star = smoothstep(0.1, 0.3, dot(c - texture2D(map, v, 4.0).rgb, vec3(0.33))) * night * smoothstep(0.62, 0.7, v.y) * step(0.075, abs(v.x - 0.83));
  gl_FragColor = vec4(c * (1.0 + star * 0.9 * sin(time * 2.2 + hash(floor(v * 90.0)) * 40.0)), 1.0);
}`;
const STONE = `varying vec2 v; varying vec3 w; uniform sampler2D map, masks; uniform float night, time, under;
void main() {
  // From under the water only what stands over it is seen.
  if (under > 0.5 && w.y < 0.3) discard;
  // The water that comes down the stair.
  float fall = smoothstep(0.018, 0.012, abs(v.x - 0.5)) * smoothstep(0.334, 0.342, v.y) * smoothstep(0.41, 0.402, v.y);
  float a = fract(time * 0.9), b = fract(a + 0.5);
  vec3 c = mix(texture2D(map, v + vec2(0.0, 0.014 * (a - 0.5) * fall)).rgb, texture2D(map, v + vec2(0.0, 0.014 * (b - 0.5) * fall)).rgb, abs(a - 0.5) * 2.0);
  gl_FragColor = vec4(c, mix(texture2D(masks, v).r, texture2D(masks, v).g, night));
}`;
/** The height of the water, and what it was a moment ago. */
const MOVES = `varying vec2 v; uniform sampler2D was; uniform vec4 drops[${DROPS}];
void main() {
  vec2 cell = vec2(1.0 / ${CELLS[0]}.0, 1.0 / ${CELLS[1]}.0);
  vec2 h = texture2D(was, v).rg;
  float round = texture2D(was, v + vec2(cell.x, 0.0)).r + texture2D(was, v - vec2(cell.x, 0.0)).r + texture2D(was, v + vec2(0.0, cell.y)).r + texture2D(was, v - vec2(0.0, cell.y)).r;
  float next = (2.0 * h.r - h.g + 0.2 * (round - 4.0 * h.r)) * 0.991;
  vec2 at = (v - 0.5) * vec2(${HALF * 2}.0, ${LONG}.0);
  for (int i = 0; i < ${DROPS}; i++) {
    float far = length(at - drops[i].xy) / max(drops[i].z, 0.01);
    next += drops[i].w * exp(-far * far);
  }
  gl_FragColor = vec4(clamp(next, -1.0, 1.0), h.r, 0.0, 1.0);
}`.replace(`${HALF * 2}.0`, (HALF * 2).toFixed(1));
const WATER = `varying vec3 w; uniform sampler2D high, over; uniform vec2 size; uniform float time, night, kept, level; uniform vec3 lamp, eye;
float height(vec2 p) { return texture2D(high, p).r; }
void main() {
  vec2 q = vec2(w.x / ${(HALF * 2).toFixed(1)} + 0.5, 0.5 - (w.z - ${((NEAR + END) / 2).toFixed(1)}) / ${LONG.toFixed(1)});
  vec2 cell = vec2(1.0 / ${CELLS[0]}.0, 1.0 / ${CELLS[1]}.0);
  vec2 lean = vec2(height(q + vec2(cell.x, 0.0)) - height(q - vec2(cell.x, 0.0)), height(q - vec2(0.0, cell.y)) - height(q + vec2(0.0, cell.y))) * 2.2;
  lean /= 1.0 + length(lean) * 2.5;
  // The air is never quite still.
  lean += vec2(sin(w.x * 5.1 + w.z * 2.3 + time * 0.9) + sin(w.x * -3.7 + w.z * 6.1 - time * 1.2), sin(w.z * 7.3 - w.x * 1.7 + time * 1.1) + sin(w.z * 4.1 + w.x * 3.3 - time * 0.7)) * 0.009;
  vec3 look = eye - w;
  float far = length(look);
  vec3 n = normalize(vec3(-lean.x, 1.0, -lean.y));
  float face = max(dot(look / far, n), 0.0);
  vec2 at = gl_FragCoord.xy / size;
  vec3 mirror = texture2D(over, vec2(at.x, 1.0 - at.y) + vec2(-lean.x, lean.y) * vec2(0.07, 0.17) / (0.7 + far * 0.05)).rgb;
  vec3 deep = mix(vec3(0.055, 0.29, 0.30), vec3(0.016, 0.075, 0.125), night);
  // The tiles of the floor, dimly, and the light that dances on them.
  vec2 floor_ = (w.xz + lean * 1.6) * 1.4;
  vec2 line = smoothstep(0.46, 0.5, abs(fract(floor_) - 0.5));
  deep *= 1.0 - 0.2 * max(line.x, line.y) * smoothstep(12.0, 4.0, far);
  deep += vec3(0.10, 0.17, 0.14) * smoothstep(0.01, 0.14, dot(lean, vec2(0.7, -0.5))) * mix(1.0, 0.35, night);
  float show = mix(0.3, mix(0.84, 0.92, night), pow(1.0 - face, 1.7));
  vec3 c = mix(deep, mirror * mix(0.95, 1.0, night), show);
  // A glint where the water leans to the light.
  vec3 sun = normalize(mix(vec3(-0.75, 0.5, -0.62), vec3(0.55, 0.62, -0.8), night));
  c += mix(vec3(1.0, 0.86, 0.66), vec3(0.72, 0.82, 1.0), night) * pow(max(dot(reflect(-look / far, n), sun), 0.0), 90.0) * 0.75;
  // The lantern lights the water round it, and what was heard stays on it.
  float r = length(w.xz - lamp.xz);
  vec3 gold = vec3(1.0, 0.76, 0.40);
  c += gold * lamp.y * exp(-r * 1.5) * mix(0.10 + 0.16 * level, 0.18 + 0.40 * level, night);
  float rings = 0.0;
  for (int i = 0; i < ${RINGS}; i++) {
    float on = clamp(kept - float(i), 0.0, 1.0);
    float away = abs(r + lean.x * 0.5 - (0.98 + float(i) * 0.4) * mix(0.8, 1.0, on));
    rings += on * (smoothstep(0.042, 0.014, away) + 0.4 * smoothstep(0.17, 0.0, away)) * (1.0 - float(i) * 0.07);
  }
  c = mix(c, mix(vec3(1.0, 0.72, 0.24), vec3(1.0, 0.84, 0.50), night), min(rings, 1.0) * lamp.y * 0.92);
  // The rim, with its corners cut.
  float side = abs(w.x);
  float in_ = min(min(${(HALF - 0.13).toFixed(2)} - side, w.z - ${(END + 0.12).toFixed(2)}), (${(HALF - END - 2.2 - 0.18).toFixed(2)} - side + w.z) * 0.707);
  c *= 0.62 + 0.38 * smoothstep(0.0, 0.5, in_);
  gl_FragColor = vec4(c, smoothstep(0.0, 0.05, in_) * smoothstep(0.32, 0.62, length((w.xz - vec2(0.0, ${END.toFixed(1)})) / vec2(1.5, 1.0))));
}`;

/** The pierced side of a lantern. Light is what comes through it. */
const pierced = () =>
  drawing(512, 256, (pen) => {
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, 512, 256);
    for (let side = 0; side < 8; side++) {
      const x = side * 64 + 32;
      const g = pen.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, "#a8501a");
      g.addColorStop(0.55, "#ffbf62");
      g.addColorStop(1, "#ffe6b0");
      pen.fillStyle = g;
      // A pointed window in each, with a lattice of stars.
      pen.beginPath();
      pen.moveTo(x - 22, 244);
      pen.lineTo(x - 22, 74);
      pen.quadraticCurveTo(x - 20, 34, x, 14);
      pen.quadraticCurveTo(x + 20, 34, x + 22, 74);
      pen.lineTo(x + 22, 244);
      pen.fill();
      pen.save();
      pen.clip();
      pen.strokeStyle = "#1a0a04";
      pen.lineWidth = 2.6;
      for (let k = 0; k < 5; k++) {
        star(pen, x, 62 + k * 42, 21);
        pen.stroke();
        star(pen, x, 62 + k * 42, 8);
        pen.stroke();
      }
      pen.restore();
    }
  });

/** The glazed roof of one, with gold down its ribs. */
const glazed = () =>
  drawing(512, 128, (pen) => {
    const g = pen.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, "#062f36");
    g.addColorStop(1, "#0d5a60");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 512, 128);
    for (let y = 0; y < 10; y++)
      for (let x = 0; x < 33; x++) {
        pen.fillStyle = `rgba(${some(x * 7 + y) > 0.5 ? "120,215,205" : "0,20,26"},${0.05 + some(x + y * 31) * 0.14})`;
        pen.fillRect(x * 16 - (y % 2) * 8, y * 13, 15, 12);
      }
    pen.fillStyle = "#e0ad58";
    for (let i = 0; i < 9; i++) pen.fillRect(i * 64 - 3, 0, 6, 128);
    pen.fillRect(0, 110, 512, 7);
  });

export interface CourtCast {
  /** How many voices there are. The first is chosen. */
  many: number;
  /** The site's Arabic lettering, and what goes round the chosen lantern: the ayah, and what is said of it. */
  family: string;
  ayah: string;
  said: string[];
  /** Told where the face of each voice floats in the window, how large it is and how much of it is there. */
  face: (voice: number, x: number, y: number, size: number, on: number, turn: number) => void;
  /** The same for what plays it. */
  orb: (x: number, y: number, size: number, on: number) => void;
}

/** Lettering that goes round, `times` times, with a star between. */
const round = (text: string[], font: (size: number) => string, w: number, h: number, times: number, rtl: boolean) => {
  const map = drawn(w, h, (pen) => {
    const all = Array.from({ length: times }, () => text).flat();
    const room = w / all.length;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.direction = rtl ? "rtl" : "ltr";
    pen.lineJoin = "round";
    all.forEach((t, i) => {
      let size = h * (rtl ? 0.62 : 0.72);
      pen.font = font(size);
      size *= Math.min(1, (room - h) / pen.measureText(t).width);
      pen.font = font(size);
      const x = (i + 0.5) * room;
      const gold = pen.createLinearGradient(0, h * 0.15, 0, h * 0.85);
      gold.addColorStop(0, "#fff6dc");
      gold.addColorStop(0.55, "#ffd98f");
      gold.addColorStop(1, "#f0a848");
      pen.strokeStyle = "rgba(30,10,24,.8)";
      pen.lineWidth = h * 0.09;
      pen.strokeText(t, x, h * 0.52);
      pen.fillStyle = gold;
      pen.fillText(t, x, h * 0.52);
      for (const edge of i ? [i * room] : [0, w]) {
        star(pen, edge, h / 2, h * 0.17);
        pen.stroke();
        pen.fill();
      }
    });
  });
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
};

export async function court(canvas: HTMLCanvasElement, cast: CourtCast) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.autoClear = true;
  const ratio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5);
  const [masks, depth] = await Promise.all([picture("court/masks"), depths("court"), document.fonts.load(`100px ${cast.family}`, cast.ayah).catch(() => [])]);

  const scene = new THREE.Scene();
  const [camera, below] = [new THREE.PerspectiveCamera(FOV, WIDE, 0.1, 400), new THREE.PerspectiveCamera(FOV, WIDE, 0.1, 400)];
  const shared = { time: { value: 0 }, night: { value: 0 }, under: { value: 0 }, masks: { value: masks } };
  const layer = (order: number, geometry: THREE.BufferGeometry, vertexShader: string, fragmentShader: string) => {
    const map: THREE.IUniform = { value: null };
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { map, ...shared }, transparent: order > 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return map;
  };
  // The clouds begin at the wall behind the arches, and the sky is far off.
  const far = layer(0, sheet(25, 60, (_, __, v) => lerp(29, 86, ease(0.415, 0.45, v)), -0.1, 1.25, -0.2, 1.2), VERTEX, FAR);
  const stone = layer(1, sheet(...GRID, depth(0)), PLACED, STONE);

  // The water. Its height is kept in a picture that is drawn from itself.
  const gl = renderer.getContext();
  const able = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
  const pool = () => new THREE.WebGLRenderTarget(CELLS[0], CELLS[1], { type: THREE.HalfFloatType, depthBuffer: false });
  let [now_, next_] = [pool(), pool()];
  const drops = Array.from({ length: DROPS }, () => new THREE.Vector4(0, 0, 1, 0));
  const queue: [x: number, z: number, wide: number, much: number][] = [];
  const moves = new THREE.ShaderMaterial({ vertexShader: `varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`, fragmentShader: MOVES, uniforms: { was: { value: null }, drops: { value: drops } }, depthTest: false, depthWrite: false });
  const tank = new THREE.Scene();
  const whole = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), moves);
  whole.frustumCulled = false;
  tank.add(whole);
  const mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType });
  const wet = {
    high: { value: now_.texture }, over: { value: mirror.texture }, size: { value: new THREE.Vector2(1, 1) },
    kept: { value: 0 }, level: { value: 0 }, lamp: { value: new THREE.Vector3() }, eye: { value: new THREE.Vector3() }, time: shared.time, night: shared.night,
  };
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF * 2, LONG).rotateX(-Math.PI / 2).translate(0, 0, (NEAR + END) / 2),
    new THREE.ShaderMaterial({ vertexShader: PLACED, fragmentShader: WATER, uniforms: wet, transparent: true, depthTest: false, depthWrite: false }),
  );
  water.renderOrder = 2;
  scene.add(water);
  const drop = (x: number, z: number, wide: number, much: number) => {
    // The picture of the water is measured from its middle, with what is far at its top.
    if (able && queue.length < DROPS * 3) queue.push([x, (NEAR + END) / 2 - z, wide, much]);
  };

  // The lanterns, all of the same parts.
  const glow = drawn(128, 128, (pen) => {
    const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,214,140,.9)");
    g.addColorStop(0.35, "rgba(255,178,90,.3)");
    g.addColorStop(1, "rgba(255,160,70,0)");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 128, 128);
  });
  const brass = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.38, metalness: 0.9, transparent: true });
  const glaze = new THREE.MeshStandardMaterial({ map: glazed(), roughness: 0.34, metalness: 0.35, transparent: true });
  const panes = pierced();
  const eight = Math.PI / 8;
  const lathe = (points: [number, number][]) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 8).rotateY(eight);
  const tray = lathe([[0, -0.05], [0.4, -0.05], [0.5, 0.05], [0.52, 0.1], [0.46, 0.1], [0.34, 0.07], [0, 0.07]]);
  const body = new THREE.CylinderGeometry(0.26, 0.31, 0.62, 8, 1, true).rotateY(eight).translate(0, 0.4, 0);
  const collar = lathe([[0.31, 0.09], [0.36, 0.09], [0.36, 0.13], [0.31, 0.15]]);
  const brim = lathe([[0.25, 0.69], [0.38, 0.7], [0.37, 0.75], [0.27, 0.79]]);
  const roof = new THREE.LatheGeometry([[0.27, 0.78], [0.3, 0.87], [0.28, 0.97], [0.19, 1.08], [0.08, 1.17], [0.03, 1.25]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
  const finial = new THREE.LatheGeometry([[0.03, 1.22], [0.055, 1.27], [0.02, 1.31], [0.035, 1.35], [0, 1.45]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
  const posts = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + eight;
    const from = new THREE.Vector3(Math.sin(a) * 0.315, 0.1, Math.cos(a) * 0.315);
    return new THREE.TubeGeometry(new THREE.LineCurve3(from, new THREE.Vector3(Math.sin(a) * 0.265, 0.71, Math.cos(a) * 0.265)), 1, 0.018, 5);
  });
  const lamps = Array.from({ length: cast.many }, () => {
    const group = new THREE.Group();
    const light = new THREE.MeshStandardMaterial({ color: "#2a1408", roughness: 0.4, metalness: 0.5, emissive: "#ffffff", emissiveMap: panes, transparent: true });
    for (const [g, m] of [[tray, brass], [body, light], [collar, brass], [brim, brass], [roof, glaze], [finial, brass], ...posts.map((p) => [p, brass])] as [THREE.BufferGeometry, THREE.Material][]) {
      const part = new THREE.Mesh(g, m);
      // As in the hall: what is not see-through would be drawn before the court.
      part.renderOrder = 4;
      group.add(part);
    }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    halo.position.y = 0.42;
    halo.renderOrder = 5;
    group.add(halo);
    scene.add(group);
    return { group, light, halo, at: new THREE.Vector3(), lit: 0 };
  });

  // What is said goes round the lantern that is heard: before it, and dimmer behind it.
  const [long, tallness] = small ? [2048, 104] : [4096, 208];
  const halos = new THREE.Group();
  scene.add(halos);
  const bands = [
    { map: round([cast.ayah], (s) => `${s}px ${cast.family}`, long, tallness, 2, true), r: 1.0, y: 1.02, high: 0.31, speed: 0.16, lean: 0.16 },
    { map: round(cast.said, (s) => `700 ${s}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`, long, tallness, 2, false), r: 1.2, y: 0.4, high: 0.32, speed: -0.22, lean: -0.1 },
  ].map(({ map, r, y, high: tall, speed, lean }) => {
    const [tilt, spin] = [new THREE.Group(), new THREE.Group()];
    tilt.position.y = y;
    tilt.rotation.set(0.1, 0, lean);
    halos.add(tilt.add(spin));
    const skin = new THREE.CylinderGeometry(r, r, tall, 96, 1, true);
    const skins = [THREE.FrontSide, THREE.BackSide].map((side) => {
      const m = new THREE.MeshBasicMaterial({ map, side, transparent: true, depthWrite: false, toneMapped: false });
      const mesh = new THREE.Mesh(skin, m);
      mesh.renderOrder = side === THREE.BackSide ? 3.5 : 6;
      spin.add(mesh);
      return m;
    });
    return { spin, skins, speed, map };
  });

  // A few petals from the roses.
  const many = small ? 18 : 34;
  const leaf = new THREE.CircleGeometry(0.085, 9).scale(1, 0.72, 1).rotateX(-Math.PI / 2);
  for (let i = 0, p = leaf.attributes.position; i < p.count; i++) p.setY(i, 0.012 + (p.getX(i) ** 2 + p.getZ(i) ** 2) * 5);
  leaf.computeVertexNormals();
  const petals = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6, side: THREE.DoubleSide, transparent: true, depthWrite: false }), many);
  petals.renderOrder = 3;
  petals.frustumCulled = false;
  for (let i = 0; i < many; i++) petals.setColorAt(i, new THREE.Color("#f3a3b8").lerp(new THREE.Color("#ffe0e4"), some(i * 5.3)));
  scene.add(petals);

  const sun = new THREE.DirectionalLight("#ffd9ae", 2);
  sun.position.set(-8, 6, 5);
  const sky = new THREE.HemisphereLight("#fff1e2", "#5f8f8c", 1);
  scene.add(sun, sky);
  const room = studio(renderer, "#b9b2d8", "#ffd6b0", "#3f7f80", [[-6, 5, 7, 5, 5, "#ffe6c0", 6], [7, 3, 5, 3, 7, "#ffd9b0", 3]]);
  scene.environment = room.texture;

  let kept: THREE.Texture[] = [];
  let [asked, tall, wide, high] = [0, false, 1, 1];
  let [sel, rings, level, owed, begun, trail] = [0, 0, 0, 0, false, 0];
  let settled = false;
  let heard: (() => number) | null = null;
  const sway = { x: 0, y: 0 };
  const [spot, foot, gone, ray, turn, one] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Raycaster(), new THREE.Matrix4(), new THREE.Vector3(1, 1, 1)];
  const flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const last = new THREE.Vector2(99, 99);
  const spin = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);

  /** One moment of the water. */
  const step = () => {
    drops.forEach((d) => {
      const got = queue.shift();
      if (got) d.set(...got);
      else d.w = 0;
    });
    moves.uniforms.was.value = now_.texture;
    renderer.setRenderTarget(next_);
    renderer.render(tank, camera);
    renderer.setRenderTarget(null);
    [now_, next_] = [next_, now_];
    wet.high.value = now_.texture;
  };

  const it = {
    choose(voice: number) {
      if (voice === sel) return;
      sel = voice;
      settled = false;
    },
    /** What tells how loud the voice is now, from 0 to 1. */
    hear(ask: (() => number) | null) {
      heard = ask;
    },
    /** How many times the ayah has been heard, each of which stays as a ring. */
    keep(times: number) {
      rings = Math.min(RINGS, times);
      settled = false;
    },
    /** The hand of the reader on the water. */
    touch(x: number, y: number) {
      ray.setFromCamera(new THREE.Vector2((x / wide) * 2 - 1, 1 - (y / high) * 2), camera);
      const hit = ray.ray.intersectPlane(flat, spot);
      if (!hit || Math.abs(hit.x) > HALF || hit.z < END || hit.z > NEAR) return;
      if (last.distanceTo(new THREE.Vector2(hit.x, hit.z)) < 0.16) return;
      last.set(hit.x, hit.z);
      drop(hit.x, hit.z, 0.18, -0.05);
    },
    busy: () => !settled,

    async theme() {
      const mine = ++asked;
      const dark = document.documentElement.classList.contains("dark");
      const t = dark ? "night" : "day";
      const got = await Promise.all([picture(`court/${t}-far`), picture(`court/${t}${small ? "-small" : ""}`)]);
      if (mine !== asked) {
        got.forEach((x) => x.dispose());
        return;
      }
      kept.forEach((x) => x.dispose());
      kept = got;
      [far.value, stone.value] = got;
      shared.night.value = dark ? 1 : 0;
      sun.intensity = dark ? 0.7 : 2;
      sun.color.set(dark ? "#aebcff" : "#ffd9ae");
      sky.intensity = dark ? 0.35 : 1;
      scene.environmentIntensity = dark ? 0.4 : 0.9;
    },

    size(w: number, h: number) {
      [wide, high] = [w, h];
      renderer.setPixelRatio(Math.min(ratio, 2600 / w));
      renderer.setSize(w, h, false);
      renderer.getDrawingBufferSize(wet.size.value);
      mirror.setSize(Math.round(wet.size.value.x / 2), Math.round(wet.size.value.y / 2));
      camera.aspect = w / h;
      tall = camera.aspect < 1;
      camera.fov = (Math.atan(TAN * Math.min(1, WIDE / camera.aspect) * 0.95) * 360) / Math.PI;
      begun = false;
    },

    draw(p: number, come: number, now: number, x: number, y: number, past: number, calm: boolean) {
      shared.time.value = now;
      const k = calm ? 1 : Math.min(1, past * 3);
      sway.x += ((calm ? 0 : x) - sway.x) * k;
      sway.y += ((calm ? 0 : y) - sway.y) * k;
      const go = ease(0.1, 0.4, p);
      camera.position.set(sway.x * 0.35, lerp(EYE.y, 2.2, go) - sway.y * 0.12 + (calm ? 0 : Math.sin(now * 0.3) * 0.03), EYE.z + (1 - come) * 0.2 - ease(0, 0.6, p) * 2.6);
      // Beside the lanterns there is room for what is said.
      const aside = tall || camera.aspect < 1.2 ? 0 : 1;
      camera.lookAt(sway.x * 0.15, lerp(LOOK.y, tall ? -0.75 : 1.1, go), 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      // The lanterns drift about at the far end, and then stand in a bow behind the one that is chosen.
      const half = TAN * camera.aspect * 0.95;
      const bow = Math.min(4, half * 11.4 * (tall ? 0.86 : 0.44));
      lamps.forEach((l, i) => {
        const j = (i - (i > sel ? 1 : 0)) / Math.max(1, cast.many - 2) - 0.5;
        const mine = i === sel;
        const still = calm ? 0 : 1;
        spot.set((((i * 0.618) % 1) - 0.5) * Math.min(8.4, half * 26) + Math.sin(now * 0.13 + i * 2) * 0.35 * still, 0, -6.6 + i * (tall ? 0.3 : 0.62) + Math.cos(now * 0.11 + i) * 0.3 * still);
        foot.set(mine ? aside * 0.65 : j * 2 * bow + aside * 1.2, 0, mine ? (tall ? 3 : 4.4) : (tall ? -4 : -2.6) + j * j * 8);
        foot.x += Math.sin(now * 0.35 + i * 1.7) * 0.05 * still;
        spot.lerp(foot, go);
        gone.copy(l.at);
        if (!begun || calm) l.at.copy(spot);
        else l.at.lerp(spot, 1 - Math.exp(-past * (mine ? 2.6 : 2.1)));
        // One that goes across the water leaves rings behind it.
        const fast = gone.distanceTo(l.at) / Math.max(past, 0.001);
        if (begun && !calm && fast > 0.35 && (trail + i) % 5 === 0) drop(l.at.x, l.at.z, 0.32, Math.min(0.03, fast * 0.008));
        l.group.position.copy(l.at);
        l.group.position.y = Math.sin(now * 1.1 + i * 2.2) * 0.022 * still;
        l.group.rotation.set(Math.sin(now * 0.9 + i) * 0.022 * still, i * 0.7 + now * 0.05 * still, Math.cos(now * 0.8 + i * 1.3) * 0.022 * still);
        l.lit = calm ? +mine : lerp(l.lit, mine ? 1 : 0, 1 - Math.exp(-past * 5));
        l.group.scale.setScalar(lerp(1, tall ? 1 : 1.12, l.lit * (mine ? go : 0)));
        const flame = 1 + (calm ? 0 : Math.sin(now * 6.1 + i * 3) * 0.03 + Math.sin(now * 9.7 + i) * 0.02);
        const dark = shared.night.value;
        const loud = mine ? level : 0;
        l.light.emissiveIntensity = flame * (lerp(0.6, 1.05, dark) + l.lit * lerp(0.25, 0.5, dark) + loud * 0.8);
        l.halo.scale.setScalar(1.7 + l.lit * 0.9 + loud * 1.6);
        l.halo.material.opacity = flame * (lerp(0.22, 0.5, dark) + l.lit * 0.22 + loud * 0.3);
      });
      begun = true;
      trail++;

      // How loud the voice is, which goes out from the lantern as rings.
      const asks = calm || !heard ? 0 : heard();
      level = lerp(level, asks, 1 - Math.exp(-past * (asks > level ? 14 : 5)));
      const { at } = lamps[sel];
      wet.kept.value = calm ? rings : lerp(wet.kept.value, rings, 1 - Math.exp(-past * 2.4));
      wet.level.value = level;
      wet.lamp.value.set(at.x, go, at.z);
      wet.eye.value.copy(camera.position);

      if (!calm && able) {
        if (level > 0.02) drop(at.x, at.z, 0.42, level * 0.05 * Math.sin(now * 11));
        // The stair runs into the pool, and now and then something falls on the water.
        if (trail % 6 === 0) drop((some(trail) - 0.5) * 1.4, END + 0.5, 0.2, (some(trail * 1.7) - 0.5) * 0.07);
        if (some(trail * 0.37) > 0.988) drop((some(trail * 2.3) - 0.5) * 9, lerp(-7, 6, some(trail * 3.1)), 0.13, -0.09);
        owed = Math.min(3, owed + past * 60);
        for (; owed >= 1; owed--) step();
      }

      for (let i = 0; i < many; i++) {
        const [a, b, c] = [some(i * 1.9), some(i * 4.3), some(i * 6.1)];
        spot.set((a - 0.5) * 9.6 + Math.sin(now * 0.1 + i) * 0.4, 0, -8 + ((b * 17 + now * (0.03 + c * 0.04)) % 17));
        spot.y = 0.004;
        petals.setMatrixAt(i, turn.compose(spot, spin.setFromAxisAngle(UP, c * 6 + now * 0.05 * (a - 0.5)), one.setScalar(0.7 + c * 0.6)));
      }
      petals.instanceMatrix.needsUpdate = true;

      halos.position.copy(lamps[sel].group.position);
      halos.scale.setScalar(lerp(0.8, tall ? 0.82 : 1.06, go) * (1 + level * 0.04));
      halos.visible = go > 0.02;
      for (const { spin: s, skins, speed } of bands) {
        s.rotation.y = calm ? 0.4 : now * speed;
        skins[0].opacity = ease(0.3, 1, go);
        skins[1].opacity = ease(0.3, 1, go) * 0.34;
      }

      // First what is over the water, as it is seen from under it.
      below.copy(camera, false);
      below.position.y *= -1;
      below.lookAt(sway.x * 0.15, -lerp(LOOK.y, tall ? -0.75 : 1.1, go), 0);
      below.updateMatrixWorld();
      shared.under.value = 1;
      water.visible = petals.visible = false;
      renderer.setRenderTarget(mirror);
      renderer.render(scene, below);
      renderer.setRenderTarget(null);
      shared.under.value = 0;
      water.visible = petals.visible = true;
      renderer.render(scene, camera);

      // The faces float over the lanterns, and that of the chosen one beside it, with what plays it on its other side.
      const show = ease(0.45, 1, go);
      const put = (dx: number, dy: number, dz: number, l: THREE.Object3D) => {
        foot.copy(l.position);
        foot.set(foot.x + dx, foot.y + dy, foot.z + dz);
        const unit = high / 2 / (Math.tan((camera.fov * Math.PI) / 360) * foot.distanceTo(camera.position));
        foot.project(camera);
        return [((foot.x + 1) / 2) * wide, ((1 - foot.y) / 2) * high, unit] as const;
      };
      const drift = (seed: number, by: number) => (calm ? 0 : Math.sin(now * 0.55 + seed) * by);
      lamps.forEach((l, i) => {
        const near = l.lit;
        const lift = (tall ? 1.85 : 2.05) + (tall && i % 2 ? 0.85 : 0) + drift(i * 1.9, 0.06);
        const [fx, fy, unit] = put(lerp(0, tall ? 0.72 : 1.72, near) + drift(i, 0.05), lerp(lift, tall ? -0.62 : 0.98, near), near * 0.3, l.group);
        cast.face(i, fx, fy, unit * lerp(tall ? 0.78 : 0.98, tall ? 0.95 : 1.12, near), show, clampTurn(fx / wide - 0.5) + drift(i * 2.3, 0.12));
      });
      const [ox, oy, unit] = put((tall ? -0.78 : -1.6) + drift(4, 0.05), (tall ? -0.66 : 0.8) + drift(7, 0.06), 0.4, lamps[sel].group);
      cast.orb(ox, oy, unit * (tall ? 0.72 : 0.78), show);
      settled = true;
    },

    dispose() {
      asked = -1;
      kept.forEach((x) => x.dispose());
      clear(scene);
      for (const o of [...bands.map((b) => b.map), masks, glow, panes, glaze, brass, room, mirror, now_, next_, moves, whole.geometry, renderer]) o.dispose();
      lamps.forEach((l) => l.halo.material.dispose());
    },
  } satisfies Drawn & Record<string, unknown>;
  it.size(canvas.clientWidth, canvas.clientHeight);
  await it.theme();
  await renderer.compileAsync(scene, camera).catch(() => {});
  return it;
}
export type Court = Awaited<ReturnType<typeof court>>;
