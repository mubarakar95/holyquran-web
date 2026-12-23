/** Matrices are 16 numbers, a column at a time, as WebGL takes them. */
export type Mat = Float32Array;
export type Vec = [number, number, number];

export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Vec): Vec => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const between = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (n: number, low = 0, high = 1) => Math.min(high, Math.max(low, n));
/** How far `n` has come from `from` to `to`, gently at both ends. */
export const ease = (from: number, to: number, n: number) => {
  const t = clamp((n - from) / (to - from));
  return t * t * (3 - 2 * t);
};

export function times(...all: Mat[]): Mat {
  return all.reduce((a, b) => {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return out;
  });
}
export const move = (x: number, y: number, z: number): Mat => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
export const grow = (x: number, y = x, z = x): Mat => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
export function turn(axis: "x" | "y" | "z", angle: number): Mat {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  if (axis === "x") return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
  if (axis === "y") return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

/** What a camera at `eye` that looks to `at` sees, `angle` from top to bottom. */
export function camera(eye: Vec, at: Vec, angle: number, wide: number, up: Vec = [0, 1, 0]): Mat {
  const z = unit(sub(eye, at));
  const x = unit(cross(up, z));
  const y = cross(z, x);
  const dot = (a: Vec) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
  const view = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, dot(x), dot(y), dot(z), 1]);
  const f = 1 / Math.tan(angle / 2);
  const [near, far] = [0.05, 60];
  const lens = new Float32Array([f / wide, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
  return times(lens, view);
}

/** Where a point falls on a picture of `w` by `h`, from its top left. */
export function project(m: Mat, [x, y, z]: Vec, w: number, h: number): [x: number, y: number, depth: number] {
  const depth = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / depth * 0.5 + 0.5) * w, (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / depth * 0.5) * h, depth];
}
