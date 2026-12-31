import * as THREE from "three";
import { studio } from "@/components/journey/film/kit";
import { ease, lerp, some } from "@/components/journey/film/time";
import { MOST, clear, depths, drawn, GRID, picture, VERTEX, view, WIDE, type Drawn } from "./view";

/*
 * The open terrace of the palace, with the Earth on its stand: seas of dark
 * glass, and land of gold points. What an ayah means is written round it, in a
 * line for each language, and turns with it. The word that is said is lit in
 * all of them at once.
 */

/** Where the pictures were taken from: tools/palace/terrace.ts. */
const EYE = new THREE.Vector3(0, 2.6, 13);
const LOOK = new THREE.Vector3(0, 3.5, 0);
const FOV = 50;
const { tan: TAN, sheet } = view(EYE, LOOK, FOV);
/** The top of the stand, the middle of the Earth, and how large it is. */
const [STAND, HEART, R] = [1.02, 3.86, 2.1];
/** Where the arm rests on its foot. */
const SEAT = STAND + 0.5;
/** The latitudes that are written on, and how many languages there is room for between them. */
const [TOP, ROWS] = [57, 9];
const HIGH = (TOP * 2) / ROWS;

const FAR = `varying vec2 v; uniform sampler2D map; uniform float time, night;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 c = texture2D(map, v).rgb;
  float star = smoothstep(0.1, 0.3, dot(c - texture2D(map, v, 4.0).rgb, vec3(0.33))) * night * smoothstep(0.6, 0.68, v.y);
  gl_FragColor = vec4(c * (1.0 + star * 0.9 * sin(time * 2.2 + hash(floor(v * 90.0)) * 40.0)), 1.0);
}`;
const STONE = `varying vec2 v; uniform sampler2D map, masks; void main() { gl_FragColor = vec4(texture2D(map, v).rgb, texture2D(masks, v).r); }`;

const ROUND_V = `varying vec3 n, e, at; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); at = normalize(position); n = normalize(normalMatrix * normal); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`;
/** The seas: dark glass that is lit at its edge, with the lines of a chart on it. */
const SEA = `varying vec3 n, e, at; uniform vec3 deep, shallow, rim; uniform float voice;
float line(float x) { float f = abs(fract(x) - 0.5); return 1.0 - smoothstep(0.0, fwidth(x) * 1.4, 0.5 - f); }
void main() {
  float face = max(dot(normalize(n), normalize(e)), 0.0);
  float lit = 0.5 + 0.5 * dot(normalize(n), normalize(vec3(-0.5, 0.72, 0.5)));
  vec3 c = mix(deep, shallow, lit * lit);
  float lon = atan(at.x, at.z);
  c += rim * 0.08 * line(lon / 0.2618) * step(abs(at.y), 0.97) * face;
  c += rim * pow(1.0 - face, 3.2) * (0.9 + voice * 0.5);
  c += vec3(1.0, 0.94, 0.84) * pow(max(dot(reflect(-normalize(e), normalize(n)), normalize(vec3(-0.5, 0.66, 0.56))), 0.0), 70.0) * 0.4;
  gl_FragColor = vec4(c, 1.0);
}`;
/** The air round it. */
const AIR = `varying vec3 n, e, at; uniform vec3 rim; uniform float voice; void main() {
  float k = clamp(-dot(normalize(n), normalize(e)), 0.0, 1.0);
  gl_FragColor = vec4(rim * pow(k * 1.45, 3.4) * (0.75 + voice * 0.9), 1.0);
}`;
const LAND_V = `attribute float own; uniform float time, size; varying float gleam;
void main() {
  gleam = 0.5 + 0.5 * sin(time * (0.6 + own) + own * 50.0);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position * size * (0.86 + own * 0.2), 1.0);
}`;
const LAND = `uniform vec3 low, high; varying float gleam; void main() { gl_FragColor = vec4(mix(low, high, gleam * 0.45), 0.62); }`;
/** What is written on it. In the picture red is the lettering, and green tells which word of the ayah it is, from a quarter up. What has none is the name of the language. */
const SAID_V = `varying vec2 v; varying vec3 n, e; void main() { v = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`;
const SAID = `varying vec2 v; varying vec3 n, e; uniform sampler2D map; uniform vec4 lit; uniform float voice, on;
void main() {
  vec4 t = texture2D(map, v);
  float word = t.g / max(t.r, 0.02) * 5.0;
  float is = word < 0.5 ? 0.0 : word < 1.5 ? lit.x : word < 2.5 ? lit.y : word < 3.5 ? lit.z : lit.w;
  float name = 1.0 - step(0.5, word);
  // The land grows dim behind the letters, and they shine when they are said.
  float dim = smoothstep(0.02, 0.3, texture2D(map, v, 3.2).r), near = texture2D(map, v, 2.2).r;
  vec3 c = mix(vec3(0.95, 0.97, 1.0), vec3(1.0, 0.68, 0.36), name);
  c = mix(c, vec3(1.0, 0.84, 0.36), is);
  float face = smoothstep(0.08, 0.45, dot(normalize(n), normalize(e)));
  float ink = t.r * mix(0.92, 1.0, is);
  float glow = near * is * (0.55 + voice * 0.6);
  vec3 all = mix(vec3(0.02, 0.05, 0.16), vec3(1.0, 0.55, 0.16), clamp(glow, 0.0, 1.0));
  float back = max(dim * 0.78, glow);
  gl_FragColor = vec4(mix(all, c, ink), max(back, ink) * face * on);
}`;

export interface GlobeCast {
  /** Each language: its name, what each word of the ayah means in it, which way it is written, and its lettering. */
  tongues: { name: string; says: string[]; rtl: boolean; font: string }[];
  /** How loud the voice is, from 0 to 1. */
  loud: () => number;
}

/** A line for each language, one under another, as they go round the Earth. */
const written = (tongues: GlobeCast["tongues"], w: number) => {
  // As wide as the Earth is round, and as high as the part of it that is written on.
  const h = Math.round((w * TOP * 2) / 360);
  const map = drawn(w, h, (pen) => {
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, w, h);
    pen.textBaseline = "middle";
    pen.textAlign = "left";
    const row = h / ROWS;
    tongues.forEach(({ name, says, rtl, font }, i) => {
      const lat = (TOP - (i + 0.5) * HIGH) * RAD;
      // Round the Earth it is shorter up there, so the letters are made wider here by as much.
      const wide = 1 / Math.cos(lat);
      const size = row * 0.66;
      const parts = [{ text: name, n: 0 }, ...says.map((text, k) => ({ text, n: k + 1 }))];
      const face = (n: number) => `${n ? 650 : 600} ${n ? size : size * 0.62}px ${font}`;
      const long = parts.map(({ text, n }) => ((pen.font = face(n)), pen.measureText(text).width));
      const need = (long.reduce((a, b) => a + b, 0) + parts.length * size * 0.8) * wide;
      // As often as there is room for, with the same space everywhere.
      const times = Math.max(1, Math.floor(w / need));
      const [squeeze, space] = [Math.min(1, w / need), Math.max(0, w / times - need) / parts.length];
      pen.direction = rtl ? "rtl" : "ltr";
      for (let k = 0; k < times; k++) {
        // Each line begins somewhere else, so a word that is lit can be seen from every side.
        let x = ((k + ((i * 0.41) % 1)) / times) * w;
        (rtl ? parts.map((_, p) => parts.length - 1 - p) : parts.map((_, p) => p)).forEach((p) => {
          const { text, n } = parts[p];
          const room = (long[p] + size * 0.8) * wide * squeeze + space;
          pen.font = face(n);
          pen.fillStyle = `rgb(255 ${n * 51} 0)`;
          // What goes over the edge comes in at the other.
          for (const round of [0, -w]) {
            pen.save();
            pen.translate(x + round + (room - long[p] * wide * squeeze) / 2, (i + 0.5) * row);
            pen.scale(wide * squeeze, 1);
            pen.fillText(text, 0, 0);
            pen.restore();
          }
          x += room;
        });
      }
    });
  });
  map.anisotropy = 8;
  map.wrapS = THREE.RepeatWrapping;
  return map;
};

const RAD = Math.PI / 180;
const on = (lat: number, lon: number, r = 1) => new THREE.Vector3(Math.cos(lat * RAD) * Math.sin(lon * RAD) * r, Math.sin(lat * RAD) * r, Math.cos(lat * RAD) * Math.cos(lon * RAD) * r);

export async function globe(canvas: HTMLCanvasElement, cast: GlobeCast) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const ratio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5);
  const [masks, depth, points] = await Promise.all([
    picture("terrace/masks"),
    depths("terrace"),
    fetch("/landing/terrace/land.bin").then(async (r) => {
      if (!r.ok) throw new Error("No land");
      return new Int16Array(await r.arrayBuffer());
    }),
  ]);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, WIDE, 0.1, 400);
  const shared = { time: { value: 0 }, night: { value: 0 }, masks: { value: masks } };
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

  const glow = drawn(256, 256, (pen) => {
    const g = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(255,232,186,.95)");
    g.addColorStop(0.4, "rgba(255,208,140,.35)");
    g.addColorStop(1, "rgba(255,190,120,0)");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 256, 256);
  });
  const light = (w: number, h: number, order = 2) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  };
  const pool = light(9, 9);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.05;
  const heart = light(9.5, 9.5);

  // Whatever is not see-through is drawn before all that is, and the terrace would then lie over it.
  const brass = new THREE.MeshStandardMaterial({ color: "#ecc88c", roughness: 0.24, metalness: 0.92, transparent: true });
  const put = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D, order = 3) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.renderOrder = order;
    to.add(mesh);
    return mesh;
  };

  // The foot it turns on, and the arm that holds it by its poles.
  const foot = [[0, 0], [0.66, 0], [0.68, 0.06], [0.44, 0.11], [0.2, 0.18], [0.12, 0.3], [0.17, 0.38], [0.11, 0.46], [0.09, 0.58]].map(([x, y]) => new THREE.Vector2(x, y));
  put(new THREE.LatheGeometry(foot, 40), brass, scene).position.y = STAND;
  const whole = new THREE.Group();
  whole.position.y = HEART;
  scene.add(whole);
  const LEAN = -0.36;
  const arm = new THREE.Group();
  arm.rotation.z = LEAN;
  whole.add(arm);
  const ring = R * 1.115;
  put(new THREE.TorusGeometry(ring, 0.042, 12, 120, Math.PI * 1.02).rotateZ(-Math.PI / 2 - 0.03), brass, arm);
  for (const y of [-1, 1]) {
    put(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 10), brass, arm).position.y = y * (ring - 0.08);
    put(new THREE.SphereGeometry(0.085, 20, 14), brass, arm).position.y = y * (ring + 0.05);
  }
  // The marks of the latitudes on it.
  for (let a = -75; a <= 75; a += 15) {
    const mark = put(new THREE.BoxGeometry(0.11, 0.014, 0.09), brass, arm);
    mark.position.set(Math.cos(a * RAD) * ring, Math.sin(a * RAD) * ring, 0);
    mark.rotation.z = a * RAD;
  }

  const earth = new THREE.Group();
  arm.add(earth);
  const voice_ = { value: 0 };
  const rim = { value: new THREE.Color() };
  const sea = new THREE.ShaderMaterial({ transparent: true, vertexShader: ROUND_V, fragmentShader: SEA, uniforms: { voice: voice_, rim, deep: { value: new THREE.Color() }, shallow: { value: new THREE.Color() } } });
  put(new THREE.SphereGeometry(R, 72, 48), sea, earth, 3.1);
  const air = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, vertexShader: ROUND_V, fragmentShader: AIR, uniforms: { rim, voice: voice_ } });
  put(new THREE.SphereGeometry(R * 1.16, 48, 32), air, whole, 2.9);

  const many = points.length / 2;
  const dot = new THREE.CircleGeometry(1, 6);
  const own = new Float32Array(many);
  const land = new THREE.InstancedMesh(dot, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: LAND_V, fragmentShader: LAND, uniforms: { time: shared.time, size: { value: 0.0225 }, low: { value: new THREE.Color() }, high: { value: new THREE.Color() } } }), many);
  land.renderOrder = 3.2;
  land.frustumCulled = false;
  earth.add(land);
  const one = new THREE.Object3D();
  for (let i = 0; i < many; i++) {
    const at = on(points[i * 2] / 100, points[i * 2 + 1] / 100);
    own[i] = some(i * 1.37);
    one.position.copy(at).multiplyScalar(R * 1.004);
    one.lookAt(at.multiplyScalar(R * 3));
    one.updateMatrix();
    land.setMatrixAt(i, one.matrix);
  }
  dot.setAttribute("own", new THREE.InstancedBufferAttribute(own, 1));

  // The lines of the languages, over the land and the seas.
  const lines = new THREE.SphereGeometry(R * 1.014, 96, 48, 0, Math.PI * 2, (90 - TOP) * RAD, TOP * 2 * RAD);
  const lit = new THREE.Vector4(1, 0, 0, 0);
  const said = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: SAID_V, fragmentShader: SAID, uniforms: { map: { value: written(cast.tongues, small ? 3072 : 4096) }, lit: { value: lit }, voice: voice_, on: { value: 0 } } });
  put(lines, said, earth, 3.4);

  const sun = new THREE.DirectionalLight("#ffd9ae", 2.4);
  sun.position.set(-7, 6, 8);
  const sky = new THREE.HemisphereLight("#fff1e2", "#d9a58d", 1.2);
  scene.add(sun, sky);
  const room = studio(renderer, "#a9a3c9", "#ffd6b0", "#b98a78", [[-6, 5, 7, 5, 5, "#ffe6c0", 7], [7, 3, 5, 3, 7, "#ffd9b0", 4], [0, 8, 2, 8, 2, "#ffffff", 3]]);
  scene.environment = room.texture;

  // Sparks that rise from the stand.
  const bits = small ? 50 : 110;
  const specks = new THREE.BufferGeometry();
  specks.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bits * 3), 3));
  const sparks = new THREE.Points(specks, new THREE.PointsMaterial({ map: glow, size: 0.1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  sparks.renderOrder = 6;
  sparks.frustumCulled = false;
  scene.add(sparks);

  let kept: THREE.Texture[] = [];
  let [asked, tall, sel, turn] = [0, false, 0, 0];
  const sway = { x: 0, y: 0 };

  const it = {
    /** Which word of the ayah is lit. */
    say(i: number) {
      sel = i;
    },
    busy: () => lit.getComponent(sel) < 1,

    async theme() {
      const mine = ++asked;
      const dark = document.documentElement.classList.contains("dark");
      const t = dark ? "night" : "day";
      const got = await Promise.all([picture(`terrace/${t}-far`), picture(`terrace/${t}${small ? "-small" : ""}`)]);
      if (mine !== asked) {
        got.forEach((x) => x.dispose());
        return;
      }
      kept.forEach((x) => x.dispose());
      kept = got;
      [far.value, stone.value] = got;
      shared.night.value = dark ? 1 : 0;
      sun.intensity = dark ? 1.2 : 2.4;
      sky.intensity = dark ? 0.7 : 1.2;
      scene.environmentIntensity = dark ? 0.65 : 1;
      const paint = (u: THREE.IUniform, c: string) => u.value.set(c).convertLinearToSRGB();
      paint(sea.uniforms.deep, dark ? "#050a26" : "#0a1436");
      paint(sea.uniforms.shallow, dark ? "#14265c" : "#1d4a78");
      paint(rim, dark ? "#6f9cff" : "#8fd0ff");
      paint(land.material.uniforms.low, dark ? "#d79a4c" : "#f0b765");
      paint(land.material.uniforms.high, dark ? "#ffdca0" : "#fff0cc");
      pool.material.opacity = dark ? 0.6 : 0.3;
      heart.material.opacity = dark ? 0.5 : 0.42;
    },

    size(w: number, h: number) {
      renderer.setPixelRatio(Math.min(ratio, Math.sqrt(MOST / (w * h))));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      tall = camera.aspect < 1;
      camera.fov = (Math.atan(TAN * Math.min(1, WIDE / camera.aspect) * 0.95) * 360) / Math.PI;
    },

    draw(p: number, come: number, now: number, x: number, y: number, past: number, calm: boolean) {
      shared.time.value = now;
      const k = calm ? 1 : Math.min(1, past * 3);
      sway.x += ((calm ? 0 : x) - sway.x) * k;
      sway.y += ((calm ? 0 : y) - sway.y) * k;
      const go = ease(0.08, 0.36, p);
      const voice = cast.loud();
      // It comes nearer, and leaves room for what is said beside it, or under it on a phone.
      camera.position.set(sway.x * 0.45, EYE.y - sway.y * 0.16 + go * 0.3, EYE.z + (1 - come) * 0.4 - go * (tall ? 0.3 : 1.6));
      const aside = tall || camera.aspect < 1.2 ? 0 : -0.85 * go;
      camera.lookAt(LOOK.x + sway.x * 0.2 + aside, LOOK.y + (tall ? -0.62 * go : go * 0.12), LOOK.z);
      camera.updateProjectionMatrix();

      // It never stops turning, and grows as the page comes to it.
      turn = calm ? 58 : (turn + past * (4.5 + (1 - come) * 60)) % 360;
      const large = (tall ? 0.74 : 1) * lerp(0.8, 1, go) * lerp(0.92, 1, come);
      whole.scale.setScalar(large);
      // It stays on its foot, however large it is.
      whole.position.y = SEAT + (HEART - SEAT) * large;
      whole.rotation.x = 0.16 + (calm ? 0 : sway.y * 0.06);
      earth.rotation.y = -turn * RAD - sway.x * 0.12;
      voice_.value = voice;
      said.uniforms.on.value = calm ? 1 : ease(0.02, 0.2, p) * 0.75 + 0.25 * come;
      for (let i = 0; i < 4; i++) {
        const to = +(i === sel);
        const was = lit.getComponent(i);
        lit.setComponent(i, calm ? to : was + (to - was) * Math.min(1, past * 5));
      }
      heart.position.set(0, whole.position.y, -0.8);
      heart.quaternion.copy(camera.quaternion);
      heart.scale.setScalar(1.1 + voice * 0.35);
      pool.scale.setScalar(1 + (calm ? 0 : Math.sin(now * 0.9) * 0.03) + voice * 0.12);
      const place = specks.attributes.position;
      for (let i = 0; i < bits; i++) {
        const [a, b, c] = [some(i * 1.9), some(i * 4.3), some(i * 6.1)];
        const up = (b + now * (0.02 + a * 0.03)) % 1;
        const round = c * Math.PI * 2 + now * 0.12;
        const out = 1.2 + a * 3.4 * up;
        place.setXYZ(i, Math.sin(round) * out, STAND + up * 6.4, Math.cos(round) * out);
      }
      place.needsUpdate = true;
      renderer.render(scene, camera);
    },

    dispose() {
      asked = -1;
      kept.forEach((x) => x.dispose());
      said.uniforms.map.value.dispose();
      clear(scene);
      masks.dispose();
      room.dispose();
      renderer.dispose();
    },
  } satisfies Drawn & { say(i: number): void };
  it.size(canvas.clientWidth, canvas.clientHeight);
  await it.theme();
  await renderer.compileAsync(scene, camera).catch(() => {});
  return it;
}
export type Globe = Awaited<ReturnType<typeof globe>>;
