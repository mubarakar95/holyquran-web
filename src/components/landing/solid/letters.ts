import { camera, ease, project, unit, type Mat, type Vec } from "./maths";
import { hour, LIGHT } from "./kiln";
import type { Scene } from "./Stage";

const LAYERS = 30;
const VERTEX = `
uniform mat4 uSee; uniform vec4 uBox; uniform float uDeep, uX, uLift, uShade; uniform vec3 uSun; out vec2 vOn; out vec3 vAt; out float vLayer;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vOn = q; vLayer = float(gl_InstanceID) / ${(LAYERS - 1).toFixed(1)};
  vec3 p = vec3(uX + mix(uBox.x, uBox.z, q.x), mix(uBox.y, uBox.w, q.y) + uLift, (vLayer - 1.0) * uDeep);
  // The shadow is the word laid out on the sand, away from the sun.
  if (uShade > 0.5) p = vec3(p.x - uSun.x / uSun.y * p.y, 0.0, -uSun.z / uSun.y * p.y);
  vAt = p;
  gl_Position = uSee * vec4(p, 1.0);
}`;
const WORD: [string, string] = [
  VERTEX,
  `${LIGHT}
in vec2 vOn; in vec3 vAt; in float vLayer; out vec4 colour; uniform sampler2D uWord; uniform vec3 uColour; uniform float uGlow, uAlpha;
void main() {
  float a = texture(uWord, vOn).a, edge = fwidth(a) * 0.75 + 0.02;
  float in_ = smoothstep(0.5 - edge, 0.5 + edge, a);
  if (in_ < 0.004) discard;
  vec2 d = 2.5 / vec2(textureSize(uWord, 0));
  vec2 g = vec2(textureLod(uWord, vOn + vec2(d.x, 0.0), 2.0).a - textureLod(uWord, vOn - vec2(d.x, 0.0), 2.0).a,
                textureLod(uWord, vOn + vec2(0.0, d.y), 2.0).a - textureLod(uWord, vOn - vec2(0.0, d.y), 2.0).a);
  float front = step(0.99, vLayer);
  vec3 n = normalize(vec3(-g * mix(8.0, 1.7, front), mix(0.25, 1.0, front)));
  vec3 c = lit(uColour, n, vAt, 0.82, 0.32) * mix(0.35 + 0.35 * vLayer, 1.0, front) + uColour * uGlow * mix(0.35, 0.6, front);
  colour = vec4(film(c), 1.0) * in_ * uAlpha;
}`,
];
const SHADE: [string, string] = [
  VERTEX,
  `in vec2 vOn; out vec4 colour; uniform sampler2D uWord; uniform vec4 uInk; uniform float uAlpha;
void main() {
  float a = textureLod(uWord, vOn, 1.5 + vOn.y * 3.0).a;
  colour = vec4(uInk.rgb, 1.0) * a * uInk.a * uAlpha * (1.0 - vOn.y * 0.55);
}`,
];

/** A word drawn once in the page's own lettering, and its box in ems from where its line starts. */
export interface Cut { source: HTMLCanvasElement; box: [number, number, number, number]; wide: number }

export function cut(word: string, family: string): Cut {
  const em = 300;
  const edge = 44;
  const source = document.createElement("canvas");
  const pen = source.getContext("2d")!;
  const set = () => {
    pen.font = `${em}px ${family}`;
    pen.direction = "rtl";
    pen.textAlign = "left";
    pen.textBaseline = "alphabetic";
  };
  set();
  const m = pen.measureText(word);
  const [l, r, up, down] = [m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent];
  source.width = Math.ceil(l + r) + edge * 2;
  source.height = Math.ceil(up + down) + edge * 2;
  set();
  pen.fillText(word, l + edge, up + edge);
  return { source, box: [(-l - edge) / em, (-down - edge) / em, (r + edge) / em, (up + edge) / em], wide: m.width / em };
}

export interface Letters {
  words: Cut[];
  on: number;
  lifts: number[];
  /** Laid over each word, to be pressed. */
  buttons: (HTMLElement | null)[];
}

/** An ayah standing in the sand, in letters that throw their shadow. */
export const letters: Scene<Letters> = ({ kiln, gl, w, h, p, t, x, y, dark, state }) => {
  const { words, on, lifts, buttons } = state;
  if (!words.length) return;
  const wide = w / h;
  const space = 0.24;
  const total = words.reduce((sum, { wide }) => sum + wide, 0) + space * (words.length - 1);
  const low = Math.min(...words.map(({ box }) => box[1])) + 0.15;
  const angle = 0.6;
  // Far enough off for the whole ayah, and going round it as the page goes by.
  const far = Math.max((total * 0.62) / Math.tan(angle / 2) / wide, 2.1 / Math.tan(angle / 2) / 1.45);
  const round = (0.5 - p) * 1.15 + x * 0.16;
  const eye: Vec = [Math.sin(round) * far, 1.15 - y * 0.25, Math.cos(round) * far];
  const see: Mat = camera(eye, [0, 0.78, 0], angle, wide);
  const sun = unit([0.55, 0.62, -0.5]);
  const values = { uSee: see, uEye: eye, ...hour(dark), uGround: dark ? [0.1, 0.04, 0.12] : [0.95, 0.4, 0.22], uDeep: 0.2, uShade: 0 };
  let edge = total / 2;
  const places = words.map(({ wide }) => {
    edge -= wide;
    const at = edge;
    edge -= space;
    return at;
  });
  gl.disable(gl.DEPTH_TEST);
  gl.bindVertexArray(kiln.once("nothing", () => gl.createVertexArray()));
  // The far ones first, whichever side is nearer.
  const order = words.map((_, i) => i).sort((a, b) => (places[a] - places[b]) * Math.sign(eye[0] || 1));
  for (const shade of [true, false])
    for (const i of order) {
      const { source, box } = words[i];
      lifts[i] += ((i === on ? 1 : 0) - lifts[i]) * 0.09;
      const rise = ease(0.08 + i * 0.03, 0.3 + i * 0.03, p);
      const own = {
        ...values, uWord: kiln.once(source, () => kiln.texture(source)), uBox: box, uX: places[i],
        uLift: -low + lifts[i] * (0.16 + 0.02 * Math.sin(t * 1.6)) - (1 - rise) * 0.7, uAlpha: rise,
      };
      if (shade) {
        kiln.use("shade", SHADE, { ...own, uSun: sun, uShade: 1, uInk: dark ? [0.02, 0, 0.05, 0.6] : [0.42, 0.08, 0.16, 0.42] });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else {
        const gold: Vec = [1, 0.7, 0.26];
        const plum: Vec = dark ? [0.92, 0.74, 0.95] : [0.42, 0.1, 0.24];
        const k = lifts[i];
        kiln.use("word", WORD, { ...own, uSun: unit([0.35, 0.6, 0.75]), uColour: plum.map((c, j) => c + (gold[j] - c) * k), uGlow: dark ? 0.75 + k * 0.25 : k * 0.55 });
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, LAYERS);
        const corners = [[0, 1], [2, 1], [0, 3], [2, 3]].map(([a, b]) => project(see, [places[i] + box[a], box[b] - low, 0], w, h));
        const [xs, ys] = [corners.map((c) => c[0]), corners.map((c) => c[1])];
        const button = buttons[i];
        if (button) button.style.cssText = `left:${Math.min(...xs)}px;top:${Math.min(...ys)}px;width:${Math.max(...xs) - Math.min(...xs)}px;height:${Math.max(...ys) - Math.min(...ys)}px`;
      }
    }
  gl.enable(gl.DEPTH_TEST);
};
