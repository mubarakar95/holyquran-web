import * as THREE from "three";
import { book } from "@/components/landing/palace/book";
import { glazed, pierced } from "@/components/landing/palace/lantern";
import { AYAHS, NAME } from "@/components/landing/palace/name";
import { opening, seated } from "@/components/landing/palace/seat";
import { cloud, picture } from "@/components/landing/palace/view";
import { ahead as before, fly, REHAL, STARTS, type Pose } from "./flight";
import { ARCHWAY, AT, COMMON, DOORWAY, HALF, MID, portal, SEEN, STEP, wall } from "./gate";
import type { drift, Flowers } from "./flowers";
import { clear, drawing, studio } from "./kit";
import type { Lens } from "./stage";
import { CUP, rehal } from "./rehal";
import { between, clamp, ease, lerp, PLACES, some, through } from "./time";

/*
 * The palace of the front page, on the way to it: in by its doors to a mushaf
 * that is opened on its stand, down a gallery where the days go by, over a lake whose lanterns go out, and up with them through the clouds, to
 * where the front page begins. The doors and the arches are pictures that
 * tools/palace/way.mjs has cut out. All else is made here.
 *
 * It looks along -z, and a metre is about as long as a hand is wide.
 */

export interface Moment {
  /** The hour in the palace, and the moment of the whole film. */
  t: number;
  at: number;
  time: number;
  /** How much of the hold is held. */
  share: number;
  /** Where the pointer is, from -1 to 1. */
  x: number;
  y: number;
  calm: boolean;
}

/** The left door in its picture. */
const LEAF = { left: 953, top: 125, foot: 1354 };

/** Where the arches stand, the first with the mushaf behind it. */
const ARCHES = [-10, ...Array.from({ length: 11 }, (_, i) => -20 - i * 9)];
/** Where the gallery ends and the lake begins. */
const SHORE = -113;
/** The lantern that is lit again. */
const LAMP = new THREE.Vector3(0, 0, -139);
const DOOR = 10.4;
/** How far the mushaf goes up from its stand before it is shut: more than the boards are high. */
const CLEAR = 0.66;
/** Its spine, which it leans about. */
const ALONG = new THREE.Vector3(0, 1, 0);
const leans = new THREE.Quaternion();
const off = new THREE.Vector3();
/** How far the stand is turned, and the mushaf with it: you come to it from the side that its cover is on. */
const turned = (film: number) => (ease(1.15, 2, film) - 1) * 0.5;
/** What is behind the first arch, and the last one: another place. */
const [FIRST, LAST] = [-11.02, -111.02];
const BOOK_Z = [[4.12, -20], [4.8, -37], [5.6, -64], [6.4, -95], [7, -124], [7.8, -152], [9.6, -186], [DOOR, -190], [11.1, -166], [11.9, -157], [12.6, -156.5]] as const;
const BOOK_Y = [[4.12, 3.6], [4.5, 4], [5.1, 5.3], [7.1, 5.5], [7.8, 7.5], [9.6, 6], [DOOR, 5], [10.9, 9], [11.4, 27.5], [11.9, 47.5], [12.3, 51.4], [12.6, 51.7]] as const;

/** The light of an hour: what the sun is, what the shade is, and the sky from its foot to its top. */
interface Hour { sun: string; shade: string; low: string; mid: string; top: string }
const DAWN: Hour = { sun: "#ffc08a", shade: "#a58a9c", low: "#ffd9b0", mid: "#e9b9c4", top: "#8f9bd8" };
const NOON: Hour = { sun: "#fff3dc", shade: "#b9b4c0", low: "#fff1da", mid: "#c5dcf3", top: "#6fa4e0" };
const DUSK: Hour = { sun: "#ff8a4a", shade: "#8b5f7e", low: "#ff9d5c", mid: "#b45a80", top: "#4b3a86" };
const NIGHT: Hour = { sun: "#5a78d8", shade: "#2c3163", low: "#8a6f92", mid: "#3c3a6b", top: "#161a3d" };
/** The hall of the mushaf, which is lit from within. */
const HALL: Hour = { sun: "#ffd9b4", shade: "#7c4a78", low: "#ffd2a8", mid: "#c9607a", top: "#4a1c4a" };
/** Over the clouds, as in the pictures of the front page. */
const MORNING: Hour = { sun: "#ffe2bd", shade: "#d9b9c0", low: "#ffdcb8", mid: "#ecd0dc", top: "#aab0e2" };
const STARS: Hour = { sun: "#a9b6ee", shade: "#4a5488", low: "#c79c7c", mid: "#46507e", top: "#131b3a" };
const PARTS = ["sun", "shade", "low", "mid", "top"] as const;
/** The days that fill up go by, each faster than the one before. */
const DAYS: [number, Hour][] = [[4.1, HALL], [4.45, DAWN], [4.75, NOON], [5.05, DUSK], [5.3, NIGHT], [5.5, DAWN], [5.7, NOON], [5.9, DUSK], [6.08, NIGHT], [6.24, DAWN], [6.4, NOON], [6.56, DUSK], [6.7, NIGHT], [6.82, DAWN], [6.94, NOON], [7.08, DUSK], [7.4, NIGHT], [10.75, NIGHT]];

const STONE = /* glsl */ `
varying vec2 v; varying vec3 w; varying float vDim; uniform sampler2D map; uniform vec3 sun, shade, haze, glow; uniform float sweep, bands, thick, lift; uniform vec3 eye;
${COMMON}
void main() {
  vec4 c = texture2D(map, v);
  float a = clamp((c.a - 0.5) / max(fwidth(c.a), 0.0001) + 0.5, 0.0, 1.0);
  if (a < 0.02) discard;
  // The sun comes in between the pillars at the side, and goes over the wall as the day does.
  float y = abs(w.y);
  float beam = smoothstep(0.1, 0.75, sin(w.x * 0.62 + y * 0.78 + w.z * 0.5 + sweep));
  vec3 light = mix(shade * 0.75 + sun * 0.26, shade * 0.62 + sun * 1.25 * beam, bands);
  // And what floats in the hall lights what is round it.
  float near = length(vec3(w.x, y, w.z) - glow);
  light += vec3(1.0, 0.86, 0.72) * lift * 6.0 / (3.0 + near * near);
  vec3 lit = bright(c.rgb) * light * vDim;
  float far = length(w - eye);
  gl_FragColor = vec4(mix(lit, haze, 1.0 - exp(-far * thick)), a);
}`;
const FLOOR = /* glsl */ `
varying vec3 w; uniform sampler2D over; uniform vec2 size; uniform vec3 sun, shade, haze, eye, glow, deep; uniform float wet, time, sweep, bands, thick, lift;
${COMMON}
void main() {
  vec3 to = eye - w; float far = length(to); float face = to.y / far;
  vec2 at = gl_FragCoord.xy / size, lean = vec2(0.0);
  vec3 own;
  if (wet > 0.5) {
    float calm = 1.0 / (1.0 + far * 0.03);
    vec2 p = w.xz * vec2(0.55, 0.9);
    lean = vec2(noise(p + time * 0.35) - noise(p * 1.9 - time * 0.3), noise(p * 1.3 - time * 0.4) - noise(p * 2.3 + time * 0.25)) * vec2(0.022, 0.05) * calm;
    own = deep * (0.8 + 2.0 * max(lean.y, 0.0) * 30.0);
  } else {
    // Marble, laid in squares with a star of darker stone at each corner.
    vec2 q = w.xz / 1.7; vec2 f = abs(fract(q) - 0.5);
    float line = smoothstep(0.485, 0.497, max(f.x, f.y));
    float gem = smoothstep(0.03, 0.02, abs(f.x - 0.5) + abs(f.y - 0.5) - 0.12);
    float vein = (1.0 - smoothstep(0.0, 0.05, abs(noise(w.xz * 0.8 + noise(w.xz * 2.2) * 1.6) - 0.5))) * 0.07;
    own = mix(vec3(0.62, 0.47, 0.40) * (0.92 + 0.1 * some(floor(q))) - vein, vec3(0.13, 0.03, 0.06), max(line * 0.5, gem));
    float beam = smoothstep(0.1, 0.75, sin(w.x * 0.62 + w.z * 0.5 + sweep));
    own *= mix(shade * 0.8 + sun * 0.25, shade * 0.4 + sun * beam, bands);
    lean = (vec2(noise(w.xz * 3.0), noise(w.xz * 3.0 + 9.0)) - 0.5) * 0.0025;
  }
  float near = length(vec3(w.x, 0.0, w.z) - glow);
  own += own * vec3(1.0, 0.84, 0.68) * lift * 6.0 / (3.0 + near * near);
  vec3 mirror = texture2D(over, at + lean).rgb;
  float show = wet > 0.5 ? mix(0.42, 0.96, pow(1.0 - face, 2.0)) : mix(0.16, 0.6, pow(1.0 - face, 3.0));
  vec3 c = mix(own, mirror, show);
  gl_FragColor = vec4(mix(c, haze, (1.0 - exp(-far * thick)) * (wet > 0.5 ? 0.25 : 1.0)), 1.0);
}`;
const SKY = /* glsl */ `
varying vec3 v; uniform vec3 low, mid, top, disc; uniform float stars, time, open, over;
${COMMON}
void main() {
  vec3 d = normalize(v); float y = abs(d.y);
  vec3 c = mix(low, mix(mid, top, smoothstep(0.16, 0.75, y)), smoothstep(0.0, 0.26, y));
  // Thin cloud, high up.
  vec2 p = d.xz / (y + 0.18);
  c = mix(c, low * 1.05, smoothstep(0.52, 0.85, noise(p * vec2(1.1, 2.6)) * 0.6 + noise(p * vec2(3.0, 7.0)) * 0.4) * 0.3 * smoothstep(0.02, 0.2, y));
  vec2 g = d.xy / (abs(d.z) + 0.3) * 120.0; vec2 cell = floor(g);
  float s = some(cell); vec2 off = fract(g) - 0.5 - (vec2(some(cell + 3.0), some(cell + 7.0)) - 0.5) * 0.6;
  c += stars * step(0.955, s) * smoothstep(0.16, 0.0, length(off)) * (0.6 + 0.4 * sin(time * 1.6 + s * 900.0)) * (s - 0.94) * 34.0 * smoothstep(0.04, 0.3, y);
  float at = length(vec3(d.x, y, d.z) - normalize(vec3(0.0, 0.06, -1.0)));
  c += disc * (0.55 * exp(-at * 5.0) + 0.9 * exp(-at * 26.0)) * open;
  // Under the horizon there is the shade of the clouds.
  c = mix(c, mid * vec3(0.8, 0.68, 0.74), over * smoothstep(0.0, -0.22, d.y));
  gl_FragColor = vec4(c, 1.0);
}`;
const PALACE = /* glsl */ `
varying vec2 vOn; uniform sampler2D map; uniform float on; ${COMMON}
void main() {
  if (vOn.y < 0.172 || on < 0.004) discard;
  float a = smoothstep(0.17, 0.26, vOn.x) * smoothstep(0.83, 0.74, vOn.x) * smoothstep(0.62, 0.33, vOn.y + 0.06 * smoothstep(0.12, 0.0, abs(vOn.x - 0.5)) * -1.0);
  gl_FragColor = vec4(bright(texture2D(map, vOn).rgb) * 1.25, a * on);
}`;

/** What is made of brass, and so on, for as many as there are. */
const lathe = (points: [number, number][], round = 8) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), round);
/** Several made into one, with what they have in common. */
function join(parts: THREE.BufferGeometry[]) {
  const all = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const g = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv"]) {
    const each = all.map((one) => one.attributes[name]);
    const whole = new Float32Array(each.reduce((n, a) => n + a.array.length, 0));
    let at = 0;
    for (const a of each) {
      whole.set(a.array, at);
      at += a.array.length;
    }
    g.setAttribute(name, new THREE.BufferAttribute(whole, each[0].itemSize));
  }
  for (const one of [...parts, ...all]) one.dispose();
  return g;
}

const round = () =>
  drawing(128, 128, (pen) => {
    const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,240,210,1)");
    g.addColorStop(0.25, "rgba(255,206,140,.42)");
    g.addColorStop(1, "rgba(255,170,90,0)");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 128, 128);
  });
/** A glow with no edge to it. */
const breath = () =>
  drawing(256, 256, (pen) => {
    const g = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (let i = 0; i <= 16; i++) g.addColorStop(i / 16, `rgba(255,214,150,${(Math.exp(-((i / 16) ** 2) * 5.5) * (1 - (i / 16) ** 3) * 0.62).toFixed(4)})`);
    pen.fillStyle = g;
    pen.fillRect(0, 0, 256, 256);
  });
const beams = () =>
  drawing(256, 256, (pen) => {
    for (const [x, w, a] of [[50, 34, 0.6], [112, 22, 0.35], [176, 44, 0.55], [226, 18, 0.3]]) {
      const g = pen.createLinearGradient(x - w, 0, x + w, 0);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, `rgba(255,255,255,${a})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      pen.fillStyle = g;
      pen.fillRect(x - w, 0, w * 2, 256);
    }
    pen.globalCompositeOperation = "destination-in";
    const down = pen.createLinearGradient(0, 0, 0, 256);
    [[0, "transparent"], [0.2, "#000"], [0.7, "#0009"], [1, "transparent"]].forEach(([at, c]) => down.addColorStop(at as number, c as string));
    pen.fillStyle = down;
    pen.fillRect(0, 0, 256, 256);
  });

export interface WayCast {
  family: string;
  /** The lettering of the page. */
  face: string;
  notes: string[];
  /** How much there is to learn. */
  much: [string, string][];
  /** Whether it ends in the clouds, before the front page. */
  bare?: boolean;
}
/** What grows and what blows about in all of the places. */
export interface Garden { grown: Flowers; air: ReturnType<typeof drift>; stone: Promise<THREE.Texture> }

/** `next` is where the place after this one is drawn. */
export async function way(renderer: THREE.WebGLRenderer, cast: WayCast, small: boolean, next: THREE.Texture, { grown, air, stone: cut }: Garden) {
  const [doors, leaf, arch, across, mushaf, stand_, tree, bush] = await Promise.all([picture("way/wall"), picture("way/leaf"), cut, picture("lake/night-far"), book(cast.family, NAME, AYAHS, CUP), rehal(), picture("way/tree"), picture("way/roses")]);
  const scene = new THREE.Scene();
  /** All that is seen again in the floor. */
  const all = new THREE.Group();
  scene.add(all);
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 900);
  const mirror = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 0 });
  const room = studio(renderer, "#c9b4e6", "#ffcfa6", "#6a3a48", [[-6, 5, 7, 5, 5, "#ffe6c0", 7], [7, 3, 5, 3, 7, "#d9c8ff", 3], [0, 8, 2, 8, 2, "#ffffff", 3]]);
  scene.environment = room.texture;
  const key = new THREE.DirectionalLight("#ffd9ae", 2);
  // The mushaf, its light and its glow, which go together from one place into the next.
  const company = new THREE.Group();
  company.add(key, key.target);

  const light = {
    sun: { value: new THREE.Color() }, shade: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, eye: { value: new THREE.Vector3() }, glow: { value: new THREE.Vector3() },
    lift: { value: 0 }, sweep: { value: 0 }, bands: { value: 0 }, thick: { value: 0 }, time: { value: 0 },
  };
  const stone = (map: THREE.Texture, own = {}) =>
    new THREE.ShaderMaterial({ vertexShader: SEEN, fragmentShader: STONE, uniforms: { ...light, map: { value: map }, ...own }, alphaToCoverage: true, side: THREE.DoubleSide });

  // The doors, which are lit by their own lanterns and not by the hours.
  const evening = { sun: { value: new THREE.Color(1, 1, 1) }, shade: { value: new THREE.Color(0.62, 0.62, 0.62) }, bands: { value: 0 }, thick: { value: 0 }, lift: { value: 0 } };
  const outside = new THREE.Group();
  all.add(outside);
  outside.add(new THREE.Mesh(wall(DOORWAY, STEP, 0.34, 0.8, 1.5), stone(doors, evening)));
  const [wide, tall] = [(MID - LEAF.left) * AT, (LEAF.foot - LEAF.top) * AT];
  const wood = stone(leaf, evening);
  const edge = new THREE.MeshBasicMaterial({ color: "#1c060d" });
  const leaves = [-1, 1].map((side) => {
    const g = new THREE.PlaneGeometry(wide, tall);
    g.setAttribute("dim", new THREE.Float32BufferAttribute([1, 1, 1, 1], 1));
    if (side > 0) g.attributes.uv.array.forEach((n, i, own) => i % 2 || (own[i] = 1 - n));
    const [hinge, face] = [new THREE.Group(), new THREE.Mesh(g, wood)];
    face.position.set((-side * wide) / 2, tall / 2, 0);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.012, tall * 0.985, 0.16), edge);
    rim.position.set(-side * (wide - 0.007), (tall * 0.985) / 2, -0.082);
    hinge.add(face, rim);
    // They stand a little behind the wall, so they are a little larger than they are seen.
    hinge.scale.setScalar(1.03);
    hinge.position.set(side * wide * 1.03, -0.04, -0.3);
    outside.add(hinge);
    return { hinge, side };
  });

  // The gallery.
  const gallery = new THREE.InstancedMesh(wall(ARCHWAY, 0, 1, 0.72), stone(arch), ARCHES.length);
  ARCHES.forEach((z, i) => gallery.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, 0, z)));
  gallery.frustumCulled = false;
  all.add(gallery);
  const shaft = beams();
  const shafts = Array.from({ length: 6 }, (_, i) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(7, 13), new THREE.MeshBasicMaterial({ map: shaft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    mesh.position.set(-1.6, 4.2, i ? -24.5 - i * 18 + 9 : -10.5);
    mesh.rotation.z = -0.62;
    scene.add(mesh);
    return mesh;
  });

  // How much there is to learn, as large as the arches that it stands in.
  const sign = (words: string, low: string) => {
    const w = 1500;
    return drawing(w, 620, (pen) => {
      pen.textAlign = "center";
      pen.fillStyle = "#fffaf0";
      pen.shadowColor = "rgba(48,8,30,.8)";
      pen.shadowBlur = 70;
      pen.font = `700 400px ${cast.face}`;
      pen.letterSpacing = "-20px";
      pen.fillText(words, w / 2 - 10, 380);
      pen.letterSpacing = "-3px";
      pen.font = `600 104px ${cast.face}`;
      pen.fillText(low, w / 2, 540);
    });
  };
  const signs = cast.much.map(([n, of], i) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 2.73), new THREE.MeshBasicMaterial({ map: sign(n, of), color: new THREE.Color(1.25, 1.25, 1.2), transparent: true, alphaTest: 0.02, opacity: 0 }));
    mesh.position.set(0, 2.9, [-60.5, -78.5, -96.5][i]);
    mesh.renderOrder = 4;
    all.add(mesh);
    return mesh;
  });
  // And what people say in the meantime, which goes by on both sides.
  const notes = cast.notes.map((text, i) => {
    const map = drawing(640, 176, (pen) => {
      pen.beginPath();
      pen.roundRect(6, 6, 628, 164, 82);
      pen.fillStyle = "rgba(255,246,236,.94)";
      pen.fill();
      pen.fillStyle = "#3a0d26";
      pen.textAlign = "center";
      pen.letterSpacing = "-1px";
      let size = 52;
      do pen.font = `600 ${size}px ${cast.face}`;
      while (pen.measureText(text).width > 560 && --size > 30);
      pen.fillText(text, 320, 105);
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.63), new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide }));
    mesh.userData = { side: i % 2 ? 1 : -1, z: -36 - i * 12.4, y: 1.9 + some(i * 3.1) * 2 };
    mesh.renderOrder = 3;
    all.add(mesh);
    return mesh;
  });

  // Another place, through the first arch and through the last.
  const ahead = portal(next);
  all.add(ahead.group);

  // The mushaf on its stand, with a lantern at each corner, and the light that is round it.
  company.add(mushaf.group);
  all.add(company);
  const halo = round();
  const seat = new THREE.Group();
  seat.add(stand_.group);
  seat.scale.setScalar(REHAL.big);
  seat.position.z = REHAL.z;
  all.add(seat);
  // The light of its pages goes up from them.
  const risen = new THREE.Mesh(
    new THREE.CylinderGeometry(3.1, 0.75, 5.4, 40, 1, true).translate(0, 2.7, 0),
    new THREE.ShaderMaterial({ uniforms: { on: { value: 0 }, time: light.time }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `varying vec2 v; varying float f; void main() { v = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); f = abs(dot(normalize(normalMatrix * normal), normalize(p.xyz))); gl_Position = projectionMatrix * p; }`, fragmentShader: `varying vec2 v; varying float f; uniform float on, time; void main() { float x = v.x * 6.2832; float s = 0.5 + 0.5 * sin(x * 9.0 + time * 0.23) * sin(x * 5.0 - time * 0.31) * sin(x * 14.0); gl_FragColor = vec4(vec3(1.0, 0.78, 0.46) * s * f * pow(max(0.0, 1.0 - v.y), 1.7) * on, 1.0); }` }),
  );
  risen.position.set(0, stand_.top * REHAL.big, REHAL.z);
  risen.renderOrder = 6;
  scene.add(risen);
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: breath(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  aura.renderOrder = 4;
  company.add(aura);
  // Sparks that it leaves behind it.
  const SPARKS = small ? 50 : 90;
  const sparks = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: halo, size: 0.12, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  for (const name of ["position", "color"]) sparks.geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
  sparks.frustumCulled = false;
  sparks.renderOrder = 5;
  company.add(sparks);
  company.add(air.group);
  // Roses on the table, and up the first arch, which the garden is behind.
  const [tx, ty] = [1.72, 0.81 * REHAL.big];
  const bed = grown.roses([[-tx, 1.42], [tx, 1.42], [-tx - 0.15, -1.3], [tx + 0.15, -1.3]].flatMap(([x, z], i) => grown.heap(x, ty, REHAL.z + z, 0.42, small ? 5 : 8, 0.31, i * 17)), 3);
  all.add(bed, grown.climbing(ARCHES[0], small ? 30 : 48));
  // And on the ones after it, fewer and fewer.
  const vines = [1, 2, 3].map((i) => grown.climbing(ARCHES[i], (small ? 24 : 38) - i * 8, 1, 1 - i * 0.16));
  all.add(...vines);
  // Orange trees and roses stand between the pillars.
  for (const map of [tree, bush]) map.colorSpace = THREE.SRGBColorSpace;
  const cutout = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide });
  const [wood_, bushes] = [cutout(tree), cutout(bush)];
  const trough = new THREE.BoxGeometry(2.7, 0.62, 0.5).translate(0, 0.31, 0);
  const cuts = trough.attributes.uv;
  for (let i = 0; i < cuts.count; i++) cuts.setXY(i, 0.03 + cuts.getX(i) * 0.16, 0.5 + cuts.getY(i) * 0.05);
  const carved = new THREE.MeshBasicMaterial({ map: arch });
  const plants = [-8.3, ...ARCHES.slice(1, 9).map((z) => z + 3.4)].flatMap((z, i) => [-1, 1].flatMap((way) => {
    const one = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.84).translate(0, 1.9, 0), wood_);
    one.position.set(way * (i ? 3.75 : 4.6), 0, z);
    const low = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.06).translate(0, 0.98, 0), bushes);
    low.position.set(way * (i ? 3.5 : 3.9), 0, z + (i ? 1.7 : 1.1));
    // The taller end of a bed is by the wall.
    low.scale.x = way;
    // They grow in a trough of the same stone.
    const box = new THREE.Mesh(trough, carved);
    box.position.set(low.position.x, 0, low.position.z + 0.2);
    for (const m of [one, low, box]) {
      m.renderOrder = 2;
      all.add(m);
    }
    return [one, low, box];
  }));
  // What shows between the doors before they open.
  const seam = new THREE.Mesh(new THREE.PlaneGeometry(1, 7.4), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  seam.position.set(0, 3.5, -0.2);
  seam.renderOrder = 3;
  outside.add(seam);

  // The lake, with a palace over it, and its lanterns.
  const shore = new THREE.Mesh(new THREE.PlaneGeometry(520, 292.5), new THREE.ShaderMaterial({ vertexShader: `varying vec2 vOn; void main() { vOn = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: PALACE, uniforms: { map: { value: across }, on: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  shore.position.set(0, 292.5 * (0.5 - 0.172), -430);
  shore.renderOrder = -5;
  all.add(shore);
  const many = small ? 54 : 96;
  const turn = Math.PI / 8;
  const glass = new THREE.MeshBasicMaterial({ map: pierced() });
  const roofs = new THREE.MeshStandardMaterial({ map: glazed(), roughness: 0.34, metalness: 0.35 });
  const brass = new THREE.MeshStandardMaterial({ color: "#c98f3f", roughness: 0.3, metalness: 0.9 });
  const lanterns = [
    new THREE.InstancedMesh(new THREE.CylinderGeometry(0.26, 0.31, 0.62, 8, 1, true).rotateY(turn).translate(0, 0.4, 0), glass, many),
    new THREE.InstancedMesh(lathe([[0.27, 0.78], [0.3, 0.87], [0.28, 0.97], [0.19, 1.08], [0.08, 1.17], [0.03, 1.25]], 20), roofs, many),
    new THREE.InstancedMesh(
      join([
        lathe([[0, -0.05], [0.4, -0.05], [0.5, 0.05], [0.52, 0.1], [0.46, 0.1], [0.34, 0.07], [0, 0.07]]).rotateY(turn),
        lathe([[0.31, 0.09], [0.36, 0.09], [0.36, 0.13], [0.31, 0.15]]).rotateY(turn),
        lathe([[0.25, 0.69], [0.38, 0.7], [0.37, 0.75], [0.27, 0.79]]).rotateY(turn),
        lathe([[0.03, 1.22], [0.055, 1.27], [0.02, 1.31], [0.035, 1.35], [0, 1.45]]),
      ]),
      brass,
      many,
    ),
  ];
  const glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), many);
  for (const mesh of [...lanterns, glows]) {
    mesh.frustumCulled = false;
    mesh.setColorAt(0, new THREE.Color());
    all.add(mesh);
  }
  const lotuses = grown.lotuses(Array.from({ length: small ? 18 : 34 }, (_, i) => {
    const [a, b, c] = [some(i * 2.9 + 6), some(i * 4.3 + 2), some(i * 7.1 + 5)];
    return { x: (i % 2 ? 1 : -1) * lerp(1.7, 6 + a * 13, b), z: -117 - a ** 1.4 * 52, big: lerp(0.75, 1.25, c) };
  }));
  all.add(lotuses);
  // Four of the same stand in the hall, round the table.
  const four = new THREE.Group();
  for (const [x, z] of [[-2.7, -4], [2.7, -4], [-2.9, -7.4], [2.9, -7.4]]) {
    const one = new THREE.Group();
    lanterns.forEach((l, i) => {
      const m = l.material as THREE.MeshBasicMaterial;
      const own = m.clone();
      own.color.set("#ffffff");
      if (!i) own.color.setRGB(2.1, 1.75, 1.3);
      else if (i > 1) own.color.set("#e0ab5a");
      one.add(new THREE.Mesh(l.geometry, own));
    });
    const lit = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ map: halo, color: "#d98d4c", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    lit.position.y = 0.4;
    one.add(lit);
    one.position.set(x, 0.05, z);
    one.scale.setScalar(1.15);
    four.add(one);
  }
  all.add(four);
  const each = Array.from({ length: many }, (_, i) => {
    const [a, b, c, d] = [some(i * 1.7 + 2), some(i * 3.3 + 5), some(i * 5.9 + 1), some(i * 7.3 + 4)];
    // More of them near by, and none in the way of the one that is lit first.
    const z = -121 - (a ** 1.35) * 150;
    const x = (b < 0.5 ? -1 : 1) * lerp(1.9, 9 + (-121 - z) * 0.42, Math.abs(b - 0.5) * 2);
    const at = i ? new THREE.Vector3(x, 0, z) : LAMP.clone();
    return { at, big: i ? lerp(0.9, 1.5, c) : 1.25, out: i ? 7.75 + d * 1.75 : 9.62, on: i ? DOOR + 0.05 + Math.min(0.52, at.distanceTo(LAMP) / 150) : DOOR, pace: 0.6 + c, turn: a * 6 };
  });

  // Clouds, to go up through and then to look out over.
  const banks = Array.from({ length: small ? 20 : 34 }, (_, i) => {
    const through_ = i % 3 === 0;
    const [a, b, c] = [some(i * 2.3 + 1), some(i * 4.1 + 7), some(i * 6.7 + 3)];
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({ map: cloud(i * 91 + 7), transparent: true, depthWrite: false, opacity: 0 }));
    if (through_) mesh.position.set((a - 0.5) * 34, lerp(15, 41, b), lerp(-150, -172, c));
    else mesh.position.set((a - 0.5) * lerp(60, 260, c), 45.5 - c * 6 + b * 3, lerp(-160, -300, c));
    mesh.scale.setScalar(through_ ? 15 + a * 9 : lerp(16, 60, c));
    mesh.renderOrder = 6 - c;
    scene.add(mesh);
    return { mesh, through_, x: mesh.position.x, pace: 0.4 + b };
  });

  // Dust in the light, and embers over the lake.
  const motes = small ? 130 : 260;
  const dust = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: halo, size: 0.07, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: "#ffd9a0" }));
  dust.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(motes * 3), 3));
  dust.frustumCulled = false;
  scene.add(dust);

  const heavens = { low: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, top: { value: new THREE.Color() }, disc: { value: new THREE.Color() }, stars: { value: 0 }, open: { value: 0 }, over: { value: 0 }, time: light.time };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthWrite: false, depthTest: false, uniforms: heavens, vertexShader: `varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: SKY }));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  all.add(sky);

  const size = { value: new THREE.Vector2() };
  const ground = (wet: number, w: number, z0: number, z1: number, y: number) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, z0 - z1).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({ vertexShader: `varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`, fragmentShader: FLOOR, uniforms: { ...light, over: { value: mirror.texture }, size, wet: { value: wet }, deep: { value: new THREE.Color("#0b1238") } } }),
    );
    mesh.position.set(0, y, (z0 + z1) / 2);
    scene.add(mesh);
    return mesh;
  };
  const floor = ground(0, 60, -0.32, SHORE, 0);
  const lake = ground(1, 1400, SHORE, -760, -0.02);

  let [dark, creme] = [false, false];
  let asked = 0;
  const [one, two] = [new THREE.Color(), new THREE.Color()];
  const now = { sun: light.sun.value, shade: light.shade.value, low: heavens.low.value, mid: heavens.mid.value, top: heavens.top.value };
  const hour = (t: number) => {
    const last: Hour = dark ? STARS : MORNING;
    const keys: [number, Hour][] = [...DAYS, [11.7, last], [20, last]];
    const i = Math.max(1, keys.findIndex(([at]) => at > t));
    const [[a, from], [b, to]] = [keys[i - 1], keys[i]];
    const k = t < a ? 0 : ease(a, b, t);
    for (const part of PARTS) now[part].copy(one.set(from[part])).lerp(two.set(to[part]), k);
  };
  let [height_, room_] = [900, 0.84];
  const [last, lastTurn] = [new THREE.Vector3(), new THREE.Quaternion()];
  const stand = new THREE.Object3D();
  const [turnTo, euler, spot] = [new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3()];
  const tint = new THREE.Color();

  return {
    scene,
    camera,

    async theme(isDark: boolean, isCreme: boolean) {
      const mine = ++asked;
      [dark, creme] = [isDark, isCreme];
      const page = dark ? "dark" : creme ? "creme" : "light";
      const [right, left] = await Promise.all([picture(`book/right-${page}`), picture(`book/left-${page}`)]);
      if (mine !== asked) return [right, left].forEach((x) => x.dispose());
      mushaf.paint(right, left, dark);
      evening.sun.value.set(dark ? "#c9cbf6" : creme ? "#fff0d2" : "#ffffff");
      evening.shade.value.set(dark ? "#a9abdc" : "#d2cad6");
    },

    size(w: number, h: number) {
      height_ = h;
      // The bar at the top has two rows where it is narrow.
      room_ = 1 - (2 * (w < 1100 && h >= 500 ? 134 : 74)) / h;
      const by = Math.min(1, 900 / Math.max(w, h));
      mirror.setSize(Math.max(2, Math.round(w * by)), Math.max(2, Math.round(h * by)));
    },

    room: room.texture,

    /** Where you are at a moment, wherever that is. */
    pose(m: Moment) {
      // At first it stands as far off as the wall can fill the window.
      const slim = clamp((1.5 - camera.aspect) / 1.05);
      const start = lerp(Math.min(9.7, (HALF * 1.95) / (2 * Math.tan((25 * Math.PI) / 180) * camera.aspect)), 12.2, slim);
      const pose = fly(m.at, m, camera.aspect, start, stand_.top * REHAL.big + 0.42);
      // Before the front page it is seen as wide as there.
      if (cast.bare) pose.fov = lerp(pose.fov, opening(camera.aspect), ease(14.4, 15.6, m.at));
      const { away, up, large } = before(m.at);
      const size = large * lerp(1, 0.88, slim) * lerp(0.84, 1, clamp((height_ - 390) / 250));
      // It is never behind the bar.
      const under = away * Math.tan((pose.fov * Math.PI) / 360) * room_ - size * 0.86;
      return { ...pose, book: { away, size, height: lerp(up, Math.min(up, under), ease(4.2, 5, m.at)) } };
    },

    /** Whether the mushaf is seen. It is only in the place where it is, and not in one that it has yet to come to. */
    show(on: boolean) {
      for (const o of [mushaf.group, sparks]) o.visible = on;
      if (!on) aura.visible = false;
    },

    /** Puts the mushaf into a place, before the camera there. It is the same one in all of them, and is seen in the same way. */
    carry(to: THREE.Scene | null, eye: THREE.PerspectiveCamera, { at: film, t, time, x, calm }: Moment, pose: Seen, part = 0) {
      const live = calm ? 0 : 1;
      const slim = clamp((1.5 - eye.aspect) / 1.05);
      if (company.parent !== (to ?? all)) (to ?? all).add(company);
      // First it leans on the left board of its stand, where it is opened: its other half goes over to the right one. Then it rises from it, and goes ahead.
      // It goes straight up while it is open, until it is clear of the boards, and is shut in the air. Only then does it turn, and go on.
      const lift = ease(2.86, 3.3, film);
      const up = ease(3.24, 3.86, film);
      const wide_ = ease(1.72, 2.62, film) * (1 - ease(3.2, 3.62, film));
      const { away, height } = pose.book;
      const g = mushaf.group;
      const float = Math.sin(time * 0.9) * 0.05 * live;
      turnTo.setFromEuler(euler.set(-0.06, 0.34 + Math.sin(time * 0.45) * 0.2 * live + ease(6, 7.8, film) * Math.PI * 2 + x * 0.1, 0));
      g.quaternion.copy(eye.quaternion).multiply(turnTo);
      let { size } = pose.book;
      g.position.set(Math.sin(time * 0.5) * 0.04 * live, height + float, -away).applyQuaternion(eye.quaternion).add(eye.position);
      if (up < 1) {
        const lies = (stand_.top + 0.075 + lift * CLEAR) * REHAL.big;
        spot.set(0, lies, REHAL.z + (to ? STARTS.garden : 0));
        turnTo.setFromEuler(euler.set(-Math.PI / 2, turned(film), 0, "YXZ"));
        if (film < 2.9) {
          // Its spine is down in the valley, and its back is on the board.
          const { lean, x: aside, z: over } = mushaf.lies(wide_);
          spot.add(off.set(aside, 0, over).multiplyScalar(REHAL.big).applyQuaternion(turnTo));
          turnTo.multiply(leans.setFromAxisAngle(ALONG, lean));
        }
        g.position.lerp(spot, 1 - up);
        g.quaternion.slerp(turnTo, 1 - up);
        euler.order = "XYZ";
        size = lerp(REHAL.big, size, up);
      }
      // Over the lake it has a way of its own.
      const own = ease(11.4, 12.7, film);
      if (own) {
        g.position.lerp(spot.set(0, through(BOOK_Y, t) + float, through(BOOK_Z, t)), own);
        g.quaternion.slerp(turnTo.setFromEuler(euler.set(-0.06, 0.34 + Math.sin(time * 0.45) * 0.2 * live + x * 0.1, 0)), own);
        size = lerp(size, lerp(1.5, 1.35, slim) * lerp(1, 2.6, 1 - ease(10.6, 11.6, t)) * lerp(1, 0.8, ease(11.7, 12.5, t) * slim), own);
      }
      // At the last it goes ahead, to where it stands on the front page.
      const seat_ = cast.bare ? ease(14.35, 15.7, film) : 0;
      if (seat_) {
        const its = seated(eye.aspect, performance.now() / 1000, calm, last, lastTurn);
        g.position.lerp(last.applyQuaternion(eye.quaternion).add(eye.position), seat_);
        g.quaternion.slerp(lastTurn.premultiply(eye.quaternion), seat_);
        size = lerp(size, its.size, seat_);
      }
      g.scale.setScalar(size);
      mushaf.update(wide_, lerp(0.05, dark ? 0.6 : 0.66, wide_));
      air.set(eye.position, pose.far, time * live, Math.max(between(1.2, 1.9, 3.9, 4.4, film) * 0.5, between(3.9, 4.5, 6.1, 7.2, film) * 0.9, cast.bare ? ease(14.5, 15.1, film) * (1 - part) * 0.6 : 0), between(PLACES.red[1] - 0.45, PLACES.red[1] - 0.12, PLACES.red[1] + 0.2, PLACES.red[1] + 0.85, film) * live);
      const lost = between(8.1, 9.7, 10.55, 11.1, t);
      const { x: bx, y: by, z: bz } = g.position;
      aura.position.set(bx, by, bz - 0.5 * size);
      aura.quaternion.copy(eye.quaternion);
      aura.visible = up > 0.02;
      aura.scale.setScalar(size * up * lerp(4.4, 6.4, between(8.9, 9.8, 10.8, 11.4, film)));
      const shines = (1 - lost) * lerp(1, dark ? 0.9 : 0.55, ease(11.4, 12, t));
      aura.material.opacity = shines * lerp(0.7, 0.5, between(8.2, 8.7, 10.8, 11.4, film));
      const [place, tone] = [sparks.geometry.attributes.position, sparks.geometry.attributes.color] as THREE.BufferAttribute[];
      const trail = ease(3.5, 4, film) * (1 - ease(11.4, 12.2, film));
      sparks.visible = trail > 0;
      for (let i = 0; i < SPARKS; i++) {
        const [a, b, c] = [some(i * 1.9), some(i * 3.3), some(i * 5.7)];
        const life = (time * (0.16 + c * 0.2) + a) % 1;
        const round_ = b * Math.PI * 2 + life * 2.2;
        const out = (0.45 + life * 0.75) * size;
        spot.set(Math.cos(round_) * out * 0.8, Math.sin(round_) * out - life * 0.35 * size, life * 1.9 * size).applyQuaternion(eye.quaternion);
        place.setXYZ(i, bx + spot.x, by + spot.y, bz + spot.z);
        const lit = Math.sin(Math.min(1, life * 1.15) * Math.PI) * trail * 1.3;
        tone.setXYZ(i, lit, lit * 0.72, lit * 0.38);
      }
      place.needsUpdate = tone.needsUpdate = true;
      sparks.material.size = 0.075 * size;
      key.position.set(bx - 5, by + lerp(8, 6, up), bz + lerp(5, 9, up));
      key.target.position.set(bx, by, bz);
      key.color.copy(light.sun.value).lerp(tint.set("#ffd9ae"), film < 8.3 || film > 11.3 ? 0.5 : 0.85);
      key.intensity = lerp(2.4, 0.12, lost);
      (to ?? scene).environmentIntensity = lerp(lerp(0.9, 0.5, ease(10.9, 11.5, film)), 0.12, lost) + ease(11, 11.8, t) * 0.4;
      if (to) return;
      // Over the floor its glow ends where the floor does.
      if (film < 8.3 && up === 1) aura.scale.y = Math.min(aura.scale.y, by * 2);
      light.glow.value.set(bx, by, bz + 1);
      light.lift.value = shines * lerp(1.5, 0.8, between(4.2, 5, 6.7, 7.4, t));
    },

    /** `far` is whether there is another place to be seen through its arch, and `from` how far this one still is, if it is seen from another. */
    update({ at: film, t, time, share, calm }: Moment, lens: Lens, pose: Pose, far = false, from = 0, part = 0) {
      light.time.value = time;
      hour(t);
      const { slim } = pose;
      const live = calm ? 0 : 1;
      const z = film < 4.1 ? -pose.far : film < 8.3 ? FIRST + STARTS.gallery - pose.far : SHORE + STARTS.lake - pose.far;
      camera.fov = pose.fov;
      camera.position.set(pose.x, pose.y, z);
      camera.rotation.set(...pose.turn);
      // What is before the arch that it is seen through is not to be seen.
      camera.near = Math.max(0.1, from - 0.05);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      light.eye.value.copy(camera.position);
      sky.position.set(camera.position.x, 0, camera.position.z);

      // The doors.
      const open = ease(0.05, 1.35, t);
      for (const { hinge, side } of leaves) hinge.rotation.y = -side * open * 1.42;
      const hush = calm ? 0.8 : 0.72 + 0.2 * Math.sin(time * 1.1) + 0.08 * Math.sin(time * 2.9);
      seam.material.opacity = hush * (1 - ease(0.3, 0.8, t));
      seam.scale.x = lerp(0.16, 3.4, ease(0, 0.7, t));
      evening.lift.value = 0.35 * hush + open * 0.9;
      outside.visible = camera.position.z > -0.6;

      const early = film < 4.1;
      seat.visible = four.visible = risen.visible = early;
      bed.visible = early;
      vines.forEach((v, i) => (v.visible = t < 7.8 && z > ARCHES[i + 1]));
      for (const m of plants) m.visible = t < 7.8 && z > m.position.z && m.position.z > z - 60;
      wood_.color.copy(now.shade).lerp(now.sun, 0.62).multiplyScalar(lerp(1.15, 0.9, ease(3.9, 4.6, t)));
      bushes.color.copy(wood_.color);
      carved.color.copy(wood_.color).multiplyScalar(0.62);
      seat.rotation.y = turned(t);
      risen.material.uniforms.on.value = between(1.85, 2.4, 3.15, 3.5, t) * 0.55;
      const lost = between(8.1, 9.7, 10.55, 11.1, t);

      // The hours, on the stone.
      light.bands.value = ease(4, 4.6, t);
      light.sweep.value = t * 5.4;
      const inner = 1 - ease(3.9, 4.6, t);
      light.haze.value.copy(now.low).lerp(now.shade, lerp(0.45, 0.7, inner)).multiplyScalar(lerp(0.7, 0.45, inner));
      light.thick.value = lerp(0.0125, 0.013, inner);
      const strong = light.bands.value * clamp((light.sun.value.r - 0.25) * 1.4);
      for (const [i, one_] of shafts.entries()) {
        one_.visible = t > 0.4 && t < 7.2;
        one_.material.color.copy(light.sun.value);
        one_.material.opacity = (i ? strong * 0.55 : 0.32) * clamp((camera.position.z - one_.position.z - 1) / 5);
        one_.position.x = -1.6 + Math.sin(t * 5.4 + i) * 0.9 * light.bands.value;
      }
      gallery.visible = t < 7.8 && t > 0.01;
      const gate = early ? FIRST : LAST;
      ahead.group.visible = far;
      ahead.group.position.z = gate;
      ahead.on.value = 1;
      floor.visible = film < 11.2 && z > SHORE - 2;
      heavens.stars.value = between(7, 7.6, 10.9, 11.5, t) + (dark ? ease(11.3, 11.9, t) : 0);
      heavens.disc.value.copy(light.sun.value);
      heavens.open.value = lerp(lerp(1.4, 0.4, ease(3.9, 4.6, t)), 0.12, ease(7, 7.6, t)) + ease(11, 11.8, t) * (dark ? 0.35 : 0.8);

      for (const mesh of signs) {
        const far = camera.position.z - mesh.position.z;
        mesh.visible = far > 0.5 && far < 40;
        mesh.material.opacity = ease(20, 13, far) * ease(1.5, 5, far);
        mesh.scale.setScalar(lerp(1, 0.62, slim) * lerp(1.12, 1, ease(26, 12, far)));
      }
      for (const [i, mesh] of notes.entries()) {
        const { side, z: at, y: up } = mesh.userData;
        const far = camera.position.z - at;
        mesh.visible = far > 0.4 && far < 30;
        mesh.material.opacity = ease(28, 17, far) * ease(0.5, 2.5, far);
        mesh.position.set(side * lerp(2.15, 1.05, slim) + Math.sin(time * 0.6 + i) * 0.1 * live, lerp(up, side > 0 ? 1.25 : 4.7, slim) + Math.sin(time * 0.8 + i * 2) * 0.09 * live, at);
        mesh.rotation.set(0, -side * 0.42, Math.sin(time * 0.5 + i * 1.7) * 0.05 * live);
        mesh.scale.setScalar(lerp(1, 0.72, slim));
      }

      // The lanterns go out, one after another. The first that is lit lights all the others.
      const water = t > 6.2 && t < 12.9;
      lake.visible = t > 5.6 && t < 11.75;
      lotuses.visible = t > 6.2 && t < 11.75;
      shore.visible = water && t < 11.9;
      shore.material.uniforms.on.value = ease(7, 7.7, t) * (1 - ease(11.3, 11.8, t)) * lerp(1, 0.4, lost);
      for (const mesh of [...lanterns, glows]) mesh.visible = water;
      if (water) {
        each.forEach((l, i) => {
          const again = i ? ease(l.on, l.on + 0.16, t) : Math.max(share, ease(DOOR, DOOR + 0.02, t));
          const lit = Math.max(1 - ease(l.out, l.out + 0.16, t), again) * (calm ? 1 : 0.92 + 0.08 * Math.sin(time * (3 + l.pace) + i));
          // Then they leave the water, and go up as you do.
          const up = ease(lerp(10.8, 11, some(i * 9.1)), 12.3, t) * lerp(30, 66, some(i * 2.7)) * (i ? 1 : 0.9);
          stand.position.set(l.at.x + Math.sin(time * 0.3 * l.pace + i) * (0.1 + up * 0.02) * live, up + (Math.sin(time * 0.8 * l.pace + i * 2) * 0.03 - 0.02) * live, l.at.z);
          stand.rotation.set(Math.sin(time * 0.7 * l.pace + i) * 0.035 * live, l.turn, Math.cos(time * 0.6 * l.pace + i) * 0.035 * live);
          stand.scale.setScalar(l.big);
          stand.updateMatrix();
          for (const mesh of lanterns) mesh.setMatrixAt(i, stand.matrix);
          lanterns[0].setColorAt(i, tint.setRGB(1, 0.86, 0.66).multiplyScalar(0.035 + lit * 2.1));
          lanterns[1].setColorAt(i, tint.setScalar(0.35 + lit * 0.9));
          lanterns[2].setColorAt(i, tint.setRGB(1, 0.86, 0.66).multiplyScalar(0.35 + lit * 1.6));
          stand.position.y += 0.4 * l.big;
          stand.rotation.set(0, 0, 0);
          stand.scale.setScalar(l.big * 3.8 * (0.4 + 0.6 * lit));
          stand.updateMatrix();
          glows.setMatrixAt(i, stand.matrix);
          glows.setColorAt(i, tint.setRGB(1, 0.72, 0.4).multiplyScalar(lit * 0.62));
        });
        for (const mesh of [...lanterns, glows]) {
          mesh.instanceMatrix.needsUpdate = true;
          mesh.instanceColor!.needsUpdate = true;
        }
      }

      const over = ease(10.9, 11.5, t);
      heavens.over.value = ease(11.75, 12, t);
      for (const { mesh, through_, x: at, pace } of banks) {
        mesh.visible = over > 0;
        const far = camera.position.z - mesh.position.z;
        mesh.position.x = at + Math.sin(time * 0.06 * pace + at) * 3 * live + Math.sign(at) * part * part * 46;
        mesh.quaternion.copy(camera.quaternion);
        mesh.material.color.copy(now.low).lerp(tint.set(dark ? "#8f9ac6" : "#ffffff"), 0.6).multiplyScalar(dark ? 0.55 : 1.12);
        mesh.material.opacity = over * (through_ ? 0.55 : dark ? 0.75 : 0.95) * clamp((far - 2) / 5);
        // None comes between you and the mushaf as it goes to its place.
        if (cast.bare && far < 21) mesh.material.opacity *= 1 - ease(14.5, 15.1, film);
      }

      const at = dust.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < motes; i++) {
        const [a, b, c] = [some(i * 1.3), some(i * 2.9), some(i * 4.7)];
        // The same ones over and over, wherever the camera has come to.
        const deep = (((c * 22 + camera.position.z + time * 0.12 * (a - 0.3) * live) % 22) + 22) % 22;
        const high = (((b * 8 - time * 0.09 * (0.4 + a) * live) % 8) + 8) % 8;
        at.setXYZ(i, (a - 0.5) * 11 + Math.sin(time * 0.3 + i) * 0.3 * live, Math.max(0.1, camera.position.y - 3.4 + high), camera.position.z - deep - 0.6);
      }
      at.needsUpdate = true;
      dust.material.opacity = 0.75 * ease(0.4, 1.2, t) * (1 - 0.6 * lost);

      // The lens. Light pours between the doors as they open, and again as the sun comes over the clouds.
      const burst = Math.max(between(0.08, 0.6, 1.1, 1.7, t), between(1.9, 2.3, 2.45, 3.1, t) * 0.62);
      const morning = between(11, 11.6, 12.2, 12.7, t);
      lens.focus = through([[0, 10], [1.2, 9], [1.75, 5.4], [2.4, 2.9], [3.2, 2.5], [3.7, 5], [4.1, 12], [4.4, 12], [5, 16], [7, 18], [8, 14], [9.6, 9], [DOOR, 5.4], [10.8, 8], [11.4, 19], [12.6, 8]], t);
      lens.focus = lerp(lens.focus, pose.near * 0.98, pose.over * ease(1.7, 2.3, t));
      lens.focus = lerp(lens.focus, before(film).away, between(3.5, 3.9, 8.2, 8.6, film));
      lens.soft = through([[0, 0.25], [1.2, 0.3], [1.9, 0.6], [2.4, 0.8], [3.2, 0.8], [3.8, 0.4], [4.6, 0.2], [7, 0.14], [9.6, 0.26], [DOOR, 0.5], [11, 0.2], [12.6, 0.12]], t);
      lens.bloom = 0.42 + burst * 0.5 + morning * 0.12;
      lens.from = 0.85;
      lens.rays = burst * 0.85 + between(4.2, 4.8, 6.9, 7.3, t) * 0.22 + ease(DOOR, 10.7, t) * (1 - ease(11, 11.4, t)) * 0.3 + morning * 0.18;
      lens.sun = [0.5, lerp(0.5, 0.46, burst)];
      lens.bright = lerp(1.04, 1.12, burst) * (dark ? 0.94 : 1);
      lens.tint.set(creme ? "#fff6e4" : "#ffffff");
      lens.colour = lerp(1.06, 0.82, lost);
      lens.vignette = lerp(0.5, 0.12, ease(11.2, 12, t));
      lens.grain = 0.018;
      lens.covered = lens.sandy = lens.fog = 0;
    },

    /** Draws what is seen again in the floor or the water, and must be done before the rest of it. */
    reflect() {
      const flat = floor.visible || lake.visible;
      if (!flat) return;
      const hidden = [floor, lake, aura, sparks, air.group, risen, ...(lake.visible && !gallery.visible ? [mushaf.group] : []), ...shafts, dust, ...banks.map((b) => b.mesh)].filter((m) => m.visible);
      for (const m of hidden) m.visible = false;
      all.scale.y = ahead.flip.value = -1;
      renderer.setRenderTarget(mirror);
      renderer.clear();
      renderer.render(scene, camera);
      all.scale.y = ahead.flip.value = 1;
      for (const m of hidden) m.visible = true;
    },
    /** How many dots the picture is drawn with. */
    dots: (w: number, h: number) => void size.value.set(w, h),

    dispose() {
      clear(scene);
      for (const m of [...lanterns, glows, gallery]) m.dispose();
      for (const o of [doors, leaf, arch, tree, bush, across, mirror, room, shaft, halo]) o.dispose();
    },
  };
}
/** Where you are, and where the mushaf is from there. */
export type Seen = Pose & { book: { away: number; size: number; height: number } };
export type Way = Awaited<ReturnType<typeof way>>;
