import * as THREE from "three";
import { cloud, picture } from "@/components/landing/palace/view";
import { BROKEN, COMMON, portal, SEEN, wall } from "./gate";
import { clear, drawing } from "./kit";
import type { Lens } from "./stage";
import { between, clamp, ease, lerp, some, through } from "./time";
import type { Moment } from "./way";

type Book = Awaited<ReturnType<typeof import("@/components/landing/palace/book").book>>;

/*
 * The places on the way: a garden in the morning, a library that sand has come
 * into, and the red halls of the whispers. Each is one picture, which was taken
 * straight down the middle of it. It is laid over the walls, the vault and the
 * floor that it shows, so the camera goes into it as it would into the place.
 */

/** How high the eye was over the floor, in metres. */
const EYE = 3;
/** Half of what the picture shows at a metre, down and across. */
const [TALL, WIDE] = [0.7, 0.7 * (16 / 9)];
const LONG = 46;

interface Shape {
  /** How far down the picture its vanishing point is, from 0 to 1. */
  level: number;
  /** How far off the walls are, and how high over the eye the vault is. */
  side: number;
  vault: number;
}

/** The place itself, from what its picture shows. */
function hall({ level, side, vault }: Shape) {
  const [nx, ny] = [160, 100];
  const g = new THREE.PlaneGeometry(1, 1, nx, ny);
  const [place, uv] = [g.attributes.position, g.attributes.uv];
  for (let i = 0; i < place.count; i++) {
    // The points of it are closer together in the middle, where what is far off is.
    const bend = (n: number) => Math.sign(n) * Math.abs(n) ** 1.6;
    const across = bend(uv.getX(i) * 2 - 1);
    const down = 1 - uv.getY(i);
    const v = down < 0.5 ? level - level * (1 - down * 2) ** 1.6 : level + (1 - level) * (down * 2 - 1) ** 1.6;
    const [dx, dy] = [across * WIDE, (level - v) * 2 * TALL];
    const flat = dy < 0 ? Math.min(EYE / -dy, side / Math.max(1e-4, Math.abs(dx))) : 1 / Math.max(1e-4, (Math.abs(dx / side) ** 2.6 + (dy / vault) ** 2.6) ** (1 / 2.6));
    const z = Math.min(LONG, flat);
    // Its edge is drawn out toward you, for one who is still before it.
    const rim = i % (nx + 1) === 0 || i % (nx + 1) === nx || i <= nx || i >= ny * (nx + 1);
    place.setXYZ(i, dx * z, EYE + dy * z, rim ? 2 : -z);
    uv.setXY(i, across + 1, 1 - v);
  }
  g.computeBoundingSphere();
  return g;
}

const PLACE = /* glsl */ `
varying vec2 v; varying vec3 w; uniform sampler2D map; uniform vec3 haze, light; uniform float thick, time, stir, pulse, wide; uniform vec3 eye;
${COMMON}
void main() {
  vec2 at = v;
  // Water moves, and whatever is seen again in it.
  float wet = stir * smoothstep(0.12, 0.0, w.y) * smoothstep(wide, wide * 0.8, abs(w.x));
  at += wet * (vec2(noise(w.xz * vec2(3.0, 1.6) + time * 0.9), noise(w.xz * vec2(2.2, 2.4) - time * 0.7)) - 0.5) * vec2(0.022, 0.012);
  vec3 c = bright(texture2D(map, at).rgb);
  c *= light * (1.0 + pulse * smoothstep(0.02, 0.4, c.r));
  float far = length(w - eye);
  gl_FragColor = vec4(mix(c, haze, 1.0 - exp(-far * thick)), 1.0);
}`;
const RUIN = /* glsl */ `
varying vec2 v; varying vec3 w; varying float vDim; uniform sampler2D map; uniform vec3 eye; uniform float pulse;
${COMMON}
void main() {
  vec4 c = texture2D(map, v); float a = clamp((c.a - 0.5) / max(fwidth(c.a), 0.0001) + 0.5, 0.0, 1.0); if (a < 0.02) discard;
  vec3 own = bright(c.rgb);
  // There is fire in the cracks, and red light from beyond comes round the edge.
  float ember = smoothstep(0.18, 0.5, own.r - own.g * 2.2);
  float near = exp(-abs(length(vec2(w.x, w.y - 3.2)) - 2.6) * 0.75);
  vec3 lit = own * (vec3(0.42, 0.24, 0.26) + vec3(2.3, 0.36, 0.22) * near * (0.8 + pulse)) * vDim + vec3(2.6, 0.32, 0.06) * ember * (0.6 + pulse);
  gl_FragColor = vec4(mix(lit, vec3(0.09, 0.004, 0.006), 1.0 - exp(-length(w - eye) * 0.02)), a);
}`;
/** Words that sand takes: they come away in grains, which fall. */
const SANDED = /* glsl */ `
varying vec2 vOn; uniform sampler2D map; uniform float on, gone; ${COMMON}
void main() {
  float n = noise(vOn * vec2(26.0, 9.0)) * 0.6 + some(floor(vOn * vec2(300.0, 84.0))) * 0.4;
  float left = smoothstep(gone * 1.25 - 0.2, gone * 1.25, n + 0.02);
  float fall = gone * gone * (0.2 + n) * 0.9;
  float a = texture2D(map, vOn).a * left + texture2D(map, vOn + vec2((n - 0.5) * 0.08 * gone, fall)).a * step(0.62, some(floor(vOn * vec2(300.0, 84.0)) + 4.0)) * gone * (1.0 - gone) * 2.4;
  gl_FragColor = vec4(mix(vec3(1.0, 0.86, 0.62), vec3(0.78, 0.5, 0.24), gone) * 1.15, a * on);
}`;
const PLAIN = `varying vec2 vOn; void main() { vOn = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** What is in the air, over and over, wherever the camera has come to. */
function motes(many: number, map: THREE.Texture, size: number, colour: string, add = true) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(many * 3), 3));
  const points = new THREE.Points(g, new THREE.PointsMaterial({ map, size, color: colour, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
  points.frustumCulled = false;
  points.renderOrder = 8;
  return {
    points,
    /** `rise` is how fast they go up, and `blow` how fast they go across. */
    set(camera: THREE.Vector3, time: number, rise: number, blow: number, deep = 20) {
      const at = g.attributes.position as THREE.BufferAttribute;
      const wrap = (n: number, by: number) => ((n % by) + by) % by;
      for (let i = 0; i < many; i++) {
        const [a, b, c] = [some(i * 1.3 + 3), some(i * 2.9 + 1), some(i * 4.7 + 5)];
        at.setXYZ(i, wrap(a * 13 + time * blow * (0.5 + c), 13) - 6.5 + Math.sin(time * (0.5 + b) + i) * 0.35, wrap(b * 8 + time * rise * (0.4 + a), 8), camera.z - 0.5 - wrap(c * deep + camera.z + time * 0.15, deep));
      }
      at.needsUpdate = true;
    },
  };
}

/** Where it is seen from, by one who is not in it yet: how far before it, how much higher, and looking how far down. */
interface From { z: number; y: number; tip: number }

export interface World {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Where the way out is, from 0, far off, to 1, all round you. */
  update(k: number, out: number, m: Moment, lens: Lens, from?: From): void;
  dispose(): void;
}

export interface WorldCast {
  face: string;
  /** What was learned once. */
  once: string[];
  whispers: string[];
}

/** Every one of them, each with a way out on to what is drawn on `next`. */
export async function worlds(cast: WorldCast, next: THREE.Texture, small: boolean) {
  const [garden, library, red, ruin] = await Promise.all(["garden", "library", "red", "redgate"].map((n) => picture(`way/${n}`)));
  const glow = drawing(64, 64, (pen) => {
    const g = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.3, "rgba(255,255,255,.4)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 64, 64);
  });

  /** What all of them have: the place, a camera, and a way out. */
  const place = (map: THREE.Texture, shape: Shape, look: { haze: string; thick: number; light?: string; stir?: number; wide?: number; home?: number }) => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(52, 1.6, 0.1, 200);
    const own = {
      map: { value: map }, haze: { value: new THREE.Color(look.haze) }, light: { value: new THREE.Color(look.light ?? "#ffffff") }, thick: { value: look.thick },
      time: { value: 0 }, stir: { value: look.stir ?? 0 }, wide: { value: look.wide ?? 1 }, pulse: { value: 0 }, eye: { value: camera.position },
    };
    const mesh = new THREE.Mesh(hall(shape), new THREE.ShaderMaterial({ vertexShader: `varying vec2 v; varying vec3 w; void main() { v = uv; vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`, fragmentShader: PLACE, uniforms: own, side: THREE.DoubleSide }));
    mesh.position.z = -(look.home ?? 0);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const exit = portal(next, true);
    scene.add(exit.group);
    return {
      scene, camera, own, exit,
      move(z: number, y: number, tip: number, out: number, { time, x, y: up, calm }: Moment, from: From = { z: 0, y: 0, tip: 0 }, roll = 0) {
        own.time.value = calm ? 0 : time;
        const slim = clamp((1.5 - camera.aspect) / 1.05);
        const live = calm ? 0 : 1;
        camera.fov = lerp(lerp(48, 55, slim), 66, out * out * 0.6);
        camera.position.set(x * 0.35 + Math.sin(time * 0.31) * 0.06 * live, y + from.y - up * 0.16 + Math.sin(time * 0.43) * 0.04 * live, z + from.z);
        camera.rotation.set((tip + 0.03) * (1 - clamp(from.z / 3)) + from.tip - up * 0.012, -x * 0.04, roll - x * 0.01);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        // It comes on evenly, as it does when it is you that goes.
        exit.group.visible = out > 0;
        exit.group.position.set(0, 0, z - 34 * (0.12 / 34) ** out);
        exit.on.value = ease(0, 0.12, out);
      },
      aim(lens: Lens, set: Partial<Lens>) {
        Object.assign(lens, { focus: 12, soft: 0.3, bloom: 0.4, from: 0.85, rays: 0, bright: 1, colour: 1.05, vignette: 0.45, grain: 0.018, covered: 0, sandy: 0, fog: 0 }, set);
        lens.sun = set.sun ?? [0.5, 0.55];
        lens.tint.set("#ffffff");
      },
    };
  };

  // The garden: how it is to begin.
  const morning = (() => {
    const it = place(garden, { level: 0.556, side: 6.1, vault: 9.6 }, { haze: "#ffdcae", thick: 0.006, stir: 0.6, wide: 1.1, light: "#fff6ea", home: -2.2 });
    const petal = new THREE.Shape();
    petal.moveTo(0, -0.5);
    petal.bezierCurveTo(0.5, -0.3, 0.45, 0.35, 0.08, 0.5);
    petal.lineTo(0, 0.42);
    petal.lineTo(-0.08, 0.5);
    petal.bezierCurveTo(-0.45, 0.35, -0.5, -0.3, 0, -0.5);
    const g = new THREE.ShapeGeometry(petal, 5);
    const many = small ? 46 : 90;
    const petals = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), many);
    petals.frustumCulled = false;
    petals.renderOrder = 7;
    const c = new THREE.Color();
    for (let i = 0; i < many; i++) petals.setColorAt(i, c.set(["#f7a9b8", "#ffc9cf", "#e87f98", "#fff0e6"][i % 4]));
    it.scene.add(petals);
    const pollen = motes(small ? 60 : 120, glow, 0.07, "#ffd894");
    it.scene.add(pollen.points);
    const one = new THREE.Object3D();
    const sun = new THREE.DirectionalLight("#ffe0b4", 2.6);
    sun.position.set(-4, 7, 6);
    it.scene.add(sun);
    let guest: Book | null = null;
    const world: World & { take(book: Book | null): void } = {
      ...it,
      /** The mushaf goes ahead of you here too. */
      take(book) {
        if (book && book.group.parent !== it.scene) it.scene.add(book.group);
        else if (!book && guest) guest.group.visible = false;
        guest = book;
      },
      update(k, out, m, lens, from) {
        const time = m.calm ? 0 : m.time;
        const z = through([[0, 0], [0.5, -4.6], [1, -9.4]], k);
        it.move(z, through([[0, 3], [0.45, 2.3], [1, 3]], k), 0.02, out, m, from);
        for (let i = 0; i < many; i++) {
          const [a, b, d, e] = [some(i * 1.9), some(i * 3.7), some(i * 5.3), some(i * 8.1)];
          const wrap = (n: number, by: number) => ((n % by) + by) % by;
          one.position.set(wrap(a * 12 + time * (0.25 + d * 0.4), 12) - 6, wrap(b * 7.4 - time * (0.22 + e * 0.35), 7.4), z - 0.9 - wrap(d * 17 + z - time * 0.5, 17));
          one.rotation.set(time * (0.6 + a) + i, time * (0.4 + b) + i * 2, i);
          one.scale.setScalar(0.09 + e * 0.12);
          one.updateMatrix();
          petals.setMatrixAt(i, one.matrix);
        }
        petals.instanceMatrix.needsUpdate = true;
        if (guest) {
          const g = guest.group;
          g.visible = true;
          // Lower where the window is narrow or low, for the words to be over it.
          g.position.set(0, lerp(3, 2.5, Math.max(clamp((1.5 - it.camera.aspect) / 1.05), clamp((it.camera.aspect - 1.75) * 2.6))) + Math.sin(time * 0.9) * 0.06, z - through([[0, 4.6], [0.35, 6.2], [0.66, 21]], k));
          g.rotation.set(-0.06, 1.5 + k * 5.4, 0);
          g.scale.setScalar(1.4);
          guest.update(0, 0.05);
        }
        pollen.set(it.camera.position, time, 0.12, 0.1);
        it.aim(lens, { focus: guest ? Math.min(11, z - guest.group.position.z) : 11, soft: 0.34, bloom: 0.5, rays: 0.42, sun: [0.5, 0.6], bright: 1.06, colour: 1.12, vignette: 0.28 });
      },
      dispose() {
        petals.dispose();
        clear(it.scene);
      },
    };
    return world;
  })();

  /** Words that hang in the air. */
  const said = (text: string, size: number, weight = 700) =>
    drawing(1280, 260, (pen) => {
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.fillStyle = "#fff";
      pen.letterSpacing = "-5px";
      do pen.font = `${weight} ${size}px ${cast.face}`;
      while (pen.measureText(text).width > 1200 && --size > 40);
      pen.fillText(text, 640, 136);
    });

  // The library: what was learned, and what is left of it.
  const sands = (() => {
    const it = place(library, { level: 0.602, side: 7.4, vault: 11.5 }, { haze: "#0b1322", thick: 0.004, light: "#e6ecff", home: -2 });
    const words = cast.once.map((text, i) => {
      const own = { map: { value: said(text, 150) }, on: { value: 0 }, gone: { value: 0 } };
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.934), new THREE.ShaderMaterial({ vertexShader: PLAIN, fragmentShader: SANDED, uniforms: own, transparent: true, depthWrite: false }));
      mesh.renderOrder = 6;
      it.scene.add(mesh);
      return { mesh, own, side: i % 2 ? 1 : -1, z: -9.6 - i * 1.1, y: [3.9, 2.4, 5.5, 4.3, 2.5][i % 5] };
    });
    // Sand comes down from the vault in thin falls.
    const falls = Array.from({ length: 5 }, (_, i) => {
      const own = { time: it.own.time, seed: { value: i * 3.7 } };
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 13), new THREE.ShaderMaterial({ uniforms: own, transparent: true, depthWrite: false, vertexShader: PLAIN, fragmentShader: `varying vec2 vOn; uniform float time, seed; ${COMMON}
        void main() { float x = abs(vOn.x - 0.5) * 2.0; float n = noise(vec2(vOn.x * 34.0 + seed, vOn.y * 9.0 + time * 5.5)) * 0.6 + some(floor(vec2(vOn.x * 40.0, vOn.y * 420.0 + floor(time * 24.0) * 9.0))) * 0.5; gl_FragColor = vec4(vec3(0.95, 0.66, 0.36) * (0.5 + 0.5 * vOn.y), smoothstep(1.0, 0.1, x + (1.0 - vOn.y) * 0.25) * n * 0.62 * smoothstep(0.0, 0.05, vOn.y)); }` }));
      mesh.position.set([-3.4, 2.7, -4.9, 4.6, -1.9][i], 6.4, [-8, -11.5, -15, -19, -24][i]);
      mesh.renderOrder = 4;
      it.scene.add(mesh);
      return mesh;
    });
    const dust = motes(small ? 110 : 240, glow, 0.05, "#ffca85");
    it.scene.add(dust.points);
    const world: World = {
      ...it,
      update(k, out, m, lens, from) {
        const z = through([[0, 0], [0.55, -5], [1, -9.6]], k);
        it.move(z, through([[0, 3], [0.5, 2.5], [1, 3]], k), 0.03, out, m, from);
        const slim = clamp((1.5 - it.camera.aspect) / 1.05);
        for (const [i, w] of words.entries()) {
          const come = 0.27 + i * 0.07;
          w.own.on.value = ease(come, come + 0.1, k) * 0.95;
          w.own.gone.value = ease(come + 0.1, come + 0.33, k);
          w.mesh.visible = w.own.on.value > 0 && w.own.gone.value < 1;
          w.mesh.position.set(w.side * lerp(2.45, 0.3, slim), w.y + 0.15 - w.own.gone.value * 0.4, w.z);
          w.mesh.rotation.y = -w.side * lerp(0.35, 0.1, slim);
          w.mesh.scale.setScalar(lerp(0.74, 0.44, slim));
        }
        for (const f of falls) f.lookAt(it.camera.position.x, f.position.y, it.camera.position.z);
        dust.set(it.camera.position, m.calm ? 0 : m.time, -0.35, 0.25);
        it.exit.rim.set("#ff5a35");
        it.aim(lens, { focus: 10, soft: 0.3, bloom: 0.46, rays: 0.34, sun: [0.5, 0.86], bright: 1.3, colour: lerp(1.05, 0.7, ease(0.2, 0.9, k)), vignette: 0.62 });
      },
      dispose: () => clear(it.scene),
    };
    return world;
  })();

  // The red halls, where there is nobody, and something whispers all the same.
  const whispers = (() => {
    const HOME = 4;
    const it = place(red, { level: 0.603, side: 4.9, vault: 7.6 }, { haze: "#3a0303", thick: 0.004, stir: 0.45, wide: 6, light: "#ffffff", home: HOME });
    const own = { map: { value: ruin }, eye: { value: it.camera.position }, pulse: it.own.pulse };
    const gate = new THREE.Mesh(wall(BROKEN, 0, 0.9, 0.7), new THREE.ShaderMaterial({ vertexShader: SEEN, fragmentShader: RUIN, uniforms: own, alphaToCoverage: true, side: THREE.DoubleSide }));
    gate.position.z = -6.2;
    it.scene.add(gate);
    const smokes = Array.from({ length: small ? 9 : 16 }, (_, i) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({ map: cloud(i * 37 + 5), color: i % 2 ? "#5c0805" : "#060001", transparent: true, depthWrite: false }));
      mesh.renderOrder = 5;
      it.scene.add(mesh);
      return { mesh, a: some(i * 1.7), b: some(i * 3.9), c: some(i * 6.1) };
    });
    // Each is said more than once, from one side and the other, and nearer every time.
    const many = small ? 11 : 17;
    const maps = cast.whispers.map((text) => said(text, 168, 600));
    const words = Array.from({ length: many }, (_, i) => {
      const ghost = (opacity: number) => new THREE.MeshBasicMaterial({ map: maps[i % maps.length], color: i % 3 === 1 ? "#ffd9cc" : "#ff6a4a", transparent: true, depthWrite: false, opacity });
      const group = new THREE.Group();
      const each = [0, 1, 2].map((n) => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.894), ghost(0));
        mesh.renderOrder = 16;
        group.add(mesh);
        return { mesh, n };
      });
      it.scene.add(group);
      return { group, each, side: i % 2 ? 1 : -1, come: 0.27 + (i / many) * 0.33, a: some(i * 2.3), b: some(i * 4.9) };
    });
    const embers = motes(small ? 90 : 200, glow, 0.065, "#ff5a22");
    it.scene.add(embers.points);
    const world: World = {
      ...it,
      update(k, out, m, lens, from) {
        const time = m.calm ? 0 : m.time;
        // It beats, as a heart does that is afraid.
        const beat = time * 1.15;
        const pulse = m.calm ? 0.2 : Math.exp(-((beat % 1) * 7)) * 0.5 + Math.exp(-(((beat + 0.72) % 1) * 8)) * 0.32;
        it.own.pulse.value = pulse * 0.55;
        const press = between(0.25, 0.56, 0.64, 0.8, k);
        const z = through([[0, 0], [0.22, -5], [0.55, -9.5], [1, -14.2]], k);
        it.move(z, through([[0, 3], [0.3, 2.7], [0.8, 2.2], [1, 3]], k), 0.05, out, m, from, Math.sin(time * 0.6) * 0.03 * press);
        it.camera.position.x += Math.sin(time * 7.3) * 0.012 * press;
        it.camera.updateMatrixWorld();
        const slim = clamp((1.5 - it.camera.aspect) / 1.05);
        // At the last they all fall silent.
        const hush = 1 - ease(0.62, 0.72, k);
        for (const w of words) {
          const gone = clamp((k - w.come) / 0.24);
          const seen = ease(0, 0.22, gone) * (1 - ease(0.7, 1, gone)) * hush;
          w.group.visible = seen > 0.002;
          if (!w.group.visible) continue;
          const near = lerp(8.5, 2.5, gone);
          const wide = lerp(lerp(0.9, 2.5, w.a), lerp(0.15, 0.7, w.a), slim) * (0.5 + near * 0.13);
          w.group.position.set(it.camera.position.x + w.side * wide, it.camera.position.y + lerp(-1.25, 1.75, w.b) * (0.25 + near * 0.11), it.camera.position.z - near);
          w.group.rotation.set(0, -w.side * 0.3, w.side * (w.b - 0.5) * 0.2);
          w.group.scale.setScalar(lerp(0.5, 0.86, w.a) * lerp(1, 0.55, slim));
          for (const { mesh, n } of w.each) {
            const far = n * (0.05 + 0.05 * Math.sin(time * 1.7 + w.a * 9));
            mesh.position.set(Math.sin(time * (2.1 + n) + w.b * 20) * far, Math.cos(time * (1.7 + n) + w.a * 20) * far * 0.7, -n * 0.14);
            mesh.scale.setScalar(1 + n * 0.06);
            (mesh.material as THREE.MeshBasicMaterial).opacity = seen * [0.92, 0.3, 0.16][n];
          }
        }
        for (const { mesh, a, b, c } of smokes) {
          const deep = 15;
          const away = (((c * deep + z + time * 0.5) % deep) + deep) % deep;
          mesh.position.set((a - 0.5) * 11 + Math.sin(time * 0.17 + a * 9) * 1.2, 0.4 + b * 4.6, z - 1.2 - away);
          mesh.scale.setScalar(3 + b * 3.5);
          mesh.renderOrder = 15 - away;
          mesh.material.opacity = ease(0.6, 3, away) * ease(deep, deep - 4, away) * lerp(0.3, 0.6, press);
        }
        embers.set(it.camera.position, time, 0.7, 0.35);
        it.exit.rim.set("#b9ccff");
        it.aim(lens, { focus: 9, soft: 0.34, bloom: 0.5 + pulse * 0.25, from: 0.75, rays: 0.26, sun: [0.5, 0.52], bright: 1.24 + pulse * 0.16, colour: 1.14, vignette: lerp(0.7, 1.05, press), grain: 0.035 });
      },
      dispose: () => clear(it.scene),
    };
    return world;
  })();

  return { morning, sands, whispers, all: [morning, sands, whispers], dispose: () => [morning, sands, whispers].forEach((w) => w.dispose()) };
}
export type Worlds = Awaited<ReturnType<typeof worlds>>;
