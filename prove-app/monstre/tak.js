// Når et monster tar deg: hendene griper rundt hodet ditt, én først og så den andre, og drar til hver gang det biter.
import * as THREE from 'three';
import { bendArm } from './kropp.js';
import { EYE } from './liv.js';
import { BITES } from './skremsel.js';

const { smoothstep: smooth, lerp } = THREE.MathUtils;
const FIRST = { R: 0.05, L: 0.15 }; // sekunder etter smellet til hver hånd er der
const [at, way, elbow, out, top] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const UP = new THREE.Vector3(0, 1, 0);

// Hvor mye av blikket som skal treffe øynene dets og ikke munnen. Først ser du hele ansiktet, og så bare gapet.
const stare = (u) => 0.62 * (1 - smooth(u, 0.5, 0.6)) + 0.4 * smooth(u, 0.68, 0.85) * (1 - smooth(u, 1.02, 1.1));

// Midt mellom øynene, i forhold til hodet. Finnes én gang for hver figur.
function eyesOf(figure) {
  if (figure.gaze !== undefined) return figure.gaze;
  const sum = new THREE.Vector3();
  let n = 0;
  figure.gaze = null;
  figure.root.updateMatrixWorld(true); // skinnet regner bare riktig etter denne
  for (const mesh of figure.meshes) {
    const from = mesh.userData.original;
    if (!mesh.isSkinnedMesh || !(from?.name === EYE || from?.emissive?.getHex())) continue;
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i += 3) { mesh.getVertexPosition(i, at); sum.add(at.applyMatrix4(mesh.matrixWorld)); n++; }
  }
  if (n) figure.gaze = figure.bones.Hode.worldToLocal(sum.divideScalar(n));
  return figure.gaze;
}

// Flytter punktet som skal rett foran deg, fra munnen og opp mot øynene. Svaret er hvor mye lenger unna det må være.
export function meet(figure, point, dir, u) {
  const eyes = (figure.bones.OverarmL || figure.bones.Leppe0) && figure.bones.Munn && u > 0 && eyesOf(figure);
  if (!eyes) return 0;
  const much = stare(u);
  at.copy(eyes).applyMatrix4(figure.bones.Hode.matrixWorld).sub(point);
  at.addScaledVector(dir, -at.dot(dir)); // bare opp og til siden, ikke nærmere
  at.clampLength(0, 0.8);
  point.addScaledVector(at, much);
  return much * at.length() * 0.62;
}

// Den tykke hånden er rundt livet ditt, og fingrene lukker seg foran brystet. much er hvor langt den har lukket seg.
export function clutch(monster, eye, dir, u) {
  const { bones } = monster.figure;
  if (!bones.OverarmL || !bones.HåndL) return;
  monster.root.updateWorldMatrix(true, true);
  out.crossVectors(dir, UP);
  const squeeze = 0.012 * Math.sin(u * 5) + 0.006 * Math.sin(u * 31);
  at.copy(eye).addScaledVector(dir, 0.40).addScaledVector(out, 0.30 - squeeze);
  at.y -= 0.36;
  way.copy(out).multiplyScalar(-1).addScaledVector(dir, -0.35);
  way.y += 0.12;
  elbow.copy(out).multiplyScalar(0.8);
  elbow.y -= 0.6;
  bendArm(bones, 'L', { position: at, direction: way.normalize(), elbow: elbow.normalize() }, monster.root.rotation.y);
  bones.OverarmL.scale.setScalar(1);
}

export function seize(monster, eye, dir, u) {
  const { bones } = monster.figure;
  if (!bones.OverarmL || !bones.HåndL || u < 0 || monster.kind?.chains) return; // med motorsager griper man ikke
  monster.root.updateWorldMatrix(true, true);
  out.crossVectors(dir, UP); // til høyre for deg
  const pull = BITES.reduce((sum, t) => sum + smooth(u, t - 0.05, t) * (1 - smooth(u, t + 0.05, t + 0.3)), 0);
  const big = THREE.MathUtils.clamp(monster.root.scale.x, 1, 2); // store hender trenger mer plass
  for (const side of 'LR') {
    if (side === 'L' && monster.kind?.saw) continue; // den hånden er ei sag
    const much = smooth(u, FIRST[side] - 0.05, FIRST[side] + 0.05);
    if (much <= 0) continue;
    // Hver hånd kommer på den siden skulderen er, også når det henger opp ned.
    const s = bones[`Overarm${side}`].getWorldPosition(at).sub(eye).dot(out) > bones[`Overarm${side === 'L' ? 'R' : 'L'}`].getWorldPosition(way).sub(eye).dot(out) ? 1 : -1;
    const shake = 0.006 * Math.sin(u * 53 + s);
    at.copy(eye).addScaledVector(dir, big * lerp(0.42, 0.32, pull)).addScaledVector(out, s * (big * lerp(0.37, 0.29, pull) + shake));
    at.y += (side === 'L' ? 0.02 : -0.12) + shake;
    way.copy(dir).multiplyScalar(-0.75).addScaledVector(out, -s * 0.55);
    way.y += 0.35;
    elbow.copy(out).multiplyScalar(s).addScaledVector(top.set(0, 1, 0).applyQuaternion(monster.root.quaternion), 0.35);
    const arm = ['Overarm', 'Underarm', 'Hånd'].map((name) => bones[`${name}${side}`]);
    const was = arm.map((bone) => bone.quaternion.clone());
    bendArm(bones, side, { position: at, direction: way.normalize(), elbow: elbow.normalize() }, monster.root.rotation.y);
    arm[0].scale.setScalar(1);
    arm.forEach((bone, i) => bone.quaternion.slerpQuaternions(was[i], bone.quaternion.clone(), much));
  }
}
