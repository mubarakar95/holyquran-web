import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BOARD, Loft, SIDE, type Spot } from "@/components/journey/film/mushaf";
import { clamp, ease, lerp, some } from "@/components/journey/film/time";
import { binding, leaf } from "./book";
import { drawn } from "./view";

/*
 * A mushaf that opens as one does in the hand. It is bound as the one on the
 * first screen is. Its cover turns on the spine, the leaves follow it, and it
 * comes to lie open at two pages that are as large as those of the site. From
 * there its leaves can be turned to any other two.
 */

const H = 1.5;
/** How high a page is, and how wide it is when the book lies open. */
export const TALL = SIDE * 2 - 0.004;
const PAGE = TALL * 0.6367;
/** How far the boards are from the fold, how thick all of its leaves are, and how far they fan out at the edge. */
const [APART, THICK, FAN] = [0.06, 0.15, 0.092];
const W = PAGE + FAN + 0.02 - APART;
const D = BOARD * 2 + THICK;
/** How far its leaves reach on the boards, shut and open. */
const [SHUT, OPEN] = [W - 0.03, PAGE - APART];
const MANY = 26;
/** How many leaves are turned at once, and how long that takes. */
const [LEAVES, TURNS] = [9, 2.1];
export const PAGES = 604;

const LEAF_V = `varying vec2 v; varying vec3 n; void main() { v = uv; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** Paper in the light of the hall. When it lies flat it has just the colours that the site has. */
const LEAF = `varying vec2 v; varying vec3 n; uniform sampler2D map; uniform float right, fold;
void main() {
  vec3 c = texture2D(map, vec2(0.004) + v * 0.992).rgb;
  vec3 l = normalize(vec3(-0.42, 0.3, 0.86));
  float lit = clamp(1.0 - 1.05 * (l.z - dot(normalize(n), l)), 0.12, 1.03);
  float x = right > 0.5 ? v.x : 1.0 - v.x;
  float shade = x < 0.05 ? mix(0.3, 0.08, x / 0.05) : mix(0.08, 0.0, clamp((x - 0.05) / 0.08, 0.0, 1.0));
  gl_FragColor = vec4(mix(c * mix(vec3(0.34, 0.2, 0.24), vec3(1.0), lit), vec3(0.1, 0.04, 0.165), shade * fold), 1.0);
}`;

/** Two pages that lie open: the first is on the right. */
export type Pair = readonly [right: THREE.Texture, left: THREE.Texture];

export async function volume(family: string) {
  const group = new THREE.Group();
  const all = new THREE.Group();
  group.add(all);
  const { cover: leather, spine } = await binding(family, [], [], 0.7);
  const edges = drawn(4, 128, (pen) => {
    for (let y = 0; y < 128; y++) {
      const k = 205 + some(y * 3.7) * 50;
      pen.fillStyle = `rgb(${k},${k},${k})`;
      pen.fillRect(0, y, 4, 1);
    }
  });
  edges.colorSpace = THREE.SRGBColorSpace;
  edges.wrapS = edges.wrapT = THREE.RepeatWrapping;
  edges.repeat.set(1, 1.6);
  edges.anisotropy = 8;
  const stack = new THREE.MeshStandardMaterial({ map: edges, roughness: 0.85 });
  // The inside of the boards: the leather is turned in, with a line of gold round it.
  const lining = drawn(256, 392, (pen) => {
    pen.fillStyle = "#4a1230";
    pen.fillRect(0, 0, 256, 392);
    for (let i = 0; i < 900; i++) {
      pen.fillStyle = i % 2 ? "#ffd9b008" : "#1a051214";
      pen.fillRect(some(i) * 256, some(i * 2.3) * 392, 3, 3);
    }
    pen.strokeStyle = "#dcb066";
    pen.lineWidth = 1.6;
    pen.strokeRect(5, 5, 246, 382);
  });
  lining.colorSpace = THREE.SRGBColorSpace;
  const inside = new THREE.MeshStandardMaterial({ map: lining, roughness: 0.6 });

  const board = new THREE.Shape();
  const r = 0.04;
  board.moveTo(0, -H / 2);
  board.lineTo(W - r, -H / 2);
  board.quadraticCurveTo(W, -H / 2, W, -H / 2 + r);
  board.lineTo(W, H / 2 - r);
  board.quadraticCurveTo(W, H / 2, W - r, H / 2);
  board.lineTo(0, H / 2);
  const cover = new THREE.ExtrudeGeometry(board, { depth: BOARD - 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelOffset: -0.006, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, 0.006);
  {
    // Seen from outside, the spine is on the right of the front.
    const [at, uv] = [cover.attributes.position, cover.attributes.uv];
    for (let i = 0; i < at.count; i++) uv.setXY(i, 1 - at.getX(i) / W, at.getY(i) / H + 0.5);
  }
  const back = cover.clone().rotateZ(Math.PI);

  // Two pages that are open, and two that are gone to.
  const paper = () => new THREE.ShaderMaterial({ vertexShader: LEAF_V, fragmentShader: LEAF, transparent: true, uniforms: { map: { value: null }, right: { value: 1 }, fold: { value: 0 } } });
  const [here, there] = [[paper(), paper()], [paper(), paper()]] as const;
  for (const p of [here, there]) p[1].uniforms.right.value = 0;
  const half = (way: 1 | -1) => {
    const side = new THREE.Group();
    const [block, page] = [new Loft(MANY + 2, -SIDE, SIDE), leaf(way > 0, 1.6)];
    const sheet = new THREE.Mesh(page.geometry, here[way > 0 ? 0 : 1]);
    const lined = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.016, H - 0.016).translate((way * W) / 2, 0, BOARD + 0.0008), inside);
    side.add(new THREE.Mesh(way > 0 ? cover : back, leather), lined, new THREE.Mesh(block.geometry, stack), sheet);
    all.add(side);
    return { side, block, page, sheet };
  };
  const [first, rest] = [half(1), half(-1)];
  const hinge = new Loft(20, -H / 2 + 0.004, H / 2 - 0.004, true);
  all.add(new THREE.Mesh(hinge.geometry, spine));
  const leaves = Array.from({ length: LEAVES }, () => {
    const sides = [leaf(false, 1.4), leaf(true, 1.4)] as const;
    const mesh = sides.map((page) => new THREE.Mesh(page.geometry, here[0]));
    all.add(...mesh);
    return { sides, mesh };
  });

  /** The page on the right, the one that is gone to, and how far that is done. */
  let [at, to, gone] = [1, 1, 1];
  const pairs = new Map<number, Pair>();
  const put = (materials: readonly THREE.ShaderMaterial[], page: number) => {
    const pair = pairs.get(page);
    if (pair) materials.forEach((m, i) => (m.uniforms.map.value = pair[i]));
  };
  /** Which pages are on what, while it is turned forth or back. */
  const dress = () => {
    const [turning, forth] = [gone < 1, to > at];
    put(here, at);
    put(there, to);
    first.sheet.material = turning && !forth ? there[0] : here[0];
    rest.sheet.material = turning && forth ? there[1] : here[1];
    leaves.forEach(({ mesh }, i) => {
      // The first that is lifted still has the page that was open.
      mesh[0].material = !turning || (forth && i > 0) || !forth ? (turning ? there : here)[1] : here[1];
      mesh[1].material = !turning || forth ? (turning ? there : here)[0] : i > 0 ? there[0] : here[0];
    });
  };

  let was = "";
  const shape = (open: number) => {
    const next = `${open.toFixed(4)}:${gone.toFixed(4)}:${at}:${to}`;
    if (next === was) return;
    was = next;
    const share = lerp(at, to, ease(0, 1, gone)) / PAGES;
    const thick = [Math.max(0.004, THICK * share), Math.max(0.004, THICK * (1 - share))];
    const turned = clamp(open / 0.74);
    const wide = ease(0, 0.7, turned);
    const lie = ease(0.2, 1, turned);
    const tilt = 0.24 * Math.sin(ease(0.2, 1, turned) * Math.PI) ** 2;
    const apart = APART * wide;
    // Both pages come to be as high, however many leaves are under each.
    const lift = thick.map((t) => (THICK - t) * lie);
    first.side.rotation.y = lerp(-Math.PI, -tilt, ease(0, 1, turned));
    first.side.position.set(apart, 0, lerp(D, lift[0], ease(0, 0.85, turned)));
    rest.side.rotation.y = tilt;
    rest.side.position.set(-apart, 0, lift[1]);
    const gutter = -Math.max(0.004, apart);
    const edge = lerp(SHUT, OPEN, lie);
    const fold = lie;
    for (const m of [...here, ...there]) m.uniforms.fold.value = fold;
    // They go down into the fold as far as one another, so there is no step in it.
    const dip = Math.min(0.033, Math.min(...thick) * 0.8) * lie;
    for (const [i, part, way] of [[0, first, 1], [1, rest, -1]] as const) {
      // What is shut lies on the other side, whole.
      const t = lerp(i ? THICK : 0.004, thick[i], ease(0, 0.6, turned));
      const line = Array.from({ length: MANY }, (_, k): Spot => {
        const u = (k / (MANY - 1)) ** 1.6;
        return [way * lerp(gutter, edge, u), BOARD + t - dip * Math.exp(-u * 26)];
      });
      part.page.set(way > 0 ? line : [...line].reverse());
      const foot = lerp(SHUT, OPEN + FAN * Math.min(1, thick[i] / THICK), lie);
      part.block.set([...line, [way * foot, BOARD + 0.001], [way * gutter, BOARD + 0.001]], [way * W * 0.45, BOARD + 0.002]);
    }
    // The spine goes from one board to the other.
    const [a, b] = [[rest.side.position.x, rest.side.position.z], [first.side.position.x, first.side.position.z]] as Spot[];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(dx, dz) || 1;
    const out = lerp(0.045, 0.01, wide);
    const bend = (k: number, by: number): Spot => {
      const bow = Math.sin(k * Math.PI) ** 0.7 * out + by;
      return [a[0] + dx * k + (dz / long) * bow, a[1] + dz * k - (dx / long) * bow];
    };
    hinge.set([...Array.from({ length: 10 }, (_, i) => bend(i / 9, 0.008)), ...Array.from({ length: 10 }, (_, i) => bend(1 - i / 9, -0.008))], bend(0.5, 0));
    const [place, uv] = [hinge.geometry.attributes.position, hinge.geometry.attributes.uv];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, clamp(((place.getX(i) - a[0]) * dx + (place.getZ(i) - a[1]) * dz) / long ** 2), place.getY(i) / H + 0.5);
    uv.needsUpdate = true;

    // The leaves follow the cover, or go over by themselves from one place to another.
    const turning = gone < 1;
    const follow = Math.round(lerp(1, LEAVES - 1, Math.min(1, share * 2.4)));
    const wideNow = lerp(SHUT, PAGE, lie);
    const top = BOARD + THICK;
    leaves.forEach(({ sides, mesh }, i) => {
      let k = i < follow ? ease(0.3 + i * 0.05, 0.62 + i * 0.05, open) : 0;
      if (turning) {
        k = ease(i * 0.066, i * 0.066 + 0.46, gone);
        if (to < at) k = 1 - k;
      }
      const seen = k > 0.001 && k < 0.999;
      mesh.forEach((m) => (m.visible = seen));
      if (!seen) return;
      const spot = (u: number): Spot => {
        // Its edge is behind where it is held, so it bends.
        const back = to < at && turning ? -1 : 1;
        const own = clamp(k + Math.sin(k * Math.PI) * 0.17 * back * (0.5 - u));
        const angle = lerp(Math.PI - tilt, tilt, own);
        return [Math.cos(angle) * u * wideNow, top - 0.03 * Math.exp(-u * 26) + 0.003 + Math.sin(angle) * u * wideNow * 0.985];
      };
      const line = Array.from({ length: MANY }, (_, n) => spot((n / (MANY - 1)) ** 1.4));
      sides[0].set([...line].reverse());
      sides[1].set(line);
    });
    // It turns about its middle, whether shut or open.
    all.position.set(lerp(W / 2, 0, ease(0, 1, turned)), 0, -lerp(D / 2, BOARD + THICK, clamp(turned)));
  };
  shape(0);

  /** It as it is when it is shut, about its middle, to be put on a shelf many times over. */
  const shut = {
    boards: mergeGeometries([cover.clone().rotateY(-Math.PI).translate(0, 0, D), back.clone()])!.translate(W / 2, 0, -D / 2),
    block: new THREE.BoxGeometry(SHUT, SIDE * 2, THICK).translate((W - SHUT) / 2, 0, 0),
    spine: hinge.geometry.clone().translate(W / 2, 0, -D / 2),
    /** Where the medallion is on its front. */
    front: D / 2 + 0.002,
  };

  return {
    group,
    shut,
    materials: { leather, spine, stack },
    /** What is behind the cover when it is open, for something to be put on it. */
    front: first.side,
    /** Where something lies on the front of the cover, from within it. */
    on: (o: THREE.Object3D) => {
      o.position.set(W / 2, 0, -0.002);
      o.rotation.y = Math.PI;
      first.side.add(o);
    },
    /** Gives it the pages it can be opened at, by the number of the one on the right. */
    paint(page: number, pair: Pair, dark: boolean) {
      pairs.set(page, pair);
      stack.color.set(dark ? "#3a4258" : "#f6ead2");
      dress();
    },
    has: (page: number) => pairs.has(page),
    /** Asks for two other pages. While it is shut it is only put there. */
    turn(page: number, now = false) {
      if (page === to || !pairs.has(page)) return;
      if (gone < 1) return;
      [at, to, gone] = now ? [page, page, 1] : [at, page, 0];
      dress();
    },
    /** How much it is in the middle of a turn, from 0 to 1. */
    turns: () => (gone < 1 ? Math.sin(ease(0, 1, gone) * Math.PI) : 0),
    /** The page that lies open, or none while it is turned. */
    lies: () => (gone < 1 ? 0 : at),
    /** `open` is from 0 to 1. */
    update(open: number, past: number) {
      if (gone < 1) {
        gone = Math.min(1, gone + past / TURNS);
        if (gone === 1) {
          at = to;
          dress();
        }
      }
      shape(open);
    },
  };
}
export type Volume = Awaited<ReturnType<typeof volume>>;
