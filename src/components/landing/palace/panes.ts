import * as THREE from "three";
import { star, studio } from "@/components/journey/film/kit";
import { ease, lerp, some } from "@/components/journey/film/time";
import { isSmall, most } from "./care";
import { clear, depths, drawn, GRID, picture, VERTEX, view, WIDE, type Drawn } from "./view";

/*
 * The hall of many arches. Two ayahs that are nearly the same stand in it, each
 * on a pane of coloured glass. The panes go over one another, and since every
 * word that both have is in the same place on each, only what sets the two
 * apart is left to stand out.
 */

/** Where the pictures were taken from: tools/palace/arches.ts. */
const EYE = new THREE.Vector3(0, 2.5, 12.5);
const LOOK = new THREE.Vector3(0, 3.3, 0);
const FOV = 50;
const { tan: TAN, sheet } = view(EYE, LOOK, FOV);
/** A pane: how wide and high it is, where its arch begins, and what it stands on. */
const [W, H, SPRING, FOOT] = [3.8, 4.85, 3.4, 0.27];
/** How far to the side each stands when they are apart. */
const APART = 2.05;
/** Pixels of what is drawn on a pane, for each step of the hall. */
const FINE = 340;
/** From one line to the next, for letters one high. */
const LINE = 1.66;
/** One time together and apart, in seconds. */
const ROUND = 11.5;

const FAR = `varying vec2 v; uniform sampler2D map; void main() { gl_FragColor = vec4(texture2D(map, v).rgb, 1.0); }`;
const STONE = `varying vec2 v; uniform sampler2D map, masks; void main() { gl_FragColor = vec4(texture2D(map, v).rgb, texture2D(masks, v).r); }`;
const GLASS = `varying vec2 v; uniform sampler2D map; uniform vec3 deep, bright; uniform float much, time, night;
void main() {
  float line = texture2D(map, v * vec2(1.0, ${(H / W).toFixed(3)}) * 3.0).a;
  // The light of the far window comes through it, and moves.
  float sun = exp(-3.2 * length((v - vec2(0.5 + 0.05 * sin(time * 0.3), 0.62)) * vec2(1.0, 1.25)));
  float gleam = pow(0.5 + 0.5 * sin((v.x + v.y * 0.55) * 4.2 - time * 0.42), 22.0);
  float edge = 1.0 - smoothstep(0.0, 0.16, min(min(v.x, 1.0 - v.x), v.y));
  vec3 c = mix(deep, bright, sun * 0.62 + edge * 0.24 + line * 0.13) + gleam * 0.11;
  gl_FragColor = vec4(c * mix(1.0, 0.86, night), much);
}`;

type Words = { text: string; only: boolean }[];
export interface PanesCast {
  /** The site's Arabic lettering. */
  family: string;
  pair: { name: string; words: Words }[];
}

/** The outline of a pane, `by` smaller all round. */
function outline(by: number) {
  const [x, top] = [W / 2 - by, H - by * 1.3];
  const s = new THREE.Shape();
  s.moveTo(-x, by);
  s.lineTo(x, by);
  s.lineTo(x, SPRING);
  s.bezierCurveTo(x, SPRING + (top - SPRING) * 0.62, x * 0.42, top - 0.2, 0, top);
  s.bezierCurveTo(-x * 0.42, top - 0.2, -x, SPRING + (top - SPRING) * 0.62, -x, SPRING);
  s.closePath();
  return s;
}

/** The room beside a word that differs, for letters one high. */
const PAD = 0.62;
type Path = Pick<CanvasRenderingContext2D, "moveTo" | "lineTo" | "bezierCurveTo" | "closePath">;
/** A frame with a cusp at each end, as that which holds the name of a surah, round (x, y). */
function cartouche(pen: Path, x: number, y: number, w: number, h: number) {
  const [a, b, c] = [w / 2, h / 2, h * 0.3];
  pen.moveTo(x - a, y);
  pen.bezierCurveTo(x - a + c * 0.5, y + b * 0.1, x - a + c * 0.5, y + b * 0.5, x - a + c, y + b * 0.55);
  pen.bezierCurveTo(x - a + c * 1.1, y + b * 0.85, x - a + c * 1.35, y + b, x - a + c * 1.8, y + b);
  pen.lineTo(x + a - c * 1.8, y + b);
  pen.bezierCurveTo(x + a - c * 1.35, y + b, x + a - c * 1.1, y + b * 0.85, x + a - c, y + b * 0.55);
  pen.bezierCurveTo(x + a - c * 0.5, y + b * 0.5, x + a - c * 0.5, y + b * 0.1, x + a, y);
  pen.bezierCurveTo(x + a - c * 0.5, y - b * 0.1, x + a - c * 0.5, y - b * 0.5, x + a - c, y - b * 0.55);
  pen.bezierCurveTo(x + a - c * 1.1, y - b * 0.85, x + a - c * 1.35, y - b, x + a - c * 1.8, y - b);
  pen.lineTo(x - a + c * 1.8, y - b);
  pen.bezierCurveTo(x - a + c * 1.35, y - b, x - a + c * 1.1, y - b * 0.85, x - a + c, y - b * 0.55);
  pen.bezierCurveTo(x - a + c * 0.5, y - b * 0.5, x - a + c * 0.5, y - b * 0.1, x - a, y);
  pen.closePath();
}

interface Spot { text: string; of: number | null; x: number; y: number }
/** Where each word stands on both panes, in pixels. `of` is the pane that alone has it. */
function lay(pair: PanesCast["pair"], family: string) {
  const [a, b] = pair.map((p) => p.words);
  const all: { text: string; of: number | null }[] = [];
  for (let i = 0, j = 0; i < a.length || j < b.length; ) {
    if (a[i]?.only) all.push({ text: a[i++].text, of: 0 });
    else if (b[j]?.only) all.push({ text: b[j++].text, of: 1 });
    else {
      all.push({ text: (b[j] ?? a[i]).text, of: null });
      i++;
      j++;
    }
  }
  const pen = document.createElement("canvas").getContext("2d")!;
  const room = (W - 0.62) * FINE;
  let [size, lines]: [number, { text: string; of: number | null; wide: number }[][]] = [176, []];
  // As large as it can be with room for the names under it.
  for (; size > 60; size -= 4) {
    pen.font = `${size}px ${family}`;
    lines = [[]];
    let wide = 0;
    for (const w of all) {
      // The one that differs is set in a frame, which has to have room.
      const it = { ...w, wide: pen.measureText(w.text).width + (w.of === null ? 0 : size * PAD * 2) };
      const gap = lines.at(-1)!.length ? size * 0.3 : 0;
      if (wide + gap + it.wide > room && lines.at(-1)!.length) {
        lines.push([it]);
        wide = it.wide;
      } else {
        lines.at(-1)!.push(it);
        wide += gap + it.wide;
      }
    }
    if (lines.length * size * LINE < 3.05 * FINE) break;
  }
  const step = size * LINE;
  const spots: Spot[] = [];
  lines.forEach((line, l) => {
    const wide = line.reduce((n, w) => n + w.wide, (line.length - 1) * size * 0.3);
    let x = (W * FINE + wide) / 2;
    for (const w of line) {
      x -= w.wide;
      spots.push({ text: w.text, of: w.of, x: x + (w.of === null ? 0 : size * PAD), y: (H - 2.46) * FINE + (l - (lines.length - 1) / 2) * step + size * 0.3 });
      x -= size * 0.3;
    }
  });
  return { size, spots };
}

export async function panes(canvas: HTMLCanvasElement, cast: PanesCast) {
  const small = isSmall();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  // To ask whether each shader is well holds the page up until the graphics card has answered.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.toneMapping = THREE.NeutralToneMapping;
  const ratio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5);
  const said = cast.pair.flatMap((p) => p.words.map((w) => w.text)).join(" ");
  const [masks, depth] = await Promise.all([picture("arches/masks"), depths("arches"), document.fonts.load(`100px ${cast.family}`, said).catch(() => [])]);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, WIDE, 0.1, 400);
  const shared = { time: { value: 0 }, night: { value: 0 } };
  const layer = (order: number, n: number, fragmentShader: string) => {
    const map: THREE.IUniform = { value: null };
    const mesh = new THREE.Mesh(sheet(...GRID, depth(n)), new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms: { map, masks: { value: masks } }, transparent: order > 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return map;
  };
  const far = layer(0, 0, FAR);
  const near = layer(1, 1, STONE);

  const glow = drawn(256, 256, (pen) => {
    const g = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(255,255,255,.95)");
    g.addColorStop(0.4, "rgba(255,255,255,.34)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 256, 256);
  });
  const light = (w: number, h: number, colour: string, to: THREE.Object3D, order: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: glow, color: colour, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    mesh.renderOrder = order;
    to.add(mesh);
    return mesh;
  };

  // Stars and the lines between them, for the leading of the glass.
  const lattice = drawn(256, 256, (pen) => {
    pen.strokeStyle = "#fff";
    pen.lineWidth = 3.5;
    for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256], [128, 128]]) {
      star(pen, x, y, 74);
      pen.stroke();
    }
    pen.beginPath();
    for (const [a, b, c, d] of [[74, 0, 182, 0], [0, 74, 0, 182], [256, 74, 256, 182], [74, 256, 182, 256], [52, 52, 76, 76], [204, 52, 180, 76], [52, 204, 76, 180], [204, 204, 180, 180]]) {
      pen.moveTo(a, b);
      pen.lineTo(c, d);
    }
    pen.stroke();
  });
  lattice.wrapS = lattice.wrapT = THREE.RepeatWrapping;

  const { size, spots } = lay(cast.pair, cast.family);
  const place = (x: number, y: number) => [x / FINE - W / 2, H - y / FINE] as const;
  const frame = outline(0);
  frame.holes.push(new THREE.Path(outline(0.085).getPoints(24).reverse()));
  const rim = new THREE.ExtrudeGeometry(frame, { depth: 0.09, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 24 }).translate(0, 0, -0.045);
  const body = new THREE.ShapeGeometry(outline(0.07), 24);
  const [at, uv] = [body.attributes.position, body.attributes.uv];
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / W + 0.5, at.getY(i) / H);
  const page = new THREE.PlaneGeometry(W, H).translate(0, H / 2, 0);
  const inked = (draw: (pen: CanvasRenderingContext2D) => void) => {
    const map = drawn(Math.round(W * FINE), Math.round(H * FINE), (pen) => {
      pen.direction = "rtl";
      pen.textAlign = "left";
      pen.font = `${size}px ${cast.family}`;
      pen.fillStyle = "#fff6e2";
      draw(pen);
    });
    map.anisotropy = 8;
    return new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  };
  const measure = document.createElement("canvas").getContext("2d")!;
  measure.font = `${size}px ${cast.family}`;
  measure.direction = "rtl";
  measure.textAlign = "left";

  const stand = new THREE.Group();
  stand.position.y = FOOT;
  scene.add(stand);
  const TINTS = [["#5c1420", "#f0904e", "#ff9a55"], ["#053f49", "#5cc9b6", "#53d8c4"]] as const;
  const both = cast.pair.map((p, n) => {
    const group = new THREE.Group();
    stand.add(group);
    const order = 3 + n * 2;
    const put = (g: THREE.BufferGeometry, m: THREE.Material, z = 0, more = 0) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.z = z;
      mesh.renderOrder = order + more;
      group.add(mesh);
      return mesh;
    };
    const [deep, bright, shed] = TINTS[n];
    const raw = (c: string) => ({ value: new THREE.Color(c).convertLinearToSRGB() });
    const glass = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: GLASS, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: lattice }, deep: raw(deep), bright: raw(bright), much: { value: 0.9 }, ...shared } });
    put(body, glass);
    const brass = new THREE.MeshStandardMaterial({ color: "#f6e2bb", roughness: 0.34, metalness: 0.78, transparent: true });
    put(rim, brass, 0, 0.1);
    const text = inked((pen) => {
      for (const s of spots) if (s.of === null) pen.fillText(s.text, s.x, s.y);
    });
    put(page, text, 0.02, 0.2);
    // The names stand side by side, to be read when one pane is over the other.
    put(page, inked((pen) => {
      pen.direction = "ltr";
      pen.textAlign = "center";
      pen.font = `650 ${small ? 74 : 60}px system-ui, -apple-system, sans-serif`;
      pen.fillText(p.name, W * FINE * (n ? 0.71 : 0.29), (H - 0.3) * FINE);
    }), 0.02, 0.2);
    const [tallness, middle] = [size * 1.62, size * 0.34];
    // Where the other has a word that this has not, the same frame is cut into the glass, with nothing in it.
    const empty = inked((pen) => {
      pen.strokeStyle = "#ffe0a0";
      for (const s of spots) if (s.of === 1 - n) {
        const wide = pen.measureText(s.text).width;
        for (const [by, line] of [[0, 6], [26, 2.5]]) {
          pen.beginPath();
          cartouche(pen, s.x + wide / 2, s.y - middle, wide + size * PAD * 2 - by, tallness - by);
          pen.fillStyle = "rgba(20,4,14,.2)";
          pen.fill();
          pen.lineWidth = line;
          pen.stroke();
        }
        star(pen, s.x + wide / 2, s.y - middle, size * 0.17);
        pen.fillStyle = "#ffe0a0";
        pen.fill();
      }
    });
    put(page, empty, 0.02, 0.2);
    // The words that only this has: each on a piece of the page itself, in a frame of gold that comes out of the glass.
    const own = spots.filter((s) => s.of === n).map((s) => {
      const wide = measure.measureText(s.text).width;
      const [w, h] = [wide + size * PAD * 2, tallness];
      const [x, y] = place(s.x + wide / 2, s.y - middle);
      const halo = light((w / FINE) * 2.1, (h / FINE) * 2.8, "#ffb45a", group, 8);
      halo.position.set(x, y, 0.03);
      const plate = new THREE.Group();
      plate.position.set(x, y, 0.06);
      group.add(plate);
      const lay = (g: THREE.BufferGeometry, m: THREE.Material, z: number, at: number) => {
        const mesh = new THREE.Mesh(g, m);
        mesh.position.z = z;
        mesh.renderOrder = at;
        plate.add(mesh);
      };
      const [cw, ch] = [Math.ceil(w), Math.ceil(h)];
      const map = drawn(cw, ch, (pen) => {
        pen.beginPath();
        cartouche(pen, cw / 2, ch / 2, w - 8, h - 8);
        const paper = pen.createLinearGradient(0, 0, 0, ch);
        paper.addColorStop(0, "#fffdf2");
        paper.addColorStop(1, "#fbe6c2");
        pen.fillStyle = paper;
        pen.fill();
        // The green and the rose of the frame of the page.
        pen.save();
        pen.clip();
        for (const side of [-1, 1]) {
          const [fx, r] = [cw / 2 + side * (w / 2 - size * 0.36), size * 0.12];
          for (let i = 0; i < 8; i++) {
            pen.beginPath();
            pen.ellipse(fx + Math.cos((i / 8) * Math.PI * 2) * r * 0.72, ch / 2 + Math.sin((i / 8) * Math.PI * 2) * r * 0.72, r * 0.5, r * 0.27, (i / 8) * Math.PI * 2, 0, Math.PI * 2);
            pen.fillStyle = i % 2 ? "#4f9a2c" : "#e0569c";
            pen.fill();
          }
        }
        pen.restore();
        pen.beginPath();
        cartouche(pen, cw / 2, ch / 2, w - 44, h - 44);
        pen.strokeStyle = "#5c9a34";
        pen.lineWidth = 4;
        pen.stroke();
        pen.direction = "rtl";
        pen.textAlign = "center";
        pen.font = `${size}px ${cast.family}`;
        pen.fillStyle = "#8c1d3f";
        pen.fillText(s.text, cw / 2, ch / 2 + middle);
      });
      map.anisotropy = 8;
      const paper = new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
      lay(new THREE.PlaneGeometry(cw / FINE, ch / FINE), paper, 0, 9);
      const ring = new THREE.Shape();
      cartouche(ring, 0, 0, w / FINE + 0.06, h / FINE + 0.06);
      const hole = new THREE.Path();
      cartouche(hole, 0, 0, w / FINE - 0.03, h / FINE - 0.03);
      ring.holes.push(hole);
      lay(new THREE.ExtrudeGeometry(ring, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.016, bevelSegments: 3, curveSegments: 14 }), new THREE.MeshStandardMaterial({ color: "#ffd98c", roughness: 0.24, metalness: 0.92, transparent: true, depthTest: false }), -0.02, 9.1);
      return { group: plate, map, x, y, halo };
    });
    const pool = light(5.4, 4.2, shed, scene, 2);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.03;
    const shine = light(6, 7, shed, group, 2);
    shine.position.set(0, H / 2, -0.3);
    return { group, glass, text, empty, own, pool, shine };
  });

  const sun = new THREE.DirectionalLight("#ffd9ae", 2.2);
  sun.position.set(-5, 7, 9);
  const sky = new THREE.HemisphereLight("#fff1e2", "#d9a58d", 1.2);
  scene.add(sun, sky);
  const air = studio(renderer, "#c9a08f", "#ffd6b0", "#b98a78", [[-6, 5, 7, 5, 5, "#ffe6c0", 7], [7, 3, 5, 3, 7, "#ffd9b0", 4], [0, 8, 2, 8, 2, "#ffffff", 3]]);
  scene.environment = air.texture;

  // Dust in the light.
  const many = small ? 60 : 130;
  const specks = new THREE.BufferGeometry();
  specks.setAttribute("position", new THREE.BufferAttribute(new Float32Array(many * 3), 3));
  const dust = new THREE.Points(specks, new THREE.PointsMaterial({ map: glow, color: "#ffdca6", size: 0.07, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  dust.renderOrder = 12;
  dust.frustumCulled = false;
  scene.add(dust);

  let kept: THREE.Texture[] = [];
  let [asked, tall, clock, told] = [0, false, 0, 0];
  const sway = { x: 0, y: 0 };

  const it = {
    async theme() {
      const mine = ++asked;
      const dark = document.documentElement.classList.contains("dark");
      const t = dark ? "night" : "day";
      const got = await Promise.all([picture(`arches/${t}-far`), picture(`arches/${t}${small ? "-small" : ""}`)]);
      if (mine !== asked) {
        got.forEach((x) => x.dispose());
        return;
      }
      kept.forEach((x) => x.dispose());
      kept = got;
      // On a tall window one looks a little past the foot of the picture, where the floor goes on.
      renderer.setClearColor(new THREE.Color(dark ? "#574e63" : "#c9b1a7"));
      [far.value, near.value] = got;
      shared.night.value = dark ? 1 : 0;
      sun.intensity = dark ? 1.1 : 2.2;
      sky.intensity = dark ? 0.7 : 1.2;
      scene.environmentIntensity = dark ? 0.6 : 1;
      for (const { pool, shine } of both) {
        pool.material.opacity = dark ? 0.5 : 0.34;
        shine.material.opacity = dark ? 0.26 : 0.2;
      }
    },

    size(w: number, h: number) {
      renderer.setPixelRatio(Math.min(ratio, Math.sqrt(most() / (w * h))));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      tall = camera.aspect < 1;
    },

    draw(p: number, come: number, now: number, x: number, y: number, past: number, calm: boolean) {
      shared.time.value = now;
      const k = calm ? 1 : Math.min(1, past * 3);
      sway.x += ((calm ? 0 : x) - sway.x) * k;
      sway.y += ((calm ? 0 : y) - sway.y) * k;
      const go = ease(0.08, 0.36, p);
      const aside = tall ? 0 : go;
      // Closer by the lens, so that there is room to look aside within the picture.
      camera.fov = (Math.atan(TAN * Math.min(1, WIDE / camera.aspect) * (0.95 - aside * 0.12)) * 360) / Math.PI;
      camera.position.set(sway.x * 0.22, EYE.y - sway.y * 0.14, EYE.z + (1 - come) * 0.4 - go * 0.12);
      camera.lookAt(LOOK.x + sway.x * 0.2 - aside * 1.1, LOOK.y - (tall ? go * 0.8 : 0), LOOK.z);
      camera.updateProjectionMatrix();

      // Apart, together, and what is different comes forward.
      clock = (clock + (calm ? 0 : past)) % ROUND;
      const close = calm ? 0 : ease(2.2, 4, clock) - ease(8.6, 10.4, clock);
      const lift = calm ? 0.3 : ease(4, 5, clock) - ease(7.7, 8.6, clock);
      told = calm ? 1 : Math.max(told, ease(4, 5, clock));

      // On a phone there is only room for both when they are small.
      const room = tall ? Math.min(1, (camera.aspect * TAN * EYE.z * 0.95) / (APART + W / 2 + 0.3)) : 1;
      const scale = tall ? lerp(room, Math.min(1.08, (room * (APART + W / 2)) / (W / 2 + 0.2)), close) : 1.1 - aside * 0.08;
      stand.position.x = aside * 0.7;
      stand.scale.setScalar(scale * lerp(0.94, 1, come));
      both.forEach(({ group, glass, text, empty, own, pool }, n) => {
        const side = n ? 1 : -1;
        const off = side * APART * (1 - close);
        group.position.set(off, calm ? 0 : Math.sin(now * 0.8 + n * 2) * 0.012, n * 0.1 * close);
        group.rotation.y = calm ? 0 : -side * 0.16 * (1 - close) + Math.sin(now * 0.4 + n) * 0.02 * (1 - close);
        glass.uniforms.much.value = n ? lerp(0.9, 0.78, close) : 0.9;
        // Under the other its words are the same, and would only blur them.
        text.opacity = n ? 1 : 1 - ease(0.8, 1, close);
        empty.opacity = told * (1 - ease(0.5, 0.9, close)) * 0.85;
        for (const w of own) {
          const up = ease(0, 1, lift);
          w.group.position.set(w.x, w.y, 0.06 + up * 0.75);
          w.group.scale.setScalar(1 + up * 0.22);
          w.halo.material.opacity = told * 0.3 + up * 0.55;
          w.halo.scale.setScalar(1 + up * 0.3 + (calm ? 0 : Math.sin(now * 1.8) * 0.04));
          // It turns a little in the light, so that the gold is seen.
          w.group.rotation.set(calm ? 0 : Math.sin(now * 0.9) * 0.07 * up, calm ? 0 : Math.sin(now * 0.7) * 0.16 * up, 0);
        }
        pool.position.x = stand.position.x + off * scale;
        pool.position.z = 1.4;
      });

      const spot = specks.attributes.position;
      for (let i = 0; i < many; i++) {
        const [a, b, c] = [some(i * 1.9), some(i * 4.3), some(i * 6.1)];
        spot.setXYZ(i, (a - 0.5) * 10 + Math.sin(now * 0.2 + i) * 0.4, ((b + now * (0.006 + a * 0.012)) % 1) * 7, lerp(-10, 8, c));
      }
      spot.needsUpdate = true;
      renderer.render(scene, camera);
    },

    dispose() {
      asked = -1;
      kept.forEach((x) => x.dispose());
      for (const { own } of both) for (const w of own) w.map.dispose();
      clear(scene);
      lattice.dispose();
      masks.dispose();
      air.dispose();
      renderer.dispose();
    },
  } satisfies Drawn;
  it.size(canvas.clientWidth, canvas.clientHeight);
  await it.theme();
  await renderer.compileAsync(scene, camera).catch(() => {});
  return it;
}
