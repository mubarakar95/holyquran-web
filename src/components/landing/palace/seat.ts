import * as THREE from "three";
import { WIDE } from "./view";

/*
 * Where the mushaf of the first screen is, and where it is seen from. The film
 * ends with it in the same place, so that one goes over into the other.
 */

/** Where the pictures of the palace were taken from: tools/palace/shape.ts. */
export const EYE = new THREE.Vector3(0, 2.7, 17);
export const LOOK = new THREE.Vector3(0, 3.35, 0);
export const FOV = 40;
const TAN = Math.tan((FOV * Math.PI) / 360);
/** The middle of the mushaf, which stands over the carved stand. */
export const BOOK = new THREE.Vector3(0, 2.62, 0);
/** How large it is before it opens, so that its cover is seen, and how much higher that has it. */
export const SHUT = 1.42;
export const RAISED = (SHUT - 1.24) * 0.75;
/** On a tall screen the picture is the lower part of it, with more sky over it. */
export const TALL = 0.72;

/** How wide it is seen on a screen of this shape. */
export const opening = (aspect: number) => (Math.atan(aspect < 1 ? TAN / TALL : TAN * Math.min(1, WIDE / aspect) * 0.965) * 360) / Math.PI;
/** How it moves by itself. */
export const hovers = (now: number) => Math.sin(now * 0.9) * 0.035;
export const turns = (now: number) => 0.34 + Math.sin(now * 0.45) * 0.2;
export const bobs = (now: number) => Math.sin(now * 0.32) * 0.05;

const eye = new THREE.Object3D();
const flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const euler = new THREE.Euler();
/** The mushaf as the first screen has it at this time, from where one looks at it. */
export function seated(aspect: number, now: number, calm: boolean, at: THREE.Vector3, turn: THREE.Quaternion) {
  const fov = opening(aspect);
  eye.position.copy(EYE);
  if (!calm) eye.position.y += bobs(now);
  // An object looks along z, and a camera against it.
  eye.lookAt(LOOK);
  eye.quaternion.multiply(flip);
  const back = eye.quaternion.clone().invert();
  at.copy(BOOK);
  at.y += RAISED + (calm ? 0 : hovers(now));
  at.sub(eye.position).applyQuaternion(back);
  if (aspect < 1) at.y -= (1 - TALL) * Math.tan((fov * Math.PI) / 360) * -at.z;
  turn.setFromEuler(euler.set(-0.06, calm ? 0.34 : turns(now), 0)).premultiply(back);
  return { fov, size: SHUT };
}
