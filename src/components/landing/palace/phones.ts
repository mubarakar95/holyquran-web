import * as THREE from "three";
import { studio } from "@/components/journey/film/kit";
import { clamp, ease, lerp } from "@/components/journey/film/time";
import { clear, drawn, type Drawn } from "./view";

/*
 * Three phones with the app on them, made as a real one is: a body of titanium
 * with round edges, glass over it that has the room in it, keys on its sides and
 * lenses on its back. They stand in the air before the garden, which is a picture
 * of the page behind this.
 */

/** Its glass, as wide for its height as the pictures of the app, and what is round it. In all it is 0.716 by 1.484. */
const [SW, SH, RIM] = [0.66, 1.428, 0.028];
const [W, H, D] = [SW + RIM * 2, SH + RIM * 2, 0.082];
const ROUND = 0.118;
const FOV = 26;
const TAN = Math.tan((FOV * Math.PI) / 360);
/** The pictures of the app. */
const [PW, PH] = [780, 1688];
const FADES = 0.7;

const slab = (w: number, h: number, r: number) => {
  const s = new THREE.Shape();
  const [x, y] = [w / 2, h / 2];
  // The corners of a phone are rounder than a quarter of a circle.
  const k = r * 1.28;
  const c = r * 0.3;
  s.moveTo(-x + k, -y);
  s.lineTo(x - k, -y);
  s.bezierCurveTo(x - c, -y, x, -y + c, x, -y + k);
  s.lineTo(x, y - k);
  s.bezierCurveTo(x, y - c, x - c, y, x - k, y);
  s.lineTo(-x + k, y);
  s.bezierCurveTo(-x + c, y, -x, y - c, -x, y - k);
  s.lineTo(-x, -y + k);
  s.bezierCurveTo(-x, -y + c, -x + c, -y, -x + k, -y);
  return s;
};
/** A flat sheet of a shape, with a picture laid over all of it. */
const sheet = (w: number, h: number, r: number) => {
  const g = new THREE.ShapeGeometry(slab(w, h, r), 14);
  const [at, uv] = [g.attributes.position, g.attributes.uv];
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / w + 0.5, at.getY(i) / h + 0.5);
  return g;
};
const solid = (w: number, h: number, r: number, deep: number, edge: number) =>
  new THREE.ExtrudeGeometry(slab(w - edge * 2, h - edge * 2, r - edge), { depth: deep - edge * 2, bevelEnabled: true, bevelThickness: edge, bevelSize: edge, bevelSegments: 7, curveSegments: 16 }).translate(0, 0, edge - deep / 2);

const SCREEN_V = `varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** What the app shows, and the next thing coming up over it. */
const SCREEN = `varying vec2 v; uniform sampler2D was, now; uniform float k; void main() {
  vec4 a = texture2D(was, v), b = texture2D(now, vec2(v.x, v.y + (1.0 - k) * 0.05));
  gl_FragColor = vec4(mix(a.rgb, b.rgb, smoothstep(0.0, 1.0, k)), 1.0);
}`;

const load = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = fail;
    image.src = src;
  });

export interface PhonesCast {
  /** The pictures, without the name of a theme: those that the phone in the middle goes through, and one for each side. */
  mid: string[];
  left: string;
  right: string;
  /** The lettering of the site. */
  face: string;
  /** Where the middle one stands, and how high it is, by shares of the view. */
  seat: () => { x: number; y: number; high: number };
}

export async function phones(canvas: HTMLCanvasElement, cast: PhonesCast) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);

  // A room with long soft lamps, for that is what is seen in metal and in glass.
  const room = studio(renderer, "#8d7a92", "#e0a98e", "#6e4a4c", [
    [-5, 2, 5, 1.6, 9, "#fff0dc", 9], [6, 1, 3.4, 1.1, 8, "#ffe0c4", 7], [0, 8, 2, 9, 2.4, "#ffffff", 6], [2.6, -2, 8, 0.6, 5, "#ffd9e4", 3], [-7, 0, -4, 3, 7, "#ffc79a", 5], [7, 2, -5, 3, 7, "#ffd9b8", 5],
  ]);
  const sun = new THREE.DirectionalLight("#fff0dc", 1.6);
  sun.position.set(-3, 4, 6);
  scene.add(sun);

  // Brushed along its length, which is what draws the light out on it.
  const grain = drawn(256, 256, (pen) => {
    pen.fillStyle = "#808080";
    pen.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      pen.fillStyle = i % 2 ? "#ffffff12" : "#00000012";
      pen.fillRect((i * 97.3) % 256, (i * 53.9) % 256, 40, 1);
    }
  });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.repeat.set(6, 6);
  const titanium = new THREE.MeshPhysicalMaterial({ color: "#cdbcae", metalness: 1, roughness: 0.36, roughnessMap: grain, bumpMap: grain, bumpScale: 0.12, clearcoat: 0.15, clearcoatRoughness: 0.3 });
  const polished = new THREE.MeshStandardMaterial({ color: "#e2cbb6", metalness: 1, roughness: 0.16 });
  const seam = new THREE.MeshStandardMaterial({ color: "#8c7768", metalness: 0.2, roughness: 0.6 });
  const black = new THREE.MeshPhysicalMaterial({ color: "#050407", roughness: 0.2, envMapIntensity: 0.14 });
  const behind = new THREE.MeshPhysicalMaterial({ color: "#5a1f45", roughness: 0.42, metalness: 0.15, clearcoat: 0.55, clearcoatRoughness: 0.28 });
  const lens = new THREE.MeshPhysicalMaterial({ color: "#0a0b18", roughness: 0.05, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.3 });
  const iris = new THREE.MeshPhysicalMaterial({ color: "#26305e", roughness: 0.1, metalness: 0.7, clearcoat: 1, envMapIntensity: 0.4 });
  // Glass takes nothing from what is under it. It only adds what it mirrors.
  const glass = new THREE.MeshStandardMaterial({ color: "#000000", roughness: 0.05, metalness: 0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, envMapIntensity: 0.16 });

  // Each has the room in it as much as it says itself, and less of it by night.
  const coats = [titanium, polished, seam, black, behind, lens, iris, glass].map((m) => ({ m, much: m.envMapIntensity }));
  for (const { m } of coats) m.envMap = room.texture;

  const shapes = {
    body: solid(W, H, ROUND, D, 0.017),
    face: sheet(W - 0.012, H - 0.012, ROUND - 0.006),
    screen: sheet(SW, SH, ROUND - RIM),
    island: sheet(0.19, 0.056, 0.0279),
    eye: new THREE.CircleGeometry(0.0125, 24),
    pupil: new THREE.CircleGeometry(0.0052, 16),
    key: (long: number) => solid(0.03, long, 0.012, 0.026, 0.006),
    deck: solid(0.345, 0.355, 0.095, 0.03, 0.01),
    ring: new THREE.CylinderGeometry(0.075, 0.079, 0.034, 48).rotateX(Math.PI / 2),
    lens: new THREE.CylinderGeometry(0.063, 0.063, 0.037, 48).rotateX(Math.PI / 2),
    iris: new THREE.CylinderGeometry(0.026, 0.026, 0.0385, 32).rotateX(Math.PI / 2),
    flash: new THREE.CylinderGeometry(0.02, 0.02, 0.035, 24).rotateX(Math.PI / 2),
    band: new THREE.BoxGeometry(W + 0.0012, 0.0085, D - 0.034),
    slot: solid(0.11, 0.011, 0.0054, 0.004, 0.001).rotateX(Math.PI / 2),
  };
  const haze = drawn(128, 256, (pen) => {
    pen.filter = "blur(16px)";
    pen.fillStyle = "#1c0818";
    pen.beginPath();
    pen.roundRect(34, 38, 60, 180, 18);
    pen.fill();
  });

  const phone = () => {
    const group = new THREE.Group();
    const put = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, turn = 0) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      mesh.rotation.y = turn;
      group.add(mesh);
      return mesh;
    };
    const f = D / 2;
    put(shapes.body, titanium);
    put(shapes.face, black, 0, 0, f + 0.0008);
    const screen = new THREE.ShaderMaterial({ vertexShader: SCREEN_V, fragmentShader: SCREEN, uniforms: { was: { value: null }, now: { value: null }, k: { value: 1 } }, toneMapped: false });
    put(shapes.screen, screen, 0, 0, f + 0.0016);
    put(shapes.island, black, 0, SH / 2 - 0.052, f + 0.0024);
    put(shapes.eye, lens, 0.062, SH / 2 - 0.052, f + 0.003);
    put(shapes.pupil, iris, 0.062, SH / 2 - 0.052, f + 0.0034);
    put(shapes.face, glass, 0, 0, f + 0.004).renderOrder = 2;
    put(shapes.face, behind, 0, 0, -f - 0.0008, Math.PI);
    // The keys, and the lines where the aerials are.
    put(shapes.key(0.1), polished, -W / 2 + 0.008, 0.43, 0);
    for (const y of [0.27, 0.11]) put(shapes.key(0.135), polished, -W / 2 + 0.008, y, 0);
    put(shapes.key(0.21), polished, W / 2 - 0.008, 0.21, 0);
    for (const y of [-1, 1]) put(shapes.band, seam, 0, y * (H / 2 - 0.15), 0);
    put(shapes.slot, black, 0, -H / 2, 0);
    // Its lenses.
    const deck = -f - 0.012;
    put(shapes.deck, behind, 0.145, H / 2 - 0.215, deck);
    for (const [x, y] of [[0.22, 0.128], [0.22, 0.302], [0.065, 0.215]]) {
      put(shapes.ring, polished, x, H / 2 - y, deck - 0.02);
      put(shapes.lens, lens, x, H / 2 - y, deck - 0.022);
      put(shapes.iris, iris, x, H / 2 - y, deck - 0.0226);
    }
    put(shapes.flash, polished, 0.065, H / 2 - 0.1, deck - 0.006);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(W * 2.1, H * 1.42), new THREE.MeshBasicMaterial({ map: haze, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.6 }));
    shade.renderOrder = -1;
    scene.add(group, shade);
    return { group, screen, shade };
  };
  const [left, right, mid] = [phone(), phone(), phone()];

  /** A picture of the app with the line over it that every phone has. */
  const picture = async (name: string, theme: string) => {
    const image = await load(`${name}-${theme}.webp`);
    const t = drawn(PW, PH, (pen) => {
      pen.drawImage(image, 0, 0, PW, PH);
      pen.fillStyle = theme === "dark" ? "#fff6ea" : "#2a0f33";
      pen.font = `650 33px ${cast.face}`;
      pen.textAlign = "center";
      pen.fillText("9:41", 132, 74);
      for (let i = 0; i < 4; i++) {
        pen.beginPath();
        pen.roundRect(588 + i * 10, 68 - i * 5, 7, 7 + i * 5, 2);
        pen.fill();
      }
      pen.beginPath();
      pen.roundRect(650, 50, 48, 24, 8);
      pen.lineWidth = 2.5;
      pen.strokeStyle = pen.fillStyle;
      pen.globalAlpha = 0.5;
      pen.stroke();
      pen.fillRect(701, 58, 4, 9);
      pen.globalAlpha = 1;
      pen.beginPath();
      pen.roundRect(654, 54, 36, 16, 5);
      pen.fill();
    });
    t.anisotropy = 16;
    renderer.initTexture(t);
    return t;
  };

  let kept: THREE.Texture[] = [];
  let [asked, at, tall, wide] = [0, 0, false, 1];
  const sway = { x: 0, y: 0 };
  let turned = 0;

  const it = {
    /** Which of its pictures the middle one shows. */
    show(i: number) {
      if (i === at || !kept.length) return;
      const { was, now, k } = mid.screen.uniforms;
      was.value = kept[at];
      now.value = kept[i];
      k.value = 0;
      at = i;
    },
    busy: () => mid.screen.uniforms.k.value < 1,

    async theme() {
      const mine = ++asked;
      const on = document.documentElement.classList;
      const theme = on.contains("dark") ? "dark" : on.contains("creme") ? "creme" : "light";
      const got = await Promise.all([...cast.mid, cast.left, cast.right].map((n) => picture(n, theme)));
      if (mine !== asked) {
        got.forEach((t) => t.dispose());
        return;
      }
      const old = kept;
      kept = got;
      const n = cast.mid.length;
      for (const [one, i] of [[mid, at], [left, n], [right, n + 1]] as const) {
        one.screen.uniforms.was.value = one.screen.uniforms.now.value = got[i];
        one.screen.uniforms.k.value = 1;
      }
      old.forEach((t) => t.dispose());
      const dark = theme === "dark";
      sun.intensity = dark ? 0.6 : 1.6;
      for (const { m, much } of coats) m.envMapIntensity = much * (dark ? 0.55 : 1);
    },

    size(w: number, h: number) {
      // There is little of it to draw but it is read, so it is sharper than the rest.
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h))));
      renderer.setSize(w, h, false);
      camera.aspect = wide = w / h;
      tall = wide < 1;
      camera.updateProjectionMatrix();
    },

    draw(p: number, come: number, now: number, x: number, y: number, past: number, calm: boolean) {
      const k = calm ? 1 : Math.min(1, past * 3.4);
      sway.x += ((calm ? 0 : x) - sway.x) * k;
      sway.y += ((calm ? 0 : y) - sway.y) * k;
      const fade = mid.screen.uniforms.k;
      fade.value = calm ? 1 : Math.min(1, fade.value + past / FADES);

      const { x: sx, y: sy, high } = cast.seat();
      const off = H / (high * 2 * TAN);
      const [px, py] = [(sx * 2 - 1) * TAN * wide * off, (1 - sy * 2) * TAN * off];
      camera.position.set(0, 0, off);
      camera.lookAt(0, 0, 0);

      // It comes up with its back to the reader and turns round, and then the two others come out from behind it.
      const to = clamp(p / 0.2);
      turned = calm ? 1 : lerp(turned, to, 1 - Math.exp(-past * 5));
      const here = ease(0, 0.85, turned) * lerp(0.6, 1, come);
      const out = ease(0.45, 1, turned);
      const last = ease(0.62, 1, p);
      const float = (n: number) => (calm ? 0 : Math.sin(now * 0.8 + n * 2.1));
      const [gx, gz] = tall ? [0.5, 0.62] : [0.71, 0.5];
      for (const [{ group, shade }, way, n] of [[left, -1, 1], [right, 1, 2], [mid, 0, 0]] as const) {
        const side = way * out;
        group.position.set(px + side * gx, py + (1 - here) * -0.55 + float(n) * 0.012 - Math.abs(side) * 0.035, -Math.abs(way) * lerp(0.16, gz, out));
        group.rotation.set(
          0.05 - sway.y * 0.1 + float(n + 1) * 0.012,
          (way ? side * -0.44 : -0.26 + (1 - here) * Math.PI * 1.02 + last * 0.4) + sway.x * 0.2 + float(n + 0.5) * 0.028,
          side * -0.045 + (way ? 0 : 0.012),
        );
        group.visible = !way || out > 0.01;
        shade.visible = group.visible;
        shade.position.set(group.position.x + 0.09, group.position.y - 0.1, group.position.z - 0.32);
        shade.scale.x = Math.max(0.3, Math.abs(Math.cos(group.rotation.y)));
        shade.material.opacity = 0.62 * (way ? out : 1);
      }
      renderer.render(scene, camera);
    },

    dispose() {
      asked = -1;
      kept.forEach((t) => t.dispose());
      clear(scene);
      haze.dispose();
      grain.dispose();
      room.dispose();
      renderer.dispose();
    },
  } satisfies Drawn & { show(i: number): void };
  it.size(canvas.clientWidth, canvas.clientHeight);
  await it.theme();
  await renderer.compileAsync(scene, camera).catch(() => {});
  return it;
}
export type Phones = Awaited<ReturnType<typeof phones>>;
