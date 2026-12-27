// Når du har valgt et monster på tavla bak speilet, er du det. Armene følger dine egne hender, både foran deg og i speilet.
import * as THREE from 'three';
import { Figure } from './figur.js';
import { bendArm } from './kropp.js';
import { Chains } from './motorsag.js';
import { Shield } from './skjold.js';

const SIDES = ['L', 'R'];
const NECK = ['Hals0', 'Hals1', 'Hals2', 'Hals3', 'Hals4', 'Hals5', 'Hals6'];
const HIDDEN = 0.0001;       // så liten blir hodet når du ser ut av det selv
const REACH = 0.62;          // så lang er armen din fra skulder til hånd, i meter, når spillet måler hvor langt du strekker deg
const TALLEST = 2.35;        // høyere enn dette blir de ikke i speilet, for der er det tak
const PLAIN = [1, 1, 1];
const HELD = [0.27, 0.3, 0.4]; // på skjerm: så langt ut til siden, ned og fram fra øynene holder du hendene, i meter. De med tykke armer har sitt eget, hold i KINDS
const ARM = 0.06;            // så langt fra midten av armen, i meter på figuren, er det fortsatt arm og ikke vinge
const EDGE = 0.17;           // og så bred er kanten av vingen du ser selv
const SPIN = [5, 34];        // hvor fort sagbladet går når armen er i ro, og når du svinger den

const [a, b, axis] = Array.from({ length: 3 }, () => new THREE.Vector3());
const q = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);

// På skjermen har du ingen hender. Da holder monsteret armene fram foran seg, og strekker dem når grab er 1.
export function heldOut(head, forward, time, { hold } = {}, grab = 0) {
  const [wide, low, ahead] = hold ?? HELD;
  const flat = new THREE.Vector3(forward.x, 0, forward.z).normalize();
  const near = hold ? 0.4 : 1; // tykke armer skal ikke samles midt i bildet
  const down = Math.max(0, -forward.y) * (hold ? 0.45 : 0.2); // ser du ned, går hendene til siden og bakover, så du ser hvor du går
  const out = {};
  for (const [side, m] of [['L', 1], ['R', -1]]) {
    const w = m * (wide - 0.1 * near * grab + 0.5 * down);
    const y = 0.02 * Math.sin(time * 1.7 + m) - low + 0.12 * near * grab;
    out[side] = { position: head.clone().addScaledVector(flat, ahead + 0.22 * grab - down).add(b.set(flat.z * w, y, -flat.x * w)), direction: flat.clone().add(b.set(0, 0.25, 0)).normalize() };
  }
  return out;
}

export class Disguise {
  constructor(file, kind, light) {
    this.kind = kind;
    this.figure = new Figure(file, light, { own: true, wet: 1 });
    this.root = this.figure.root;
    this.root.visible = false;
    this.figure.uniforms.uWet.value = kind.wet ?? 1;
    this.figure.uniforms.uDried.value *= kind.dried ?? 1;
    this.figure.root.scale.setScalar(kind.fit ?? 1);
    for (const o of this.figure.meshes) {
      const [tint, glow] = [kind.tint?.[o.name], kind.glow?.[o.name]];
      if (tint) o.material.color.setRGB(...tint);
      if (glow) o.material.userData.glow.setRGB(...glow);
    }
    if (kind.rots) this.figure.rot?.turn(kind.rots);
    this.chains = Chains.in(this.figure) ? new Chains(this.figure) : null;
    if (this.figure.actions.Stå) this.figure.play('Stå'); // den største har ingen egne bevegelser
    this.figure.update(0, a.set(0, 0, 0));
    this.root.updateWorldMatrix(true, true);
    const { bones } = this.figure;
    this.neck = NECK.map((n) => bones[n]).filter(Boolean);
    // Slik armene er i ro. De bøyes herfra hver gang, så de aldri vrir seg rundt.
    this.rest = new Map(SIDES.flatMap((s) => [`Overarm${s}`, `Underarm${s}`, `Hånd${s}`]).filter((n) => bones[n]).map((n) => [bones[n], bones[n].quaternion.clone()]));
    const at = (n) => bones[n].getWorldPosition(new THREE.Vector3());
    this.armed = Boolean(bones.OverarmR && bones.UnderarmR && bones.HåndR); // ormen og romvesenet har ingen armer
    this.long = 1.65 * REACH;
    if (this.armed) {
      const [s, e, h] = ['OverarmR', 'UnderarmR', 'HåndR'].map(at);
      this.long = s.distanceTo(e) + e.distanceTo(h);
    }
    // De som går på to bein, har armer som passer til kroppen, og blir ikke strukket.
    this.upright = Boolean(kind.upright || (bones.LeggR && this.long < 0.9));
    // Høyden til det øverste på figuren, så den får plass i speilet.
    const box = new THREE.Box3();
    for (const o of this.figure.meshes) { o.computeBoundingBox?.(); box.union((o.boundingBox ?? o.geometry.boundingBox ?? new THREE.Box3()).clone().applyMatrix4(o.matrixWorld)); }
    this.size = Math.min(kind.size ?? 1, TALLEST / Math.max(0.3, box.max.y));
    this.tall = box.max.y * this.size * (kind.low ?? 1);
    this.split();
    if (kind.shield) {
      this.shield = new Shield(this.figure);
      this.root.add(this.shield.group);
      this.shield.wear(kind.shield, kind.shield);
    }
    this.blade = this.spin = 0;
    this.last = null;
  }

  // Trekantene i hodet og halsen legges bakerst, så de kan hoppes over når du ser ut av hodet selv.
  // Ellers blir kanten av halsen strukket som en vifte foran øynene på dem som har stor man eller lang hals.
  split() {
    const top = this.neck[0] ?? this.figure.bones.Hode;
    for (const o of this.figure.meshes) {
      const { geometry } = o;
      if (!o.isSkinnedMesh || !geometry.index) continue;
      if (geometry.userData.body === undefined) {
        const above = o.skeleton.bones.map((bone) => { for (let p = bone; p; p = p.parent) if (p === top) return true; return false; });
        // Bamsene har kragen i samme nett som øynene. Den sitter på brystet, men rett foran øynene dine.
        if (o.name.endsWith('Øyne')) o.skeleton.bones.forEach((bone, k) => { if (bone.name === 'Bryst') above[k] = true; });
        const { skinIndex, skinWeight } = geometry.attributes;
        const part = new Uint8Array(skinIndex.count);
        for (let i = 0; i < part.length; i++) for (let k = 0; k < 4; k++) if (above[skinIndex.getComponent(i, k)] && skinWeight.getComponent(i, k) > 0.02) part[i] = 1;
        this.crop(o, part);
        if (this.kind.wings) this.sail(o, part);
        const { array } = geometry.index;
        const [body, rest] = [[], []];
        for (let i = 0; i < array.length; i += 3) (part[array[i]] || part[array[i + 1]] || part[array[i + 2]] ? rest : body).push(array[i], array[i + 1], array[i + 2]);
        array.set(body);
        array.set(rest, body.length);
        geometry.index.needsUpdate = true;
        geometry.userData.body = body.length;
      }
      // Andre figurer kan bruke samme nett, så det gjelder bare mens denne tegnes.
      o.onBeforeRender = () => { if (this.headless) geometry.setDrawRange(0, geometry.userData.body); };
      o.onAfterRender = () => geometry.setDrawRange(0, Infinity);
    }
  }

  // De lutende har bryst og rygg høyere enn skuldrene. Det henger foran øynene dine når du går eller ser opp.
  crop(o, part) {
    if (!this.armed) return;
    const { skeleton, geometry: { attributes: { position, skinIndex, skinWeight } } } = o;
    const top = Math.min(...SIDES.map((s) => this.figure.bones[`Overarm${s}`].getWorldPosition(a).y));
    const limb = skeleton.bones.map((bone) => { for (let p = bone; p; p = p.parent) if (/^(Overarm|Lår)/.test(p.name)) return true; return false; });
    for (let i = 0; i < part.length; i++) {
      let held = 0;
      for (let k = 0; k < 4; k++) if (limb[skinIndex.getComponent(i, k)]) held += skinWeight.getComponent(i, k);
      if (held < 0.5 && o.applyBoneTransform(i, a.fromBufferAttribute(position, i)).applyMatrix4(o.matrixWorld).y > top) part[i] = 1;
    }
  }

  // Huden på en vinge folder seg sammen rett foran øynene når du bøyer armen. Du ser armen selv, og en smal kant av vingen ut mot spissen.
  sail({ geometry, skeleton: { bones, boneInverses } }, part) {
    const at = (n) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(boneInverses[bones.findIndex((o) => o.name === n)]).invert());
    const { position } = geometry.attributes;
    for (const side of SIDES) {
      const [s, e, h] = ['Overarm', 'Underarm', 'Hånd'].map((n) => at(n + side));
      const m = Math.sign(h.x);
      const tip = h.clone();
      for (let i = 0; i < part.length; i++) if (position.getX(i) * m > tip.x * m) tip.fromBufferAttribute(position, i);
      const lines = [[new THREE.Line3(s, e), ARM], [new THREE.Line3(e, h), ARM], [new THREE.Line3(h, tip), EDGE]];
      for (let i = 0; i < part.length; i++) {
        a.fromBufferAttribute(position, i);
        if (a.x * m > s.x * m && lines.every(([l, wide]) => l.closestPointToPoint(a, true, b).distanceTo(a) > wide)) part[i] = 1;
      }
    }
  }

  update(delta, { me, head, forward, hands, on }) {
    this.time = (this.time ?? 0) + delta;
    if (!hands.L && !hands.R) hands = heldOut(head, forward, this.time, this.kind);
    Object.assign(this, { me, head, forward, hands });
    this.root.visible = this.on = on && me.root.visible;
    if (!this.on) return;
    me.root.visible = false;
    this.whirl(delta, head);
    this.wear();
    this.chains?.update(delta, this.gas);
    this.shield?.update(delta, { root: this.root, bones: this.figure.bones, open: false, shown: true });
  }

  // Slik en venn over nett ser ut for deg, stående på floor. eye er dine egne øyne.
  appear(delta, { me, head, forward, hands, floor, eye, on }) {
    Object.assign(this, { me, head, forward, hands });
    this.root.visible = this.on = on;
    me.root.visible = false;
    if (!on) return;
    this.whirl(delta, eye);
    this.show(floor);
    this.figure.spot = this.root.position;
    this.chains?.update(delta, this.gas);
    this.shield?.update(delta, { root: this.root, bones: this.figure.bones, open: false, shown: true });
  }

  whirl(delta, eye) {
    const { hands, head } = this;
    this.figure.update(delta, eye);
    // Bladet får full fart når du svinger sagarmen.
    const hand = hands.L?.position.clone().sub(head);
    const swing = hand && this.last && delta ? hand.distanceTo(this.last) / delta : 0;
    this.last = hand;
    this.rage = Math.max(0, (this.rage ?? 0) - delta); // evnen, se monsterevner.js
    const wild = swing > 1.2 || this.rage > 0;
    this.spin += ((wild ? SPIN[1] : SPIN[0]) - this.spin) * Math.min(1, delta * 3);
    this.blade = (this.blade + this.spin * delta) % (2 * Math.PI);
    this.sawHome ??= this.figure.bones.Sag?.quaternion.clone();
    this.figure.bones.Sag?.quaternion.copy(this.sawHome).multiply(q.setFromAxisAngle(axis.set(0, 1, 0), this.blade));
    this.gas = wild ? 1 : 0;
  }

  // Slik du ser deg selv: armene fra dine egne skuldre, og ikke noe hode foran øynene.
  wear() {
    const { me, head } = this;
    const size = this.armed ? (this.upright ? 1 : (1.65 * REACH) / this.long) : Math.min(1, this.size);
    this.pose({ size, headless: true });
    this.figure.uniforms.uHazeMix.value = 0;
    this.figure.uniforms.uTorch.value = 0.5;
    this.figure.spot = head;
    if (!this.armed) {
      // Uten armer og skuldre er det hodet som skal være der hodet ditt er.
      this.root.position.add(head).sub((this.neck[0] ?? this.figure.bones.Hode).getWorldPosition(a));
      this.root.updateWorldMatrix(true, true);
      return;
    }
    const mine = SIDES.map((s) => me.figure.bones[`Overarm${s}`].getWorldPosition(new THREE.Vector3()));
    const own = SIDES.map((s) => this.figure.bones[`Overarm${s}`].getWorldPosition(new THREE.Vector3()));
    this.root.position.add(mine[0].add(mine[1]).multiplyScalar(0.5)).sub(own[0].add(own[1]).multiplyScalar(0.5));
    this.root.updateWorldMatrix(true, true);
    this.arms((side) => this.hands[side].position);
  }

  // Slik du ser ut i speilet: hele monsteret i sin egen størrelse. Strekker du armene helt ut, gjør det også det.
  show(floor = null) {
    const { me, head, size } = this;
    this.pose({ size, headless: false });
    this.root.position.set(head.x, floor ?? 0, head.z);
    this.root.updateWorldMatrix(true, true);
    const more = (this.long * size) / ((this.upright ? 1 : 1.65) * REACH);
    this.arms((side) => {
      const from = me.figure.bones[`Overarm${side}`].getWorldPosition(a);
      const to = this.figure.bones[`Overarm${side}`].getWorldPosition(new THREE.Vector3());
      to.addScaledVector(b.copy(this.hands[side].position).sub(from), more);
      to.y = Math.max(to.y, (floor ?? 0) + 0.05);
      return to;
    });
    this.nod();
    if (floor !== null) return; // lyset i speilet er sitt eget
    this.figure.uniforms.uHazeMix.value = 0;
    this.figure.uniforms.uTorch.value = 0.9;
  }

  pose({ size, headless }) {
    this.headless = headless;
    const { bones } = this.figure;
    const { low = 1, head = 1, skull = PLAIN, jaw = PLAIN } = this.kind;
    this.root.scale.set(size, size * low, size);
    this.root.rotation.set(0, this.me.turn, 0);
    for (const [bone, home] of this.rest) { bone.quaternion.copy(home); bone.scale.setScalar(1); }
    const top = this.neck[0] ?? bones.Hode;
    bones.Hode.scale.set(...skull).multiplyScalar(head);
    bones.Kjeve?.scale.set(...jaw);
    if (headless) top.scale.setScalar(HIDDEN);
    else if (top !== bones.Hode) top.scale.setScalar(1);
    this.root.updateWorldMatrix(true, true);
  }

  arms(place) {
    for (const side of SIDES) if (this.armed && this.hands[side]) bendArm(this.figure.bones, side, { position: place(side), direction: this.hands[side].direction }, this.me.turn);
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

  dispose() { this.gone = true; this.figure.dispose(); }
}
