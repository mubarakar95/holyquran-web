import * as THREE from "three";

/** The letters of the journey, whose Latin was drawn to stand beside Arabic. */
export const DISPLAY = `"El Messiri", Georgia, serif`;

export type Pen = CanvasRenderingContext2D;

/** A picture drawn by hand. */
export function drawing(w: number, h: number, draw: (pen: Pen) => void, colour = true) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const t = new THREE.CanvasTexture(canvas);
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The path of a star. Eight points and 0.76 make the one that ends a hizb. */
export function star(pen: Pen, x: number, y: number, r: number, points = 8, inner = 0.76, turn = 0) {
  pen.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const [a, far] = [turn + (i / points) * Math.PI, i % 2 ? r * inner : r];
    pen.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
  }
  pen.closePath();
}

/** A sunburst of crossing lines, as on the first page of an old mushaf. */
export function shamsa(pen: Pen, x: number, y: number, r: number, thin = r * 0.012) {
  const n = 16;
  const at = (i: number, far = r * 0.8) => [x + Math.cos((i / n) * Math.PI * 2) * far, y + Math.sin((i / n) * Math.PI * 2) * far] as const;
  pen.save();
  pen.lineJoin = "round";
  pen.lineWidth = thin;
  for (const k of [4, 5, 6, 7]) {
    pen.beginPath();
    for (let i = 0; i < n; i++) {
      pen.moveTo(...at(i));
      pen.lineTo(...at(i + k));
    }
    pen.stroke();
  }
  // Lobes round it, each with a drop.
  pen.lineWidth = thin * 1.8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pen.beginPath();
    pen.arc(x + Math.cos(a) * r * 0.84, y + Math.sin(a) * r * 0.84, r * 0.165, a - 1.75, a + 1.75);
    pen.stroke();
    pen.beginPath();
    pen.arc(x + Math.cos(a) * r * 0.89, y + Math.sin(a) * r * 0.89, r * 0.045, 0, 7);
    pen.fill();
  }
  star(pen, x, y, r * 0.33, 16, 0.86);
  pen.fill();
  pen.restore();
}

export type Lamp = [x: number, y: number, z: number, wide: number, high: number, colour: string, much: number];

/** A room of soft lamps, for metal and glass to have something in them. */
export function studio(renderer: THREE.WebGLRenderer, top: string, low: string, floor: string, lamps: Lamp[], much = 1) {
  const room = new THREE.Scene();
  room.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(20, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(low) }, c: { value: new THREE.Color(floor) }, k: { value: much } },
        vertexShader: `varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 a, b, c; uniform float k; varying vec3 v; void main() { float y = normalize(v).y; gl_FragColor = vec4((y > 0.0 ? mix(b, a, smoothstep(0.0, 0.7, y)) : mix(b, c, smoothstep(0.0, 0.35, -y))) * k, 1.0); }`,
      }),
    ),
  );
  for (const [x, y, z, w, h, colour, bright] of lamps) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(bright), side: THREE.DoubleSide }));
    lamp.position.set(x, y, z);
    lamp.lookAt(0, 0, 0);
    room.add(lamp);
  }
  const maker = new THREE.PMREMGenerator(renderer);
  const made = maker.fromScene(room, 0.015);
  maker.dispose();
  room.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.Material).dispose();
  });
  return made;
}

/** Points along a curve that goes smoothly through these. */
export const curve = (points: [number, number][], many: number) =>
  new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(many);

/** Lets go of everything a scene was made of. */
export function clear(scene: THREE.Object3D) {
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as THREE.Material[]) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
      m.dispose();
    }
  });
}
