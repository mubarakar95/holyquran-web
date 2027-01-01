import * as THREE from "three";
import { ease } from "@/components/journey/film/time";
import { isSmall, most } from "./care";
import { clear, drawn, GRID, picture, VERTEX, view, WIDE, type Drawn } from "./view";

/*
 * The hall that listens, over the clouds. A voice goes through it as a sheaf
 * of silk and gold threads, which grow and glow as it is heard, and lie still
 * while it is not.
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
/** How many threads there are, and how many steps each has along it. */
const [THREADS, STEPS] = [19, 260];
/*
 * Each thread is a cord of spun gold and silk: round, twisted, and lit from
 * inside where the word is that is being said. It is a strip that always faces
 * the one who looks, with the roundness worked out across it.
 */
const SPIN = /* glsl */ `
attribute vec2 of; varying vec2 vOn; varying float vLit, vEnds, vNear; varying vec3 vAlong;
uniform float time, loud, at, big, glow; uniform vec2 size;
// Where thread n is at x, from 0 to 1 along it.
vec3 lie(float x, float n) {
  float ends = smoothstep(0.0, 0.2, x) * smoothstep(1.0, 0.8, x);
  // It swells where the word is that is being said. Arabic goes from the right.
  float here = exp(-pow((x - at) * 5.0, 2.0));
  float swell = (0.1 + loud * (0.24 + here * 0.62)) * (0.3 + 0.7 * ends);
  float turn = n * 6.2832;
  float w = sin(x * (8.0 + n * 6.0) + time * (0.9 + n * 1.1) + n * 9.0) * 0.62 + sin(x * (21.0 - n * 8.0) - time * (1.6 - n) + n * 21.0) * 0.38;
  // They go round one another, so that each is before the others and then behind them.
  float round_ = x * 15.0 + time * 0.7 + turn;
  float y = w * swell * (0.4 + 0.6 * n) + sin(round_) * 0.05;
  float across = (x - 0.5) * 13.0;
  return vec3(across, y * 1.15, pow(across / 6.5, 2.0) * 3.4 + cos(round_) * (0.14 + swell * 0.35));
}
void main() {
  float x = position.x, n = of.x;
  vec3 p = lie(x, n), q = lie(x + 0.002, n);
  vec4 a = modelViewMatrix * vec4(p, 1.0), b = modelViewMatrix * vec4(q, 1.0);
  vec4 c = projectionMatrix * a, d = projectionMatrix * b;
  vec2 way = normalize((d.xy / d.w - c.xy / c.w) * size + vec2(0.0001, 0.0));
  float here = exp(-pow((x - at) * 5.0, 2.0));
  float wide = (0.011 + 0.02 * of.y) * big * (1.0 + here * loud * 0.9) * mix(1.0, 7.0, glow);
  // None is thinner than can be drawn.
  float dots = max(wide * projectionMatrix[1][1] / c.w * size.y * 0.5, mix(0.8, 4.0, glow));
  c.xy += vec2(-way.y, way.x) * position.y * dots / size * 2.0 * c.w;
  vOn = vec2(x, position.y); vLit = here; vNear = clamp(0.5 + cos(x * 15.0 + time * 0.7 + n * 6.2832) * 0.5, 0.0, 1.0);
  vEnds = smoothstep(0.0, 0.14, x) * smoothstep(1.0, 0.86, x);
  vAlong = vec3(way, n);
  gl_Position = c;
}`;
const SILK = /* glsl */ `
varying vec2 vOn; varying float vLit, vEnds, vNear; varying vec3 vAlong; uniform float time, loud, night, much, glow;
void main() {
  float n = vAlong.z, y = vOn.y;
  vec3 dye = mix(mix(vec3(0.03, 0.50, 0.50), vec3(0.72, 0.10, 0.34), smoothstep(0.0, 0.42, n)), vec3(0.95, 0.56, 0.16), smoothstep(0.45, 0.85, n));
  float heat = clamp(vLit * (0.45 + loud * 1.1), 0.0, 1.0);
  // Light runs along each of them, toward the word.
  float run = pow(0.5 + 0.5 * sin(vOn.x * 34.0 + time * (2.2 + n * 2.0) + n * 40.0), 14.0) * (0.25 + loud);
  if (glow > 0.5) {
    float a = exp(-y * y * 5.0) - 0.0067;
    vec3 c = mix(dye * 1.1, vec3(1.0, 0.66, 0.26), heat * 0.8);
    gl_FragColor = vec4(c, a * (0.11 + night * 0.05 + loud * 0.06 + heat * 0.26 + run * 0.12) * vEnds * much);
    return;
  }
  // Round, with the twist of its strands going over it.
  float up = sqrt(max(0.0, 1.0 - y * y));
  vec2 side = vec2(-vAlong.y, vAlong.x) * y;
  vec3 nrm = normalize(vec3(side, up));
  float twist = sin(vOn.x * 900.0 + y * 2.6);
  nrm = normalize(nrm + vec3(vAlong.xy * twist * 0.2, 0.0));
  float lamp = clamp(dot(nrm, normalize(vec3(-0.35, 0.8, 0.5))), 0.0, 1.0);
  float shine = pow(clamp(dot(nrm, normalize(vec3(-0.25, 0.62, 0.9))), 0.0, 1.0), 18.0);
  vec3 c = dye * (0.5 + 0.9 * lamp) * (0.88 + 0.12 * twist) * mix(0.72, 1.0, vNear);
  // Every one of them is a little alight, most at its middle.
  c += mix(dye, vec3(1.0, 0.72, 0.38), 0.45) * up * up * (0.34 + 0.3 * loud);
  c += mix(dye, vec3(1.0, 0.9, 0.7), 0.65) * shine * 0.95;
  // Where it is spoken it glows from within, white at its heart.
  c = mix(c, mix(vec3(1.0, 0.62, 0.2), vec3(1.0, 0.95, 0.82), up * up), heat * 0.88);
  c += vec3(1.0, 0.8, 0.48) * run * up * (0.5 + 0.4 * night);
  c *= 1.0 + night * 0.2;
  gl_FragColor = vec4(c, smoothstep(1.0, 0.72, abs(y)) * vEnds * much);
}`;
/** The light that the word casts round it, on the air and on the floor. */
const CAST = `varying vec2 v; uniform float much; void main() { float d = length(v - 0.5) * 2.0; gl_FragColor = vec4(1.0, 0.72, 0.36, (exp(-d * d * 4.5) - 0.011) * much); }`;

export interface Voice {
  /** How loud the voice is, and how far it is along the words, both from 0 to 1. */
  loud(): number;
  far(): number;
}

export async function voice(canvas: HTMLCanvasElement, of: Voice): Promise<Drawn> {
  const small = isSmall();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  // To ask whether each shader is well holds the page up until the graphics card has answered.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  const ratio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, WIDE, 0.1, 400);

  const map: THREE.IUniform = { value: null };
  const last = GRID[0] - 1;
  const hall = new THREE.Mesh(sheet(...GRID, (x, _, v) => off(x / last, v)), new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: HALL, uniforms: { map }, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  hall.frustumCulled = false;
  scene.add(hall);

  // The threads come from beside the reader, go by over the platform, and return.
  const cords = new THREE.InstancedBufferGeometry();
  {
    const [place, index]: [number[], number[]] = [[], []];
    for (let i = 0; i <= STEPS; i++) {
      place.push(i / STEPS, -1, 0, i / STEPS, 1, 0);
      if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    }
    cords.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
    cords.setIndex(index);
    // Thick ones among the thin ones.
    cords.setAttribute("of", new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: THREADS }, (_, i) => [i / (THREADS - 1), ((i * 7) % 5) / 4]).flat()), 2));
    cords.instanceCount = THREADS;
  }
  const shared = { time: { value: 0 }, loud: { value: 0 }, at: { value: 1 }, night: { value: 0 }, big: { value: 1 }, size: { value: new THREE.Vector2(1, 1) } };
  const ribbon = (much: number, order: number) => {
    const group = new THREE.Group();
    for (const glow of [1, 0]) {
      const mesh = new THREE.Mesh(cords, new THREE.ShaderMaterial({ vertexShader: SPIN, fragmentShader: SILK, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...shared, much: { value: much }, glow: { value: glow } } }));
      mesh.frustumCulled = false;
      mesh.renderOrder = order + (glow ? 0 : 1);
      group.add(mesh);
    }
    scene.add(group);
    return group;
  };
  // The floor shows them again, upside down.
  const under = ribbon(0.26, 2);
  under.scale.y = -0.8;
  const over = ribbon(1, 5);
  const cast = (w: number, h: number, order: number) => {
    const much = { value: 0 };
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: CAST, uniforms: { much }, transparent: true, depthTest: false, depthWrite: false }));
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, much };
  };
  const [halo, pool] = [cast(5.4, 4, 4), cast(5.6, 1.1, 1)];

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
  dust.renderOrder = 8;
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
      renderer.setPixelRatio(Math.min(ratio, Math.sqrt(most() / (w * h))));
      renderer.setSize(w, h, false);
      renderer.getDrawingBufferSize(shared.size.value);
      shared.big.value = w < h ? 0.72 : 0.9;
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
      // The word is as far along them as it is in the shader.
      const along = (at - 0.5) * 13;
      halo.mesh.position.set(over.position.x + along * wide, over.position.y, 3.6 + (along / 6.5) ** 2 * 3.4);
      pool.mesh.position.set(halo.mesh.position.x, -0.05, halo.mesh.position.z);
      halo.much.value = (0.12 + loud) * (shared.night.value ? 0.42 : 0.4);
      pool.much.value = (0.12 + loud) * (shared.night.value ? 0.4 : 0.3);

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
