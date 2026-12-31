import * as THREE from "three";
import { drawing } from "./kit";
import { picture } from "@/components/landing/palace/view";

/** How steeply its boards lie, on which the two halves of the book do too. */
export const CUP = 0.46;
/** How far a board goes up from where the two cross, and down. */
const [UP, DOWN, DEEP, THICK] = [1.12, 1.24, 1.62, 0.05];

/**
 * The stand that a Quran is read from: two carved boards of walnut that go
 * through each other, on a low table with eight sides. The valley between them
 * runs along z, and what lies in it has its spine at the height of `top`.
 */
export async function rehal() {
  const map = await picture("way/walnut");
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const carved = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2.2, roughness: 0.42, metalness: 0.08, color: "#ffd9bb", envMapIntensity: 1.1 });
  const plain = new THREE.MeshStandardMaterial({ color: "#3a1a10", roughness: 0.55, envMapIntensity: 0.9 });
  const brass = new THREE.MeshStandardMaterial({ color: "#d9a24c", roughness: 0.28, metalness: 0.95 });
  const group = new THREE.Group();

  // A board: its top has a wave to it, and its foot is cut into an arch.
  const d = DEEP / 2;
  const s = new THREE.Shape();
  s.moveTo(-DOWN, -d);
  s.lineTo(UP - 0.1, -d);
  s.bezierCurveTo(UP + 0.02, -d, UP - 0.04, -d * 0.55, UP + 0.03, -d * 0.42);
  s.bezierCurveTo(UP + 0.09, -d * 0.2, UP + 0.13, -d * 0.12, UP + 0.16, 0);
  s.bezierCurveTo(UP + 0.13, d * 0.12, UP + 0.09, d * 0.2, UP + 0.03, d * 0.42);
  s.bezierCurveTo(UP - 0.04, d * 0.55, UP + 0.02, d, UP - 0.1, d);
  s.lineTo(-DOWN, d);
  s.lineTo(-DOWN, d * 0.62);
  s.bezierCurveTo(-DOWN + 0.34, d * 0.6, -DOWN + 0.4, d * 0.3, -DOWN + 0.56, 0);
  s.bezierCurveTo(-DOWN + 0.4, -d * 0.3, -DOWN + 0.34, -d * 0.6, -DOWN, -d * 0.62);
  s.closePath();
  const board = new THREE.ExtrudeGeometry(s, { depth: THICK, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -THICK);
  {
    // The picture is half of a panel, and is seen twice along the board.
    const [at, uv] = [board.attributes.position, board.attributes.uv];
    for (let i = 0; i < at.count; i++) uv.setXY(i, ((at.getX(i) + DOWN) / (UP + DOWN + 0.16)) * 2, at.getY(i) / DEEP + 0.5);
  }
  const lay = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  board.applyMatrix4(lay);
  const table = 0.8;
  const top = table + DOWN * Math.sin(CUP) + 0.05;
  for (const way of [1, -1]) {
    const mesh = new THREE.Mesh(board, [carved, plain]);
    // The other one is the same board, turned half round.
    if (way < 0) mesh.rotation.set(0, Math.PI, 0);
    const side = new THREE.Group();
    side.add(mesh);
    side.rotation.z = way * CUP;
    side.position.y = top;
    group.add(side);
  }

  // The table.
  const turn = Math.PI / 8;
  const wood = new THREE.CylinderGeometry(1.5, 1.42, table - 0.16, 8, 1, true).rotateY(turn);
  {
    const uv = wood.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 8, uv.getY(i) * 0.96 + 0.02);
  }
  const part = (g: THREE.BufferGeometry, m: THREE.Material, y: number) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.y = y;
    group.add(mesh);
  };
  part(wood.toNonIndexed(), carved, (table - 0.16) / 2 + 0.06);
  part(new THREE.CylinderGeometry(1.64, 1.56, 0.08, 8).rotateY(turn), plain, table - 0.04);
  // Its top is laid with lines of brass: squares that are turned on each other, out to its eight sides.
  const laid = drawing(1024, 1024, (pen) => {
    pen.fillStyle = "#3b170f";
    pen.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 90; i++) {
      pen.fillStyle = `rgba(${i % 2 ? "20,6,4" : "120,62,34"},.1)`;
      pen.fillRect(0, i * 11.4 + Math.sin(i * 7) * 5, 1024, 3 + (i % 5));
    }
    pen.translate(512, 512);
    pen.lineJoin = "miter";
    const ring = (r: number, step: number, thin: number, colour: string) => {
      pen.strokeStyle = colour;
      pen.lineWidth = thin;
      for (let k = 0; k < 8; k++) {
        const at = (n: number) => [Math.cos((n * Math.PI) / 4 + Math.PI / 8) * r, Math.sin((n * Math.PI) / 4 + Math.PI / 8) * r] as const;
        pen.beginPath();
        pen.moveTo(...at(k));
        pen.lineTo(...at(k + step));
        pen.stroke();
      }
    };
    ring(488, 1, 9, "#d9a452");
    ring(462, 1, 3, "#d9a452");
    ring(452, 3, 13, "#1d0806");
    ring(452, 3, 6, "#cf9a48");
    ring(452, 2, 13, "#1d0806");
    ring(452, 2, 6, "#e2b264");
  });
  const cloth = new THREE.CircleGeometry(1.6, 8).rotateZ(turn).rotateX(-Math.PI / 2);
  part(cloth, new THREE.MeshStandardMaterial({ map: laid, roughness: 0.4, metalness: 0.15 }), table + 0.003);
  part(new THREE.CylinderGeometry(1.585, 1.585, 0.024, 8).rotateY(turn), brass, table - 0.09);
  part(new THREE.CylinderGeometry(1.6, 1.68, 0.1, 8).rotateY(turn), plain, 0.05);
  part(new THREE.CylinderGeometry(1.55, 1.55, 0.026, 8).rotateY(turn), brass, 0.11);
  return { group, top, map };
}
