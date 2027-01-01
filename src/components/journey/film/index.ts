import * as THREE from "three";
import { STARTS } from "./flight";
import { drift, flowers } from "./flowers";
import { grain } from "./grain";
import { sky } from "./look";
import type { Lettering } from "./mushaf";
import { shore } from "./shore";
import { stage, type Lens } from "./stage";
import { BEHIND, CLOUDS, clamp, ease, END, lerp, palace, PLACES } from "./time";
import { picture } from "@/components/landing/palace/view";
import { way, type Moment } from "./way";
import { struck, worlds } from "./worlds";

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
  // To ask whether each shader is well holds the page up until the graphics card has answered.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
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
  const garden_ = { grown: flowers(), air: drift(small), stone: picture("way/arch") };
  const [first, places] = await Promise.all([way(renderer, cast, small, beyond.texture, garden_), worlds(cast, beyond.texture, small, garden_)]);
  const { morning, sands, whispers } = places;
  for (const p of places.all) p.scene.environment = first.room;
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
    /** How far the clouds have opened on the front page. */
    part: 0,
    /** From 0, before the doors, to 1, when they have been told to open. */
    way: 0,

    /** How far the glass before you has gone, for it to be heard. */
    get went() {
      return struck.went;
    },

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
      const now: Moment = { t: palace(t), at: t, time, share: held, x: sway.x, y: sway.y, calm: it.calm };
      const pose = first.pose(now);
      const { garden, library, red } = PLACES;
      /** The places that come after one another, each from where it begins on the way, and how far that is. */
      const stops = [
        { until: garden[0], next: 1 },
        { until: garden[1], next: 2, world: morning, from: garden[0], far: STARTS.garden },
        { until: library[0], next: 3 },
        { until: library[1], next: 4, world: sands, from: library[0], far: STARTS.library },
        { until: red[1], next: 5, world: whispers, from: red[0], far: STARTS.red },
        { until: Infinity, next: 0 },
      ] as const;
      // A little before one is in the opening, where it would be too near to be drawn.
      const at = stops.findIndex((s) => t < s.until - 0.012);
      /** Draws up a place, as it is from where you are, with the mushaf in it. */
      const set = (i: number, to: Lens, far: boolean) => {
        const s = stops[i];
        if ("world" in s) {
          const { world } = s;
          world.update(clamp((t - s.from) / (s.until - s.from)), s.far - pose.far, i === at ? ease(s.from, s.from + 0.3, t) : -1, now, pose, to);
          first.carry(world.scene, world.camera, now, pose);
          return world;
        }
        first.update(now, to, pose, far, i === at ? 0 : (i === 2 ? STARTS.gallery : STARTS.lake) - pose.far, it.part);
        first.carry(null, first.camera, now, pose, it.part);
        first.reflect();
        return first;
      };
      const here = stops[at];
      struck.went = -99;
      // The next place is always there, however far off its gate is.
      const seen = here.next > 0;
      if (seen) {
        const there = set(here.next, other, false);
        // The mushaf is seen there once it has gone through.
        const edge = [0, STARTS.garden, STARTS.gallery, STARTS.library, STARTS.red, STARTS.lake][here.next];
        first.show(pose.far + pose.book.away > edge - 0.4);
        renderer.setRenderTarget(beyond);
        renderer.clear();
        renderer.render(there.scene, there.camera);
        first.show(true);
      }
      const place = set(at, own, seen);
      // Its lens becomes that of the next as you go through, where everything is sharp.
      if (seen) {
        const k = ease(here.until - 0.5, here.until, t);
        for (const n of ["focus", "bloom", "from", "rays", "bright", "colour", "vignette", "grain"] as const) own[n] = lerp(own[n], other[n], k);
        own.sun = [lerp(own.sun[0], other.sun[0], k), lerp(own.sun[1], other.sun[1], k)];
        own.tint.lerp(other.tint, k);
        own.soft *= 1 - ease(here.until - 0.62, here.until - 0.22, t);
      }
      if (at) own.soft *= ease(stops[at - 1].until, stops[at - 1].until + 0.4, t);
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
