import * as THREE from "three";

/*
 * The phones that the app is shown on, as plain models: a phone from its front
 * and from its back, and one that opens like a book. Their screens are flat
 * green and stand on flat blue, so that bake-devices.mjs can take both away.
 * Sizes are in millimetres.
 */
const slab = (w: number, h: number, r: number | [number, number]) => {
  const [a, b] = Array.isArray(r) ? r : [r, r];
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + a, -h / 2);
  s.lineTo(w / 2 - b, -h / 2);
  if (b) s.absarc(w / 2 - b, -h / 2 + b, b, -Math.PI / 2, 0, false);
  s.lineTo(w / 2, h / 2 - b);
  if (b) s.absarc(w / 2 - b, h / 2 - b, b, 0, Math.PI / 2, false);
  s.lineTo(-w / 2 + a, h / 2);
  if (a) s.absarc(-w / 2 + a, h / 2 - a, a, Math.PI / 2, Math.PI, false);
  s.lineTo(-w / 2, -h / 2 + a);
  if (a) s.absarc(-w / 2 + a, -h / 2 + a, a, Math.PI, Math.PI * 1.5, false);
  return s;
};
const solid = (w: number, h: number, r: number | [number, number], d: number, e: number) =>
  new THREE.ExtrudeGeometry(slab(w - 2 * e, h - 2 * e, r), { depth: d - 2 * e, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelSegments: 5, curveSegments: 20 }).translate(0, 0, e - d / 2);
const flat = (c: string) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
const metal = (c: string, rough = 0.3) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0.4 });
const GREEN = flat("#00ff00");

function phone(back: boolean) {
  const g = new THREE.Group();
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    g.add(mesh);
  };
  const [W, H, D] = [71.9, 150, 8.8];
  const body = metal(back ? "#6d2450" : "#6d2450");
  put(solid(W, H, 15.5, D, 1.4), body);
  put(new THREE.ShapeGeometry(slab(W - 2, H - 2, 15.6), 20), flat("#060507"), 0, 0, D / 2 + 0.1);
  put(new THREE.ShapeGeometry(slab(W - 5, H - 5, 14.2), 20), GREEN, 0, 0, D / 2 + 0.2);
  put(new THREE.ShapeGeometry(slab(20, 5.8, 2.9), 20), flat("#060507"), 0, H / 2 - 8, D / 2 + 0.3);
  for (const [y, l] of [[40, 8], [25, 12], [10, 12]]) put(solid(1.6, l, 0.4, 3, 0.4), body, -W / 2, y, 0);
  put(solid(1.6, 18, 0.4, 3, 0.4), body, W / 2, 24, 0);
  if (back) {
    // The raised part across its whole back, with three lenses on it.
    put(solid(W - 2, 40, 15, 4, 1.4), metal("#7a2b5a"), 0, H / 2 - 21.5, -D / 2 - 1.2);
    for (const [x, y] of [[24, -11], [24, -31], [6.5, -21]]) {
      put(new THREE.CylinderGeometry(8.6, 8.8, 3.4, 48).rotateX(Math.PI / 2), metal("#8d4470"), x, H / 2 - y * -1 , -D / 2 - 4);
      put(new THREE.CylinderGeometry(7.2, 7.2, 3.6, 48).rotateX(Math.PI / 2), flat("#0a0a12"), x, H / 2 - y * -1, -D / 2 - 4.1);
    }
    put(new THREE.CylinderGeometry(3, 3, 1, 24).rotateX(Math.PI / 2), flat("#fff3d8"), -24, H / 2 - 12, -D / 2 - 3);
    put(new THREE.CylinderGeometry(2.4, 2.4, 1, 24).rotateX(Math.PI / 2), flat("#0a0a12"), -24, H / 2 - 30, -D / 2 - 3);
  }
  return g;
}

function duo() {
  const g = new THREE.Group();
  const [W, H, D, R, FOLD] = [82.3, 117.8, 5.2, 13, 0.24];
  for (const side of [-1, 1]) {
    const half = new THREE.Group();
    const at = side * (W / 2);
    const put = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(at + x, y, z);
      half.add(mesh);
    };
    const r: [number, number] = side < 0 ? [R, 0] : [0, R];
    const inner = (e: number): [number, number] => (side < 0 ? [R - e, 0] : [0, R - e]);
    put(solid(W, H, r, D, 0.9), metal("#e6e1dc", 0.15), 0, 0, -D / 2);
    put(new THREE.ShapeGeometry(slab(W - 0.8, H - 1.6, inner(0.6)), 20), flat("#060507"), side * -0.4, 0, 0.1);
    put(new THREE.ShapeGeometry(slab(W - 4, H - 8, inner(3)), 20), GREEN, side * -2, 0, 0.2);
    half.rotation.y = -side * FOLD;
    g.add(half);
  }
  return g;
}

/** Draws one of the two pictures: the phones, or the one that opens. */
export function render(which: "phones" | "duo") {
  const [w, h] = [1920, 1080];
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(w, h);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0000ff");
  const camera = new THREE.PerspectiveCamera(14, w / h, 200, 1500);
  const add = (g: THREE.Group, x: number, y: number, turn: number, tip = 0) => {
    g.position.set(x, y, 0);
    g.rotation.set(tip, turn, 0);
    scene.add(g);
  };
  if (which === "phones") {
    camera.position.set(0, 30, 700);
    add(phone(false), -62, 0, 0.42);
    add(phone(true), 62, 0, Math.PI + 0.42);
  } else {
    camera.position.set(0, 60, 640);
    add(duo(), 0, 0, 0.1);
  }
  camera.lookAt(0, 0, 0);
  const sun = new THREE.DirectionalLight("#ffe2c0", 3);
  sun.position.set(-300, 400, 500);
  scene.add(sun, new THREE.HemisphereLight("#fff4ea", "#b98a78", 2.4));
  renderer.render(scene, camera);
  document.body.append(renderer.domElement);
}
Object.assign(window, { render });
