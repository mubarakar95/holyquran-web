import * as THREE from "three";
import { studio } from "@/components/journey/film/kit";
import { clamp, ease, lerp, some } from "@/components/journey/film/time";
import { clear, depths, drawn, GRID, picture, VERTEX, view, WIDE, type Drawn } from "./view";

/*
 * The school where the Quran is learned by heart. A lamp hangs in it for each
 * juz. One is lit at first, and then all of them, one after the other. A lamp
 * that is left alone grows dim, and a spark comes back to it before it is out.
 */

/** Where the pictures were taken from: tools/palace/school.ts. */
const EYE = new THREE.Vector3(0, 2.1, 13);
const LOOK = new THREE.Vector3(0, 3.35, 0);
const FOV = 50;
const { tan: TAN, sheet } = view(EYE, LOOK, FOV);
const MANY = 30;
/** How long a lamp burns before it is gone over again, in seconds. */
const ROUND = 13;
/** How long the spark is on its way. */
const FLIGHT = 1.5;

const FAR = `varying vec2 v; uniform sampler2D map; uniform float glow; void main() {
  vec3 c = texture2D(map, v).rgb;
  // The more lamps are lit, the more of the hall is seen.
  gl_FragColor = vec4(c * (1.0 + glow * vec3(0.52, 0.34, 0.12)), 1.0);
}`;
const STONE = `varying vec2 v; uniform sampler2D map, masks; uniform float glow; void main() {
  gl_FragColor = vec4(texture2D(map, v).rgb * (1.0 + glow * vec3(0.52, 0.34, 0.12)), texture2D(masks, v).r);
}`;
const GLASS_V = `attribute float lit; varying float l; varying vec3 n, e; varying vec3 at; void main() {
  l = lit; at = position; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  n = normalize(normalMatrix * mat3(instanceMatrix) * normal); e = normalize(-p.xyz); gl_Position = projectionMatrix * p;
}`;
const GLASS = `varying float l; varying vec3 n, e, at; void main() {
  float face = clamp(dot(normalize(n), normalize(e)), 0.0, 1.0);
  // Panes of coloured glass, eight round, with a flame behind them.
  float turn = atan(at.z, at.x) / 6.2831853 * 8.0;
  float pane = mod(floor(turn + 0.5), 2.0);
  vec3 cold = mix(vec3(0.10, 0.16, 0.30), vec3(0.24, 0.10, 0.20), pane);
  vec3 warm = mix(vec3(1.0, 0.62, 0.22), vec3(1.0, 0.42, 0.24), pane);
  float flame = exp(-9.0 * pow(at.y + 0.02, 2.0)) * pow(face, 1.4);
  vec3 c = mix(cold + pow(1.0 - face, 3.0) * 0.35, warm * (0.55 + 0.45 * face) + vec3(1.0, 0.86, 0.55) * flame * 0.9, l);
  gl_FragColor = vec4(c, mix(0.86, 1.0, l));
}`;

/** Where each hangs, from the nearest to the door of the garden. */
const PLACES = Array.from({ length: MANY }, (_, i) => {
  // The two that are lit first hang lower than the nearest ones, clear of the words.
  const [side, row] = [i % 2 ? -1 : 1, [1, 0][i >> 1] ?? i >> 1];
  const out = row % 2;
  return new THREE.Vector3(side * (out ? 3.55 : 2.35), out ? 3.55 : 4.75, 4.6 - row * 2.05);
});

/** When what is learned is gone over, along the ribbon from 0 to 1, and how quickly it fades after each time: always more slowly. */
const REVIEWS = [[0.02, 0.05], [0.13, 0.11], [0.31, 0.25], [0.6, 0.8]] as const;
/** How well it is held at a point of the ribbon, from 0 to 1. */
const raw = (u: number): number => {
  let v = 0;
  REVIEWS.forEach(([at, slow], i) => {
    if (u < at) return;
    const fades = 0.34 + 0.66 * Math.exp(-(u - at) / slow);
    const before = i ? raw(at - 0.0001) : 0;
    // It is brought back quickly, but not at once.
    v = lerp(before, fades, ease(0, 0.062, u - at));
  });
  return v;
};
/** The same, without corners. */
const held = (u: number) => {
  let sum = 0;
  for (let i = -6; i <= 6; i++) sum += raw(Math.max(0.0201, u + i * 0.0045)) * (7 - Math.abs(i));
  return sum / 49;
};
const BITS = 420;
const RIBBON_V = `attribute float way; attribute float side; attribute float well; varying float u, s, h; void main() { u = way; s = side; h = well; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** The thread itself, with light that runs along it. */
const THREAD = `varying float u, s, h; uniform float time, grow, voice; void main() {
  float core = exp(-s * s * 150.0), soft = exp(-s * s * 9.0);
  float runs = pow(0.5 + 0.5 * sin((u * 7.0 - time * 0.35) * 6.2831853), 8.0);
  vec3 c = mix(vec3(0.95, 0.34, 0.12), vec3(1.0, 0.80, 0.42), h);
  c = mix(c, vec3(1.0, 0.97, 0.86), core * (0.5 + 0.5 * h));
  float is = smoothstep(grow, grow - 0.03, u) * smoothstep(0.0, 0.03, u) * smoothstep(1.0, 0.9, u);
  gl_FragColor = vec4(c * (core * (0.45 + 0.5 * h) + soft * (0.05 + 0.13 * h + runs * 0.2 + voice * 0.35)) * is, 1.0);
}`;
/** Light that hangs from it like a curtain. */
const VEIL = `varying float u, s, h; uniform float time, grow, voice;
float hash(float n) { return fract(sin(n * 91.7) * 43758.5); }
float soft(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
void main() {
  float folds = soft(u * 70.0 + time * 0.22) * 0.55 + soft(u * 170.0 - time * 0.3) * 0.45;
  float is = smoothstep(grow, grow - 0.06, u) * smoothstep(0.0, 0.05, u) * smoothstep(1.0, 0.86, u);
  vec3 c = mix(vec3(0.80, 0.20, 0.30), vec3(1.0, 0.66, 0.28), h * s);
  gl_FragColor = vec4(c * pow(s, 2.2) * folds * (0.42 + 0.75 * h + voice * 0.5) * is, 1.0);
}`;

export interface Kept {
  /** Told where each strand hangs in the window, how large a unit is there, and how much of it is there. */
  strand: (i: number, x: number, y: number, unit: number, on: number) => void;
  /** How loud the voice is, from 0 to 1. */
  loud: () => number;
}

const lathe = (points: [number, number][], round = 16) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), round);

/** The metal of a lamp, all in one. */
function brasswork() {
  const parts = [
    // A cap like a dome, with a ring over it.
    lathe([[0, 0.62], [0.035, 0.6], [0.05, 0.54], [0.03, 0.5], [0.1, 0.45], [0.2, 0.37], [0.25, 0.28], [0.31, 0.25], [0.31, 0.215], [0.23, 0.2]]),
    lathe([[0.23, -0.24], [0.27, -0.25], [0.27, -0.28], [0.17, -0.34], [0.07, -0.4], [0.05, -0.46], [0.075, -0.5], [0.03, -0.55], [0, -0.62]]),
    new THREE.CylinderGeometry(0.009, 0.009, 7, 5).translate(0, 4.1, 0),
    ...Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      const rib = new THREE.CatmullRomCurve3([[0.225, 0.21], [0.305, 0.06], [0.305, -0.08], [0.23, -0.25]].map(([r, y]) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)));
      return new THREE.TubeGeometry(rib, 8, 0.013, 5);
    }),
  ].map((g) => (g.index ? g.toNonIndexed() : g));
  const all = new THREE.BufferGeometry();
  for (const name of ["position", "normal"]) {
    const lists = parts.map((g) => g.attributes[name].array as Float32Array);
    const one = new Float32Array(lists.reduce((n, l) => n + l.length, 0));
    let at = 0;
    for (const l of lists) {
      one.set(l, at);
      at += l.length;
    }
    all.setAttribute(name, new THREE.BufferAttribute(one, 3));
  }
  parts.forEach((g) => g.dispose());
  return all;
}

export async function lamps(canvas: HTMLCanvasElement, { strand, loud }: Kept) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const ratio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5);
  const [masks, depth] = await Promise.all([picture("school/masks"), depths("school")]);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, WIDE, 0.1, 400);
  const shared = { glow: { value: 0 } };
  const layer = (order: number, n: number, fragmentShader: string) => {
    const map: THREE.IUniform = { value: null };
    const mesh = new THREE.Mesh(sheet(...GRID, depth(n)), new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms: { map, masks: { value: masks }, ...shared }, transparent: order > 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return map;
  };
  const far = layer(0, 0, FAR);
  const near = layer(1, 1, STONE);

  const soft = drawn(128, 128, (pen) => {
    const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.18, "rgba(255,255,255,.5)");
    g.addColorStop(0.5, "rgba(255,255,255,.13)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 128, 128);
  });
  const shine = () => new THREE.MeshBasicMaterial({ map: soft, color: "#ffffff", transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const put = (g: THREE.BufferGeometry, m: THREE.Material, order: number, many = MANY) => {
    const mesh = new THREE.InstancedMesh(g, m, many);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  // Behind the lamps their light, and under them what of it falls on the floor.
  const pools = put(new THREE.PlaneGeometry(3.6, 3).rotateX(-Math.PI / 2), shine(), 2);
  const halos = put(new THREE.PlaneGeometry(2.9, 2.9), shine(), 3);
  const body = lathe([[0.215, 0.215], [0.262, 0.15], [0.295, 0.06], [0.297, -0.07], [0.27, -0.17], [0.215, -0.25]], 32);
  const lit = new THREE.InstancedBufferAttribute(new Float32Array(MANY), 1);
  body.setAttribute("lit", lit);
  const glass = put(body, new THREE.ShaderMaterial({ vertexShader: GLASS_V, fragmentShader: GLASS, transparent: true, side: THREE.FrontSide }), 4);
  const brass = put(brasswork(), new THREE.MeshStandardMaterial({ color: "#e9b768", roughness: 0.36, metalness: 0.88, transparent: true }), 5);
  const bloom = put(new THREE.PlaneGeometry(1.1, 1.1), shine(), 6);
  const sparks = put(new THREE.PlaneGeometry(1, 1), shine(), 8, 8 * 9);

  // What is learned, as a thread of light: it sinks as it is forgotten, and rises each time it is gone over.
  const lit_ = { time: { value: 0 }, grow: { value: 0 }, voice: { value: 0 } };
  const strip = (fragmentShader: string, order: number) => {
    const g = new THREE.BufferGeometry();
    const n = (BITS + 1) * 2;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    for (const name of ["way", "side", "well"]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n), 1));
    const index: number[] = [];
    for (let i = 0; i < BITS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: RIBBON_V, fragmentShader, uniforms: lit_, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const [veil, thread] = [strip(VEIL, 7), strip(THREAD, 7.5)];
  /** Where the thread is at a point of its way. */
  const along = (u: number, to: THREE.Vector3) => (tall
    ? to.set(lerp(-1.75, 1.75, u), 3.75 + held(u) * 1.25, 4.4)
    : to.set(lerp(-1.75, 6.4, u), 2.75 + held(u) * 1.75, 4.4 + Math.sin(u * 5) * 0.5));
  const lay = () => {
    const next = new THREE.Vector3();
    for (const [mesh, up, down] of [[thread, 0.24, 0.24], [veil, 0, tall ? 1.3 : 2.1]] as const) {
      const { position, way, side, well } = mesh.geometry.attributes;
      for (let i = 0; i <= BITS; i++) {
        const u = i / BITS;
        along(u, spot);
        along(Math.min(1, u + 0.002), next);
        // The thread is as wide everywhere, whichever way it goes.
        const [dx, dy] = [next.x - spot.x || 0.001, next.y - spot.y];
        const long = Math.hypot(dx, dy);
        for (const s of [0, 1]) {
          const k = i * 2 + s;
          if (mesh === thread) position.setXYZ(k, spot.x - (dy / long) * (s ? up : -down), spot.y + (dx / long) * (s ? up : -down), spot.z);
          else position.setXYZ(k, spot.x, spot.y - (s ? up : down), spot.z);
          way.setX(k, u);
          side.setX(k, mesh === thread ? s * 2 - 1 : s);
          well.setX(k, held(u));
        }
      }
      for (const a of [position, way, side, well]) a.needsUpdate = true;
    }
  };
  // A star at each time that it was gone over.
  const stars = put(new THREE.PlaneGeometry(1, 1), shine(), 8, REVIEWS.length);

  const sky = new THREE.HemisphereLight("#cfd4ff", "#ffbe8a", 1);
  const sun = new THREE.DirectionalLight("#ffe0bd", 1.6);
  sun.position.set(2, 5, 9);
  scene.add(sky, sun);
  const air = studio(renderer, "#3a4275", "#c98d6a", "#6a3a36", [[-5, 4, 6, 4, 4, "#ffdcae", 6], [6, 2, 5, 3, 6, "#ffc890", 4], [0, 6, 2, 8, 2, "#ffffff", 2]]);
  scene.environment = air.texture;

  let kept: THREE.Texture[] = [];
  let [asked, tall, dark] = [0, false, false];
  const sway = { x: 0, y: 0 };
  const one = new THREE.Object3D();
  const tint = new THREE.Color();
  const [from, spot] = [new THREE.Vector3(), new THREE.Vector3()];
  const [WARM, FIRE] = [new THREE.Color("#ffae55"), new THREE.Color("#ffdf9e")];

  const it = {
    async theme() {
      const mine = ++asked;
      dark = document.documentElement.classList.contains("dark");
      const t = dark ? "night" : "day";
      const got = await Promise.all([picture(`school/${t}-far`), picture(`school/${t}${small ? "-small" : ""}`)]);
      if (mine !== asked) {
        got.forEach((x) => x.dispose());
        return;
      }
      kept.forEach((x) => x.dispose());
      kept = got;
      renderer.setClearColor(new THREE.Color(dark ? "#1d1a33" : "#4a2a2a"));
      [far.value, near.value] = got;
      sky.intensity = dark ? 0.5 : 1;
      sun.intensity = dark ? 0.8 : 1.6;
      scene.environmentIntensity = dark ? 0.7 : 1;
    },

    size(w: number, h: number) {
      renderer.setPixelRatio(Math.min(ratio, 2600 / w));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      tall = camera.aspect < 1;
      lay();
    },

    draw(p: number, come: number, now: number, x: number, y: number, past: number, calm: boolean) {
      const k = calm ? 1 : Math.min(1, past * 3);
      sway.x += ((calm ? 0 : x) - sway.x) * k;
      sway.y += ((calm ? 0 : y) - sway.y) * k;
      const go = ease(0.04, 0.95, p);
      camera.fov = (Math.atan(TAN * Math.min(1, WIDE / camera.aspect) * (0.96 - go * 0.1)) * 360) / Math.PI;
      camera.position.set(sway.x * 0.26, EYE.y - sway.y * 0.12, EYE.z + (1 - come) * 0.5 - go * 0.55);
      camera.lookAt(LOOK.x + sway.x * 0.2, LOOK.y, LOOK.z);
      camera.updateProjectionMatrix();

      // One is lit to begin with, a few while it is recited, and then all of them.
      const many = 1 + ease(0.12, 0.44, p) * 6 + ease(0.44, 0.7, p) * 24;
      const kept_ = ease(0.62, 0.74, p) * (calm ? 0 : 1);
      const voice = loud();
      let [sum, spark] = [0, 0];
      for (let i = 0; i < MANY; i++) {
        const at = PLACES[i];
        const swing = calm ? 0 : Math.sin(now * 0.7 + i * 1.7) * 0.02;
        const on = clamp(many - i) * (i ? 1 : ease(0.35, 0.9, come));
        // It grows dim, and is brought back.
        const turn = ((now + some(i * 3.7) * ROUND) % ROUND) / ROUND;
        const kept = lerp(1, 1 - ease(0.12, 0.9, turn) * 0.82, kept_);
        const flare = kept_ * Math.exp(-turn * 16);
        const quiver = calm ? 1 : 0.94 + 0.06 * Math.sin(now * (5 + some(i) * 3) + i * 9);
        const v = on * kept * quiver * (1 + voice * 0.35);
        sum += v;
        lit.setX(i, clamp(v));

        one.position.copy(at);
        one.rotation.set(0, i * 0.7, swing);
        one.scale.setScalar(1.18);
        one.updateMatrix();
        brass.setMatrixAt(i, one.matrix);
        glass.setMatrixAt(i, one.matrix);
        brass.setColorAt(i, tint.setRGB(0.42 + v * 0.62, 0.4 + v * 0.56, 0.42 + v * 0.4));

        one.quaternion.copy(camera.quaternion);
        one.scale.setScalar(1 + flare * 0.9);
        one.updateMatrix();
        halos.setMatrixAt(i, one.matrix);
        halos.setColorAt(i, tint.copy(WARM).multiplyScalar((v * 0.5 + flare * 0.5) * (dark ? 1 : 0.85)));
        one.scale.setScalar(1 + flare * 0.8);
        one.updateMatrix();
        bloom.setMatrixAt(i, one.matrix);
        bloom.setColorAt(i, tint.copy(FIRE).multiplyScalar(v * 0.62 + flare * 0.6));

        one.position.set(at.x, 0.02, at.z);
        one.rotation.set(0, 0, 0);
        one.scale.setScalar(1 + flare * 0.2);
        one.updateMatrix();
        pools.setMatrixAt(i, one.matrix);
        pools.setColorAt(i, tint.copy(WARM).multiplyScalar(v * (dark ? 0.34 : 0.26) + flare * 0.3));

        // The spark on its way to it, with a tail.
        const left = (1 - turn) * ROUND;
        if (kept_ > 0.2 && left < FLIGHT && spark < 8) {
          along(0.62, from);
          for (let n = 0; n < 9; n++) {
            const f = clamp(1 - left / FLIGHT - n * 0.028);
            const e = f * f * (3 - 2 * f);
            spot.lerpVectors(from, at, e);
            spot.y += Math.sin(e * Math.PI) * 1.5;
            one.position.copy(spot);
            one.quaternion.copy(camera.quaternion);
            one.scale.setScalar(f > 0 ? (0.42 - n * 0.038) * (0.6 + 0.4 * Math.sin(f * Math.PI)) : 0);
            one.updateMatrix();
            sparks.setMatrixAt(spark * 9 + n, one.matrix);
            sparks.setColorAt(spark * 9 + n, tint.copy(FIRE).multiplyScalar(kept_ * (1 - n / 10)));
          }
          spark++;
        }
      }
      sparks.count = spark * 9;
      lit.needsUpdate = true;
      // The thread is drawn from its beginning, and then the strands hang from it.
      lit_.time.value = now;
      lit_.voice.value = voice;
      lit_.grow.value = ease(0.5, 0.68, p) * 1.08;
      veil.visible = thread.visible = stars.visible = lit_.grow.value > 0.001;
      REVIEWS.forEach(([at], i) => {
        along(at + 0.055, spot);
        const on = ease(at, at + 0.06, lit_.grow.value);
        const beat = calm ? 0 : Math.max(0, Math.sin(now * 0.9 - i * 1.1)) ** 6;
        one.position.copy(spot);
        one.quaternion.copy(camera.quaternion);
        one.scale.setScalar(on * (tall ? 0.7 : 1.05) * (1 + beat * 0.5 + voice * 0.5));
        one.updateMatrix();
        stars.setMatrixAt(i, one.matrix);
        stars.setColorAt(i, tint.copy(FIRE).multiplyScalar(on));
      });
      camera.updateMatrixWorld();
      const [w, h] = [canvas.clientWidth, canvas.clientHeight];
      (tall ? [[-1, 2.95], [0, 3.05], [1, 3.15]] : [[-0.42, 1.72], [1.88, 1.92], [4.18, 2.12]]).forEach(([x, y], i) => {
        // Where the window is narrower they are smaller, and nearer to each other.
        const room = tall ? 1 : Math.min(1, Math.max(0.62, (camera.aspect - 0.32) / 1.35));
        spot.set(tall ? x : -0.42 + (x + 0.42) * room, y + (calm ? 0 : Math.sin(now * 0.6 + i * 1.7) * 0.05), 4.4);
        const unit = (room * h) / 2 / (Math.tan((camera.fov * Math.PI) / 360) * spot.distanceTo(camera.position));
        spot.project(camera);
        strand(i, ((spot.x + 1) / 2) * w, ((1 - spot.y) / 2) * h, unit, ease(0.55 + i * 0.03, 0.66 + i * 0.03, p));
      });

      for (const m of [brass, glass, halos, bloom, pools, sparks, stars]) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
      shared.glow.value = (sum / MANY) * (dark ? 1.25 : 0.8);
      renderer.render(scene, camera);
    },

    dispose() {
      asked = -1;
      kept.forEach((t) => t.dispose());
      clear(scene);
      masks.dispose();
      air.dispose();
      renderer.dispose();
    },
  } satisfies Drawn;
  it.size(canvas.clientWidth, canvas.clientHeight);
  await it.theme();
  await renderer.compileAsync(scene, camera).catch(() => {});
  return it;
}
