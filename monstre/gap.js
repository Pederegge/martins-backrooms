// Det runde gapet til romvesenet. Leppene åpnes og vrenges ut, og tunga kommer fram. Kommer oppå bevegelsen figuren gjør fra før.
import * as THREE from 'three';

const WIDE = 0.05;    // så langt ut går leppene, i meter på figuren
const LICK = 0.15;    // og så langt fram kommer tunga
const FORWARD = new THREE.Vector3(0, 1, 0);

// open er fra 0 til 1. Kalles rett etter figure.update(), for den setter alt tilbake for hvert bilde.
export function gape(figure, open, lick = open) {
  const { bones } = figure;
  if (!bones.Leppe0) return;
  if (!figure.lips) {
    // Hver leppe flytter seg bort fra midten av gapet, slik det er når figuren står stille.
    const all = Object.keys(bones).filter((n) => n.startsWith('Leppe')).map((n) => bones[n]);
    const middle = all.reduce((sum, b) => sum.add(b.position), new THREE.Vector3()).divideScalar(all.length);
    figure.lips = all.map((bone) => [bone, bone.position.clone().sub(middle).normalize()]);
    figure.licks = FORWARD.clone().applyQuaternion(all[0].quaternion);
  }
  for (const [bone, way] of figure.lips) bone.position.addScaledVector(way, WIDE * open);
  bones.Tunge0.position.addScaledVector(figure.licks, LICK * lick);
}
