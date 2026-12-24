// Spillerens egen kropp. Den følger hodet, og armene følger kontrollerne i VR.
import * as THREE from 'three';
import { Figure } from './figur.js';
import { Strokes } from './svommetak.js';

const HIDDEN = 'Hodet';       // delen man ellers ville sett innsiden av
const LONGEST = 2.3;          // så mye kan armene strekke seg for å nå fram til kontrolleren
const STRIDE = { Gå: 2.0, Løp: 3.6 }; // farten bevegelsene er laget for

const homes = new WeakMap(); // hvordan beina står i ro. Filen deles, så dette leses bare én gang

const up = new THREE.Vector3(0, 1, 0);
const [a, b, c, d, e] = Array.from({ length: 5 }, () => new THREE.Vector3());
const [q, r] = [new THREE.Quaternion(), new THREE.Quaternion()];

// Vrir en knokkel så den peker i retningen dir.
export function aim(bone, dir) {
  bone.getWorldQuaternion(q);
  r.setFromUnitVectors(e.copy(up).applyQuaternion(q), dir).multiply(q);
  bone.parent.getWorldQuaternion(q);
  bone.quaternion.copy(q.invert().multiply(r));
  bone.updateWorldMatrix(false, true);
}

// Bøyer armen så hånden havner der kontrolleren er.
export function bendArm(bones, side, hand, facing, big = 1) {
  const upper = bones[`Overarm${side}`];
  const lower = bones[`Underarm${side}`];
  const palm = bones[`Hånd${side}`];
  if (!upper || !lower || !palm) return;
  const shoulder = upper.getWorldPosition(a);
  let l1 = shoulder.distanceTo(lower.getWorldPosition(b));
  let l2 = b.distanceTo(palm.getWorldPosition(c));
  const dir = c.copy(hand.position).sub(shoulder);
  // Når ikke armen fram, blir den lengre. Da er hånden alltid der kontrolleren er.
  const more = THREE.MathUtils.clamp(dir.length() / (l1 + l2 - 0.01), 1, LONGEST);
  if (more > 1) {
    upper.scale.setScalar(big * more);
    l1 *= more;
    l2 *= more;
  }
  const away = THREE.MathUtils.clamp(dir.length(), Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.002);
  dir.normalize();
  // Albuen peker ned, litt ut og litt bakover, om ikke hånden selv sier noe annet.
  const out = side === 'L' ? 1 : -1;
  const elbow = hand.elbow ? d.copy(hand.elbow) : d.set(Math.cos(facing) * out * 0.5 - Math.sin(facing) * 0.3, -1, -Math.sin(facing) * out * 0.5 - Math.cos(facing) * 0.3);
  elbow.addScaledVector(dir, -elbow.dot(dir)).normalize();
  const cos = THREE.MathUtils.clamp((l1 * l1 + away * away - l2 * l2) / (2 * l1 * away), -1, 1);
  const target = b.copy(shoulder).addScaledVector(dir, away);
  aim(upper, d.multiplyScalar(Math.sqrt(1 - cos * cos)).addScaledVector(dir, cos).normalize());
  aim(lower, target.sub(lower.getWorldPosition(a)).normalize());
  aim(palm, hand.direction);
}

export class PlayerBody {
  constructor(file, light) {
    this.figure = new Figure(file, light);
    this.root = this.figure.root;
    for (const m of this.figure.meshes) if (m.name.startsWith(HIDDEN)) m.visible = false;
    this.root.updateWorldMatrix(true, true);
    this.height = this.figure.bones.Øyne.getWorldPosition(a).y; // knokkelen Øyne sitter i øyehøyde
    this.legs = false;
    this.strokes = new Strokes();
    this.reset();
  }

  // Med bein er det slik apen var før romvesenene tok ham. Uten er det to stubber med bandasje.
  get legs() { return this.whole; }
  set legs(on) {
    this.whole = on;
    for (const m of this.figure.meshes) {
      if (m.name.startsWith('Bein')) m.visible = on;
      if (m.name.startsWith('Stubber')) m.visible = !on;
    }
  }

  reset() {
    this.turn = null;
    this.last = null;
    this.speed = 0;
  }

  // big er hvor store armene er. 1 er vanlig.
  // swimming og under sier om du er i dypt vann, og om øynene er under flaten.
  update(delta, { head, forward, inVR, hands, big = 1, swimming = false, under = false }) {
    const heading = Math.atan2(forward.x, forward.z);
    // Ser du rett ned, er retningen usikker. Da beholdes den gamle.
    if (this.turn === null) this.turn = heading;
    if (this.last) {
      const moved = Math.hypot(head.x - this.last.x, swimming ? head.y - this.last.y : 0, head.z - this.last.z) / Math.max(delta, 0.001);
      this.speed += (Math.min(moved, 4) - this.speed) * Math.min(1, delta * 8);
    }
    this.last = { x: head.x, y: head.y, z: head.z };
    const off = Math.atan2(Math.sin(heading - this.turn), Math.cos(heading - this.turn));
    if (Math.abs(forward.y) < 0.92 && (!inVR || this.speed > 0.5 || Math.abs(off) > 0.6)) this.turn += off * Math.min(1, delta * (inVR ? 5 : 20));

    // Kroppen står litt bak øynene, og mer når du ser ned, slik en ekte kropp gjør.
    const back = 0.07 + 0.14 * Math.max(0, -forward.y);
    this.root.rotation.y = this.turn;
    // Kroppen henger under hodet. Den er like høy som øynene er over bakken når du ligger i ro.
    this.root.position.set(head.x - Math.sin(this.turn) * back, head.y - this.height, head.z - Math.cos(this.turn) * back);

    if (inVR || swimming || this.speed < 0.25) this.figure.play('Stå');
    else {
      const name = this.speed > 2.7 ? 'Løp' : 'Gå';
      this.figure.play(name, { speed: this.speed / STRIDE[name] });
    }
    this.figure.update(delta, head);
    for (const side of ['L', 'R']) this.figure.bones[`Overarm${side}`]?.scale.setScalar(big);
    this.walk(delta);
    this.root.updateWorldMatrix(true, true);
    for (const side of ['L', 'R']) if (hands[side]) this.reach(side, hands[side], big);
    if (!inVR) this.swim(delta, head, forward, swimming, under, big);
  }

  // På skjerm svømmer apen selv, med crawl i flaten og brysttak under vann.
  swim(delta, head, forward, swimming, under, big) {
    const { strokes } = this;
    const pitch = under ? Math.asin(THREE.MathUtils.clamp(forward.y, -0.8, 0.8)) : 0;
    if (!strokes.update(delta, { swimming, under, speed: this.speed, pitch })) return;
    for (const side of ['L', 'R']) {
      const [position, direction] = [new THREE.Vector3(), new THREE.Vector3()];
      position.copy(strokes.at[side]).applyAxisAngle(up, this.turn).add(head);
      direction.copy(strokes.to[side]).applyAxisAngle(up, this.turn);
      if (strokes.on < 1) {
        const palm = this.figure.bones[`Hånd${side}`];
        position.lerp(palm.getWorldPosition(a), 1 - strokes.on);
      }
      this.reach(side, { position, direction }, big);
    }
  }

  // Beina følger med når du går, og stubbene rører litt på seg.
  walk(delta) {
    this.step = ((this.step ?? 0) + this.speed * delta * 3.2) % (2 * Math.PI);
    const much = Math.min(1, this.speed / 1.5) * (this.whole ? 1 : 0.35);
    for (const [side, half] of [['L', 0], ['R', Math.PI]]) {
      const w = this.step + half;
      const { [`Lår${side}`]: thigh, [`Legg${side}`]: shin, [`Fot${side}`]: foot } = this.figure.bones;
      for (const [bone, angle] of [[thigh, 0.42 * Math.sin(w)], [shin, 0.5 * Math.max(0, Math.cos(w))], [foot, -0.3 * Math.max(0, Math.cos(w))]]) {
        if (!bone) continue;
        if (!homes.has(bone)) homes.set(bone, bone.quaternion.clone());
        const home = homes.get(bone);
        bone.quaternion.copy(home).multiply(q.setFromAxisAngle(e.set(1, 0, 0), angle * much));
      }
    }
  }

  // Hvor armbåndet skal sitte: fra albuen til håndleddet på høyre arm, og hvor tykk armen er nå.
  forearm() {
    const { UnderarmR: lower, HåndR: palm } = this.figure.bones;
    if (!lower || !palm) return null;
    return { from: lower.getWorldPosition(new THREE.Vector3()), to: palm.getWorldPosition(new THREE.Vector3()), size: lower.getWorldScale(e).x };
  }

  reach(side, hand, big) { bendArm(this.figure.bones, side, hand, this.turn, big); }

  dispose() { this.figure.dispose(); }
}
