import * as THREE from "three";
import { boxOf, standing } from "../place";
import { ease, lerp, some } from "@/components/journey/film/time";
import { isSmall, most } from "./care";
import { clear, depths, GRID, picture, VERTEX, view, WIDE, type Drawn } from "./view";

/*
 * The lake at the end of the day. Over it are 114 stars, one for each surah and
 * larger the more ayahs it has. They come together into a vault of three arches
 * that rises on one side of the palace and sets on the other, and one after
 * another is lit in gold where it stands.
 */

/** Where the picture was taken from: tools/palace/lake.ts. */
const EYE = new THREE.Vector3(0, 2.2, 14);
const LOOK = new THREE.Vector3(0, 5.9, 0);
const FOV = 50;
const { tan: TAN, sheet, behind, turn } = view(EYE, LOOK, FOV);
/** How far off the vault is, and how many stars there are in each of its arches. */
const [FAR, LINE] = [34, 38];
/** What is far off in the sky, and where the water ends in the picture. */
const [SKY, SHORE] = [110, 0.183];
/** How long each surah has, in seconds, and when its light goes again. */
const [ROUND, GONE] = [3.4, 1.9];

const LAKE = `varying vec2 v; uniform sampler2D map; uniform float time;
void main() {
  // Nearer the eye the water moves more.
  float deep = max(0.0, ${SHORE.toFixed(3)} - v.y) / ${SHORE.toFixed(3)};
  vec2 to = v + deep * vec2(0.0024, 0.0042) * vec2(sin(v.y * 420.0 / (0.35 + deep) + time * 1.3), sin(v.y * 260.0 / (0.35 + deep) - time * 1.05 + v.x * 9.0));
  vec3 c = texture2D(map, deep > 0.0 ? vec2(to.x, min(to.y, ${SHORE.toFixed(3)})) : v).rgb;
  gl_FragColor = vec4(c, 1.0);
}`;
const NEAR = `varying vec2 v; uniform sampler2D map, masks; void main() { gl_FragColor = vec4(texture2D(map, v).rgb, texture2D(masks, v).r); }`;
const STAR_AT = `attribute float size, on, gold, seed; uniform float time, high; varying float lit, warm;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  lit = on * (0.8 + 0.2 * sin(time * (0.7 + seed * 1.6) + seed * 40.0));
  warm = gold;
  gl_PointSize = size * high / -p.z;
  gl_Position = projectionMatrix * p;
}`;
const STAR = `varying float lit, warm;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = length(p);
  // A small heart, a soft light round it, and four thin rays.
  float a = smoothstep(0.17, 0.09, d) + 0.34 * pow(max(0.0, 1.0 - d), 3.0);
  vec2 q = abs(p);
  a += 0.75 * max(0.0, 1.0 - d) * (smoothstep(0.028, 0.0, q.x * (0.4 + q.y)) + smoothstep(0.028, 0.0, q.y * (0.4 + q.x)));
  vec3 c = mix(vec3(0.86, 0.9, 1.0), vec3(1.0, 0.72, 0.34), min(warm, 1.0));
  gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * lit);
}`;

export interface StarsCast {
  /** How many ayahs each surah has, in order. */
  ayahs: number[];
  /** The surahs that are lit, one after another. */
  walk: number[];
  /** What is gone through while the vault is put together. */
  hold: HTMLElement;
}

export async function stars(canvas: HTMLCanvasElement, { ayahs, walk, hold }: StarsCast) {
  const small = isSmall();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  // To ask whether each shader is well holds the page up until the graphics card has answered.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  const ratio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5);
  const [full, behindNear, masks, depth] = await Promise.all([picture(`lake/night${small ? "-small" : ""}`), picture("lake/night-far"), picture("lake/masks"), depths("lake")]);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, WIDE, 0.1, 400);
  const time = { value: 0 };

  const layer = (order: number, map: THREE.Texture, n: number, fragmentShader: string) => {
    const far = depth(n);
    const mesh = new THREE.Mesh(
      sheet(...GRID, (x, y) => far(x, y) || SKY),
      new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms: { map: { value: map }, masks: { value: masks }, time }, transparent: order > 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide }),
    );
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    scene.add(mesh);
  };
  layer(0, behindNear, 0, LAKE);
  layer(3, full, 1, NEAR);

  const sky = new THREE.Group();
  sky.position.copy(behind(0.5, 0.5, FAR));
  sky.quaternion.copy(turn);
  scene.add(sky);
  const high = { value: 1 };
  const many = ayahs.length;
  const points = (count: number, size: (i: number) => number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    for (const [name, value] of [["size", size], ["on", () => 0], ["gold", () => 0], ["seed", (i: number) => some(i * 5.3 + 2)]] as const) g.setAttribute(name, new THREE.BufferAttribute(Float32Array.from({ length: count }, (_, i) => value(i)), 1));
    const mesh = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: STAR_AT, fragmentShader: STAR, uniforms: { time, high }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    sky.add(mesh);
    return g.attributes as Record<string, THREE.BufferAttribute>;
  };
  // Those that have no name are far smaller.
  const DUST = small ? 130 : 300;
  const dust = points(DUST, (i) => 0.16 + some(i * 3.7) ** 3 * 0.42);
  const star = points(many, (i) => 0.95 + Math.sqrt(ayahs[i] / 286) * 1.5);

  // From each star to its two neighbours in the arch over it.
  const links: [number, number][] = [];
  for (let i = 0; i < many; i++) {
    const [ring, at] = [i % 3, (i / 3) | 0];
    if (ring === 2) continue;
    links.push([i, at * 3 + ring + 1]);
    const other = ring === 0 ? at - 1 : at + 1;
    links.push([i, ((other + LINE) % LINE) * 3 + ring + 1]);
  }
  const net = new THREE.BufferGeometry();
  net.setAttribute("position", new THREE.BufferAttribute(new Float32Array(links.length * 6), 3));
  net.setAttribute("color", new THREE.BufferAttribute(new Float32Array(links.length * 6), 3));
  const lines = new THREE.LineSegments(net, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  lines.frustumCulled = false;
  lines.renderOrder = 1;
  sky.add(lines);

  const place = Array.from({ length: many }, () => ({ x: 0, y: 0, z: 0, on: 0, part: 0 }));
  const sway = { x: 0, y: 0 };
  let [tall, hw, hh, clock, step, formed, turned] = [false, 1, 1, 0, 0, -1, 0];

  const it = {
    // It is night here whatever the theme is.
    async theme() {},

    size(w: number, h: number) {
      renderer.setPixelRatio(Math.min(ratio, Math.sqrt(most() / (w * h))));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      tall = camera.aspect < 1;
      const t = TAN * Math.min(1, WIDE / camera.aspect) * 0.95;
      camera.fov = (Math.atan(t) * 360) / Math.PI;
      hh = t * FAR;
      hw = hh * camera.aspect;
      high.value = (renderer.domElement.height / t / 2) * (small ? 0.72 : 1);
    },

    draw(_: number, come: number, now: number, x: number, y: number, past: number, calm: boolean) {
      time.value = now;
      const k = calm ? 1 : Math.min(1, past * 3);
      sway.x += ((calm ? 0 : x) - sway.x) * k;
      sway.y += ((calm ? 0 : y) - sway.y) * k;
      camera.position.set(sway.x * 0.28, EYE.y - sway.y * 0.08, EYE.z + (1 - come) * 0.3);
      camera.lookAt(LOOK.x + sway.x * 0.12, LOOK.y, LOOK.z);
      camera.updateProjectionMatrix();

      const box = boxOf(hold);
      const to = calm ? 1 : Math.min(1, Math.max(0, -box.top / Math.max(1, box.height - standing().tall)));
      formed = formed < 0 || calm ? to : formed + (to - formed) * Math.min(1, past * 4);
      turned = (turned + (calm ? 0 : past * 0.16)) % LINE;

      for (let i = 0; i < DUST; i++) {
        dust.position.setXYZ(i, (some(i * 1.3) * 2 - 1) * hw * 1.1, lerp(-0.42, 1.1, some(i * 2.9)) * hh, some(i * 7.1) * -14);
        dust.on.setX(i, 0.2 + some(i * 9.7) * 0.5);
      }
      dust.position.needsUpdate = dust.on.needsUpdate = true;

      for (let i = 0; i < many; i++) {
        const [ring, at] = [i % 3, (i / 3) | 0];
        const u = ((at + (ring === 1 ? 0.5 : 0) + turned) % LINE) / LINE;
        const a = Math.PI * (1 - u);
        const rx = hw * (tall ? 1.3 + ring * 0.2 : 0.68 + ring * 0.15);
        const ry = hh * (tall ? 1.16 + ring * 0.1 : 1.05 + ring * 0.145);
        // Until then it is anywhere in the sky, but not behind the words.
        const wild = some(i * 1.7 + 4) * 2 - 1;
        const low = tall || Math.abs(wild) < 0.5 ? 0.4 : -0.25;
        const late = some(i * 3.1) * 0.35;
        const part = ease(late, late + 0.5, formed);
        const s = place[i];
        s.part = part;
        s.x = lerp(wild * hw * 1.02 + Math.sin(now * 0.12 + i) * 0.3, Math.cos(a) * rx, part);
        s.y = lerp(lerp(low, 0.98, some(i * 2.3 + 9)) * hh + Math.cos(now * 0.1 + i) * 0.3, -0.5 * hh + Math.sin(a) * ry, part);
        s.z = lerp(some(i * 4.9) * -10, ring * -2.2, part);
        // It rises out of the light of the shore, and sets in it.
        s.on = come * lerp(0.8, ease(0.015, 0.09, u) * ease(0.985, 0.91, u), part);
      }

      // One of them is lit, with those that it is joined to, and then the next.
      const n = walk[step % walk.length] - 1;
      let lit = 0;
      if (!calm && formed > 0.6) {
        clock += past;
        lit = ease(0, 0.9, clock) * (1 - ease(GONE, ROUND, clock));
        if (clock > ROUND) [clock, step] = [0, step + 1];
      }
      for (let i = 0; i < many; i++) {
        const s = place[i];
        star.position.setXYZ(i, s.x, s.y, s.z);
        star.on.setX(i, s.on);
        star.gold.setX(i, s.part * lerp(0.55, 1, i === n ? lit : 0));
        star.size.setX(i, (0.95 + Math.sqrt(ayahs[i] / 286) * 1.5) * (i === n ? 1 + lit * 1.5 : 1));
      }
      for (const a of [star.position, star.on, star.gold, star.size]) a.needsUpdate = true;

      const [at, colour] = [net.attributes.position, net.attributes.color];
      links.forEach(([a, b], i) => {
        const [p, q] = [place[a], place[b]];
        // Where the arch ends there is nothing to go on to.
        const near = Math.abs(p.x - q.x) < hw * 0.5 ? 1 : 0;
        const w = near * ease(0.7, 1, Math.min(p.part, q.part)) * Math.min(p.on, q.on) * (a === n || b === n ? lerp(0.3, 1.1, lit) : 0.3);
        at.setXYZ(i * 2, p.x, p.y, p.z);
        at.setXYZ(i * 2 + 1, q.x, q.y, q.z);
        for (const j of [i * 2, i * 2 + 1]) colour.setXYZ(j, w, w * 0.56, w * 0.2);
      });
      at.needsUpdate = colour.needsUpdate = true;
      renderer.render(scene, camera);
    },

    dispose() {
      for (const t of [full, behindNear, masks]) t.dispose();
      clear(scene);
      net.dispose();
      lines.material.dispose();
      renderer.dispose();
    },
  } satisfies Drawn;
  it.size(canvas.clientWidth, canvas.clientHeight);
  await renderer.compileAsync(scene, camera).catch(() => {});
  return it;
}
