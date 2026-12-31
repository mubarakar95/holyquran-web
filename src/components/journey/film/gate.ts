import * as THREE from "three";

/*
 * The ways through from one place to the next. A gateway is a wall cut from a
 * picture, as thick as a wall is. What stands in it is the next place itself,
 * drawn as it is seen from here, so that going through is not a cut.
 */

/** Both pictures are 2720 by 1530, and as high as this. */
const HIGH = 9;
export const [AT, MID, FOOT] = [HIGH / 1530, 1360, 1530];
export const HALF = MID * AT;
/** The doorstep is over the foot of its picture by this much. */
export const STEP = (1530 - 1354) * AT;
/** The edge of the way through each, down its left side, in the dots of its picture. */
export const DOORWAY = [[1360, 125], [1320, 132], [1280, 145], [1240, 162], [1200, 185], [1160, 214], [1120, 248], [1080, 288], [1048, 328], [1020, 372], [996, 416], [978, 460], [964, 504], [956, 544], [953, 584], [954, 624], [958, 664], [968, 704], [982, 746], [966, 764], [958, 792], [954, 800], [954, 1355]];
export const ARCHWAY = [[1360, 247], [1287, 260], [1227, 279], [1170, 304], [1115, 336], [1065, 374], [1020, 418], [982, 467], [949, 521], [925, 579], [909, 640], [903, 702], [906, 764], [906, 827], [883, 885], [866, 945], [861, 1007], [860, 1131], [860, 1381], [861, 1443], [883, 1502], [874, 1530]];
/** The same, of the broken gateway. */
export const BROKEN = [[1360, 450], [1246, 490], [1175, 530], [1128, 570], [1090, 610], [1061, 650], [1041, 690], [1025, 730], [1014, 770], [1007, 810], [1005, 855], [1007, 895], [1012, 935], [1026, 975], [1029, 1015], [1002, 1055], [1002, 1530]];

export const COMMON = /* glsl */ `
vec3 bright(vec3 c) { return pow(c, vec3(2.2)); }
float some(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(some(i), some(i + vec2(1.0, 0.0)), f.x), mix(some(i + vec2(0.0, 1.0)), some(i + vec2(1.0, 1.0)), f.x), f.y); }`;
export const SEEN = /* glsl */ `
attribute float dim; varying vec2 v; varying vec3 w; varying float vDim;
void main() {
  v = uv; vDim = dim; vec4 p = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  p = instanceMatrix * p;
  #endif
  p = modelMatrix * p; w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p;
}`;

/** The strip that goes from the edge of a way through to behind it, for the wall to be as thick as a wall. */
function thickness(edge: number[][], foot: number, deep: number, dim: number) {
  const [place, uv, shade, index]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (const way of [-1, 1]) {
    let long = 0;
    edge.forEach(([px, py], i) => {
      const [x, y] = [(MID - px) * AT * way, (FOOT - py) * AT - foot];
      if (i) long += Math.hypot(px - edge[i - 1][0], py - edge[i - 1][1]) / 1530;
      const n = place.length / 3;
      for (const z of [0, -deep]) {
        place.push(x, y, z);
        // Of the pattern on the wall beside it.
        uv.push(0.1 + (z ? 0.2 : 0), 0.9 - long * 0.8);
        shade.push(z ? dim * 0.55 : dim);
      }
      if (i) index.push(n - 2, n - 1, n, n - 1, n + 1, n);
    });
  }
  return { place, uv, shade, index };
}
/** A wall with a way through it, from its left half. It goes on up and to the sides. */
export function wall(edge: number[][], foot: number, deep: number, dim: number, under = 0) {
  const { place, uv, shade, index } = thickness(edge, foot, deep, dim);
  const [far, over] = [26, 6];
  for (const way of [-1, 1]) {
    const n = place.length / 3;
    for (const [x, y] of [[0, -foot - under], [far, -foot - under], [far, HIGH + over], [0, HIGH + over]]) {
      place.push(x * way, y, 0);
      uv.push(1 - x / HALF, (y + foot) / HIGH);
      shade.push(1);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("dim", new THREE.Float32BufferAttribute(shade, 1));
  g.setIndex(index);
  return g;
}

const ON = /* glsl */ `
uniform float flip; varying vec4 at; varying float high;
void main() {
  high = position.y;
  vec4 p = modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * p;
  // In the floor it is seen upside down, so it is looked up where it stands.
  p.y *= flip; at = projectionMatrix * viewMatrix * p;
}`;
// One floor goes over into the other.
const THROUGH = /* glsl */ `varying vec4 at; varying float high; uniform sampler2D map; uniform float on; void main() { gl_FragColor = vec4(texture2D(map, clamp(at.xy / at.w * 0.5 + 0.5, 0.0, 1.0)).rgb, on * smoothstep(0.0, 0.7, high)); }`;

/** The shape of a way through, which is as high as the arches of the gallery. */
const opening = () => {
  const s = new THREE.Shape();
  const line = ARCHWAY.map(([x, y]) => [(MID - x) * AT, (FOOT - y) * AT]);
  [...line.map(([x, y]) => [-x, y]).reverse(), ...line.slice(1)].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return s;
};

/** Another place, seen from this one. An `arch` of light stands by itself, and is not in a wall. */
export function portal(map: THREE.Texture, arch = false) {
  const own = { map: { value: map }, on: { value: 1 }, flip: { value: 1 } };
  const shape = opening();
  const mesh = new THREE.Mesh(arch ? new THREE.ShapeGeometry(shape) : new THREE.PlaneGeometry(8, 9).translate(0, 4.4, 0), new THREE.ShaderMaterial({ vertexShader: ON, fragmentShader: THROUGH, uniforms: own, transparent: true, side: THREE.DoubleSide }));
  const group = new THREE.Group();
  group.add(mesh);
  mesh.renderOrder = arch ? 2 : 1;
  const rim = { colour: { value: new THREE.Color("#ffd9a0") }, on: own.on };
  if (arch) {
    // Its edge is light, which is soft on the outside.
    const line = shape.getPoints();
    const [place, far, index]: [number[], number[], number[]] = [[], [], []];
    line.forEach((p, i) => {
      const long = Math.hypot(p.x, p.y - 3.4) || 1;
      for (const k of [-0.05, 0, 0.62]) {
        place.push(p.x + (p.x / long) * k, p.y + ((p.y - 3.4) / long) * k, 0);
        far.push(k < 0 ? 0 : k ? 0 : 1);
      }
      const n = i * 3;
      if (i) for (const j of [0, 1]) index.push(n + j - 3, n + j - 2, n + j, n + j - 2, n + j + 1, n + j);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
    g.setAttribute("far", new THREE.Float32BufferAttribute(far, 1));
    g.setIndex(index);
    const light = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: rim, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `attribute float far; varying float a; void main() { a = far; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: `varying float a; uniform vec3 colour; uniform float on; void main() { gl_FragColor = vec4(colour * 2.2 * a * a * on, 1.0); }` }));
    light.renderOrder = 3;
    group.add(light);
  }
  return { group, on: own.on, flip: own.flip, rim: rim.colour.value };
}
export type Portal = ReturnType<typeof portal>;
