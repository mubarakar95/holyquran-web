import * as THREE from "three";

/** What is done to a picture after it is drawn, all of it set anew for every moment. */
export interface Lens {
  /** How far off things are sharp, and how soft the rest goes. */
  focus: number;
  soft: number;
  bloom: number;
  /** From how bright on things shine. */
  from: number;
  /** Shafts of light, and where in the window they come from, from 0 to 1. */
  rays: number;
  sun: [number, number];
  tint: THREE.Color;
  bright: number;
  /** How much colour is left. */
  colour: number;
  vignette: number;
  grain: number;
  /** One colour over all of it, which comes on evenly or, where it is sandy, grain by grain. */
  over: THREE.Color;
  covered: number;
  sandy: number;
  /** Breath on the glass of the way in. */
  fog: number;
}

const FULL = /* glsl */ `varying vec2 vOn; void main() { vOn = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const HALF = /* glsl */ `
uniform sampler2D tMain, tDepth; uniform vec2 uDot, uNear; uniform float uFocus, uSoft; varying vec2 vOn;
float away(vec2 at) { float z = texture2D(tDepth, at).r; return uNear.x * uNear.y / (uNear.y - z * (uNear.y - uNear.x)); }
void main() {
  vec3 sum = vec3(0.0); float all = 0.0, most = -1.0, near = 1.0;
  for (int i = 0; i < 4; i++) {
    vec2 at = vOn + vec2(i < 2 ? -0.5 : 0.5, i == 1 || i == 2 ? 0.5 : -0.5) * uDot;
    vec3 c = min(texture2D(tMain, at).rgb, vec3(24.0)); float k = 1.0 / (1.0 + max(c.r, max(c.g, c.b)) * 0.25);
    float z = away(at), soft = clamp((z - uFocus) / z * uSoft, -1.0, 1.0);
    sum += c * k; all += k; most = max(most, soft); near = min(near, soft);
  }
  gl_FragColor = vec4(sum / all, near < -0.02 ? near : most);
}`;

// Every dot takes in the light of the ones round it that are soft enough to reach it.
const BOKEH = /* glsl */ `
uniform sampler2D tHalf; uniform vec2 uReach; uniform float uTime; varying vec2 vOn;
void main() {
  vec4 mid = texture2D(tHalf, vOn); float own = abs(mid.a), near = 0.0;
  vec3 sum = mid.rgb; float all = 1.0;
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
  for (int i = 0; i < TAPS; i++) {
    float far = sqrt((float(i) + 0.5) / float(TAPS)), a = float(i) * 2.3999632 + turn;
    vec4 s = texture2D(tHalf, vOn + vec2(cos(a), sin(a)) * far * uReach);
    float reach = abs(s.a); if (s.a > mid.a) reach = min(reach, own * 1.6);
    float k = smoothstep(far - 0.16, far + 0.16, reach);
    sum += mix(sum / all, s.rgb, k); all += 1.0;
    if (s.a < -0.03) near += k;
  }
  gl_FragColor = vec4(sum / all, max(own, clamp(near / float(TAPS) * 2.6, 0.0, 1.0)));
}`;

const DOWN = /* glsl */ `
uniform sampler2D tFrom; uniform vec2 uDot; uniform float uFrom; varying vec2 vOn;
vec3 at(vec2 o) { vec3 c = texture2D(tFrom, vOn + o * uDot).rgb; float l = max(c.r, max(c.g, c.b)); return c * (uFrom > 0.0 ? smoothstep(uFrom, uFrom * 2.2, l) : 1.0); }
void main() { gl_FragColor = vec4(at(vec2(0.0)) * 0.25 + (at(vec2(-1.0, -1.0)) + at(vec2(1.0, -1.0)) + at(vec2(-1.0, 1.0)) + at(vec2(1.0, 1.0))) * 0.1875, 1.0); }`;

const UP = /* glsl */ `
uniform sampler2D tFrom, tOwn; uniform vec2 uDot; varying vec2 vOn;
vec3 at(vec2 o) { return texture2D(tFrom, vOn + o * uDot).rgb; }
void main() {
  vec3 wide = (at(vec2(-1.0, 0.0)) + at(vec2(1.0, 0.0)) + at(vec2(0.0, -1.0)) + at(vec2(0.0, 1.0))) / 6.0 + (at(vec2(-0.7, -0.7)) + at(vec2(0.7, -0.7)) + at(vec2(-0.7, 0.7)) + at(vec2(0.7, 0.7))) / 12.0;
  gl_FragColor = vec4(mix(texture2D(tOwn, vOn).rgb, wide, 0.6), 1.0);
}`;

const RAYS = /* glsl */ `
uniform sampler2D tFrom; uniform vec2 uSun; varying vec2 vOn;
void main() {
  vec2 to = (uSun - vOn) * 0.9 / 28.0, at = vOn + to * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 sum = vec3(0.0); float k = 1.0;
  for (int i = 0; i < 28; i++) { sum += texture2D(tFrom, at).rgb * k; k *= 0.955; at += to; }
  gl_FragColor = vec4(sum / 15.0, 1.0);
}`;

const LAST = /* glsl */ `
uniform sampler2D tMain, tBokeh, tBloom, tRays, tGrain, tWipe;
uniform vec3 uTint, uOver; uniform vec2 uWide, uDot;
uniform float uBloom, uRays, uBright, uColour, uVignette, uGrain, uCovered, uSandy, uFog, uTime, uFogTint;
varying vec2 vOn;
float some(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 neutral(vec3 c) {
  float x = min(c.r, min(c.g, c.b)), o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o;
  float p = max(c.r, max(c.g, c.b)); if (p < 0.76) return c;
  float d = 0.24, n = 1.0 - d * d / (p + d - 0.76); c *= n / p;
  return mix(c, vec3(n), 1.0 - 1.0 / (0.15 * (p - n) + 1.0));
}
vec3 look(vec2 at, vec2 off) {
  vec4 soft = texture2D(tBokeh, at);
  vec3 sharp = vec3(texture2D(tMain, at + off).r, texture2D(tMain, at).g, texture2D(tMain, at - off).b);
  return mix(sharp, soft.rgb, smoothstep(0.02, 0.14, soft.a));
}
// Smoothed, for the grain of them not to show.
vec3 raysAt(vec2 p) { vec2 o = uDot * 3.2; return (texture2D(tRays, p + o * vec2(1.0, 0.4)).rgb + texture2D(tRays, p + o * vec2(-0.4, 1.0)).rgb + texture2D(tRays, p + o * vec2(-1.0, -0.4)).rgb + texture2D(tRays, p + o * vec2(0.4, -1.0)).rgb) * 0.25; }
void main() {
  vec2 mid = vOn - 0.5, at = vOn; float edge = dot(mid * vec2(min(1.0, uWide.x), 1.0), mid);
  vec3 c; float clear = 1.0, rim = 0.0;
  if (uFog > 0.001) {
    vec2 g = vOn * uWide;
    vec4 a = texture2D(tGrain, g * 1.7), b = texture2D(tGrain, g * 6.0), d = texture2D(tGrain, g * 15.0);
    vec4 w = texture2D(tWipe, vOn); clear = 1.0 - (1.0 - w.r) * uFog;
    float e = 0.004;
    vec2 lean = vec2(texture2D(tWipe, vOn + vec2(e, 0.0)).r - texture2D(tWipe, vOn - vec2(e, 0.0)).r, texture2D(tWipe, vOn + vec2(0.0, e)).r - texture2D(tWipe, vOn - vec2(0.0, e)).r);
    vec2 bent = ((a.gb - 0.5) * 0.05 + (b.gb - 0.5) * 0.035 + (d.gb - 0.5) * 0.02) * (1.0 - clear) - lean * 0.05 * uFog;
    at += bent;
    vec3 far = texture2D(tBloom, at).rgb;
    c = mix(mix(far, look(at, vec2(0.0)), 0.22) + uFogTint * (0.02 + 0.13 * smoothstep(0.35, 0.75, a.r)) + (d.a - 0.5) * 0.05, look(at, vec2(0.0)), clear);
    c += vec3(1.0, 0.96, 0.9) * max(0.0, dot(lean, vec2(-0.5, 0.8))) * 0.4 * uFog;
  } else c = look(at, mid * edge * 0.006);
  c += texture2D(tBloom, at).rgb * uBloom * clear + raysAt(at) * uRays * clear;
  c *= uBright; float grey = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(grey), c, uColour) * uTint;
  c *= 1.0 - smoothstep(0.12, 0.72, edge) * uVignette;
  if (uCovered > 0.0) {
    float n = texture2D(tGrain, vOn * uWide * 0.9 + vec2(0.0, uTime * 0.02)).r * 0.55 + texture2D(tGrain, vOn * uWide * 7.0).a * 0.3 + some(floor(vOn * uWide * 420.0)) * 0.3;
    float lay = mix(uCovered, smoothstep(n - 0.05, n + 0.05, uCovered * 1.2 - 0.05), uSandy);
    vec3 over = uOver * mix(1.0, 0.72 + n * 0.56, uSandy);
    c = mix(c, over, lay);
    // The grains at the edge of it are the brightest.
    c += uOver * 1.6 * uSandy * lay * (1.0 - lay) * 4.0 * 0.4;
  }
  c = neutral(max(c, 0.0));
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (some(vOn * 911.0 + fract(uTime) * 7.0) - 0.5) * uGrain;
  gl_FragColor = vec4(c, 1.0);
}`;

/** Draws a scene as a lens would see it: soft before and behind, with light that spills. */
export function stage(renderer: THREE.WebGLRenderer, small: boolean, grain: THREE.Texture) {
  const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  const main = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: small ? 2 : 4, depthTexture: depth });
  const target = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const [half, bokeh, rays] = [target(), target(), target()];
  const [down, up] = [Array.from({ length: 5 }, target), Array.from({ length: 4 }, target)];
  const wipe = document.createElement("canvas");
  wipe.width = wipe.height = 384;
  const pen = wipe.getContext("2d")!;
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 384, 384);
  const wiped = new THREE.CanvasTexture(wipe);

  const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines = {}) =>
    new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
  const v2 = () => ({ value: new THREE.Vector2() });
  const no = { value: null as THREE.Texture | null };
  const passes = {
    half: pass(HALF, { tMain: { value: main.texture }, tDepth: { value: depth }, uDot: v2(), uNear: v2(), uFocus: { value: 5 }, uSoft: { value: 0 } }),
    bokeh: pass(BOKEH, { tHalf: { value: half.texture }, uReach: v2(), uTime: { value: 0 } }, { TAPS: small ? 18 : 34 }),
    down: pass(DOWN, { tFrom: { ...no }, uDot: v2(), uFrom: { value: 0 } }),
    up: pass(UP, { tFrom: { ...no }, tOwn: { ...no }, uDot: v2() }),
    rays: pass(RAYS, { tFrom: { value: down[0].texture }, uSun: v2() }),
    last: pass(LAST, {
      tMain: { value: main.texture }, tBokeh: { value: bokeh.texture }, tBloom: { value: up[0].texture }, tRays: { value: rays.texture }, tGrain: { value: grain }, tWipe: { value: wiped },
      uTint: { value: new THREE.Color() }, uOver: { value: new THREE.Color() }, uWide: v2(), uDot: v2(), uFogTint: { value: 1 },
      uBloom: { value: 0 }, uRays: { value: 0 }, uBright: { value: 1 }, uColour: { value: 1 }, uVignette: { value: 0 }, uGrain: { value: 0 }, uCovered: { value: 0 }, uSandy: { value: 0 }, uFog: { value: 0 }, uTime: { value: 0 },
    }),
  };
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), passes.half);
  screen.frustumCulled = false;
  const flat = new THREE.Camera();
  const lay = (material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => {
    screen.material = material;
    renderer.setRenderTarget(to);
    renderer.render(screen, flat);
  };

  const lens: Lens = { focus: 5, soft: 0, bloom: 0.3, from: 1, rays: 0, sun: [0.5, 0.6], tint: new THREE.Color(1, 1, 1), bright: 1, colour: 1, vignette: 0.3, grain: 0.03, over: new THREE.Color(1, 1, 1), covered: 0, sandy: 0, fog: 0 };
  return {
    lens,
    main,
    size(w: number, h: number) {
      main.setSize(w, h);
      const by = (t: THREE.WebGLRenderTarget, n: number) => t.setSize(Math.max(2, Math.round(w / n)), Math.max(2, Math.round(h / n)));
      by(half, 2);
      by(bokeh, 2);
      by(rays, 4);
      down.forEach((t, i) => by(t, 4 * 2 ** i));
      up.forEach((t, i) => by(t, 4 * 2 ** i));
      (passes.last.uniforms.uWide.value as THREE.Vector2).set(w / h, 1);
      (passes.last.uniforms.uDot.value as THREE.Vector2).set(2 / w, 2 / h);
    },
    /** A finger on the misted glass, from one place to the next, both from 0 to 1. */
    wipe(x0: number, y0: number, x1: number, y1: number, wide: number, tall: number) {
      pen.save();
      pen.lineCap = "round";
      pen.strokeStyle = "#fff";
      // The glass is as wide as the window, so its strokes are stretched back to be round.
      pen.scale(384, 384);
      const r = 0.05;
      for (let i = 0; i < 6; i++) {
        pen.globalAlpha = 0.22;
        for (let k = 0; k <= 4; k++) {
          const [x, y] = [x0 + ((x1 - x0) * k) / 4, y0 + ((y1 - y0) * k) / 4];
          pen.beginPath();
          pen.ellipse(x, y, (r * (1 - i * 0.13) * tall) / wide, r * (1 - i * 0.13), 0, 0, 7);
          pen.fillStyle = "#fff";
          pen.fill();
        }
      }
      pen.restore();
      wiped.needsUpdate = true;
    },
    /** The mist comes back, slowly. */
    mist(much: number) {
      pen.fillStyle = `rgba(0, 0, 0, ${much})`;
      pen.fillRect(0, 0, 384, 384);
      wiped.needsUpdate = true;
    },
    draw(scene: THREE.Scene, camera: THREE.PerspectiveCamera, time: number, fogTint: number) {
      renderer.setRenderTarget(main);
      renderer.clear();
      renderer.render(scene, camera);
      const { half: a, bokeh: b, down: d, up: u, rays: r, last } = passes;
      a.uniforms.uDot.value.set(1 / main.width, 1 / main.height);
      a.uniforms.uNear.value.set(camera.near, camera.far);
      a.uniforms.uFocus.value = lens.focus;
      a.uniforms.uSoft.value = lens.soft;
      lay(a, half);
      const reach = 0.02;
      b.uniforms.uReach.value.set((reach * main.height) / main.width, reach);
      lay(b, bokeh);
      down.forEach((to, i) => {
        const from = i ? down[i - 1] : bokeh;
        d.uniforms.tFrom.value = from.texture;
        d.uniforms.uDot.value.set(1 / from.width, 1 / from.height);
        d.uniforms.uFrom.value = i || lens.fog > 0 ? 0 : lens.from;
        lay(d, to);
      });
      for (let i = up.length - 1; i >= 0; i--) {
        const from = i === up.length - 1 ? down[i + 1] : up[i + 1];
        u.uniforms.tFrom.value = from.texture;
        u.uniforms.tOwn.value = down[i].texture;
        u.uniforms.uDot.value.set(1 / from.width, 1 / from.height);
        lay(u, up[i]);
      }
      if (lens.rays > 0) {
        r.uniforms.uSun.value.set(...lens.sun);
        lay(r, rays);
      }
      const v = last.uniforms;
      v.uTint.value.copy(lens.tint);
      v.uOver.value.copy(lens.over);
      v.uBloom.value = lens.bloom;
      v.uRays.value = lens.rays;
      v.uBright.value = lens.bright;
      v.uColour.value = lens.colour;
      v.uVignette.value = lens.vignette;
      v.uGrain.value = lens.grain;
      v.uCovered.value = lens.covered;
      v.uSandy.value = lens.sandy;
      v.uFog.value = lens.fog;
      v.uFogTint.value = fogTint;
      v.uTime.value = time;
      lay(last, null);
    },
    dispose() {
      for (const t of [main, half, bokeh, rays, ...down, ...up]) t.dispose();
      for (const m of Object.values(passes)) m.dispose();
      depth.dispose();
      wiped.dispose();
      screen.geometry.dispose();
    },
  };
}
