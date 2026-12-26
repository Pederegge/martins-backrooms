// Når du har valgt et monster på tavla bak speilet, er du det. Armene følger dine egne hender, både foran deg og i speilet.
import * as THREE from 'three';
import { Figure } from './figur.js';
import { bendArm } from './kropp.js';

const SIDES = ['L', 'R'];
const NECK = ['Hals0', 'Hals1', 'Hals2', 'Hals3', 'Hals4', 'Hals5', 'Hals6'];
const HIDDEN = 0.0001;       // så liten blir hodet når du ser ut av det selv
const REACH = 0.62;          // så lang er armen din fra skulder til hånd, i meter, når spillet måler hvor langt du strekker deg
const SPIN = [5, 34];        // hvor fort sagbladet går når armen er i ro, og når du svinger den

const [a, b, axis] = Array.from({ length: 3 }, () => new THREE.Vector3());
const q = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);

export class Disguise {
  constructor(file, kind, light) {
    this.kind = kind;
    this.figure = new Figure(file, light, { own: true, wet: 1 });
    this.root = this.figure.root;
    this.root.visible = false;
    this.figure.play('Stå');
    this.figure.update(0, a.set(0, 0, 0));
    this.root.updateWorldMatrix(true, true);
    const { bones } = this.figure;
    this.neck = NECK.map((n) => bones[n]).filter(Boolean);
    // Slik armene er i ro. De bøyes herfra hver gang, så de aldri vrir seg rundt.
    this.rest = new Map(SIDES.flatMap((s) => [`Overarm${s}`, `Underarm${s}`, `Hånd${s}`]).filter((n) => bones[n]).map((n) => [bones[n], bones[n].quaternion.clone()]));
    const at = (n) => bones[n].getWorldPosition(new THREE.Vector3());
    this.shoulders = Object.fromEntries(SIDES.map((s) => [s, at(`Overarm${s}`)]));
    const [s, e, h] = ['OverarmR', 'UnderarmR', 'HåndR'].map(at);
    this.long = s.distanceTo(e) + e.distanceTo(h);
    this.blade = this.spin = 0;
    this.last = null;
  }

  update(delta, { me, head, forward, hands, on }) {
    Object.assign(this, { me, head, forward, hands });
    this.root.visible = this.on = on && me.root.visible;
    if (!this.on) return;
    me.root.visible = false;
    this.figure.update(delta, head);
    // Bladet får full fart når du svinger sagarmen.
    const hand = hands.L?.position.clone().sub(head);
    const swing = hand && this.last && delta ? hand.distanceTo(this.last) / delta : 0;
    this.last = hand;
    this.spin += ((swing > 1.2 ? SPIN[1] : SPIN[0]) - this.spin) * Math.min(1, delta * 3);
    this.blade = (this.blade + this.spin * delta) % (2 * Math.PI);
    this.sawHome ??= this.figure.bones.Sag?.quaternion.clone();
    this.figure.bones.Sag?.quaternion.copy(this.sawHome).multiply(q.setFromAxisAngle(axis.set(0, 1, 0), this.blade));
    this.wear();
  }

  // Slik du ser deg selv: armene fra dine egne skuldre, og ikke noe hode foran øynene.
  wear() {
    const { me, head } = this;
    const size = (1.65 * REACH) / this.long;
    this.pose({ size, headless: true });
    const mine = SIDES.map((s) => me.figure.bones[`Overarm${s}`].getWorldPosition(new THREE.Vector3()));
    const own = SIDES.map((s) => this.figure.bones[`Overarm${s}`].getWorldPosition(new THREE.Vector3()));
    this.root.position.add(mine[0].add(mine[1]).multiplyScalar(0.5)).sub(own[0].add(own[1]).multiplyScalar(0.5));
    this.root.updateWorldMatrix(true, true);
    this.arms((side) => this.hands[side].position);
    this.figure.uniforms.uHazeMix.value = 0;
    this.figure.uniforms.uTorch.value = 0.5;
    this.figure.spot = head;
  }

  // Slik du ser ut i speilet: hele monsteret i sin egen størrelse. Strekker du armene helt ut, gjør det også det.
  show() {
    const { me, head, kind } = this;
    const size = kind.size ?? 1;
    this.pose({ size, headless: false });
    this.root.position.set(head.x, 0, head.z);
    this.root.updateWorldMatrix(true, true);
    const more = (this.long * size) / (1.65 * REACH);
    this.arms((side) => {
      const from = me.figure.bones[`Overarm${side}`].getWorldPosition(a);
      const to = this.figure.bones[`Overarm${side}`].getWorldPosition(new THREE.Vector3());
      to.addScaledVector(b.copy(this.hands[side].position).sub(from), more);
      to.y = Math.max(to.y, 0.05);
      return to;
    });
    this.nod();
    this.figure.uniforms.uHazeMix.value = 0;
    this.figure.uniforms.uTorch.value = 0.9;
  }

  pose({ size, headless }) {
    const { bones } = this.figure;
    this.root.scale.setScalar(size);
    this.root.rotation.set(0, this.me.turn, 0);
    for (const [bone, home] of this.rest) { bone.quaternion.copy(home); bone.scale.setScalar(1); }
    const top = this.neck[0] ?? bones.Hode;
    bones.Hode.scale.setScalar(this.kind.head ?? 1);
    top.scale.setScalar(headless ? HIDDEN : top === bones.Hode ? this.kind.head ?? 1 : 1);
    this.root.updateWorldMatrix(true, true);
  }

  arms(place) {
    for (const side of SIDES) if (this.hands[side]) bendArm(this.figure.bones, side, { position: place(side), direction: this.hands[side].direction }, this.me.turn);
  }

  // Hodet følger ditt eget, opp, ned og til siden. Har det lang hals, bøyer hele halsen seg.
  nod() {
    const { Hode } = this.figure.bones;
    const { forward } = this;
    const bend = [...this.neck, Hode];
    const off = Math.atan2(forward.x, forward.z) - this.me.turn;
    const side = Math.atan2(Math.sin(off), Math.cos(off)) / bend.length;
    const down = -Math.asin(THREE.MathUtils.clamp(forward.y, -0.9, 0.9)) * 0.7 / bend.length;
    this.kept = bend.map((bone) => [bone, bone.quaternion.clone()]);
    axis.set(Math.cos(this.me.turn), 0, -Math.sin(this.me.turn));
    for (const bone of bend) {
      const world = bone.getWorldQuaternion(new THREE.Quaternion());
      world.premultiply(q.setFromAxisAngle(axis, down)).premultiply(q.setFromAxisAngle(up, side));
      bone.quaternion.copy(bone.parent.getWorldQuaternion(q).invert().multiply(world));
      bone.updateWorldMatrix(false, true);
    }
  }

  // Tilbake til slik du ser deg selv, etter at speilbildet er tegnet.
  back() {
    for (const [bone, home] of this.kept ?? []) bone.quaternion.copy(home);
    this.wear();
  }

  dispose() { this.figure.dispose(); }
}
