import * as THREE from "three";
import { BOARD, Loft, Page, SIDE, type Spot } from "@/components/journey/film/mushaf";
import { clamp, ease, lerp, some } from "@/components/journey/film/time";
import { drawn } from "./view";

/*
 * The mushaf of the site, as src/app/mushaf.css lays it out: its own pages, a
 * tab to each juz, and the cover of a mushaf that is learned from by heart: a
 * border of gold flowers, and its name in a medallion on plum and blue leather.
 * It opens at its middle, on Al-Kahf, and is not the mushaf of the film.
 */

const H = 1.5;
/** As wide for its height as a page of the site. */
const W = 0.985;
const PAGE = W - 0.03;
/** Half of its leaves, which lie on either side when it is open. */
const THICK = 0.082;
const D = (BOARD + THICK) * 2;
const TAB = 0.052;
/** The juz that it opens at. */
const JUZ = 15;
/** How many leaves go over after the cover. */
const LEAVES = 7;
const MANY = 26;

/** A page whose lettering is as wide by the spine as at its edge, though its points are closer there. */
export function leaf(right: boolean, bend: number) {
  const page = new Page(MANY);
  const uv = page.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const n = (i % MANY) / (MANY - 1);
    uv.setX(i, right ? n ** bend : 1 - (1 - n) ** bend);
  }
  return page;
}

const load = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = fail;
    image.src = src;
  });

const [ART, HIGH] = [948, 1460];

/** Leather with gold on it, from a picture: its colour, how rough and how much metal it is, and how high it stands. */
function tooled(w: number, h: number, draw: (pen: CanvasRenderingContext2D) => void) {
  const art = drawn(w, h, draw, true);
  const colour = (art.image as HTMLCanvasElement).getContext("2d")!.getImageData(0, 0, w, h);
  const [how, high] = [new ImageData(w, h), new ImageData(w, h)];
  const [seen, rough_, tall] = [colour.data, how.data, high.data];
  // There are more than a million of these, so nothing is made anew for each.
  for (let i = 0; i < seen.length; i += 4) {
    const r = seen[i];
    const g = seen[i + 1];
    const b = seen[i + 2];
    // Gold is the only thing on it that is bright and yellow. The stones are red and blue.
    const gold = clamp((Math.min(r, g * 1.45) - b - 34) / 60) * clamp((g - 62) / 50);
    const bright = (r + g + b) / 3;
    rough_[i + 1] = lerp(150, 82, gold);
    rough_[i + 2] = gold * 235;
    tall[i] = tall[i + 1] = tall[i + 2] = lerp(bright * 0.9, 120 + bright * 0.5, gold);
    // It takes the light of the room, so its own picture of the light is lifted.
    seen[i] = Math.min(255, r * lerp(1.12, 1.16, gold));
    seen[i + 1] = Math.min(255, g * lerp(1.12, 1.3, gold));
    seen[i + 2] = Math.min(255, b * 1.12);
    rough_[i + 3] = tall[i + 3] = 255;
  }
  art.dispose();
  const of = (data: ImageData, seen: boolean) => {
    const t = drawn(w, h, (pen) => pen.putImageData(data, 0, 0));
    t.colorSpace = seen ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 16;
    return t;
  };
  const rough = of(how, false);
  return new THREE.MeshPhysicalMaterial({ map: of(colour, true), roughnessMap: rough, metalnessMap: rough, bumpMap: of(high, false), bumpScale: 1.5, metalness: 1, roughness: 1, clearcoat: 0.25, clearcoatRoughness: 0.45, envMapIntensity: 1.4 });
}

/** The cover of a mushaf that is learned from, with its name in the medallion if it has one, and the spine. `fine` is how sharp it is made. */
export async function binding(family: string, name: string[], ayahs: string[], fine = 1) {
  const [front, side] = await Promise.all(["cover", "spine"].map((n) => load(`/landing/book/${n}.webp`)));
  const cover = tooled(Math.round(ART * fine), Math.round(HIGH * fine), (pen) => {
    pen.scale(fine, fine);
    pen.drawImage(front, 0, 0, ART, HIGH);
    pen.direction = "rtl";
    pen.textAlign = "center";
    pen.lineJoin = "round";
    /** Gold letters, as wide or as high as they may be, with their ink in the middle. */
    const write = (text: string, x: number, y: number, wide: number, tall: number) => {
      pen.font = `100px ${family}`;
      const m = pen.measureText(text);
      const size = 100 * Math.min(wide / m.width, tall / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent));
      pen.font = `${size}px ${family}`;
      const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = pen.measureText(text);
      const base = y + (up - down) / 2;
      const gold = pen.createLinearGradient(0, y - tall / 2, 0, y + tall / 2);
      ["#f6dc96", "#d9ab52", "#f0cd7e", "#c8973f"].forEach((c, i) => gold.addColorStop(i / 3, c));
      pen.fillStyle = "#1a0512";
      pen.fillText(text, x + 1, base + 3);
      pen.fillStyle = pen.strokeStyle = gold;
      pen.lineWidth = size * 0.012;
      pen.fillText(text, x, base);
      pen.strokeText(text, x, base);
    };
    name.forEach((word, i) => write(word, 477, i ? 794 : 676, 204, 104));
    ayahs.forEach((text, i) => write(text, 477, i ? 1151 : 310, 214, 50));
  });
  const spine = tooled(Math.round(206 * fine), Math.round(HIGH * fine), (pen) => pen.drawImage(side, 0, 0, 206 * fine, HIGH * fine));
  return { cover, spine };
}

/** Its cover faces +z when it is shut, with the spine on its right. `cup` is how far its halves lean in when it is open. */
export async function book(family: string, name: string[], ayahs: string[], cup = 0.2) {
  const group = new THREE.Group();
  const all = new THREE.Group();
  group.add(all);
  const { cover: leather, spine } = await binding(family, name, ayahs);
  // The edges of its leaves, as the site draws the stack beside an open page.
  const edges = drawn(256, 8, (pen) => {
    for (let x = 0; x < 256; x++) {
      const k = 226 + some(x * 3.7) * 29;
      pen.fillStyle = `rgb(${k},${k},${k})`;
      pen.fillRect(x, 0, 1, 8);
    }
  });
  edges.colorSpace = THREE.SRGBColorSpace;
  const stack = new THREE.MeshStandardMaterial({ color: "#f3e6cd", map: edges, roughness: 0.85 });

  const board = new THREE.Shape();
  const r = 0.04;
  board.moveTo(0, -H / 2);
  board.lineTo(W - r, -H / 2);
  board.quadraticCurveTo(W, -H / 2, W, -H / 2 + r);
  board.lineTo(W, H / 2 - r);
  board.quadraticCurveTo(W, H / 2, W - r, H / 2);
  board.lineTo(0, H / 2);
  const cover = new THREE.ExtrudeGeometry(board, { depth: BOARD - 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelOffset: -0.006, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, 0.006);
  {
    // Seen from outside, the spine is on the right of the front.
    const [at, uv] = [cover.attributes.position, cover.attributes.uv];
    for (let i = 0; i < at.count; i++) uv.setXY(i, 1 - at.getX(i) / W, at.getY(i) / H + 0.5);
  }
  const back = cover.clone().rotateZ(Math.PI);

  // On the right is 293 and on the left 294.
  const paper = [0, 1].map(() => new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.4, emissive: "#ffffff", emissiveIntensity: 0 }));
  const half = (way: 1 | -1) => {
    const side = new THREE.Group();
    const [block, page] = [new Loft(MANY + 2, -SIDE, SIDE), leaf(way > 0, 1.6)];
    side.add(new THREE.Mesh(way > 0 ? cover : back, leather), new THREE.Mesh(block.geometry, stack), new THREE.Mesh(page.geometry, paper[way > 0 ? 0 : 1]));
    all.add(side);
    return { side, block, page };
  };
  const [first, rest] = [half(1), half(-1)];
  const hinge = new Loft(20, -H / 2 + 0.004, H / 2 - 0.004, true);
  all.add(new THREE.Mesh(hinge.geometry, spine));

  // A tab to each juz: those that are past on the right, and those to come on the left.
  const step = (SIDE * 2 - 0.03) / 30;
  const flap = new THREE.Shape();
  flap.moveTo(-0.03, -step * 0.45);
  flap.lineTo(TAB - 0.012, -step * 0.45);
  flap.quadraticCurveTo(TAB, -step * 0.45, TAB, -step * 0.45 + 0.012);
  flap.lineTo(TAB, step * 0.45 - 0.012);
  flap.quadraticCurveTo(TAB, step * 0.45, TAB - 0.012, step * 0.45);
  flap.lineTo(-0.03, step * 0.45);
  const tabs = Array.from({ length: 30 }, (_, i) => {
    const [juz, here] = [i + 1, i + 1 === JUZ];
    const right = juz <= JUZ;
    const g = new THREE.ShapeGeometry(flap, 4);
    const [at, uv] = [g.attributes.position, g.attributes.uv];
    // On the left it points the other way, and what is on it does not.
    for (let k = 0; k < at.count; k++) {
      if (!right) at.setX(k, -at.getX(k));
      uv.setXY(k, clamp(right ? at.getX(k) / TAB : 1 + at.getX(k) / TAB), at.getY(k) / (step * 0.9) + 0.5);
    }
    const map = drawn(128, 112, (pen) => {
      if (here) {
        const glow = pen.createLinearGradient(0, 0, 128, 0);
        glow.addColorStop(0, "#f2682c");
        glow.addColorStop(0.6, "#4a0d38");
        pen.fillStyle = glow;
      } else pen.fillStyle = "#ffe9d8";
      pen.fillRect(0, 0, 128, 112);
      pen.fillStyle = here ? "#fff6ea" : "#5a2a44";
      pen.font = "700 72px system-ui, sans-serif";
      pen.textAlign = "center";
      pen.fillText(`${juz}`, 64, 82);
    });
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.8, side: THREE.DoubleSide, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.12 }));
    // The first juz is on the outermost leaf of the right side, and the last on that of the left.
    const deep = right ? juz / JUZ : (31 - juz) / (30 - JUZ);
    mesh.position.set((right ? 1 : -1) * PAGE, SIDE - 0.015 - step * (i + 0.5), 0);
    mesh.userData.deep = deep;
    (right ? first : rest).side.add(mesh);
    return mesh;
  });

  // The leaves that go over, each with a page on both of its sides.
  const leaves = Array.from({ length: LEAVES }, () => {
    const sides = [leaf(false, 1.4), leaf(true, 1.4)] as const;
    const mesh = sides.map((page, i) => new THREE.Mesh(page.geometry, paper[1 - i]));
    all.add(...mesh);
    return { sides, mesh };
  });

  const lamp = new THREE.PointLight("#ffe2b8", 0, 9, 1.6);
  lamp.position.set(0, 0.1, 0.9);
  group.add(lamp);
  let was = -1;

  return {
    group,
    /** Puts on the pages of a theme. */
    paint(right: THREE.Texture, left: THREE.Texture, dark: boolean) {
      [right, left].forEach((map, i) => {
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 16;
        paper[i].map?.dispose();
        paper[i].map = paper[i].emissiveMap = map;
        paper[i].color.set(dark ? "#ffffff" : "#686c6a");
        paper[i].needsUpdate = true;
      });
      stack.color.set(dark ? "#3a4258" : "#f3e6cd");
    },
    /**
     * How it lies on the left board of a stand, however far it is open: by how
     * much it leans, and how far its middle is from over the valley. It turns
     * about the joint by its spine, which stays where it is.
     */
    lies(open: number) {
      const turned = clamp(open / 0.72);
      const lean = cup - cup * ease(0.25, 1, turned);
      const apart = D * 0.3;
      const [x, z] = [lerp(W / 2, 0, ease(0, 1, turned)) - lerp(0, apart, ease(0, 0.7, turned)), -lerp(D / 2, 0.05, turned)];
      return { lean, x: -apart - (x * Math.cos(lean) + z * Math.sin(lean)), z: -0.05 - (z * Math.cos(lean) - x * Math.sin(lean)) };
    },
    /** `open` is from 0 to 1, and `glow` is how much light comes off its pages. */
    update(open: number, glow: number) {
      lamp.intensity = glow * 0.5;
      for (const p of paper) p.emissiveIntensity = glow;
      if (Math.abs(open - was) < 0.0005) return;
      was = open;
      const turned = clamp(open / 0.72);
      const wide = ease(0, 0.7, turned);
      const tilt = lerp(0, cup, ease(0.25, 1, turned));
      const apart = D * 0.3;
      first.side.rotation.y = lerp(-Math.PI, -tilt, ease(0, 1, turned));
      first.side.position.set(lerp(0, apart, wide), 0, lerp(D, 0, ease(0, 0.85, turned)));
      rest.side.rotation.y = tilt;
      rest.side.position.set(-lerp(0, apart, wide), 0, 0);
      const lie = ease(0.2, 1, turned);
      const height = (u: number) => {
        const bow = (1 - Math.exp(-u * 12)) * (1 + 0.1 * Math.sin(Math.min(1, u * 1.15) * Math.PI)) * lerp(1, 0.93, u);
        return BOARD + lerp(THICK, 0.012 + THICK * bow, lie);
      };
      const gutter = -lerp(0.004, apart, wide);
      for (const [part, way] of [[first, 1], [rest, -1]] as const) {
        const line = Array.from({ length: MANY }, (_, i): Spot => {
          const u = (i / (MANY - 1)) ** 1.6;
          return [way * lerp(gutter, PAGE, u), height(u)];
        });
        part.page.set(way > 0 ? line : [...line].reverse());
        part.block.set([...line, [way * PAGE, BOARD], [way * gutter, BOARD]], [way * W * 0.45, BOARD + 0.001]);
      }
      for (const tab of tabs) tab.position.z = lerp(BOARD + 0.004, height(1) + 0.002, tab.userData.deep);
      // The spine goes from one board to the other.
      const [a, b] = [[-lerp(0, apart, wide), 0], [first.side.position.x, first.side.position.z]] as Spot[];
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const long = Math.hypot(dx, dz) || 1;
      const out = lerp(0.05, 0.01, wide);
      const bend = (k: number, by: number): Spot => {
        const lift = Math.sin(k * Math.PI) ** 0.7 * out + by;
        return [a[0] + dx * k + (dz / long) * lift, a[1] + dz * k - (dx / long) * lift];
      };
      hinge.set([...Array.from({ length: 10 }, (_, i) => bend(i / 9, 0.008)), ...Array.from({ length: 10 }, (_, i) => bend(1 - i / 9, -0.008))], bend(0.5, 0));
      // What is on the spine goes across it, whatever its bend.
      const [at, uv] = [hinge.geometry.attributes.position, hinge.geometry.attributes.uv];
      for (let i = 0; i < uv.count; i++) uv.setXY(i, clamp(((at.getX(i) - a[0]) * dx + (at.getZ(i) - a[1]) * dz) / long ** 2), at.getY(i) / H + 0.5);
      uv.needsUpdate = true;
      // The leaves follow the cover, one after the other, and bend as they go.
      leaves.forEach(({ sides, mesh }, i) => {
        const k = ease(0.3 + i * 0.055, 0.64 + i * 0.055, open);
        mesh.forEach((m) => (m.visible = k > 0.001 && k < 0.999));
        if (!mesh[0].visible) return;
        const up = 0.03 + lerp(THICK, 0.03, lie) * 0.5;
        const spot = (u: number): Spot => {
          // How far this part of it has gone: its edge is behind where it is held.
          const own = clamp(k + Math.sin(k * Math.PI) * 0.16 * (0.5 - u));
          const at = lerp(Math.PI - tilt, tilt, own);
          return [Math.cos(at) * u * PAGE, BOARD + up + Math.sin(at) * u * PAGE + Math.min(1, u * 9) * THICK * 0.5];
        };
        const line = Array.from({ length: MANY }, (_, n) => spot((n / (MANY - 1)) ** 1.4));
        // Its first side is seen on the left, and its second on the right.
        sides[0].set([...line].reverse());
        sides[1].set(line);
      });
      // It turns about its middle, whether shut or open.
      all.position.set(lerp(W / 2, 0, ease(0, 1, turned)), 0, -lerp(D / 2, 0.05, clamp(turned)));
    },
  };
}
