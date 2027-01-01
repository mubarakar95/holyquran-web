import * as THREE from "three";
import { AT, BROKEN, FOOT, MID } from "./gate";
import { drawing } from "./kit";
import { clamp, DRAWN, ease, FOLDED } from "./time";

/*
 * What hangs or stands in the first two gateways, and makes way for the mushaf
 * before it is there: a curtain that is drawn aside, and carved screens that
 * fold back. Only the last gateway has glass in it, which breaks: glass.ts.
 * They are as far open as the mushaf has come, and close again as you go back.
 */

export interface Opening {
  mesh: THREE.Object3D;
  /** `went` is how far the mushaf is past where the glass would go, and `clear` how well the next place is seen from here. */
  set(went: number, clear: number, time: number, wide: number, keep: THREE.Vector3): void;
}
interface Air { haze: { value: THREE.Color }; thick: { value: number } }

const NOISE = /* glsl */ `
float some(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(some(i), some(i + vec2(1.0, 0.0)), f.x), mix(some(i + vec2(0.0, 1.0)), some(i + vec2(1.0, 1.0)), f.x), f.y); }`;

/** The light of the next place from too far off to see it, which goes as that place is there to be seen. */
function beyond(glow: string) {
  const own = { glow: { value: new THREE.Color(glow) }, on: { value: 1 } };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 9).translate(0, 4.4, 0),
    new THREE.ShaderMaterial({ uniforms: own, transparent: true, depthWrite: false, vertexShader: `varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: `varying vec2 v; uniform vec3 glow; uniform float on; void main() { gl_FragColor = vec4(glow * (0.55 + 0.7 * exp(-dot(v - vec2(0.5, 0.4), v - vec2(0.5, 0.4)) * 9.0)), on); }` }),
  );
  mesh.renderOrder = 2;
  return { mesh, set: (clear: number) => { own.on.value = 1 - Math.max(0, clear); mesh.visible = own.on.value > 0; } };
}

/* ------------------------------------------------------------- the curtain */

/** How high it hangs, and how far to the side it goes: out of sight, behind the stone. */
const [TALL, SIDE] = [7.9, 3.4];
const HANG = /* glsl */ `
uniform float open, time, live; varying vec2 vOn; varying vec3 vN, vTo; varying float vFold;
/** Where a point of half of it is. s is from its free edge to the side, h is how high up. */
vec3 place(float s, float h) {
  float up = h / ${TALL.toFixed(1)};
  // Its rings go along the rail first, and what hangs from them comes after.
  float o = clamp(open * 1.42 - 0.42 * pow(1.0 - up, 0.8), 0.0, 1.0); o = o * o * (3.0 - 2.0 * o);
  float drag = o * (1.0 - o) * 4.0;
  float inner = mix(-0.07, 2.62 - 0.34 * pow(1.0 - up, 3.0), o);
  inner += 0.05 * sin(h * 1.3 + time * 0.6) * live * (1.0 - up);
  // The folds are not all as wide, and lie closer as it is drawn.
  float q = s + 0.018 * sin(s * 23.0 + 1.0) + 0.006 * sin(h * 0.9 + s * 31.0);
  float fold = q * 9.0 * 6.2832;
  float deep = mix(0.085, 0.17, o) * (0.75 + 0.25 * sin(s * 17.0)) * (0.55 + 0.45 * smoothstep(1.0, 0.8, up));
  float x = mix(inner, ${SIDE.toFixed(1)}, s) + cos(fold) * deep * 0.35;
  float z = sin(fold) * deep + sin(fold * 0.5 + h) * 0.025;
  // The air that comes before the mushaf lifts it, and it swings as it goes.
  float free = (1.0 - s * 0.8) * (1.0 - up * up);
  z += live * 0.07 * sin(time * 0.8 + s * 4.0 + h * 0.5) * free - drag * 0.34 * free + drag * 0.1 * sin(h * 1.9 - open * 11.0 + s * 3.0) * (1.0 - up);
  x += drag * 0.16 * sin(h * 1.1 - open * 7.0) * (1.0 - up) * (1.0 - s);
  vFold = sin(fold);
  return vec3(x, h, z);
}
void main() {
  float s = uv.x, h = uv.y * ${TALL.toFixed(1)}, way = sign(position.x);
  vec3 p = place(s, h);
  float f = vFold;
  vec3 n = normalize(cross(place(s + 0.002, h) - p, place(s, h + 0.02) - p));
  vFold = f; p.x *= way; n.x *= way;
  // The half on the right hangs a little behind the other.
  p.z -= way * 0.03;
  vOn = vec2(s, h);
  vec4 w = modelMatrix * vec4(p, 1.0); vN = n; vTo = cameraPosition - w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const CLOTH = /* glsl */ `
uniform sampler2D gold; uniform vec3 tone, glow, haze; uniform float thick, clear; varying vec2 vOn; varying vec3 vN, vTo; varying float vFold;
${NOISE}
void main() {
  vec3 to = normalize(vTo), n = normalize(vN); if (dot(n, to) < 0.0) n = -n;
  vec2 cloth = vec2(vOn.x * 4.4, vOn.y);
  // The weave, and the thread that stands up out of it.
  float weave = noise(cloth * vec2(150.0, 30.0)) * 0.6 + noise(cloth * 9.0) * 0.4;
  float hem = max(smoothstep(0.43, 0.42, cloth.x), smoothstep(0.52, 0.51, cloth.y));
  // The hem along its edge, and the one along its foot, have a pattern of their own.
  float side = step(cloth.y, cloth.x);
  vec2 at = mix(vec2(cloth.x / 0.42, cloth.y / 0.84), vec2(cloth.y / 0.51, cloth.x / 1.02), side * step(cloth.y, 0.51));
  float body = texture2D(gold, vec2(cloth.x / 1.1, cloth.y / 1.1) * vec2(0.5, 1.0)).r;
  float edge = texture2D(gold, vec2(0.5 + clamp(at.x, 0.01, 0.99) * 0.5, at.y)).g;
  float on = mix(body, edge, hem);
  on *= 0.78 + 0.22 * noise(cloth * vec2(40.0, 260.0));
  vec2 slope = vec2(dFdx(on), dFdy(on)) * 0.5;
  n = normalize(n + vec3(-slope, 0.0) + vec3(weave - 0.5, 0.0, 0.0) * 0.1);
  float front = clamp(dot(n, to), 0.0, 1.0), lamp = clamp(dot(n, normalize(vec3(-0.5, 0.62, 0.7))) * 0.75 + 0.25, 0.0, 1.0);
  // Down in a fold there is less light.
  float hollow = mix(0.26, 1.0, smoothstep(-1.0, 0.75, vFold));
  vec3 dye = tone * mix(1.0, 0.55, hem);
  vec3 c = dye * (0.24 + 1.35 * lamp) * hollow * (0.86 + 0.28 * weave);
  // Velvet is bright where one looks along it.
  c += (tone * 1.5 + 0.06) * pow(1.0 - front, 2.6) * 0.85 * hollow;
  // And what is behind it comes through where it is thin.
  c += glow * tone * (0.35 + 0.65 * smoothstep(0.2, 1.0, vFold)) * 0.55;
  float shine = pow(clamp(dot(n, normalize(to + normalize(vec3(-0.45, 0.7, 0.55)))), 0.0, 1.0), 26.0);
  vec3 metal = vec3(0.86, 0.52, 0.17) * (0.22 + 1.05 * lamp) * hollow + vec3(1.0, 0.8, 0.46) * shine * 1.7;
  c = mix(c, metal, on);
  gl_FragColor = vec4(mix(c, haze, 1.0 - exp(-length(vTo) * thick)), 1.0);
}`;

/** What is sewn on it in gold: on the left of the picture, in red, what comes again and again, and on the right, in green, its hem. */
const sewn = () => {
  const map = drawing(1024, 512, (pen) => {
    pen.globalCompositeOperation = "lighter";
    const petal = (long: number, wide: number) => {
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.bezierCurveTo(wide, -long * 0.3, wide * 0.7, -long * 0.8, 0, -long);
      pen.bezierCurveTo(-wide * 0.7, -long * 0.8, -wide, -long * 0.3, 0, 0);
    };
    const flower = (x: number, y: number, big: number, colour: string) => {
      pen.save();
      pen.translate(x, y);
      pen.scale(big, big);
      pen.fillStyle = pen.strokeStyle = colour;
      pen.lineWidth = 3.5;
      // A palmette: five leaves that stand up, and two that curl away under them.
      for (const [turn, long] of [[0, 78], [-0.62, 64], [0.62, 64], [-1.25, 46], [1.25, 46]]) {
        pen.save();
        pen.rotate(turn);
        petal(long, 17);
        pen.fill();
        pen.restore();
      }
      for (const way of [-1, 1]) {
        pen.beginPath();
        pen.moveTo(0, 4);
        pen.bezierCurveTo(way * 26, 44, way * 62, 30, way * 50, 6);
        pen.stroke();
      }
      pen.restore();
    };
    pen.save();
    pen.beginPath();
    pen.rect(0, 0, 512, 512);
    pen.clip();
    pen.strokeStyle = "#f00";
    // Two lines that swing apart and meet, up the whole of it.
    for (const thin of [9, 3]) {
      pen.lineWidth = thin;
      for (const dx of [-256, 0, 256, 512]) for (const way of [-1, 1]) {
        const k = thin > 5 ? 1 : 0.86;
        pen.beginPath();
        pen.moveTo(dx, -256);
        for (let y = -256; y <= 768; y += 8) pen.lineTo(dx + way * 128 * k * (1 - Math.cos(((y + (dx % 512 ? 256 : 0)) / 512) * Math.PI * 2)) * 0.5 + (1 - k) * way * 64, y);
        pen.stroke();
      }
    }
    for (const [x, y] of [[0, 300], [512, 300], [256, 44], [256, 556]]) flower(x, y, 0.92, "#f00");
    pen.restore();
    pen.save();
    pen.beginPath();
    pen.rect(512, 0, 512, 512);
    pen.clip();
    pen.fillStyle = "#0f0";
    for (const [x, w] of [[512, 26], [566, 10], [960, 12], [996, 28]]) pen.fillRect(x, 0, w, 512);
    for (let y = -128; y < 640; y += 128) flower(768, y + 100, 1.15, "#0f0");
    pen.restore();
  }, false);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
};

/** A curtain of velvet, in two halves that are drawn apart. */
export function curtain(glow: string, { haze, thick }: Air, tone: string, small: boolean): Opening {
  const mesh = new THREE.Group();
  const own = { open: { value: 0 }, time: { value: 0 }, live: { value: 1 }, gold: { value: sewn() }, tone: { value: new THREE.Color(tone) }, glow: { value: new THREE.Color(glow) }, clear: { value: 0 }, haze, thick };
  const cloth = new THREE.ShaderMaterial({ vertexShader: HANG, fragmentShader: CLOTH, uniforms: own, side: THREE.DoubleSide });
  for (const way of [-1, 1]) {
    const g = new THREE.PlaneGeometry(1, 1, small ? 90 : 150, small ? 26 : 44).translate(way * 2, 0, 0);
    const half = new THREE.Mesh(g, cloth);
    half.frustumCulled = false;
    mesh.add(half);
  }
  const light = beyond(glow);
  light.mesh.position.z = -0.5;
  mesh.add(light.mesh);
  return {
    mesh,
    set(went, clear, time) {
      own.open.value = clamp((went - DRAWN[0]) / (DRAWN[1] - DRAWN[0]));
      own.time.value = time;
      own.live.value = time ? 1 : 0;
      light.set(clear);
    },
  };
}

/* ------------------------------------------------------------- the screens */

/** Each of the four leaves is as wide as this, and as many sheets of it make it as thick as it is. */
const [LEAF, HIGH, SHEETS, DEEP] = [1.1, 6.6, 7, 0.085];
const FRET = /* glsl */ `
attribute float sheet; uniform vec2 flat_; varying vec2 v, vFlat; varying vec3 vTo, vN; varying float vSheet;
void main() {
  v = uv; vSheet = sheet;
  // It was cut to the shape of the gateway, as it stands in it when it is shut.
  vFlat = vec2(flat_.x + flat_.y * uv.x, position.y);
  vec4 w = modelMatrix * vec4(position, 1.0); vTo = cameraPosition - w.xyz; vN = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const WOOD = /* glsl */ `
uniform sampler2D cut, shape; uniform vec3 glow, haze; uniform float thick; varying vec2 v, vFlat; varying vec3 vTo, vN; varying float vSheet;
${NOISE}
void main() {
  vec3 m = texture2D(cut, v).rgb;
  // Inside it the bars are a little thicker than on its face, as they are when they are turned.
  float a = m.r + (1.0 - abs(vSheet * 2.0 - 1.0)) * 0.1;
  float in_ = texture2D(shape, vec2(vFlat.x / 6.4 + 0.5, vFlat.y / 8.0)).r;
  a = clamp((a - 0.5) / max(fwidth(m.r), 0.0001) + 0.5, 0.0, 1.0) * clamp((in_ - 0.5) / max(fwidth(in_), 0.0001) + 0.5, 0.0, 1.0);
  if (a < 0.04) discard;
  vec3 to = normalize(vTo), n = normalize(vN); if (dot(n, to) < 0.0) n = -n;
  // How high the carving stands, which the light from over it falls along.
  vec2 e = vec2(1.0 / 512.0, 0.0);
  vec2 slope = vec2(texture2D(cut, v + e).g - texture2D(cut, v - e).g, (texture2D(cut, v + e.yx * 0.25).g - texture2D(cut, v - e.yx * 0.25).g));
  float grain = noise(vec2(v.x * 46.0, v.y * 22.0 + noise(v * 9.0) * 2.0));
  vec3 wood = mix(vec3(0.03, 0.009, 0.005), vec3(0.13, 0.042, 0.018), grain * 0.5 + m.g * 0.5);
  // What is laid in it is brass.
  wood = mix(wood, vec3(0.75, 0.43, 0.13), m.b);
  float lamp = clamp(0.34 - slope.y * 2.6 - slope.x * 1.5, 0.03, 1.8);
  float face = smoothstep(0.12, 0.0, min(vSheet, 1.0 - vSheet));
  vec3 cold = vec3(0.62, 0.72, 1.0);
  vec3 c = wood * cold * (0.5 + 2.3 * lamp) * mix(0.3, 1.0, face);
  c += pow(clamp(dot(normalize(n + vec3(-slope.x, -slope.y, 0.0)), normalize(to + normalize(vec3(-0.3, 0.8, 0.5)))), 0.0, 1.0), 30.0) * cold * mix(0.14, 0.9, m.b) * face;
  // The red of what is behind it is on the sides of every bar.
  c += glow * (1.0 - face) * 0.2 * (1.0 - 0.6 * vSheet);
  // Sand has come up against its foot.
  c = mix(c, vec3(0.16, 0.12, 0.09) * (0.5 + lamp), smoothstep(0.75, 0.0, vFlat.y + noise(vFlat * 5.0) * 0.5) * 0.55 * face);
  gl_FragColor = vec4(mix(c, haze, 1.0 - exp(-length(vTo) * thick)), a);
}`;
/** One leaf: red is where there is wood, green how high it stands, and blue is brass. */
const fret = () => {
  const [w, h] = [512, 2048];
  const map = drawing(w, h, (pen) => {
    pen.globalCompositeOperation = "source-over";
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, w, h);
    const [rim, rails] = [46, [0, 560, 690, 1350, 1480, 2048]];
    const bar = (path: () => void, wide: number) => {
      // Rounded, from its dark sides to where it is highest.
      for (const [k, g] of [[1, 70], [0.72, 130], [0.44, 185], [0.18, 225]] as const) {
        pen.strokeStyle = `rgb(255,${g},0)`;
        pen.lineWidth = wide * k;
        path();
      }
    };
    /** Stars of eight points, and the crosses between them, with every line of them a bar. */
    const lattice = (y0: number, y1: number) => {
      pen.save();
      pen.beginPath();
      pen.rect(rim, y0, w - rim * 2, y1 - y0);
      pen.clip();
      const many = 3;
      const cell = (w - rim * 2) / many;
      const rows = Math.ceil((y1 - y0) / cell / 2) + 1;
      const middle = (y0 + y1) / 2;
      pen.lineJoin = "miter";
      bar(() => {
        for (let j = -rows; j <= rows; j++) for (let i = 0; i < many; i++) {
          const [x, y] = [rim + (i + 0.5) * cell, middle + j * cell];
          for (const turn of [0, Math.PI / 4]) {
            pen.beginPath();
            for (let k = 0; k < 4; k++) pen.lineTo(x + Math.cos(turn + (k * Math.PI) / 2) * cell * 0.5, y + Math.sin(turn + (k * Math.PI) / 2) * cell * 0.5);
            pen.closePath();
            pen.stroke();
          }
          pen.beginPath();
          for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            pen.moveTo(x + dx * cell * 0.35, y + dy * cell * 0.35);
            pen.lineTo(x + dx * cell * 0.5, y + dy * cell * 0.5);
          }
          pen.stroke();
        }
      }, 17);
      // A stud where they meet.
      for (let j = -rows; j <= rows; j++) for (let i = 0; i <= many; i++) {
        const [x, y] = [rim + i * cell, middle + j * cell];
        pen.save();
        pen.translate(x, y);
        pen.rotate(Math.PI / 4);
        pen.fillStyle = "rgb(255,220,255)";
        pen.fillRect(-9, -9, 18, 18);
        pen.restore();
      }
      pen.restore();
    };
    lattice(40, 560);
    lattice(690, 1350);
    // Two boards with a long star sunk into each, and the foot.
    const board = (y0: number, y1: number) => {
      pen.fillStyle = "rgb(255,105,0)";
      pen.fillRect(0, y0, w, y1 - y0);
      for (const [inset, colour, thin] of [[30, "rgb(255,30,0)", 9], [42, "rgb(255,210,0)", 7], [58, "rgb(255,170,255)", 5]] as const) {
        pen.strokeStyle = colour;
        pen.lineWidth = thin;
        pen.strokeRect(rim + inset - 20, y0 + inset, w - (rim + inset - 20) * 2, y1 - y0 - inset * 2);
      }
    };
    board(560, 690);
    board(1350, 1480);
    board(1480, 2048);
    pen.save();
    pen.beginPath();
    pen.rect(rim + 52, 1552, w - (rim + 52) * 2, 424);
    pen.clip();
    for (const [dy, g, thin] of [[3, 20, 13], [0, 215, 8]] as const) {
      pen.strokeStyle = `rgb(255,${g},0)`;
      pen.lineWidth = thin;
      for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) for (const turn of [0, Math.PI / 4]) {
        const [x, y] = [rim + 52 + i * 106, 1552 + j * 106 + dy];
        pen.beginPath();
        for (let k = 0; k < 4; k++) pen.lineTo(x + Math.cos(turn + (k * Math.PI) / 2) * 52, y + Math.sin(turn + (k * Math.PI) / 2) * 52);
        pen.closePath();
        pen.stroke();
      }
    }
    pen.restore();
    // The frame.
    for (const x of [0, w - rim]) {
      const g = pen.createLinearGradient(x, 0, x + rim, 0);
      [[0, 40], [0.22, 200], [0.78, 200], [1, 40]].forEach(([at, n]) => g.addColorStop(at, `rgb(255,${n},0)`));
      pen.fillStyle = g;
      pen.fillRect(x, 0, rim, h);
    }
    for (const y of rails) {
      const g = pen.createLinearGradient(0, y - 18, 0, y + 18);
      [[0, 30], [0.3, 215], [0.7, 215], [1, 30]].forEach(([at, n]) => g.addColorStop(at, `rgb(255,${n},0)`));
      pen.fillStyle = g;
      pen.fillRect(rim, y - 18, w - rim * 2, 36);
    }
  }, false);
  map.anisotropy = 8;
  return map;
};

/** The shape of a gateway, white on black, over 6.4 by 8 metres. */
export const shaped = (edge: number[][]) =>
  drawing(256, 320, (pen) => {
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, 256, 320);
    pen.fillStyle = "#fff";
    const line = edge.map(([x, y]) => [(MID - x) * AT, (FOOT - y) * AT]);
    pen.beginPath();
    for (const [x, y] of [...line.map(([x, y]) => [-x, y]).reverse(), ...line]) pen.lineTo((x / 6.4 + 0.5) * 256, (1 - y / 8) * 320);
    pen.fill();
  }, false);

/** Two pairs of carved screens, which fold back against the stone toward you. */
export function screens(glow: string, { haze, thick }: Air, edge: number[][] = BROKEN): Opening {
  const mesh = new THREE.Group();
  const sheets = new THREE.BufferGeometry();
  const lists: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
  const [place, normal, uv, sheet, index] = lists;
  for (let i = 0; i < SHEETS; i++) {
    const [k, n] = [i / (SHEETS - 1), i * 4];
    for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      place.push(x * LEAF, y * HIGH, (k - 0.5) * DEEP);
      normal.push(0, 0, 1);
      uv.push(x, y);
      sheet.push(k);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  for (const [name, list, size] of [["position", place, 3], ["normal", normal, 3], ["uv", uv, 2], ["sheet", sheet, 1]] as const) sheets.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  sheets.setIndex(index);
  const shared = { cut: { value: fret() }, shape: { value: shaped(edge) }, glow: { value: new THREE.Color(glow) }, haze, thick };
  const timber = new THREE.MeshBasicMaterial({ color: "#1c0a06" });
  const leaves = [-1, 1].flatMap((way) => [0, 1].map((n) => {
    // The outer one turns at the stone, and the inner one where it ends.
    const from = way * (n ? LEAF : LEAF * 2);
    const hinge = new THREE.Group();
    const one = new THREE.Mesh(sheets, new THREE.ShaderMaterial({ vertexShader: FRET, fragmentShader: WOOD, uniforms: { ...shared, flat_: { value: new THREE.Vector2(from, -way * LEAF) } }, alphaToCoverage: true, side: THREE.DoubleSide }));
    one.scale.x = -way;
    one.frustumCulled = false;
    // The side of it that is seen as it turns.
    const top = n ? 5 : 3.2;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.01, top, DEEP), timber);
    rim.position.set(-way * (LEAF - 0.004), top / 2, 0);
    hinge.add(one, rim);
    mesh.add(hinge);
    return { hinge, way, n };
  }));
  const light = beyond(glow);
  light.mesh.position.z = -0.5;
  mesh.add(light.mesh);
  return {
    mesh,
    set(went, clear) {
      const turn = ease(FOLDED[0], FOLDED[1], went) * 1.5;
      for (const { hinge, way, n } of leaves) {
        // The first goes toward you, and the second comes back along it.
        hinge.rotation.y = way * turn * (n ? -1 : 1);
        hinge.position.set(way * (LEAF * 2 - (n ? Math.cos(turn) * LEAF : 0)), 0, n ? Math.sin(turn) * LEAF : 0);
      }
      light.set(clear);
    },
  };
}
