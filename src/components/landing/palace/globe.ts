import * as THREE from "three";
import { star, studio } from "@/components/journey/film/kit";
import { ease, lerp, some } from "@/components/journey/film/time";
import { clear, depths, drawn, GRID, picture, VERTEX, view, WIDE, type Drawn } from "./view";

/*
 * The open terrace of the palace, with a globe of brass and crystal over its
 * stand. A word of the Quran is in the heart of it, and what it means goes
 * round it on three bands, in the languages of the world.
 */

/** Where the pictures were taken from: tools/palace/terrace.ts. */
const EYE = new THREE.Vector3(0, 2.6, 13);
const LOOK = new THREE.Vector3(0, 3.5, 0);
const FOV = 50;
const { tan: TAN, sheet } = view(EYE, LOOK, FOV);
/** The top of the stand, and the middle of the globe. */
const [STAND, HEART] = [1.02, 3.92];
/** Each band: how far out it is, how high in the globe, how it leans, and how fast it goes round. */
const BANDS = [
  { r: 2.12, y: 1.02, lean: 0.1, side: 0.07, speed: 0.16 },
  { r: 2.4, y: -0.98, lean: 0.1, side: -0.06, speed: -0.13 },
  { r: 2.02, y: -1.62, lean: 0.1, side: 0.05, speed: 0.19 },
] as const;
const TALL = 0.46;
const DEEP = 12;

const FAR = `varying vec2 v; uniform sampler2D map; uniform float time, night;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 c = texture2D(map, v).rgb;
  float star = smoothstep(0.1, 0.3, dot(c - texture2D(map, v, 4.0).rgb, vec3(0.33))) * night * smoothstep(0.6, 0.68, v.y);
  gl_FragColor = vec4(c * (1.0 + star * 0.9 * sin(time * 2.2 + hash(floor(v * 90.0)) * 40.0)), 1.0);
}`;
const STONE = `varying vec2 v; uniform sampler2D map, masks; void main() { gl_FragColor = vec4(texture2D(map, v).rgb, texture2D(masks, v).r); }`;
/** Crystal: seen at its edge, and hardly in the middle. */
const CRYSTAL = [
  `varying vec3 n, e; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
  `varying vec3 n, e; uniform vec3 colour, body; uniform float much;
void main() {
  float rim = pow(1.0 - abs(dot(normalize(n), normalize(e))), 2.6);
  float shine = pow(max(dot(reflect(-normalize(e), normalize(n)), normalize(vec3(-0.55, 0.62, 0.56))), 0.0), 60.0);
  vec3 deep = body * (0.62 + 0.75 * smoothstep(-0.9, 0.9, normalize(n).y));
  gl_FragColor = vec4(mix(deep, colour, min(1.0, rim + shine)), min(1.0, much + rim * 0.75 + shine * 0.8));
}`,
] as const;

export interface GlobeCast {
  /** The site's Arabic lettering. */
  family: string;
  words: string[];
  /** For each word, what it means in each language. */
  meanings: string[][];
}

/** A word in gold, as thin sheets one behind another. */
function solid(word: string, family: string) {
  const em = 340;
  const edge = 40;
  const font = `${em}px ${family}`;
  const pen = document.createElement("canvas").getContext("2d")!;
  pen.font = font;
  pen.direction = "rtl";
  pen.textAlign = "left";
  const m = pen.measureText(word);
  const [l, r, up, down] = [m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent];
  const [w, h] = [Math.ceil(l + r) + edge * 2, Math.ceil(up + down) + edge * 2];
  const map = drawn(w, h, (p) => {
    p.font = font;
    p.direction = "rtl";
    p.textAlign = "left";
    p.fillStyle = "#fff";
    p.fillText(word, edge + l, edge + up);
  });
  map.anisotropy = 4;
  // As large as there is room for between the bands.
  const size = Math.min(2.9 / w, 1.62 / h);
  const plane = new THREE.PlaneGeometry(w * size, h * size);
  const group = new THREE.Group();
  const skins = Array.from({ length: DEEP }, (_, i) => {
    const front = i === DEEP - 1;
    const skin = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { map: { value: map }, on: { value: 0 }, front: { value: front ? 1 : 0 }, k: { value: i / (DEEP - 1) }, time: { value: 0 }, step: { value: new THREE.Vector2(3 / w, 3 / h) } },
      vertexShader: VERTEX,
      fragmentShader: `varying vec2 v; uniform sampler2D map; uniform float on, front, k, time; uniform vec2 step;
void main() {
  float a = texture2D(map, v).a;
  float e = fwidth(a) * 0.75 + 0.03;
  float is = smoothstep(0.5 - e, 0.5 + e, a) * on;
  if (is < 0.01) discard;
  vec2 g = vec2(texture2D(map, v + vec2(step.x, 0.0), 2.0).a - texture2D(map, v - vec2(step.x, 0.0), 2.0).a, texture2D(map, v + vec2(0.0, step.y), 2.0).a - texture2D(map, v - vec2(0.0, step.y), 2.0).a);
  float lit = clamp(0.62 + dot(-g, normalize(vec2(-0.6, 0.8))) * 0.9, 0.0, 1.0);
  vec3 face = mix(vec3(0.80, 0.42, 0.10), vec3(1.0, 0.88, 0.55), lit) + 0.35 * pow(0.5 + 0.5 * sin(v.x * 5.0 - v.y * 2.0 - time * 1.1), 14.0);
  vec3 side = mix(vec3(0.22, 0.08, 0.02), vec3(0.62, 0.31, 0.08), k);
  gl_FragColor = vec4(mix(side, face, front), is);
}`,
    });
    const mesh = new THREE.Mesh(plane, skin);
    mesh.position.z = (i / (DEEP - 1) - 1) * 0.2;
    mesh.renderOrder = 4 + i * 0.01;
    group.add(mesh);
    return skin;
  });
  return { group, skins };
}

/** A strip with meanings on it one after another, which goes twice round a band. */
const strip = (said: string[], w: number, h: number) => {
  const map = drawn(w, h, (pen) => {
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    const room = w / said.length;
    said.forEach((text, i) => {
      let size = h * 0.6;
      const set = () => void (pen.font = `600 ${size}px system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif`);
      set();
      size *= Math.min(1, (room - h * 1.5) / pen.measureText(text).width);
      set();
      pen.fillStyle = "#ffe9bd";
      pen.fillText(text, (i + 0.5) * room, h * 0.52);
      pen.fillStyle = "#e9b45f";
      star(pen, i * room, h / 2, h * 0.17);
      pen.fill();
      if (!i) {
        star(pen, w, h / 2, h * 0.17);
        pen.fill();
      }
    });
  });
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.x = 2;
  map.anisotropy = 8;
  return map;
};

export async function globe(canvas: HTMLCanvasElement, cast: GlobeCast) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const ratio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5);
  const [masks, depth] = await Promise.all([picture("terrace/masks"), depths("terrace"), document.fonts.load(`100px ${cast.family}`, cast.words.join(" ")).catch(() => [])]);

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
  const light = (w: number, h: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    mesh.renderOrder = 2;
    scene.add(mesh);
    return mesh;
  };
  const pool = light(9, 9);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.05;
  const heart = light(9.5, 9.5);

  // Whatever is not see-through is drawn before all that is, and the terrace would then lie over it.
  const metal = (colour: string, rough = 0.28, side: THREE.Side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ color: colour, roughness: rough, metalness: 0.92, transparent: true, side });
  const brass = metal("#ecc88c", 0.24);
  const inner = metal("#c99a58", 0.45, THREE.BackSide);
  const enamel = new THREE.MeshStandardMaterial({ color: "#07383d", roughness: 0.32, metalness: 0.35, transparent: true });
  const put = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D, order = 3) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.renderOrder = order;
    to.add(mesh);
    return mesh;
  };

  const whole = new THREE.Group();
  scene.add(whole);
  // The foot it turns on, which stands on the stone.
  const foot = [[0, 0], [0.62, 0], [0.64, 0.06], [0.42, 0.12], [0.2, 0.2], [0.13, 0.36], [0.2, 0.44], [0.13, 0.52], [0, 0.54]].map(([x, y]) => new THREE.Vector2(x, y));
  const stem = put(new THREE.LatheGeometry(foot, 40), brass, scene);
  stem.position.y = STAND;

  // Rings that stand up round it, and the crystal within.
  const cage = new THREE.Group();
  whole.add(cage);
  const upright = new THREE.TorusGeometry(2.36, 0.035, 10, 140);
  // They are seen at the sides, where they do not cross what is written.
  const uprights = [-0.62, 0, 0.62].map((a) => {
    const ring = put(upright, brass, cage);
    ring.rotation.y = a;
    return ring;
  });
  for (const y of [-1, 1]) put(new THREE.SphereGeometry(0.11, 20, 14), brass, whole).position.y = y * 2.4;
  put(new THREE.ConeGeometry(0.07, 0.42, 16), brass, whole).position.y = 2.68;
  const crystal = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: CRYSTAL[0], fragmentShader: CRYSTAL[1], uniforms: { colour: { value: new THREE.Color("#fff3da").convertLinearToSRGB() }, body: { value: new THREE.Color() }, much: { value: 0 } } });
  put(new THREE.SphereGeometry(1.86, 64, 40), crystal, whole, 3.5);

  // The bands. Every word has its own lettering on each, and one gives way to the next.
  const [long, high] = small ? [2048, 120] : [4096, 216];
  const share = Math.ceil(cast.meanings[0].length / BANDS.length);
  const bands = BANDS.map(({ r, y, lean, side }, b) => {
    const tilt = new THREE.Group();
    tilt.position.y = y;
    tilt.rotation.set(lean, 0, side);
    whole.add(tilt);
    const turn = new THREE.Group();
    tilt.add(turn);
    const skin = new THREE.CylinderGeometry(r, r, TALL, 120, 1, true);
    put(skin, enamel, turn);
    put(skin, inner, turn);
    for (const s of [-1, 1]) put(new THREE.TorusGeometry(r, 0.028, 8, 140).rotateX(Math.PI / 2), brass, turn).position.y = (s * TALL) / 2;
    const on = new THREE.CylinderGeometry(r + 0.008, r + 0.008, TALL * 0.92, 120, 1, true);
    const texts = cast.meanings.map((all) => put(on, new THREE.MeshBasicMaterial({ map: strip(all.slice(b * share, (b + 1) * share), long, high), transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }), turn, 3.2));
    return { tilt, turn, texts };
  });
  const words = cast.words.map((w) => {
    const made = solid(w, cast.family);
    whole.add(made.group);
    return made;
  });

  const sun = new THREE.DirectionalLight("#ffd9ae", 2.4);
  sun.position.set(-7, 6, 8);
  const sky = new THREE.HemisphereLight("#fff1e2", "#d9a58d", 1.2);
  scene.add(sun, sky);
  const room = studio(renderer, "#a9a3c9", "#ffd6b0", "#b98a78", [[-6, 5, 7, 5, 5, "#ffe6c0", 7], [7, 3, 5, 3, 7, "#ffd9b0", 4], [0, 8, 2, 8, 2, "#ffffff", 3]]);
  scene.environment = room.texture;

  // Sparks that rise from the stand.
  const many = small ? 50 : 110;
  const specks = new THREE.BufferGeometry();
  specks.setAttribute("position", new THREE.BufferAttribute(new Float32Array(many * 3), 3));
  const sparks = new THREE.Points(specks, new THREE.PointsMaterial({ map: glow, size: 0.11, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  sparks.renderOrder = 6;
  sparks.frustumCulled = false;
  scene.add(sparks);

  let kept: THREE.Texture[] = [];
  let [asked, tall, now0, sel] = [0, false, 0, 0];
  const shown: number[] = words.map((_, i) => (i ? 0 : 1));
  const sway = { x: 0, y: 0 };

  const it = {
    /** Which word is in the heart of the globe. */
    say(i: number) {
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
      crystal.uniforms.body.value.set(dark ? "#0a2440" : "#0a5058").convertLinearToSRGB();
      crystal.uniforms.much.value = dark ? 0.62 : 0.86;
      pool.material.opacity = dark ? 0.6 : 0.3;
      heart.material.opacity = dark ? 0.5 : 0.42;
    },

    size(w: number, h: number) {
      renderer.setPixelRatio(Math.min(ratio, 2600 / w));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      tall = camera.aspect < 1;
      camera.fov = (Math.atan(TAN * Math.min(1, WIDE / camera.aspect) * 0.95) * 360) / Math.PI;
    },

    draw(p: number, come: number, now: number, x: number, y: number, past: number, calm: boolean) {
      shared.time.value = now0 = now;
      const k = calm ? 1 : Math.min(1, past * 3);
      sway.x += ((calm ? 0 : x) - sway.x) * k;
      sway.y += ((calm ? 0 : y) - sway.y) * k;
      const go = ease(0.08, 0.36, p);
      // It comes nearer, and leaves room for what is said beside it, or under it on a phone.
      camera.position.set(sway.x * 0.45, EYE.y - sway.y * 0.16 + go * 0.3, EYE.z + (1 - come) * 0.4 - go * (tall ? 0.3 : 1.3));
      const aside = tall || camera.aspect < 1.2 ? 0 : -0.5 * go;
      camera.lookAt(LOOK.x + sway.x * 0.2 + aside, LOOK.y + (tall ? -0.55 * go : go * 0.1), LOOK.z);
      camera.updateProjectionMatrix();

      const breath = calm ? 0 : Math.sin(now * 0.7) * 0.03;
      whole.position.y = HEART + breath + (1 - come) * 0.3;
      whole.scale.setScalar((tall ? 0.94 : 1) * lerp(0.92, 1, come));
      cage.rotation.y = calm ? 0 : Math.sin(now * 0.22) * 0.14;
      uprights.forEach((ring, i) => (ring.rotation.x = calm ? 0 : Math.sin(now * 0.2 + i * 2) * 0.05));
      bands.forEach(({ turn, texts }, b) => {
        turn.rotation.y = 0.35 + b * 1.1 + (calm ? 0 : now * BANDS[b].speed);
        texts.forEach((t, i) => {
          t.material.opacity = shown[i];
          t.visible = shown[i] > 0.01;
        });
      });
      words.forEach(({ group, skins }, i) => {
        const to = +(i === sel);
        const gone = shown.some((s, j) => j !== sel && s > 0.45);
        shown[i] = calm ? to : to ? (gone ? shown[i] : Math.min(1, shown[i] + past * 1.5)) : Math.max(0, shown[i] - past * 1.9);
        const on = ease(0, 1, shown[i]);
        group.visible = on > 0.01;
        if (!group.visible) return;
        // Each turns in from one side, and out to the other.
        const face = Math.atan2(camera.position.x, camera.position.z);
        group.rotation.y = face * 0.8 + (1 - on) * (to ? -1.1 : 1.1) + (calm ? 0 : Math.sin(now * 0.5) * 0.14);
        group.position.y = 0.06;
        group.position.z = 0.1;
        group.scale.setScalar(lerp(0.8, 1, on));
        for (const s of skins) {
          s.uniforms.on.value = on;
          s.uniforms.time.value = now0;
        }
      });

      heart.position.set(0, whole.position.y, -0.6);
      heart.quaternion.copy(camera.quaternion);
      pool.scale.setScalar(1 + (calm ? 0 : Math.sin(now * 0.9) * 0.03));
      const place = specks.attributes.position;
      for (let i = 0; i < many; i++) {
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
