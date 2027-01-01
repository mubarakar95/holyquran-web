import * as THREE from "three";
import { studio } from "@/components/journey/film/kit";
import { ease, lerp, some } from "@/components/journey/film/time";
import { ask, isSmall, most } from "./care";
import { clear, depths, drawn, GRID, picture, VERTEX, view, WIDE, type Drawn } from "./view";

/*
 * The open terrace of the palace, with the Earth on its stand: seas of the
 * site's own evening glass, and land of gold points. The ayahs go round it on a
 * band of enamel, as the horizon does on an old globe. It rolls with the voice and
 * does not stop between one ayah and the next, and the word that is said is lit on
 * it. What that word means floats over the Earth on plates of gold,
 * one for each language, which turn with it.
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
/** How far over the Earth the panes float, and how wide and high they are. */
const [OVER, WIDTH, HEIGHT] = [1.2, 1.9, 0.676];
/** The panes, in rows round it: how far north each row is, how many are in it, and where the first of them is. */
const PANES = [[47, 6, 0], [9, 7, 24]] as const;
/** The band: how far from the middle it goes round, how high it is, how far under the middle, and how it leans. */
const [BAND, BROAD, UNDER, LEANS] = [2.86, 1.14, 1.0, 0.2];
/** All that is recited is on one ribbon, which rolls round as the band. How much of the round a word takes, and the mark after an ayah, in degrees. */
const [WORD, MARK] = [29, 15];
/** The ribbon is kept in rows, each a whole round of it. So much of a row is the same as in the next, for a word must not be cut in two. */
const [ROUND, SHARED] = [360, 40];
const ROW = ROUND - SHARED;
/** The picture of what is on them: a column for each word, and a row for each language. */
const [CELL_W, CELL_H] = [540, 192];
/** As many words as an ayah may have here. */
const MOST = 5;

const FAR = `varying vec2 v; uniform sampler2D map; uniform float time, night;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 c = texture2D(map, v).rgb;
  float star = smoothstep(0.1, 0.3, dot(c - texture2D(map, v, 4.0).rgb, vec3(0.33))) * night * smoothstep(0.6, 0.68, v.y);
  gl_FragColor = vec4(c * (1.0 + star * 0.9 * sin(time * 2.2 + hash(floor(v * 90.0)) * 40.0)), 1.0);
}`;
const STONE = `varying vec2 v; uniform sampler2D map, masks; void main() { gl_FragColor = vec4(texture2D(map, v).rgb, texture2D(masks, v).r); }`;

const ROUND_V = `varying vec3 n, e, at; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); at = normalize(position); n = normalize(normalMatrix * normal); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`;
/** The seas: glass with the colours of the site in it, from peach where it is lit to plum, and the lines of a chart in gold. */
const SEA = `varying vec3 n, e, at; uniform vec3 deep, shallow, warm, rim; uniform float voice, time;
float line(float x) { float f = abs(fract(x) - 0.5); return 1.0 - smoothstep(0.0, fwidth(x) * 1.4, 0.5 - f); }
void main() {
  vec3 m = normalize(n), to = normalize(e);
  float face = max(dot(m, to), 0.0);
  float flow = 0.09 * sin(at.y * 5.0 + time * 0.25 + 2.0 * sin(at.x * 2.4 - time * 0.17)) + 0.06 * sin(at.z * 7.0 - time * 0.2);
  float lit = clamp(0.46 + 0.54 * dot(m, normalize(vec3(-0.46, 0.76, 0.46))) + flow, 0.0, 1.0);
  vec3 c = mix(deep, shallow, smoothstep(0.12, 0.72, lit));
  c = mix(c, warm, smoothstep(0.66, 1.05, lit) * 0.85);
  float lon = atan(at.x, at.z), lat = asin(clamp(at.y, -1.0, 1.0));
  c += rim * 0.11 * max(line(lon / 0.2618) * step(abs(at.y), 0.97), line(lat / 0.2618)) * face;
  c += rim * pow(1.0 - face, 2.6) * (0.62 + voice * 0.5);
  c += vec3(1.0, 0.95, 0.88) * pow(max(dot(reflect(-to, m), normalize(vec3(-0.5, 0.66, 0.56))), 0.0), 60.0) * 0.5;
  gl_FragColor = vec4(c, 1.0);
}`;
/** The air round it. */
const AIR = `varying vec3 n, e, at; uniform vec3 rim; uniform float voice; void main() {
  float k = clamp(-dot(normalize(n), normalize(e)), 0.0, 1.0);
  gl_FragColor = vec4(rim * pow(k * 1.45, 3.4) * (0.5 + voice * 0.9), 1.0);
}`;
const LAND_V = `attribute float own; uniform float time, size; varying float gleam;
void main() {
  gleam = 0.5 + 0.5 * sin(time * (0.6 + own) + own * 50.0);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position * size * (0.86 + own * 0.2), 1.0);
}`;
const LAND = `uniform vec3 low, high; varying float gleam; void main() { gl_FragColor = vec4(mix(low, high, gleam * 0.45), 0.62); }`;
/** A pane, with one word that goes over into the next. */
const PANE_V = `varying vec2 v; varying float to; void main() { v = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); to = dot(normalize(normalMatrix * vec3(0.0, 0.0, 1.0)), normalize(-p.xyz)); gl_Position = projectionMatrix * p; }`;
const PANE = `varying vec2 v; varying float to; uniform sampler2D map; uniform sampler2D before; uniform vec3 step_; uniform float on, voice, seen;
void main() {
  vec4 was = texture2D(before, v + vec2(step_.x / ${MOST}.0, 0.0)), now = texture2D(map, v + vec2(step_.y / ${MOST}.0, 0.0));
  vec4 c = mix(was, now, step_.z);
  float a = c.a * smoothstep(0.02, 0.42, to) * on;
  gl_FragColor = vec4(c.rgb / max(c.a, 0.001) * (1.0 + voice * 0.06), a * seen);
}`;

const BAND_V = `varying vec2 v; varying vec3 n, e; void main() { v = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`;
/** Enamel with gold in it. The light in it goes from word to word. */
const ENAMEL = `varying vec2 v; varying vec3 n, e; uniform sampler2D map, tiles; uniform vec3 deep, high, gold; uniform float at, head, total, rows, on, voice, time, seen;
void main() {
  float face = dot(normalize(n), normalize(e));
  bool inner = !gl_FrontFacing;
  face = abs(face);
  float turn = (v.x - 0.5) * 360.0;
  float y = v.y;
  vec3 c = mix(deep, high, smoothstep(0.0, 1.0, y) * 0.8 + 0.1);
  // Which place of the ribbon this is. What comes later is farther to the left.
  float s = head - turn;
  c = mix(c, gold, texture2D(tiles, vec2(-s / 9.0, y * 2.0)).r * 0.24);
  float off = abs(turn - at) / ${(WORD / 2).toFixed(1)};
  float lit = (1.0 - smoothstep(0.62, 1.0, off)) * on * seen;
  float halo = exp(-off * off * 1.1) * on;
  vec3 fire = mix(vec3(0.64, 0.13, 0.3), vec3(0.98, 0.5, 0.24), smoothstep(-0.1, 1.1, y + (turn - at) / ${(WORD / 2).toFixed(1)} * -0.3));
  c = mix(c, fire, lit * 0.94) + fire * halo * (0.22 + voice * 0.35);
  float on_ = mod(s, total), row = floor(on_ / ${ROW}.0);
  vec2 place = vec2(1.0 - (on_ - row * ${ROW}.0 + ${SHARED / 2}.0) / ${ROUND}.0, 1.0 - (row + 1.0 - y) / rows);
  // How fine it is there is told by the turn, for the place jumps from row to row.
  vec2 fine = vec2(1.0 / ${ROUND}.0, 0.0);
  vec4 text = textureGrad(map, place, fine * dFdx(turn) + vec2(0.0, dFdx(y) / rows), fine * dFdy(turn) + vec2(0.0, dFdy(y) / rows));
  c = mix(c, mix(text.rgb, vec3(1.0, 0.97, 0.9), lit), text.a * seen);
  float edge = min(y, 1.0 - y);
  // The notches of its rim, by which it is seen to roll.
  c = mix(c, gold, smoothstep(0.16, 0.1, abs(fract(s / 3.0) - 0.5)) * step(edge, 0.036) * 0.75);
  float line = smoothstep(0.012, 0.0, abs(edge - 0.045)) + smoothstep(0.006, 0.0, abs(edge - 0.068)) * 0.7;
  c = mix(c, gold, clamp(line, 0.0, 1.0) * 0.9);
  // It is round, so the light slides off its sides, and a gleam goes along it.
  c *= mix(0.42, 1.06, smoothstep(0.05, 0.85, face));
  c += gold * 0.22 * exp(-pow((turn - (mod(time * 26.0, 420.0) - 210.0)) / 12.0, 2.0));
  if (inner) c = mix(deep, high, 0.35) * 0.62;
  gl_FragColor = vec4(c, 1.0);
}`;

export interface GlobeCast {
  /** The ayahs, one after another: their words, what each means in English, and what each means in every one of the languages. */
  ayahs: { mark: string; words: { says: string; means: string }[]; tongues: string[][] }[];
  /** The lettering of the ayahs, and of the page. */
  family: string;
  face: string;
  /** Each language: its name, which way it is written, and its lettering. */
  tongues: { name: string; rtl: boolean; font: string }[];
  /** How loud the voice is, from 0 to 1. */
  loud: () => number;
  /** Where the recitation is: which ayah, which word of it, and how far along that word and along the ayah, from 0 to 1. It is asked at every picture. */
  where: () => [ayah: number, word: number, along: number, far: number];
}

/** What is on every pane. Each word is as wide as it is, on glass that is as wide as the word. One language is drawn at a time, so the page goes on between them. */
const written = async ({ tongues, ayahs }: GlobeCast, nth: number) => {
  let pen!: CanvasRenderingContext2D;
  const map = drawn(CELL_W * MOST, CELL_H * tongues.length, (p) => void (pen = p));
  {
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    for (const [row, { name, rtl, font }] of tongues.entries()) {
      await new Promise((r) => setTimeout(r, 12));
      ayahs[nth].tongues[row].forEach((text, col) => {
      const [x, y] = [(col + 0.5) * CELL_W, (row + 0.5) * CELL_H];
      // It is measured once, as large as it may be, and is made smaller by as much as it is too wide.
      pen.font = `650 66px ${font}`;
      const long = pen.measureText(text).width;
      const size = Math.max(30, Math.floor(66 * Math.min(1, (CELL_W - 140) / long)));
      pen.font = `650 ${size}px ${font}`;
      const w = Math.max(230, (long * size) / 66 + 116);
      const [left, top, high] = [x - w / 2, y - 78, 150];
      // A plate with a cusp at each end, as over the opening of a surah.
      const plate = (by: number) => {
        const [l, r, t, b] = [left + by, left + w - by, top + by, top + high - by];
        const [m, c] = [(t + b) / 2, 30];
        pen.beginPath();
        pen.moveTo(l + c * 1.5, t);
        pen.lineTo(r - c * 1.5, t);
        pen.quadraticCurveTo(r - c * 1.3, t + c, r - c * 0.45, t + c * 1.1);
        pen.quadraticCurveTo(r - c * 0.4, m - c * 0.4, r, m);
        pen.quadraticCurveTo(r - c * 0.4, m + c * 0.4, r - c * 0.45, b - c * 1.1);
        pen.quadraticCurveTo(r - c * 1.3, b - c, r - c * 1.5, b);
        pen.lineTo(l + c * 1.5, b);
        pen.quadraticCurveTo(l + c * 1.3, b - c, l + c * 0.45, b - c * 1.1);
        pen.quadraticCurveTo(l + c * 0.4, m + c * 0.4, l, m);
        pen.quadraticCurveTo(l + c * 0.4, m - c * 0.4, l + c * 0.45, t + c * 1.1);
        pen.quadraticCurveTo(l + c * 1.3, t + c, l + c * 1.5, t);
        pen.closePath();
      };
      const gold = pen.createLinearGradient(left, top, left + w * 0.6, top + high);
      ["#fff0c8", "#f0c479", "#ffe6b0", "#d99a4e"].forEach((c, i) => gold.addColorStop(i / 3, c));
      pen.save();
      pen.shadowColor = "#1c0626b3";
      pen.shadowBlur = 14;
      pen.shadowOffsetY = 6;
      pen.fillStyle = gold;
      plate(0);
      pen.fill();
      pen.restore();
      pen.strokeStyle = "#8a4a22";
      pen.lineWidth = 2.5;
      plate(9);
      pen.stroke();
      pen.direction = "ltr";
      pen.fillStyle = "#8c3512";
      pen.font = `650 24px ${font}`;
      pen.fillText(name, x, top + 37);
      pen.direction = rtl ? "rtl" : "ltr";
      pen.fillStyle = "#35093a";
      pen.font = `650 ${size}px ${font}`;
      pen.fillText(text, x, top + 90);
      });
    }
  }
  map.anisotropy = 8;
  return map;
};

/** Where each ayah begins on the ribbon, and how long all of it is: a number of whole tiles, so that its end runs into its beginning. */
const ribbon = (ayahs: GlobeCast["ayahs"]) => {
  const many = ayahs.map((a) => a.words.length);
  const bare = many.reduce((sum, n) => sum + n * WORD + MARK, 0);
  const total = Math.ceil(bare / 9) * 9;
  const mark = MARK + (total - bare) / ayahs.length;
  const starts: number[] = [];
  many.reduce((sum, n) => (starts.push(sum), sum + n * WORD + mark), 0);
  return { many, starts, total, mark, rows: Math.ceil(total / ROW) };
};
/** All of the ayahs in gold, row under row, with a flower after each that has its number. One row is drawn at a time, so the page goes on between them. */
const banner = async ({ ayahs, family, face }: GlobeCast, { starts, total, mark, rows }: ReturnType<typeof ribbon>, small: boolean) => {
  const w = small ? 2560 : 3584;
  const h = Math.round((w * BROAD) / (BAND * Math.PI * 2));
  const deg = w / ROUND;
  let pen!: CanvasRenderingContext2D;
  const map = drawn(w, h * rows, (p) => void (pen = p));
  const cell = WORD * deg * 0.9;
  const fit = (text: string, size: number, font: (size: number) => string) => {
    pen.font = font(size);
    pen.font = font(size * Math.min(1, cell / pen.measureText(text).width));
  };
  pen.textAlign = "center";
  for (let row = 0; row < rows; row++) {
    await new Promise((r) => setTimeout(r, 8));
    pen.save();
    pen.beginPath();
    pen.rect(0, row * h, w, h);
    pen.clip();
    pen.translate(0, row * h);
    const gold = pen.createLinearGradient(0, h * 0.15, 0, h * 0.7);
    ["#fff1cb", "#eebd6b", "#ffe2a2"].forEach((c, i) => gold.addColorStop(i / 2, c));
    /** Draws what has its middle there on the ribbon, if this row has any of it. Near its end a row has the beginning again. */
    const at = (s: number, draw: (x: number) => void) => {
      for (const on of [s, s + total, s - total]) {
        const from = on - row * ROW + SHARED / 2;
        if (from > -WORD && from < ROUND + WORD) draw(w - from * deg);
      }
    };
    ayahs.forEach(({ words, mark: number }, k) => {
      words.forEach(({ says, means }, i) => at(starts[k] + (i + 0.5) * WORD, (x) => {
        pen.direction = "rtl";
        pen.fillStyle = gold;
        fit(says, h * 0.4, (size) => `${size}px ${family}`);
        pen.fillText(says, x, h * 0.5);
        pen.direction = "ltr";
        pen.fillStyle = "#ffe8d2";
        fit(means, h * 0.15, (size) => `600 ${size}px ${face}`);
        pen.fillText(means, x, h * 0.84);
      }));
      at(starts[k] + words.length * WORD + mark / 2, (x) => {
        const r = h * 0.17;
        pen.save();
        pen.translate(x, h * 0.46);
        pen.strokeStyle = gold;
        pen.fillStyle = gold;
        pen.lineWidth = h * 0.012;
        for (let i = 0; i < 8; i++) {
          pen.beginPath();
          pen.ellipse(0, -r, r * 0.17, r * 0.3, 0, 0, Math.PI * 2);
          pen.fill();
          pen.rotate(Math.PI / 4);
        }
        pen.beginPath();
        pen.arc(0, 0, r * 0.82, 0, Math.PI * 2);
        pen.stroke();
        pen.direction = "ltr";
        pen.textBaseline = "middle";
        pen.font = `650 ${h * 0.15}px ${face}`;
        pen.fillText(number, 0, h * 0.008);
        pen.restore();
      });
    });
    pen.restore();
  }
  map.anisotropy = 16;
  return map;
};

const RAD = Math.PI / 180;
const on = (lat: number, lon: number, r = 1) => new THREE.Vector3(Math.cos(lat * RAD) * Math.sin(lon * RAD) * r, Math.sin(lat * RAD) * r, Math.cos(lat * RAD) * Math.cos(lon * RAD) * r);

export async function globe(canvas: HTMLCanvasElement, cast: GlobeCast) {
  const small = isSmall();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  // To ask whether each shader is well holds the page up until the graphics card has answered.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.toneMapping = THREE.NeutralToneMapping;
  const ratio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5);
  const [masks, depth, points] = await Promise.all([
    picture("terrace/masks"),
    depths("terrace"),
    ask("terrace/land.bin").then(async (r) => new Int16Array(await r.arrayBuffer())),
    document.fonts.load(`60px ${cast.family}`, cast.ayahs.flatMap((a) => a.words.map((w) => w.says)).join(" ")).catch(() => []),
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
  const LEAN = -0.17;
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
  const sea = new THREE.ShaderMaterial({ transparent: true, vertexShader: ROUND_V, fragmentShader: SEA, uniforms: { voice: voice_, rim, time: shared.time, deep: { value: new THREE.Color() }, warm: { value: new THREE.Color() }, shallow: { value: new THREE.Color() } } });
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

  /** The plates of an ayah. Those of the next one are made while this one is still recited. */
  const sheets = new Map<number, Promise<THREE.Texture>>();
  let gone = false;
  const sheetsOf = (nth: number) => {
    let made = sheets.get(nth);
    if (!made) {
      made = written(cast, nth).then((panes) => {
        if (!gone) renderer.initTexture(panes);
        return panes;
      });
      sheets.set(nth, made);
    }
    return made;
  };
  const drop = (nth: number) => {
    const made = sheets.get(nth);
    sheets.delete(nth);
    void made?.then((panes) => panes.dispose());
  };
  const path = ribbon(cast.ayahs);
  const band = await banner(cast, path, small);
  renderer.initTexture(band);
  const first = await sheetsOf(0);
  /** Those that are ready to be seen. */
  const ready = new Map([[0, first]]);
  const have = async (nth: number) => {
    const made = await sheetsOf(nth);
    if (sheets.has(nth)) ready.set(nth, made);
  };
  void have(1 % cast.ayahs.length);
  /** Which ayah and word the plates have, which they had before, and which ayah they are to have. */
  let [now_, was_, word, next_] = [0, 0, 0, 0];
  /** Where the ribbon is at the front, how fast it goes, and which place of it is lit, in degrees. */
  let [head, pace, glow_] = [0, 0, WORD / 2];
  let set = false;
  /** How much of what is written can be seen. It goes only when the ribbon has to begin somewhere else. */
  const seen = { value: 1 };
  /** The shortest way from one place of the ribbon to another. */
  const way_ = (from: number, to: number) => {
    const d = (((to - from) % path.total) + path.total) % path.total;
    return d > path.total / 2 ? d - path.total : d;
  };

  // The panes, each on a thread of gold from the place under it.
  const step = new THREE.Vector3(0, 0, 1);
  const pane = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: PANE_V, fragmentShader: PANE, uniforms: { map: { value: first }, before: { value: first }, seen: { value: 1 }, step_: { value: step }, voice: voice_, on: { value: 0 } } });
  const thread = new THREE.CylinderGeometry(0.006, 0.006, 1, 6).rotateX(Math.PI / 2);
  const gold = new THREE.MeshBasicMaterial({ color: "#ffd58c", transparent: true, toneMapped: false });
  const many_ = cast.tongues.length;
  let nth = 0;
  const panes = PANES.flatMap(([lat, count, from]) => Array.from({ length: count }, (_, i) => {
    const row = nth++ % many_;
    const shape = new THREE.PlaneGeometry(WIDTH, HEIGHT, 12, 1);
    const { position, uv } = shape.attributes;
    for (let k = 0; k < position.count; k++) {
      // It bends with the Earth.
      position.setZ(k, -(position.getX(k) ** 2) / (2 * R * OVER));
      uv.setXY(k, uv.getX(k) / MOST, 1 - (row + 1 - uv.getY(k)) / many_);
    }
    const group = new THREE.Group();
    earth.add(group);
    put(shape, pane, group, 3.6);
    const line = put(thread, gold, group, 3.3);
    return { group, line, way: on(lat, from + (i * 360) / count), i: nth };
  }));

  // The band that the ayah is on, between two rims of brass.
  const horizon = new THREE.Group();
  whole.add(horizon);
  const tiles = drawn(64, 64, (pen) => {
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, 64, 64);
    pen.strokeStyle = "#fff";
    pen.lineWidth = 2.5;
    pen.strokeRect(16, 16, 32, 32);
    pen.translate(32, 32);
    pen.rotate(Math.PI / 4);
    pen.strokeRect(-16, -16, 32, 32);
  });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  tiles.anisotropy = 8;
  const enamel = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, vertexShader: BAND_V, fragmentShader: ENAMEL,
    uniforms: { map: { value: band }, seen, head: { value: 0 }, total: { value: path.total }, rows: { value: path.rows }, tiles: { value: tiles }, deep: { value: new THREE.Color() }, high: { value: new THREE.Color() }, gold: { value: new THREE.Color("#f3c67c").convertLinearToSRGB() }, at: { value: 0 }, on: { value: 0 }, voice: voice_, time: shared.time },
  });
  put(new THREE.CylinderGeometry(BAND, BAND * 0.965, BROAD, 160, 1, true, -Math.PI), enamel, horizon, 3.4);
  for (const way of [-1, 1]) put(new THREE.TorusGeometry(way > 0 ? BAND : BAND * 0.965, 0.036, 10, 160).rotateX(Math.PI / 2), brass, horizon, 3.45).position.y = (way * BROAD) / 2;
  const ember = light(3.2, 2.6, 3.9);
  ember.material.color.set("#ff9a5c");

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
  let [asked, tall, turn] = [0, false, 0];
  const sway = { x: 0, y: 0 };

  const it = {
    busy: () => step.z < 1,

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
      paint(sea.uniforms.deep, dark ? "#1b0630" : "#3a0b3f");
      paint(sea.uniforms.shallow, dark ? "#7a1f5c" : "#a82f52");
      paint(sea.uniforms.warm, dark ? "#e0693f" : "#ff9a62");
      paint(rim, dark ? "#ff9a7a" : "#ffc59a");
      paint(land.material.uniforms.low, dark ? "#e9a858" : "#ffd08a");
      paint(land.material.uniforms.high, dark ? "#ffe6b4" : "#fff4d8");
      paint(enamel.uniforms.deep, dark ? "#1a0730" : "#2c0a35");
      paint(enamel.uniforms.high, dark ? "#47124a" : "#6a1a50");
      pool.material.opacity = dark ? 0.6 : 0.3;
      heart.material.opacity = dark ? 0.42 : 0.2;
    },

    size(w: number, h: number) {
      renderer.setPixelRatio(Math.min(ratio, Math.sqrt(most() / (w * h))));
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
      camera.lookAt(LOOK.x + sway.x * 0.2 + aside, LOOK.y + (tall ? -0.95 * go : go * -0.28), LOOK.z);
      camera.updateProjectionMatrix();

      // It never stops turning, and grows as the page comes to it.
      turn = calm ? 58 : (turn + past * (5 + (1 - come) * 60)) % 360;
      const large = (tall ? 0.74 : 1) * lerp(0.8, 1, go) * lerp(0.92, 1, come);
      whole.scale.setScalar(large);
      // It stays on its foot, however large it is.
      whole.position.y = SEAT + (HEART - SEAT) * large;
      whole.rotation.x = 0.16 + (calm ? 0 : sway.y * 0.06);
      earth.rotation.y = -turn * RAD - sway.x * 0.12;
      voice_.value = voice;
      pane.uniforms.on.value = calm ? 1 : ease(0, 0.16, p) * 0.7 + 0.3 * come;
      step.z = calm ? 1 : Math.min(1, step.z + past * 2.6);
      for (const { group, line, way, i } of panes) {
        const over = R * (OVER + (calm ? 0 : Math.sin(now * 0.7 + i * 1.9) * 0.018) + voice * 0.02);
        group.position.copy(way).multiplyScalar(over);
        group.rotation.set(-Math.asin(way.y), Math.atan2(way.x, way.z), 0, "YXZ");
        group.scale.setScalar(1 + Math.sin(step.z * Math.PI) * 0.07);
        const long = over - R - 0.02;
        line.scale.z = long;
        line.position.z = -long / 2 - 0.02;
      }
      const { at, on: lit, head: front } = enamel.uniforms;
      const [ayah, said, along, far] = cast.where();
      // The plates go over from word to word in one way, whether the next is of this ayah or not.
      if ((ayah !== now_ || said !== word) && (step.z >= 1 || calm)) {
        const made = ready.get(ayah);
        if (made) {
          const old = ready.get(now_)!;
          [pane.uniforms.before.value, pane.uniforms.map.value] = [old, made];
          step.set(word, said, 0);
          [was_, now_, word] = [now_, ayah, said];
        }
      }
      if (next_ !== ayah) {
        next_ = ayah;
        const after = (ayah + 1) % cast.ayahs.length;
        void have(ayah).then(() => next_ === ayah && setTimeout(() => !gone && next_ === ayah && void have(after), 300));
      }
      // Those that are heard no more are let go of, once they are seen no more.
      if (step.z >= 1) {
        was_ = now_;
        pane.uniforms.before.value = pane.uniforms.map.value;
        for (const k of [...ready.keys()]) if (![now_, was_, next_, (next_ + 1) % cast.ayahs.length, 0].includes(k)) {
          ready.delete(k);
          drop(k);
        }
      }
      // The ribbon goes after the voice as a heavy wheel does: it takes on its speed, and keeps it over a breath.
      const last = said === path.many[ayah] - 1;
      // Some words are long and some are short, so it keeps mostly to the even way through the ayah, and the word that is said stays near the front.
      const even = far * (path.many[ayah] * WORD + path.mark);
      const goal = path.starts[ayah] + (calm ? (said + 0.5) * WORD : lerp(said * WORD + along * (WORD + (last ? path.mark : 0)), even, 0.65));
      const off = way_(head, goal);
      if (calm || !set) {
        [head, pace, set] = [goal, 0, true];
        glow_ = path.starts[ayah] + (said + 0.5) * WORD;
      } else if (Math.abs(off) > 100) {
        // It begins again somewhere else. It is not spun all the way there: what is on it goes, and comes back.
        seen.value = Math.max(0, seen.value - past * 4);
        if (!seen.value) [head, pace, glow_] = [goal, 0, path.starts[ayah] + (said + 0.5) * WORD];
      } else {
        seen.value = Math.min(1, seen.value + past * 3);
        pace = Math.max(-20, Math.min(90, pace + off * 2.6 * past));
        head += (pace + off * 2.6) * past;
      }
      head = ((head % path.total) + path.total) % path.total;
      glow_ += way_(glow_, path.starts[ayah] + (said + 0.5) * WORD) * (calm ? 1 : 1 - Math.exp(-past * 9));
      front.value = head;
      at.value = way_(glow_, head);
      lit.value = calm ? 1 : ease(0.02, 0.2, p);
      horizon.position.y = -UNDER + (calm ? 0 : Math.sin(now * 0.6) * 0.025);
      horizon.rotation.set(LEANS, (calm ? 0 : Math.sin(now * 0.35) * 0.035) + sway.x * 0.1, calm ? 0 : Math.sin(now * 0.42) * 0.012);
      // The light of the word is on the air before it.
      const a = at.value * RAD;
      ember.position.set(Math.sin(a) * BAND * 1.02, 0, Math.cos(a) * BAND * 1.02).applyEuler(horizon.rotation).add(horizon.position).multiplyScalar(large).add(whole.position);
      ember.quaternion.copy(camera.quaternion);
      ember.scale.setScalar(large);
      ember.material.opacity = lit.value * (0.2 + voice * 0.3) * (shared.night.value ? 1 : 0.7);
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
      gone = true;
      [...sheets.keys()].forEach(drop);
      tiles.dispose();
      band.dispose();
      clear(scene);
      masks.dispose();
      room.dispose();
      renderer.dispose();
    },
  } satisfies Drawn;
  it.size(canvas.clientWidth, canvas.clientHeight);
  await it.theme();
  await renderer.compileAsync(scene, camera).catch(() => {});
  return it;
}
export type Globe = Awaited<ReturnType<typeof globe>>;
