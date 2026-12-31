import * as THREE from "three";
import { studio } from "@/components/journey/film/kit";
import { mushaf, type Lettering } from "@/components/journey/film/mushaf";
import { clamp, ease, lerp, some } from "@/components/journey/film/time";

/*
 * The palace over the clouds. Its pictures were made from a plain model of it,
 * and tools/palace cut them into layers and measured how far off each part is.
 * Here every layer is laid over a grid that has that depth, so the camera goes
 * about in the picture as it would in the place.
 */

/** Where the pictures were taken from: tools/palace/shape.ts. */
const EYE = new THREE.Vector3(0, 2.7, 17);
const LOOK = new THREE.Vector3(0, 3.35, 0);
const TAN = Math.tan((20 * Math.PI) / 180);
const WIDE = 16 / 9;
const GRID = [192, 108] as const;
/** The middle of the mushaf, which stands over the carved stand. */
const BOOK = new THREE.Vector3(0, 2.62, 0);
/** On a tall screen the picture is the lower part of it, with more sky over it. */
const TALL = 0.72;

const VERTEX = `varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FAR = `varying vec2 v; uniform sampler2D map; uniform float time, night;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  // The clouds go by slowly, faster the lower they are.
  float low = smoothstep(0.52, 0.3, v.y) * smoothstep(0.17, 0.27, v.y);
  float a = fract(time * 0.02), b = fract(a + 0.5);
  vec2 way = vec2(0.028, 0.0) * low;
  vec3 c = mix(texture2D(map, v + way * (a - 0.5)).rgb, texture2D(map, v + way * (b - 0.5)).rgb, abs(a - 0.5) * 2.0);
  // A star is a point that is brighter than the sky round it.
  float star = smoothstep(0.1, 0.3, dot(c - texture2D(map, v, 4.0).rgb, vec3(0.33))) * night * smoothstep(0.62, 0.7, v.y);
  c *= 1.0 + star * 0.9 * sin(time * 2.2 + hash(floor(v * 90.0)) * 40.0);
  gl_FragColor = vec4(c, 1.0);
}`;
const PALACE = `varying vec2 v; uniform sampler2D map, masks; uniform float time;
void main() {
  // The water in the channel and the ring.
  vec2 p = vec2(abs(v.x - 0.5), v.y);
  float wet = smoothstep(0.012, 0.0, p.x - mix(0.062, 0.034, smoothstep(0.0, 0.19, p.y))) * smoothstep(0.2, 0.16, p.y);
  wet = max(wet, smoothstep(1.0, 0.8, length((v - vec2(0.5, 0.217)) / vec2(0.125, 0.03))));
  vec2 to = vec2(sin(v.y * 420.0 + time * 1.7) + sin(v.y * 230.0 - time * 1.1 + v.x * 60.0), sin(v.x * 190.0 + time * 1.3)) * vec2(0.0011, 0.0007) * wet;
  float a = texture2D(masks, v).r;
  gl_FragColor = vec4(texture2D(map, v + to).rgb, a);
}`;
const FRONT = `varying vec2 v; uniform sampler2D map, masks; uniform vec3 part; uniform float time, share;
void main() {
  // The leaves and the roses move in the air, and the stone does not.
  float x = abs(v.x - 0.5);
  float tree = smoothstep(0.32, 0.38, v.y) * smoothstep(0.1, 0.13, x) * step(x, 0.3);
  float rose = smoothstep(0.1, 0.22, v.y) * smoothstep(0.22, 0.27, x) * step(v.y, 0.32);
  vec2 to = vec2(sin(time * 0.9 + v.x * 30.0 + v.y * 14.0) + 0.5 * sin(time * 2.3 + v.x * 90.0), 0.6 * sin(time * 1.3 + v.x * 50.0)) * 0.0011 * max(tree, rose) * part.g;
  float a = dot(texture2D(masks, v + to).rgb, part) * share;
  gl_FragColor = vec4(texture2D(map, v + to).rgb, a);
}`;

const eye = new THREE.PerspectiveCamera(40, WIDE);
eye.position.copy(EYE);
eye.lookAt(LOOK);
eye.updateMatrixWorld();
const [ACROSS, UP, AHEAD] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
eye.matrixWorld.extractBasis(ACROSS, UP, AHEAD);
AHEAD.negate();

/** What is so far behind a point of the picture, which is measured from its lower left. */
function behind(u: number, v: number, far: number) {
  return EYE.clone().addScaledVector(AHEAD, far).addScaledVector(ACROSS, (u * 2 - 1) * TAN * WIDE * far).addScaledVector(UP, (v * 2 - 1) * TAN * far);
}

/** A sheet through the picture, from v0 to v1, with a depth of its own at each point. */
function sheet(nx: number, ny: number, depth: (x: number, y: number, v: number) => number, v0 = 0, v1 = 1, u0 = 0, u1 = 1) {
  const g = new THREE.PlaneGeometry(1, 1, nx - 1, ny - 1);
  const [at, uv] = [g.attributes.position, g.attributes.uv];
  for (let y = 0; y < ny; y++)
    for (let x = 0; x < nx; x++) {
      const [u, v] = [lerp(u0, u1, x / (nx - 1)), lerp(v1, v0, y / (ny - 1))];
      const p = behind(u, v, depth(x, y, v));
      at.setXYZ(y * nx + x, p.x, p.y, p.z);
      uv.setXY(y * nx + x, u, v);
    }
  g.computeBoundingSphere();
  return g;
}

function drawn(w: number, h: number, draw: (pen: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  return new THREE.CanvasTexture(canvas);
}

/** A soft bank of cloud, which is many puffs. */
const cloud = (seed: number) =>
  drawn(512, 256, (pen) => {
    for (let i = 0; i < 46; i++) {
      const [a, b, c] = [some(seed + i), some(seed + i * 3.1), some(seed + i * 7.7)];
      const x = 256 + (a - 0.5) * 330;
      const y = 150 - (1 - Math.abs(a - 0.5) * 2) * b * 70;
      const r = 26 + c * 52;
      const puff = pen.createRadialGradient(x, y, 0, x, y, r);
      puff.addColorStop(0, "rgba(255,255,255,.2)");
      puff.addColorStop(1, "rgba(255,255,255,0)");
      pen.fillStyle = puff;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });

export interface Cast extends Lettering {
  /** The title, in one line and in two, and its lettering. */
  title: string[];
  face: string;
}

export async function palace(canvas: HTMLCanvasElement, cast: Cast) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const ratio = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5);
  const loader = new THREE.TextureLoader();
  const picture = async (name: string) => {
    const t = await loader.loadAsync(`/landing/palace/${name}.webp`);
    t.anisotropy = 4;
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
    return t;
  };
  const [masks, depth] = await Promise.all([
    picture("masks"),
    fetch("/landing/palace/depth.bin").then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("No depth")))).then((b) => new Uint16Array(b)),
    document.fonts.load(`60px ${cast.family}`, cast.cover).catch(() => []),
  ]);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, WIDE, 0.1, 400);
  const time = { value: 0 };
  const night = { value: 0 };
  const share = { value: 1 };
  const [gw, gh] = GRID;
  const deep = (layer: number) => (x: number, y: number) => depth[layer * gw * gh + y * gw + x] / 256;
  const layer = (order: number, geometry: THREE.BufferGeometry, fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => {
    const own: Record<string, THREE.IUniform> = { map: { value: null }, masks: { value: masks }, time, ...uniforms };
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms: own, transparent: order > 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return own;
  };
  // The sky goes on over the picture and to both sides of it.
  const far = layer(0, sheet(25, 40, (_, __, v) => lerp(44, 130, clamp((v - 0.2) / 0.4)), 0, 1.95, -0.3, 1.3), FAR, { night });
  const stone = layer(3, sheet(gw, gh, deep(0)), PALACE, {});
  const middle = layer(5, sheet(gw, gh, deep(1)), FRONT, { part: { value: new THREE.Vector3(0, 1, 0) }, share: { value: 1 } });
  const gate = layer(9, sheet(gw, gh, deep(2)), FRONT, { part: { value: new THREE.Vector3(0, 0, 1) }, share });

  // The title stands in the sky, with the dome before it.
  const title = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, opacity: 0 }));
  title.renderOrder = 1;
  title.quaternion.copy(eye.quaternion);
  scene.add(title);
  let ink = "#2a0f2e";
  let tall = false;
  const write = () => {
    const lines = tall ? cast.title : [cast.title.join(" ")];
    const size = 260;
    const face = `700 ${size}px ${cast.face}`;
    let across = 1;
    const map = drawn(2, 2, (pen) => {
      pen.font = face;
      pen.letterSpacing = `${-size * 0.052}px`;
      across = Math.max(...lines.map((l) => pen.measureText(l).width)) + 40;
    });
    map.dispose();
    const high = size * (lines.length * 0.98 + 0.3);
    const made = drawn(Math.ceil(across), Math.ceil(high), (pen) => {
      pen.font = face;
      pen.letterSpacing = `${-size * 0.052}px`;
      pen.textAlign = "center";
      pen.fillStyle = ink;
      lines.forEach((l, i) => pen.fillText(l, across / 2 - size * 0.026, size * (0.93 + i * 0.98)));
    });
    made.colorSpace = THREE.SRGBColorSpace;
    made.anisotropy = 8;
    title.material.map?.dispose();
    title.material.map = made;
    title.material.needsUpdate = true;
    const off = 60;
    const share = tall ? Math.min(0.62, (camera.aspect / TALL / WIDE) * 0.86) : 0.505;
    const w = share * 2 * TAN * WIDE * off;
    title.scale.set(w, (w * high) / across, 1);
    title.userData.at = behind(0.5, tall ? 0.98 : high < 700 ? 0.722 : 0.748, off);
  };

  // Banks of cloud, before and behind the palace.
  const banks = Array.from({ length: small ? 6 : 10 }, (_, i) => {
    const near = i % 5 === 0;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({ map: cloud(i * 91 + 7), transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    mesh.renderOrder = near ? 7 : 2;
    const side = i % 2 ? 1 : -1;
    const at = near ? new THREE.Vector3(side * 7.2, 0.1, 3) : new THREE.Vector3((some(i * 5.3) - 0.5) * 60, lerp(-3, 2, some(i * 2.9)), -20 - some(i * 8.1) * 24);
    const big = near ? 5 : 11 + some(i) * 8;
    mesh.scale.setScalar(big);
    scene.add(mesh);
    return { mesh, at, near, pace: 0.3 + some(i * 4.4) * 0.5 };
  });

  // Light from the left, over the terrace.
  const beam = drawn(256, 256, (pen) => {
    for (const [x, w, a] of [[60, 40, 0.5], [120, 26, 0.3], [178, 46, 0.45]]) {
      const g = pen.createLinearGradient(x - w, 0, x + w, 0);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, `rgba(255,255,255,${a})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      pen.fillStyle = g;
      pen.fillRect(x - w, 0, w * 2, 256);
    }
    pen.globalCompositeOperation = "destination-in";
    const down = pen.createLinearGradient(0, 0, 0, 256);
    down.addColorStop(0, "rgba(0,0,0,0)");
    down.addColorStop(0.25, "#000");
    down.addColorStop(1, "rgba(0,0,0,0)");
    pen.fillStyle = down;
    pen.fillRect(0, 0, 256, 256);
  });
  const light = new THREE.Mesh(new THREE.PlaneGeometry(9, 13), new THREE.MeshBasicMaterial({ map: beam, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  light.position.set(-2.6, 4.2, 2.5);
  light.rotation.z = -0.62;
  light.renderOrder = 8;
  scene.add(light);

  // The mushaf, with a glow behind it.
  const halo = drawn(256, 256, (pen) => {
    const g = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(255,236,196,1)");
    g.addColorStop(0.35, "rgba(255,214,150,.42)");
    g.addColorStop(1, "rgba(255,190,120,0)");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 256, 256);
  });
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  aura.renderOrder = 4;
  aura.position.copy(BOOK).setZ(-0.8);
  const shade = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: drawn(128, 128, (pen) => {
    const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(40,14,20,.6)");
    g.addColorStop(1, "rgba(40,14,20,0)");
    pen.fillStyle = g;
    pen.fillRect(0, 0, 128, 128);
  }), transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  shade.position.set(0, 1.55, 0);
  shade.scale.set(1.15, 1, 0.6);
  shade.renderOrder = 6;
  scene.add(aura, shade);
  const book = mushaf(cast);
  book.group.scale.setScalar(1.16);
  book.group.traverse((o) => {
    o.renderOrder = 6;
    // Its ribbon would hang down over the stand.
    if (o instanceof THREE.Mesh && o.geometry.type === "PlaneGeometry" && o.geometry.parameters?.height === 0.62) o.visible = false;
    // It is drawn after the layers, so it goes with what is see-through.
    if (o instanceof THREE.Mesh) (o.material as THREE.Material).transparent = true;
  });
  scene.add(book.group);
  const sun = new THREE.DirectionalLight("#ffd9ae", 2.4);
  sun.position.set(-6, 6, 9);
  const sky = new THREE.HemisphereLight("#e9dcff", "#ffcfb0", 1);
  scene.add(sun, sky);
  const room = studio(renderer, "#c9b4e6", "#ffcfa6", "#b98a78", [[-6, 5, 7, 5, 5, "#ffe6c0", 7], [7, 3, 5, 3, 7, "#d9c8ff", 3], [0, 8, 2, 8, 2, "#ffffff", 3]]);
  scene.environment = room.texture;

  // Petals on the air.
  const many = small ? 26 : 54;
  const leaf = new THREE.Shape();
  leaf.moveTo(0, -0.5);
  leaf.bezierCurveTo(0.55, -0.2, 0.45, 0.45, 0, 0.5);
  leaf.bezierCurveTo(-0.45, 0.45, -0.55, -0.2, 0, -0.5);
  const petals = new THREE.InstancedMesh(new THREE.ShapeGeometry(leaf, 5), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }), many);
  petals.renderOrder = 10;
  petals.frustumCulled = false;
  scene.add(petals);
  const one = new THREE.Object3D();

  let kept: Record<string, THREE.Texture> = {};
  let asked = 0;
  let [wide, high] = [1, 1];
  const sway = { x: 0, y: 0 };
  const spot = new THREE.Vector3();

  const it = {
    /** Puts on the hour that goes with the theme. */
    async theme() {
      const mine = ++asked;
      const dark = document.documentElement.classList.contains("dark");
      const [t, sharp] = [dark ? "night" : "day", small ? "-small" : ""];
      const [a, b, c] = await Promise.all([picture(`${t}-far`), picture(`${t}-palace${sharp}`), picture(`${t}-front${sharp}`)]);
      if (mine !== asked) return [a, b, c].forEach((x) => x.dispose());
      Object.values(kept).forEach((x) => x.dispose());
      kept = { a, b, c };
      far.map.value = a;
      stone.map.value = b;
      middle.map.value = gate.map.value = c;
      night.value = dark ? 1 : 0;
      ink = dark ? "#fff6ea" : "#2a0f2e";
      write();
      sun.intensity = dark ? 0.7 : 2.4;
      sun.color.set(dark ? "#b9c4ff" : "#ffd9ae");
      sky.intensity = dark ? 0.5 : 1;
      scene.environmentIntensity = dark ? 0.5 : 0.95;
      light.material.color.set(dark ? "#5a6cc0" : "#ffd9a0");
      light.material.opacity = dark ? 0.22 : 0.34;
      aura.material.opacity = dark ? 0.7 : 0.4;
      for (const { mesh, near } of banks) {
        mesh.material.color.set(dark ? "#7f8fc4" : "#fff0e6");
        mesh.material.opacity = near ? 0.45 : dark ? 0.3 : 0.38;
      }
      petals.material.color.set(dark ? "#d98aa8" : "#f3a3b6");
    },

    size(w: number, h: number) {
      const was = `${tall}${high < 700}`;
      [wide, high] = [w, h];
      renderer.setPixelRatio(Math.min(ratio, 2600 / w));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      tall = camera.aspect < 1;
      // The gate's sides are out of view on a tall screen, so its top would hang there alone.
      share.value = tall ? 0 : 1;
      if (tall) {
        camera.fov = (Math.atan(TAN / TALL) * 360) / Math.PI;
      } else camera.fov = (Math.atan((TAN * Math.min(1, WIDE / camera.aspect)) * 0.965) * 360) / Math.PI;
      if (kept.a && was !== `${tall}${h < 700}`) write();
    },

    /** One moment: `p` is how far the page has gone in it, and `come` how far it has arrived. */
    draw(p: number, come: number, now: number, x: number, y: number, past: number, calm: boolean) {
      time.value = now;
      const k = calm ? 1 : Math.min(1, past * 3);
      sway.x += ((calm ? 0 : x) - sway.x) * k;
      sway.y += ((calm ? 0 : y) - sway.y) * k;
      const go = ease(0.04, 0.86, p);
      const open = ease(0.22, 0.8, p);
      camera.position.set(EYE.x + sway.x * lerp(0.42, 0.3, go), lerp(EYE.y, 2.72, go) - sway.y * 0.16 + (calm ? 0 : Math.sin(now * 0.32) * 0.05), lerp(EYE.z, tall ? 8.4 : 6.6, go) - (1 - come) * 1.6);
      spot.lerpVectors(LOOK, BOOK, go);
      spot.y += tall ? 0.15 * go : 0;
      camera.lookAt(spot.x + sway.x * 0.16, spot.y, spot.z);
      // On a tall screen the view is moved up, to leave the title its sky.
      const lift = tall ? ((1 - TALL) / 2) * high * (1 - go * 0.55) : 0;
      if (lift) camera.setViewOffset(wide, high, 0, -lift, wide, high);
      else if (camera.view) camera.clearViewOffset();
      camera.updateProjectionMatrix();

      const said = ease(0.15, 0.95, come) * (1 - ease(0.2, 0.42, p));
      title.material.opacity = said;
      title.position.copy(title.userData.at).addScaledVector(UP, (1 - ease(0, 1, come)) * -7 + go * 9);

      for (const { mesh, at, near, pace } of banks) {
        mesh.position.copy(at);
        const drift = now * pace * (near ? 0.12 : 0.5);
        if (near) mesh.position.x += Math.sin(drift) * 0.9 + Math.sign(at.x) * ((1 - come) * -5 + go * 3);
        else mesh.position.x = ((((at.x + drift + 45) % 90) + 90) % 90) - 45;
        mesh.quaternion.copy(camera.quaternion);
      }
      light.scale.x = 1 + Math.sin(now * 0.24) * 0.12;

      const hover = calm ? 0 : Math.sin(now * 0.9) * 0.035;
      book.group.position.copy(BOOK);
      book.group.position.y += hover + (1 - come) * 0.5;
      book.group.rotation.set(-0.06 - open * 0.1, (1 - open) * (0.34 + (calm ? 0 : Math.sin(now * 0.45) * 0.2)) + sway.x * 0.12, 0);
      book.update(open, lerp(0.05, night.value ? 0.62 : 0.42, open));
      aura.scale.setScalar(lerp(0.72, 1.3, open) * (1 + (calm ? 0 : Math.sin(now * 1.1) * 0.02)));
      aura.quaternion.copy(camera.quaternion);
      shade.material.opacity = 1 - hover * 6;

      for (let i = 0; i < many; i++) {
        const [a, b, c] = [some(i * 1.7), some(i * 3.3), some(i * 5.9)];
        const fall = (b + now * (0.018 + c * 0.018)) % 1;
        one.position.set((a - 0.5) * 15 + Math.sin(now * 0.5 + i) * 0.7 + fall * 2.4, lerp(7.5, -0.4, fall), lerp(-5, 11, c));
        one.rotation.set(now * (0.5 + a) + i, now * (0.4 + b), i);
        one.scale.setScalar(lerp(0.07, 0.13, a) * Math.min(1, fall * 8, (1 - fall) * 8) * (calm ? 0 : 1));
        one.updateMatrix();
        petals.setMatrixAt(i, one.matrix);
      }
      petals.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
    },

    dispose() {
      asked = -1;
      Object.values(kept).forEach((x) => x.dispose());
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        for (const m of [o.material].flat() as THREE.Material[]) {
          for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
          m.dispose();
        }
      });
      masks.dispose();
      room.dispose();
      renderer.dispose();
    },
  };
  it.size(canvas.clientWidth, canvas.clientHeight);
  await it.theme();
  await renderer.compileAsync(scene, camera).catch(() => {});
  return it;
}
export type Palace = Awaited<ReturnType<typeof palace>>;
