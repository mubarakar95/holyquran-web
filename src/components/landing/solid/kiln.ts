import type { Mat, Vec } from "./maths";
import { Shape, STRIDE } from "./shapes";

/*
 * Draws solid things. As in lib/light.ts, one hidden WebGL canvas serves every
 * scene on the page, and each picture is copied to the scene's own canvas.
 */

export type Value = number | readonly number[] | Mat | WebGLTexture;
export interface Buffer { vao: WebGLVertexArrayObject; count: number }

/** Light that falls on everything: a sun, and the sky and ground around it. */
export const LIGHT = `
uniform vec3 uEye, uSun, uSunlight, uHigh, uLow, uGround;
vec3 around(vec3 d, float rough) {
  vec3 c = mix(uGround, uLow, smoothstep(-0.2 - rough * 0.4, 0.06 + rough * 0.4, d.y));
  c = mix(c, uHigh, smoothstep(0.02, 0.95, d.y));
  float s = max(dot(d, uSun), 0.0);
  return c + uSunlight * (pow(s, mix(260.0, 12.0, rough)) * mix(7.0, 0.8, rough) + pow(s, 5.0) * 0.4);
}
vec3 lit(vec3 base, vec3 n, vec3 p, float metal, float rough) {
  vec3 v = normalize(uEye - p);
  if (dot(n, v) < 0.0) n = -n;
  vec3 r = reflect(-v, n);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 shine = around(r, rough) * mix(mix(vec3(0.05), base, metal), vec3(1.0), rim * 0.55);
  vec3 body = base * (1.0 - metal) * (around(n, 1.0) * 0.7 + uSunlight * max(dot(n, uSun), 0.0) * 0.7);
  return body + shine;
}
vec3 film(vec3 c) { return clamp((c * (1.0 + c * 0.12)) / (1.0 + c * 0.38), 0.0, 1.0); }
`;
const HEAD = "#version 300 es\nprecision highp float;\n";
export const IN = `
layout(location=0) in vec3 aAt;
layout(location=1) in vec3 aFace;
layout(location=2) in vec3 aColour;
layout(location=3) in vec2 aOwn;
`;

const SOLID: [string, string] = [
  `${IN}
uniform mat4 uSee, uPut;
out vec3 vAt, vFace, vColour; out float vGlow;
void main() {
  vec4 p = uPut * vec4(aAt, 1.0);
  vAt = p.xyz; vFace = mat3(uPut) * aFace; vColour = aColour; vGlow = aOwn.y;
  gl_Position = uSee * p;
}`,
  `${LIGHT}
in vec3 vAt, vFace, vColour; in float vGlow; out vec4 colour;
uniform float uMetal, uRough, uAlpha, uFar;
uniform vec3 uHaze;
void main() {
  vec3 c = lit(vColour, normalize(vFace), vAt, uMetal * (1.0 - min(vGlow, 1.0)), uRough) + vColour * vGlow;
  // What is far off takes the colour of the air.
  colour = vec4(mix(film(c), uHaze, uFar), 1.0) * uAlpha;
}`,
];

/** A soft light in the air, which always faces the camera. */
const GLOW: [string, string] = [
  `uniform mat4 uSee; uniform vec3 uAt; uniform float uBig, uWide; out vec2 vAt;
void main() {
  vAt = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  float zoom = length(vec3(uSee[0].y, uSee[1].y, uSee[2].y));
  gl_Position = uSee * vec4(uAt, 1.0) + vec4(vAt.x / uWide, vAt.y, 0.0, 0.0) * uBig * zoom;
}`,
  `in vec2 vAt; out vec4 colour; uniform vec3 uColour; uniform float uStrong, uSharp;
void main() {
  float d = max(0.0, 1.0 - length(vAt));
  colour = vec4(uColour, 0.8) * min(1.0, pow(d, uSharp) * uStrong);
}`,
];

export class Kiln {
  private programs = new Map<string, { program: WebGLProgram; places: Map<string, WebGLUniformLocation | null> }>();
  private kept = new Map<unknown, unknown>();
  lost = false;

  constructor(readonly gl: WebGL2RenderingContext) {
    gl.canvas.addEventListener("webglcontextlost", () => (this.lost = true));
  }

  /** Makes a thing the first time it is asked for. */
  once<T>(name: unknown, make: () => T): T {
    if (!this.kept.has(name)) this.kept.set(name, make());
    return this.kept.get(name) as T;
  }

  /** Takes up a program and fills in what it needs. */
  use(name: string, [vertex, fragment]: [string, string], values: Record<string, Value>) {
    const { gl } = this;
    let known = this.programs.get(name);
    if (!known) {
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, HEAD + source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${name}: ${gl.getShaderInfoLog(shader)}`);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      this.programs.set(name, (known = { program, places: new Map() }));
    }
    gl.useProgram(known.program);
    let unit = 0;
    for (const [key, value] of Object.entries(values)) {
      if (!known.places.has(key)) known.places.set(key, gl.getUniformLocation(known.program, key));
      const at = known.places.get(key)!;
      if (typeof value === "number") gl.uniform1f(at, value);
      else if (value instanceof WebGLTexture) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value);
        gl.uniform1i(at, unit++);
      } else {
        const list = value as ArrayLike<number> & Iterable<number>;
        if (list.length === 16) gl.uniformMatrix4fv(at, false, list as Float32Array);
        else if (list.length === 4) gl.uniform4fv(at, list as Float32Array);
        else if (list.length === 3) gl.uniform3fv(at, list as Float32Array);
        else gl.uniform2fv(at, list as Float32Array);
      }
    }
  }

  /** Hands over numbers, of which each of `parts` in turn goes to the next input. */
  buffer(numbers: number[] | Float32Array, parts: number[]): Buffer {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, numbers instanceof Float32Array ? numbers : new Float32Array(numbers), gl.STATIC_DRAW);
    const stride = parts.reduce((a, b) => a + b);
    let offset = 0;
    parts.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, offset * 4);
      offset += size;
    });
    gl.bindVertexArray(null);
    return { vao, count: numbers.length / stride };
  }

  shape(name: string, make: (shape: Shape) => void): Buffer {
    return this.once(name, () => {
      const shape = new Shape();
      make(shape);
      return this.buffer(shape.points, [3, 3, 3, STRIDE - 9]);
    });
  }

  draw({ vao, count }: Buffer, how: number = this.gl.TRIANGLES) {
    this.gl.bindVertexArray(vao);
    this.gl.drawArrays(how, 0, count);
  }

  solid(buffer: Buffer, values: Record<string, Value>) {
    this.use("solid", SOLID, { uMetal: 1, uRough: 0.25, uAlpha: 1, uFar: 0, uHaze: [1, 1, 1], ...values });
    this.draw(buffer);
  }

  glow(see: Mat, at: Vec, big: number, colour: Vec, strong: number, wide: number, sharp = 2.4) {
    const { gl } = this;
    this.use("glow", GLOW, { uSee: see, uAt: at, uBig: big, uColour: colour, uStrong: strong, uWide: wide, uSharp: sharp });
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.once("nothing", () => gl.createVertexArray()));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.DEPTH_TEST);
  }

  texture(source: TexImageSource): WebGLTexture {
    const { gl } = this;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return texture;
  }
}

/** The light of the hour: dawn on a light page, and the moon on a dark one. */
export const hour = (dark: boolean) =>
  dark
    ? { uSunlight: [0.62, 0.66, 1.1], uHigh: [0.13, 0.11, 0.34], uLow: [0.46, 0.38, 0.86], uGround: [0.14, 0.09, 0.3] }
    : { uSunlight: [1.25, 0.86, 0.5], uHigh: [0.68, 0.62, 1.05], uLow: [1.05, 0.78, 0.78], uGround: [0.3, 0.1, 0.24] };

let kiln: Kiln | null | undefined;

/** Null where a browser has no WebGL 2. The page then has to do without. */
export function fire(): Kiln | null {
  if (kiln && !kiln.lost) return kiln;
  if (kiln === null) return null;
  const gl = document.createElement("canvas").getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  return (kiln = gl ? new Kiln(gl) : null);
}
