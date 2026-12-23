import { cross, sub, unit, type Vec } from "./maths";

/** Place, the way it faces, colour, and then which one it is and how much light it gives of its own. */
export const STRIDE = 11;

/** Triangles, gathered into one list so that a whole thing is drawn at once. */
export class Shape {
  points: number[] = [];

  corner(at: Vec, normal: Vec, colour: Vec, id = 0, glow = 0) {
    this.points.push(...at, ...normal, ...colour, id, glow);
  }

  /** Four corners in order, flat. */
  face(a: Vec, b: Vec, c: Vec, d: Vec, colour: Vec, id = 0, glow = 0) {
    const n = unit(cross(sub(b, a), sub(d, a)));
    for (const p of [a, b, c, a, c, d]) this.corner(p, n, colour, id, glow);
  }

  /** A hoop about the y axis, with a chamfer on every edge. */
  hoop(radius: number, wide: number, thick: number, colour: Vec, round = 160, glow = 0) {
    const c = Math.min(wide, thick) * 0.28;
    const [i, o, t] = [radius - wide, radius, thick / 2];
    const outline = [[o, -t + c], [o, t - c], [o - c, t], [i + c, t], [i, t - c], [i, -t + c], [i + c, -t], [o - c, -t]];
    for (let k = 0; k < outline.length; k++) {
      const [[r1, y1], [r2, y2]] = [outline[k], outline[(k + 1) % outline.length]];
      const l = Math.hypot(y2 - y1, r1 - r2);
      const [nr, ny] = [(y2 - y1) / l, (r1 - r2) / l];
      for (let s = 0; s < round; s++) {
        const [a, b] = [(s / round) * Math.PI * 2, ((s + 1) / round) * Math.PI * 2];
        const at = (r: number, y: number, w: number): Vec => [Math.sin(w) * r, y, Math.cos(w) * r];
        const out = (w: number): Vec => [Math.sin(w) * nr, ny, Math.cos(w) * nr];
        const [A, B, C, D] = [at(r1, y1, a), at(r1, y1, b), at(r2, y2, b), at(r2, y2, a)];
        for (const [p, w] of [[A, a], [B, b], [C, b], [A, a], [C, b], [D, a]] as [Vec, number][]) this.corner(p, out(w), colour, 0, glow);
      }
    }
  }

  /** A block standing out from the y axis at `angle`, from one radius to another. */
  spoke(angle: number, from: number, to: number, wide: number, thick: number, colour: Vec, id = 0, glow = 0) {
    const [s, c] = [Math.sin(angle), Math.cos(angle)];
    const at = (r: number, x: number, y: number): Vec => [s * r + c * x, y, c * r - s * x];
    const [w, t] = [wide / 2, thick / 2];
    const p = [from, to].map((r) => [at(r, -w, -t), at(r, w, -t), at(r, w, t), at(r, -w, t)]);
    for (let k = 0; k < 4; k++) this.face(p[0][k], p[0][(k + 1) % 4], p[1][(k + 1) % 4], p[1][k], colour, id, glow);
    this.face(p[1][0], p[1][1], p[1][2], p[1][3], colour, id, glow);
  }

  /** The eight-pointed star of the ornament, as a frame lying about the y axis. */
  star(radius: number, wide: number, thick: number, colour: Vec, turned = 0, at: Vec = [0, 0, 0], glow = 0, points = 8) {
    const inner = Math.cos((Math.PI * 2) / points) / Math.cos(Math.PI / points);
    const ring = (r: number, y: number) =>
      Array.from({ length: points * 2 }, (_, i): Vec => {
        const a = turned + (i / (points * 2)) * Math.PI * 2;
        const far = i % 2 ? r * inner : r;
        return [at[0] + Math.sin(a) * far, at[1] + y, at[2] + Math.cos(a) * far];
      });
    const c = Math.min(wide, thick) * 0.3;
    const [t, low] = [thick / 2, Math.max(0.0001, radius - wide)];
    const lines = [ring(radius, -t + c), ring(radius, t - c), ring(radius - c, t), ring(low + c, t), ring(low, t - c), ring(low, -t + c), ring(low + c, -t), ring(radius - c, -t)];
    for (let k = 0; k < lines.length; k++)
      for (let i = 0; i < points * 2; i++) {
        const j = (i + 1) % (points * 2);
        const [a, b] = [lines[k], lines[(k + 1) % lines.length]];
        this.face(a[i], a[j], b[j], b[i], colour, 0, glow);
      }
  }

  ball(radius: number, colour: Vec, glow = 0, round = 32) {
    const at = (i: number, j: number): Vec => {
      const [a, b] = [(i / round) * Math.PI, (j / round) * Math.PI * 2];
      return [Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b)];
    };
    for (let i = 0; i < round; i++)
      for (let j = 0; j < round; j++)
        for (const n of [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1)]) this.corner([n[0] * radius, n[1] * radius, n[2] * radius], n, colour, 0, glow);
  }
}
