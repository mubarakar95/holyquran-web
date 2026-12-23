import * as THREE from "three";
import type { Moment } from "./garden";
import { clear, drawing, studio, type Pen } from "./kit";
import type { Lens } from "./stage";
import { between, clamp, CLOUDS, DOOR, ease, lerp, some, through } from "./time";

const FONT = `system-ui, -apple-system, "Segoe UI", sans-serif`;
const RINGS = 26;
const APART = 1.35;

/** Thirty-one days from a calendar, each with its page still to be read. */
function days() {
  const [w, h] = [256, 328];
  return drawing(w * 8, h * 4, (pen) => {
    for (let i = 0; i < 32; i++) {
      pen.save();
      pen.translate((i % 8) * w, Math.floor(i / 8) * h);
      pen.beginPath();
      // The edge it was torn off along.
      pen.moveTo(6, h - 6);
      pen.lineTo(6, 14);
      for (let x = 6; x <= w - 6; x += 12.2) {
        pen.lineTo(x + 3, 14);
        pen.lineTo(x + 6, 21 + some(i * 9 + x) * 5);
        pen.lineTo(x + 9, 14);
      }
      pen.lineTo(w - 6, h - 6);
      pen.closePath();
      pen.fillStyle = "#fff6e4";
      pen.fill();
      pen.clip();
      pen.fillStyle = ["#e8503f", "#0f7a72", "#2a5bb0"][i % 3];
      pen.fillRect(0, 0, w, 74);
      pen.fillStyle = "#fff";
      pen.textAlign = "center";
      pen.font = `700 25px ${FONT}`;
      pen.fillText("Today’s page", w / 2, 56);
      pen.fillStyle = "#33222c";
      pen.font = `800 142px ${FONT}`;
      pen.fillText(`${(i % 31) + 1}`, w / 2, 214);
      pen.strokeStyle = "#33222c";
      pen.lineWidth = 6;
      pen.beginPath();
      pen.arc(w / 2, 266, 23, 0, 7);
      pen.stroke();
      pen.restore();
    }
  });
}

/** What people say to themselves, each on a leaf of its own. */
function written(notes: string[]) {
  const [w, h] = [680, 860];
  return drawing(w * 3, h * 2, (pen: Pen) => {
    notes.slice(0, 6).forEach((note, n) => {
      pen.save();
      pen.translate((n % 3) * w, Math.floor(n / 3) * h);
      pen.beginPath();
      pen.moveTo(16, 16);
      pen.lineTo(w - 16, 16);
      pen.lineTo(w - 16, h - 60);
      for (let x = w - 16; x > 16; x -= 17) pen.lineTo(x, h - 58 + some(n * 31 + x) * 38);
      pen.lineTo(16, h - 60);
      pen.closePath();
      pen.fillStyle = "#fff6e4";
      pen.fill();
      pen.clip();
      pen.fillStyle = "#0f7a7226";
      for (let y = 190; y < h; y += 78) pen.fillRect(0, y, w, 3);
      pen.fillStyle = "#e8503f55";
      pen.fillRect(84, 0, 3, h);
      pen.fillStyle = "#33222c";
      pen.font = `800 96px ${FONT}`;
      const lines = [""];
      for (const word of note.split(" ")) {
        const now = lines[lines.length - 1];
        if (now && pen.measureText(`${now} ${word}`).width > w - 190) lines.push(word);
        else lines[lines.length - 1] = now ? `${now} ${word}` : word;
      }
      lines.forEach((line, i) => pen.fillText(line, 116, 250 + i * 112));
      pen.restore();
    });
  });
}

const TURN = /* glsl */ `vec3 turn(vec3 p, vec3 a, float t) { float c = cos(t), s = sin(t); return p * c + cross(a, p) * s + a * dot(a, p) * (1.0 - c); }`;
const PAPER = /* glsl */ `
uniform sampler2D uSheet; uniform vec3 uDim, uLight; uniform float uShade; varying vec2 vOn; varying vec3 vN, vD; varying float vFar;
void main() {
  vec4 t = texture2D(uSheet, vOn); if (t.a < 0.5) discard;
  vec3 n = normalize(vN), c = t.rgb; if (dot(n, vD) > 0.0) { n = -n; c = mix(c, vec3(1.0, 0.95, 0.86), 0.86); }
  float key = max(dot(n, normalize(vec3(-0.35, 0.85, 0.45))), 0.0), through = max(dot(-n, normalize(vec3(0.1, 1.0, -0.4))), 0.0);
  float sheen = pow(max(dot(reflect(vD, n), normalize(vec3(-0.35, 0.85, 0.45))), 0.0), 14.0);
  c = c * (uDim * 1.5 + uLight * (key * 0.95 + through * 0.5)) + uLight * sheen * 0.22;
  gl_FragColor = vec4(mix(uDim * 0.35, c, exp(-pow(vFar * 0.07, 2.0))) * uShade, 1.0);
}`;

/** The third act. The days blow past, with what was learned, until one light is left; and that is a door. */
export function leaves(renderer: THREE.WebGLRenderer, grain: THREE.Texture, notes: string[], small: boolean) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
  const all = { uTime: { value: 0 }, uGo: { value: 0 }, uPull: { value: 0 }, uDim: { value: new THREE.Color() }, uLight: { value: new THREE.Color() }, uShade: { value: 1 }, uGrain: { value: grain }, uTop: { value: new THREE.Color() } };

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(90, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: all,
      vertexShader: `varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
uniform sampler2D uGrain; uniform vec3 uDim, uTop; uniform float uTime, uShade; varying vec3 vAt;
void main() {
  vec3 d = normalize(vAt); float cloud = texture2D(uGrain, d.xy * 0.35 + uTime * 0.002).r, a = atan(d.x, max(0.05, 1.05 - d.y));
  // Light from above, let down in shafts.
  float shaft = smoothstep(0.35, 0.75, texture2D(uGrain, vec2(a * 0.35 + uTime * 0.002, 0.2)).r) * smoothstep(-0.3, 0.75, d.y);
  vec3 c = uDim * (0.35 + 0.5 * cloud) + uTop * (pow(smoothstep(-0.5, 0.95, d.y + (cloud - 0.5) * 0.3), 2.2) * 0.85 + shaft * 0.28);
  gl_FragColor = vec4(c * uShade, 1.0);
}`,
    }),
  );
  dome.renderOrder = -10;
  scene.add(dome);

  // The days.
  const quad = new THREE.PlaneGeometry(1, 1.28, 8, 12);
  const of = (many: number, set: (i: number) => number[], cell: (i: number) => [number, number]) => {
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(quad.index);
    g.setAttribute("position", quad.attributes.position);
    g.setAttribute("uv", quad.attributes.uv);
    g.instanceCount = many;
    g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: many }, (_, i) => set(i)).flat()), 4));
    g.setAttribute("aCell", new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: many }, (_, i) => cell(i)).flat()), 2));
    return g;
  };
  const many = small ? 120 : 260;
  const blown = new THREE.Mesh(
    of(many, (i) => [1.6 + Math.sqrt(some(i)) * 6.4, some(i + 500) * 15, some(i + 900) * Math.PI * 2, some(i + 1300)], (i) => [i % 8, 3 - (Math.floor(i / 8) % 4)]),
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...all, uSheet: { value: days() } },
      vertexShader: /* glsl */ `
attribute vec4 aAt; attribute vec2 aCell; uniform float uTime, uGo, uPull; varying vec2 vOn; varying vec3 vN, vD; varying float vFar;
${TURN}
float k;
vec3 bent(vec2 q) {
  float l = q.y / 1.28 + 0.5, a = (0.9 + 1.5 * k) * l * (0.6 + 0.4 * sin(uTime * (0.7 + k) + k * 50.0)) * (k > 0.5 ? 1.0 : -1.0) + sin(l * 5.0 + uTime * 1.7 + k * 30.0) * 0.18;
  return vec3(q.x, (l - 0.5) * 1.28 * (0.5 + 0.5 * cos(a * 0.8)), sin(a) * 0.42 * l + sin(q.x * 3.0 + uTime + k * 20.0) * 0.07);
}
void main() {
  k = aAt.w;
  float s = smoothstep(k * 0.45, k * 0.45 + 0.55, uPull), t = aAt.z + uTime * (0.1 + 0.12 * k) + uGo * (0.55 + 0.5 * k) + s * 5.0;
  vec3 at = vec3(cos(t) * aAt.x, mod(aAt.y + uGo * (2.1 + 1.6 * k) + uTime * 0.12, 15.0) - 7.5, sin(t) * aAt.x * 0.72 - 3.5);
  at = mix(at, vec3(cos(t) * 0.2, sin(t) * 0.2, -34.0), s * s);
  vec3 a = normalize(vec3(sin(k * 91.0), cos(k * 53.0), sin(k * 37.0))); float spin = uTime * (0.25 + 0.4 * k) + uGo * 1.4 + k * 60.0;
  float size = (0.62 + 0.4 * fract(k * 13.0)) * (1.0 - s * 0.7);
  vec2 q = position.xy; vec3 p = bent(q), n = cross(bent(q + vec2(0.02, 0.0)) - p, bent(q + vec2(0.0, 0.02)) - p);
  vec4 w = vec4(at + turn(p, a, spin) * size, 1.0), v = viewMatrix * w;
  vN = normalize(turn(n, a, spin)); vD = normalize(w.xyz - cameraPosition); vFar = -v.z; vOn = (uv + aCell) / vec2(8.0, 4.0);
  gl_Position = projectionMatrix * v;
}`,
      fragmentShader: PAPER,
    }),
  );
  // And the ones with something written on them, which come past slowly enough to read.
  const near = new THREE.Mesh(
    of(6, (i) => [[1.62, 1.18, 1.74, 1.3, -1.86, 1.8][i], 7.98 + i * 0.25, (i % 2 ? 1 : -1) * (0.1 + some(i) * 0.08), some(i + 77)], (i) => [i % 3, 1 - Math.floor(i / 3)]),
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...all, uSheet: { value: written(notes) }, uSlim: { value: 1 }, uLate: { value: 0 }, uShade: { value: 1 } },
      vertexShader: /* glsl */ `
attribute vec4 aAt; attribute vec2 aCell; uniform float uTime, uGo, uSlim, uLate; varying vec2 vOn; varying vec3 vN, vD; varying float vFar;
${TURN}
float k;
vec3 bent(vec2 q) { float l = q.y / 1.28; return vec3(q.x, q.y, sin(l * 2.4 + uTime * 0.8 + k * 9.0) * 0.13 + q.x * q.x * 0.35 * (k - 0.3) + sin(q.x * 2.0 + uTime * 0.6) * 0.04); }
void main() {
  // In an upright window the first of them wait for the words above to go.
  k = aAt.w; float past = (uGo - aAt.y - uLate * 0.52 * (9.23 - aAt.y) / 1.25) * (1.0 + uLate * 0.35);
  vec3 at = vec3((aAt.x + sin(past * 2.0 + k * 9.0) * 0.18) / uSlim, past * 7.4, 1.9 + k * 0.7);
  vec2 q = position.xy; vec3 p = bent(q), n = cross(bent(q + vec2(0.02, 0.0)) - p, bent(q + vec2(0.0, 0.02)) - p);
  vec3 z = vec3(0.0, 0.0, 1.0), y = vec3(0.0, 1.0, 0.0), x = vec3(1.0, 0.0, 0.0); float a = aAt.z + past * 0.35, b = -aAt.x * 0.16 + sin(uTime * 0.5 + k * 7.0) * 0.12, c = past * 0.7;
  p = turn(turn(turn(p, x, c), y, b), z, a); n = turn(turn(turn(n, x, c), y, b), z, a);
  vec4 w = vec4(at + p * 1.32, 1.0), v = viewMatrix * w;
  vN = normalize(n); vD = normalize(w.xyz - cameraPosition); vFar = -v.z; vOn = (uv + aCell) / vec2(3.0, 2.0);
  gl_Position = projectionMatrix * v;
}`,
      fragmentShader: PAPER,
    }),
  );
  for (const m of [blown, near]) m.frustumCulled = false;
  scene.add(blown, near);

  // The ribbons that kept the place.
  const strip = new THREE.PlaneGeometry(1, 1, 1, 56);
  const silk = new THREE.InstancedBufferGeometry();
  silk.setIndex(strip.index);
  silk.setAttribute("position", strip.attributes.position);
  silk.instanceCount = small ? 14 : 30;
  silk.setAttribute("aAt", new THREE.InstancedBufferAttribute(Float32Array.from({ length: silk.instanceCount * 4 }, (_, i) => [2 + some(i) * 4.5, some(i) * 15, some(i) * 6.28, some(i)][i % 4]), 4));
  const ribbons = new THREE.Mesh(
    silk,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: all,
      vertexShader: /* glsl */ `
attribute vec4 aAt; uniform float uTime, uGo, uPull; varying vec3 vN, vD; varying float vFar, vK;
vec3 way(float u) {
  float k = aAt.w, t = aAt.z + u * (1.1 + k) + uTime * (0.09 + 0.1 * k) + uGo * (0.6 + 0.4 * k), r = aAt.x + sin(u * 6.0 + uTime * 0.8 + k * 20.0) * 0.45, s = smoothstep(k * 0.4, k * 0.4 + 0.6, uPull);
  float y = mod(aAt.y + uGo * (2.3 + k) + uTime * 0.1, 15.0) - 7.5 + (u - 0.5) * (1.4 + 1.6 * k) + sin(u * 9.0 + k * 40.0 + uTime) * 0.22;
  return mix(vec3(cos(t + s * 4.0) * r, y, sin(t + s * 4.0) * r * 0.85 - 2.4), vec3(0.0, 0.0, -34.0), s * s);
}
void main() {
  float u = position.y + 0.5, k = aAt.w; vec3 p = way(u), along = normalize(way(u + 0.01) - p), out_ = normalize(vec3(p.x, 0.2, p.z + 2.4));
  float a = u * 7.0 + uTime * 0.6 + k * 30.0; vec3 side = normalize(cross(along, out_)); vec3 n = cross(along, side); side = side * cos(a) + n * sin(a);
  vec4 w = vec4(p + side * position.x * (0.09 + 0.06 * k), 1.0), v = viewMatrix * w; vN = normalize(cross(along, side)); vD = normalize(w.xyz - cameraPosition); vFar = -v.z; vK = k;
  gl_Position = projectionMatrix * v;
}`,
      fragmentShader: /* glsl */ `
uniform vec3 uDim, uLight; uniform float uShade; varying vec3 vN, vD; varying float vFar, vK;
void main() {
  vec3 n = normalize(vN); if (dot(n, vD) > 0.0) n = -n;
  vec3 c = vK < 0.4 ? vec3(0.9, 0.2, 0.17) : vK < 0.7 ? vec3(0.95, 0.68, 0.27) : vec3(0.08, 0.5, 0.48), l = normalize(vec3(-0.35, 0.85, 0.45));
  c = c * (uDim * 1.4 + uLight * max(dot(n, l), 0.0)) + mix(c, vec3(1.0), 0.5) * uLight * pow(max(dot(reflect(vD, n), l), 0.0), 9.0) * 0.7;
  gl_FragColor = vec4(mix(uDim * 0.35, c, exp(-pow(vFar * 0.07, 2.0))) * uShade, 1.0);
}`,
    }),
  );
  ribbons.frustumCulled = false;
  scene.add(ribbons);

  // The door: stars within stars, that open one after another.
  const frame = new THREE.Shape();
  const hole = new THREE.Path();
  for (let i = 0; i < 16; i++) {
    const [a, k] = [(i / 8) * Math.PI, i % 2 ? 0.765 : 1];
    frame[i ? "lineTo" : "moveTo"](Math.cos(a) * 2.5 * k, Math.sin(a) * 2.5 * k);
    hole[i ? "lineTo" : "moveTo"](Math.cos(a) * 2.02 * k, Math.sin(a) * 2.02 * k);
  }
  frame.holes.push(hole);
  const metal = new THREE.MeshPhysicalMaterial({ color: "#ffffff", metalness: 1, roughness: 0.2, clearcoat: 0.5, envMapIntensity: 1 });
  const stars = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(frame, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }).translate(0, 0, -0.08), metal, RINGS);
  stars.frustumCulled = false;
  const [gold, sea, coral] = ["#ffbf5e", "#17a99c", "#ff6a4d"].map((c) => new THREE.Color(c));
  for (let i = 0; i < RINGS; i++) stars.setColorAt(i, [gold, sea, gold, coral][i % 4]);
  scene.add(stars);
  const glowing = drawing(256, 256, (pen) => {
    // Eight long points of light and eight short, within a glow.
    pen.globalCompositeOperation = "lighter";
    for (let i = 0; i <= 8; i++) {
      const [ray, r] = [i < 8, i % 2 ? 78 : 127];
      pen.setTransform(1, 0, 0, 1, 128, 128);
      pen.rotate((i * Math.PI) / 8);
      if (ray) pen.scale(1, i % 2 ? 0.035 : 0.028);
      const g = pen.createRadialGradient(0, 0, 0, 0, 0, r);
      for (let k = 0; k <= 16; k++) g.addColorStop(k / 16, `rgba(255, 255, 255, ${ray ? 0.42 * (1 - k / 16) ** 1.7 : (1 - k / 16) ** 5})`);
      pen.fillStyle = g;
      pen.beginPath();
      pen.arc(0, 0, r, 0, 7);
      pen.fill();
    }
  });
  const light = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowing, color: "#ffd08a", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  light.renderOrder = 6;
  const seed = new THREE.Mesh(new THREE.ShapeGeometry(starShape(0.5)), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.6, 3.8) }));
  scene.add(light, seed);
  const lamp = new THREE.PointLight("#ffe2b0", 0, 60, 1.1);
  const back = new THREE.PointLight("#ffd9a0", 60, 30, 1.5);
  scene.add(lamp, back);

  const room = studio(renderer, "#1d3a7c", "#123a52", "#07061c", [
    [0, 9, 5, 9, 3, "#ffe7c2", 6],
    [-9, 2, 4, 1.6, 11, "#8ff0e2", 5],
    [9, 2, 3, 1.6, 11, "#ffc27a", 6],
    [0, 0, 11, 5, 5, "#ffd9a6", 2.4],
  ]);
  scene.environment = room.texture;
  const one = new THREE.Object3D();

  return {
    scene,
    camera,
    theme(dark: boolean, creme: boolean) {
      all.uDim.value.set(creme && !dark ? "#1e1a3c" : "#101a4a");
      all.uTop.value.set(creme && !dark ? "#d98a48" : dark ? "#2d6fb0" : "#2f9fa8");
      all.uLight.value.set(creme && !dark ? "#ffdca4" : "#ffe9c4").multiplyScalar(1.15);
    },
    update({ t, time, share, x, y, slim, dark }: Moment, lens: Lens) {
      all.uTime.value = time;
      all.uGo.value = t;
      const pull = ease(9.25, 9.95, t);
      all.uPull.value = pull;
      all.uShade.value = 1 - ease(9.3, 9.85, t) * 0.93;
      blown.visible = ribbons.visible = pull < 0.999;
      near.visible = t < 9.9;
      const note = (near.material as THREE.ShaderMaterial).uniforms;
      note.uSlim.value = Math.max(1, 1.6 / camera.aspect);
      note.uLate.value = clamp(slim - 1);
      // Where the last words come over them, they go dark first.
      note.uShade.value = (all.uShade.value as number) * (1 - 0.5 * clamp(slim - 1) * ease(8.7, 8.95, t));

      const held = Math.max(share, ease(DOOR, DOOR + 0.02, t));
      const go = clamp((t - DOOR) / (CLOUDS - DOOR));
      const come = ease(9.7, 10.37, t);
      const wide = ease(0, 1, held) * 0.55 + ease(0, 0.35, go) * 0.45;
      stars.visible = come > 0.01;
      for (let i = 0; i < RINGS; i++) {
        // From the innermost one out.
        const own = ease((1 - i / RINGS) * 0.6, (1 - i / RINGS) * 0.6 + 0.4, come);
        const shut = 1.5 * 0.845 ** i;
        const way = i % 2 ? 1 : -1;
        one.position.set(0, 0, -lerp(0.2, APART, wide) * i);
        one.rotation.z = i * (Math.PI / 8) * 0.55 + way * (time * 0.09 + held * 1.1 + go * 1.6) + (1 - own) * 2.4 * way;
        one.scale.setScalar(Math.max(0.0001, lerp(shut, 1.12, wide) * own * lerp(1, 0.86, clamp(slim - 1))));
        one.updateMatrix();
        stars.setMatrixAt(i, one.matrix);
      }
      stars.instanceMatrix.needsUpdate = true;
      const end = -lerp(0.2, APART, wide) * RINGS - 1.2;
      const spark = ease(9.35, 9.8, t);
      seed.position.z = light.position.z = lamp.position.z = end;
      seed.rotation.z = -time * 0.12;
      seed.scale.setScalar(Math.max(0.0001, spark * (0.5 + held * 0.5 + go * 5) * (1 + Math.sin(time * 2.2) * 0.04)));
      light.scale.setScalar(spark * lerp(lerp(lerp(11, 4.6, come), 7, held), 46, go));
      light.rotation.z = time * 0.05;
      lamp.intensity = spark * lerp(16, 90, held);
      back.position.set(-2, 3, camera.position.z + 1);
      back.intensity = 5 * come;

      const z = lerp(6.4 * (1 + (slim - 1) * 0.25), -APART * RINGS + 2, go ** 1.5);
      camera.fov = lerp(42, 52, clamp(slim - 1)) + between(0.05, 0.4, 0.75, 1, go) * 22;
      camera.updateProjectionMatrix();
      camera.position.set(x * 0.4 * (1 - go), -y * 0.25 * (1 - go), z);
      camera.rotation.set(0, 0, through([[7.4, 0.1], [8.4, -0.05], [9.4, 0.04], [10.3, 0], [11.4, 0.5]], t));
      camera.updateMatrixWorld();
      dome.position.copy(camera.position);

      lens.sun = [0.5, spark > 0 ? 0.5 : 1.05];
      lens.focus = lerp(z - 2.3, z + 2, spark);
      lens.soft = lerp(1.35, 0.12, ease(9.3, 9.5, t)) * (1 - go);
      lens.bloom = lerp(0.46, 0.3, come) + go * 0.4;
      lens.from = 0.9;
      lens.rays = 0.3 * (1 - ease(9, 9.34, t)) + 0.34 * spark + go * 0.6;
      lens.colour = 1.08;
      lens.tint.setRGB(1, 1, 1);
      // The light at the end of it takes over, and only then is there nothing else.
      lens.bright = (dark ? 1 : 1.1) * (1 + 9 * ease(0.45, 0.95, go) ** 2) * (1 - 0.45 * between(8.7, 8.98, 9.36, 9.6, t));
      lens.vignette = 0.6 * (1 - go);
      lens.grain = 0.045;
      const white = ease(0.78, 0.98, go);
      lens.sandy = white > 0 ? 0 : 1;
      lens.covered = Math.max(white, 1 - ease(7.44, 7.8, t));
      lens.over.set(white > 0 ? (dark ? "#8f83dc" : "#fffaf3") : "#e99a3f");
    },
    dispose() {
      clear(scene);
      room.dispose();
    },
  };
}

function starShape(r: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 16; i++) s[i ? "lineTo" : "moveTo"](Math.cos((i / 8) * Math.PI) * r * (i % 2 ? 0.76 : 1), Math.sin((i / 8) * Math.PI) * r * (i % 2 ? 0.76 : 1));
  return s;
}
