import * as THREE from "three";
import { lerp, some } from "@/components/journey/film/time";

/*
 * The pictures of the palace were made from a plain model of it, and
 * tools/palace cut them into layers and measured how far off each part is.
 * Every layer is laid over a grid that has that depth, so the camera goes about
 * in the picture as it would in the place.
 */
export const GRID = [192, 108] as const;
export const WIDE = 16 / 9;
/** The most points that a scene is drawn with, however large the window is. A device that cannot keep up is given fewer. */
const MOST = 1.8e6;
const LEAST = 0.45e6;
let fine = MOST;
export const most = () => fine;
/** Draws with fewer points from now on. Tells whether there were any to spare. */
export function coarser() {
  if (fine <= LEAST) return false;
  fine = Math.max(LEAST, fine * 0.65);
  return true;
}
export const VERTEX = `varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** Where a picture was taken from. */
export function view(at: THREE.Vector3, to: THREE.Vector3, fov: number) {
  const eye = new THREE.PerspectiveCamera(fov, WIDE);
  eye.position.copy(at);
  eye.lookAt(to);
  eye.updateMatrixWorld();
  const tan = Math.tan((fov * Math.PI) / 360);
  const [across, up, ahead] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  eye.matrixWorld.extractBasis(across, up, ahead);
  ahead.negate();
  /** What is so far behind a point of the picture, which is measured from its lower left. */
  const behind = (u: number, v: number, far: number) =>
    at.clone().addScaledVector(ahead, far).addScaledVector(across, (u * 2 - 1) * tan * WIDE * far).addScaledVector(up, (v * 2 - 1) * tan * far);
  /** A sheet through the picture, from v0 to v1, with a depth of its own at each point. */
  const sheet = (nx: number, ny: number, depth: (x: number, y: number, v: number) => number, v0 = 0, v1 = 1, u0 = 0, u1 = 1) => {
    const g = new THREE.PlaneGeometry(1, 1, nx - 1, ny - 1);
    const [place, uv] = [g.attributes.position, g.attributes.uv];
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        const [u, v] = [lerp(u0, u1, x / (nx - 1)), lerp(v1, v0, y / (ny - 1))];
        const p = behind(u, v, depth(x, y, v));
        place.setXYZ(y * nx + x, p.x, p.y, p.z);
        uv.setXY(y * nx + x, u, v);
      }
    return g;
  };
  return { tan, up, behind, sheet, turn: eye.quaternion };
}

/** A picture, which is made ready away from the page, so the page does not stop for it. */
export async function picture(path: string) {
  const got = await fetch(`/landing/${path}.webp`);
  if (!got.ok) throw new Error(`No ${path}`);
  const image = await createImageBitmap(await got.blob(), { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const t = new THREE.Texture(image);
  t.flipY = false;
  t.needsUpdate = true;
  // Once it is on the graphics card, it is not kept twice.
  t.onUpdate = () => {
    image.close();
    t.onUpdate = null;
  };
  t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  return t;
}
/** How far off each layer is, on the grid. */
export async function depths(path: string) {
  const got = await fetch(`/landing/${path}/depth.bin`);
  if (!got.ok) throw new Error("No depth");
  const all = new Uint16Array(await got.arrayBuffer());
  return (layer: number) => (x: number, y: number) => all[(layer * GRID[1] + y) * GRID[0] + x] / 256;
}

export function drawn(w: number, h: number, draw: (pen: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  return new THREE.CanvasTexture(canvas);
}

/** A soft bank of cloud, which is many puffs. */
export const cloud = (seed: number) =>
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

/** Lets go of everything in a scene. */
export function clear(scene: THREE.Scene) {
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as THREE.Material[]) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
      m.dispose();
    }
  });
}

/** What useScene draws. */
export interface Drawn {
  theme(): Promise<void>;
  size(w: number, h: number): void;
  /** One moment: `p` is how far the page has gone in it, and `come` how far it has arrived. */
  draw(p: number, come: number, now: number, x: number, y: number, past: number, calm: boolean): void;
  /** Whether a calm page has something to move all the same. */
  busy?(): boolean;
  dispose(): void;
}
