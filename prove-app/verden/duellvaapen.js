// Våpnene i modusen der alle er mot alle: det du kaster, rakettene, banhammeren, og hva du har i høyre hånd akkurat nå.
// Pistolen er alltid i venstre hånd. Alt annet du finner, bærer du med deg til du blir dunket, og A bytter hva høyre hånd holder.
// Sverdet, buen, skjoldet og pistolen er de samme som i resten av spillet. Her bestemmes det bare når du har dem, og hva de gjør med de andre apene.
import { notches } from './tastatur.js';
import * as THREE from 'three';
import { Bazooka } from './bazooka.js';
import { SHAPES, lightAt, lit } from './duellting.js';
import { BanHammer } from './hammer.js';
import { Throwing } from './kast.js';
import { nut, reach } from './kokos.js';
import { DUEL as D } from './lett.js';
import { Gatling } from './maskingevaer.js';
import { HeldPipe } from './ror.js';
import { Lamp, Stinks } from './miner.js';
import { strike } from './duellregler.js';
import { shared } from './flater.js';
import { paint } from '../monstre/smie.js';
import { crafted, hammerCraft } from '../monstre/vaapenformer.js';
import { Pile } from './ruinlys.js';
import { passes } from '../monstre/blaster.js';
import { DROP } from '../monstre/bue.js';
import { REACH } from '../monstre/ridderskjold.js';

const V = (...a) => new THREE.Vector3(...a);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const AHEAD = V(0, 0, -1);

// Rekkefølgen når du blar. Tallene på tastaturet går rett til dem.
export const ITEMS = ['nuts', 'pines', 'spears', 'sword', 'hammer', 'arrows', 'rockets', 'gatling', 'mines', 'gas', 'pipe'];

// Det som kan kastes. how er navnet reglene bruker, quick er hvor mye fortere enn hånden det går, og fuse er lunta fra den slippes.
export const THROWN = {
  nuts: { how: 'nøtt', quick: 1.9, speed: [5, 15], mouse: 13 },
  pines: { how: 'granat', quick: 1.9, speed: [4, 14], mouse: 11, fuse: D.pine },
  spears: { how: 'spyd', quick: 2.6, speed: [9, 22], mouse: 21 },
  mines: { how: 'mine', quick: 1.5, speed: [2.5, 8], mouse: 6 },
  gas: { how: 'gass', quick: 1.9, speed: [4, 14], mouse: 11, fuse: D.pine },
};

// I brillene holder du avtrekkeren inne, ser hvor det lander, og slipper. Svinger du armen, blir det et vanlig kast i stedet.
const TOSS = { nuts: [12, 1.6], pines: [10.5, 2.2], spears: [20, 0.4], mines: [5, 1.4], gas: [10.5, 2.2] }; // farten når du bare slipper, og litt av den oppover
const SWUNG = 2.6;   // meter i sekundet hånden må ha for at det er et kast med armen
const DOTS = 18;     // prikkene i buen
const STEP = 0.075;  // og tiden mellom dem
const SHORT = 0.9;   // sekunder igjen av lunta når ananasen har truffet gulvet

// Buen som viser hvor det lander, og ringen der.
// Er det et menneske som kastet? Da smeller ananasen når den treffer noen, og den spretter nesten ikke tilbake mot deg.
const person = (who) => /^(you|p\d)$/.test(who);

class Arc {
  constructor(group) {
    const plain = (colour, opacity) => new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    this.dots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.028, 1), plain(0xffd23c, 0.9), DOTS);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 36).rotateX(-Math.PI / 2), plain(0xffd23c, 0.75));
    this.dots.frustumCulled = false;
    this.turn = new THREE.Matrix4();
    group.add(this.dots, this.ring);
    this.hide();
  }

  hide() { this.dots.visible = this.ring.visible = false; }

  // Følger kastet til det treffer noe. wide er hvor stor ringen skal være.
  show(range, from, speed, wide, sure) {
    const { dots, ring, turn } = this;
    const p = from.clone(), s = speed.clone(), was = p.clone();
    let n = 0;
    for (let i = 0; i < DOTS * 2; i++) {
      was.copy(p);
      s.y -= 9 * STEP / 2;
      p.addScaledVector(s, STEP / 2);
      if (range.wall(was, p) || p.y > range.roof(p.x, p.z, was.y)) { p.copy(was); break; }
      if (p.y < range.floor(p.x, p.z, was.y) + 0.05) break;
      if (i % 2) dots.setMatrixAt(n++, turn.makeScale(1, 1, 1).setPosition(p));
    }
    dots.count = n;
    dots.instanceMatrix.needsUpdate = true;
    ring.position.set(p.x, range.floor(p.x, p.z, was.y) + 0.04, p.z);
    ring.scale.setScalar(wide);
    for (const m of [dots, ring]) { m.visible = true; m.material.color.set(sure ? 0xff4a26 : 0xffd23c); } // rødt når det treffer noen
  }

  dispose() { for (const m of [this.dots, this.ring]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }
}

// Pilene til en venn flyr også her. Dine egne er buens.
const FLIES = { ...THROWN, arrows: { how: 'pil' } };

// --- Det du kaster ---

const DEEP = 0.58; // så langt fra brystet midten av spydet står når spissen er inne
const LAID = { arms: 1.2, near: 1.05, click: 0.3, lasts: 60, most: 3 }; // minene: sekunder til den er klar, hvor nær noen må gå, tiden fra klikket til smellet, hvor lenge den ligger, og hvor mange hver kan ha ute
const RIDING = 8;  // så mange spyd kan stå i folk samtidig

// Kokosnøtten smeller når den treffer noen. Ananasen spretter og smeller når lunta er brukt opp, så alle rekker å løpe. Spydet går rett fram og blir stående i den det treffer.
export class Throws extends Throwing {
  constructor(range, mats) {
    super(range.game, range.group, { make: () => this.build(this.kind), spots: [], floor: (x, z) => range.floor(x, z), spin: 8, sound: 'kokos' });
    Object.assign(this, { range, kind: 'nuts', next: {}, heard: new Map(), clock: 0, arc: new Arc(range.group) });
    const one = (paint) => { const pile = new Pile(); paint(pile); return pile.geometry(); };
    this.shapes = { nuts: [nut(), mats.nut], pines: [one((p) => SHAPES.pine(p, new THREE.Matrix4())), mats.thing], spears: [one((p) => SHAPES.spear(p, new THREE.Matrix4())), mats.spear] };
    this.shapes.arrows = this.shapes.spears;
    this.shapes.mines = [one((p) => SHAPES.mine(p)), mats.thing];
    this.shapes.gas = [one((p) => SHAPES.stinker(p)), mats.thing];
    this.stinks = new Stinks(range.group, shared.uNoise);
    // Det som ligger klart i neven i brillene, så du ser hva du har.
    this.palm = Object.fromEntries(Object.keys(THROWN).map((kind) => { const m = this.build(kind); m.visible = false; m.scale.setScalar(kind === 'spears' ? 1 : 0.8); range.group.add(m); return [kind, m]; }));
  }

  build(kind) { return new THREE.Mesh(...this.shapes[kind]); }

  // Hånden som kaster: den pistolen ikke er i.
  get side() { const { game } = this; return game.blaster?.owned && game.gunHand === 'R' ? 'L' : 'R'; }

  get able() { const { range } = this; return range.playing && Boolean(THROWN[range.arms.shown]) && range.me[range.arms.shown] > 0 && !range.game.racking; }

  // Er det gått lenge nok siden forrige kast av dette?
  ready(kind) { return Math.max(this.next[kind] ?? 0, this.next.all ?? 0) <= this.clock; }

  take(side) { return this.ready(this.kind) ? super.take(side) : null; }

  // Et kast fra en venn. Kommer de mye tettere enn det går an å kaste, er det noe galt, og da gjelder de ikke.
  fair(who, kind) {
    const key = `${who} ${kind}`;
    if (this.clock - (this.heard.get(key) ?? -99) < this.range.law.pace[kind] / 2) return false;
    this.heard.set(key, this.clock);
    return true;
  }

  // Bare avtrekkeren kaster. Grepet er til å klatre med.
  pads() {
    const out = { L: false, R: false };
    const { side } = this;
    for (const s of this.game.renderer.xr.getSession?.()?.inputSources ?? []) if (s.handedness === (side === 'R' ? 'right' : 'left')) out[side] = Boolean(s.gamepad?.buttons[0]?.pressed);
    return out;
  }

  // Er pistolen tom og hånden på vei til den, er det den du vil lade.
  within() { return this.able && !this.game.blaster.wants; }

  get reachable() { return this.able; }

  empty() { for (const side of ['R', 'L', 'mus']) { this.held[side]?.removeFromParent(); this.held[side] = null; } }

  // På skjermen har du alltid en klar i hånden.
  update(delta, hands = this.game.inVR ? this.game.hands() : {}) {
    const { game, range } = this;
    this.clock += delta;
    const { side } = this;
    if (side !== this.sided) { this.empty(); this.was[side] = true; this.sided = side; } // pistolen byttet hånd, så det du kaster, gjør det også
    this.busy = side === 'R' ? 'L' : 'R';
    if (!this.able || range.arms.shown !== this.kind) this.empty();
    if (THROWN[range.arms.shown]) this.kind = range.arms.shown;
    if (this.able && range.close()) this.clicked = false; // står du helt inntil noen, er klikket et dask
    if (!game.inVR && this.able && !this.held.mus) this.take('mus', true);
    super.update(delta, hands);
    const { mus, [side]: R } = this.held;
    const m_ = side === 'R' ? 1 : -1;
    if (mus) {
      mus.position.set(0.36 * m_, -0.34, -0.85).applyMatrix4(game.camera.matrixWorld);
      if (this.kind === 'spears') { mus.position.set(0.32 * m_, -0.2, -0.55).applyMatrix4(game.camera.matrixWorld); game.camera.getWorldQuaternion(mus.quaternion); }
    }
    const hand = game.inVR ? hands[side] : null;
    for (const [kind, m] of Object.entries(this.palm)) {
      m.visible = Boolean(hand) && this.able && kind === this.kind && !R && this.ready(kind);
      if (m.visible) this.lay(m, hand);
    }
    if (R && hand) { this.lay(R, hand); hand.hold = 1; this.aim = hand.direction.clone(); }
    // Buen vises mens du holder. På skjermen vises den for ananasen.
    const ready = this.able && this.kind !== 'spears' && (R && hand ? R : mus && ['pines', 'gas', 'mines'].includes(this.kind) ? mus : null);
    if (!ready) { this.arc.hide(); return; }
    const { speed, sure } = this.plan(ready.position, R ? this.eased() : game.forward.clone().multiplyScalar(THROWN[this.kind].mouse), !R);
    this.arc.show(range, ready.position, speed, { pines: D.blast.granat * 0.5, gas: D.blast.gass * 0.6 }[this.kind] ?? 0.4, sure);
  }

  // Farten når du bare slipper: dit hånden peker.
  eased() { const [fast, lift] = TOSS[this.kind]; const s = this.aim.clone().multiplyScalar(fast); s.y += lift; return s; }

  // Retter kastet inn mot den som står i den retningen. sure er om det var noen der.
  plan(from, speed, mouse) {
    const { range, kind } = this;
    if (mouse && range.guided) return range.guided(from, speed);
    const quick = Math.max(6, Math.hypot(speed.x, speed.z));
    let best = null;
    for (const f of kind === 'mines' ? [] : range.foes('you')) { // en mine legges der du peker
      if (f.down) continue;
      const far = gap(f.at, from);
      if (far > 14 || range.bane.wallsBetween(from.x, from.z, f.at.x, f.at.z) || range.bane.lofts.between(from, f.chest)) continue;
      const time = far / quick;
      const to = f.chest.clone().addScaledVector(f.speed, time * 0.7);
      const turn = Math.atan2(speed.x, speed.z) - Math.atan2(to.x - from.x, to.z - from.z);
      const off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
      if (off < (mouse ? 1.6 : 1) * (0.16 + 0.5 / Math.max(1, far)) && (!best || off < best.off)) best = { off, to, time };
    }
    if (best) speed.copy(reach(from, best.to, Math.max(0.12, best.time)));
    else if (mouse && kind !== 'spears') speed.y += 1.8;
    return { speed, sure: Boolean(best) };
  }

  lay(mesh, hand) {
    mesh.position.copy(hand.position).addScaledVector(hand.direction, 0.1);
    mesh.quaternion.setFromUnitVectors(AHEAD, hand.direction);
  }

  launch(mesh, speed) {
    const { game, range, kind } = this;
    const how = THROWN[kind];
    const mouse = !game.inVR;
    if (!range.match.spend('you', kind)) { mesh.removeFromParent(); return; }
    Object.assign(this.next, { [kind]: this.clock + range.law.pace[kind], all: this.clock + range.law.pace.all });
    if (kind === 'nuts') this.thrown++; // samleboka teller dem
    game.sound.once('kast');
    if (mouse) speed.copy(game.forward).multiplyScalar(how.mouse);
    else if (speed.length() < SWUNG || speed.dot(game.forward) < 0) speed.copy(this.eased());
    else speed.setLength(THREE.MathUtils.clamp(speed.length() * how.quick, ...how.speed));
    this.plan(mesh.position, speed, mouse);
    this.toss(mesh, speed, 'you', kind);
  }

  send(from, speed, who, kind = 'nuts') {
    const mesh = this.build(kind);
    mesh.position.copy(from);
    this.group.add(mesh);
    this.toss(mesh, speed, who, kind);
    this.game.sound.from('kast', from.toArray(), { level: 0.7, reach: 5 });
  }

  toss(mesh, speed, who, kind) { this.flying.push({ mesh, kind, speed: speed.clone(), who, left: 4, fuse: FLIES[kind].fuse ?? null, before: mesh.position.clone(), beep: 0 }); }

  // Ananasene som ligger og freser. De andre apene løper fra dem, og det bør du også.
  get ticking() { return [...this.flying.filter((f) => f.kind === 'pines' || f.kind === 'gas').map((f) => f.mesh.position), ...this.stinks.list.map((c) => c.at)]; }

  fly(delta) {
    const { range } = this;
    for (const f of [...this.flying]) {
      if (!this.flying.includes(f)) continue; // et smell tok den med seg
      const { mesh, speed } = f;
      f.left -= delta;
      if (f.host) { this.rides(f); continue; }
      if (f.lamp) { this.waits(f, delta); continue; }
      if (f.stuck) { mesh.scale.setScalar(Math.min(1, Math.max(0.01, f.left / 0.25))); if (f.left <= 0) this.gone(f); continue; }
      if (f.fuse !== null) f.fuse -= delta;
      f.before.copy(mesh.position);
      speed.y -= 9 * delta;
      mesh.position.addScaledVector(speed, delta);
      const p = mesh.position;
      if (f.kind === 'arrows') {
        this.shaft(f, delta);
        continue;
      }
      if (f.kind === 'spears') this.pierce(f); else this.bounce(f, delta);
      if (f.stuck || f.lamp) continue;
      if (f.kind === 'mines') { if (f.left <= 0) this.gone(f); continue; }
      const met = f.left < 3.85 || f.who !== 'you' ? range.foes(f.who).find((o) => !o.down && !o.safe && range.touches(o, f.before, p, 0.1)) : null;
      if (f.kind === 'spears') {
        if (!met && f.left > 0) continue;
        if (!met || range.blocks(met, f.before, p, 2) || !range.land(met, f.who, 'spyd', f.before) || !this.sticks(f, met)) this.gone(f);
        continue;
      }
      if (met && f.kind === 'pines' && !person(f.who)) { p.copy(f.before); speed.multiplyScalar(-0.25); continue; } // den til en bot spretter av folk, men din smeller
      if (!met && f.left > 0 && !(f.fuse !== null && f.fuse <= 0)) continue;
      this.gone(f);
      if (f.kind === 'gas') this.stinky(p.clone(), f.who); else range.blow(p.clone(), FLIES[f.kind].how, f.who);
    }
    this.stinks.update(delta, D.stink, (c) => this.stings(c));
  }

  // --- Minene ---

  // Den har landet. Den blir liggende der, og etter et øyeblikk er den klar.
  lays(f) {
    const { mesh } = f;
    mesh.rotation.set(0, mesh.rotation.y, 0);
    mesh.scale.setScalar(1);
    Object.assign(f, { lamp: new Lamp(mesh, f.who === 'you'), arms: LAID.arms, left: LAID.lasts, age: 0, set: 0 });
    this.game.sound.from('metall', mesh.position.toArray(), { level: 0.7, rate: 1.5, reach: 5 });
    const mine = this.flying.filter((o) => o.lamp && o.who === f.who);
    if (mine.length > LAID.most) this.gone(mine[0]);
  }

  // Den blinker sakte. Går noen andre enn den som la den, forbi, klikker det, og så smeller den.
  waits(f, delta) {
    const { range, game } = this;
    const p = f.mesh.position;
    if (f.left <= 0) { range.puffs.puff(p.x, p.y + 0.1, p.z, 0.5, 0.8, 0, 0.3, 0); this.gone(f); return; }
    f.age += delta;
    if (f.set > 0) {
      f.lamp.glow(1);
      if ((f.set -= delta) > 0) return;
      this.gone(f);
      range.blow(p.clone().setY(p.y + 0.12), 'mine', f.who);
      return;
    }
    if (f.arms > 0) {
      f.lamp.glow(0.5);
      if ((f.arms -= delta) <= 0) game.sound.from('ping', p.toArray(), { level: 0.7, rate: 1.6, reach: 5 });
      return;
    }
    f.lamp.glow(Math.max(0, Math.sin(f.age * 4.2)) ** 2);
    if (range.foes(f.who).some((o) => !o.down && !o.safe && gap(o.at, p) < LAID.near && o.low < p.y + 0.9 && o.top > p.y - 0.3) || range.treads?.(p, LAID.near)) this.sets(f);
  }

  // Klikk.
  sets(f, wait = LAID.click, tell = true) {
    if (f.set > 0) return;
    if (tell) this.range.net?.clicks?.(f.mesh.position);
    f.set = wait;
    this.game.sound.from('knapp', f.mesh.position.toArray(), { level: 1.6, rate: 0.8, reach: 7 });
  }

  // Den gikk av hos en annen.
  heardClick(p) {
    const near = this.flying.filter((f) => f.lamp && f.mesh.position.distanceTo(p) < 0.9).sort((a, b) => a.mesh.position.distanceTo(p) - b.mesh.position.distanceTo(p))[0];
    if (near) this.sets(near, 0.1, false);
  }

  // Et skudd som treffer en mine, får den til å gå av. Et smell i nærheten gjør det også.
  shot(from, to) {
    const f = this.flying.find((o) => o.lamp && passes(from, to, o.mesh.position) < 0.2);
    if (f) this.sets(f, 0.01);
    return Boolean(f);
  }

  shaken(at, wide) { for (const f of this.flying) if (f.lamp && !f.set && f.mesh.position.distanceTo(at) < wide) this.sets(f, 0.12 + 0.2 * Math.random()); }

  // --- Stinkfrukten ---

  stinky(p, who) {
    const { range, game } = this;
    const floor = range.floor(p.x, p.z, p.y + 0.2);
    this.stinks.open(p, floor, who, D.blast.gass, (x, z) => !range.bane.wallsBetween(p.x, p.z, x, z));
    game.sound.from('syretreff', p.toArray(), { level: 1.3, rate: 0.75, reach: 8 });
    game.sound.from('susing', p.toArray(), { level: 1.2, rate: 1.3, reach: 7 });
    game.spark(p, 10);
  }

  // Alle som står i skyen, kjenner det litt etter litt. Den går ikke gjennom vegger.
  stings(c) {
    const { range, game } = this;
    game.sound.from('bobler', c.at.toArray(), { level: 0.5, rate: 0.8, reach: 5 });
    range.reeks?.(c);
    for (const f of [...range.fighters]) {
      if (f.down || f.safe || gap(f.at, c.at) > c.reach || Math.abs(f.chest.y - c.at.y) > 1.6 || range.bane.wallsBetween(c.at.x, c.at.z, f.at.x, f.at.z)) continue;
      range.land(f, c.who, 'gass', c.at);
    }
  }

  gone(f) { f.lamp?.dispose(); f.mesh.removeFromParent(); this.flying.splice(this.flying.indexOf(f), 1); }

  // Spydet blir sittende i den det traff, og følger kroppen. Ditt eget bryst får ikke noe, for det ville stått midt i synet ditt.
  sticks(f, met) {
    const body = met.bot?.chimp ?? met.pal?.guest?.beast ?? met.pal?.guest?.body;
    const bone = body?.figure?.bones?.Bryst;
    if (!bone) return false;
    const { mesh } = f;
    const way = V().copy(f.speed).normalize();
    const at = bone.getWorldPosition(V());
    const off = V().copy(f.before).sub(at).addScaledVector(way, -V().copy(f.before).sub(at).dot(way)).clampLength(0, 0.08); // litt til siden, så to spyd ikke står oppå hverandre
    mesh.position.copy(at).add(off).addScaledVector(way, -DEEP);
    mesh.updateMatrixWorld();
    Object.assign(f, { stuck: true, host: { bot: met.bot, body, bone, at: bone.matrixWorld.clone().invert().multiply(mesh.matrixWorld) } });
    const riding = this.flying.filter((o) => o.host);
    if (riding.length > RIDING) this.gone(riding[0]);
    return true;
  }

  // Det er borte når kroppen er det.
  rides(f) {
    const { bot, body, bone, at } = f.host;
    const { mesh } = f;
    if (bot ? bot.away && bot.shape < 0.05 : !body.root.visible || !body.root.parent) { this.gone(f); return; }
    bone.updateWorldMatrix(true, false);
    mesh.matrix.multiplyMatrices(bone.matrixWorld, at).decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.scale.setScalar(bot?.shape ?? 1);
    mesh.visible = body.root.visible;
  }

  // Ingen har spyd i seg når en ny runde begynner.
  pluck() { for (const f of this.flying.filter((o) => o.host || o.lamp)) this.gone(f); this.stinks.clear(); }

  // Spydet peker dit det flyr. Bommer det, står det i veggen et øyeblikk og er borte.
  pierce(f) {
    const { mesh, speed, before } = f;
    mesh.quaternion.setFromUnitVectors(AHEAD, V().copy(speed).normalize());
    const p = mesh.position;
    if (!this.range.wall(before, p) && p.y > this.range.floor(p.x, p.z, before.y) + 0.04 && p.y < this.range.roof(p.x, p.z, before.y)) return;
    p.copy(before);
    Object.assign(f, { stuck: true, left: 0.9 });
    this.game.sound.from('metall', p.toArray(), { level: 0.6, rate: 1.6, reach: 6 });
    this.game.spark(p, 8);
  }

  // En pil smeller i det første den treffer. Den faller mindre enn det andre.
  shaft(f, delta) {
    const { range } = this;
    const { mesh, speed, before } = f;
    speed.y += (9 - DROP) * delta;
    mesh.scale.setScalar(0.55);
    mesh.quaternion.setFromUnitVectors(AHEAD, V().copy(speed).normalize());
    const p = mesh.position;
    const met = range.foes(f.who).find((o) => !o.down && !o.safe && range.touches(o, before, p, 0.05));
    if (!met && f.left > 0 && !range.wall(before, p) && p.y > range.floor(p.x, p.z, before.y) && p.y < range.roof(p.x, p.z, before.y)) return;
    this.gone(f);
    if (met && range.blocks(met, before, p, 2)) return;
    range.blow(before.clone(), 'pil', f.who, met);
  }

  // De runde spretter i vegger, kasser og gulv.
  bounce(f, delta) {
    const { range, game } = this;
    const { mesh, speed } = f;
    const p = mesh.position;
    if (f.kind === 'mines') mesh.rotation.y += 5 * delta; else mesh.rotation.x += 8 * delta;
    const back = (axis, keep = f.kind === 'pines' && person(f.who) ? 0.15 : 0.5) => { p.copy(f.before); speed[axis] *= -keep; f.fuse ??= D.fuse; game.sound.from('kokos', p.toArray(), { level: 0.5, reach: 5 }); };
    if (range.wall(f.before, p)) back(range.wall(f.before, { x: p.x, y: p.y, z: f.before.z }) ? 'x' : 'z');
    const [low, top] = [range.floor(p.x, p.z, f.before.y) + 0.09, range.roof(p.x, p.z, f.before.y) - 0.12];
    if (p.y < low - 0.45) back('x'); // siden av et høyt sted
    if (p.y < low && f.kind === 'mines') { p.y = low - 0.09; this.lays(f); return; }
    if (p.y < low) { p.y = low; f.fuse ??= D.fuse; if (f.kind === 'pines' || f.kind === 'gas') f.fuse = Math.min(f.fuse, SHORT); if (speed.y < -1.4) game.sound.from('kokos', p.toArray(), { level: 0.4, reach: 4 }); speed.set(speed.x * 0.62, Math.max(0, -speed.y * 0.34), speed.z * 0.62); }
    if (p.y > top) { p.y = top; speed.y = -Math.abs(speed.y) * 0.4; }
    f.spark = (f.spark ?? 0) - delta;
    if (f.spark < 0 && f.kind !== 'mines') { f.spark = 0.05; range.puffs.puff(p.x, p.y + 0.1, p.z, 0.16, 0.35, 0, 0.3, 0); }
    if (f.kind !== 'pines' && f.kind !== 'gas') return;
    // Den piper fortere og fortere. Er den i nærheten av deg, ser du også hvor den ligger.
    if ((f.beep -= delta) < 0) { f.beep = 0.08 + 0.2 * Math.max(0, f.fuse); game.sound.from('ping', p.toArray(), { level: 0.7, rate: 2.2 - 0.4 * f.fuse, reach: 6 }); }
    if (f.who !== 'you' && gap(p, game.head) < D.blast.granat + 0.8 && !range.bane.wallsBetween(p.x, p.z, game.head.x, game.head.z)) range.sting.warn(p);
  }

  dispose() { for (const f of this.flying) f.lamp?.dispose(); super.dispose(); this.arc.dispose(); this.stinks.dispose(); for (const m of Object.values(this.palm)) m.removeFromParent(); }
}

// --- Rakettene ---

export class Rockets extends Bazooka {
  constructor(range) {
    super(range.game, range.group, { targets: () => range.prey, puffs: range.puffs, ground: (x, z) => range.floor(x, z), land: true, load: 0, most: D.carry.rockets.most, onEmpty: () => {} });
    this.range = range;
  }

  send(from, way, who) {
    const mesh = new THREE.Mesh(this.rocket, this.skin);
    mesh.position.copy(from);
    this.group.add(mesh);
    this.flying.push({ mesh, way: way.clone(), goal: null, left: 3, who });
    this.game.sound.from('bazooka', from.toArray(), { level: 1.4, reach: 10 });
  }

  // Som på havet, men her stopper vegger og kasser den, og den går saktere, så det går an å løpe.
  fly(delta) {
    const { range } = this;
    for (const f of [...this.flying]) {
      const p = f.mesh.position;
      f.left -= delta;
      f.who ??= 'you';
      if (f.goal) f.way.lerp(V().copy(f.goal.position).sub(p).normalize(), Math.min(1, delta * 1.4)).normalize();
      const before = p.clone();
      p.addScaledVector(f.way, 15 * delta);
      f.mesh.lookAt(p.clone().sub(f.way));
      f.smoke = (f.smoke ?? 0) - delta;
      if (f.smoke < 0) { f.smoke = 0.03; this.puffs.puff(before.x, before.y, before.z, 0.45, 0.8, 0, 0.3, 0); }
      const met = range.foes(f.who).find((o) => !o.down && !o.safe && range.touches(o, before, p, 0.12));
      if (!met && f.left > 0 && p.y > range.floor(p.x, p.z, before.y) + 0.05 && p.y < range.roof(p.x, p.z, before.y) - 0.05 && !range.wall(before, p)) continue;
      f.mesh.removeFromParent();
      this.flying.splice(this.flying.indexOf(f), 1);
      range.blow(before, 'rakett', f.who, met);
    }
    this.blasts.update(this.game.head);
  }
}

// --- Hammeren ---

// Den samme som henger i lobbyen, men her slår den apene. Den følger høyre hånd uten at du må holde inne noe.
export class Banner extends BanHammer {
  constructor(range) {
    const model = new THREE.Group();
    model.add(crafted(hammerCraft).mesh(paint()));
    super(range.game, range.bane, model, new THREE.Group());
    this.range = range;
    this.travel();
    this.put(false);
  }

  pads() { return { L: false, R: Boolean(this.side) }; }

  toss() { return false; }

  put(on) {
    if (on) { this.game.scene.add(this.model); this.model.scale.setScalar(0.72); } else this.model.removeFromParent();
    Object.assign(this, { side: on ? 'R' : null, falling: false, last: null, swing: 0 });
    this.model.visible = on;
  }

  ban(at, quick, chop) {
    const { game, range } = this;
    if (this.rest || quick > 30 || !(chop || (game.inVR && quick > 2.4))) return false;
    const near = chop ? [0.8, 1.3].map((d) => V(game.forward.x, 0, game.forward.z).normalize().multiplyScalar(d).add(game.head).setY(at.y)) : [at];
    const f = range.foes('you').find((o) => !o.down && !o.safe && near.some((p) => p.y > o.low - 0.4 && p.y < o.top + 0.45 && gap(p, o.at) < (chop ? 0.62 : 0.5)) && range.apes.clear(game.head, o.at));
    if (!f) return false;
    this.struck = true;
    this.rest = 0.7;
    game.sound.from('metall', f.chest.toArray(), { level: 1, rate: 0.62 });
    game.sound.from('stot', f.chest.toArray(), { level: 1.2, rate: 0.7 });
    game.shudder(1, 160, game.inVR ? 'R' : undefined);
    if (range.land(f, 'you', 'hammer', game.head)) this.label(f.chest.clone().setY(f.top + 0.4));
    return true;
  }
}

// --- Hva du holder ---

export class Arsenal {
  constructor(range, map) {
    this.range = range;
    this.mats = { thing: lit(map, { pale: 0.9, bright: 1.7, shine: 0.35 }), nut: lit(map, { pale: 0.3, bright: 2.2 }), spear: lit(map, { pale: 0.9, bright: 1.7, shine: 0.35, glow: 0.18 }) }; // spydet lyser litt selv, så du ser hvem som har et i seg
    for (const m of ['nut', 'spear']) this.mats[m].uniforms.uLit.value.setScalar(1.1);
    Object.assign(this, { held: 'nuts', shown: null, cuts: new Map() }); // cuts er når hver av dem sist fikk sverdet på seg
    this.banner = new Banner(range);
    this.rockets = new Rockets(range);
    this.gat = new Gatling(range, this.mats.thing);
    this.pipe = new HeldPipe(range.game, range.group);
    // Pilene i resten av spillet tar monstrene. Her tar de apene.
    const { bow } = range.game;
    this.bang = bow.onBang;
    bow.onBang = (at) => range.blow(at.clone(), 'pil', 'you');
    this.wheel = notches((d) => { if (document.pointerLockElement) this.step(d); });
    this.key = (e) => { const n = /^Digit(\d)$/.exec(e.code)?.[1]; if (n && !e.repeat) this.pick(ITEMS[(Number(n) + 9) % 10]); };
    addEventListener('wheel', this.wheel, { passive: true });
    addEventListener('keydown', this.key);
  }

  // Det du har i sekken nå.
  get list() { return ITEMS.filter((k) => this.has(k)); }

  has(kind) { return this.range.me[kind] > 0; }

  step(d) {
    const { list } = this;
    if (!list.length) return;
    const i = list.indexOf(this.held);
    this.pick(list[(i + d + list.length) % list.length]);
  }

  pick(kind) {
    const { range } = this;
    if (!this.has(kind) || kind === this.held || !range.playing) return;
    this.held = kind;
    range.game.flat('klikk', 0.5, 1.4);
    range.game.shudder(0.4, 45, THROWN[kind] && range.game.blaster?.owned ? 'L' : 'R');
  }

  // Er høyre hånd opptatt med det du bærer? Det du kaster, kan like gjerne være i venstre.
  get fills() { return Boolean(this.shown) && !THROWN[this.shown]; }

  // Du fant noe. Et nytt våpen havner rett i hånden, men flere kokosnøtter gjør ikke det midt i en fektekamp.
  got(kind, fresh) {
    const { range } = this;
    if (kind === 'arrows' && this.shown === 'arrows') range.game.bow.left = range.me.arrows;
    if (fresh && (!THROWN[kind] || THROWN[this.held] || !this.list.includes(this.held))) this.held = kind;
  }

  // Legger bort det ene og tar fram det andre.
  swap(kind) {
    const { sword, bow } = this.range.game;
    const was = this.shown;
    this.shown = kind;
    if (was === 'sword') { sword.reset(); sword.owned = false; sword.root.visible = false; }
    if (was === 'arrows') { Object.assign(bow, { owned: false, holding: false, gripped: false, draw: 0 }); if (!(bow.tossed > 0)) bow.root.visible = false; }
    if (was === 'hammer') this.banner.put(false);
    if (was === 'gatling') this.gat.put(false);
    if (was === 'pipe') { this.pipe.reset(); this.pipe.owned = this.pipe.root.visible = false; }
    if (kind === 'sword') { sword.reset(); Object.assign(sword, { owned: true, power: 1, stone: null, flash: 1 }); this.range.game.flat('etenn', 0.6, 1.1); }
    if (kind === 'arrows') { if (!bow.model) bow.gain(); Object.assign(bow, { owned: true, left: this.range.me.arrows, wait: 0.25, draw: 0, tossed: 0, holding: false, gripped: false }); }
    if (kind === 'hammer') this.banner.put(true);
    if (kind === 'gatling') this.gat.put(true);
    if (kind === 'pipe') { this.pipe.reset(); this.pipe.owned = true; this.range.game.sound.once('metall', 0.6, undefined, 0.8); }
  }

  // Kalles i hvert bilde når hendene er på plass.
  update(delta, hands, camera, clicked) {
    const { range } = this;
    const { game, me, match } = range;
    const { bow, kite } = game;
    if (this.shown === 'arrows') while (me.arrows > bow.left) match.spend('you', 'arrows');
    if (!this.has(this.held)) this.held = this.list.at(-1) ?? this.held;
    const want = range.playing && !range.handful && this.has(this.held) ? this.held : null; // handful er at høyre hånd har noe annet
    if (want !== this.shown && !(this.shown === 'rockets' && this.rockets.kick > 0 && range.playing)) this.swap(want);
    if (!me.shield && kite.level) kite.level = 0;
    const from = game.inVR && hands.R ? hands.R.position : game.head;
    this.mats.thing.uniforms.uLit.value.set(...lightAt(range.light, from.x, 0.7, from.z)).addScalar(0.25);
    this.fire(delta, hands, camera, clicked);
    this.gat.carry(delta, hands, camera);
    this.beats(delta, hands, camera, clicked);
    this.banner.clicked = clicked;
    this.banner.carry(delta, hands, camera, this.shown === 'hammer' && !game.racking);
    if (!range.playing) return;
    if (this.shown === 'sword') this.slice();
    if (kite.hits) this.bash();
    // En kasse stopper en pil.
    for (const f of [...bow.flying]) if (range.boxed(f.at)) { f.mesh.removeFromParent(); bow.flying.splice(bow.flying.indexOf(f), 1); bow.bang(f.at.clone(), f.speed.clone().normalize()); }
  }

  // Bazookaen i høyre hånd.
  fire(delta, hands, camera, clicked) {
    const { rockets, range } = this;
    const has = this.shown === 'rockets';
    if (rockets.load !== range.me.rockets) rockets.fill(range.me.rockets);
    if (has && !rockets.owned) rockets.take(); // den ligger klar ladd når du finner den
    else if (!has && rockets.owned) rockets.drop();
    if (!rockets.owned) { rockets.root.visible = rockets.ring.visible = false; rockets.down = true; return; }
    if (rockets.carry(delta, hands, camera, clicked)) range.match.spend('you', 'rockets');
  }

  slice() {
    const { range } = this;
    const { game } = range;
    const { sword } = game;
    if (!sword.root.visible || !sword.swinging || game.dazed > 0 || (game.inVR && game.arms.hands.R.touch)) return; // en hånd i gulvet er et skritt
    for (const f of range.foes('you')) {
      if (f.down || f.safe || !sword.strikes(f.bot ?? f.pal, f.at.x, f.at.z, f.low + 0.05, f.top, 0.3)) continue;
      if (!range.apes.clear(game.head, f.at) || range.clock - (this.cuts.get(f.id) ?? -9) < range.law.slash) continue;
      this.cuts.set(f.id, range.clock);
      const at = sword.contact(f.at.x, f.at.z, f.low + 0.05, f.top);
      game.glint(at, 18);
      game.marks.mark('treff', at, { big: 1 });
      game.shudder(0.9, 100, 'R');
      game.sound.from('stot', at.toArray(), { level: 0.9, reach: 6 });
      range.land(f, 'you', 'sverd', game.head, strike(range.law, 'sverd', game.inVR, false) * (sword.force > 1.35 ? 1.3 : 1));
    }
  }

  // Jernrøret: svakere enn sverdet, men den du treffer, ryker bakover.
  beats(delta, hands, camera, clicked) {
    const { pipe, range } = this;
    const { game } = range;
    if (this.shown !== 'pipe') return;
    if (clicked && !game.inVR) pipe.slash();
    pipe.carry(delta, hands.R ?? null, game.inVR && !hands.R ? null : camera, Math.sqrt(game.big ?? 1));
    pipe.sings();
    if (!range.playing || !pipe.root.visible || !pipe.swinging || game.dazed > 0 || (game.inVR && game.arms.hands.R.touch)) return; // en hånd i gulvet er et skritt
    for (const f of range.foes('you')) {
      if (f.down || f.safe || !pipe.strikes(f.bot ?? f.pal, f.at.x, f.at.z, f.low + 0.05, f.top, 0.3)) continue;
      if (!range.apes.clear(game.head, f.at) || range.clock - (this.cuts.get(f.id) ?? -9) < range.law.slash) continue;
      this.cuts.set(f.id, range.clock);
      const at = pipe.contact(f.at.x, f.at.z, f.low + 0.05, f.top);
      game.spark(at, 16);
      game.marks.mark('treff', at, { big: 1 });
      game.shudder(1, 150, 'R');
      game.sound.from('rorslag', at.toArray(), { level: 1.6, reach: 7, rate: 0.94 + 0.12 * Math.random() });
      range.land(f, 'you', 'rør', game.head, strike(range.law, 'rør', game.inVR, false));
    }
  }

  // Du slår noen med skjoldet.
  bash() {
    const { range } = this;
    const { game } = range;
    const { kite } = game;
    const f = range.foes('you').find((o) => !o.down && !o.safe && gap(o.at, kite.middle) < REACH + 0.35 && kite.middle.y < o.top + 0.3 && kite.middle.y > o.low - 0.4);
    if (!f) return;
    kite.hit();
    game.sound.from('dunk', f.chest.toArray(), { level: 1, rate: 0.75, reach: 6 });
    game.shudder(1, 160, 'L');
    if (range.land(f, 'you', 'skjold', game.head) && range.match.up(f.id)) f.bot?.stop('flinch', 0.7, { from: game.head.clone() });
  }

  // Slår du en kule med sverdet, går den tilbake til den som skjøt.
  parries(bolt) {
    const { game } = this.range;
    const { sword } = game;
    if (this.shown !== 'sword' || bolt.mine || bolt.back || !sword.swinging || sword.distance(bolt.at) > 0.4 + bolt.size) return false;
    bolt.back = true;
    bolt.speed = 13;
    if (bolt.who?.chest) bolt.way.copy(bolt.who.chest).sub(bolt.at).normalize(); else bolt.way.negate();
    game.flat('sjokk', 0.8);
    game.shudder(1, 120, 'R');
    sword.flash = 1;
    return true;
  }

  sheathe() { this.banner.hide(); this.rockets.sheathe(); this.gat.sheathe(); this.pipe.root.visible = false; }

  dispose() {
    const { bow } = this.range.game;
    this.swap(null);
    bow.onBang = this.bang;
    this.banner.dispose();
    this.rockets.clear();
    this.gat.dispose();
    this.pipe.root.removeFromParent();
    removeEventListener('wheel', this.wheel);
    removeEventListener('keydown', this.key);
  }
}
