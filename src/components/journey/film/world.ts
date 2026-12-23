import * as THREE from "three";
import { OUT, sky, SKY } from "./look";

/** The sky, the sea under it and the mountains round it. They go along with the camera, so they have no end. */
export function world() {
  const group = new THREE.Group();

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(900, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.7),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: sky,
      vertexShader: `varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `${SKY} varying vec3 vAt;
void main() {
  vec3 d = normalize(vAt);
  vec3 c = skyOf(d) + starsOf(d);
  float near = dot(d, uSun);
  c = mix(c, uGlow * 1.25, smoothstep(0.99925, 0.99955, near) * smoothstep(-0.004, 0.004, d.y) * step(-0.03, uSun.y));
  gl_FragColor = vec4(c, 1.0); ${OUT}
}`,
    }),
  );
  dome.renderOrder = -10;

  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(880, 96).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: sky,
      vertexShader: `varying vec3 vAt; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`,
      fragmentShader: `${SKY} uniform vec3 uSea; varying vec3 vAt;
void main() {
  vec3 to = vAt - cameraPosition; float far = length(to); vec3 d = to / far;
  vec2 lean = texture2D(uGrain, vAt.xz * 0.021 + uTime * vec2(0.006, 0.004)).gb + texture2D(uGrain, vAt.zx * 0.063 - uTime * vec2(0.011, 0.007)).gb * 0.8
    + texture2D(uGrain, vAt.xz * 0.19 + uTime * vec2(-0.02, 0.028)).gb * 0.5 - 1.15;
  vec3 n = normalize(vec3(lean.x, 1.0 + far * 0.012, lean.y) * vec3(0.52, 1.0, 0.52));
  vec3 back = reflect(d, n); back.y = abs(back.y) + 0.01; back = normalize(back);
  float edge = pow(1.0 - max(dot(-d, n), 0.0), 3.0);
  vec3 c = mix(uSea * (0.82 + lean.x * 0.35), clearOf(back) + starsOf(back) * 0.4, 0.14 + 0.8 * edge);
  c += uGlow * pow(max(dot(back, normalize(uSun + vec3(0.0, 0.03, 0.0))), 0.0), 260.0) * 0.8;
  c = mix(c, clearOf(normalize(vec3(d.x, 0.004, d.z))), 1.0 - exp(-pow(far * 0.0036, 1.7)));
  gl_FragColor = vec4(c, 1.0); ${OUT}
}`,
    }),
  );
  sea.renderOrder = -8;

  // Three ranges, each farther one paler, open where the sun comes up.
  const [across, deep] = [420, 16];
  const places: number[] = [];
  const faces: number[] = [];
  const wave = (a: number, b: number) => {
    let [sum, much] = [0, 1];
    for (let o = 0; o < 6; o++) {
      const f = 2 ** o;
      const v = Math.sin(a * 5 * f + o * 1.7 + b * 2.1 * f) * Math.cos(a * 3 * f - b * 3.3 * f + o * 4.1);
      sum += (1 - Math.abs(v)) * much;
      much *= 0.52;
    }
    return sum / 2;
  };
  [[330, 34, 0], [470, 66, 2.1], [640, 112, 4.4]].forEach(([from, tall, seed]) => {
    const first = places.length / 3;
    for (let j = 0; j <= deep; j++)
      for (let i = 0; i <= across; i++) {
        const a = (i / across) * Math.PI * 2;
        const r = from + j * 7;
        const up = Math.sin((j / deep) * Math.PI) ** 0.8;
        const sun = 1 - Math.exp(-((Math.atan2(Math.sin(a), Math.cos(a)) / 0.3) ** 2)) * 0.82;
        const y = up * sun * tall * Math.max(0, wave(a + seed, j / deep + seed) * 1.9 - 0.62) - 1;
        places.push(Math.sin(a) * r, y, -Math.cos(a) * r);
      }
    for (let j = 0; j < deep; j++)
      for (let i = 0; i < across; i++) {
        const k = first + j * (across + 1) + i;
        faces.push(k, k + across + 1, k + 1, k + 1, k + across + 1, k + across + 2);
      }
  });
  const range = new THREE.BufferGeometry();
  range.setAttribute("position", new THREE.Float32BufferAttribute(places, 3));
  range.setIndex(faces);
  range.computeVertexNormals();
  const mountains = new THREE.Mesh(
    range,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: sky,
      vertexShader: `varying vec3 vAt, vN; void main() { vAt = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `${SKY} uniform vec3 uSea; varying vec3 vAt, vN;
void main() {
  vec3 d = normalize(vAt), n = normalize(vN); if (dot(n, d) > 0.0) n = -n;
  float lit = 0.5 + 0.5 * dot(n, normalize(vec3(uSun.x - 0.7, 0.55, -0.35)));
  float far = smoothstep(300.0, 700.0, length(vAt.xz));
  vec3 c = mix(uSea * 0.55, mix(uSea, uMid, 0.55), lit * lit);
  c = mix(c, uLow, pow(max(n.y, 0.0), 2.0) * 0.28);
  vec3 air = clearOf(normalize(vec3(d.x, 0.02, d.z)));
  c = mix(c, air, 0.34 + 0.42 * far);
  c = mix(c, air, smoothstep(26.0, -1.0, vAt.y) * 0.85);
  gl_FragColor = vec4(c, 1.0); ${OUT}
}`,
    }),
  );
  mountains.renderOrder = -9;

  group.add(dome, mountains, sea);
  return {
    group,
    follow(camera: THREE.Camera) {
      dome.position.copy(camera.position);
      mountains.position.set(camera.position.x, 0, camera.position.z);
      sea.position.set(camera.position.x, 0, camera.position.z);
    },
  };
}

/** Something for the metal to have in it: this sky, with a few soft lamps. */
export function mirrored(renderer: THREE.WebGLRenderer, dark: boolean) {
  const room = new THREE.Scene();
  const [top, low, floor] = dark ? ["#3a2c9a", "#f0a878", "#2a1248"] : ["#a9a4ff", "#ffc9a0", "#8f62b4"];
  room.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(10, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(low) }, c: { value: new THREE.Color(floor) } },
        vertexShader: `varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 a, b, c; varying vec3 v; void main() { float y = normalize(v).y; gl_FragColor = vec4(y > 0.0 ? mix(b, a, smoothstep(0.0, 0.7, y)) : mix(b, c, smoothstep(0.0, 0.35, -y)), 1.0); }`,
      }),
    ),
  );
  const lamps: [number, number, number, number, number, number][] = [
    [0, 6, 5, 7, 1.6, 9],
    [-7, 3, 1, 1.4, 6, 7],
    [7, 2, -2, 1.2, 7, 6],
    [0, 1.2, -8, 5, 2.4, dark ? 5 : 12],
  ];
  for (const [x, y, z, w, h, much] of lamps) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(dark ? "#d9ccff" : "#fff0d8").multiplyScalar(much), side: THREE.DoubleSide }));
    lamp.position.set(x, y, z);
    lamp.lookAt(0, 0, 0);
    room.add(lamp);
  }
  const maker = new THREE.PMREMGenerator(renderer);
  const made = maker.fromScene(room, 0.02);
  maker.dispose();
  return made;
}
