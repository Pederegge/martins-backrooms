// Spillerens egen kropp. Den følger hodet, og armene følger kontrollerne i VR.
import * as THREE from 'three';
import { Figure } from './figur.js';
import { MARKS, mark } from './kjennetegn.js';
import { Alive, faceOf } from './liv.js';
import { grow } from './pels.js';
import { fuzz } from './dotter.js';
import { RICH } from '../verden/svake.js';
import { Strokes } from './svommetak.js';
import { chosenApe } from './valgt.js';

const HIDDEN = 'Hodet';       // delen man ellers ville sett innsiden av
const LONGEST = 2.3;          // så mye kan armene strekke seg for å nå fram til kontrolleren
const BENT = 1.25;            // så langt fram kan kroppen bøye seg når du huker deg, i radianer
const SMALLEST = 0.6;        // og så mye kryper den sammen først
const STRIDE = { Gå: 2.0, Løp: 3.6 }; // farten bevegelsene er laget for

const SWAYS = 0.6;            // og så mye den slenger etter i tillegg
const SHRUG = [0.22, 0.16];   // så mye vris og heises skulderen som bærer, i radianer
const HANGS = 0.8;           // så mye av hellingen på tauet kroppen følger når du svinger
// Beina og overkroppen er fjærer som henger etter svingen og går litt for langt: hvor stive de er, og hvor fort de faller til ro.
const LEGS = { L: [62, 4.6], R: [88, 5.4] }; // ikke like, så beina ikke går i takt
const TORSO = [70, 6];
const TWISTS = 0.75;          // så mye vrir skuldrene seg når den ene hånden er foran den andre
const HIPS = 0.7;             // og så mye av det blir hofta igjen
const spring = (o, want, [stiff, calm], delta) => {
  for (let left = Math.min(delta, 0.1); left > 1e-5; left -= 0.012) {
    const d = Math.min(left, 0.012);
    o.speed = (o.speed + (want - o.at) * stiff * d) * Math.exp(-calm * d);
    o.at += o.speed * d;
  }
  return o.at;
};
const SLIM = 0.068;           // tykkere enn dette får ikke armene være når du ser dem selv, i meter fra midten. Ellers dekker de synet

const OVER = 0.009;           // teip og armbånd ligger så mye utenpå armene

const homes = new WeakMap(); // hvordan beina står i ro. Filen deles, så dette leses bare én gang

const FARTHEST = 1.12;        // så mye lenger enn i ro kan armene på figuren bli i speilet
const spots = new WeakMap(); // der leddene i armen sitter når den ikke er strukket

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

// Hendene i spillet når mye lenger enn armene på figuren. Her er stedet hånden kan være uten at armen ser ut som strikk.
// Nær kroppen er den der den er, og den stopper mykt når du strekker deg ut. long er lengden på armen.
export function natural(from, to, long) {
  const way = to.clone().sub(from);
  const [far, most] = [way.length(), FARTHEST * long];
  return far > 1e-4 ? way.multiplyScalar((most * Math.tanh(far / most)) / far).add(from) : to.clone();
}

// Bøyer armen så hånden havner der kontrolleren er.
export function bendArm(bones, side, hand, facing, big = 1, lean = false) {
  const upper = bones[`Overarm${side}`];
  const lower = bones[`Underarm${side}`];
  const palm = bones[`Hånd${side}`];
  if (!upper || !lower || !palm) return;
  // Med lean strekker armen seg uten å bli tykkere. Da flyttes leddene i stedet for at hele armen vokser.
  if (lean) for (const bone of [lower, palm]) {
    if (!spots.has(bone)) spots.set(bone, bone.position.clone());
    bone.position.copy(spots.get(bone));
  }
  upper.updateWorldMatrix(false, true);
  const shoulder = upper.getWorldPosition(a);
  let l1 = shoulder.distanceTo(lower.getWorldPosition(b));
  let l2 = b.distanceTo(palm.getWorldPosition(c));
  const dir = c.copy(hand.position).sub(shoulder);
  // Når ikke armen fram, blir den lengre. Da er hånden alltid der kontrolleren er.
  const more = THREE.MathUtils.clamp((dir.length() * (hand.slack ?? 1)) / (l1 + l2 - 0.01), 1, hand.most ?? LONGEST);
  if (more > 1) {
    if (lean) { lower.position.multiplyScalar(more); palm.position.multiplyScalar(more); upper.updateWorldMatrix(false, true); }
    else upper.scale.setScalar(big * more);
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

// Midten av neven, målt fra håndleddet: så langt ut langs fingrene og så langt inn i håndflaten, i meter.
const [ALONG, INTO] = [0.072, 0.026];
// Hvor mye fingrene, tuppene og tommelen bøyes når hånden er helt lukket, i radianer.
const CURL = { Fingre: 1.45, Tupper: 1.75, Tommel: 0.75 };
const THUMB = 0.9;    // så langt opp går tommelen i tommel opp
const LOOSE = 0.22;   // og så lukket er en hånd som ikke holder noe
const TWIST = 0.55;   // så mye av vridningen i håndleddet tar underarmen

// Retningen inn i håndflaten når fingers er dit fingrene peker, og thumb dit tommelen peker.
const inward = (side, fingers, thumb, out) => (side === 'R' ? out.crossVectors(thumb, fingers) : out.crossVectors(fingers, thumb));

// Flytter punktet fra håndleddet til midten av neven. Det er der et skaft skal ligge.
export function fistAt(side, hand, fingers, thumb, big, out) {
  inward(side, fingers, thumb, out);
  return out.multiplyScalar(INTO * big).addScaledVector(fingers, ALONG * big).add(hand.position);
}

const [frame, turned] = [new THREE.Matrix4(), new THREE.Matrix4()];
export const basis = (fingers, thumb, out) => out.setFromRotationMatrix(turned.makeBasis(e.crossVectors(thumb, fingers).normalize(), a.crossVectors(fingers, e).normalize(), b.copy(fingers).normalize()));

export function setWorld(bone, turn) {
  bone.parent.getWorldQuaternion(q);
  bone.quaternion.copy(q.invert().multiply(turn));
  bone.updateWorldMatrix(false, true);
}

export const HELD = 0.3; // det som stikker lenger ut fra hånden enn dette, er noe den holder i, i meter på figuren

// En kopi av nettet der armene er trukket inn mot midten, så de ikke er tykkere enn arm, og hendene ikke tykkere enn hand, i meter.
// Svarer null når de er tynne nok fra før.
export function thinned(geometry, { bones, boneInverses }, { arm, hand = Infinity }) {
  const { position, skinIndex, skinWeight } = geometry.attributes;
  const at = (name) => {
    const i = bones.findIndex((o) => o.name === name);
    return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(frame.copy(boneInverses[i]).invert());
  };
  const parts = new Map();
  const groups = [];
  for (const side of ['L', 'R']) {
    const [s, e, h] = ['Overarm', 'Underarm', 'Hånd'].map((n) => at(n + side));
    if (!s || !e || !h) continue;
    const limb = { most: arm, sum: 0, all: 0 };
    const palm = { most: hand, sum: 0, all: 0 };
    groups.push(limb, palm);
    bones.forEach((bone, i) => {
      if (bone.name === `Overarm${side}`) parts.set(i, { group: limb, start: s, along: e.clone().sub(s) });
      else if (bone.name === `Underarm${side}`) parts.set(i, { group: limb, start: e, along: h.clone().sub(e) });
      else if (hand < Infinity && bone.name.endsWith(side) && /^(Hånd|Finger|Fingre|Tommel|Tupper)/.test(bone.name)) parts.set(i, { group: palm, start: h, along: h.clone().sub(e), on: true });
    });
  }
  const moves = [];
  for (let i = 0; i < position.count; i++) {
    const pulls = [];
    for (let k = 0; k < 4; k++) {
      const [part, weight] = [parts.get(skinIndex.getComponent(i, k)), skinWeight.getComponent(i, k)];
      if (!part || !weight) continue;
      b.fromBufferAttribute(position, i);
      const t = THREE.MathUtils.clamp(c.copy(b).sub(part.start).dot(part.along) / part.along.lengthSq(), 0, part.on ? Infinity : 1);
      const pull = c.copy(part.start).addScaledVector(part.along, t).sub(b).clone();
      if (weight > 0.9) { part.group.sum += pull.length(); part.group.all++; part.group.far = Math.max(part.group.far ?? 0, pull.length()); }
      pulls.push([part.group, pull.multiplyScalar(weight)]);
    }
    if (pulls.length) moves.push([i, pulls]);
  }
  let any = false;
  for (const g of groups) if (g.most === hand && g.far > HELD) g.most = Infinity; // hånden holder et spyd eller noe annet langt
  for (const g of groups) {
    g.much = Math.max(0, 1 - g.most / Math.max(1e-6, g.sum / Math.max(1, g.all)));
    if (g.much > 0) any = true;
  }
  if (!any) return null;
  const copy = geometry.clone();
  const thin = position.clone();
  for (const [i, pulls] of moves) {
    b.fromBufferAttribute(position, i);
    for (const [g, pull] of pulls) b.addScaledVector(pull, g.much);
    thin.setXYZ(i, b.x, b.y, b.z);
  }
  return { geometry: copy, thin, full: copy.attributes.position };
}

// Husker hvordan hendene og fingrene står i Blender. Der peker fingrene ned og tommelen fram.
export function handsOf(figure) {
  const [rest, at] = [{}, {}];
  for (const { skeleton } of figure.meshes) {
    skeleton?.bones.forEach((bone, i) => {
      if (rest[bone.name]) return;
      rest[bone.name] = new THREE.Quaternion().setFromRotationMatrix(frame.copy(skeleton.boneInverses[i]).invert());
      at[bone.name] = new THREE.Vector3().setFromMatrixPosition(frame);
    });
  }
  const home = (way) => basis(way, new THREE.Vector3(0, 0, 1), new THREE.Quaternion()).invert();
  const hands = { rest: {}, curls: { L: [], R: [] } };
  for (const side of ['L', 'R']) {
    if (!rest[`Hånd${side}`]) continue;
    hands.rest[`Underarm${side}`] = home(at[`Hånd${side}`].clone().sub(at[`Underarm${side}`]).normalize()).multiply(rest[`Underarm${side}`]);
    hands.rest[`Hånd${side}`] = home(new THREE.Vector3(0, -1, 0)).multiply(rest[`Hånd${side}`]);
    for (const [name, angle] of Object.entries(CURL)) {
      const bone = figure.bones[name + side];
      if (!bone) continue;
      const above = rest[bone.parent.name].clone().invert();
      // Fingrene bøyes rundt tommelens retning. Tommelen legger seg over dem.
      const axis = new THREE.Vector3(0, name === 'Tommel' ? -1 : 0, name === 'Tommel' ? 0.35 : 1).normalize().multiplyScalar(side === 'R' ? 1 : -1).applyQuaternion(above);
      const lift = name === 'Tommel' ? new THREE.Vector3(1, 0, 0).applyQuaternion(above) : null; // og denne veien stikker den rett opp
      hands.curls[side].push({ bone, angle, axis, lift, home: above.multiply(rest[bone.name]) });
    }
  }
  return hands;
}

// Vrir hånden rundt noe den holder i, og lukker fingrene. hands er fra handsOf, much er hvor mye av vridningen den har tatt, og hold hvor lukket den er.
export function gripWith({ bones }, hands, side, { fingers, thumb }, much, hold) {
  const palm = bones[`Hånd${side}`];
  if (!palm || !hands.rest[palm.name]) return;
  const was = palm.quaternion.clone();
  setWorld(palm, basis(fingers, thumb, r).multiply(hands.rest[palm.name]));
  palm.quaternion.slerpQuaternions(was, palm.quaternion.clone(), much);
  for (const { bone, angle, axis, home } of hands.curls[side]) bone.quaternion.setFromAxisAngle(axis, angle * hold).multiply(home);
  palm.updateWorldMatrix(false, true);
}

export class PlayerBody {
  // guest er en venn som er med over nett. Da synes hodet, og delene er sydd sammen så den er lett å tegne.
  // ape er hvem kroppen er. Uten er det den du har valgt.
  constructor(file, light, { guest = false, legs = false, ape = chosenApe() } = {}) {
    const without = legs ? 'Stubb' : 'Bein';
    this.figure = new Figure(file, light, { own: true, whole: guest && ((name) => !name.startsWith(without)) });
    this.figure.uniforms.uFur.value = 1;
    this.ape = ape;
    faceOf(this.figure, ape);
    mark(this.figure, ape, legs);
    grow(this.figure);
    if (RICH) fuzz(this.figure, guest ? {} : { many: 2600, size: 0.42 });
    this.alive = new Alive(this.figure); // ansiktet ser du bare i speil
    this.root = this.figure.root;
    const { meshes } = this.figure;
    if (guest) for (const m of meshes.filter((o) => o.name.startsWith(without))) { m.removeFromParent(); meshes.splice(meshes.indexOf(m), 1); }
    else for (const m of meshes) if (m.name.startsWith(HIDDEN)) m.visible = false;
    this.root.updateWorldMatrix(true, true);
    this.height = this.figure.bones.Øyne.getWorldPosition(a).y; // knokkelen Øyne sitter i øyehøyde
    this.learnHands();
    if (!guest) this.slender();
    this.legs = legs;
    this.strokes = new Strokes();
    this.reset();
  }

  // Usynlig: du ser bare så vidt dine egne armer.
  ghost(on) {
    if (this.faint === on) return;
    this.faint = on;
    for (const { material } of this.figure.meshes) {
      Object.assign(material, { transparent: on, opacity: on ? 0.16 : 1 });
      material.needsUpdate = true;
    }
  }

  // Den store apen har så tykke armer at du ikke ser forbi dem. Da er de tynnere for deg selv, men ikke i speilet.
  slender() {
    this.arms = [];
    const done = new Map(); // streken rundt figuren bruker det samme nettet
    for (const mesh of this.figure.meshes) {
      const { geometry, skeleton } = mesh;
      if (!skeleton || !geometry.attributes.skinIndex) continue;
      if (!done.has(geometry)) done.set(geometry, this.thinner(geometry, skeleton, SLIM + (mesh.name === MARKS ? OVER : 0)));
      const thin = done.get(geometry);
      if (thin) mesh.geometry = thin;
    }
    this.slim(true);
  }

  // En kopi av nettet der armene er trukket inn mot midten, eller null når de er tynne nok.
  thinner(geometry, skeleton, arm) {
    const made = thinned(geometry, skeleton, { arm });
    if (made) this.arms.push(made);
    return made?.geometry ?? null;
  }

  // Tynne armer når du ser dem selv, og de ekte i speilet.
  slim(on) { for (const { geometry, thin, full } of this.arms ?? []) geometry.setAttribute('position', on ? thin : full); }

  learnHands() { Object.assign(this, handsOf(this.figure), { closed: { L: LOOSE, R: LOOSE } }); }

  // Med bein er det slik apen var før romvesenene tok ham. Uten er det to stubber med bandasje.
  get legs() { return this.whole; }
  set legs(on) {
    this.whole = on;
    mark(this.figure, this.ape, on);
    for (const m of this.figure.meshes) {
      if (m.name.startsWith('Bein')) m.visible = on;
      if (m.name.startsWith('Stubber')) m.visible = !on;
    }
  }

  reset() {
    this.turn = null;
    this.last = null;
    this.speed = 0;
    this.bent = this.bears = 0;
    this.raised = {}; // hendene som følger kontrollerne nå, se mirrored
    this.loose = Object.fromEntries(['L', 'R', 'kneeL', 'kneeR', 'twist'].map((k) => [k, { at: 0, speed: 0 }]));
    this.small = 1;
  }

  // big er hvor store armene er. 1 er vanlig.
  // swimming og under sier om du er i dypt vann, og om øynene er under flaten.
  // floor er bakken under deg, når du er på den eller over den.
  // hang er veien tauet du henger i går oppover, eller null. Da henger kroppen etter i svingen.
  // eye er den som ser på. Det er deg selv, om det ikke er en venn.
  // upward er veien issen peker. Ser du rett ned på deg selv, er det den som sier hvor du er vendt.
  update(delta, { head, forward, upward = up, inVR, hands, big = 1, swimming = false, under = false, floor = null, eye = head, hang = null }) {
    this.tick = delta;
    this.clock = (this.clock ?? 0) + delta;
    const heading = Math.atan2(forward.x - upward.x * forward.y, forward.z - upward.z * forward.y);
    if (this.turn === null) this.turn = heading;
    if (this.last) {
      const moved = Math.hypot(head.x - this.last.x, swimming ? head.y - this.last.y : 0, head.z - this.last.z) / Math.max(delta, 0.001);
      this.speed += (Math.min(moved, 4) - this.speed) * Math.min(1, delta * 8);
    }
    this.last = { x: head.x, y: head.y, z: head.z };
    const off = Math.atan2(Math.sin(heading - this.turn), Math.cos(heading - this.turn));
    // I brillene kan du se deg litt til siden uten at kroppen blir med. Ser du ned på den, eller snur du deg mer, følger den helt etter,
    // og den henger aldri så langt etter at du ser ryggen din eller ingenting når du snurrer rundt.
    const slack = inVR && this.speed < 0.5 ? (forward.y < -0.5 ? 0.12 : 0.45) : 0;
    if (Math.abs(off) > slack) this.turning = true;
    else if (Math.abs(off) < 0.05) this.turning = false;
    if (this.turning) this.turn += off * Math.min(1, delta * (inVR ? 9 : 20));
    const lag = Math.atan2(Math.sin(heading - this.turn), Math.cos(heading - this.turn));
    if (Math.abs(lag) > 0.5) this.turn += lag - Math.sign(lag) * 0.5;

    // Kroppen står litt bak øynene, og mer når du ser ned, slik en ekte kropp gjør.
    const back = 0.07 + 0.14 * Math.max(0, -forward.y);
    // Den er like høy som øynene er over bakken når du er i ro. Huker du deg, kryper den sammen like mye, så du fortsatt ser den under deg.
    // Er du helt nede, bøyer den seg fram i tillegg. Slik går den aldri ned i gulvet.
    const low = floor === null ? 1 : Math.max(0, head.y - floor) / this.height;
    const small = THREE.MathUtils.clamp(low, SMALLEST, 1);
    const bent = Math.min(BENT, Math.acos(Math.min(1, low / small))) * THREE.MathUtils.smoothstep(small - low, 0, 0.1);
    const soon = delta > 0 ? 1 - Math.exp(-20 * delta) : 0;
    this.small += (small - this.small) * soon;
    this.bent += (bent - this.bent) * soon;
    this.root.scale.setScalar(this.small);
    const { lie, roll } = this.strokes; // på skjerm ligger kroppen framover når du svømmer
    this.root.rotation.set(this.bent + lie, this.turn, roll, 'YXZ');
    // Kroppen henger under hodet.
    this.trail ??= new THREE.Vector3();
    this.trail.lerp(hang ? e.set(hang.up.x, 0, hang.up.z).multiplyScalar(HANGS).addScaledVector(hang.sway, -SWAYS) : e.set(0, 0, 0), 1 - Math.exp(-(hang ? 9 : 5) * delta));
    if (this.trail.lengthSq() > 1e-5) this.root.quaternion.premultiply(q.setFromUnitVectors(up, e.copy(this.trail).setY(1).normalize()));
    // Skulderen som bærer, trekkes opp og fram, og beina slenger etter.
    const ease = 1 - Math.exp(-7 * delta);
    const bears = hang ? (hang.side === 'R' ? 1 : -1) : 0;
    this.bears += (bears - this.bears) * ease;
    this.swings(delta, hang, hands, head);
    if (Math.abs(this.bears) + Math.abs(this.loose.twist.at) > 1e-3) this.root.quaternion.multiply(q.setFromAxisAngle(e.set(0, 1, 0), SHRUG[0] * this.bears + this.loose.twist.at)).multiply(q.setFromAxisAngle(e.set(0, 0, 1), SHRUG[1] * this.bears));
    this.root.position.set(0, -this.height * this.small, -back).applyQuaternion(this.root.quaternion).add(head);

    if (inVR || swimming || this.speed < 0.25) this.figure.play('Stå');
    else {
      const name = this.speed > 2.7 ? 'Løp' : 'Gå';
      this.figure.play(name, { speed: this.speed / STRIDE[name] });
    }
    this.figure.update(delta, eye);
    for (const side of ['L', 'R']) this.figure.bones[`Overarm${side}`]?.scale.setScalar(big);
    this.walk(delta);
    this.alive.update(delta);
    this.figure.bones.Hode?.rotateX(-this.bent - lie).scale.setScalar((this.headed ?? 1) / this.small); // i speilet er hodet like stort og ser fortsatt fram
    this.root.updateWorldMatrix(true, true);
    this.raised = {};
    for (const side of ['L', 'R']) if (hands[side]) { this.raise(side, hands[side], big); if (!(hands[side].on < 1)) this.raised[side] = { hand: hands[side], big }; }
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

  // Henger du i noe, svinger beina som hos en ape: strake og bak på vei ned, opp og fram på vei opp, og løst etter når det snur.
  swings(delta, hang, hands, head) {
    const [sin, cos] = [Math.sin(this.turn), Math.cos(this.turn)];
    const ahead = (v) => v.x * sin + v.z * cos;
    let [fore, fast, twist] = [0, 0, 0];
    if (hang) {
      fore = THREE.MathUtils.clamp(-ahead(hang.up) * 1.6, -1, 1); // hvor langt fram du er i svingen
      fast = THREE.MathUtils.clamp(ahead(hang.speed) / 5, -1, 1);
      if (hands.L && hands.R) twist = THREE.MathUtils.clamp((ahead(e.copy(hands.R.position).sub(head)) - ahead(d.copy(hands.L.position).sub(head))) * TWISTS, -0.6, 0.6);
    }
    spring(this.loose.twist, twist, TORSO, delta);
    for (const [side, more] of [['L', -0.1], ['R', 0.14]]) {
      const lifts = Math.max(0, fast) * Math.max(0, fore + 0.35);
      const thigh = hang ? 0.18 + more - 0.55 * fast * Math.max(0, 0.55 - fore) + 1.25 * lifts + 0.3 * Math.max(0, -fast) : 0;
      const knee = hang ? 0.35 + 2 * Math.abs(more) + 0.75 * Math.max(0, fast) * (fore < 0 ? 0.7 : 0.25) + 0.7 * lifts : 0;
      spring(this.loose[side], thigh, LEGS[side], delta);
      spring(this.loose[`knee${side}`], knee, LEGS[side], delta);
    }
  }

  // Beina følger med når du går, og stubbene rører litt på seg.
  walk(delta) {
    const { Hofte: hips, Rygg: spine } = this.figure.bones;
    for (const [bone, k] of [[hips, -HIPS], [spine, HIPS * 0.35]]) if (bone && Math.abs(this.loose.twist.at) > 1e-3) bone.rotateY(k * this.loose.twist.at);
    this.step = ((this.step ?? 0) + this.speed * delta * 3.2) % (2 * Math.PI);
    const { on, legs } = this.strokes; // svømmer du, er det takene som bestemmer hva beina gjør
    const much = Math.min(1, this.speed / 1.5) * (this.whole ? 1 : 0.35) * (1 - on);
    for (const [side, half] of [['L', 0], ['R', Math.PI]]) {
      const w = this.step + half;
      const { [`Lår${side}`]: thigh, [`Legg${side}`]: shin, [`Fot${side}`]: foot } = this.figure.bones;
      for (const [bone, angle, more] of [[thigh, 0.42 * Math.sin(w), this.loose[side].at + legs[side][0]], [shin, 0.5 * Math.max(0, Math.cos(w)), -Math.max(0, this.loose[`knee${side}`].at) - legs[side][1]], [foot, -0.3 * Math.max(0, Math.cos(w)), 0]]) {
        if (!bone) continue;
        if (!homes.has(bone)) homes.set(bone, bone.quaternion.clone());
        const home = homes.get(bone);
        bone.quaternion.copy(home).multiply(q.setFromAxisAngle(e.set(1, 0, 0), angle * much + more));
      }
    }
  }

  // Hvor armbåndet og skjoldet skal sitte: fra albuen til håndleddet, og hvor tykk armen er nå.
  forearm(on = 'R') {
    const { [`Underarm${on}`]: lower, [`Hånd${on}`]: palm } = this.figure.bones;
    if (!lower || !palm) return null;
    const size = lower.getWorldScale(e).x;
    return { from: lower.getWorldPosition(new THREE.Vector3()), to: palm.getWorldPosition(new THREE.Vector3()), size, thick: size * this.girth(on, lower, palm) };
  }

  // Hvor tykk underarmen er, fra midten og ut, målt én gang for hver figur. Albuen er tykkere enn resten, så den nederste delen teller ikke.
  girth(on, lower, palm) {
    const known = (this.figure.girths ??= {});
    if (known[on]) return known[on];
    let most = 0;
    this.root.traverse((o) => {
      if (!o.isSkinnedMesh || o.name.endsWith('strek')) return;
      const { bones, boneInverses } = o.skeleton;
      const [n, far] = [bones.indexOf(lower), bones.indexOf(palm)];
      if (n < 0 || far < 0) return;
      const to = new THREE.Vector3().setFromMatrixPosition(boneInverses[far].clone().invert()).applyMatrix4(boneInverses[n]);
      const long = to.length();
      to.normalize();
      const { position, skinIndex, skinWeight } = o.geometry.attributes;
      const p = new THREE.Vector3();
      for (let i = 0; i < position.count; i++) {
        let holds = 0;
        for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === n) holds += skinWeight.getComponent(i, k);
        if (holds < 0.6) continue;
        p.fromBufferAttribute(position, i).applyMatrix4(o.bindMatrix).applyMatrix4(boneInverses[n]);
        const along = p.dot(to);
        if (along > 0.4 * long && along < long) most = Math.max(most, p.addScaledVector(to, -along).length());
      }
    });
    return known[on] = most || 0.05;
  }

  // Hvor fort hånden går i forhold til kroppen, jevnet ut.
  pace(side, position) {
    const p = (this.paces ??= {})[side] ??= { at: new THREE.Vector3(), fast: 0 };
    const now = c.copy(position).sub(this.root.position);
    if (this.tick > 0) p.fast += (Math.min(6, now.distanceTo(p.at) / this.tick) - p.fast) * Math.min(1, this.tick * 14);
    p.at.copy(now);
    return p.fast;
  }

  // En gest på skjerm begynner og slutter der armen henger. hand.on er hvor langt den er kommet.
  raise(side, hand, big) {
    if (!(hand.on < 1)) { this.reach(side, hand, big); return; }
    const arm = ['Overarm', 'Underarm', 'Hånd'].map((n) => this.figure.bones[n + side]);
    const was = arm.map((bone) => bone.quaternion.clone());
    this.reach(side, { ...hand, hold: LOOSE + ((hand.hold ?? LOOSE) - LOOSE) * hand.on }, big);
    arm.forEach((bone, i) => bone.quaternion.slerpQuaternions(was[i], bone.quaternion.clone(), hand.on));
    arm[0].updateWorldMatrix(false, true);
  }

  // Armen når fram til kontrolleren, og hånden vrir seg med håndleddet ditt. hand.fingers og hand.thumb er satt når den holder noe.
  reach(side, hand, big) {
    const { bones } = this.figure;
    const palm = bones[`Hånd${side}`];
    if (palm) palm.scale.setScalar(1);
    bendArm(bones, side, hand, this.turn, big, true);
    if (!palm) return;
    const lower = bones[`Underarm${side}`];
    palm.scale.setScalar(big / lower.getWorldScale(e).x); // en strukket arm skal ikke gi større hender
    if (!hand.up) return;
    const [fingers, thumb] = [hand.fingers ?? hand.direction, hand.thumb ?? hand.up];
    // Underarmen tar en del av vridningen. I ro peker tommelen bort fra albuen.
    const along = palm.getWorldPosition(new THREE.Vector3()).sub(lower.getWorldPosition(c)).normalize();
    const away = bones[`Overarm${side}`].getWorldPosition(d).sub(c).negate();
    away.addScaledVector(along, -away.dot(along)).negate();
    const want = thumb.clone().addScaledVector(along, -thumb.dot(along));
    if (away.lengthSq() > 1e-4 && want.lengthSq() > 1e-3) {
      away.normalize();
      const twist = Math.atan2(e.crossVectors(away, want).dot(along), away.dot(want));
      setWorld(lower, basis(along, away.applyAxisAngle(along, twist * TWIST), r).multiply(this.rest[`Underarm${side}`]));
    }
    setWorld(palm, basis(fingers, thumb, r).multiply(this.rest[`Hånd${side}`]));
    // Tomme hender lever litt: flate mot gulvet, rundt en stamme, og fingrene henger etter når hånden går fort.
    const loose = this.pressing?.[side] ?? LOOSE + 0.035 * Math.sin(this.clock * 1.3 + (side === 'L' ? 0 : 2)) + Math.min(0.2, 0.05 * this.pace(side, hand.position));
    this.closed[side] += ((hand.hold ?? loose) - this.closed[side]) * (1 - Math.exp(-(this.pressing?.[side] !== undefined ? 30 : 17) * this.tick));
    for (const { bone, angle, axis, lift, home } of this.curls[side]) (hand.thumbs && lift ? bone.quaternion.setFromAxisAngle(lift, -THUMB) : bone.quaternion.setFromAxisAngle(axis, angle * this.closed[side])).multiply(home);
    palm.updateWorldMatrix(false, true);
  }

  // Slik armene ser ut i speilet og for de andre: like lange som på figuren. Selv ser du dem strekke seg, så hånden fortsatt er der du holder den.
  // hand.firm er hvor mye hånden holder fast i noe, fra 0 til 1. Da når den helt fram likevel.
  // Svarer med hvor langt hver hånd ble flyttet, og det som setter armene tilbake.
  mirrored() {
    const moved = {};
    const kept = [];
    const { pressing } = this;
    this.pressing = this.closed; // fingrene holder like hardt som før
    for (const [side, { hand, big }] of Object.entries(this.raised)) {
      const arm = ['Overarm', 'Underarm', 'Hånd'].map((n) => this.figure.bones[n + side]);
      if (!arm.every(Boolean)) continue;
      const [upper, lower, palm] = arm;
      for (const bone of arm) kept.push([bone, bone.position.clone(), bone.quaternion.clone(), bone.scale.clone()]);
      const was = palm.getWorldPosition(new THREE.Vector3());
      for (const bone of [lower, palm]) if (spots.has(bone)) bone.position.copy(spots.get(bone));
      upper.updateWorldMatrix(false, true);
      const [from, elbow] = [upper, lower].map((bone) => bone.getWorldPosition(new THREE.Vector3()));
      const long = from.distanceTo(elbow) + elbow.distanceTo(palm.getWorldPosition(new THREE.Vector3()));
      this.reach(side, { ...hand, hold: undefined, slack: 1, position: natural(from, was, long).lerp(was, hand.firm ?? 0) }, big);
      moved[side] = palm.getWorldPosition(new THREE.Vector3()).sub(was);
    }
    this.pressing = pressing;
    return { moved, back: () => {
      for (const [bone, position, quaternion, scale] of kept) { bone.position.copy(position); bone.quaternion.copy(quaternion); bone.scale.copy(scale); }
      this.root.updateWorldMatrix(true, true);
    } };
  }

  dispose() { this.figure.dispose(); }
}
