import { camera, clamp, ease, project, times, type Mat, type Vec } from "./maths";
import type { Kiln } from "./kiln";
import type { Scene } from "./Stage";

const LEAF: [string, string] = [
  `layout(location=0) in vec2 aAt;
uniform mat4 uSee; uniform vec3 uPlace; uniform float uTurn, uBig, uBend; uniform vec2 uCell; out vec2 vOn; out float vLight;
void main() {
  // A leaf is never quite flat.
  float bend = uBend * aAt.x * aAt.x;
  vec3 q = vec3(aAt.x * 0.5 * 0.63, aAt.y * 0.5, bend * 0.16) * uBig;
  float c = cos(uTurn), s = sin(uTurn);
  vec3 p = vec3(c * q.x + s * q.z, q.y, -s * q.x + c * q.z) + uPlace;
  vOn = (uCell + vec2(aAt.x * 0.5 + 0.5, 0.5 + aAt.y * 0.5)) / vec2(6.0, 5.0);
  vLight = 0.82 + 0.18 * c - 0.25 * bend * s * sign(aAt.x);
  gl_Position = uSee * vec4(p, 1.0);
}`,
  `in vec2 vOn; in float vLight; out vec4 colour; uniform sampler2D uPages; uniform float uAlpha, uFar; uniform vec3 uAir;
void main() {
  vec3 c = texture(uPages, vOn, -0.6).rgb * vLight;
  colour = vec4(mix(c, uAir, uFar), 1.0) * uAlpha;
}`,
];

const sheet = (kiln: Kiln) =>
  kiln.once("leaf", () => {
    const points: number[] = [];
    for (let i = 0; i <= 12; i++) points.push(i / 6 - 1, 1, i / 6 - 1, -1);
    return kiln.buffer(points, [2]);
  });

/** A picture that is fetched the first time it is wanted. */
function picture(kiln: Kiln, src: string, ready: () => void) {
  const holder = kiln.once(src, () => {
    const holder: { texture?: WebGLTexture; image: HTMLImageElement } = { image: new Image() };
    holder.image.onload = ready;
    holder.image.src = src;
    return holder;
  });
  if (!holder.texture && holder.image.complete && holder.image.naturalWidth) holder.texture = kiln.texture(holder.image);
  return holder.texture;
}

export interface Leaves {
  /** The juz the open page is in, and how far the leaves have turned to it. */
  juz: number;
  at: number;
}

/** The first page of every juz, winding up around the open book. */
export const leaves: Scene<Leaves> = ({ kiln, gl, canvas, w, h, p, t, x, y, dark, state }) => {
  const pages = picture(kiln, `/landing/juzs-${dark ? "dark" : "light"}.webp`, () => canvas.dispatchEvent(new Event("redraw")));
  if (!pages) return;
  const wide = w / h;
  const book = canvas.parentElement!.querySelector<HTMLElement>(".opening-figure")!;
  const [box, own] = [book.getBoundingClientRect(), canvas.getBoundingClientRect()];
  const dx = ((box.left + box.width / 2 - own.left) / w) * 2 - 1;
  const dy = 1 - ((box.top + box.height / 2 - own.top) / h) * 2;
  const eye: Vec = [x * 0.5, 0.5 - y * 0.4, 6];
  const lens = camera(eye, [0, 0, 0], 0.62, wide);
  const see: Mat = times(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, dx, dy, 0, 1]), lens);
  // As tall as the book is, or nearly.
  const size = (box.height / h) * 3.84 * 0.66;
  const out = ease(0.08, 0.5, p);
  state.at += (state.juz - state.at) * 0.05;
  const round = size * 1.12 * out;
  const drift = t * 0.035 + p * 2.2;
  const list = Array.from({ length: 30 }, (_, i) => {
    const step = i + 1 - state.at;
    const a = Math.PI + step * 0.52 + drift;
    // It winds on without an end.
    const rise = ((((step * 0.52 + drift) / (Math.PI * 2)) * 0.95 + 1.24 + 24.8) % 2.48) - 1.24;
    return { i, a, place: [Math.sin(a) * round, rise * size * out, Math.cos(a) * round] as Vec, rise };
  }).sort((a, b) => a.place[2] - b.place[2]);
  // They fade before they come to the words beside the book.
  const words = canvas.parentElement!.querySelector<HTMLElement>(".words-side")!.getBoundingClientRect();
  const free = words.right < box.left ? words.right - own.left : -400;
  const mesh = sheet(kiln);
  gl.disable(gl.DEPTH_TEST);
  for (const { i, a, place, rise } of list) {
    const back = -Math.cos(a);
    const alpha = clamp((back + 0.28) * 2.6) * clamp((1.24 - Math.abs(rise)) * 5) * ease(0.02, 0.2, p) * clamp((project(see, place, w, h)[0] - free - size * h * 0.05) / 70);
    if (alpha <= 0.01) continue;
    kiln.use("leaf", LEAF, {
      uSee: see, uPlace: place, uTurn: a + Math.PI, uBig: size * 0.62, uBend: 0.55, uCell: [i % 6, 4 - Math.floor(i / 6)],
      uPages: pages, uAlpha: alpha, uFar: clamp(back * 0.34, 0.04, 0.34), uAir: dark ? [0.09, 0.08, 0.28] : [0.74, 0.76, 1],
    });
    kiln.draw(mesh, gl.TRIANGLE_STRIP);
  }
  gl.enable(gl.DEPTH_TEST);
};
