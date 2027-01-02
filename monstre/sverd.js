// Strømsverdet. Det står i vannet til du drar det opp, og blir sterkere for hver del du setter på.
// Snurreangrepet, lynet og bølgene ligger i sverdkraft.js.
import * as THREE from 'three';
import { CELL } from '../verden/bane.js';
import { swordMesh } from './storsverd.js';
import { Strokes, needs } from './finesse.js';
import { Hand, LONG } from './slag.js';
import { fistAt } from './kropp.js';
import { LOOKS, swordLook } from './sverdpynt.js';

export { readySwordParts, swordMesh, swordPartMesh } from './storsverd.js';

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
// Et tungt slag i brillene, der sverdet veier noe (weighs): løft eller trekk det tilbake, kjenn støtet, og hogg i en lang bue. Det er løftet som teller, ikke hvor hardt du slår.
const LIFTED = 0.26;     // hånden er løftet når den er høyere enn så mye under øynene, i meter
const DRAWN = 0.55;      // eller trukket tilbake når den er over dette, og bladet ikke peker framover
const STEADY = 1.6;      // så rolig må hånden være imens, i meter i sekundet
const LOADS = 0.16;      // så lenge må den være der, i sekunder
const KEEPS = 0.6;       // og så lenge etterpå kan hogget begynne
const TILT = 0.95;        // bladet peker opp fra hånden, så du kan gå med det
const GRIP = 0.055;      // så langt under hjaltet er midten av grepet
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
    this.screen = new Hand(); // slagene på skjerm, se slag.js
    this.shown = 9;            // så lenge siden bladet var framme
    this.reset();
  }

  reset() {
    this.held = null;    // hvor høyt hånden var da den tok tak
    this.raised = 0;
    this.tip = null;
    this.flash = 0;
    this.screen.reset();
    this.swing = 0;      // sekunder igjen av slaget på skjermen
    this.sloppy = false; // hamret du løs, preller det av
    this.next = false;
    this.early = 0;
    this.speed = 0;
    this.sweep = 0;      // hvor langt hånden har gått i dette slaget
    this.palm = null;
    this.pace = 0;
    this.way = new THREE.Vector3();
    this.load = this.loaded = 0; // hvor lenge det har vært løftet, og hvor lenge et tungt slag fortsatt er klart
    this.jab = false;    // går hånden rett fram langs bladet nå?
    this.hits = new Map();
    this.strokes = new Strokes();
    this.lit = 0;        // så mye det gløder av rene treff på rad, fra 0 til 1
  }

  // Finner sverdet på et nytt kart.
  open(bane) {
    this.reset();
    this.shown = 0; // på et nytt sted trekker du det på nytt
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

  // Du klikket. Trykker du én gang for tidlig, venter slaget til bladet er klart. Hamrer du løs, kommer det likevel ikke fortere, og da preller det av.
  // På easy er det alltid rent. Hvor lenge knappen var nede, avgjør om det blir et raskt eller et tungt slag, se slag.js.
  slash() {
    if (!this.owned) return;
    this.early = this.screen.free && !this.next ? 0 : this.early + 1;
    this.next = true;
  }

  // Slaget begynner. name er satt når det er kraften i bladet som bestemmer hvilket.
  strike(name) {
    const heavy = this.screen.heldFor >= LONG;
    this.screen.strike(heavy, name);
    Object.assign(this, { next: false, began: true, sloppy: !name && this.early > needs().early, early: 0 });
    this.hits.clear(); // hver fiende treffes én gang per slag
    this.onStrike?.(this.screen);
  }

  // Virvelen og det lange slaget sender bladet rundt med en gang.
  swirl() { if (this.owned) this.strike('virvel'); }

  // Holder sverdet i høyre hånd. camera brukes på skjermen, der sverdet svinges med museknappen.
  carry(delta, hand, camera, big = 1, { down = false, speed = 0 } = {}) {
    const { root } = this;
    root.visible = this.owned && (Boolean(hand) || Boolean(camera));
    if (!root.visible) { this.tip = null; this.shown = 0; this.swing = 0; this.next = false; return; }
    if (hand) {
      // Skaftet ligger i neven langs tommelen, og eggen peker dit knokene peker. Da følger bladet håndleddet hele veien rundt.
      const lift = hand.up ?? up;
      hand.thumb = a.copy(hand.direction).multiplyScalar(Math.cos(TILT)).addScaledVector(lift, Math.sin(TILT)).normalize().clone();
      hand.fingers = b.copy(hand.direction).addScaledVector(hand.thumb, -b.dot(hand.thumb)).normalize().clone();
      hand.hold = 1;
      root.quaternion.setFromRotationMatrix(turned.makeBasis(hand.fingers, hand.thumb, c.crossVectors(hand.fingers, hand.thumb)));
      fistAt('R', hand, hand.fingers, hand.thumb, big, root.position).addScaledVector(hand.thumb, GRIP * big);
    } else {
      const { screen } = this;
      if (!this.shown) { screen.draw(); this.onDraw?.(); } // det kommer fram, så det trekkes
      if (screen.update(delta, { down: down || false, camera, speed }) === 'klar') this.onReady?.();
      if (this.next && screen.free && !down) this.strike();
      this.swing = screen.left;
      screen.apply(root, camera);
    }
    this.shown = 9;
    root.scale.setScalar(big);
    this.flash = Math.max(0, this.flash - delta * 2.2);
    // Er det slukket, blafrer det bare så vidt. Vifter du, blir det matt, og rene treff på rad får det til å gløde.
    const beat = Math.max(this.lit, this.loaded > 0 ? 0.8 : 0) * (0.45 + 0.12 * Math.sin(performance.now() * 0.012));
    this.model.update(delta, this.dead ? 0 : this.messy ? 0.3 * this.power : this.power, this.dead ? 0 : Math.max(this.flash, beat));
    root.updateMatrixWorld(true);
    this.from = root.position.clone();
    const tip = new THREE.Vector3(0, 0.05 + this.model.length, 0).applyMatrix4(root.matrixWorld);
    // Farten måles i forhold til kroppen, så det ikke slår bare fordi du går.
    const own = tip.clone().sub(camera.getWorldPosition(b));
    const now = this.tip && delta > 0 ? own.distanceTo(this.tip) / delta : 0;
    this.speed = now > 40 ? 0 : THREE.MathUtils.lerp(this.speed, now, 0.6);
    this.tip = own;
    if (hand && delta > 0) { this.follow(delta, a.copy(hand.position).sub(b), hand.thumb); this.lift(delta, this.palm, hand.thumb, camera.getWorldDirection(b)); }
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

  // Er sverdet løftet og klart til et tungt slag? at er hånden sett fra øynene.
  lift(delta, at, along, ahead) {
    if (!this.weighs) { this.load = this.loaded = 0; return; }
    const flat = Math.hypot(ahead.x, ahead.z) || 1;
    const out = (along.x * ahead.x + along.z * ahead.z) / flat;
    const back = at.y > -LIFTED ? out < 0.75 : at.y > -DRAWN && out < 0.15;
    const was = this.load;
    if (back && this.pace < STEADY) this.load = Math.min(LOADS, this.load + delta);
    else if (this.pace < ARM || this.swinging) this.load = Math.max(0, this.load - 3 * delta);
    if (this.load >= LOADS) { this.loaded = KEEPS; if (was < LOADS) this.onReady?.(); }
    else if (!this.heavy || !this.swinging) this.loaded = Math.max(0, this.loaded - delta);
    // Det avgjøres idet hogget begynner, og gjelder til hånden snur eller stopper.
    if (this.pace < 0.7 || this.sweep === 0) this.heavy = false;
    if (this.sweep > 0.12 && this.loaded > 0 && !back) this.heavy = true;
  }

  // Er det spissen som går først?
  get thrust() { return this.swing > 0 ? Boolean(this.screen.move?.stab) : this.jab; }

  get swinging() { return this.root.visible && this.tip !== null && ((this.swing > 0 && this.screen.swinging) || this.jab || (this.speed > SWING && this.pace > ARM && this.sweep > SWEEP)); }

  // Går bladet bare fram og tilbake?
  get messy() { return this.swing > 0 ? this.sloppy : this.strokes.messy(); }

  // Et rent slag: litt luft siden forrige treff, og en lang nok bue. Se finesse.js.
  get rested() { return this.swing > 0 ? !this.sloppy : this.strokes.rest >= needs().rest; }
  get clean() { return this.rested && (this.swing > 0 || this.sweep >= needs().long * (this.jab ? SHORT : 1)); }

  // Hvor mye av slaget som biter. Brukes av bossene med egne kropper.
  get bite() { return this.clean ? 1 : needs().dull; }

  // Hvor hardt slaget er. Et stort og fort slag gjør nesten dobbelt så mye.
  get force() {
    if (this.weighs && !(this.swing > 0)) return this.heavy && !this.jab ? THREE.MathUtils.clamp(1.25 + 0.5 * this.sweep, 1.5, 1.9) : THREE.MathUtils.clamp(0.6 + this.sweep * 0.5 + this.speed * 0.02, 1, 1.3);
    return this.swing > 0 ? this.screen.move?.force ?? 1 : THREE.MathUtils.clamp(0.6 + this.sweep * 0.5 + this.speed * 0.05, 1, 1.9);
  }

  // Treffer bladet noe loddrett, som et monster? radius er hvor tykt det er. Hver fiende treffes én gang per slag.
  strikes(who, x, z, low, high, radius) {
    if (!this.swinging || (this.swing > 0 && !this.screen.cutting)) return false;
    const reach = this.swing > 0 ? this.screen.move.reach : 0; // litt snillere på skjermen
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
    this.hits.set(who, Math.max(AGAIN, this.swing + 0.05));
    this.flash = 0.8;
    this.struck = true;  // spillet lager lyden, og setter den tilbake
  }
}
