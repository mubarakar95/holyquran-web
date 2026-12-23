import * as THREE from "three";
import { juzOfPage } from "@/lib/pages";
import { CITY, city, type Tower } from "./city";
import { clouds, type Puff } from "./clouds";
import { grain } from "./grain";
import { lights, STAR } from "./lights";
import { light, sky } from "./look";
import { arcade, AXIS } from "./pages";
import { between, clamp, ease, END, HOLD, lerp, some } from "./time";
import { firstWord } from "./word";
import { mirrored, world } from "./world";

export interface Cast {
  /** The first word that was sent down. */
  word: string;
  /** The seven ayahs of Al-Fatihah. */
  opening: string[];
  /** The site's Arabic lettering. */
  family: string;
}

interface Key { at: number; from: [number, number, number]; to: [number, number, number]; wide: number }
const Z = CITY.z;
/** Where the camera stands, what it looks at, and how wide it sees. */
const PATH: Key[] = [
  { at: 0, from: [0, 1.1, 13], to: [0, 5.6, -30], wide: 40 },
  { at: 0.9, from: [-4.5, 1.2, 5], to: [0.2, 3.6, -16], wide: 40 },
  { at: 1.6, from: [-7.6, 1.5, -3], to: [0.4, 2.9, -14.4], wide: 40 },
  { at: 2.5, from: [3.4, 2, 0.6], to: [0, 3.1, -14], wide: 40 },
  { at: 3.1, from: [0.8, 4.4, -6], to: [0, 7.4, -40], wide: 46 },
  { at: 3.7, from: [0, AXIS - 0.4, -27], to: [0, AXIS, -70], wide: 56 },
  { at: 5.7, from: [0, AXIS - 0.6, -146], to: [0, AXIS + 0.4, -200], wide: 58 },
  { at: 6.7, from: [0, 5.2, -196], to: [0, 14, -262], wide: 52 },
  { at: 7.8, from: [-2.2, 4.4, -205], to: [0, 16.5, STAR.z], wide: 46 },
  { at: HOLD, from: [0, 4.6, -212], to: [0, 18.6, STAR.z], wide: 46 },
  { at: 9.85, from: [0, 14, -232], to: [0, 20, STAR.z], wide: 44 },
  { at: 10.45, from: [0, 21, -270], to: [0, 26, -330], wide: 50 },
  { at: 11.2, from: [-4, 34, -296], to: [0, 33, -360], wide: 42 },
  { at: 12, from: [-34, 62, -342], to: [0, 6, Z], wide: 40 },
  { at: 13, from: [-46, 52, Z + 58], to: [0, 5.5, Z], wide: 36 },
  { at: END, from: [0, 50, Z + 80], to: [0, 5.6, Z], wide: 36 },
];

const at3 = (read: (k: Key) => number, t: number) => {
  let i = PATH.findIndex((k) => k.at > t);
  if (i < 0) return read(PATH[PATH.length - 1]);
  i = Math.max(1, i);
  const [p, a, b, n] = [PATH[Math.max(0, i - 2)], PATH[i - 1], PATH[i], PATH[Math.min(PATH.length - 1, i + 1)]];
  const long = b.at - a.at;
  const x = clamp((t - a.at) / long);
  // A curve through every key, that leaves each one the way it came.
  const [va, vb] = [read(a), read(b)];
  const ma = a === p ? 0 : ((vb - read(p)) / (b.at - p.at)) * long;
  const mb = b === n ? 0 : ((read(n) - va) / (n.at - a.at)) * long;
  const [x2, x3] = [x * x, x * x * x];
  return (2 * x3 - 3 * x2 + 1) * va + (x3 - 2 * x2 + x) * ma + (3 * x2 - 2 * x3) * vb + (x3 - x2) * mb;
};

export interface View { x: number; z: number; near: number; turn: number }

/** Everything there is to see on the journey, from the first word to the city. */
export async function film(canvas: HTMLCanvasElement, cast: Cast, told: (share: number) => void) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  let ratio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.75);
  const rest = () => new Promise((done) => setTimeout(done, 0));
  told(0.08);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2("#fff", 0.0022);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.3, 2000);
  const load = new THREE.TextureLoader();
  const sheets = await Promise.all(
    ["light", "dark"].map(async (name) => {
      const t = await load.loadAsync(`/landing/juzs-${name}.webp`);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    }),
  );
  told(0.4);
  await document.fonts.load(`100px ${cast.family}`, cast.word + cast.opening.join("")).catch(() => []);
  told(0.5);

  sky.uGrain.value = grain();
  const around = world();
  const word = firstWord(cast.word, cast.family);
  word.group.position.z = -14;
  await rest();
  told(0.62);
  const pages = arcade((page) => juzOfPage(page) - 1);
  const night = lights();
  await rest();
  told(0.7);

  const puffs: Puff[] = [];
  for (let i = 0; i < 78; i++) {
    // A way through the middle of them, up and out.
    const z = -272 - some(i) * 92;
    const side = some(i + 40) - 0.5;
    puffs.push({ x: side * 120, y: 26 + (some(i + 80) - 0.5) * 46 + (Math.abs(side) < 0.12 ? -14 : 0), z, big: 17 + some(i + 9) * 24, much: 0.92 });
  }
  const over = clouds(puffs);
  const texture = over.puff();
  const low: Puff[] = [];
  for (let i = 0; i < 46; i++) {
    const a = some(i + 300) * Math.PI * 2;
    const r = 78 + some(i + 330) * 90;
    if (Math.cos(a) > 0.45) continue;
    low.push({ x: CITY.x + Math.sin(a) * r, y: 3 + some(i + 360) * 13, z: CITY.z + Math.cos(a) * r, big: 24 + some(i + 390) * 34, much: 0.78 });
  }
  const mist = clouds(low);
  over.uniforms.uPuff.value = mist.uniforms.uPuff.value = texture;
  await rest();
  told(0.78);
  const island = city(cast.opening, cast.family);
  await rest();
  told(0.9);
  scene.add(around.group, word.group, pages.mesh, night.group, over.mesh, mist.mesh, island.group);

  let [dark, creme] = [false, false];
  let room: THREE.WebGLRenderTarget | null = null;
  let [wide, high] = [1, 1];

  const film = {
    /** Where the journey is, and where it is going. */
    now: 0,
    to: 0,
    /** From 0 to 1, how much of the light has been brought back. */
    back: 0,
    calm: false,
    mouse: { x: 0, y: 0 },
    /** How the city is looked at, once it is reached. */
    view: { x: 0, z: 0, near: 1, turn: 0 } as View,
    towers: island.towers,

    /** Takes on the light that the site is in. */
    theme() {
      const { classList } = document.documentElement;
      dark = classList.contains("dark");
      creme = classList.contains("creme");
      const old = room;
      room = mirrored(renderer, dark);
      scene.environment = room.texture;
      old?.dispose();
      pages.uniforms.uPages.value = sheets[+dark];
      for (const u of [pages.uniforms.uDark, over.uniforms.uDark, mist.uniforms.uDark]) u.value = +dark;
      word.theme(dark);
      island.theme(dark);
      renderer.shadowMap.needsUpdate = true;
    },

    size(w: number, h: number) {
      [wide, high] = [w, h];
      renderer.setPixelRatio(Math.min(ratio, 2600 / w));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
    },

    /** Draws the moment `now`. */
    draw(time: number) {
      const t = film.now;
      const v = seen;
      const pix = (renderer.getPixelRatio() * high) / 900;
      sky.uTime.value = time;
      light(t, dark, creme);
      (scene.fog as THREE.FogExp2).color.copy(sky.uLow.value).lerp(sky.uMid.value, 0.5);

      // The camera. Upright windows stand farther back, for as much to be in them.
      const k = film.calm ? 1 : 0.12;
      v.x += (film.view.x - v.x) * k;
      v.z += (film.view.z - v.z) * k;
      v.near += (film.view.near - v.near) * k;
      v.turn += (film.view.turn - v.turn) * k;
      const slim = clamp(1.25 / camera.aspect, 1, 2.2);
      const from = eye.set(at3((p) => p.from[0], t), at3((p) => p.from[1], t), at3((p) => p.from[2], t));
      const to = look.set(at3((p) => p.to[0], t), at3((p) => p.to[1], t), at3((p) => p.to[2], t));
      const there = ease(END - 1.2, END - 0.15, t);
      if (slim > 1) from.sub(to).multiplyScalar(1 + (slim - 1) * (between(0.2, 0.9, 2.6, 3.1, t) * 0.62 + between(8.2, 9.1, 10, 10.4, t) * 0.5 + ease(11.3, 12, t) * 0.42)).add(to);
      // And their words are at the foot, so what they are about goes up.
      to.y -= (slim - 1) * between(1.2, 1.8, 2.6, 3, t) * 1.9;
      if (there > 0) {
        const move = from.sub(to);
        move.multiplyScalar(lerp(1, 1 / v.near, there)).applyAxisAngle(UP, v.turn * there);
        move.y = lerp(move.y, move.y * (1.12 - 0.12 * v.near), there);
        to.x += v.x * there;
        to.z += v.z * there;
        from.add(to);
      }
      const hand = film.calm ? 0 : 1;
      camera.fov = 2 * THREE.MathUtils.RAD2DEG * Math.atan(Math.tan((at3((p) => p.wide, t) * THREE.MathUtils.DEG2RAD) / 2) * Math.min(slim, 1.42));
      camera.updateProjectionMatrix();
      camera.position.copy(from);
      camera.lookAt(to);
      camera.translateX(sway.x * hand * lerp(0.55, 1.6, there));
      camera.translateY(-sway.y * hand * lerp(0.28, 0.9, there));
      if (!there) camera.lookAt(to);
      camera.position.y = Math.max(0.7, camera.position.y);
      camera.updateMatrixWorld();
      around.follow(camera);

      word.group.visible = t < 3.5;
      if (word.group.visible) word.update(ease(0.45, 1.5, t) + ease(2.6, 3.5, t) * 2.8, -0.12 + 0.1 * Math.sin(time * 0.25) * hand, time);

      const gone = ease(5.9, 7, t);
      pages.mesh.visible = t > 2.2 && gone < 1;
      pages.uniforms.uBorn.value = clamp((t - 2.2) / 1.1);
      pages.uniforms.uEye.value = camera.position.z;
      pages.uniforms.uGone.value = gone;

      const back = Math.max(film.back, ease(HOLD + 0.02, HOLD + 0.5, t));
      night.group.visible = t > 5.7 && t < 10.7;
      night.uniforms.uBorn.value = ease(5.8, 7.1, t);
      night.uniforms.uGone.value = ease(7.6, HOLD - 0.15, t);
      night.uniforms.uBack.value = back;
      night.uniforms.uOut.value = ease(10.3, 10.6, t);
      night.uniforms.uPix.value = pix;

      over.mesh.visible = t > 10 && t < 13;
      over.uniforms.uMuch.value = ease(10.1, 10.6, t) * (1 - ease(11.9, 12.8, t));
      const ashore = t > 10.9;
      // The metal of the word wants the whole of the sky in it, and the walls of the city want shadows.
      scene.environmentIntensity = (dark ? 1.25 : 0.8) * (ashore ? (dark ? 0.24 : 0.45) : 1);
      island.group.visible = mist.mesh.visible = ashore;
      mist.uniforms.uMuch.value = ease(11, 11.8, t);
      if (ashore) {
        island.update(time);
        island.shining.value = pix;
        island.strong.value = ease(12, 13, t);
      }
      if (ashore && !shaded) renderer.shadowMap.needsUpdate = shaded = true;
      renderer.render(scene, camera);
    },

    /** Moves on by so many seconds. */
    step(past: number) {
      const k = 1 - Math.exp(-past * 5.2);
      film.now = Math.abs(film.to - film.now) < 0.0006 ? film.to : film.now + (film.to - film.now) * k;
      sway.x += (film.mouse.x - sway.x) * Math.min(1, past * 3);
      sway.y += (film.mouse.y - sway.y) * Math.min(1, past * 3);
    },

    /** The tower under a point of the window, both from -1 to 1. */
    under(x: number, y: number): Tower | null {
      ray.setFromCamera(point.set(x, y), camera);
      let [near, found] = [Infinity, null as Tower | null];
      for (const tower of island.towers) {
        box.min.set(tower.x - tower.wide, tower.y, tower.z - tower.wide);
        box.max.set(tower.x + tower.wide, tower.top, tower.z + tower.wide);
        const hit = ray.ray.intersectBox(box, spot);
        const away = hit ? hit.distanceTo(camera.position) : Infinity;
        if (away < near) [near, found] = [away, tower];
      }
      return found;
    },

    /** Where the top of a tower is in the window, in CSS pixels. */
    over(tower: Tower): [number, number] {
      spot.set(tower.x, tower.top + 0.4, tower.z).project(camera);
      return [((spot.x + 1) / 2) * wide, ((1 - spot.y) / 2) * high];
    },

    light: island.light,

    /** Moves the city under you, as the window sees it. */
    move(x: number, y: number) {
      const v = film.view;
      const [s, c] = [Math.sin(v.turn), Math.cos(v.turn)];
      v.x = clamp(v.x + x * c + y * s, -34, 34);
      v.z = clamp(v.z - x * s + y * c, -34, 34);
    },
    nearer: (by: number) => void (film.view.near = clamp(film.view.near * by, 0.8, 3.4)),
    turn: (by: number) => void (film.view.turn += by),
    /** Goes to a surah, and says whether there is one. */
    visit(id: number) {
      const tower = island.towers.find((s) => s.id === id);
      if (tower) film.view = { ...film.view, x: tower.x - CITY.x, z: tower.z - CITY.z, near: 2.1 };
      return !!tower;
    },
    leave: () => void (film.view = { x: 0, z: 0, near: 1, turn: 0 }),
    bring: (back: number) => void (film.back = back),
    point(x: number, y: number) {
      film.mouse.x = x;
      film.mouse.y = y;
    },

    /** A slow machine gets fewer dots. */
    lighter() {
      if (ratio <= 1) return false;
      ratio = Math.max(1, ratio * 0.8);
      film.size(wide, high);
      return true;
    },

    dispose() {
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.LineSegments)) return;
        o.geometry.dispose();
        for (const m of [o.material].flat() as THREE.Material[]) m.dispose();
      });
      sheets.forEach((s) => s.dispose());
      texture.dispose();
      sky.uGrain.value?.dispose();
      room?.dispose();
      renderer.dispose();
    },
  };

  const [eye, look, spot] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const UP = new THREE.Vector3(0, 1, 0);
  const seen: View = { ...film.view };
  const sway = { x: 0, y: 0 };
  const ray = new THREE.Raycaster();
  const point = new THREE.Vector2();
  const box = new THREE.Box3();
  let shaded = false;

  film.theme();
  film.size(canvas.clientWidth, canvas.clientHeight);
  // Every program is made ready now, for nothing to stop on the way.
  for (const thing of scene.children) thing.visible = true;
  await renderer.compileAsync(scene, camera).catch(() => {});
  told(0.97);
  // And everything is sent to the card once, out of sight.
  for (const t of [2, 4.4, 8, 11, END]) {
    film.now = t;
    film.draw(0);
    await rest();
  }
  film.now = 0;
  film.draw(0);
  told(1);
  return film;
}

export type Film = Awaited<ReturnType<typeof film>>;
