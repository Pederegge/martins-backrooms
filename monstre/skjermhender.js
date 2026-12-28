// Hendene på skjerm: apen holder i sverdet og blasteren du ser foran deg, så de ikke svever i lufta.
// I brillene er det omvendt, der følger våpenet hånden.
import * as THREE from 'three';
import { fistAt } from './kropp.js';

const TILT = 0.95;   // så mye bladet peker opp fra hånden, se sverd.js
const LEAN = 0.3;    // så mye pistolgrepet heller, se blaster.js
const ARM = 1.5;     // lenger unna enn dette holder du det ikke selv
const ONE = new THREE.Vector3(1, 1, 1);
const GRIP = 0.055;  // fra hjaltet til midten av grepet

const way = (root, x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(root.quaternion);

// Hånden som passer rundt noe som alt står der det skal. off er fra midten av tingen til neven.
function around(side, root, fingers, thumb, direction, up, off) {
  const hand = { position: new THREE.Vector3(), direction, up, fingers, thumb, hold: 1 };
  const fist = fistAt(side, hand, fingers, thumb, root.scale.x, new THREE.Vector3()); // så langt neven er fra håndleddet
  hand.position.copy(root.position).add(off).sub(fist);
  return hand;
}

// Svarer med hendene slik kropp.js vil ha dem, og bare for det som synes.
export function screenHands({ sword, blaster, carried, poke, camera }) {
  const hands = {};
  // Sverdet kan også stå hos noen andre, som bøddelen, og da skal ikke armen din strekke seg etter det.
  const yours = (root) => root.position.distanceTo(new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld)) < ARM;
  if (sword?.root.visible && !sword.stone && yours(sword.root)) {
    const { root } = sword;
    const [thumb, fingers] = [way(root, 0, 1, 0), way(root, 0, 0, -1)];
    const direction = fingers.clone().multiplyScalar(Math.sin(TILT)).addScaledVector(thumb, Math.cos(TILT));
    const up = thumb.clone().multiplyScalar(Math.sin(TILT)).addScaledVector(fingers, -Math.cos(TILT));
    hands.R = around('R', root, fingers, thumb, direction, up, thumb.clone().multiplyScalar(-GRIP * root.scale.x));
  }
  if (!hands.R && carried?.visible && carried.parent) {
    // En nøtt eller noe annet rundt: hånden ligger under, med håndflaten opp.
    const [right, up, back] = [0, 1, 2].map((i) => new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, i));
    const fingers = back.negate().addScaledVector(right, -0.45).normalize();
    const thumb = right.clone().addScaledVector(fingers, -right.dot(fingers)).normalize();
    const hand = around('R', { position: carried.position, scale: ONE }, fingers, thumb, fingers, thumb, up.multiplyScalar(-0.075));
    hand.hold = 0.35;
    hands.R = hand;
  }
  if (!hands.R && poke > 0) {
    // Et slag med bare neven.
    const out = Math.sin(Math.PI * Math.min(1, poke / 0.32));
    const [right, up, back] = [0, 1, 2].map((i) => new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, i));
    const fingers = back.negate();
    const at = new THREE.Vector3(0.34 - 0.22 * out, -0.36 + 0.16 * out, -0.42 - 0.38 * out).applyMatrix4(camera.matrixWorld);
    hands.R = around('R', { position: at, scale: ONE }, fingers, right.negate().addScaledVector(up, 0.6).normalize(), fingers, up, new THREE.Vector3());
  }
  if (blaster?.root.visible && yours(blaster.root)) {
    const { root } = blaster;
    const [direction, up] = [way(root, 0, 0, -1), way(root, 0, 1, 0)];
    const thumb = up.clone().multiplyScalar(Math.cos(LEAN)).addScaledVector(direction, Math.sin(LEAN));
    const fingers = direction.clone().multiplyScalar(Math.cos(LEAN)).addScaledVector(up, -Math.sin(LEAN));
    hands.L = around('L', root, fingers, thumb, direction, up, up.clone().multiplyScalar(-0.042 * root.scale.x).addScaledVector(direction, -0.028 * root.scale.x));
  }
  return hands;
}
