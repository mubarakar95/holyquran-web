import * as THREE from "three";
import { mergeVertices, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Point = [number, number];

/** The lines round what is drawn on a canvas, in its pixels. */
function outline(draw: (pen: CanvasRenderingContext2D) => void, w: number, h: number): Point[][] {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  draw(pen);
  const dots = pen.getImageData(0, 0, w, h).data;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : dots[(y * w + x) * 4 + 3] / 255) - 0.5;
  // Every square the edge goes through gives a short piece of it. Each piece is kept by where it starts.
  const pieces = new Map<string, [Point, string][]>();
  const cross = (x1: number, y1: number, x2: number, y2: number): [Point, string] => {
    const [a, b] = [at(x1, y1), at(x2, y2)];
    const k = a / (a - b);
    return [[x1 + (x2 - x1) * k, y1 + (y2 - y1) * k], x1 < x2 || y1 < y2 ? `${x1},${y1},${x2},${y2}` : `${x2},${y2},${x1},${y1}`];
  };
  for (let y = -1; y < h; y++)
    for (let x = -1; x < w; x++) {
      const corner: [number, number][] = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];
      const inside = corner.map(([a, b]) => at(a, b) > 0);
      if (inside.every((i) => i === inside[0])) continue;
      const out: [Point, string][] = [];
      const into: [Point, string][] = [];
      corner.forEach((c, i) => {
        const n = corner[(i + 1) % 4];
        if (inside[i] === inside[(i + 1) % 4]) return;
        (inside[i] ? out : into).push(cross(c[0], c[1], n[0], n[1]));
      });
      out.forEach((from, i) => {
        const to = into[(i + (out.length > 1 ? 1 : 0)) % into.length];
        pieces.set(from[1], [...(pieces.get(from[1]) ?? []), [from[0], to[1]]]);
      });
    }
  const lines: Point[][] = [];
  while (pieces.size) {
    const start = pieces.keys().next().value!;
    const line: Point[] = [];
    let key = start;
    for (;;) {
      const next = pieces.get(key);
      if (!next) break;
      const [point, to] = next.pop()!;
      if (!next.length) pieces.delete(key);
      line.push(point);
      key = to;
    }
    if (line.length > 8) lines.push(line);
  }
  return lines;
}

/** Leaves out the points that a line can do without. */
function fewer(line: Point[], slack: number): Point[] {
  const keep = new Uint8Array(line.length);
  const half = line.length >> 1;
  keep[0] = keep[half] = 1;
  const look: [number, number][] = [[0, half], [half, line.length]];
  while (look.length) {
    const [a, b] = look.pop()!;
    const [p, q] = [line[a], line[b % line.length]];
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
    const long = Math.hypot(dx, dy) || 1;
    let [most, found] = [slack, -1];
    for (let i = a + 1; i < b; i++) {
      const away = Math.abs((line[i][0] - p[0]) * dy - (line[i][1] - p[1]) * dx) / long;
      if (away > most) [most, found] = [away, i];
    }
    if (found < 0) continue;
    keep[found] = 1;
    look.push([a, found], [found, b]);
  }
  return line.filter((_, i) => keep[i]);
}

const size = (line: Point[]) => line.reduce((sum, [x, y], i) => sum + x * line[(i + 1) % line.length][1] - line[(i + 1) % line.length][0] * y, 0) / 2;
const holds = (line: Point[], [x, y]: Point) => {
  let odd = false;
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [[ax, ay], [bx, by]] = [line[i], line[j]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
};

/** A word in the site's own lettering, cut out of metal. It is one em tall, stands on y = 0 and is centred on x. */
export function solidWord(word: string, family: string, deep = 0.2) {
  const [em, edge] = [520, 24];
  const set = (pen: CanvasRenderingContext2D) => {
    pen.font = `${em}px ${family}`;
    pen.direction = "rtl";
    pen.textAlign = "left";
  };
  const probe = document.createElement("canvas").getContext("2d")!;
  set(probe);
  const m = probe.measureText(word);
  const [w, h] = [Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + edge * 2, Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) + edge * 2];
  const lines = outline((pen) => {
    set(pen);
    pen.fillText(word, m.actualBoundingBoxLeft + edge, m.actualBoundingBoxAscent + edge);
  }, w, h).map((line) => fewer(line, 0.32));
  const foot = h - edge;
  const outer = lines.filter((line) => size(line) > 0 === size(lines.reduce((a, b) => (Math.abs(size(a)) > Math.abs(size(b)) ? a : b))) > 0);
  const inner = lines.filter((line) => !outer.includes(line));
  const place = ([x, y]: Point) => new THREE.Vector2((x - w / 2) / em, (foot - y) / em);
  const shapes = outer.map((line) => {
    const shape = new THREE.Shape(line.map(place));
    shape.holes.push(...inner.filter((hole) => holds(line, hole[0])).map((hole) => new THREE.Path(hole.map(place))));
    return shape;
  });
  const bevel = 0.014;
  const raw = new THREE.ExtrudeGeometry(shapes, { depth: deep, steps: 1, curveSegments: 1, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4 });
  raw.deleteAttribute("uv");
  raw.translate(0, 0, -deep / 2);
  const smooth = toCreasedNormals(mergeVertices(raw, 1e-4), 0.62);
  return { geometry: smooth, wide: (w - edge * 2) / em, tall: (h - edge * 2) / em };
}

/** The word, rising out of the water, with itself in it. */
export function firstWord(word: string, family: string) {
  const { geometry, wide, tall } = solidWord(word, family);
  const group = new THREE.Group();
  const above = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const gold = new THREE.MeshPhysicalMaterial({ color: "#ffb84d", metalness: 1, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.15, clippingPlanes: [above] });
  const body = new THREE.Mesh(geometry, gold);
  const water = new THREE.MeshPhysicalMaterial({ color: "#ffb84d", metalness: 1, roughness: 0.35, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.BackSide, clippingPlanes: [new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)] });
  const moving = { uTime: { value: 0 } };
  water.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, moving);
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\ntransformed.x += (sin(position.y * 26.0 + uTime * 1.6) + sin(position.y * 47.0 - uTime * 2.3) * 0.5) * 0.007 * position.y;",
    );
  };
  const mirror = new THREE.Mesh(geometry, water);
  group.add(body, mirror);
  const big = 5.4 / tall;
  return {
    group,
    wide: wide * big,
    /** `up` is how far it has risen, from 0 to 1, and more takes it away over your head. */
    update(up: number, turn: number, time: number) {
      const y = 5.9 * (up - 1) + 0.12;
      body.scale.setScalar(big);
      body.position.y = y;
      mirror.scale.set(big, -big, big);
      mirror.position.y = -y;
      group.rotation.y = turn;
      moving.uTime.value = time;
    },
    theme(dark: boolean) {
      gold.color.set(dark ? "#ffcf80" : "#ffb045");
      gold.emissive.set("#a86a14");
      gold.emissiveIntensity = dark ? 0.32 : 0;
      water.color.copy(gold.color);
      water.opacity = dark ? 0.32 : 0.42;
    },
  };
}
