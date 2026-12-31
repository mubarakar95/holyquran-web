import * as THREE from "three";
import { studio } from "@/components/journey/film/kit";
import { clamp, ease, lerp, some } from "@/components/journey/film/time";
import { solid } from "./gold";
import { clear, depths, drawn, GRID, picture, VERTEX, view, WIDE, type Drawn } from "./view";

/*
 * The open terrace of the palace, with the Earth on its stand: seas of dark
 * glass, and land of gold points. A word of the Quran stands over it. As it
 * comes, light goes out from Makkah over the world, and each language that it
 * reaches answers with what the word means.
 */

/** Where the pictures were taken from: tools/palace/terrace.ts. */
const EYE = new THREE.Vector3(0, 2.6, 13);
const LOOK = new THREE.Vector3(0, 3.5, 0);
const FOV = 50;
const { tan: TAN, sheet } = view(EYE, LOOK, FOV);
/** The top of the stand, the middle of the Earth, and how large it is. */
const [STAND, HEART, R] = [1.02, 3.5, 1.8];
const MAKKAH = [21.42, 39.83] as const;
/** Where the arm rests on its foot. */
const SEAT = STAND + 0.5;
/** How far round the Earth its light goes in a second. */
const SPREAD = 1.05;

const FAR = `varying vec2 v; uniform sampler2D map; uniform float time, night;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 c = texture2D(map, v).rgb;
  float star = smoothstep(0.1, 0.3, dot(c - texture2D(map, v, 4.0).rgb, vec3(0.33))) * night * smoothstep(0.6, 0.68, v.y);
  gl_FragColor = vec4(c * (1.0 + star * 0.9 * sin(time * 2.2 + hash(floor(v * 90.0)) * 40.0)), 1.0);
}`;
const STONE = `varying vec2 v; uniform sampler2D map, masks; void main() { gl_FragColor = vec4(texture2D(map, v).rgb, texture2D(masks, v).r); }`;

const ROUND_V = `varying vec3 n, e, at; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); at = normalize(position); n = normalize(normalMatrix * normal); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`;
/** The seas: dark glass that is lit at its edge, with the lines of a chart on it, and the light as it goes over them. */
const SEA = `varying vec3 n, e, at; uniform vec3 deep, shallow, rim, makkah; uniform float wave, fades, voice;
float line(float x) { float f = abs(fract(x) - 0.5); return 1.0 - smoothstep(0.0, fwidth(x) * 1.4, 0.5 - f); }
void main() {
  float face = max(dot(normalize(n), normalize(e)), 0.0);
  float lit = 0.5 + 0.5 * dot(normalize(n), normalize(vec3(-0.5, 0.72, 0.5)));
  vec3 c = mix(deep, shallow, lit * lit);
  float lat = asin(clamp(at.y, -1.0, 1.0)), lon = atan(at.x, at.z);
  c += rim * 0.1 * max(line(lat / 0.2618), line(lon / 0.2618) * step(abs(lat), 1.31)) * face;
  float d = acos(clamp(dot(normalize(at), makkah), -1.0, 1.0)) - wave;
  c += vec3(1.0, 0.62, 0.26) * exp(-d * d * 90.0) * 0.5 * fades;
  c += rim * pow(1.0 - face, 3.2) * (0.9 + voice * 0.5);
  c += vec3(1.0, 0.94, 0.84) * pow(max(dot(reflect(-normalize(e), normalize(n)), normalize(vec3(-0.5, 0.66, 0.56))), 0.0), 70.0) * 0.55;
  gl_FragColor = vec4(c, 1.0);
}`;
/** The air round it. */
const AIR = `varying vec3 n, e, at; uniform vec3 rim; uniform float voice; void main() {
  float k = clamp(-dot(normalize(n), normalize(e)), 0.0, 1.0);
  gl_FragColor = vec4(rim * pow(k * 1.45, 3.4) * (0.75 + voice * 0.9), 1.0);
}`;
const LAND_V = `attribute float from, own; uniform float wave, fades, time, size; varying float lit, gleam;
void main() {
  float d = from - wave;
  lit = exp(-d * d * 60.0) * fades + smoothstep(0.0, -0.9, d) * 0.16 * fades;
  gleam = 0.5 + 0.5 * sin(time * (0.6 + own) + own * 50.0);
  vec4 p = modelViewMatrix * instanceMatrix * vec4(position * size * (0.86 + own * 0.2 + lit * 0.75), 1.0);
  gl_Position = projectionMatrix * p;
}`;
const LAND = `uniform vec3 low, high; varying float lit, gleam; void main() { gl_FragColor = vec4(mix(low, high, gleam * 0.45) + vec3(1.0, 0.72, 0.4) * lit, 1.0); }`;
/** A way of light from Makkah to where a language is spoken. */
const WAY_V = `varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const WAY = `varying vec2 v; uniform float wave, fades, reach; void main() {
  float head = wave / reach;
  float is = smoothstep(head, head - 0.02, v.x) * (0.3 + 0.7 * exp(-max(head - v.x, 0.0) * 3.0)) * fades;
  gl_FragColor = vec4(mix(vec3(1.0, 0.55, 0.2), vec3(1.0, 0.95, 0.8), exp(-abs(head - v.x) * 14.0)), is * 0.6);
}`;

export interface GlobeCast {
  /** The site's Arabic lettering. */
  family: string;
  words: string[];
  /** Where each language is at home, as a latitude and a longitude, and at which side of the Earth what it says floats, in degrees from the top. Not all say something. */
  tongues: { home: [number, number]; side?: number }[];
  /** Told where what it says floats in the window, where its home is, how much of it is there, and how much of the light has reached it. */
  tell: (tongue: number, x: number, y: number, homeX: number, homeY: number, on: number, lit: number) => void;
  /** How loud the voice is, from 0 to 1. */
  loud: () => number;
}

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
    document.fonts.load(`100px ${cast.family}`, cast.words.join(" ")).catch(() => []),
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
  const crown = light(5, 3);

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
  const makkah = on(...MAKKAH);
  const waves = { wave: { value: 0 }, fades: { value: 0 }, voice: { value: 0 }, time: shared.time };
  const rim = { value: new THREE.Color() };
  const sea = new THREE.ShaderMaterial({ transparent: true, vertexShader: ROUND_V, fragmentShader: SEA, uniforms: { ...waves, rim, deep: { value: new THREE.Color() }, shallow: { value: new THREE.Color() }, makkah: { value: makkah } } });
  put(new THREE.SphereGeometry(R, 72, 48), sea, earth, 3.1);
  const air = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, vertexShader: ROUND_V, fragmentShader: AIR, uniforms: { rim, voice: waves.voice } });
  put(new THREE.SphereGeometry(R * 1.16, 48, 32), air, whole, 2.9);

  const many = points.length / 2;
  const dot = new THREE.CircleGeometry(1, 6);
  const [from, own] = [new Float32Array(many), new Float32Array(many)];
  const land = new THREE.InstancedMesh(dot, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: LAND_V, fragmentShader: LAND, uniforms: { ...waves, size: { value: 0.0205 }, low: { value: new THREE.Color() }, high: { value: new THREE.Color() } } }), many);
  land.renderOrder = 3.2;
  land.frustumCulled = false;
  earth.add(land);
  const one = new THREE.Object3D();
  for (let i = 0; i < many; i++) {
    const at = on(points[i * 2] / 100, points[i * 2 + 1] / 100);
    from[i] = at.angleTo(makkah);
    own[i] = some(i * 1.37);
    one.position.copy(at).multiplyScalar(R * 1.004);
    one.lookAt(at.multiplyScalar(R * 3));
    one.updateMatrix();
    land.setMatrixAt(i, one.matrix);
  }
  dot.setAttribute("from", new THREE.InstancedBufferAttribute(from, 1));
  dot.setAttribute("own", new THREE.InstancedBufferAttribute(own, 1));

  // From Makkah to each language, over the seas.
  const pin = put(new THREE.SphereGeometry(0.038, 14, 10), new THREE.MeshBasicMaterial({ color: "#fff3d6", transparent: true, toneMapped: false }), earth, 3.6);
  pin.position.copy(makkah).multiplyScalar(R * 1.012);
  const tongues = cast.tongues.map(({ home, side }) => {
    const to = on(...home);
    const reach = Math.max(0.05, to.angleTo(makkah));
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => {
      const k = i / 14;
      return makkah.clone().lerp(to, k).normalize().multiplyScalar(R * (1.006 + Math.sin(k * Math.PI) * Math.min(0.3, reach * 0.24)));
    }));
    const way = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: WAY_V, fragmentShader: WAY, uniforms: { ...waves, reach: { value: reach } } });
    put(new THREE.TubeGeometry(curve, 36, side === undefined ? 0.006 : 0.009, 5), way, earth, 3.5);
    return { reach, side, at: to.multiplyScalar(R * 1.01) };
  });

  const words = cast.words.map((w) => {
    const made = solid(w, cast.family, (wide, high) => Math.min(3.1 / wide, 1.5 / high), 0.17);
    scene.add(made.group);
    return made;
  });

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
  let [asked, tall, sel, since, turn] = [0, false, 0, 0, 0];
  const shown: number[] = words.map((_, i) => (i ? 0 : 1));
  const sway = { x: 0, y: 0 };
  const [spot, middle, eye, ray] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  const it = {
    /** Which word stands over the Earth. Its light sets out from Makkah. */
    say(i: number) {
      if (i !== sel) since = 0;
      sel = i;
    },
    busy: () => shown.some((k, i) => k !== +(i === sel)),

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
      crown.material.opacity = dark ? 0.45 : 0.3;
    },

    size(w: number, h: number) {
      renderer.setPixelRatio(Math.min(ratio, 2600 / w));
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
      camera.lookAt(LOOK.x + sway.x * 0.2 + aside, LOOK.y + (tall ? -0.55 * go : go * 0.28), LOOK.z);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      // It shows the lands from Europe to the islands of the east, and never the empty sea.
      turn = calm ? 58 : 58 + Math.sin(now * 0.17) * 24 + sway.x * 8;
      const large = (tall ? 0.8 : 1) * lerp(0.92, 1, come);
      whole.scale.setScalar(large);
      // It stays on its foot, however large it is.
      whole.position.y = SEAT + (HEART - SEAT) * large;
      whole.rotation.x = 0.3 - go * 0.04 + (calm ? 0 : sway.y * 0.06);
      earth.rotation.y = -turn * RAD + (1 - come) * 1.4;
      since += calm ? 0 : past;
      const wave = calm ? 1.7 : since * SPREAD;
      waves.wave.value = wave;
      waves.fades.value = calm ? 1 : Math.min(1, since * 4) * (1 - ease(2.7, 3.5, since));
      waves.voice.value = voice;
      pin.scale.setScalar(1 + (calm ? 0 : 0.35 * Math.sin(now * 3) ** 2) + voice);
      earth.updateWorldMatrix(true, false);
      whole.getWorldPosition(middle);
      eye.copy(camera.position).sub(middle).normalize();
      const [w, h] = [canvas.clientWidth, canvas.clientHeight];
      const pixel = (v: THREE.Vector3) => (v.project(camera), [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h] as const);
      tongues.forEach(({ at, reach, side }, i) => {
        if (side === undefined) return;
        spot.copy(at).applyMatrix4(earth.matrixWorld);
        const face = eye.dot(ray.copy(spot).sub(middle).normalize());
        const [hx, hy] = pixel(spot);
        const a = side * RAD;
        const out = calm ? 0 : Math.sin(now * 0.5 + i * 2.1) * 0.05;
        spot.set(middle.x + Math.sin(a) * R * (tall ? 1.1 : 1.66 + out), middle.y + Math.cos(a) * R * (tall ? 1 : 1.34) + out, middle.z);
        const [fx, fy] = pixel(spot);
        const lit = calm ? 1 : clamp(Math.exp(-Math.max(0, wave - reach) * 0.8) * +(wave > reach) * waves.fades.value);
        cast.tell(i, fx, fy, hx, hy, ease(-0.25, 0.12, face) * ease(0.04, 0.2, p), lit);
      });

      words.forEach(({ group, skins }, i) => {
        const to = +(i === sel);
        const gone = shown.some((s, j) => j !== sel && s > 0.45);
        shown[i] = calm ? to : to ? (gone ? shown[i] : Math.min(1, shown[i] + past * 1.5)) : Math.max(0, shown[i] - past * 1.9);
        // The title stands there first.
        const is = ease(0, 1, shown[i]) * ease(0.04, 0.16, p);
        group.visible = is > 0.01;
        if (!group.visible) return;
        // Each turns in from one side, and out to the other.
        group.rotation.y = Math.atan2(camera.position.x, camera.position.z) * 0.8 + (1 - is) * (to ? -1.1 : 1.1) + (calm ? 0 : Math.sin(now * 0.5) * 0.16);
        group.position.set(0, HEART + (tall ? 2.55 : 3.0) + (calm ? 0 : Math.sin(now * 0.8) * 0.05), 0.2);
        group.scale.setScalar(lerp(0.8, 1, is) * (tall ? 0.8 : 0.92) * (1 + voice * 0.05));
        for (const s of skins) {
          s.uniforms.on.value = is;
          s.uniforms.time.value = now;
        }
      });

      for (const [mesh, high] of [[heart, HEART], [crown, HEART + (tall ? 2.55 : 3)]] as const) {
        mesh.position.set(0, high, -0.8);
        mesh.quaternion.copy(camera.quaternion);
        mesh.scale.setScalar((1 + voice * 0.35) * (mesh === crown ? ease(0.04, 0.16, p) : 1));
      }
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
      for (const { skins } of words) skins[0].uniforms.map.value.dispose();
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
