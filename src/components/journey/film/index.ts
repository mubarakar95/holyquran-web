import * as THREE from "three";
import { garden, type Moment } from "./garden";
import { grain } from "./grain";
import { hours } from "./hours";
import { leaves } from "./leaves";
import { sky } from "./look";
import type { Lettering } from "./mushaf";
import { shore } from "./shore";
import { DISPLAY } from "./kit";
import { stage, type Lens } from "./stage";
import { BEHIND, BREAK, clamp, CLOUDS, ease, END, PAGE } from "./time";

/** Where the first act stands while it is seen through the misted glass. */
const BEFORE = 1.28;
/** Where the days give way to the forgetting. */
const TURN = 7.4;

export interface Cast extends Lettering {
  /** What people say, on the leaves that blow past. */
  notes: string[];
  /** Whether it ends in the clouds, with no city under them. */
  bare?: boolean;
}

/** Everything there is to see on the journey, from the misted glass to the city. */
export async function film(canvas: HTMLCanvasElement, cast: Cast, told: (share: number) => void) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.transmissionResolutionScale = 0.45;
  let ratio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.75);
  const rest = () => new Promise((done) => setTimeout(done, 0));
  const share = async (n: number) => {
    told(n);
    await rest();
  };
  await share(0.05);
  await document.fonts.load(`100px ${cast.family}`, cast.cover + cast.opening.flatMap((s) => [s.name, ...s.ayahs]).join("")).catch(() => []);
  // The words are drawn on paper and glass once, so their letters have to be here. They are not waited for forever.
  for (let i = 0; i < 40; i++) {
    // Nothing is found until the sheet that names the font is in.
    const got = await Promise.race([document.fonts.load(`700 90px ${DISPLAY}`).catch(() => []), new Promise<null>((done) => setTimeout(done, 3000, null))]);
    if (!got || got.length) break;
    await new Promise((done) => setTimeout(done, 80));
  }
  await share(0.12);

  const noise = grain();
  sky.uGrain.value = noise;
  const lens = stage(renderer, small, noise);
  const first = await garden(renderer, cast, noise, small);
  await share(0.36);
  const second = hours(renderer, noise, small);
  await share(0.5);
  const third = leaves(renderer, noise, cast.notes, small);
  await share(0.62);
  const last = shore(renderer, cast);
  await share(0.72);

  let [dark, creme] = [false, false];
  let [wide, high] = [1, 1];
  const mouse = { x: 0, y: 0 };
  const sway = { x: 0, y: 0 };
  const acts = [first, second, third];

  const it = {
    city: last,
    calm: false,
    /** From 0, behind the misted glass, to 1, when it has let you in. */
    way: 0,

    /** Takes on the light that the site is in. */
    async theme() {
      const { classList } = document.documentElement;
      [dark, creme] = [classList.contains("dark"), classList.contains("creme")];
      last.theme(dark, creme);
      second.theme(dark, creme);
      third.theme(dark, creme);
      await first.theme(dark, creme);
    },

    size(w: number, h: number) {
      [wide, high] = [w, h];
      renderer.setPixelRatio(Math.min(ratio, 2600 / w));
      renderer.setSize(w, h, false);
      const own = Math.min(ratio, small ? 1.5 : 1.25, 2200 / w);
      lens.size(Math.round(w * own), Math.round(h * own));
      for (const act of acts) act.camera.aspect = w / h;
      last.size(w, h);
    },

    /** Draws one moment, with so much of its hold held. */
    draw(t: number, held: number, time: number, past: number) {
      const k = it.calm ? 1 : Math.min(1, past * 3.4);
      sway.x += ((it.calm ? 0 : mouse.x) - sway.x) * k;
      sway.y += ((it.calm ? 0 : mouse.y) - sway.y) * k;
      if (t >= CLOUDS) return last.draw(t - BEHIND, time, past, sway, it.calm);
      const way = it.way;
      const moment: Moment = { t: way < 1 ? BEFORE : t, time, share: held, x: sway.x, y: sway.y, slim: clamp(1.25 / (wide / high), 1, 2.4), dark, creme };
      // The glass breaks in the second act, which is behind it while it is held.
      const act = moment.t < BREAK && held < 0.8 ? first : moment.t < TURN ? second : third;
      act.update(moment, lens.lens as Lens);
      const l = lens.lens;
      l.fog = way < 1 ? 1 - ease(0.05, 0.6, way) : 0;
      if (way < 1) {
        l.covered = ease(0.4, 1, way);
        l.sandy = 0;
      }
      lens.draw(act.scene, act.camera, time, dark ? 0.5 : 1.15);
    },

    /** A finger on the glass, from one place in the window to the next, in CSS pixels. */
    wipe: (x0: number, y0: number, x1: number, y1: number) => lens.wipe(x0 / wide, y0 / high, x1 / wide, y1 / high, wide, high),
    mist: (much: number) => lens.mist(much),
    point(x: number, y: number) {
      mouse.x = x;
      mouse.y = y;
    },

    /** A slow machine gets fewer dots. */
    lighter() {
      if (ratio <= 0.9) return false;
      ratio = Math.max(0.9, ratio * 0.82);
      it.size(wide, high);
      return true;
    },

    dispose() {
      for (const act of [...acts, last]) act.dispose();
      lens.dispose();
      noise.dispose();
      renderer.dispose();
    },
  };

  await it.theme();
  it.size(canvas.clientWidth, canvas.clientHeight);
  await share(0.78);
  // Every program is made ready now, for nothing to stop on the way.
  renderer.setRenderTarget(lens.main);
  for (const [i, act] of acts.entries()) {
    await renderer.compileAsync(act.scene, act.camera).catch(() => {});
    await share(0.8 + i * 0.04);
  }
  renderer.setRenderTarget(null);
  await renderer.compileAsync(last.scene, last.camera).catch(() => {});
  await share(0.92);
  // And everything is sent to the card once, out of sight.
  it.way = 1;
  for (const t of [1.4, 3.3, 4.6, 6, 8.2, 10.2, 12.1, cast.bare ? PAGE : END]) {
    it.draw(t, 0, 0, 0);
    await rest();
  }
  it.way = 0;
  it.draw(0, 0, 0, 0);
  told(1);
  return it;
}

export type Film = Awaited<ReturnType<typeof film>>;
