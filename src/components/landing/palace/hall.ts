import * as THREE from "three";
import { drawing, studio } from "@/components/journey/film/kit";
import { clamp, ease, lerp, some } from "@/components/journey/film/time";
import { isSmall, most } from "./care";
import { clear, depths, drawn, GRID, picture, VERTEX, view, WIDE, type Drawn } from "./view";
import { TALL, volume } from "./volume";

/*
 * The round hall within the palace. The thirty parts of the mushaf go round in
 * it, each bound on its own. One of them comes out, opens as a book does, and
 * its leaves are turned to the pages that are asked for.
 */

/** Where the pictures were taken from: tools/palace/hall.ts. */
const EYE = new THREE.Vector3(0, 2.9, 11.6);
const LOOK = new THREE.Vector3(0, 4.1, 0);
const FOV = 56;
const { tan: TAN, sheet } = view(EYE, LOOK, FOV);
export const PARTS = 30;
const STEP = (Math.PI * 2) / PARTS;
/** How far from the middle they stand, and the one that is taken out: the first. */
const [ROUND, OUT] = [3.95, 0];
/** How large a part is, for one that is as high as volume.ts makes it. */
const SIZE = 0.66;

const FAR = `varying vec2 v; uniform sampler2D map; void main() { gl_FragColor = vec4(texture2D(map, v).rgb, 1.0); }`;
const STONE = `varying vec2 v; uniform sampler2D map, masks; uniform float dim, night, time;
void main() {
  vec3 c = texture2D(map, v).rgb;
  // The gold of the dome catches the light as it goes by.
  float gold = smoothstep(0.1, 0.32, c.r - c.b) * smoothstep(0.62, 0.72, v.y);
  c += c * gold * (0.25 + 0.55 * pow(0.5 + 0.5 * sin(v.x * 9.0 - time * 0.55 + v.y * 5.0), 6.0));
  gl_FragColor = vec4(c * mix(1.0, 0.72, dim), mix(texture2D(masks, v).r, texture2D(masks, v).g, night));
}`;

/** The number of a part as it is written in the mushaf. */
const written = (n: number) => String(n).replace(/\d/g, (d) => String.fromCharCode(0x660 + +d));

/** The numbers of the parts in gold, for the medallion of each cover: six in a row. */
const [ROW, CELL] = [6, 160];
const numbers = (family: string) =>
  drawing(CELL * ROW, CELL * 5, (pen) => {
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    for (let i = 0; i < PARTS; i++) {
      const [x, y] = [((i % ROW) + 0.5) * CELL, (Math.floor(i / ROW) + 0.5) * CELL];
      const gold = pen.createLinearGradient(0, y - 50, 0, y + 50);
      ["#ffedb8", "#dfb257", "#f6d488"].forEach((c, k) => gold.addColorStop(k / 2, c));
      pen.font = `${i > 8 ? 92 : 104}px ${family}`;
      pen.fillStyle = "#1a0512";
      pen.fillText(written(i + 1), x + 1, y + 7);
      pen.fillStyle = gold;
      pen.fillText(written(i + 1), x, y + 4);
    }
  });
/** A small sheet with one of them on it. */
const numbered = (i: number) => {
  const g = new THREE.PlaneGeometry(0.29, 0.29);
  const uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % ROW) + uv.getX(k)) / ROW, 1 - (Math.floor(i / ROW) + 1 - uv.getY(k)) / 5);
  return g;
};

export interface HallCast {
  /** The site's Arabic lettering, for the numbers. */
  family: string;
  /** The page on the right where it opens, and all those that it will be turned to. */
  page: number;
  pages: number[];
  /** Told the page that it lies open at, or none while it moves. */
  open: (page: number) => void;
  /** Where on the page the two leaves of the mushaf lie, and how high they are, by shares of the view. */
  seat: () => { x: number; y: number; high: number };
}

export async function hall(canvas: HTMLCanvasElement, cast: HallCast) {
  const small = isSmall();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  // To ask whether each shader is well holds the page up until the graphics card has answered.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.toneMapping = THREE.NeutralToneMapping;
  const ratio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5);
  const [masks, depth] = await Promise.all([picture("hall/masks"), depths("hall"), document.fonts.load(`60px ${cast.family}`, written(1234567890)).catch(() => [])]);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, WIDE, 0.1, 400);
  scene.add(camera);
  const shared = { time: { value: 0 }, night: { value: 0 }, dim: { value: 0 }, masks: { value: masks } };
  const layer = (order: number, geometry: THREE.BufferGeometry, fragmentShader: string) => {
    const map: THREE.IUniform = { value: null };
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms: { map, ...shared }, transparent: order > 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return map;
  };
  const far = layer(0, sheet(9, 9, () => 90, -0.1, 1.1, -0.2, 1.2), FAR);
  const stone = layer(1, sheet(...GRID, depth(0)), STONE);

  // The light that the parts stand in, on the dais and in the air.
  const glow = drawn(256, 256, (pen) => {
    const g = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(255,232,186,.95)");
    g.addColorStop(0.4, "rgba(255,208,140,.35)");
    g.addColorStop(1, "rgba(255,190,120,0)");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 256, 256);
  });
  const light = (w: number, h: number, order: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  };
  const pool = light(8.4, 8.4, 2);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.5;
  const heart = light(7, 7, 2);
  heart.position.set(0, 2.5, -0.5);

  // The thirty parts, bound alike. The one that is taken from among them is the one that opens.
  const book = await volume(cast.family);
  const { leather, spine, stack } = book.materials;
  // What is not see-through is drawn before all that is, and the hall would then lie over it.
  for (const m of [leather, spine, stack]) m.transparent = true;
  const ring = new THREE.Group();
  scene.add(ring);
  const shelf = [[book.shut.boards, leather], [book.shut.block, stack], [book.shut.spine, spine]].map(([g, m]) => {
    const mesh = new THREE.InstancedMesh(g as THREE.BufferGeometry, m as THREE.Material, PARTS);
    mesh.renderOrder = 3;
    mesh.frustumCulled = false;
    ring.add(mesh);
    return mesh;
  });
  const gilt = new THREE.MeshBasicMaterial({ map: numbers(cast.family), transparent: true, depthWrite: false, toneMapped: false });
  const marks = Array.from({ length: PARTS }, (_, i) => {
    const mesh = new THREE.Mesh(numbered(i), gilt);
    mesh.renderOrder = 3.5;
    ring.add(mesh);
    return mesh;
  });
  const mark = new THREE.Mesh(numbered(OUT), gilt);
  book.on(mark);
  scene.add(book.group);
  book.group.traverse((o) => {
    o.renderOrder = o === mark ? 5.5 : 5;
    if (o instanceof THREE.Mesh) (o.material as THREE.Material).transparent = true;
  });
  // It keeps the light off what is behind it.
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: drawn(128, 128, (pen) => {
    const g = pen.createRadialGradient(64, 64, 14, 64, 64, 64);
    g.addColorStop(0, "rgba(14,5,18,.85)");
    g.addColorStop(1, "rgba(14,5,18,0)");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 128, 128);
  }), transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  shade.renderOrder = 4;
  scene.add(shade);

  const sun = new THREE.DirectionalLight("#ffd9ae", 2.4);
  sun.position.set(-6, 6, 9);
  const sky = new THREE.HemisphereLight("#e9dcff", "#ffcfb0", 1);
  scene.add(sun, sky);
  const room = studio(renderer, "#c9b4e6", "#ffcfa6", "#b98a78", [[-6, 5, 7, 5, 5, "#ffe6c0", 7], [7, 3, 5, 3, 7, "#d9c8ff", 3], [0, 8, 2, 8, 2, "#ffffff", 3]]);
  scene.environment = room.texture;

  // Dust in the sunbeams.
  const many = small ? 60 : 130;
  const specks = new THREE.BufferGeometry();
  specks.setAttribute("position", new THREE.BufferAttribute(new Float32Array(many * 3), 3));
  const dust = new THREE.Points(specks, new THREE.PointsMaterial({ map: glow, size: 0.075, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  dust.renderOrder = 6;
  dust.frustumCulled = false;
  scene.add(dust);

  let kept: THREE.Texture[] = [];
  let [asked, tall] = [0, false];
  const sway = { x: 0, y: 0 };
  /** How far it has come out and opened, which takes its time however fast the page goes. */
  let [forth, spin, told] = [0, 0, 0];
  let want = cast.page;
  let leaves: THREE.Texture[] = [];
  const spot = new THREE.Vector3();
  const [turn, one, front, ahead] = [new THREE.Quaternion(), new THREE.Object3D(), new THREE.Vector3(), new THREE.Vector3()];
  const [lean, tip] = [new THREE.Quaternion(), new THREE.Euler()];

  const it = {
    /** Asks for two pages, by the number of the one on the right. */
    pick(page: number) {
      want = page;
    },
    busy: () => book.lies() !== want,

    async theme() {
      const mine = ++asked;
      const { classList } = document.documentElement;
      const dark = classList.contains("dark");
      const paper = dark ? "dark" : classList.contains("creme") ? "creme" : "light";
      const t = dark ? "night" : "day";
      const pair = (n: number) => Promise.all([picture(`leaves/${n}-${paper}`), picture(`leaves/${n + 1}-${paper}`)]);
      const [open, ...got] = await Promise.all([pair(want), picture(`hall/${t}-far`), picture(`hall/${t}${small ? "-small" : ""}`)]);
      if (mine !== asked) {
        [...open, ...got].forEach((x) => x.dispose());
        return;
      }
      const old = leaves;
      leaves = [];
      const bind = (n: number, two: THREE.Texture[]) => {
        for (const x of two) {
          x.anisotropy = 8;
          renderer.initTexture(x);
        }
        leaves.push(...two);
        book.paint(n, [two[0], two[1]], dark);
      };
      bind(want, open);
      // The other pages come after, for they are not seen yet.
      void Promise.all(cast.pages.filter((n) => n !== want).map(async (n) => {
        const two = await pair(n);
        if (mine === asked) bind(n, two);
        else two.forEach((x) => x.dispose());
      })).catch(() => {}).finally(() => old.forEach((x) => x.dispose()));
      kept.forEach((x) => x.dispose());
      kept = got;
      [far.value, stone.value] = got;
      shared.night.value = dark ? 1 : 0;
      sun.intensity = dark ? 1.1 : 2.4;
      sun.color.set(dark ? "#ffcf96" : "#ffd9ae");
      sky.intensity = dark ? 0.7 : 1.2;
      scene.environmentIntensity = dark ? 0.6 : 0.9;
      pool.material.opacity = dark ? 0.55 : 0.4;
      heart.material.opacity = dark ? 0.34 : 0.26;
      dust.material.opacity = dark ? 0.7 : 0.9;
    },

    size(w: number, h: number) {
      renderer.setPixelRatio(Math.min(ratio, Math.sqrt(most() / (w * h))));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      tall = camera.aspect < 1;
      camera.fov = (Math.atan(TAN * Math.min(1, WIDE / camera.aspect) * 0.95) * 360) / Math.PI;
      ring.scale.setScalar(tall ? 0.78 : 1);
    },

    draw(p: number, come: number, now: number, x: number, y: number, past: number, calm: boolean) {
      shared.time.value = now;
      const k = calm ? 1 : Math.min(1, past * 3);
      sway.x += ((calm ? 0 : x) - sway.x) * k;
      sway.y += ((calm ? 0 : y) - sway.y) * k;
      const go = ease(0.12, 0.42, p);
      shared.dim.value = go;
      camera.position.set(sway.x * 0.42, EYE.y - sway.y * 0.14 + (calm ? 0 : Math.sin(now * 0.3) * 0.04), EYE.z + (1 - come) * 0.3 - ease(0, 0.6, p) * 1.5);
      camera.lookAt(LOOK.x + sway.x * 0.2, LOOK.y - go * 0.35, LOOK.z);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      // Until it is entered, the ring goes round by itself.
      spin = calm ? 0 : (spin + past * 0.75 * (1 - ease(0.02, 0.1, p))) % PARTS;
      const idle = calm ? 0 : lerp(spin > PARTS / 2 ? spin - PARTS : spin, 0, ease(0.03, 0.15, p));
      const to = clamp((p - 0.11) / 0.3);
      forth = calm ? to : forth + clamp(to - forth, -past / 1.7, past / 2.6);
      const fly = ease(0, 0.4, forth);
      const open = clamp((forth - 0.3) / 0.7);

      ring.position.set(0, tall ? 2.35 : 2.5, 0);
      ring.rotation.set(0.05, 0, 0);
      const large = ring.scale.x;
      for (let i = 0; i < PARTS; i++) {
        const a = (i - OUT - idle) * STEP;
        const wave = calm ? 0 : Math.sin(now * 0.8 + i * 1.3) * 0.045;
        one.position.set(Math.sin(a) * ROUND, wave + (1 - come) * -1.6 * (0.4 + some(i)), Math.cos(a) * ROUND);
        one.rotation.set(0, a, 0);
        one.scale.setScalar(SIZE);
        one.updateMatrix();
        if (i === OUT) {
          // Where it stands among the others, which is where it starts from.
          front.copy(one.position);
          turn.copy(one.quaternion);
          one.scale.setScalar(0);
          one.updateMatrix();
        }
        for (const mesh of shelf) mesh.setMatrixAt(i, one.matrix);
        marks[i].visible = i !== OUT;
        marks[i].position.copy(one.position).addScaledVector(ahead.set(Math.sin(a), 0, Math.cos(a)), book.shut.front * SIZE);
        marks[i].rotation.copy(one.rotation);
        marks[i].scale.setScalar(SIZE);
      }
      for (const mesh of shelf) mesh.instanceMatrix.needsUpdate = true;

      // The one that is taken comes to the reader until its pages are as large as those that will lie on it.
      const seat = cast.seat();
      const half = Math.tan((camera.fov * Math.PI) / 360);
      const scale = SIZE * large;
      const off = (TALL * scale) / (seat.high * 2 * half);
      ring.updateMatrixWorld();
      ring.localToWorld(front);
      spot.set((seat.x * 2 - 1) * half * camera.aspect * off, (1 - seat.y * 2) * half * off, -off).applyMatrix4(camera.matrixWorld);
      const rise = Math.sin(fly * Math.PI);
      book.group.position.lerpVectors(front, spot, fly);
      book.group.position.y += rise * 0.42;
      turn.premultiply(ring.quaternion).slerp(camera.quaternion, fly);
      // It is held a little askew on its way, so that its spine is seen, and leans back as it opens.
      const ajar = Math.sin(ease(0.02, 0.98, open) * Math.PI);
      tip.set(rise * 0.1 - ajar * 0.34, -rise * 0.62 - ajar * 0.1, rise * 0.05);
      book.group.quaternion.copy(turn).multiply(lean.setFromEuler(tip));
      book.group.scale.setScalar(scale * lerp(1, 0.74, Math.max(ajar, book.turns() * 0.8)));
      book.update(open, calm ? 9 : past);
      if (forth < 0.3) {
        if (book.lies() !== want) book.turn(want, true);
      } else if (forth === 1 && book.lies() && book.lies() !== want) book.turn(want, calm);
      shade.position.copy(book.group.position).addScaledVector(camera.getWorldDirection(ahead), 0.35);
      shade.quaternion.copy(camera.quaternion);
      shade.scale.set(lerp(1.5, 3.6, open) * scale, 2.5 * scale, 1);
      shade.material.opacity = fly * 0.75;

      const lies = forth === 1 ? book.lies() : 0;
      if (lies !== told) {
        told = lies;
        cast.open(told);
      }

      pool.scale.setScalar(1 + (calm ? 0 : Math.sin(now * 0.9) * 0.03));
      heart.quaternion.copy(camera.quaternion);
      const place = specks.attributes.position;
      for (let i = 0; i < many; i++) {
        const [a, b, c] = [some(i * 1.9), some(i * 4.3), some(i * 6.1)];
        const up = (b + now * (0.008 + a * 0.014)) % 1;
        spot.set((a - 0.5) * 15 + Math.sin(now * 0.2 + i) * 0.5, up * 7, lerp(-8, 8, c));
        place.setXYZ(i, spot.x, spot.y, spot.z);
      }
      place.needsUpdate = true;
      renderer.render(scene, camera);
    },

    dispose() {
      asked = -1;
      [...kept, ...leaves].forEach((x) => x.dispose());
      clear(scene);
      masks.dispose();
      room.dispose();
      renderer.dispose();
    },
  } satisfies Drawn & { pick(page: number): void };
  it.size(canvas.clientWidth, canvas.clientHeight);
  await it.theme();
  await renderer.compileAsync(scene, camera).catch(() => {});
  return it;
}
export type Hall = Awaited<ReturnType<typeof hall>>;
