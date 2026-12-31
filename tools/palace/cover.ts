import * as THREE from "three";
import { studio } from "@/components/journey/film/kit";
import { drawn } from "../../src/components/landing/palace/view";
import { TALL, volume } from "../../src/components/landing/palace/volume";

/*
 * The mushaf of the hall, open at its last pages, with nothing behind it. The
 * school shows pages in it: it is bundled, put on a page of the site, and `cover(false)` and `cover(true)`
 * give it by day and by night.
 */
export const [WIDE, HIGH] = [2.42, 1.64];

export async function cover(dark: boolean) {
  const canvas = document.createElement("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(WIDE * 900, HIGH * 900, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  // The light of the hall.
  const sun = new THREE.DirectionalLight(dark ? "#ffcf96" : "#ffd9ae", dark ? 1.1 : 2.4);
  sun.position.set(-6, 6, 9);
  scene.add(sun, new THREE.HemisphereLight("#e9dcff", "#ffcfb0", dark ? 0.7 : 1.2));
  scene.environment = studio(renderer, "#c9b4e6", "#ffcfa6", "#b98a78", [[-6, 5, 7, 5, 5, "#ffe6c0", 7], [7, 3, 5, 3, 7, "#d9c8ff", 3], [0, 8, 2, 8, 2, "#ffffff", 3]]).texture;
  scene.environmentIntensity = dark ? 0.6 : 0.9;
  const book = await volume("serif");
  const blank = () => drawn(8, 8, (pen) => {
    pen.fillStyle = dark ? "#0f141c" : "#fffdf9";
    pen.fillRect(0, 0, 8, 8);
  });
  book.paint(603, [blank(), blank()], dark);
  book.turn(603, true);
  scene.add(book.group);
  const camera = new THREE.PerspectiveCamera((Math.atan(HIGH / 2 / 9) * 360) / Math.PI, WIDE / HIGH, 0.1, 40);
  camera.position.z = 9;
  book.update(0.999, 9);
  book.update(1, 9);
  renderer.render(scene, camera);
  return { url: canvas.toDataURL("image/png"), tall: TALL / HIGH };
}
Object.assign(window, { cover });
