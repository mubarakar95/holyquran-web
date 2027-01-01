import * as THREE from "three";
import { ease } from "@/components/journey/film/time";
import { MOST, clear, drawn, GRID, picture, VERTEX, view, WIDE, type Drawn } from "./view";

/*
 * The hall that listens, over the clouds. A voice goes through it as a ribbon
 * of many threads, which grow as it is heard, and lie still while it is not.
 */
const EYE = new THREE.Vector3(0, 1.7, 12);
const LOOK = new THREE.Vector3(0, 3.1, 0);
const FOV = 50;
const { tan: TAN, sheet } = view(EYE, LOOK, FOV);

/** How far off the hall is at a point of the picture: a floor, two walls and a vault, which all end at the arch. */
function off(u: number, v: number) {
  const [up, side] = [v - 0.33, Math.abs(u - 0.5)];
  const floor = up < 0 ? 1.7 / (-up * 2 * TAN) : 99;
  const vault = up > 0 ? 6.5 / (up * 2 * TAN) : 99;
  return Math.min(26, floor, vault, 4.1 / (Math.max(0.001, side) * 2 * TAN * WIDE));
}

const HALL = `varying vec2 v; uniform sampler2D map; void main() { gl_FragColor = vec4(texture2D(map, v).rgb, 1.0); }`;
const THREADS = `varying vec2 v; uniform float time, loud, at, night, much;
void main() {
  float x = v.x, y = v.y * 2.0 - 1.0;
  float ends = smoothstep(0.0, 0.16, x) * smoothstep(1.0, 0.84, x);
  // It swells where the word is that is being said. Arabic goes from the right.
  float here = exp(-pow((x - at) * 5.2, 2.0));
  float swell = (0.1 + loud * (0.26 + here * 0.62)) * (0.35 + 0.65 * ends);
  float px = fwidth(y);
  vec3 sum = vec3(0.0);
  float all = 0.0;
  for (int i = 0; i < 15; i++) {
    float n = float(i) / 14.0;
    float w = sin(x * (9.0 + n * 7.0) + time * (1.1 + n * 1.3) + n * 9.0) * 0.62 + sin(x * (23.0 - n * 8.0) - time * (1.9 - n) + n * 21.0) * 0.38;
    float line = w * swell * (0.35 + 0.65 * n);
    float thick = 0.006 + 0.012 * n * n;
    float d = abs(y - line);
    float a = (1.0 - smoothstep(thick, thick + px * 1.6, d)) * (0.35 + 0.65 * n) + exp(-d * 26.0) * 0.1;
    vec3 c = mix(mix(vec3(0.02, 0.42, 0.44), vec3(0.64, 0.1, 0.3), smoothstep(0.0, 0.5, n)), vec3(0.98, 0.5, 0.18), smoothstep(0.45, 1.0, n));
    c = mix(c, c * 1.15 + vec3(0.2, 0.15, 0.08), night);
    c = mix(c, vec3(1.0, 0.86, 0.5), here * (0.25 + loud * 0.5));
    sum += c * a;
    all += a;
  }
  gl_FragColor = vec4(sum / max(all, 0.001), min(1.0, all) * ends * much);
}`;

export interface Voice {
  /** How loud the voice is, and how far it is along the words, both from 0 to 1. */
  loud(): number;
  far(): number;
}

export async function voice(canvas: HTMLCanvasElement, of: Voice): Promise<Drawn> {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const ratio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, WIDE, 0.1, 400);

  const map: THREE.IUniform = { value: null };
  const last = GRID[0] - 1;
  const hall = new THREE.Mesh(sheet(...GRID, (x, _, v) => off(x / last, v)), new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: HALL, uniforms: { map }, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  hall.frustumCulled = false;
  scene.add(hall);

  // The ribbon comes from beside the reader, goes by over the platform, and returns.
  const shape = new THREE.PlaneGeometry(13, 2.3, 90, 1);
  const place = shape.attributes.position;
  for (let i = 0; i < place.count; i++) place.setZ(i, (place.getX(i) / 6.5) ** 2 * 3.4);
  const shared = { time: { value: 0 }, loud: { value: 0 }, at: { value: 1 }, night: { value: 0 } };
  const ribbon = (much: number) => {
    const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: THREADS, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...shared, much: { value: much } } }));
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  // The floor shows it again, upside down.
  const under = ribbon(0.2);
  under.scale.y = -0.8;
  const over = ribbon(1);
  under.renderOrder = 1;
  over.renderOrder = 2;

  const glow = drawn(64, 64, (pen) => {
    const g = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 64, 64);
  });
  // Gold dust that the voice stirs.
  const many = small ? 70 : 150;
  const specks = new THREE.BufferGeometry();
  const spots = new Float32Array(many * 3);
  specks.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  const dust = new THREE.Points(specks, new THREE.PointsMaterial({ map: glow, color: "#ffdca6", size: 0.06, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  dust.frustumCulled = false;
  dust.renderOrder = 3;
  scene.add(dust);

  let kept: THREE.Texture | null = null;
  let [asked, tall, loud, at] = [0, false, 0, 1];
  const sway = { x: 0, y: 0 };

  const it: Drawn = {
    async theme() {
      const mine = ++asked;
      const dark = document.documentElement.classList.contains("dark");
      const got = await picture(`iwan/${dark ? "night" : "day"}${small ? "-small" : ""}`);
      if (mine !== asked) return got.dispose();
      kept?.dispose();
      map.value = kept = got;
      renderer.setClearColor(new THREE.Color(dark ? "#2b2440" : "#cbb7a4"));
      shared.night.value = dark ? 1 : 0;
    },
    size(w, h) {
      renderer.setPixelRatio(Math.min(ratio, Math.sqrt(MOST / (w * h))));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      tall = camera.aspect < 1;
    },
    draw(p, come, now, x, y, past, calm) {
      const k = calm ? 1 : Math.min(1, past * 3);
      sway.x += ((calm ? 0 : x) - sway.x) * k;
      sway.y += ((calm ? 0 : y) - sway.y) * k;
      loud += ((calm ? 0.55 : of.loud()) - loud) * (calm ? 1 : Math.min(1, past * 9));
      // From one word to the next, and back to the first at once.
      const to = calm ? 0.4 : 0.84 - of.far() * 0.68;
      at += (to - at) * (calm ? 1 : Math.min(1, past * 4));
      shared.time.value = calm ? 2 : now;
      shared.loud.value = loud;
      shared.at.value = at;

      // One goes slowly into the hall.
      const go = ease(0, 1, p);
      const aside = tall ? 0 : ease(0.08, 0.34, p);
      camera.fov = (Math.atan(TAN * Math.min(1, WIDE / camera.aspect) * (0.95 - aside * 0.08)) * 360) / Math.PI;
      camera.position.set(sway.x * 0.26, EYE.y + 0.1 - sway.y * 0.14, EYE.z + (1 - come) * 0.5 - go * 1.3);
      camera.lookAt(LOOK.x + sway.x * 0.2 - aside * 1.5, LOOK.y, LOOK.z);
      camera.updateProjectionMatrix();

      const wide = tall ? 0.62 : 1;
      over.position.set(aside * 2.7, tall ? 1.5 : 1.45, 3.6);
      over.scale.set(wide, tall ? 0.8 : 1, 1);
      under.position.set(aside * 2.7, -0.35, 3.4);
      under.scale.x = wide;

      for (let i = 0; i < many; i++) {
        const [a, b, c] = [(i * 0.618) % 1, (i * 0.377) % 1, (i * 0.731) % 1];
        spots[i * 3] = (a - 0.5) * 11 + Math.sin(now * 0.3 + i) * 0.3;
        spots[i * 3 + 1] = ((b * 5 + now * (0.06 + c * 0.1)) % 5) - 0.2 + Math.sin(now * 2 + i * 1.7) * loud * 0.07;
        spots[i * 3 + 2] = c * 9;
      }
      specks.attributes.position.needsUpdate = true;
      (dust.material as THREE.PointsMaterial).opacity = 0.45 + loud * 0.5;
      renderer.render(scene, camera);
    },
    dispose() {
      asked++;
      kept?.dispose();
      clear(scene);
      renderer.dispose();
    },
  };
  try {
    await it.theme();
    await renderer.compileAsync(scene, camera).catch(() => {});
  } catch (e) {
    it.dispose();
    throw e;
  }
  return it;
}
