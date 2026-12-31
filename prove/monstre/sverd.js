// Strømsverdet. Det står i vannet til du drar det opp, og blir sterkere for hver del du setter på.
// Snurreangrepet, lynet og bølgene ligger i sverdkraft.js.
import * as THREE from 'three';
import { CELL } from '../verden/bane.js';
import { swordMesh } from './klinge.js';
import { Strokes, needs } from './finesse.js';
import { fistAt } from './kropp.js';
import { LOOKS, swordLook } from './sverdpynt.js';

export { readySwordParts, swordMesh, swordPartMesh } from './klinge.js';

export const MOST_POWER = 6;
const REACH = 0.3;        // så nær skaftet må hånden være, i meter
const PULL = 0.4;         // så langt må det dras opp før det løsner
const SWING = 3.6;        // så fort må bladet gå for å slå, i meter i sekundet
const ARM = 1.5;          // og så fort må selve hånden gå. Da holder det ikke å vifte med håndleddet
const SWEEP = 0.3;        // så langt må hånden ha gått i samme retning, i meter
const POINTED = 0.68;     // så rett langs bladet må hånden gå for at det er et stikk
const LEVEL = 0.65;       // og verken bladet eller hånden kan peke brattere enn dette. Da er det et hogg
const SHORT = 0.6;        // et stikk er kortere enn et slag, så hånden trenger bare å gå så stor del av veien
const AGAIN = 0.4;        // sekunder før den samme fienden kan treffes på nytt
const TILT = 0.95;        // bladet peker opp fra hånden, så du kan gå med det
const GRIP = 0.055;      // så langt under hjaltet er midten av grepet
// Et slag på skjerm: når, og så stedet foran kameraet, hvor mye bladet tippes fram og hvor mye det heller.
const POSES = [
  [0, 0.27, -0.26, -0.52, -0.35, -0.25],
  [0.2, 0.33, -0.14, -0.48, 0.05, -0.75],
  [0.42, 0.12, -0.16, -0.62, -1.15, 0.15],
  [0.62, -0.12, -0.27, -0.58, -1.6, 1.15],
  [1, 0.27, -0.26, -0.52, -0.35, -0.25],
];
// Og et stikk: tilbake til hofta, rett fram med spissen først, og hjem igjen.
const LUNGE = [
  POSES[0],
  [0.24, 0.24, -0.3, -0.3, -1.2, -0.1],
  [0.46, 0.05, -0.24, -0.92, -1.5, 0],
  [0.62, 0.05, -0.24, -0.9, -1.5, 0],
  [1, ...POSES[0].slice(1)],
];
function posed(t, poses) {
  const i = Math.max(1, poses.findIndex(([at]) => at >= t));
  const [from, to] = [poses[i - 1], poses[i]];
  const k = (t - from[0]) / (to[0] - from[0]);
  const s = i === 3 ? k : k * k * (3 - 2 * k);
  return to.slice(1).map((v, n) => from[n + 1] + (v - from[n + 1]) * s);
}

const STROKE = 0.42;      // sekunder et slag varer på skjermen

const up = new THREE.Vector3(0, 1, 0);
const turned = new THREE.Matrix4();
const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());

// Hvor nær et linjestykke er en loddrett strek. Begge ender er med.
function gap(from, to, x, z, low, high) {
  let best = Infinity;
  for (let i = 0; i <= 6; i++) {
    c.lerpVectors(from, to, i / 6);
    const y = THREE.MathUtils.clamp(c.y, low, high);
    best = Math.min(best, Math.hypot(c.x - x, c.y - y, c.z - z));
  }
  return best;
}

export class Sword {
  constructor() {
    this.model = swordMesh();
    this.root = this.model.root;
    this.root.visible = false;
    this.owned = false;
    this.power = 0;
    this.taken = null;   // der det er når en annen holder det: { position, quaternion, size, glow }
    this.filmed = false; // en film viser det i hånda til en annen
    this.stone = null;   // stedet det står i vannet, i meter
    this.dead = false;   // du har fått støt, og bladet er slukket et øyeblikk
    this.reset();
  }

  reset() {
    this.held = null;    // hvor høyt hånden var da den tok tak
    this.raised = 0;
    this.tip = null;
    this.flash = 0;
    this.swing = 0;
    this.speed = 0;
    this.sweep = 0;      // hvor langt hånden har gått i dette slaget
    this.palm = null;
    this.pace = 0;
    this.way = new THREE.Vector3();
    this.jab = false;    // går hånden rett fram langs bladet nå?
    this.lunges = false; // og er slaget på skjermen et stikk?
    this.hits = new Map();
    this.strokes = new Strokes();
    this.lit = 0;        // så mye det gløder av rene treff på rad, fra 0 til 1
  }

  // Finner sverdet på et nytt kart.
  open(bane) {
    this.reset();
    const t = bane.things.find((o) => o.type === 'sverd');
    this.stone = t && !this.owned ? new THREE.Vector3((t.x + 0.5) * CELL, bane.groundAt((t.x + 0.5) * CELL, (t.y + 0.5) * CELL), (t.y + 0.5) * CELL) : null;
  }

  // Utseendet fra butikken, eller ingenting for strømsverdet. Det endrer ikke hvordan sverdet slår.
  dress(id) {
    this.looks ??= {};
    this.model.dress(LOOKS[id] ? (this.looks[id] ??= swordLook(id, this.model.uniforms)) : null);
  }

  lose() {
    this.owned = false;
    this.power = 0;
    this.reset();
  }

  // Noen andre holder det, se verden/boddel.js og arenafilmen i verden/mellomfilm.js.
  ride(delta) {
    const { root, taken } = this;
    root.position.copy(taken.position);
    root.quaternion.copy(taken.quaternion);
    root.scale.setScalar(taken.size);
    this.model.update(delta, taken.glow, taken.glow);
  }

  // Svarer med «opp» i det øyeblikket sverdet løsner fra vannet.
  pull(delta, hands, head) {
    const { stone, root, taken } = this;
    root.visible = Boolean(stone || taken);
    if (taken) { this.ride(delta); return null; }
    if (!stone) return null;
    root.quaternion.setFromAxisAngle(a.set(1, 0, 0), Math.PI); // bladet peker ned i vannet
    const grip = Object.values(hands ?? {}).find((h) => h.position.distanceTo(b.copy(stone).setY(stone.y + 0.55 + this.raised)) < REACH * (this.held === null ? 1 : 2));
    if (hands) {
      if (!grip) this.held = null;
      else {
        this.held ??= grip.position.y - this.raised;
        this.raised = Math.max(this.raised, Math.min(PULL, grip.position.y - this.held));
      }
      if (this.held === null) this.raised = Math.max(0, this.raised - delta * 0.5);
    } else if (Math.hypot(head.x - stone.x, head.z - stone.z) < 1.7) this.raised += delta * 0.25; // på skjermen holder det å stå inntil
    root.position.copy(stone);
    root.position.y += 0.55 + this.raised + 0.01 * Math.sin(this.raised * 60);
    this.model.update(delta, this.raised * 4, this.raised);
    if (this.raised < PULL) return null;
    this.stone = null;
    this.owned = true;
    this.flash = 1;
    return 'opp';
  }

  // Trykker du én gang for tidlig, venter slaget til bladet er klart, og er rent. Hamrer du løs, venter det ikke, og da preller det av.
  // På easy venter det alltid.
  slash() {
    if (!this.owned) return;
    if (this.loosed) this.early = 0;
    else this.early = (this.early ?? 0) + 1;
    this.next = true;
    if (this.loosed) this.strike();
  }

  get hasty() { return this.early > needs().early; }

  get loosed() { return this.swing <= 0 && (this.hasty || this.strokes.clock - this.strokes.last >= needs().click); }

  strike() { if (this.next && this.owned) Object.assign(this, { next: false, early: 0, swing: STROKE, began: true, lunges: Boolean(this.aimed?.()) }); } // aimed svarer ja når du sikter på en ring, se kampspill.js

  // Holder sverdet i høyre hånd. camera brukes på skjermen, der sverdet svinges med museknappen.
  carry(delta, hand, camera, big = 1) {
    const { root } = this;
    root.visible = this.owned && (Boolean(hand) || Boolean(camera));
    if (!root.visible) { this.tip = null; return; }
    if (hand) {
      // Skaftet ligger i neven langs tommelen, og eggen peker dit knokene peker. Da følger bladet håndleddet hele veien rundt.
      const lift = hand.up ?? up;
      hand.thumb = a.copy(hand.direction).multiplyScalar(Math.cos(TILT)).addScaledVector(lift, Math.sin(TILT)).normalize().clone();
      hand.fingers = b.copy(hand.direction).addScaledVector(hand.thumb, -b.dot(hand.thumb)).normalize().clone();
      hand.hold = 1;
      root.quaternion.setFromRotationMatrix(turned.makeBasis(hand.fingers, hand.thumb, c.crossVectors(hand.fingers, hand.thumb)));
      fistAt('R', hand, hand.fingers, hand.thumb, big, root.position).addScaledVector(hand.thumb, GRIP * big);
    } else {
      this.swing = Math.max(0, this.swing - delta);
      if (this.loosed) this.strike();
      const t = this.swing > 0 ? 1 - this.swing / STROKE : 0;
      // Opp til høyre, og så ned mot venstre foran deg. Eggen går først hele veien.
      const [x, y, z, tip, lean] = posed(t, this.lunges ? LUNGE : POSES);
      root.position.set(x, y, z).applyMatrix4(camera.matrixWorld);
      root.quaternion.setFromEuler(new THREE.Euler(tip, 0, lean, 'YXZ')).premultiply(camera.getWorldQuaternion(new THREE.Quaternion()));
    }
    root.scale.setScalar(big);
    this.flash = Math.max(0, this.flash - delta * 2.2);
    // Er det slukket, blafrer det bare så vidt. Vifter du, blir det matt, og rene treff på rad får det til å gløde.
    const beat = this.lit * (0.45 + 0.12 * Math.sin(performance.now() * 0.012));
    this.model.update(delta, this.dead ? 0 : this.messy ? 0.3 * this.power : this.power, this.dead ? 0 : Math.max(this.flash, beat));
    root.updateMatrixWorld(true);
    this.from = root.position.clone();
    const tip = new THREE.Vector3(0, 0.05 + this.model.length, 0).applyMatrix4(root.matrixWorld);
    // Farten måles i forhold til kroppen, så det ikke slår bare fordi du går.
    const own = tip.clone().sub(camera.getWorldPosition(b));
    const now = this.tip && delta > 0 ? own.distanceTo(this.tip) / delta : 0;
    this.speed = now > 40 ? 0 : THREE.MathUtils.lerp(this.speed, now, 0.6);
    this.tip = own;
    if (hand && delta > 0) this.follow(delta, a.copy(hand.position).sub(b), hand.thumb);
    this.end = tip;
    this.strokes.update(delta, this.swinging, this.began);
    this.began = false;
    for (const [k, left] of this.hits) if (left <= delta) this.hits.delete(k); else this.hits.set(k, left - delta);
  }

  // Måler hvor langt og fort hånden går uten å snu. Snur den, begynner et nytt slag.
  follow(delta, at, along) {
    const last = this.palm ?? at.clone();
    const move = at.clone().sub(last).divideScalar(delta);
    this.palm = at.clone();
    if (move.length() > 25) return; // brillene mistet kontrolleren et øyeblikk
    this.pace = THREE.MathUtils.lerp(this.pace, move.length(), 0.6);
    this.way.lerp(move, 0.35);
    if (this.pace < 0.7 || move.dot(this.way) < 0) {
      this.sweep = 0;
      this.way.copy(move);
    } else this.sweep += move.length() * delta;
    const long = this.way.length();
    this.jab = this.pace > ARM && this.sweep > SWEEP * SHORT && Math.abs(along.y) < LEVEL && Math.abs(this.way.y) < LEVEL * long && this.way.dot(along) > POINTED * long;
  }

  // Er det spissen som går først?
  get thrust() { return this.swing > 0 ? this.lunges : this.jab; }

  get swinging() { return this.root.visible && this.tip !== null && (this.swing > 0 || this.jab || (this.speed > SWING && this.pace > ARM && this.sweep > SWEEP)); }

  // Går bladet bare fram og tilbake?
  get messy() { return this.strokes.messy(this.swing > 0); }

  // Et rent slag: litt luft siden forrige treff, og en lang nok bue. Se finesse.js.
  get rested() { return this.strokes.rest >= (this.swing > 0 ? needs().click : needs().rest); }
  get clean() { return this.rested && (this.swing > 0 || this.sweep >= needs().long * (this.jab ? SHORT : 1)); }

  // Hvor mye av slaget som biter. Brukes av bossene med egne kropper.
  get bite() { return this.clean ? 1 : needs().dull; }

  // Hvor hardt slaget er. Et stort og fort slag gjør nesten dobbelt så mye.
  get force() { return this.swing > 0 ? 1 : THREE.MathUtils.clamp(0.6 + this.sweep * 0.5 + this.speed * 0.05, 1, 1.9); }

  // Treffer bladet noe loddrett, som et monster? radius er hvor tykt det er. Hver fiende treffes én gang per slag.
  strikes(who, x, z, low, high, radius) {
    if (!this.swinging) return false;
    const reach = this.swing > 0 ? 0.5 : 0; // litt snillere på skjermen
    if (gap(this.from, this.end, x, z, low, high) > radius + reach) return false;
    this.strokes.touch();
    if (this.hits.has(who)) return false;
    this.hit(who);
    return true;
  }

  // Hvor langt unna bladet et punkt er.
  distance(p) { return gap(this.from, this.end, p.x, p.z, p.y, p.y); }

  // Stedet på bladet som er nærmest noe loddrett.
  contact(x, z, low, high, out = new THREE.Vector3()) {
    let best = Infinity;
    for (let i = 0; i <= 8; i++) {
      c.lerpVectors(this.from, this.end, i / 8);
      const d = Math.hypot(c.x - x, c.y - THREE.MathUtils.clamp(c.y, low, high), c.z - z);
      if (d < best) { best = d; out.copy(c); }
    }
    return out;
  }

  // Treffer det et punkt, som en hånd eller en tentakel?
  touches(who, point, radius) { return this.strikes(who, point.x, point.z, point.y, point.y, radius); }

  hit(who) {
    this.hits.set(who, AGAIN);
    this.flash = 0.8;
    this.struck = true;  // spillet lager lyden, og setter den tilbake
  }
}
