// Armen til de kjempestore romvesenene. Den brukes av skyggene på romskipet og av det som slår på ruta i poden.
import * as THREE from 'three';

const JOINTS = 10;
const up = new THREE.Vector3(0, 1, 0);
const [d, e] = [new THREE.Vector3(), new THREE.Vector3()];
const [q, r] = [new THREE.Quaternion(), new THREE.Quaternion()];
const m = new THREE.Matrix4();

// Legger leddene i armen langs en kurve. at(t) gir stedet i rommet fra skulderen (0) til hånden (1).
export function layArm(joints, at, size = 1) {
  let before = at(0, new THREE.Vector3());
  q.identity();
  for (let i = 0; i < JOINTS; i++) {
    const next = at((i + 1) / JOINTS, new THREE.Vector3());
    const along = d.subVectors(next, before);
    const long = along.length() || 0.01;
    along.divideScalar(long);
    // Vrir seg så lite som mulig fra forrige ledd, så armen ikke tvinnes.
    e.copy(up).applyQuaternion(q);
    q.premultiply(r.setFromUnitVectors(e, along));
    const bone = joints[i];
    const thick = (0.95 - 0.02 * i) * size;
    bone.matrixWorld.copy(m.compose(before, q, e.set(thick, i === JOINTS - 1 ? Math.min(1.1 * size, long / 0.8) : long / 0.8, thick)));
    before = next;
  }
}
