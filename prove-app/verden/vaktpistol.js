// Plasmapistolen noen av vaktene hos kopiene har i stedet for spydet. Vakten stopper, løfter den og sikter mens den lades, og så kommer en kule som går så sakte at du kan gå unna den.
import * as THREE from 'three';
import { blasterMesh, passes } from '../monstre/blaster.js';
import { bendArm } from '../monstre/kropp.js';
import { rules } from './nivaa.js';
import { gap } from './smaatt.js';

const SIZE = 1.45;            // så mye større enn din
const MUZZLE = 0.3;           // fra hånden til enden av løpet
const [FAR, CLOSE] = [8, 4];  // herfra kan den skyte, og så nær stopper den
const AIMS = 1.25;            // sekunder den sikter. På easy sikter den lenger
const LOCKS = 0.2;            // rett før skuddet følger den ikke med lenger, og da kan du hoppe til siden
const RESTS = 2.1;            // sekunder mellom skuddene
const BESIDE = 0.45;          // så langt ut til hver side må det også være fritt
const STANDS = 0.5;           // så lenge står den etter et skudd
const [SPEED, BALL] = [4.8, 0.2]; // farten på kula i meter i sekundet, og hvor stor den er
const HITS = 0.3;             // så nær hodet må den gå for å treffe
const DROPS = 0.55;           // sekunder pistolen er i lufta når den mister den
const [at, way, elbow, out, look] = Array.from({ length: 5 }, () => new THREE.Vector3());
const aim = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);

export class GuardGun {
  constructor(guard, group) {
    Object.assign(this, { guard, group, on: false, aims: 0, wait: 0, stands: 0, raise: 0, fall: null, to: new THREE.Vector3(), who: { kind: {}, guard } });
    this.model = blasterMesh();
    this.model.root.visible = false;
    group.add(this.model.root);
    // Spydet er i samme figur som tennene. Med pistolen tegnes bare det som ikke sitter i hånden.
    this.teeth = guard.figure.meshes.find((m) => /spyd/i.test(m.name));
    if (!this.teeth) return;
    const { geometry, skeleton } = this.teeth;
    const hand = skeleton.bones.findIndex((b) => b.name === 'HåndR');
    const { index, attributes: { skinIndex } } = geometry;
    const left = [];
    for (let i = 0; i < index.count; i += 3) if (skinIndex.getX(index.getX(i)) !== hand) left.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
    this.spear = geometry;
    this.bare = new THREE.BufferGeometry().setIndex(left);
    for (const [name, points] of Object.entries(geometry.attributes)) this.bare.setAttribute(name, points);
    this.bare.boundingSphere = geometry.boundingSphere;
  }

  // Pistol eller spyd denne gangen.
  arm(on) {
    Object.assign(this, { on, aims: 0, wait: 0.4, stands: 0, raise: 0, fall: null });
    this.model.root.visible = false;
    if (this.teeth) this.teeth.geometry = on ? this.bare : this.spear;
  }

  // Svarer ja når vakten står og skyter, og nei når den skal løpe som ellers.
  shoots(delta) {
    const { guard, guard: { game, bane, figure } } = this;
    const { head } = game;
    this.wait = Math.max(0, this.wait - delta);
    this.stands = Math.max(0, this.stands - delta);
    const far = gap(guard, head);
    const [dx, dz] = [(BESIDE * (head.z - guard.z)) / (far || 1), (-BESIDE * (head.x - guard.x)) / (far || 1)];
    const clear = [-1, 0, 1].every((s) => !bane.wallsBetween(guard.x + s * dx, guard.z + s * dz, head.x, head.z)); // pistolen er ute til siden, og kula skal ikke gå i dørkarmen
    if (this.aims && !clear) { this.aims = 0; this.wait = 0.5; }
    if (!this.aims && !this.stands && (!clear || far > (this.wait ? CLOSE : FAR))) {
      if (this.still) { this.still = false; figure.play('Jakt', { speed: 0.81, fade: 0.15 }); }
      return false;
    }
    if (!this.still) { this.still = true; figure.play('Stå', { fade: 0.15 }); }
    const long = AIMS * (rules().tough < 1 ? 1.4 : 1);
    if (!this.aims && !this.wait) {
      this.aims = 1e-3;
      guard.voice.once('lad', 0.9, undefined, 0.8);
      if (!this.told) { this.told = true; game.say('Plasma gun!\nMove or hide!', 2.5); }
    } else if (this.aims) this.aims += delta;
    if (this.aims < long - LOCKS) this.to.copy(head);
    if (this.aims >= long) this.fire();
    const turn = Math.atan2(this.to.x - guard.x, this.to.z - guard.z) - guard.heading;
    guard.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, delta * 8);
    const { uRed, uMuch } = guard.sign.material.uniforms;
    uRed.value = 1;
    uMuch.value += (1 - uMuch.value) * Math.min(1, delta * 6);
    guard.place(delta);
    return true;
  }

  fire() {
    const { guard, guard: { game } } = this;
    Object.assign(this, { aims: 0, wait: RESTS / rules().fierce, stands: STANDS });
    const from = at.set(0, 0.02, -MUZZLE).applyMatrix4(this.model.root.matrixWorld).clone();
    game.spark(from, 6);
    game.blaster.send(from, look.copy(this.to).sub(from), false, SPEED, BALL, 0, { who: this.who });
    guard.voice.once('plasma', 1, undefined, 0.7);
  }

  // Etter at figuren er flyttet: armen løftes, og pistolen legges i hånden.
  hold(delta) {
    const { guard, guard: { figure: { bones } }, model: { root, uniforms } } = this;
    if (!this.on) return;
    if (!guard.up) { this.tumble(delta); return; }
    uniforms.uTime.value += delta;
    uniforms.uCharge.value = Math.min(1, this.aims / AIMS);
    this.raise += ((this.aims || this.stands ? 1 : 0.35) - this.raise) * (1 - Math.exp(-8 * delta));
    root.visible = true;
    guard.root.updateWorldMatrix(true, true);
    bones.OverarmR.getWorldPosition(at);
    if (this.aims || this.stands) way.copy(this.to).sub(at).normalize(); else way.set(Math.sin(guard.heading), 0, Math.cos(guard.heading));
    way.y -= 0.9 * (1 - this.raise);
    way.normalize();
    out.set(-Math.cos(guard.heading), 0, Math.sin(guard.heading)); // ut til høyre for den
    at.addScaledVector(way, 0.55).addScaledVector(out, 0.04);
    elbow.copy(out).multiplyScalar(0.7).addScaledVector(UP, -0.8).normalize();
    bendArm(bones, 'R', { position: at.clone(), direction: way.clone(), elbow: elbow.clone() }, guard.heading);
    guard.root.updateWorldMatrix(true, true);
    bones.HåndR.getWorldPosition(root.position).addScaledVector(way, 0.04);
    root.quaternion.setFromRotationMatrix(aim.lookAt(at.set(0, 0, 0), way, UP));
    root.scale.setScalar(SIZE);
    root.updateMatrixWorld(true);
  }

  // Slått ut mister den pistolen, og den blir borte sammen med vakten.
  tumble(delta) {
    const { guard, model: { root, uniforms } } = this;
    uniforms.uCharge.value = 0;
    if (!this.fall) this.fall = { from: root.position.clone(), age: 0, spin: 4 + 4 * Math.random() };
    const { fall } = this;
    fall.age += delta;
    const k = Math.min(1, fall.age / DROPS);
    root.position.y = THREE.MathUtils.lerp(fall.from.y, guard.y + 0.06, k * k) + 0.35 * Math.sin(Math.PI * k);
    if (k < 1) root.rotateX(fall.spin * delta); else root.rotation.set(0, root.rotation.y, Math.PI / 2);
    root.visible = guard.root.visible;
  }

  hide() { this.model.root.visible = false; }

  // Traff kula deg?
  touches(bolt, from) { return passes(from, bolt.at, this.guard.game.head) < HITS; }

  dispose() {
    this.arm(false);
    this.bare?.dispose();
    this.model.root.removeFromParent();
  }
}
