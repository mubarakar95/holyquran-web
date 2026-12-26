import * as THREE from "three";
import { CITY, city, type Building } from "./city";
import { clouds, type Puff } from "./clouds";
import { light, sky } from "./look";
import type { Lettering } from "./mushaf";
import { clamp, ease, lerp, some, through } from "./time";
import { mirrored, world } from "./world";

/** The city's own clock runs from 8, over the clouds, to 14, among the towers. */
const FROM = 8;
const LAST = 14;
const Z = CITY.z;

interface Key { at: number; from: [number, number, number]; to: [number, number, number]; wide: number }
/** Where the camera stands, what it looks at, and how wide it sees. */
const PATH: Key[] = [
  { at: FROM, from: [40, 118, Z + 42], to: [30, 0, Z - 6], wide: 40 },
  { at: 10.4, from: [36, 126, Z + 50], to: [24, 0, Z - 4], wide: 40 },
  { at: 11.25, from: [2, 116, Z + 80], to: [4, 2, Z], wide: 40 },
  { at: 12, from: [-34, 62, Z + 88], to: [0, 6, Z], wide: 40 },
  { at: 13, from: [-48, 54, Z + 60], to: [0, 5.5, Z], wide: 36 },
  { at: LAST, from: [0, 60, Z + 89], to: [0, 3.4, Z + 3], wide: 36 },
];
const line = (read: (k: Key) => number) => PATH.map((k) => [k.at, read(k)] as const);
const [FX, FY, FZ, TX, TY, TZ, WIDE] = [line((k) => k.from[0]), line((k) => k.from[1]), line((k) => k.from[2]), line((k) => k.to[0]), line((k) => k.to[1]), line((k) => k.to[2]), line((k) => k.wide)];

export interface View { x: number; z: number; near: number; turn: number; tilt: number }
const REST: View = { x: 0, z: 0, near: 1, turn: 0, tilt: 0 };

/** What stands for the city where there is none. */
const NOWHERE = () => ({ group: new THREE.Group(), buildings: [], light() {}, theme() {}, update() {}, shining: { value: 0 }, strong: { value: 0 } }) as ReturnType<typeof city>;

/** The last act: down through the clouds, to a city with a building for each place of the site. */
export function shore(renderer: THREE.WebGLRenderer, cast: Pick<Lettering, "opening" | "family"> & { bare?: boolean }) {
  const scene = new THREE.Scene();
  const haze = new THREE.FogExp2("#fff", 0.0022);
  scene.fog = haze;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.3, 2000);
  const around = world();

  // Thick where the words are, and thin on the left, for the city to show through.
  const puffs: Puff[] = [];
  for (let i = 0; i < 130; i++) {
    const [k, inner] = [some(i + 7), i < 74];
    const y = 34 + k * 42;
    // Along the line from the camera to what it looks at.
    const [mx, mz] = [lerp(30, 40, y / 118), lerp(-6, 42, y / 118)];
    const a = some(i + 90) * Math.PI * 2;
    const r = inner ? Math.sqrt(some(i + 40)) * 25 : 26 + some(i + 40) * 34;
    const x = Math.cos(a) * r * 1.5;
    if (!inner && x < -14 && some(i + 60) > 0.34) continue;
    puffs.push({ x: mx + x, y, z: Z + mz + Math.sin(a) * r * 0.75, big: inner ? 21 + some(i + 9) * 17 : 13 + some(i + 9) * 15, much: inner ? 0.94 : 0.8 });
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
  const island: ReturnType<typeof city> = cast.bare ? NOWHERE() : city(cast);
  scene.add(around.group, over.mesh, mist.mesh, island.group);

  let [dark, creme, shaded] = [false, false, false];
  let room: THREE.WebGLRenderTarget | null = null;
  let [wide, high] = [1, 1];
  const [eye, look, spot] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const UP = new THREE.Vector3(0, 1, 0);
  const seen = { ...REST };
  const ray = new THREE.Raycaster();
  const point = new THREE.Vector2();
  const box = new THREE.Box3();
  const ground = new THREE.Plane(UP, 0);

  const it = {
    scene,
    camera,
    /** How the city is looked at, once it is reached. */
    view: { ...REST },
    buildings: island.buildings,
    /** Whether it is looked at in any other way than it was at first. */
    get moved() {
      const { near, turn, tilt } = it.view;
      return near > 1.2 || Math.abs(turn) > 0.12 || Math.abs(tilt) > 0.12;
    },
    light: island.light,

    theme(isDark: boolean, isCreme: boolean) {
      [dark, creme] = [isDark, isCreme];
      const old = room;
      room = mirrored(renderer, dark);
      scene.environment = room.texture;
      scene.environmentIntensity = dark ? 0.3 : 0.36;
      old?.dispose();
      mist.uniforms.uDark.value = +dark;
      island.theme(dark);
      shaded = false;
    },
    size(w: number, h: number) {
      [wide, high] = [w, h];
      camera.aspect = w / h;
    },

    draw(now: number, time: number, past: number, sway: { x: number; y: number }, calm: boolean) {
      const t = clamp(now, FROM, LAST);
      const v = seen;
      sky.uTime.value = time;
      light(t, dark, creme);
      haze.color.copy(sky.uLow.value).lerp(sky.uMid.value, 0.5);
      // The camera. Upright windows stand farther back, for as much to be in them.
      const k = calm ? 1 : 1 - Math.exp(-past * 7);
      for (const way of ["x", "z", "near", "turn", "tilt"] as const) v[way] += (it.view[way] - v[way]) * k;
      const slim = clamp(1.25 / camera.aspect, 1, 2.2);
      const from = eye.set(through(FX, t), through(FY, t), through(FZ, t));
      const to = look.set(through(TX, t), through(TY, t), through(TZ, t));
      const there = ease(LAST - 1.2, LAST - 0.15, t);
      if (slim > 1) from.sub(to).multiplyScalar(1 + (slim - 1) * ease(11.3, 12, t) * 0.42).add(to);
      if (there > 0) {
        const move = from.sub(to);
        // An upright window looks down more steeply, for the islands to lie one above another in it.
        const upright = there * clamp((slim - 1) / 1.2);
        const far = move.length();
        const down = lerp(Math.asin(move.y / far), 0.92, upright);
        const flat = Math.hypot(move.x, move.z);
        move.set((move.x / flat) * Math.cos(down), Math.sin(down), (move.z / flat) * Math.cos(down)).multiplyScalar(far * lerp(1, 1.06, upright));
        to.z -= 13 * upright * Math.max(0, 2 - v.near);
        move.multiplyScalar(lerp(1, 1 / v.near, there)).applyAxisAngle(UP, v.turn * there);
        move.y *= lerp(1, (1.12 - 0.12 * v.near) * (1 + v.tilt), there);
        to.x += v.x * there;
        to.z += v.z * there;
        from.add(to);
      }
      const hand = calm ? 0 : 1;
      camera.fov = 2 * THREE.MathUtils.RAD2DEG * Math.atan(Math.tan((through(WIDE, t) * THREE.MathUtils.DEG2RAD) / 2) * Math.min(slim, 1.42));
      camera.updateProjectionMatrix();
      camera.position.copy(from);
      camera.lookAt(to);
      camera.translateX(sway.x * hand * lerp(2.4, 1.6, there));
      camera.translateY(-sway.y * hand * lerp(1.4, 0.9, there));
      if (!there) camera.lookAt(to);
      camera.position.y = Math.max(0.7, camera.position.y);
      camera.updateMatrixWorld();
      around.follow(camera);

      const pix = (renderer.getPixelRatio() * high) / 900;
      over.mesh.visible = t < 12.9;
      // At night they are dimmer under the words than they are round the city.
      over.uniforms.uDark.value = dark ? lerp(1.5, 1, ease(10.1, 11.1, t)) : 0;
      over.uniforms.uMuch.value = 1 - ease(11.7, 12.7, t);
      mist.uniforms.uMuch.value = ease(10.4, 11.8, t);
      island.update(time, past);
      island.shining.value = pix;
      island.strong.value = ease(12, 13, t);
      if (!shaded) renderer.shadowMap.needsUpdate = shaded = true;
      renderer.render(scene, camera);
    },

    /** The building under a point of the window, both from -1 to 1. Its island is part of it. */
    under(x: number, y: number): Building | null {
      ray.setFromCamera(point.set(x, y), camera);
      let [near, found] = [Infinity, null as Building | null];
      for (const b of island.buildings) {
        box.min.set(b.x - b.wide, b.ground, b.z - b.wide);
        box.max.set(b.x + b.wide, b.top, b.z + b.wide);
        ground.constant = -b.ground;
        let hit = ray.ray.intersectBox(box, spot);
        if (!hit && (hit = ray.ray.intersectPlane(ground, spot)) && Math.hypot(hit.x - b.x, hit.z - b.z) > b.isle) hit = null;
        const away = hit ? hit.distanceTo(camera.position) : Infinity;
        if (away < near) [near, found] = [away, b];
      }
      return found;
    },
    /** Where the top of a building is in the window, in CSS pixels. */
    over(id: number) {
      const b = island.buildings.find((one) => one.id === id)!;
      spot.set(b.x, b.top, b.z).project(camera);
      return { x: ((spot.x + 1) / 2) * wide, y: ((1 - spot.y) / 2) * high, ahead: spot.z < 1 };
    },
    nearer: (by: number) => void (it.view.near = clamp(it.view.near * by, 0.8, 2.6)),
    turn: (by: number) => void (it.view.turn += by),
    tilt: (by: number) => void (it.view.tilt = clamp(it.view.tilt + by, -0.62, 0.55)),
    /** Goes up to the door of a building. */
    visit(id: number) {
      const b = island.buildings.find((one) => one.id === id);
      if (b) it.view = { ...it.view, x: b.x - CITY.x, z: b.z - CITY.z, near: 3.6, tilt: -0.4 };
    },
    leave: () => void (it.view = { ...REST }),
    dispose() {
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
        o.geometry.dispose();
        for (const m of [o.material].flat() as THREE.Material[]) m.dispose();
      });
      texture.dispose();
      room?.dispose();
    },
  };
  return it;
}
