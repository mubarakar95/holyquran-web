import * as THREE from "three";
import { ARCHWAY, AT, FOOT, MID } from "./gate";
import { lerp, some } from "./time";

/* The flowers of the film. A blossom is petals set round a middle, each a little more open than the one before. */

interface Kind { petals: number; from: number; to: number; long: [number, number]; wide: number; curl: number; tip: number; deep: string; pale: string }
const ROSE: Kind = { petals: 22, from: 0.06, to: 1.42, long: [0.3, 0.62], wide: 0.34, curl: 0.75, tip: 0.35, deep: "#b8325c", pale: "#ffb3c4" };
const LOTUS: Kind = { petals: 24, from: 0.22, to: 1.28, long: [0.42, 0.78], wide: 0.17, curl: -0.25, tip: 1, deep: "#ffe9b8", pale: "#ff9fc4" };

function blossom(kind: Kind) {
  const [nx, ny] = [4, 5];
  const [place, tone, index]: [number[], number[], number[]] = [[], [], []];
  const [deep, pale, c] = [new THREE.Color(kind.deep), new THREE.Color(kind.pale), new THREE.Color()];
  for (let i = 0; i < kind.petals; i++) {
    const k = i / (kind.petals - 1);
    const [turn, open, long] = [i * 2.39996 + some(i) * 0.3, lerp(kind.from, kind.to, k ** 0.8), lerp(...kind.long, k)];
    const start = place.length / 3;
    for (let y = 0; y <= ny; y++)
      for (let x = 0; x <= nx; x++) {
        const [u, v] = [(x / nx) * 2 - 1, y / ny];
        // Round at the end, or drawn out to a point.
        const across = kind.wide * lerp(0.55, 1.25, k) * lerp(Math.sin(Math.min(1, v * 0.86 + 0.14) * Math.PI * 0.62) ** 0.7, Math.sin((v * 0.94 + 0.06) * Math.PI) ** 0.8, kind.tip);
        const lean = open + v * v * kind.curl * k;
        const [out, up] = [Math.sin(lean) * v * long + 0.02, Math.cos(lean) * v * long];
        const cup = (1 - u * u) * across * 0.5;
        const [px, pz] = [u * across, out + cup * Math.cos(open) - u * u * across * 0.3];
        const ripple = kind.tip < 1 ? Math.sin(u * 5 + i) * 0.018 * v : 0;
        place.push(px * Math.cos(turn) + pz * Math.sin(turn), up - cup * Math.sin(open) * 0.6 + ripple, -px * Math.sin(turn) + pz * Math.cos(turn));
        c.copy(deep).lerp(pale, Math.min(1, v * lerp(0.55, 1.05, k) + Math.abs(u) * 0.12));
        tone.push(c.r, c.g, c.b);
        if (x < nx && y < ny) {
          const n = start + y * (nx + 1) + x;
          index.push(n, n + 1, n + nx + 1, n + 1, n + nx + 2, n + nx + 1);
        }
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(tone, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A leaf that is folded along its middle, with its stalk at the start. */
function leaf() {
  const g = new THREE.BufferGeometry();
  const [place, index]: [number[], number[]] = [[], []];
  const steps = 5;
  for (let i = 0; i <= steps; i++) {
    const v = i / steps;
    const w = Math.sin(v ** 0.8 * Math.PI) * 0.27;
    const z = -v * v * 0.28;
    place.push(-w, v, z + w * 0.45, 0, v, z, w, v, z + w * 0.45);
    if (i) for (const j of [0, 1]) index.push(i * 3 + j - 3, i * 3 + j - 2, i * 3 + j, i * 3 + j - 2, i * 3 + j + 1, i * 3 + j);
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export interface Spray { at: THREE.Vector3; /** Which way it looks. */ to: THREE.Vector3; big: number }

/** What grows, and is made once for all of the places. */
export function flowers() {
  const [rose, lotus, green] = [blossom(ROSE), blossom(LOTUS), leaf()];
  const petal = (glow: string) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide, emissive: glow, emissiveIntensity: 0.12 });
  const [bloom, floats] = [petal("#ff7d9c"), petal("#ff9ec2")];
  const grass = new THREE.MeshStandardMaterial({ color: "#3f6634", roughness: 0.6, side: THREE.DoubleSide, emissive: "#1a2f16", emissiveIntensity: 0.2 });
  const [one, up, tint] = [new THREE.Object3D(), new THREE.Vector3(0, 1, 0), new THREE.Color()];
  const spin = new THREE.Quaternion();

  /** Roses with leaves behind them, one at each place. */
  const roses = (all: Spray[], leaves = 2) => {
    const group = new THREE.Group();
    const heads = new THREE.InstancedMesh(rose, bloom, all.length);
    const backs = new THREE.InstancedMesh(green, grass, all.length * leaves);
    all.forEach(({ at, to, big }, i) => {
      one.position.copy(at);
      one.quaternion.setFromUnitVectors(up, to.clone().normalize()).multiply(spin.setFromAxisAngle(up, some(i * 3.7) * 6.3));
      one.scale.setScalar(big);
      one.updateMatrix();
      heads.setMatrixAt(i, one.matrix);
      heads.setColorAt(i, tint.set(["#ffffff", "#ffe3e6", "#ff9fb4", "#fff1dc", "#ffc7d2"][Math.floor(some(i * 5.1) * 5)]));
      for (let k = 0; k < leaves; k++) {
        const n = i * leaves + k;
        const round = some(n * 2.3) * Math.PI * 2;
        const side = new THREE.Vector3(Math.cos(round), Math.sin(round), 0.25 + some(n) * 0.3);
        // They go out along the wall, or the table, from behind the flower.
        side.applyQuaternion(spin.setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().normalize()));
        one.position.copy(at).addScaledVector(to, -big * 0.1);
        one.quaternion.setFromUnitVectors(up, side.normalize());
        one.scale.setScalar(big * (0.6 + some(n * 4.9) * 0.45));
        one.updateMatrix();
        backs.setMatrixAt(n, one.matrix);
        backs.setColorAt(n, tint.setHSL(0.27 + some(n * 7.7) * 0.05, 0.35, 0.55 + some(n * 1.9) * 0.4));
      }
    });
    for (const m of [heads, backs]) m.frustumCulled = false;
    group.add(heads, backs);
    return group;
  };

  return {
    roses,
    /** Roses that have climbed a gateway, up both of its sides. `side` is 1 on the face that looks along z, and -1 on its back. */
    climbing(z: number, many: number, side = 1, high = 1) {
      const line = ARCHWAY.map(([x, y]) => [(MID - x) * AT, (FOOT - y) * AT]).reverse();
      return roses(Array.from({ length: many }, (_, i) => {
        const [a, b, c] = [some(i * 1.9 + z), some(i * 3.3 + z), some(i * 5.7 + z)];
        // More of them low down, and none quite at the top.
        const at = a ** 1.15 * high * (line.length - 1.01);
        const n = Math.floor(at);
        const [p, q] = [line[n], line[n + 1]];
        const [x, y] = [lerp(p[0], q[0], at - n), lerp(p[1], q[1], at - n)];
        const spread = 0.04 + b * b * lerp(1.15, 0.5, a);
        const way = i % 2 ? 1 : -1;
        const out = new THREE.Vector2(x, y - 3.6).normalize();
        return {
          at: new THREE.Vector3(way * (x + Math.max(0.25, out.x) * spread), Math.max(0.1, y + out.y * spread * 0.8), z + side * (0.08 + (1 - b) * 0.2)),
          to: new THREE.Vector3(-way * 0.35 * (c - 0.1), 0.35 * (c - 0.2), side),
          big: lerp(0.26, 0.5, c) * lerp(1, 0.72, a),
        };
      }), 3);
    },
    /** A heap of them, on a floor or a table. */
    heap: (x: number, y: number, z: number, wide: number, many: number, big: number, seed = 0) =>
      Array.from({ length: many }, (_, i): Spray => {
        const [a, b, c] = [some(i * 2.1 + seed), some(i * 4.7 + seed), some(i * 6.3 + seed)];
        const [round, far] = [a * Math.PI * 2, Math.sqrt(b)];
        const [dx, dz] = [Math.cos(round) * far, Math.sin(round) * far];
        return { at: new THREE.Vector3(x + dx * wide, y + (1 - far * far) * wide * 0.62, z + dz * wide * 0.8), to: new THREE.Vector3(dx, 1.15 - far * 0.4, dz + 0.35), big: big * lerp(0.75, 1.15, c) };
      }),
    /** Lotuses, which float. */
    lotuses(all: { x: number; z: number; big: number }[]) {
      const group = new THREE.Group();
      const heads = new THREE.InstancedMesh(lotus, floats, all.length);
      const pads = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 18, 0.25, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2), grass, all.length * 3);
      all.forEach(({ x, z, big }, i) => {
        one.rotation.set(0, some(i) * 6, 0);
        one.position.set(x, 0.05, z);
        one.scale.setScalar(big);
        one.updateMatrix();
        heads.setMatrixAt(i, one.matrix);
        for (let k = 0; k < 3; k++) {
          const round = some(i * 3 + k) * 6.3;
          one.position.set(x + Math.cos(round) * big * 0.9, 0.015 + k * 0.004, z + Math.sin(round) * big * 0.9);
          one.rotation.set(0, round, 0);
          one.scale.setScalar(big * (0.5 + some(i * 5 + k) * 0.35));
          one.updateMatrix();
          pads.setMatrixAt(i * 3 + k, one.matrix);
        }
      });
      for (const m of [heads, pads]) m.frustumCulled = false;
      group.add(heads, pads);
      return group;
    },
  };
}
export type Flowers = ReturnType<typeof flowers>;

/** Petals and splinters of glass that go by you, and go along from one place into the next. */
export function drift(small: boolean) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.5);
  shape.bezierCurveTo(0.5, -0.3, 0.45, 0.35, 0.08, 0.5);
  shape.lineTo(-0.08, 0.5);
  shape.bezierCurveTo(-0.45, 0.35, -0.5, -0.3, 0, -0.5);
  const [many, bits] = small ? [34, 46] : [64, 90];
  const petals = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape, 5), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), many);
  const shard = new THREE.BufferGeometry();
  shard.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.35, 0, 0.55, -0.2, 0, -0.05, 0.6, 0], 3));
  shard.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  const splinters = new THREE.InstancedMesh(shard, new THREE.MeshStandardMaterial({ roughness: 0.06, metalness: 0.92, transparent: true, opacity: 0.8, side: THREE.DoubleSide, envMapIntensity: 2.4 }), bits);
  const [one, c] = [new THREE.Object3D(), new THREE.Color()];
  const group = new THREE.Group();
  for (const m of [petals, splinters]) {
    m.frustumCulled = false;
    m.renderOrder = 7;
    group.add(m);
  }
  for (let i = 0; i < many; i++) petals.setColorAt(i, c.set(["#f7a9b8", "#ffc9cf", "#e87f98", "#fff0e6"][i % 4]));
  for (let i = 0; i < bits; i++) splinters.setColorAt(i, c.set(["#ffffff", "#ffd9a0", "#9fd8e6", "#ffb4c0"][i % 4]));
  const wrap = (n: number, by: number) => ((n % by) + by) % by;
  return {
    group,
    /** `far` is how far you have come in all, and `flower` and `broken` how many there are of each, from 0 to 1. */
    set(eye: THREE.Vector3, far: number, time: number, flower: number, broken: number) {
      petals.visible = flower > 0;
      splinters.visible = broken > 0;
      const each = (mesh: THREE.InstancedMesh, n: number, share: number, deep: number, put: (i: number, a: number, b: number, d: number, e: number) => void) => {
        if (!share) return;
        for (let i = 0; i < n; i++) {
          const [a, b, d, e] = [some(i * 1.9 + n), some(i * 3.7 + n), some(i * 5.3 + n), some(i * 8.1 + n)];
          put(i, a, b, wrap(d * deep - far, deep), e);
          // They come and go far off and close by, where it is not seen.
          one.scale.multiplyScalar(Math.min(1, Math.max(0, share * n - i)));
          one.updateMatrix();
          mesh.setMatrixAt(i, one.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      };
      each(petals, many, flower, 15, (i, a, b, away, e) => {
        // They leave the middle clear, for the mushaf.
        const side = wrap(a * 11 + time * (0.25 + e * 0.4), 11) - 5.5;
        one.position.set(eye.x + side + Math.sign(side) * 1.5 * Math.max(0, 1 - Math.abs(side) / 3.5), eye.y - 3 + wrap(b * 7 - time * (0.22 + e * 0.35), 7), eye.z - 1.9 - away);
        one.rotation.set(time * (0.6 + a) + i, time * (0.4 + b) + i * 2, i);
        one.scale.setScalar((0.085 + e * 0.11) * Math.min(1, (15 - away) / 2, away / 0.6 + 0.2));
      });
      each(splinters, bits, broken, 10, (i, a, b, away, e) => {
        // Never in the middle, where the mushaf is.
        const [round, out] = [a * Math.PI * 2 + time * 0.05, 2 + b * 2.8];
        one.position.set(eye.x + Math.cos(round) * out * 1.25, eye.y + Math.sin(round) * out * 0.85, eye.z - 1.2 - away);
        one.rotation.set(time * (0.7 + a * 1.6) + i, time * (0.5 + e) + i * 2, i);
        one.scale.setScalar((0.05 + e * e * 0.26) * Math.min(1, (10 - away) / 2));
      });
    },
  };
}
