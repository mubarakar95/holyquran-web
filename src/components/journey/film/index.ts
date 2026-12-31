import * as THREE from "three";
import { grain } from "./grain";
import { sky } from "./look";
import type { Lettering } from "./mushaf";
import { shore } from "./shore";
import { stage, type Lens } from "./stage";
import { BEHIND, CLOUDS, clamp, ease, END, lerp, palace, PLACES } from "./time";
import { way, type Moment } from "./way";
import { worlds } from "./worlds";

export interface Cast extends Lettering {
  /** The lettering of the page. */
  face: string;
  /** What people say, which goes by as the days do. */
  notes: string[];
  /** How much there is to learn. */
  much: [string, string][];
  /** What was learned once, and what is whispered when you mean to begin again. */
  once: string[];
  whispers: string[];
  /** Whether it ends in the clouds, with no city under them. */
  bare?: boolean;
}

/** What the city is where there is none. */
const NOWHERE = { moved: false, leave() {}, light() {} };

/** Everything there is to see on the journey, from the doors of the palace to the city. */
export async function film(canvas: HTMLCanvasElement, cast: Cast, told: (share: number) => void) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  let ratio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.75);
  const share = async (n: number) => {
    told(n);
    await new Promise((done) => setTimeout(done, 0));
  };
  await share(0.05);
  // The words are drawn once, so their letters have to be here. They are not waited for forever.
  await Promise.race([document.fonts.load(`100px ${cast.family}`, cast.cover + cast.opening.flatMap((s) => [s.name, ...s.ayahs]).join("")).catch(() => []), new Promise((done) => setTimeout(done, 5000))]);
  await share(0.15);

  const noise = grain();
  const lens = stage(renderer, small, noise);
  // The place that comes next is drawn here first, for it to be seen from this one.
  const beyond = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 2 });
  const [first, places] = await Promise.all([way(renderer, cast, small, beyond.texture), worlds(cast, beyond.texture, small)]);
  const { morning, sands, whispers } = places;
  morning.scene.environment = first.room;
  const other = { ...lens.lens, tint: new THREE.Color(), over: new THREE.Color(), sun: [0.5, 0.5] } as Lens;
  await share(0.55);
  sky.uGrain.value = noise;
  const last = cast.bare ? null : shore(renderer, cast);
  await share(0.65);

  let [wide, high] = [1, 1];
  const mouse = { x: 0, y: 0 };
  const sway = { x: 0, y: 0 };

  const it = {
    city: last ?? (NOWHERE as unknown as ReturnType<typeof shore>),
    calm: false,
    /** From 0, before the doors, to 1, when they have been told to open. */
    way: 0,

    /** Takes on the light that the site is in. */
    async theme() {
      const { classList } = document.documentElement;
      const [dark, creme] = [classList.contains("dark"), classList.contains("creme")];
      last?.theme(dark, creme);
      await first.theme(dark, creme);
    },

    size(w: number, h: number) {
      [wide, high] = [w, h];
      renderer.setPixelRatio(Math.min(ratio, 2600 / w));
      renderer.setSize(w, h, false);
      const own = Math.min(ratio, small ? 1.5 : 1.25, 2200 / w);
      const [across, down] = [Math.round(w * own), Math.round(h * own)];
      lens.size(across, down);
      first.dots(across, down);
      first.size(w, h);
      first.camera.aspect = w / h;
      beyond.setSize(across, down);
      for (const p of places.all) p.camera.aspect = w / h;
      last?.size(w, h);
    },

    /** Draws one moment, with so much of its hold held. */
    draw(t: number, held: number, time: number, past: number) {
      const k = it.calm ? 1 : Math.min(1, past * 3.4);
      sway.x += ((it.calm ? 0 : mouse.x) - sway.x) * k;
      sway.y += ((it.calm ? 0 : mouse.y) - sway.y) * k;
      if (last && t >= CLOUDS) return last.draw(t - BEHIND, time, past, sway, it.calm);
      const own = lens.lens;
      const now: Moment = { t: palace(t), time, share: held, x: sway.x, y: sway.y, calm: it.calm };
      const show = (scene: THREE.Scene, camera: THREE.Camera) => {
        renderer.setRenderTarget(beyond);
        renderer.clear();
        renderer.render(scene, camera);
      };
      /** How much of a place has gone by, and how near the way out of it is. */
      const gone = ([a, b]: readonly [number, number], out: number) => [clamp((t - a) / (b - a)), clamp((t - b + out) / out)] as const;
      /** Its lens becomes that of the next as you go through, where everything is sharp. */
      const blend = (cut: number) => {
        const k = ease(cut - 0.26, cut, t);
        for (const n of ["focus", "bloom", "from", "rays", "bright", "colour", "vignette", "grain"] as const) own[n] = lerp(own[n], other[n], k);
        own.sun = [lerp(own.sun[0], other.sun[0], k), lerp(own.sun[1], other.sun[1], k)];
        own.tint.lerp(other.tint, k);
        own.soft *= 1 - k;
      };
      const { garden, library, red } = PLACES;
      const place = t < garden[0] ? null : t < garden[1] ? morning : t < library[0] ? null : t < library[1] ? sands : t < red[1] ? whispers : null;
      if (!place) {
        // In the palace, with a place behind an arch of it or with none.
        const [there, cut] = t < garden[0] ? ([morning, garden[0]] as const) : t > 7.6 && t < library[0] ? ([sands, library[0]] as const) : ([null, 0] as const);
        const off = first.update(now, own, !!there);
        if (there) {
          there.update(0, 0, now, other, { z: Math.max(0, off), y: first.camera.position.y - 3, tip: first.camera.rotation.x });
          show(there.scene, there.camera);
          blend(cut);
          own.soft *= 1 - ease(cut - 0.62, cut - 0.3, t);
        }
        const from = t < garden[0] ? 0 : t < library[0] ? garden[1] : red[1];
        if (from) own.soft *= ease(from, from + 0.26, t);
        first.reflect();
        return lens.draw(first.scene, first.camera, time, 1);
      }
      const [much, out] = place === morning ? gone(garden, 0.5) : place === sands ? gone(library, 0.42) : gone(red, 0.4);
      const cut = place === morning ? garden : place === sands ? library : red;
      if (out > 0) {
        if (place === sands) {
          whispers.update(0, 0, now, other);
          show(whispers.scene, whispers.camera);
        } else {
          first.update(now, other);
          first.reflect();
          show(first.scene, first.camera);
        }
      }
      if (place === morning) morning.take(out > 0 ? null : first.mushaf);
      place.update(much, out, now, own);
      own.soft *= ease(cut[0], cut[0] + 0.26, t);
      if (out > 0) blend(cut[1]);
      lens.draw(place.scene, place.camera, time, 1);
    },

    point(x: number, y: number) {
      mouse.x = x;
      mouse.y = y;
    },

    /** A slow machine gets fewer dots. */
    lighter() {
      if (ratio <= 0.8) return false;
      ratio = Math.max(0.8, Math.min(ratio, 1.25) * 0.82);
      it.size(wide, high);
      return true;
    },

    dispose() {
      first.dispose();
      places.dispose();
      beyond.dispose();
      last?.dispose();
      lens.dispose();
      noise.dispose();
      renderer.dispose();
    },
  };

  await it.theme();
  it.size(canvas.clientWidth, canvas.clientHeight);
  await share(0.72);
  // Every program is made ready now, for nothing to stop on the way.
  renderer.setRenderTarget(lens.main);
  await renderer.compileAsync(first.scene, first.camera).catch(() => {});
  await Promise.all(places.all.map((p) => renderer.compileAsync(p.scene, p.camera).catch(() => {})));
  renderer.setRenderTarget(null);
  await share(0.84);
  if (last) await renderer.compileAsync(last.scene, last.camera).catch(() => {});
  await share(0.9);
  // And everything is sent to the card once, out of sight.
  for (const t of [1, 2.6, 4.6, 5.4, 6.9, 8.2, 8.8, 9.4, 10.3, 11.2, 11.8, 14.5, 15.5, ...(last ? [END] : [])]) {
    it.draw(t, 0, 0, 0);
    await share(0.9 + t / 220);
  }
  it.draw(0, 0, 0, 0);
  told(1);
  return it;
}

export type Film = Awaited<ReturnType<typeof film>>;
