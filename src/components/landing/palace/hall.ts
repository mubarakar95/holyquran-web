import * as THREE from "three";
import { drawing, shamsa, star, studio } from "@/components/journey/film/kit";
import { ease, lerp, some } from "@/components/journey/film/time";
import { MOST, clear, depths, drawn, GRID, picture, VERTEX, view, WIDE, type Drawn } from "./view";

/*
 * The round hall within the palace. The thirty parts of the mushaf go round in
 * it, each bound on its own, and the one that is asked for comes out and opens.
 */

/** Where the pictures were taken from: tools/palace/hall.ts. */
const EYE = new THREE.Vector3(0, 2.9, 11.6);
const LOOK = new THREE.Vector3(0, 4.1, 0);
const FOV = 56;
const { tan: TAN, sheet } = view(EYE, LOOK, FOV);
export const PARTS = 30;
const STEP = (Math.PI * 2) / PARTS;
/** One part: how wide, how high and how thick. */
const [W, H, D] = [0.7, 0.99, 0.1];
const LEATHER = "#0b4850";
const GOLD = "#f0bd62";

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

/** A cover, stamped in gold with a sunburst and its number. The back has none. */
const cover = (n: number, family: string) =>
  drawing(384, 544, (pen) => {
    const ground = pen.createRadialGradient(192, 272, 40, 192, 272, 340);
    ground.addColorStop(0, "#125f68");
    ground.addColorStop(1, "#07333b");
    pen.fillStyle = ground;
    pen.fillRect(0, 0, 384, 544);
    pen.strokeStyle = pen.fillStyle = GOLD;
    for (const [by, thick] of [[16, 5], [27, 2], [58, 2]]) {
      pen.lineWidth = thick;
      pen.strokeRect(by, by, 384 - by * 2, 544 - by * 2);
    }
    for (let i = 0; i < 40; i++) {
      const [side, k] = [i < 8 ? 0 : i < 20 ? 1 : i < 28 ? 2 : 3, i < 8 ? i / 8 : i < 20 ? (i - 8) / 12 : i < 28 ? (i - 20) / 8 : (i - 28) / 12];
      const [x, y] = [[lerp(43, 341, k), 43], [341, lerp(43, 501, k)], [lerp(341, 43, k), 501], [43, lerp(501, 43, k)]][side];
      star(pen, x, y, 9);
      pen.fill();
    }
    pen.save();
    pen.beginPath();
    pen.rect(62, 62, 260, 420);
    pen.clip();
    for (const [x, y] of [[62, 62], [322, 62], [62, 482], [322, 482]]) shamsa(pen, x, y, 82, 1.4);
    pen.restore();
    shamsa(pen, 192, 272, 122, 1.8);
    if (!n) return;
    pen.fillStyle = "#07333b";
    star(pen, 192, 272, 66, 16, 0.9);
    pen.fill();
    pen.lineWidth = 4;
    pen.stroke();
    pen.fillStyle = "#ffe2a4";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = `${n > 9 ? 78 : 88}px ${family}`;
    pen.fillText(written(n), 192, 274);
  });

export interface HallCast {
  /** The site's Arabic lettering, for the numbers. */
  family: string;
  juz: number;
  /** Told when the part that was asked for lies open, and when it goes back. */
  open: (juz: number, open: boolean) => void;
  /** Where on the page the right leaf of the mushaf lies, and how high it is, by shares of the view. */
  seat: () => { x: number; y: number; high: number };
}

export async function hall(canvas: HTMLCanvasElement, cast: HallCast) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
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

  // The thirty parts. A reader opens each from the right, as Arabic is read.
  const leather = new THREE.MeshStandardMaterial({ color: LEATHER, roughness: 0.5, metalness: 0.1 });
  const gilt = new THREE.MeshStandardMaterial({ color: "#e9bd6f", roughness: 0.42, metalness: 0.75 });
  const paper = new THREE.MeshBasicMaterial({ toneMapped: false });
  const rear = new THREE.MeshStandardMaterial({ map: cover(0, cast.family), roughness: 0.46, metalness: 0.25 });
  const board = new THREE.BoxGeometry(W, H, 0.014);
  const block = new THREE.BoxGeometry(W - 0.03, H - 0.035, D - 0.03);
  const back = new THREE.BoxGeometry(0.016, H, D);
  const ring = new THREE.Group();
  scene.add(ring);
  const parts = Array.from({ length: PARTS }, (_, i) => {
    const group = new THREE.Group();
    const face = new THREE.MeshStandardMaterial({ map: cover(i + 1, cast.family), roughness: 0.46, metalness: 0.25 });
    const skin = leather.clone();
    // It turns on the spine, which is on its right.
    const hinge = new THREE.Group();
    hinge.position.set(W / 2, 0, D / 2);
    const front = new THREE.Mesh(board, [skin, skin, skin, skin, face, skin]);
    front.position.set(-W / 2, 0, -0.007);
    hinge.add(front);
    const behind = new THREE.Mesh(board, [leather, leather, leather, leather, leather, rear]);
    behind.position.z = -D / 2 + 0.007;
    const spine = new THREE.Mesh(back, leather);
    spine.position.x = W / 2 + 0.002;
    const pages = new THREE.Mesh(block, [gilt, gilt, gilt, gilt, paper, paper]);
    pages.position.x = 0.006;
    group.add(hinge, behind, spine, pages);
    group.traverse((o) => {
      o.renderOrder = 3;
      // What is not see-through is drawn before all that is, and the hall would then lie over it.
      if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) m.transparent = true;
    });
    ring.add(group);
    return { group, hinge, skins: [skin, face] };
  });

  const sun = new THREE.DirectionalLight("#ffd9ae", 2.2);
  sun.position.set(-7, 6, 8);
  const sky = new THREE.HemisphereLight("#fff1e2", "#d9a58d", 1.2);
  scene.add(sun, sky);
  const room = studio(renderer, "#8fb0aa", "#ffd6b0", "#b98a78", [[-6, 5, 7, 5, 5, "#ffe6c0", 6], [7, 3, 5, 3, 7, "#ffd9b0", 3], [0, 8, 2, 8, 2, "#ffffff", 2]]);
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
  // `at` is where the ring stands, in parts. `out` is how far the part that is asked for may come.
  let covered = false;
  let seat = cast.seat();
  let [sel, want, at, out, spin, told] = [cast.juz - 1, cast.juz - 1, cast.juz - 1, 1, 0, false];
  const [spot, turn, held, front] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3()];
  const near = (from: number, to: number) => from + ((((to - from) % PARTS) + PARTS * 1.5) % PARTS) - PARTS / 2;

  const it = {
    /** Asks for a part. When it is `quiet` it is only marked, for its page is open already. */
    pick(juz: number, quiet = false) {
      want = juz - 1;
      if (quiet) sel = want;
    },
    /** Told when the page itself lies over the part, which then need not be there. */
    cover(is: boolean) {
      covered = is;
    },
    busy: () => sel !== want || out < 1 || Math.abs(near(at, sel) - at) > 0.001,

    async theme() {
      const mine = ++asked;
      const { classList } = document.documentElement;
      const dark = classList.contains("dark");
      paper.color.set(dark ? "#0f141c" : classList.contains("creme") ? "#fbf7ee" : "#fffdf9");
      const t = dark ? "night" : "day";
      const got = await Promise.all([picture(`hall/${t}-far`), picture(`hall/${t}${small ? "-small" : ""}`)]);
      if (mine !== asked) {
        got.forEach((x) => x.dispose());
        return;
      }
      kept.forEach((x) => x.dispose());
      kept = got;
      [far.value, stone.value] = got;
      shared.night.value = dark ? 1 : 0;
      sun.intensity = dark ? 1.1 : 2.2;
      sun.color.set(dark ? "#ffcf96" : "#ffd9ae");
      sky.intensity = dark ? 0.7 : 1.2;
      scene.environmentIntensity = dark ? 0.6 : 0.9;
      pool.material.opacity = dark ? 0.55 : 0.4;
      heart.material.opacity = dark ? 0.34 : 0.26;
      dust.material.opacity = dark ? 0.7 : 0.9;
    },

    size(w: number, h: number) {
      renderer.setPixelRatio(Math.min(ratio, Math.sqrt(MOST / (w * h))));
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

      // One goes back before the next is brought round.
      if (calm) [sel, out, at] = [want, 1, want];
      else if (sel !== want) {
        out = Math.max(0, out - past * 2.6 - (go < 0.1 ? 1 : 0));
        if (!out) sel = want;
      } else {
        at = lerp(at, near(at, sel), 1 - Math.exp(-past * 5.5));
        if (Math.abs(near(at, sel) - at) < 0.12) out = Math.min(1, out + past * 1.25);
      }
      // Until it is entered, the ring goes round by itself.
      spin = calm ? 0 : (spin + past * 0.75 * (1 - ease(0.03, 0.16, p))) % PARTS;
      const idle = calm ? 0 : lerp(spin > PARTS / 2 ? spin - PARTS : spin, 0, ease(0.06, 0.28, p));
      const forth = go * ease(0, 1, out);

      const r = 3.95;
      ring.position.set(0, tall ? 2.35 : 2.5, 0);
      ring.rotation.set(0.05, 0, 0);
      parts.forEach(({ group, hinge, skins }, i) => {
        const a = (i - at - idle) * STEP;
        const wave = calm ? 0 : Math.sin(now * 0.8 + i * 1.3) * 0.045;
        group.position.set(Math.sin(a) * r, wave + (1 - come) * -1.6 * (0.4 + some(i)), Math.cos(a) * r);
        group.rotation.set(0, a, 0);
        group.scale.setScalar(1);
        let open = 0;
        if (i === sel && forth > 0) {
          // It comes to the reader until its page is as high as the page that takes its place.
          if (forth < 0.98 || calm) seat = cast.seat();
          const half = Math.tan((camera.fov * Math.PI) / 360);
          const off = H / (seat.high * 2 * half);
          front.set((seat.x * 2 - 1) * half * camera.aspect * off, (1 - seat.y * 2) * half * off, -off).applyMatrix4(camera.matrixWorld);
          ring.updateMatrixWorld();
          ring.worldToLocal(front);
          const lift = Math.sin(forth * Math.PI) * 0.5;
          group.position.lerp(front, ease(0, 0.85, forth));
          group.position.y += lift * 0.6;
          held.copy(ring.quaternion).invert().multiply(camera.quaternion);
          group.quaternion.slerp(turn.copy(held), ease(0, 0.8, forth));
          group.scale.setScalar(lerp(1, 1 / ring.scale.x, forth));
          open = ease(0.62, 1, forth);
        }
        // The cover goes as it opens, or it would stand before half of the hall.
        hinge.rotation.y = open * 1.9;
        for (const m of skins) m.opacity = 1 - ease(0.25, 0.8, open);
        hinge.visible = open < 0.8;
        group.visible = !(covered && i === sel && forth > 0.97);
      });
      if ((forth > 0.97) !== told) {
        told = !told;
        cast.open(sel + 1, told);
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
      kept.forEach((x) => x.dispose());
      clear(scene);
      masks.dispose();
      room.dispose();
      renderer.dispose();
    },
  } satisfies Drawn & { pick(juz: number, quiet?: boolean): void; cover(is: boolean): void };
  it.size(canvas.clientWidth, canvas.clientHeight);
  await it.theme();
  await renderer.compileAsync(scene, camera).catch(() => {});
  return it;
}
export type Hall = Awaited<ReturnType<typeof hall>>;
