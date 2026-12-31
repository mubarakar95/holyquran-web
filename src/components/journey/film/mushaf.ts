import * as THREE from "three";
import { drawing, shamsa, star, type Pen } from "./kit";
import { clamp, ease, lerp, some } from "./time";

const [W, H, D] = [1.06, 1.5, 0.27];
export const BOARD = 0.024;
/** The first leaf, which is all there is on the right of the opening. */
const FIRST = 0.022;
export const SIDE = H / 2 - 0.028;
export type Spot = [x: number, z: number];

/** A solid whose outline, in x and z, is drawn out along y. The outline can change. */
export class Loft {
  geometry = new THREE.BufferGeometry();
  private at: Float32Array;
  private normal: Float32Array;
  private uv: Float32Array;

  constructor(private many: number, private y0: number, private y1: number, private round = false) {
    const n = many * 12;
    [this.at, this.normal, this.uv] = [new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 2)];
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.at, 3));
    this.geometry.setAttribute("normal", new THREE.BufferAttribute(this.normal, 3));
    this.geometry.setAttribute("uv", new THREE.BufferAttribute(this.uv, 2));
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  }

  set(line: Spot[], heart: Spot) {
    const n = this.many;
    const turn = line.reduce((sum, [x, z], i) => sum + x * line[(i + 1) % n][1] - line[(i + 1) % n][0] * z, 0) > 0;
    const p = turn ? [...line].reverse() : line;
    const out = p.map(([x, z], i) => {
      const [qx, qz] = p[(i + 1) % n];
      const long = Math.hypot(qx - x, qz - z) || 1;
      return [-(qz - z) / long, (qx - x) / long] as Spot;
    });
    let k = 0;
    const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number) => {
      this.at.set([x, y, z], k * 3);
      this.normal.set([nx, ny, nz], k * 3);
      this.uv.set([u, z / D], k * 2);
      k++;
    };
    const { y0, y1 } = this;
    for (let i = 0; i < n; i++) {
      const [a, b] = [p[i], p[(i + 1) % n]];
      const own = out[i];
      // Where the outline bends only a little, it is a curve.
      const with_ = (other: Spot): Spot => {
        if (!this.round || own[0] * other[0] + own[1] * other[1] < 0.75) return own;
        const [x, z] = [own[0] + other[0], own[1] + other[1]];
        const long = Math.hypot(x, z);
        return [x / long, z / long];
      };
      const [na, nb] = [with_(out[(i + n - 1) % n]), with_(out[(i + 1) % n])];
      const corner = [[a, y0, na], [b, y0, nb], [b, y1, nb], [a, y1, na]] as const;
      for (const c of [0, 1, 2, 0, 2, 3]) {
        const [s, y, m] = corner[c];
        put(s[0], y, s[1], m[0], 0, m[1], y);
      }
      for (const [y, up, order] of [[y1, 1, [heart, a, b]], [y0, -1, [heart, b, a]]] as const) for (const s of order) put(s[0], y, s[1], 0, up, 0, s[0]);
    }
    for (const name of ["position", "normal", "uv"]) this.geometry.attributes[name].needsUpdate = true;
  }
}

/** One page, which lies along the top of the block. */
export class Page {
  geometry: THREE.PlaneGeometry;
  constructor(private many: number) {
    this.geometry = new THREE.PlaneGeometry(1, SIDE * 2 - 0.004, many - 1, 1);
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  }
  /** From its left edge to its right, as a reader sees it. */
  set(line: Spot[]) {
    const at = this.geometry.attributes.position;
    line.forEach(([x, z], i) => {
      for (const row of [0, 1]) at.setXYZ(row * this.many + i, x, at.getY(row * this.many + i), z + 0.0015);
    });
    at.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}

const LEATHER = "#0a4a45";
const GOLD = "#f0bd62";

/** What is stamped into the cover in gold, white on black. */
function stamp(pen: Pen, w: number, h: number, name: string, family: string) {
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = pen.strokeStyle = "#fff";
  const frame = (by: number, thick: number) => {
    pen.lineWidth = thick;
    pen.strokeRect(by, by, w - by * 2, h - by * 2);
  };
  frame(34, 9);
  frame(52, 3);
  frame(132, 3);
  frame(150, 9);
  // A chain of stars in the border.
  const along = (x0: number, y0: number, x1: number, y1: number, many: number) => {
    for (let i = 0; i < many; i++) {
      const [x, y] = [x0 + ((x1 - x0) * i) / many, y0 + ((y1 - y0) * i) / many];
      pen.lineWidth = 5;
      star(pen, x, y, 31);
      pen.stroke();
      star(pen, x, y, 14);
      pen.fill();
      const [mx, my] = [x + (x1 - x0) / many / 2, y + (y1 - y0) / many / 2];
      star(pen, mx, my, 9, 4, 0.5);
      pen.fill();
    }
  };
  along(92, 92, w - 92, 92, 10);
  along(w - 92, 92, w - 92, h - 92, 15);
  along(w - 92, h - 92, 92, h - 92, 10);
  along(92, h - 92, 92, 92, 15);
  // A quarter of a sunburst in each corner.
  pen.save();
  pen.beginPath();
  pen.rect(166, 166, w - 332, h - 332);
  pen.clip();
  for (const [x, y] of [[166, 166], [w - 166, 166], [166, h - 166], [w - 166, h - 166]]) shamsa(pen, x, y, 235, 3);
  pen.restore();
  // And a whole one in the middle, with a drop above and below it.
  const [cx, cy, r] = [w / 2, h / 2, 292];
  shamsa(pen, cx, cy, r, 4);
  for (const way of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(cx, cy + way * (r + 118));
    pen.quadraticCurveTo(cx + 13, cy + way * (r + 60), cx + 38, cy + way * (r + 36));
    pen.quadraticCurveTo(cx, cy + way * (r + 2), cx - 38, cy + way * (r + 36));
    pen.quadraticCurveTo(cx - 13, cy + way * (r + 60), cx, cy + way * (r + 118));
    pen.fill();
  }
  // Its own words about itself, on the leather in the middle.
  pen.fillStyle = "#000";
  star(pen, cx, cy, r * 0.47, 16, 0.9);
  pen.fill();
  pen.lineWidth = 7;
  pen.stroke();
  star(pen, cx, cy, r * 0.42, 16, 0.92);
  pen.lineWidth = 3;
  pen.stroke();
  pen.fillStyle = "#fff";
  pen.font = `64px ${family}`;
  pen.direction = "rtl";
  pen.textAlign = "center";
  const words = name.split(" ");
  pen.fillText(words.slice(0, -1).join(" "), cx, cy - 6, r * 0.7);
  pen.fillText(words[words.length - 1], cx, cy + 78, r * 0.7);
}

/** The colour of the cover, how rough and how much metal it is, and how high it stands. */
function binding(name: string, family: string) {
  const [w, h] = [1024, 1448];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  stamp(pen, w, h, name, family);
  const gold = pen.getImageData(0, 0, w, h).data;
  const [colour, how, high] = [0, 1, 2].map(() => new ImageData(w, h));
  const [a, b] = [new THREE.Color(LEATHER), new THREE.Color(GOLD)].map((c) => c.getHex()).map((n) => [n >> 16, (n >> 8) & 255, n & 255]);
  // Leather is little pebbles with creases between them.
  const cells = 128;
  const seed = Float32Array.from({ length: cells * cells }, (_, i) => some(i * 1.31));
  const pebble = (x: number, y: number) => {
    const [u, v] = [(x / w) * 118, (y / w) * 118];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    let [first, next] = [9, 9];
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        const k = ((j + dj + cells) % cells) * cells + ((i + di + cells) % cells);
        const far = (i + di + seed[k] - u) ** 2 + (j + dj + seed[(k * 7 + 13) % seed.length] - v) ** 2;
        if (far < first) [first, next] = [far, first];
        else if (far < next) next = far;
      }
    return Math.min(1, (Math.sqrt(next) - Math.sqrt(first)) * 2.4);
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const g = gold[i] / 255;
      const p = pebble(x, y);
      const worn = 0.86 + p * 0.2;
      for (let c = 0; c < 3; c++) colour.data[i + c] = lerp(a[c] * worn, b[c], g);
      how.data[i + 1] = lerp(150 - p * 34, 62, g);
      how.data[i + 2] = g * 255;
      high.data[i] = high.data[i + 1] = high.data[i + 2] = lerp(p * 70, 200, g);
      colour.data[i + 3] = how.data[i + 3] = high.data[i + 3] = 255;
    }
  const of = (data: ImageData, seen: boolean) => drawing(w, h, (p) => p.putImageData(data, 0, 0), seen);
  return { map: of(colour, true), how: of(how, false), high: of(high, false) };
}

/** The opening of the mushaf: one of its two pages, set within a painted frame. */
export function painted(name: string, ayahs: string[], family: string) {
  const [w, h] = [900, 1240];
  return drawing(w, h, (pen) => {
    pen.fillStyle = "#fdf5e2";
    pen.fillRect(0, 0, w, h);
    const box = (by: number, fill: string) => {
      pen.fillStyle = fill;
      pen.fillRect(by, by, w - by * 2, h - by * 2);
    };
    box(44, "#d99a3d");
    box(52, "#0f5d58");
    for (let i = 0; i < 40; i++) {
      const side = i < 8 ? 0 : i < 20 ? 1 : i < 28 ? 2 : 3;
      const k = side === 0 ? i / 8 : side === 1 ? (i - 8) / 12 : side === 2 ? (i - 20) / 8 : (i - 28) / 12;
      const e = 103;
      const [x, y] = side === 0 ? [lerp(e, w - e, k), e] : side === 1 ? [w - e, lerp(e, h - e, k)] : side === 2 ? [lerp(w - e, e, k), h - e] : [e, lerp(h - e, e, k)];
      pen.strokeStyle = "#f3c56d";
      pen.lineWidth = 4;
      star(pen, x, y, 40);
      pen.fillStyle = i % 2 ? "#e2604a" : "#123f73";
      pen.fill();
      pen.stroke();
      star(pen, x, y, 17);
      pen.fillStyle = "#f7d68f";
      pen.fill();
    }
    box(152, "#d99a3d");
    box(160, "#e2604a");
    box(176, "#f3c56d");
    box(184, "#fdf5e2");
    // The name of the surah.
    pen.fillStyle = "#0f5d58";
    pen.fillRect(184, 184, w - 368, 150);
    pen.strokeStyle = "#f3c56d";
    pen.lineWidth = 5;
    pen.beginPath();
    pen.roundRect(218, 202, w - 436, 114, 57);
    pen.stroke();
    pen.direction = "rtl";
    pen.textAlign = "center";
    pen.fillStyle = "#ffe7b4";
    pen.font = `62px ${family}`;
    pen.fillText(name, w / 2, 280);
    pen.fillStyle = "#f3c56d";
    pen.fillRect(184, 334, w - 368, 5);
    // Its ayahs, each with a flower after it, in lines that meet both edges.
    pen.fillStyle = "#1c1410";
    let size = 50;
    let lines: string[][] = [];
    const room = w - 368 - 76;
    for (; size > 26; size -= 2) {
      pen.font = `${size}px ${family}`;
      lines = [[]];
      let long = 0;
      for (const word of ayahs.flatMap((a) => [...a.split(/\s+/), "*"])) {
        const wide = word === "*" ? size * 1.1 : pen.measureText(word).width + size * 0.24;
        if (long + wide > room) {
          lines.push([]);
          long = 0;
        }
        lines[lines.length - 1].push(word);
        long += wide;
      }
      if (lines.length * size * 1.95 < h - 184 - 339 - 60) break;
    }
    const step = Math.min(size * 2.1, (h - 184 - 339 - 40) / lines.length);
    const top = 339 + (h - 184 - 339 - step * lines.length) / 2;
    pen.textAlign = "right";
    // Drawn a little heavier than it is, since it is seen from so far.
    pen.strokeStyle = "#1c1410";
    pen.lineWidth = size * 0.055;
    pen.lineJoin = "round";
    lines.forEach((line, i) => {
      const wide = line.map((word) => (word === "*" ? size * 0.8 : pen.measureText(word).width));
      const sum = wide.reduce((a, b) => a + b, 0);
      const gap = Math.min(size * 0.62, (room - sum) / Math.max(1, line.length - 1));
      let x = w / 2 + (sum + gap * (line.length - 1)) / 2;
      const y = top + step * (i + 0.64);
      line.forEach((word, k) => {
        if (word === "*") {
          pen.fillStyle = "#d99a3d";
          star(pen, x - size * 0.4, y - size * 0.3, size * 0.36);
          pen.fill();
          pen.fillStyle = "#0f5d58";
          star(pen, x - size * 0.4, y - size * 0.3, size * 0.2);
          pen.fill();
          pen.fillStyle = "#1c1410";
        } else {
          pen.fillText(word, x, y);
          pen.strokeText(word, x, y);
        }
        x -= wide[k] + gap;
      });
    });
    // The hollow by the spine is a little darker.
  });
}

export interface Lettering {
  /** The site's Arabic lettering. */
  family: string;
  /** 56:77, for the cover. */
  cover: string;
  /** The two surahs of the opening: their names and their first ayahs. */
  opening: { name: string; ayahs: string[] }[];
}

/** A mushaf bound in leather and gold, which can be opened. Its cover faces +z when it is shut, with the spine on its right. */
export function mushaf({ family, cover, opening }: Lettering) {
  const group = new THREE.Group();
  const book = new THREE.Group();
  group.add(book);
  const skin = binding(cover, family);
  const leather = new THREE.MeshPhysicalMaterial({ map: skin.map, roughnessMap: skin.how, metalnessMap: skin.how, bumpMap: skin.high, bumpScale: 2.2, metalness: 1, roughness: 1, clearcoat: 0.25, clearcoatRoughness: 0.42, envMapIntensity: 1.7, fog: false });
  const bands = drawing(512, 32, (pen) => {
    pen.fillStyle = LEATHER;
    pen.fillRect(0, 0, 512, 32);
    pen.fillStyle = GOLD;
    for (const x of [30, 44, 130, 144, 250, 262, 368, 382, 468, 482]) pen.fillRect(x, 0, 6, 32);
  });
  bands.wrapS = bands.wrapT = THREE.RepeatWrapping;
  bands.repeat.set(1 / H, 1);
  bands.offset.set(0.5, 0);
  const spine = new THREE.MeshStandardMaterial({ map: bands, roughness: 0.5, metalness: 0.25, fog: false });
  const leaves = drawing(8, 512, (pen) => {
    for (let y = 0; y < 512; y++) {
      const k = 0.6 + some(y * 3.7) * 0.4;
      pen.fillStyle = `rgb(${255 * k}, ${206 * k}, ${128 * k})`;
      pen.fillRect(0, y, 8, 1);
    }
  });
  leaves.wrapS = leaves.wrapT = THREE.RepeatWrapping;
  const gilt = new THREE.MeshStandardMaterial({ map: leaves, bumpMap: leaves, bumpScale: 1.4, metalness: 0.82, roughness: 0.36, envMapIntensity: 1.5, fog: false });

  // The boards.
  const r = 0.035;
  const board = new THREE.Shape();
  board.moveTo(0, -H / 2);
  board.lineTo(W - r, -H / 2);
  board.quadraticCurveTo(W, -H / 2, W, -H / 2 + r);
  board.lineTo(W, H / 2 - r);
  board.quadraticCurveTo(W, H / 2, W - r, H / 2);
  board.lineTo(0, H / 2);
  const plank = (way: 1 | -1) => {
    const g = new THREE.ExtrudeGeometry(board, { depth: BOARD - 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelOffset: -0.006, bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, 0.006);
    const [at, uv] = [g.attributes.position, g.attributes.uv];
    // Seen from outside, the spine is on the right of the front cover and on the left of the back one.
    for (let i = 0; i < at.count; i++) uv.setXY(i, way > 0 ? 1 - at.getX(i) / W : at.getX(i) / W, at.getY(i) / H + 0.5);
    if (way < 0) g.scale(-1, 1, 1);
    if (way < 0) {
      // Turned over, its faces must be too.
      for (const name of ["position", "normal", "uv"]) {
        const a = g.attributes[name];
        for (let i = 0; i < a.count; i += 3)
          for (let c = 0; c < a.itemSize; c++) {
            const keep = a.getComponent(i, c);
            a.setComponent(i, c, a.getComponent(i + 1, c));
            a.setComponent(i + 1, c, keep);
          }
      }
    }
    return new THREE.Mesh(g, leather);
  };
  const many = 26;
  const paper = opening.map(({ name, ayahs }) => new THREE.MeshStandardMaterial({ color: "#c9c4bb", map: painted(name, ayahs, family), roughness: 0.86, envMapIntensity: 0.6, emissive: "#ffffff", emissiveIntensity: 0, fog: false }));
  for (const p of paper) p.emissiveMap = p.map;
  const half = (way: 1 | -1) => {
    const side = new THREE.Group();
    const [block, page] = [new Loft(many + 2, -SIDE, SIDE), new Page(many)];
    side.add(plank(way), new THREE.Mesh(block.geometry, gilt), new THREE.Mesh(page.geometry, paper[way > 0 ? 0 : 1]));
    book.add(side);
    return { side, block, page };
  };
  const [first, rest] = [half(1), half(-1)];
  const back = new Loft(20, -H / 2 + 0.004, H / 2 - 0.004, true);
  const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.62, 1, 12), new THREE.MeshStandardMaterial({ color: "#d8432f", roughness: 0.45, side: THREE.DoubleSide }));
  {
    const at = ribbon.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) at.setZ(i, Math.sin((at.getY(i) + 0.31) * 7) * 0.02);
    ribbon.geometry.computeVertexNormals();
  }
  book.add(new THREE.Mesh(back.geometry, spine), ribbon);
  book.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
  });

  const lamp = new THREE.PointLight("#ffd9a0", 0, 9, 1.6);
  lamp.position.set(0, 0.1, 0.9);
  group.add(lamp);
  let was = -1;

  return {
    group,
    lamp,
    /** `open` is from 0 to 1, and `glow` is how much light comes off its pages. */
    update(open: number, glow: number) {
      lamp.intensity = glow * 5;
      for (const p of paper) p.emissiveIntensity = glow * 0.75;
      if (Math.abs(open - was) < 0.0005) return;
      was = open;
      const wide = ease(0, 0.7, open);
      const tilt = lerp(0, 0.4, ease(0.25, 1, open));
      // The front goes over; the pages then lie down on either side.
      first.side.rotation.y = lerp(-Math.PI, -tilt, ease(0, 1, open));
      first.side.position.set(lerp(0, D * 0.42, wide), 0, lerp(D, 0, ease(0, 0.85, open)));
      rest.side.rotation.y = tilt;
      rest.side.position.set(-lerp(0, D * 0.42, wide), 0, 0);
      const lie = ease(0.2, 1, open);
      for (const [part, way, thick] of [[first, 1, FIRST], [rest, -1, D - BOARD * 2 - FIRST]] as const) {
        const gutter = -lerp(0.004, D * 0.42, wide);
        const line: Spot[] = [];
        for (let i = 0; i < many; i++) {
          const u = (i / (many - 1)) ** 1.7;
          const bow = (1 - Math.exp(-u * 11)) * (1 + 0.16 * Math.sin(Math.min(1, u * 1.15) * Math.PI)) * lerp(1, 0.9, u);
          line.push([way * lerp(gutter, W - 0.03 - lie * 0.035 * thick * 4, u), BOARD + lerp(thick, 0.012 + (thick + 0.02) * bow, lie)]);
        }
        part.page.set(way > 0 ? line : [...line].reverse());
        part.block.set([...line, [way * (W - 0.03), BOARD], [way * gutter, BOARD]], [way * W * 0.45, BOARD + 0.001]);
      }
      // The spine goes from one board to the other.
      const [a, b] = [[-lerp(0, D * 0.42, wide), 0], [first.side.position.x, first.side.position.z]] as Spot[];
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const long = Math.hypot(dx, dz) || 1;
      const out = lerp(0.06, 0.012, wide);
      const bend = (k: number, by: number): Spot => {
        const lift = Math.sin(k * Math.PI) ** 0.7 * out + by;
        return [a[0] + dx * k + (dz / long) * lift, a[1] + dz * k - (dx / long) * lift];
      };
      const strip = [...Array.from({ length: 10 }, (_, i) => bend(i / 9, 0.008)), ...Array.from({ length: 10 }, (_, i) => bend(1 - i / 9, -0.008))];
      back.set(strip, bend(0.5, 0));
      ribbon.position.set(lerp(-0.12, 0, wide), -H / 2 - lerp(0.12, 0.2, wide), lerp(D * 0.55, 0.03, wide));
      // It turns about its middle, whether shut or open.
      book.position.set(lerp(W / 2, 0, ease(0, 1, open)), 0, -lerp(D / 2, 0.05, clamp(open)));
    },
  };
}
