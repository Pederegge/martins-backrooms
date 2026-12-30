// Den som tar deg er et av romvesenene, uansett hvilket monster som nådde deg. Det er det samme romvesenet som sto over deg på operasjonsbordet.
// Ansiktet følger de samme banene som monstrene gjorde i skremsel.js. I tillegg kommer to armer inn fra hver sin side og lukker seg rundt deg.
import { formOf } from './livsform.js';
import * as THREE from 'three';
import { ORDER } from '../verden/lett.js';
import { Figure, loadFigure } from './figur.js';
import { gape } from './gap.js';
import { layArm } from './kjemper.js';
import { BITES } from './skremsel.js';

const FILES = ['./figurer/romvesen-2.glb', './figurer/romvesen-arm.glb'];
const JOINTS = 10;
const SIZE = 1.15;    // hvor stort ansiktet er
const ARM = 0.24;     // hvor stor armen er
const FIRST = { '-1': 0.06, 1: 0.2 }; // sekunder etter smellet til hver hånd er der

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const UP = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);
const [from, high, near, end, right, bend] = [...Array.from({ length: 5 }, () => new THREE.Vector3()), new THREE.Quaternion()];

export class Visitor {
  // Bare i historien. I modusene er det den som fanget deg du skal se.
  static comesTo(bane) { return !bane.friendly && !bane.sea && !bane.single && ORDER.includes(bane.key); }

  static load() { return Promise.all(FILES.map(loadFigure)); }

  constructor([face, arm], light) {
    this.name = 'romvesen';
    this.kind = { size: SIZE, pitch: 0.85 };
    this.time = this.sunk = 0;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.figure = new Figure(face, light, { own: true, wet: 1.2, form: formOf('romvesen') });
    this.root = this.figure.root;
    this.arms = [-1, 1].map((side) => {
      const figure = new Figure(arm, light, { own: true, wet: 1.2, form: formOf('romvesen') });
      figure.spot = new THREE.Vector3();
      figure.uniforms.uUnder.value = 1;
      const joints = Array.from({ length: JOINTS }, (_, i) => figure.bones[`Ledd${i}`]);
      for (const j of joints) j.matrixAutoUpdate = j.matrixWorldAutoUpdate = false;
      const claws = Object.values(figure.bones).filter((o) => o.name.startsWith('Klo'));
      this.group.add(figure.root);
      return { side, figure, joints, claws, straight: claws.map((c) => c.quaternion.clone()) };
    });
    this.group.add(this.root);
    this.group.traverse((o) => { o.renderOrder = 901; }); // foran mørket som legger seg rundt deg
  }

  // Bildene legges klare på forhånd, så det ikke hakker når det smeller.
  warm(renderer) { this.group.traverse((o) => { if (o.material?.map) renderer.initTexture(o.material.map); }); }

  shape() { this.root.scale.setScalar(SIZE); }

  // Gapet åpner seg for hvert bitt, og er på vidt gap til slutt.
  bite(t, u) {
    const chew = BITES.reduce((most, at) => Math.max(most, smooth(u, at - 0.22, at - 0.03) * (1 - smooth(u, at + 0.02, at + 0.2))), 0);
    gape(this.figure, u < 0 ? 0.3 : Math.max(0.35 + 0.65 * chew, smooth(u, 0.95, 1.1)));
  }

  // De to hendene lukker seg rundt deg. dir er veien fra deg og mot ansiktet.
  hold(eye, dir, u, front) {
    right.crossVectors(dir, UP);
    for (const { side, figure, joints, claws, straight } of this.arms) {
      const much = smooth(u, FIRST[side] - 0.06, FIRST[side] + 0.06);
      figure.root.visible = much > 0 && this.root.visible;
      if (!figure.root.visible) continue;
      const pull = BITES.reduce((sum, at) => sum + smooth(u, at - 0.05, at) * (1 - smooth(u, at + 0.05, at + 0.3)), 0);
      const shake = 0.006 * Math.sin(u * 53 + side);
      const put = (out, ahead, aside, up) => out.copy(eye).addScaledVector(dir, ahead).addScaledVector(right, side * aside).addScaledVector(UP, up);
      // Skulderen er bak ansiktet. Armen går i bue ut til siden, og hånden kommer inn mot kinnet ditt.
      put(from, 1.5, 0.35, -0.75);
      put(high, 1.6, 1.3, side < 0 ? 0.35 : -0.1);
      put(near, 1.35, 1.05, side < 0 ? 0.24 : -0.02);
      put(end, mix(0.8, 0.68, pull), mix(1.3, mix(0.56, 0.44, pull), much) + shake, (side < 0 ? 0.1 : -0.16) + shake);
      const curl = mix(0.05, 0.3 + 0.35 * pull, much);
      claws.forEach((c, i) => c.quaternion.copy(straight[i]).multiply(bend.setFromAxisAngle(X, curl)));
      layArm(joints, (k, out) => {
        const s = 1 - k;
        return out.set(0, 0, 0).addScaledVector(from, s * s * s).addScaledVector(high, 3 * s * s * k).addScaledVector(near, 3 * s * k * k).addScaledVector(end, k * k * k);
      }, ARM);
      for (const c of claws) c.updateMatrixWorld(true);
      figure.spot.copy(end);
      figure.uniforms.uTorch.value = this.figure.uniforms.uTorch.value * 0.8;
      figure.uniforms.uFront.value = front;
      figure.update(0, eye);
    }
  }

  dispose() {
    this.group.removeFromParent();
    for (const { figure } of [this, ...this.arms]) figure.dispose();
  }
}
