import type { Rgb } from "./aura";

/*
 * Draws light. Both programs are the Flutter app's shaders/sky.frag and
 * shaders/aura.frag. One hidden WebGL canvas serves every pane on the page,
 * since a browser allows only a few; each pane is then copied to its own.
 */

/** The slow clock that everything lit keeps time with. It runs only while something listens. */
export const ambient = {
  /** In seconds, and never at a dull start. */
  time: 8,
  /** The same for what is solid, which moves with every frame that is drawn. */
  moved: 8,
  listeners: new Set<() => void>(),
  /** Someone asked for motion on a device that otherwise holds it back. */
  asked: false,
  timer: undefined as ReturnType<typeof setInterval> | undefined,

  listen(tick: () => void) {
    this.listeners.add(tick);
    this.timer ??= setInterval(() => {
      if (document.hidden || !(this.asked || moves())) return;
      this.time += STEP / 1000;
      this.listeners.forEach((f) => f());
    }, STEP);
    return () => {
      this.listeners.delete(tick);
      if (this.listeners.size > 0) return;
      clearInterval(this.timer);
      this.timer = undefined;
    };
  },
};
const STEP = 33;

/** False on a device set to reduce motion. */
export const moves = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const GRAIN = `(fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5)`;
const HEAD = `
precision highp float;
uniform vec2 uSize;
uniform float uScale;
uniform float uTime;
vec2 at() { return vec2(gl_FragCoord.x / uScale, uSize.y - gl_FragCoord.y / uScale); }
`;

const FRAGMENTS = {
  // The page: four colours melting into each other, folded like silk.
  sky: `${HEAD}
uniform float uScroll;
uniform float uSilk;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;
uniform vec3 uD;
void main() {
  vec2 p = at();
  float tall = uSize.y / uSize.x;
  vec2 q = p / uSize.x;
  q.y += uScroll;
  float t = uTime * 0.11;
  q += 0.20 * vec2(sin(q.y * 2.1 + t * 1.7), sin(q.x * 2.6 - t * 1.3));
  q += 0.08 * vec2(sin(q.y * 4.6 - t * 2.1), sin(q.x * 3.9 + t * 1.6));
  vec2 a = q - vec2(0.05 + 0.14 * sin(t), 0.02);
  vec2 b = q - vec2(1.00, tall * 0.30 + 0.12 * cos(t * 1.2));
  vec2 c = q - vec2(0.04 + 0.12 * cos(t * 0.8), tall * 0.64);
  vec2 d = q - vec2(0.92, tall * 0.98 + 0.10 * sin(t * 1.4));
  float wa = exp(-dot(a, a) * 1.9) + 1e-5;
  float wb = exp(-dot(b, b) * 1.9) + 1e-5;
  float wc = exp(-dot(c, c) * 1.9) + 1e-5;
  float wd = exp(-dot(d, d) * 1.9) + 1e-5;
  vec3 col = (uA * wa + uB * wb + uC * wc + uD * wd) / (wa + wb + wc + wd);
  // Light along the folds.
  float fold = q.x * 1.3 + q.y * 0.8 + 0.30 * sin(q.y * 1.7 + t) + 0.12 * sin(q.x * 5.0 - t * 1.5);
  float ridge = 0.5 + 0.5 * sin(fold * 6.0);
  col += uSilk * (ridge * ridge * ridge - 0.25);
  // Grain, so that the gradient never bands.
  col += ${GRAIN} * 0.014;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`,

  // A pane of coloured glass with a light behind it. Something dark stands in
  // front of the light, so that it shows as a corona.
  aura: `${HEAD}
uniform vec2 uTouch;
uniform float uPress;
uniform vec4 uHeart;
uniform float uSpread;
uniform float uRadius;
uniform float uAlpha;
uniform float uDay;
uniform float uBevel;
uniform vec3 uEdge;
uniform vec3 uShift;
uniform vec3 uMid;
uniform vec3 uGlow;
uniform vec3 uCore;
float box(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec3 screen(vec3 under, vec3 light) { return 1.0 - (1.0 - under) * (1.0 - light); }
float bell(float x) { return exp(-x * x); }
void main() {
  vec2 p = at();
  vec2 uv = p / uSize;
  float t = uTime * 0.5;
  float way = uv.x * 0.45 + uv.y * 0.75 + 0.14 * sin(uv.y * 3.4 + t * 0.9) + 0.12 * sin(uv.x * 4.2 - t * 0.7);
  vec3 col = mix(uShift, uEdge, smoothstep(0.05, 0.85, way));
  // Daylight on the near corner.
  vec2 corner = (p - vec2(uSize.x * 0.1, 0.0)) / max(uSpread, 1.0);
  col = screen(col, vec3(0.42) * uDay * exp(-dot(corner, corner) * 2.4));
  if (uHeart.z > 0.0) {
    // The light leans to a finger.
    vec2 middle = uHeart.xy + clamp(uTouch - uHeart.xy, -uSpread * 0.6, uSpread * 0.6) * 0.30 * uPress;
    vec2 q = (p - middle) / uSpread;
    vec2 k = q + 0.017 * vec2(sin(q.y * 8.0 + t * 1.3) + 0.6 * sin(q.x * 11.0 - t),
                              sin(q.x * 7.0 - t * 1.1) + 0.6 * sin(q.y * 9.0 + t * 0.9));
    vec2 b = uHeart.zw / uSpread;
    float d = box(k, b, min(b.x, b.y) * 0.9) - 0.012 * sin(t * 1.3) - 0.05 * uPress;
    float away = max(d, 0.0);
    col = mix(col, uMid, 0.62 * exp(-away * 7.5));
    col = mix(col, uMid, 0.96 * (1.0 - smoothstep(0.04, 0.21, d)));
    // The corona, brighter on the side the light has come round to.
    float turn = atan(q.y / (b.y + 0.16), q.x / (b.x + 0.16));
    float side = 0.5 + 0.5 * cos(turn - t * 0.55 + 2.2);
    col = screen(col, uGlow * bell((d - 0.055) / 0.052) * (0.14 + 0.72 * side * side + 0.25 * uPress));
    float rays = 0.5 + 0.5 * sin(turn * 7.0 + 2.0 * sin(turn * 3.0 - t * 0.8) + t * 0.6);
    col = screen(col, uGlow * rays * 0.12 * bell((d - 0.16) / 0.10));
    col = mix(col, uCore, 1.0 - smoothstep(-0.085, 0.035, d));
  }
  // A sheen that crosses now and then.
  float across = uv.x + uv.y * 0.45;
  float sheen = mix(-0.8, 3.2, fract(uTime * 0.055 + uSize.x * 0.0013));
  col = screen(col, vec3(0.13) * uDay * bell((across - sheen) / 0.13));
  // The bevel: white where light falls on it, its own colour where it leaves.
  float inside = max(-box(p - uSize * 0.5, uSize * 0.5, min(uRadius, min(uSize.x, uSize.y) * 0.5)), 0.0);
  float lit = 1.0 - smoothstep(0.0, 1.1, uv.x * 0.5 + uv.y);
  col = screen(col, vec3(0.50) * uBevel * lit * exp(-inside / 5.0));
  col = mix(col, screen(uMid, uGlow * 0.45), 0.42 * uBevel * smoothstep(0.35, 1.0, uv.y * 0.75 + uv.x * 0.25) * exp(-inside / 9.0));
  col += ${GRAIN} * 0.026;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * uAlpha, uAlpha);
}`,
};

export type Program = keyof typeof FRAGMENTS;
export type Uniforms = Record<string, number | Rgb | [number, number] | [number, number, number, number]>;

type Lamp = { gl: WebGLRenderingContext; programs: Partial<Record<Program, WebGLProgram>> };
let lamp: Lamp | null | undefined;

function light(): Lamp | null {
  if (lamp !== undefined) return lamp;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false });
  if (!gl) return (lamp = null);
  // Lost for good or for a while: the next pane to be drawn starts afresh.
  canvas.addEventListener("webglcontextlost", () => (lamp = undefined));
  // One triangle that covers everything.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return (lamp = { gl, programs: {} });
}

function build({ gl, programs }: Lamp, name: Program): WebGLProgram | null {
  const known = programs[name];
  if (known) return known;
  const program = gl.createProgram();
  const add = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  };
  add(gl.VERTEX_SHADER, "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }");
  add(gl.FRAGMENT_SHADER, FRAGMENTS[name]);
  gl.bindAttribLocation(program, 0, "p");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  return (programs[name] = program);
}

/**
 * Draws `name` over the whole of `canvas`, `width` by `height` in CSS pixels.
 * False where it can't; what is behind the canvas then has to do.
 */
export function paint(
  name: Program,
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  scale: number,
  uniforms: Uniforms,
): boolean {
  const lamp = light();
  const program = lamp && build(lamp, name);
  const to = canvas.getContext("2d");
  if (!lamp || !program || !to) return false;
  const { gl } = lamp;
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  if (gl.canvas.width < w) gl.canvas.width = w;
  if (gl.canvas.height < h) gl.canvas.height = h;
  gl.viewport(0, 0, w, h);
  gl.useProgram(program);
  const all: Uniforms = { uSize: [width, height], uScale: scale, uTime: ambient.time, uDay: 1, uBevel: 1, ...uniforms };
  for (const [key, value] of Object.entries(all)) {
    const at = gl.getUniformLocation(program, key);
    if (typeof value === "number") gl.uniform1f(at, value);
    else if (value.length === 2) gl.uniform2fv(at, value);
    else if (value.length === 3) gl.uniform3fv(at, value);
    else gl.uniform4fv(at, value);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  to.globalCompositeOperation = "copy";
  to.drawImage(gl.canvas, 0, gl.canvas.height - h, w, h, 0, 0, w, h);
  return true;
}
