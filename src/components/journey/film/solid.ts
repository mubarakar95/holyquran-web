import * as THREE from "three";
import { some } from "./time";

const UP = new THREE.Vector3(0, 1, 0);
const [spot, way] = [new THREE.Vector3(), new THREE.Vector3()];

/** Faces, gathered for one draw. Each knows which building it belongs to. */
export class Solid {
  private at: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private colour: number[] = [];
  private id: number[] = [];
  /** Which building is being built, in what colour, and where it stands. */
  now = 0;
  tint = new THREE.Color("#fff");
  place = new THREE.Matrix4();

  corner(x: number, y: number, z: number, n: THREE.Vector3, u = 0, v = 0) {
    spot.set(x, y, z).applyMatrix4(this.place);
    way.copy(n).transformDirection(this.place);
    this.at.push(spot.x, spot.y, spot.z);
    this.normal.push(way.x, way.y, way.z);
    this.uv.push(u, v);
    this.colour.push(this.tint.r, this.tint.g, this.tint.b);
    this.id.push(this.now);
  }

  dye(colour: string | THREE.Color) {
    this.tint = new THREE.Color(colour);
    return this;
  }

  /** Takes in a shape made elsewhere, moved and turned. */
  add(shape: THREE.BufferGeometry, x = 0, y = 0, z = 0, turn = 0) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    const [at, normal, uv] = [g.attributes.position, g.attributes.normal, g.attributes.uv];
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const n = new THREE.Vector3();
    for (let i = 0; i < at.count; i++) {
      const [px, pz, nx, nz] = [at.getX(i), at.getZ(i), normal.getX(i), normal.getZ(i)];
      n.set(nx * c + nz * s, normal.getY(i), nz * c - nx * s);
      this.corner(x + px * c + pz * s, y + at.getY(i), z + pz * c - px * s, n, uv?.getX(i), uv?.getY(i));
    }
    g.dispose();
    shape.dispose();
    return this;
  }

  box(wide: number, high: number, deep: number, x = 0, y = 0, z = 0, turn = 0) {
    return this.add(new THREE.BoxGeometry(wide, high, deep).translate(0, high / 2, 0), x, y, z, turn);
  }

  /** Straight walls with n sides. A bay of the picture is `bay` wide and half as high again. */
  walls(cx: number, cz: number, n: number, below: number, above: number, y0: number, y1: number, turn = 0, bay = 0) {
    const n3 = new THREE.Vector3();
    const [high, skip] = [bay ? Math.max(1, Math.round((y1 - y0) / (bay * 1.4))) / 4 : 0, bay ? Math.floor(some(cx * 3 + cz + y0) * 4) / 4 : 0];
    for (let i = 0; i < n; i++) {
      const [a, b] = [turn + ((i - 0.5) / n) * Math.PI * 2, turn + ((i + 0.5) / n) * Math.PI * 2];
      const [sa, ca, sb, cb] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b)];
      const wide = bay ? Math.max(1, Math.round((Math.hypot(sa - sb, ca - cb) * below) / bay)) / 4 : 0;
      const u = skip + i * wide;
      n3.set(Math.sin((a + b) / 2), (below - above) / Math.max(0.01, y1 - y0), Math.cos((a + b) / 2)).normalize();
      const p = [[sa * below, y0, ca * below, u, 0], [sb * below, y0, cb * below, u + wide, 0], [sb * above, y1, cb * above, u + wide, high], [sa * above, y1, ca * above, u, high]];
      for (const k of [0, 1, 2, 0, 2, 3]) this.corner(cx + p[k][0], p[k][1], cz + p[k][2], n3, p[k][3], p[k][4]);
    }
    return this;
  }

  /** A flat top, or the ring of one. Its picture is laid on in units of the ground. */
  flat(cx: number, cz: number, n: number, inner: number, outer: number, y: number, turn = 0) {
    for (let i = 0; i < n; i++) {
      const [a, b] = [turn + ((i - 0.5) / n) * Math.PI * 2, turn + ((i + 0.5) / n) * Math.PI * 2];
      const p = [[Math.sin(a) * inner, Math.cos(a) * inner], [Math.sin(a) * outer, Math.cos(a) * outer], [Math.sin(b) * outer, Math.cos(b) * outer], [Math.sin(b) * inner, Math.cos(b) * inner]];
      for (const k of inner ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) this.corner(cx + p[k][0], y, cz + p[k][1], UP, (cx + p[k][0]) / 3, (cz + p[k][1]) / 3);
    }
    return this;
  }

  /** Walls with their top on: a step, a slab or a drum. */
  drum(cx: number, cz: number, n: number, r: number, y0: number, y1: number, turn = 0, above = r) {
    return this.walls(cx, cz, n, r, above, y0, y1, turn).flat(cx, cz, n, 0, above, y1, turn);
  }

  /** Part of a ring: its top, its two walls and its two ends. */
  arc(r0: number, r1: number, y0: number, y1: number, from: number, to: number, n: number) {
    const [out, back] = [new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < n; i++) {
      const [a, b] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n];
      const [sa, ca, sb, cb] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b)];
      for (const [s, c, r] of [[sa, ca, r0], [sa, ca, r1], [sb, cb, r1], [sa, ca, r0], [sb, cb, r1], [sb, cb, r0]]) this.corner(s * r, y1, c * r, UP, (s * r) / 3, (c * r) / 3);
      if (y1 === y0) continue;
      out.set(Math.sin((a + b) / 2), 0, Math.cos((a + b) / 2));
      back.copy(out).negate();
      for (const [s, c, y] of [[sa, ca, y0], [sb, cb, y0], [sb, cb, y1], [sa, ca, y0], [sb, cb, y1], [sa, ca, y1]]) this.corner(s * r1, y, c * r1, out);
      for (const [s, c, y] of [[sb, cb, y0], [sa, ca, y0], [sa, ca, y1], [sb, cb, y0], [sa, ca, y1], [sb, cb, y1]]) this.corner(s * r0, y, c * r0, back);
    }
    for (const [a, side] of [[from, -1], [to, 1]]) {
      const [s, c] = [Math.sin(a), Math.cos(a)];
      out.set(c * side, 0, -s * side);
      const [p, q] = side < 0 ? [r0, r1] : [r1, r0];
      for (const [r, y] of [[p, y0], [q, y0], [q, y1], [p, y0], [q, y1], [p, y1]]) this.corner(s * r, y, c * r, out);
    }
    return this;
  }

  /** Turned as on a wheel: how wide it is at each height. */
  turned(cx: number, cz: number, y: number, line: readonly (readonly [number, number])[], sides: number, wide: number, tall: number) {
    const slope = line.map((_, i) => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      return new THREE.Vector2((b[1] - a[1]) * tall, (a[0] - b[0]) * wide).normalize();
    });
    const put = (i: number, j: number) => {
      const a = (j / sides) * Math.PI * 2;
      this.corner(cx + Math.sin(a) * line[i][0] * wide, y + line[i][1] * tall, cz + Math.cos(a) * line[i][0] * wide, new THREE.Vector3(Math.sin(a) * slope[i].x, slope[i].y, Math.cos(a) * slope[i].x));
    };
    for (let i = 0; i < line.length - 1; i++)
      for (let j = 0; j < sides; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) put(i + a, j + b);
    return this;
  }

  /** A dome in lobes, like a peeled orange. */
  dome(cx: number, cz: number, y: number, wide: number, tall: number, lobes: number) {
    const g = new THREE.LatheGeometry(curved(DOME, 22).map(([x, h]) => new THREE.Vector2(Math.max(0.0005, x) * wide, h * tall)), lobes * 6);
    const at = g.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const a = Math.atan2(at.getX(i), at.getZ(i));
      const k = 0.93 + 0.1 * Math.abs(Math.sin((a * lobes) / 2)) ** 0.6;
      at.setXYZ(i, at.getX(i) * k, at.getY(i), at.getZ(i) * k);
    }
    g.computeVertexNormals();
    return this.add(g, cx, y, cz);
  }

  done() {
    const g = new THREE.BufferGeometry();
    for (const [name, list, size] of [["position", this.at, 3], ["normal", this.normal, 3], ["uv", this.uv, 2], ["color", this.colour, 3], ["aId", this.id, 1]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    return g;
  }
}

const DOME = [[1, 0], [1.07, 0.14], [1.08, 0.3], [1, 0.5], [0.84, 0.72], [0.6, 0.93], [0.35, 1.1], [0.16, 1.24], [0.05, 1.38], [0, 1.5]] as const;
export const FINIAL = [[0.05, 0], [0.05, 0.3], [0.16, 0.4], [0.16, 0.5], [0.04, 0.6], [0.1, 0.72], [0.02, 0.82], [0, 1.2]] as const;
export const PILLAR = [[1.5, 0], [1.5, 0.04], [1, 0.07], [0.86, 0.86], [1.5, 0.96], [1.6, 1]] as const;

const curved = (line: readonly (readonly [number, number])[], many: number) => new THREE.SplineCurve(line.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(many).map((p) => [p.x, p.y] as const);

/** The outline of an opening with a pointed head, standing on y. */
export function pointed(path: THREE.Path, x: number, y: number, wide: number, high: number) {
  const [half, spring] = [wide / 2, y + high - wide * 0.8];
  path.moveTo(x - half, y);
  path.lineTo(x - half, spring);
  path.bezierCurveTo(x - half, spring + wide * 0.42, x - half * 0.42, y + high - wide * 0.14, x, y + high);
  path.bezierCurveTo(x + half * 0.42, y + high - wide * 0.14, x + half, spring + wide * 0.42, x + half, spring);
  path.lineTo(x + half, y);
  path.closePath();
  return path;
}

type Door = readonly [x: number, wide: number, high: number, y?: number];

/** A wall with openings cut through it. It stands on y = 0 with its middle at z = 0. */
export function pierced(outline: readonly (readonly [number, number])[], doors: readonly Door[], deep: number) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  shape.holes.push(...doors.map(([x, wide, high, y = 0.05]) => pointed(new THREE.Path(), x, y, wide, high)));
  return new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -deep / 2);
}
export const oblong = (wide: number, high: number) => [[-wide / 2, 0], [wide / 2, 0], [wide / 2, high], [-wide / 2, high]] as const;

/** So many doors, evenly along a wall. */
export const doors = (many: number, wide: number, w: number, h: number): Door[] => Array.from({ length: many }, (_, i) => [((i + 0.5) / many - 0.5) * wide, w, h] as const);
