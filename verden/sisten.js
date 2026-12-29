// Leken ved tromma i den store jungelen. Noen begynner med maling på seg, og alle de tar, får et håndavtrykk og blir med og jakter, så de blir flere og flere.
// De andre vinner sammen hvis de rekker å sette sine egne avtrykk på fem steiner rundt i jungelen, se sistesteiner.js. Går tiden ut, eller blir alle tatt, vinner malingen.
// Malingen kan vaskes av i lagunen, én gang for hver. De som begynte med den, kan ikke det.
// Er du i jungelen sammen med andre, leker dere sammen, se sistenett.js. Alene er annenhver gang det du som begynner med å ha den. Medspillerne er de samme som i modusene, se medspillere.js, og de klatrer og hopper som deg.
import * as THREE from 'three';
import { follows } from './flokk.js';
import { picture } from './gjormehender.js';
import { sign } from './skilt.js';
import { Squad, between, gap } from './medspillere.js';
import { Pile } from './ruinlys.js';
import { TESTING } from './tester.js';
import { CAMP, GLADE, ground } from './villmark.js';
import { outside } from './vakter.js';
import { Life, Resident } from './villliv.js';
import { Ways } from './villvei.js';
import { clock as mmss } from './smaatt.js';
import { play } from './oppgaver.js';
import { TagNet } from './sistenett.js';
import { MANY, PRESS, Stones } from './sistesteiner.js';

const STORE = `chimps.sisten${TESTING ? '.test' : ''}`;
export const PALS = 5;
export const HEAD = 9;          // sekunder forsprang
export const ROUND = 150;       // sekunder de rene har på å sette alle avtrykkene
const REACH = 1.05;      // så nær må den være for å ta deg
const GRAB = 0.42;       // sekunder fra den strekker seg til den tar. Da rekker du å hoppe unna
const YOURS = 1.15;      // så nær må du være på skjerm
export const FRESH = 1.6;       // sekunder en som nettopp er tatt, bruker på å skifte lag
const SEES = 26;         // så langt ser de i det åpne
const LOST = 34;         // er alle så langt unna, hører de som jakter omtrent hvor du er
export const SAFE = 15;         // sekunder i basen din før den ikke er fristed lenger
const DRAWN = 60;        // lenger unna tegnes de ikke
const [FLEES, CHASES] = [1.15, 1.46]; // ute løper de fortere enn inne, og de som jakter, er litt raskere
export const DRUM = { x: 71.4, z: 87.2 };

// Steder det er lurt eller morsomt å løpe til: x, z og omtrent høyde.
const HAVENS = [[81, 46, 0.5], [64, 60, 0.5], [50, 80, 1], [40, 52, 2.6], [38, 32, 11], [44, 36, 8], [104, 70, 5], [120, 70, 8], [136, 74, 11], [120, 54, 13], [103, 94, 5], [120, 94, 8], [98, 108, 1], [112, 119, 1], [124, 126, 1], [52, 104, 1], [36, 120, 8], [24, 122, 1], [28, 96, 1], [94, 62, 1], [130, 104, 1], [66, 112, 1], [60, 72, 1]].map(([x, z, h]) => ({ x, z, h }));

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const best = () => { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } };

class Player extends Resident {
  // Klatrer opp til kanten og drar seg over. act.to er stedet, og act.by er stammen, hvis det er en.
  scale(delta, act) {
    const { chimp } = this;
    act.held = true;
    act.from ??= { x: this.x, z: this.z, h: chimp.ground };
    const { from, to, by } = act;
    const high = to.h - from.h;
    const wall = by ? { x: by.x + ((from.x - by.x) / (gap(from, by) || 1)) * (by.r + 0.2), z: by.z + ((from.z - by.z) / (gap(from, by) || 1)) * (by.r + 0.2) } : { x: from.x + (to.x - from.x) * 0.35, z: from.z + (to.z - from.z) * 0.35 };
    act.up = Math.min(high, (act.up ?? 0) + (by ? 2.3 : 2.6) * this.nimble * delta);
    const over = smooth(act.up, high - 0.5, high);
    act.over = over === 1 ? (act.over ?? 0) + delta / 0.3 : 0;
    const k = Math.min(1, act.over);
    const there = Math.min(1, act.time / 0.25);
    const at = { x: from.x + (wall.x - from.x) * there, z: from.z + (wall.z - from.z) * there };
    chimp.x = at.x + (to.x - at.x) * k;
    chimp.z = at.z + (to.z - at.z) * k;
    chimp.ground = from.h + act.up + 0.15 * Math.sin(Math.PI * k);
    this.turn(delta, by?.x ?? to.x, by?.z ?? to.z, 12);
    if (k >= 1) { chimp.ground = to.h; return null; }
    const grip = (s) => { const p = (act.up / 0.5 + (s > 0 ? 0 : 0.5)) % 1; return this.at(s * 0.17, 0.95 - 0.5 * p + 0.5 * smooth(p, 0.75, 1), 0.2); };
    return { hands: { L: grip(1), R: grip(-1) } };
  }

  // Et langt hopp i en bue, ned fra en kant eller over noe.
  leap(delta, act) {
    const { chimp } = this;
    act.held = true;
    act.from ??= { x: this.x, z: this.z, h: chimp.ground };
    const { from, to } = act;
    const drop = from.h - to.h;
    act.need ??= 0.4 + 0.09 * gap(from, to) + 0.13 * Math.sqrt(Math.max(0, drop)) + 0.035 * Math.max(0, drop);
    const t = Math.min(1, act.time / act.need);
    chimp.x = from.x + (to.x - from.x) * Math.min(1, t * 1.35);
    chimp.z = from.z + (to.z - from.z) * Math.min(1, t * 1.35);
    chimp.ground = from.h - drop * t * t + 1.9 * (0.35 + 0.05 * Math.abs(drop)) * t * (1 - t);
    this.turn(delta, to.x, to.z, 12);
    if (!act.said) { act.said = true; if (Math.random() < 0.4) this.cry('sjimp-glad', 0.8); }
    if (t === 1) { chimp.ground = to.h; if (to.h < -0.2) this.squad.life.splash(V(to.x, 0, to.z), 1.6); else if (gap(this, this.squad.game.head) < 12) this.sound?.from('steg', [to.x, to.h, to.z], { level: 0.7, rate: 1, reach: 3 }); return null; }
    return { hands: { L: this.at(0.42, 0.75, 0.1), R: this.at(-0.42, 0.75, 0.1) } };
  }

  // Opp stammen du henger i. Slipper du, eller når den fram, er det over.
  shin(delta, act) {
    const { chimp } = this;
    const { by } = act;
    const { head } = act.who ?? this.squad.game;
    act.held = true;
    act.from ??= chimp.ground;
    act.up ??= 0;
    const held = Math.hypot(head.x - by.x, head.z - by.z) < by.r + 1.1 && head.y - act.from > 1.7;
    if (!held || act.tired) act.up -= 3 * delta; else act.up += Math.min(1.25 * this.nimble * delta, Math.max(0, head.y - 0.9 - chimp.ground));
    if (act.time > 14) act.tired = true;
    const a = Math.atan2(head.x - by.x, head.z - by.z);
    act.way ??= Math.atan2(this.x - by.x, this.z - by.z);
    act.way += Math.atan2(Math.sin(a - act.way), Math.cos(a - act.way)) * Math.min(1, delta * 0.8);
    const near = Math.min(1, act.time / 0.3);
    chimp.x += (by.x + Math.sin(act.way) * (by.r + 0.2) - chimp.x) * near;
    chimp.z += (by.z + Math.cos(act.way) * (by.r + 0.2) - chimp.z) * near;
    chimp.ground = act.from + Math.max(0, act.up);
    this.turn(delta, by.x, by.z, 12);
    if (act.up < 0) { chimp.ground = act.from; return null; }
    const grip = (s) => { const p = (act.up / 0.45 + (s > 0 ? 0 : 0.5)) % 1; return this.at(s * Math.min(0.2, by.r * 0.6), 0.9 - 0.45 * p + 0.45 * smooth(p, 0.75, 1), 0.2); };
    return { look: head, hands: { L: grip(1), R: grip(-1) } };
  }

  // Klatrer eller hopper hos den som leder leken, og gjør det samme her, se puppet i sistenett.js.
  copy(delta, act) {
    const { chimp } = this;
    act.held = true;
    const { goal } = act;
    const k = 1 - Math.exp(-11 * delta);
    const rise = goal.h - chimp.ground;
    chimp.x += (goal.x - chimp.x) * k;
    chimp.z += (goal.z - chimp.z) * k;
    chimp.ground += rise * k;
    this.swing(delta, goal.turn, 10);
    if (act.air) return { hands: { L: this.at(0.42, 0.75, 0.1), R: this.at(-0.42, 0.75, 0.1) } };
    act.up = (act.up ?? 0) + Math.abs(rise * k);
    const grip = (s) => { const p = (act.up / 0.5 + (s > 0 ? 0 : 0.5)) % 1; return this.at(s * 0.17, 0.95 - 0.5 * p + 0.5 * smooth(p, 0.75, 1), 0.2); };
    return { hands: { L: grip(1), R: grip(-1) } };
  }

  // Strekker seg etter noen. act.who er en annen, eller null for deg.
  grab(delta, act, eye) {
    const at = act.who ? act.who.head : eye;
    this.turn(delta, at.x, at.z, 14);
    const out = smooth(act.time, 0, GRAB);
    if (act.time >= GRAB && !act.done) { act.done = true; this.squad.reached(this, act.who); }
    return { look: at, hands: { L: this.at(0.15, 0.62, 0.2 + 0.36 * out), R: this.at(-0.15, 0.62, 0.2 + 0.36 * out) } };
  }

  // Holder hånden på en av steinene til avtrykket sitter. Apene bruker litt lengre tid enn deg.
  press(delta, act) {
    this.turn(delta, act.to.x, act.to.z, 12);
    const out = smooth(act.time, 0, 0.3);
    const push = 0.02 * Math.sin(act.time * 9);
    if (act.stone !== undefined && act.time >= PRESS * 1.5 && !act.done) { act.done = true; this.squad.pressed(act.stone, this); }
    return { look: act.to, hands: { R: this.at(-0.08, 0.6, 0.2 + 0.34 * out + push), L: this.at(0.2, 0.3, 0.2) } };
  }

  // Teller med hendene foran øynene.
  count(delta, act) {
    const peek = Math.sin(act.time * 0.9) > 0.8 ? 0.1 : 0;
    return { look: null, hands: { L: this.at(0.085 + peek, 0.72 - peek, 0.27), R: this.at(-0.085 - peek, 0.72 - peek, 0.27) } };
  }

  // Skjelver, og reiser seg som en av de røde.
  turned(delta, act, eye) {
    const t = Math.min(1, act.time / act.length);
    const rise = smooth(t, 0.5, 0.85);
    const shake = 0.05 * (1 - rise) * Math.sin(act.time * 37);
    if (rise > 0.3 && !act.said) { act.said = true; this.cry('sjimp-rop', 1.2); }
    return { look: rise > 0.2 ? eye : null, roll: shake, nod: V(0.5 * (1 - rise), 0, 0), hands: { L: this.at(0.12 + 0.3 * rise, 0.5 + 0.35 * rise + shake, 0.2), R: this.at(-0.12 - 0.3 * rise, 0.5 + 0.35 * rise - shake, 0.2) } };
  }

  // Noen er litt kjappere enn andre til å klatre.
  get nimble() { return 0.8 + 0.12 * this.who.speed; }

  // Den som har den, skal helt inntil deg.
  get rude() { return Boolean(this.red && this.squad.on); }

  // I lufta, i en stamme eller midt i et tak?
  get tied() { return Boolean(this.act?.held); }

  face() { return this.red ? 'brave' : super.face(); }

  label(eye) {
    super.label(eye);
    if (this.red) this.plate.material.color.setRGB(0.25, 1, 0.92);
  }

  // Den som har den, har fått et malt håndavtrykk. Det svever over hodet, så alle ser det på langt hold.
  mark(on) {
    if (!this.print) {
      if (!on) return;
      this.print = this.squad.handprint();
    }
    this.print.visible = on && this.chimp.root.visible;
    if (this.print.visible) this.print.position.copy(this.head).add(V(0, 0.62 + 0.03 * Math.sin(this.time * 3), 0));
  }
}

const NAME = 'HANDPRINT'; // navnet på leken, som står på skiltet. Martin velger det endelige
const PAINT = '#3dffe6';

export class Tag extends Squad {
  constructor(chapter) {
    const { game, group, bane } = chapter;
    super(game, group, { count: chapter.first ? 0 : PALS, door: { x: CAMP.x, z: CAMP.z + 1 }, Kind: Player, guide: null, blind: (bot, at) => this.veiled(bot, at) });
    Object.assign(this, { chapter, bane, ways: new Ways(bane), state: 'leir', left: 0, you: false, first: [], rounds: 0, safe: SAFE, clap: 0, wait: 1 });
    this.gate = bane.things.find((t) => t.type === 'portal');
    this.place.home = { x: CAMP.x, z: CAMP.z, r: 6 };
    this.makeDrum();
    this.stones = new Stones(this);
    this.life = new Life(this);
    this.net = new TagNet(this);
  }

  get light() { return outside; }
  get on() { return this.state !== 'leir'; }
  get all() { return this.net.stage && (this.net.on || !this.on) ? [...this.bots.filter((b) => !b.out), ...this.net.pals.values()] : this.bots; } // alle andre som er med
  get runners() { return this.all.filter((b) => !b.red); }
  get hunters() { return this.all.filter((b) => b.red); }

  // Hvor en som er med, er. h er det den står på, high midt på kroppen til et menneske, og y øynene. who er null for deg.
  body(who) {
    if (who && !who.human) return { x: who.x, z: who.z, h: who.chimp.ground, high: who.chimp.ground, y: who.head.y };
    const { head } = who ?? this.game;
    return { x: head.x, z: head.z, h: who ? who.feet : this.feet, high: head.y - 0.75, y: head.y };
  }

  // Håndavtrykket som svever over den som har den.
  handprint() {
    this.paint_ ??= (() => { const map = picture(); map.repeat.set(0.5, 1); return new THREE.SpriteMaterial({ map, color: PAINT, transparent: true, depthWrite: false }); })();
    const print = new THREE.Sprite(this.paint_);
    print.scale.set(0.3, 0.3, 1);
    this.chapter.group.add(print);
    return print;
  }

  // --- Det de går på ---

  ground(x, z, bot) { return this.ways.floor(x, z, bot?.chimp?.ground ?? ground.at(x, z)); }

  free(x, z, bot) {
    const h = bot?.chimp?.ground ?? ground.at(x, z);
    const floor = this.ways.floor(x, z, h);
    return Math.abs(floor - h) < 0.6 && this.ways.open(x, z, floor);
  }

  sightline(a, b) {
    const many = Math.ceil(a.distanceTo(b) / 0.8);
    const p = V();
    for (let i = 1; i < many; i++) {
      p.lerpVectors(a, b, i / many);
      if (this.bane.solidAt(p.x, p.y, p.z)) return false;
      for (const t of this.bane.close(p.x, p.z)?.trunks ?? []) if (p.y < t.top && Math.hypot(t.x - p.x, t.z - p.z) < t.r) return false;
    }
    return true;
  }

  veiled(bot, at) { return !this.sightline(bot.head, V(at.x, at.y ?? bot.head.y, at.z)); }

  // Går mot et sted. Der det må klatres eller hoppes, begynner den med det. to er { x, z, h }.
  go(b, delta, to, speed, dread = null) {
    if (b.tied) return null;
    const from = { x: b.x, z: b.z, h: b.chimp.ground };
    b.think = (b.think ?? 0) - delta;
    const moved = b.goal ? gap(b.goal, to) + Math.abs(b.goal.h - to.h) : 99;
    if (b.think < 0 || moved > 3 || !b.trail) {
      b.think = between(0.45, 0.8) + (gap(from, to) > 14 ? 0.8 : 0);
      b.goal = { ...to };
      b.straight = !dread && gap(from, to) < 9 && this.ways.clear(from, to);
      b.trail = b.straight ? [] : this.ways.find(from, to, dread).slice(1);
    }
    // Står den fast, hopper den videre til neste sted.
    b.still = Math.hypot(b.x - (b.spot?.x ?? 99), b.z - (b.spot?.z ?? 99)) > 0.5 ? 0 : (b.still ?? 0) + delta;
    if (!b.still) b.spot = { x: b.x, z: b.z };
    if (b.straight) { if (b.still > 1) { b.still = 0; b.straight = false; b.trail = this.ways.find(from, to, dread).slice(1); } return { x: to.x, z: to.z, speed, close: 0.3 }; }
    while (b.trail.length > 1 && b.trail[0].how === 'go' && (gap(b.trail[0].to, from) < 0.7 || (b.trail[1].how === 'go' && gap(b.trail[1].to, from) < 5 && this.ways.clear(from, b.trail[1].to)))) b.trail.shift();
    const next = b.trail[0];
    if (!next) return { x: to.x, z: to.z, speed, close: 0.3 };
    if (next.how !== 'go' || b.still > 1.2) {
      b.trail.shift();
      b.still = 0;
      const rise = next.to.h - from.h;
      if (rise > 0.5) b.begin('scale', { length: 30, to: next.to, by: next.by }); else b.begin('leap', { length: 9, to: next.to });
      return null;
    }
    if (gap(next.to, from) < 0.45) { b.trail.shift(); return this.hold(b); }
    return { x: next.to.x, z: next.to.z, speed, close: 0.3 };
  }

  hold(b) { return { x: b.x, z: b.z }; }

  route(bot, goal) { return goal; } // go() har alt delt opp veien

  // --- Runden ---

  makeDrum() {
    const { mats } = this.bane.scenery;
    const pile = new Pile();
    pile.tube([0, 0, 0], [0, 0.82, 0], 0.34, [0.75, 0.5, 0.34], 22, 0.42);
    for (const y of [0.1, 0.72]) pile.add(new THREE.TorusGeometry(y > 0.5 ? 0.415 : 0.355, 0.022, 7, 26).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, y, 0), [2.2, 0.55, 0.3]);
    for (let i = 0; i < 12; i++) { const [a, b] = [(i / 12) * 6.283, ((i + (i % 2 ? 0.5 : -0.5)) / 12) * 6.283]; pile.rod([Math.cos(a) * 0.36, 0.12, Math.sin(a) * 0.36], [Math.cos(b) * 0.43, 0.7, Math.sin(b) * 0.43], 0.011, [1.7, 1.5, 1.1], 5); }
    pile.add(new THREE.CylinderGeometry(0.43, 0.43, 0.03, 26), new THREE.Matrix4().makeTranslation(0, 0.84, 0), [1.9, 1.75, 1.45], 0.3);
    pile.rod([-0.75, -0.2, -0.2], [-0.75, 1.75, -0.2], 0.055, [0.6, 0.48, 0.36], 8);
    this.drum = pile.mesh(mats.wood);
    this.drum.position.set(DRUM.x, ground.at(DRUM.x, DRUM.z), DRUM.z);
    this.drum.rotation.y = Math.atan2(CAMP.x + 1 - DRUM.x, CAMP.z + 1 - DRUM.z);
    const board = sign([NAME], { wide: 1.15, high: 0.36, ink: '#6fffe9' });
    board.position.set(-0.75, 1.55, -0.12);
    this.drum.add(board);
    this.group.add(this.drum);
    this.bane.plant({ x: DRUM.x, z: DRUM.z, r: 0.4, top: this.drum.position.y + 0.85, stand: true, wide: 0, shroom: this.drum.position.y + 0.85, toy: true });
  }

  // Er du nær nok tromma til å slå på den?
  get near() { const { head } = this.game; return Math.hypot(head.x - DRUM.x, head.z - DRUM.z) < 1.9; }

  beat() {
    if (this.clap > 0 || this.panic) return;
    this.clap = 0.8;
    const { game } = this;
    const at = [DRUM.x, this.drum.position.y + 0.85, DRUM.z];
    game.sound?.from('kokos', at, { level: 1.6, rate: 0.42, reach: 9 });
    game.sound?.from('kroppsfall', at, { level: 1, rate: 1.3, reach: 7 });
    game.shudder?.(0.8, 90);
    game.world.puffs?.ring(at[0], at[1], at[2], 0.5, { many: 5, size: 0.25, seconds: 0.6, up: 0.4 });
    if (this.net.beat()) return;
    if (this.on) { this.finish(null); return; }
    if (this.bots.length < 2) { game.say('Wait for the others!', 2); return; }
    this.start();
  }

  start() {
    const { game } = this;
    this.you = this.rounds % 2 === 1;
    this.first = this.you ? [] : [...this.bots].sort(() => Math.random() - 0.5).slice(0, this.bots.length > 3 ? 2 : 1);
    this.ready(this.bots);
    this.net.start(!this.you);
    game.say(this.you ? 'You have the paint!\nCount, then paint them all.' : `${this.first.map((b) => b.name).join(' and ')} ${this.first.length > 1 ? 'have' : 'has'} the paint!\nPut your hand on all ${MANY} stones!`, 5);
    this.chapter.quest.refresh();
  }

  // Forspranget begynner, og apene som er med, gjør seg klare.
  ready(bots) {
    Object.assign(this, { state: 'teller', left: HEAD, safe: SAFE, clock2: 0, caught: 0, turning: 0 });
    for (const b of bots) {
      this.life.drop(b);
      b.leave();
      // De som er langt unna når tromma går, kommer til leiren.
      if (gap(b, DRUM) > 20) { const { x, z } = super.spawn(); Object.assign(b.chimp, { x, z, ground: ground.at(x, z) }); b.join(); }
    }
    for (const b of bots) {
      b.forget();
      Object.assign(b, { red: this.first.includes(b), trail: null, haven: null, bored: null, tired: 0, pause: 0, wary: 0, cool: 0, target: null, freeze: 0 });
    }
    this.rounds++;
    this.stones.begin();
    this.gate.locked = true; // ingen løper hjem ved et uhell
  }

  // who er vinneren som tekst, eller null når du slo på tromma for å slutte.
  finish(words) {
    if (this.net.on) { this.net.quit(); return; }
    if (words) play('sisten', this.game.head);
    this.close(words);
  }

  close(words) {
    const { game } = this;
    for (const b of this.bots) { if (!b.tied) b.leave(); Object.assign(b, { red: false, out: false, trail: null, target: null, plan: null }); }
    this.stones.end();
    this.gate.locked = false;
    Object.assign(this, { state: 'leir', you: false, wait: 3 });
    game.say(words ?? 'Game over.', words ? 5 : 2);
    if (words) game.sound?.once(this.won ? 'jubel' : 'stot');
    this.chapter.quest.refresh();
  }

  record(key, time, less) {
    const kept = best();
    const better = !(key in kept) || (less ? time < kept[key] : time > kept[key]);
    if (better) { kept[key] = Math.round(time); try { localStorage.setItem(STORE, JSON.stringify(kept)); } catch { /* da huskes den bare nå */ } }
    return better ? 'New record!' : `Best: ${mmss(kept[key])}`;
  }

  // Noen er tatt. who er apen, eller null for deg.
  infect(who, by) {
    if (this.net.on) { this.net.caught(who, by); return; }
    const { game } = this;
    this.caught++;
    if (who) {
      if (who.red) return;
      this.turn(who, by);
      const n = this.runners.length;
      if (n || !this.you) game.say(by ? `${by.name} painted ${who.name}!` : `You painted ${who.name}!`, 2);
    } else {
      this.turnYou();
      const last = !this.runners.length;
      if (last) {
        this.won = this.clock2 > 60;
        this.finish(`Everyone is painted!\nYou were the last one.`);
        return;
      }
      game.say(`${by.name} painted you!\n${this.net.washes ? 'Wash it off in the lagoon!' : 'Now paint the others.'}`, 3.5);
    }
    if (!this.runners.length && this.you) {
      this.won = true;
      this.finish(this.first.length ? 'Everyone is painted!' : `You painted them all!\n${mmss(this.clock2)}. ${this.record('all', this.clock2, true)}`);
    } else this.chapter.quest.refresh();
  }

  // Et avtrykk er satt på en av steinene. who er apen, eller null for deg.
  pressed(i, who) {
    if (this.net.on) { this.net.pressed(i, who); return; }
    if (this.state !== 'jakt' || this.stones.has(i) || (who ? who.red : this.you)) return;
    this.stones.set(i);
    if (this.stones.all) {
      this.won = !this.you;
      this.finish(this.you ? `They marked all ${MANY} stones!` : `All ${MANY} stones!\n${mmss(this.clock2)}. ${this.record('steiner', this.clock2, true)}`);
      return;
    }
    this.game.say(`${who ? `${who.name} marked a stone!` : 'You marked a stone!'}\n${this.stones.many} of ${MANY}`, 2);
    this.chapter.quest.refresh();
  }

  // Slik ser og høres det ut når en annen blir tatt. by er null når det var du som gjorde det.
  turn(who, by) {
    const { game } = this;
    who.red = true;
    if (!who.human) {
      Object.assign(who, { trail: null, target: null, freeze: FRESH });
      who.leave();
      who.begin('turned', { length: FRESH });
    }
    this.flash({ x: who.x, z: who.z }, 1.6);
    game.sound?.from('sjimp-skrik2', who.head.toArray(), { level: 0.9, rate: 1.1, reach: 6 });
    if (!by) { game.shudder?.(0.8, 90); game.sound?.from('gjennom', who.head.toArray(), { level: 0.7, rate: 1.5, reach: 5 }); }
  }

  turnYou() {
    const { game } = this;
    this.you = true;
    this.turning = 1.2;
    game.sound?.once('stot');
    game.shudder?.(1, 320);
  }

  // En av de røde har strukket seg ut. Er du fortsatt der?
  reached(b, who) {
    b.cool = between(0.7, 1.2);
    if (this.state !== 'jakt') return;
    const { head } = this.game;
    const at = this.body(who);
    if (Math.hypot(at.x - b.x, at.z - b.z) < REACH + 0.12 && Math.abs(at.high - b.chimp.ground) < 1.15 && (who ? !who.red && !who.sheltered && (who.human || Math.random() < 0.88) : !this.you && !this.sheltered)) { this.infect(who, b); b.stop('hop', 0.9); } else if (gap(b, head) < 9) b.stop('stumble', 0.7);
  }

  get lines() {
    const together = this.net.lines;
    if (together) return together;
    if (!this.on) return null;
    const time = this.state === 'teller' ? Math.ceil(this.left) : Math.max(0, Math.ceil(ROUND - this.clock2));
    return this.board(time);
  }

  // Det som står på tavla: hva du skal, hvor mange steiner som er satt, og tiden.
  board(time) { return [this.you ? `Paint them: ${this.runners.length} left` : 'Mark the stones', `${this.stones.many} of ${MANY}  ${mmss(time)}`]; }

  get heat() {
    if (!this.on) return 0;
    if (this.you) return 0.45;
    const { head } = this.game;
    return Math.max(0.3, ...this.hunters.map((b) => 1 - gap(b, head) / 18));
  }

  // Basen din er fristed en liten stund i hver runde.
  get home() { return this.camped(this.game.head); }
  camped(head) { return head.x > GLADE.x && head.z > GLADE.z && head.x < GLADE.x + GLADE.n * GLADE.tile && head.z < GLADE.z + GLADE.n * GLADE.tile; }
  get sheltered() { return (this.home && this.safe > 0) || (this.on && this.net.dry > 0); }

  update(delta) {
    super.update(delta);
    const { game } = this;
    const { head } = game;
    this.ways.warm();
    this.clap = Math.max(0, this.clap - delta);
    this.wait -= delta;
    this.net.update(delta);
    this.stones.update(delta);
    const copies = this.net.mirrors; // apene følger den som leder leken
    const idle = !this.on && !copies;
    if (idle && !this.chapter.first) this.gather([0, 1, 2].filter(follows));
    if (this.wait < 0 && this.waiting?.length && idle && !game.trip) { this.wait = 1.5; const b = this.admit(); if (b) { b.red = false; } }
    this.drumming(delta);
    if (this.on && !game.trip) this.play(delta);
    this.jokes(delta, idle && !this.panic);
    for (const b of this.bots) {
      b.cool = (b.cool ?? 0) - delta;
      const wish = this.panic ? this.panic(b, delta) : copies ? this.net.puppet(b, delta) : !this.on || b.out ? this.life.update(b, delta) : b.red ? this.hunt(b, delta) : this.run(b, delta);
      b.update(delta, head, b.tied || b.pause > 0 ? null : wish);
      this.colour(b, head);
    }
    this.life.tick();
    this.paint();
  }

  play(delta) {
    if (this.net.on) { this.net.play(delta); return; }
    const { game } = this;
    if (this.state === 'teller') {
      const before = Math.ceil(this.left);
      this.left -= delta;
      if (Math.ceil(this.left) !== before) { this.chapter.quest.refresh(); if (this.left < 3 && this.left > 0) game.sound?.once('knapp'); }
      if (this.left > 0) return;
      this.state = 'jakt';
      game.sound?.once('horn');
      game.shudder?.(0.6, 200);
      game.say(this.you ? 'GO! Paint them!' : 'Here they come!\nFind the stones!', 2.5);
      return;
    }
    const sec = Math.floor(this.clock2);
    this.clock2 += delta;
    if (Math.floor(this.clock2) !== sec) this.chapter.quest.refresh();
    if (this.clock2 > ROUND) { this.won = this.you; this.finish(`Time is up!\n${this.you ? 'You win!' : 'The paint wins.'}`); return; }
    this.net.dry -= delta;
    if (!this.you) {
      this.rest(delta);
      const i = this.stones.press(delta);
      if (i !== null) this.pressed(i, null);
      return;
    }
    if (this.net.soaks(delta)) { this.net.clean(this.net.room.seat); return; }
    const got = this.touch(delta);
    if (got) this.infect(got, null);
  }

  // Du er i basen din, og er trygg en stund.
  rest(delta) {
    if (!this.home) return;
    const was = this.safe;
    this.safe -= delta;
    if (was === SAFE) this.game.say(`Safe for ${SAFE} seconds.`, 2);
    if (was > 0 && this.safe <= 0) this.game.say('Not safe anymore!', 2.5);
  }

  // Du tar dem med hendene, eller ved å komme helt inntil. Svarer med den du tok.
  touch(delta) {
    const { game } = this;
    const { head } = game;
    this.turning = Math.max(0, (this.turning ?? 0) - delta);
    if (this.turning) return null;
    const hands = game.inVR ? Object.values(game.hands()).filter(Boolean) : [];
    return this.runners.find((b) => {
      const body = V(b.x, b.human ? b.head.y - 0.4 : b.chimp.ground + 0.45, b.z);
      const close = gap(b, head) < (game.inVR ? 0.7 : YOURS) && Math.abs(head.y - (b.human ? 0.4 : 0.6) - body.y) < 1.2;
      return !b.sheltered && (close || hands.some((h) => h.position.distanceTo(body) < 0.55));
    }) ?? null;
  }

  drumming(delta) {
    const { game } = this;
    if (!game.inVR || !this.near) { this.lasts = null; return; }
    const top = this.drum.position.y + 0.85;
    this.lasts ??= {};
    for (const [side, h] of Object.entries(game.hands())) {
      if (!h) continue;
      const was = this.lasts[side];
      this.lasts[side] = h.position.y;
      if (was !== undefined && (was - h.position.y) / Math.max(delta, 0.001) > 0.8 && was > top && h.position.y < top + 0.12 && h.position.y > top - 0.3 && Math.hypot(h.position.x - DRUM.x, h.position.z - DRUM.z) < 0.55) this.beat();
    }
  }

  // De som kommer, begynner rundt omkring. Er dere i en runde, kommer de inn ved tromma.
  spawn(who) {
    if (this.on) return super.spawn();
    if (who?.pal !== undefined) return this.life.beside() ?? super.spawn();
    const spot = this.life.start();
    return gap(spot, this.game.head) > 1.5 ? { ...spot, heading: Math.random() * 6.28 } : super.spawn();
  }

  // --- De som jakter ---

  // Det nærmeste byttet den ser, og ellers det den hører.
  pickTarget(b) {
    const all = this.runners.filter((r) => !r.sheltered).map((r) => ({ who: r, at: this.body(r) }));
    if (!this.you && !this.sheltered) all.push({ who: null, at: this.body(null) });
    let top = null;
    for (const t of all) {
      const far = gap(b, t.at) + 1.5 * Math.abs(t.at.h - b.chimp.ground);
      const seen = far < SEES && !this.veiled(b, t.at);
      const score = far + (seen ? 0 : 16) + (t.who === null || t.who.human ? 2 : 0) - (b.target && b.target.who === t.who ? 5 : 0);
      if (!top || score < top.score) top = { ...t, score, seen, far };
    }
    return top;
  }

  // Høyden på det du står på, eller henger over.
  get feet() { const { head } = this.game; return this.ways.floor(head.x, head.z, head.y - 0.9); }

  hunt(b, delta) {
    if (this.state === 'teller') return { x: b.x, z: b.z, act: 'count' };
    b.freeze = (b.freeze ?? 0) - delta;
    if (b.freeze > 0 || b.tied || b.pause > 0) return null;
    b.eyeing = (b.eyeing ?? 0) - delta;
    if (b.eyeing < 0 || !b.target || b.target.who?.red || b.target.who?.gone || (b.target.who === null && this.you)) { b.eyeing = between(0.5, 0.9); b.target = this.pickTarget(b); }
    const t = b.target;
    if (!t) return null;
    const at = this.body(t.who);
    const near = gap(b, at);
    const { high } = at;
    const person = !t.who || t.who.human;
    if (near < REACH && Math.abs(high - b.chimp.ground) < 1 && b.cool < 0 && b.act?.name !== 'grab') { b.begin('grab', { who: t.who, length: GRAB + 0.12 }); return this.hold(b); }
    if (b.act?.name === 'grab') return this.hold(b);
    // Henger du i en stamme, klatrer den etter.
    const { head } = t.who ?? this.game;
    if (person && near < 2.6 && high - b.chimp.ground > 1.3 && b.cool < 0) {
      const by = this.bane.close(head.x, head.z)?.trunks.find((k) => Math.hypot(k.x - head.x, k.z - head.z) < k.r + 0.9 && k.top > head.y - 0.6 && (k.low ?? -99) < b.chimp.ground + 0.5);
      if (by) { b.cool = 2; b.begin('shin', { by, who: t.who, length: 40 }); return null; }
      if (near < 1.4) return { x: b.x, z: b.z, look: head, act: b.time % 6 < 3 ? 'hop' : 'point', more: { to: head } };
    }
    // Langt unna vet de bare omtrent hvor du er.
    const vague = t.seen ? 0 : Math.min(9, t.far / 5) * (1.2 - b.who.wits);
    const swerve = b.time * 0.4;
    const goal = { x: at.x + vague * Math.sin(swerve), z: at.z + vague * Math.cos(swerve * 1.3), h: at.h };
    const catching = t.far > LOST ? 1.25 : 1;
    return this.go(b, delta, vague ? goal : at, b.who.speed * CHASES * catching * (1 + 0.1 * Math.min(1, this.clock2 / 90)));
  }

  // --- De som løper ---

  run(b, delta) {
    if (b.tied || b.pause > 0) return null;
    const threats = [...this.hunters.map((h) => this.body(h)), ...(this.you ? [this.body(null)] : [])];
    let risk = null;
    for (const at of threats) {
      const far = gap(b, at) + Math.abs(at.h - b.chimp.ground);
      if (far < 16 && (far < 5 || !this.veiled(b, at)) && (!risk || far < risk.far)) risk = { at, far };
    }
    const scared = risk && risk.far < 7 + 5 * (1 - b.who.nerve);
    b.wary = scared ? 2.5 : (b.wary ?? 0) - delta;
    b.choose2 = (b.choose2 ?? 0) - delta;
    const there = b.haven && gap(b.haven, b) < 1.6 && Math.abs(b.haven.h - b.chimp.ground) < 1;
    const { stone } = b.haven ?? {};
    if (b.act?.name === 'press') { if (!scared && !this.stones.has(stone)) return this.hold(b); b.leave(); }
    if (!b.haven || (there && scared) || (scared && b.choose2 < 0) || (this.state === 'teller' && !b.haven)) {
      b.choose2 = between(2.2, 3.6);
      b.haven = (!scared && this.aim(b, threats)) || this.escape(b, threats);
      b.trail = null;
    }
    if (stone !== undefined && this.stones.has(stone) && !there) { b.haven = null; return this.hold(b); } // en annen rakk det først
    if (there && !scared && stone !== undefined && !this.stones.has(stone) && this.state === 'jakt') { b.begin('press', { length: 30, stone, to: this.stones.list[stone].at }); return this.hold(b); }
    if (there && !scared) {
      // Trygg en stund. Den puster ut, følger med og erter litt, og så vil den videre.
      b.bored = (b.bored ?? between(8, 20)) - delta;
      if (b.bored < 0) { b.bored = null; b.haven = null; }
      if (risk && b.who.nerve > 0.5 && b.cool < 0) { b.cool = 7; b.stop('hop', 1.3); return null; }
      return { x: b.x, z: b.z, act: b.tired > 2 ? 'pant' : 'search' };
    }
    const dread = (n) => { let c = 0; for (const t of threats) { const d = Math.hypot(n.x - t.x, n.z - t.z) + Math.abs(n.h - t.h); if (d < 7) c += (7 - d) * 3; } return c; };
    // Noen snubler når de er redde.
    if (risk && risk.far < 4 && b.cool < 0 && b.pause <= 0) { b.cool = 5; if (Math.random() < 0.16 * (1.3 - b.who.nerve)) { b.stop('stumble', 0.8); return null; } }
    return this.go(b, delta, b.haven, b.who.speed * FLEES * (b.wary > 0 || this.state === 'teller' ? 1 : 0.7), threats.length ? dread : null);
  }

  // Den neste steinen den vil sette avtrykket sitt på: nær, uten noen farlige ved seg, og ikke en som en annen er på vei til.
  aim(b, threats) {
    if (Math.random() > 0.45 + 0.4 * b.who.nerve) return null;
    const open = this.stones.list.filter((s) => !this.stones.has(s.stone) && !this.runners.some((o) => o !== b && o.haven === s) && threats.every((t) => gap(t, s) > 10));
    return open.map((s) => [gap(s, b) + between(0, 14), s]).sort((x, y) => x[0] - y[0])[0]?.[1] ?? null;
  }

  // Et sted som er langt fra farene og ikke for langt unna, og helst ikke der en annen er.
  escape(b, threats) {
    const score = (p) => {
      const mine = gap(p, b) + Math.abs(p.h - b.chimp.ground);
      const theirs = threats.length ? Math.min(...threats.map((t) => gap(p, t) + Math.abs(p.h - t.h))) : 20;
      const crowd = this.runners.some((o) => o !== b && o.haven === p) ? 12 : 0;
      return Math.min(theirs, 45) - 0.55 * mine - crowd - (theirs < mine ? 14 : 0) - (mine < 5 ? 25 : 0) + between(0, 14 - 9 * b.who.wits);
    };
    return HAVENS.map((p) => [score(p), p]).sort((x, y) => y[0] - x[0])[0][1];
  }

  // --- Hvordan det ser ut ---

  colour(b, head) {
    const far = gap(b, head);
    b.chimp.root.visible = far < DRAWN;
    b.lined = far < (b.lined ? 5.5 : 4.5);
    b.inked(b.lined);
    b.mark(Boolean(b.red && (this.on || this.net.mirrors) && b.risen >= 1));
  }

  // Du har maling på hendene når du har den. Kroppen beholder sin egen farge, hos alle.
  paint() {
    const { game } = this;
    const on = this.you && this.on && game.inVR && !game.trip;
    if (on && !this.palms) this.palms = [0, 1].map(() => { const p = this.handprint(); p.scale.set(0.1, 0.1, 1); return p; });
    if (!this.palms) return;
    const hands = on ? Object.values(game.hands()) : [];
    for (const [i, p] of this.palms.entries()) {
      p.visible = Boolean(hands[i]);
      if (p.visible) p.position.copy(hands[i].position).addScaledVector(hands[i].up ?? V(0, 1, 0), 0.09);
    }
  }

  relit() { for (const b of this.bots) b.chimp.figure.samples = null; }

  dispose() {
    this.net.dispose();
    this.stones.dispose();
    for (const p of [...this.bots.map((b) => b.print), ...(this.palms ?? [])]) p?.removeFromParent();
    this.paint_?.map.dispose();
    this.paint_?.dispose();
    super.dispose();
    this.life.dispose();
  }
}
