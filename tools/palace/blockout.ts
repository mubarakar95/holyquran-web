import * as THREE from "three";
import { EYE, palace } from "./shape";

/*
 * Bundle this for a blank page. `render()` draws the plain model that the
 * pictures were made from, at 1920 by 1080, and `depth(layer)` gives how far
 * off each part of it is, in 256ths and base64, which bake.mjs reads.
 */

const LAYERS: Record<string, string[]> = {
  palace: ["path", "water", "rim", "terrace", "terrace-ring", "arcade", "arcade-band", "cornice", "column", "dome", "drum", "finial"],
  middle: ["steps", "stand", "stand-top", "pot", "trunk", "tree", "orange", "roses"],
  gate: ["gate", "gate-band"],
};
const parts = palace();
const camera = new THREE.PerspectiveCamera(EYE.fov, EYE.wide, 0.1, 400);
camera.position.set(...EYE.at);
camera.lookAt(...EYE.to);
camera.updateMatrixWorld();

function render() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(1920, 1080);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#f4c9b0");
  scene.fog = new THREE.Fog("#f4cbb8", 25, 130);
  const sun = new THREE.DirectionalLight("#ffd9a8", 3.4);
  sun.position.set(-14, 16, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, far: 80 });
  scene.add(sun, new THREE.HemisphereLight("#cfc4ff", "#ffcfae", 1.7));
  for (const [name, color, geometry] of parts) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, side: THREE.DoubleSide }));
    mesh.castShadow = name !== "cloud";
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  renderer.render(scene, camera);
  document.body.append(renderer.domElement);
}

function depth(layer: string, w = 1360, h = 765) {
  const renderer = new THREE.WebGLRenderer();
  const scene = new THREE.Scene();
  const far = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: "varying float z; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); z = -p.z; gl_Position = projectionMatrix * p; }",
    fragmentShader: "varying float z; void main() { gl_FragColor = vec4(z, 0.0, 0.0, 1.0); }",
  });
  for (const [name, , geometry] of parts) if (LAYERS[layer].includes(name)) scene.add(new THREE.Mesh(geometry, far));
  const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType });
  renderer.setRenderTarget(target);
  renderer.setClearColor(0, 0);
  renderer.clear();
  renderer.render(scene, camera);
  const read = new Float32Array(w * h * 4);
  renderer.readRenderTargetPixels(target, 0, 0, w, h, read);
  const out = new Uint16Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[(h - 1 - y) * w + x] = Math.round(read[(y * w + x) * 4] * 256);
  const bytes = new Uint8Array(out.buffer);
  let text = "";
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
}
Object.assign(window, { render, depth });
