// Lukker hånda til en ape rundt et skaft og vrir den riktig vei. Apene til deg selv og vennene gjør det i kropp.js, dette er for dem datamaskinen styrer.
// Kalles etter at armen har fått plassen sin. fingers er dit fingrene peker, og thumb dit tommelen peker, i verden.
import * as THREE from 'three';
import { basis, setWorld } from './kropp.js';

const CURL = { Fingre: 1.45, Tupper: 1.75, Tommel: 0.75 };
const known = new WeakMap();
const [frame, q, r] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Quaternion()];

// Hvordan hånda står i Blender: fingrene ned og tommelen fram.
function learn(figure, side) {
  const rest = {};
  for (const { skeleton } of figure.meshes) skeleton?.bones.forEach((bone, i) => { rest[bone.name] ??= new THREE.Quaternion().setFromRotationMatrix(frame.copy(skeleton.boneInverses[i]).invert()); });
  const palm = rest[`Hånd${side}`];
  if (!palm) return null;
  const curls = [];
  for (const [name, angle] of Object.entries(CURL)) {
    const bone = figure.bones[name + side];
    if (!bone || !rest[bone.name] || !rest[bone.parent.name]) continue;
    const above = rest[bone.parent.name].clone().invert();
    const axis = new THREE.Vector3(0, name === 'Tommel' ? -1 : 0, name === 'Tommel' ? 0.35 : 1).normalize().multiplyScalar(side === 'R' ? 1 : -1).applyQuaternion(above);
    curls.push({ bone, angle, axis, home: above.multiply(rest[bone.name]), was: bone.quaternion.clone() });
  }
  return { palm: basis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Quaternion()).invert().multiply(palm), curls };
}

const handOf = (figure, side) => {
  const both = known.get(figure) ?? {};
  known.set(figure, both);
  return (both[side] === undefined ? (both[side] = learn(figure, side)) : both[side]);
};

export function clasp(figure, side, fingers, thumb, hold = 1) {
  const hand = handOf(figure, side);
  if (!hand) return;
  const palm = figure.bones[`Hånd${side}`];
  setWorld(palm, basis(fingers, thumb, r).multiply(hand.palm));
  for (const { bone, angle, axis, home } of hand.curls) bone.quaternion.copy(q.setFromAxisAngle(axis, angle * hold)).multiply(home);
  palm.updateWorldMatrix(false, true);
}

// Åpner hånda igjen.
export function unclasp(figure, side) { for (const { bone, was } of known.get(figure)?.[side]?.curls ?? []) bone.quaternion.copy(was); }
