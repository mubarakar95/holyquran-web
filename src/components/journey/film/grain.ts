import * as THREE from "three";
import { some } from "./time";

const N = 256;

/**
 * Noise that meets itself at its edges, worked out once for the sky and the
 * water to read. Red is cloud, green and blue are how the water leans, alpha
 * is a finer cloud.
 */
export function grain(): THREE.Texture {
  const layer = (seed: number, first: number, octaves: number, keep: number) => {
    const out = new Float32Array(N * N);
    let [much, all] = [1, 0];
    for (let o = 0, cells = first; o < octaves; o++, cells *= 2, much *= keep) {
      all += much;
      const k = Float32Array.from({ length: cells * cells }, (_, i) => some(i * 1.37 + seed * 91 + o * 517));
      for (let y = 0; y < N; y++) {
        const v = (y / N) * cells;
        const j = Math.floor(v);
        const b = (v - j) ** 2 * (3 - 2 * (v - j));
        const [r0, r1] = [(j % cells) * cells, ((j + 1) % cells) * cells];
        for (let x = 0; x < N; x++) {
          const u = (x / N) * cells;
          const i = Math.floor(u);
          const a = (u - i) ** 2 * (3 - 2 * (u - i));
          const [c0, c1] = [i % cells, (i + 1) % cells];
          out[y * N + x] += much * ((k[r0 + c0] * (1 - a) + k[r0 + c1] * a) * (1 - b) + (k[r1 + c0] * (1 - a) + k[r1 + c1] * a) * b);
        }
      }
    }
    return out.map((n) => n / all);
  };
  const [cloud, fine, water] = [layer(1, 4, 6, 0.52), layer(2, 16, 4, 0.55), layer(3, 6, 5, 0.5)];
  const data = new Uint8Array(N * N * 4);
  const at = (x: number, y: number) => water[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const byte = (n: number) => Math.max(0, Math.min(255, Math.round(n * 255)));
      data.set([byte(cloud[i]), byte(0.5 + (at(x - 1, y) - at(x + 1, y)) * 5), byte(0.5 + (at(x, y - 1) - at(x, y + 1)) * 5), byte(fine[i])], i * 4);
    }
  const texture = new THREE.DataTexture(data, N, N);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
