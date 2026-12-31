import * as THREE from "three";
import { grain } from "./grain";
import { sky } from "./look";
import type { Lettering } from "./mushaf";
import { shore } from "./shore";
import { stage, type Lens } from "./stage";
import { BEHIND, CLOUDS, END } from "./time";
import { way } from "./way";

export interface Cast extends Lettering {
  /** The lettering of the page. */
  face: string;
  /** What people say, which goes by as the days do. */
  notes: string[];
  /** How much there is to learn. */
  much: [string, string][];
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
  const first = await way(renderer, cast, small);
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
      last?.size(w, h);
    },

    /** Draws one moment, with so much of its hold held. */
    draw(t: number, held: number, time: number, past: number) {
      const k = it.calm ? 1 : Math.min(1, past * 3.4);
      sway.x += ((it.calm ? 0 : mouse.x) - sway.x) * k;
      sway.y += ((it.calm ? 0 : mouse.y) - sway.y) * k;
      if (last && t >= CLOUDS) return last.draw(t - BEHIND, time, past, sway, it.calm);
      first.update({ t, time, share: held, x: sway.x, y: sway.y, calm: it.calm }, lens.lens as Lens);
      first.reflect();
      lens.draw(first.scene, first.camera, time, 1);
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
  renderer.setRenderTarget(null);
  await share(0.84);
  if (last) await renderer.compileAsync(last.scene, last.camera).catch(() => {});
  await share(0.9);
  // And everything is sent to the card once, out of sight.
  for (const t of [1, 2.6, 5.9, 8.2, 11.3, 12.3, ...(last ? [END] : [])]) {
    it.draw(t, 0, 0, 0);
    await share(0.9 + t / 180);
  }
  it.draw(0, 0, 0, 0);
  told(1);
  return it;
}

export type Film = Awaited<ReturnType<typeof film>>;
