// Livet i den store jungelen når dere ikke leker sisten. Apene bader, stuper, spretter på sopp, bygger en flåte, løper etter hverandre,
// sitter høyt oppe og ser utover, og kommer bort og blir med deg. Om natten samles de rundt bålet.
import * as THREE from 'three';
import { leapAt } from './ape.js';
import { SURFACE } from './vann.js';
import { Bot, between, gap } from './medspillere.js';
import { Pile, air } from './ruinlys.js';
import { FIRE, MUSHROOMS, ground } from './villmark.js';
import { pick } from './smaatt.js';

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;

const NEAR = 24;         // så nær deg må minst to av dem være
const [STROLL, JOG] = [1.7, 2.7];
const RAFT = { x: 73.4, z: 56.6, turn: 0.35 };  // flåten de bygger på stranden
const STACK = { x: 78.4, z: 58.4 };             // der de henter stokkene
const [LOGS, BEGUN] = [9, 2];                   // stokker i flåten, og hvor mange som ligger der når du kommer
const DONE = LOGS + 4;                          // og så to tverrstokker, en mast og et seil
const PIER = { x: 81, z: 40.9, h: 0.5 };
const WATER = -0.45;

const at = (x, z, h = ground.at(x, z)) => ({ x, z, h });
const POOL = [at(65, 50.8), at(70.5, 51.3), at(77, 51.2), at(83.6, 50.3)];
const LOOKOUTS = [at(50, 80), at(40, 50, 2.6), at(44, 43, 5.2), at(104.6, 69.4, 13), at(103, 95, 13), at(121.6, 69.6, 16), at(36, 120, 8.2), at(88, 45.5), at(94, 62), at(66, 90), at(60, 73)];
const CAPS = [0, 1, 17];                        // soppene de kommer opp på
const SEATS = [0.9, 2.1, 3.3, 4.5, 5.6].map((a) => at(FIRE.x + Math.sin(a) * 1.85, FIRE.z + Math.cos(a) * 1.85));
const RUNS = [at(84, 94), at(66, 76), at(88, 86), at(64, 82), at(70, 62), at(80, 64), at(76, 90), at(66, 97), at(92, 82), at(58, 82)];
const STARTS = [at(79, 82), at(75.6, 56.4), at(70.5, 51.3), at(73, 82), at(80.6, 55)];

// Det de kan gjøre med kroppen her, i tillegg til det alle medspillere kan.
export class Resident extends Bot {
  // Slår i vannet med begge hender, og dukker iblant.
  splash(delta, act, eye) {
    act.beat = (act.beat ?? 0) + delta * 5.5;
    const n = Math.floor(act.beat / Math.PI);
    if (n !== act.last && act.time > 0.3 && act.beat % 14 < 8) {
      const s = n % 2 ? 1 : -1;
      this.squad.life.splash(this.at(s * 0.3, 0.3, 0.4), 0.45);
    }
    act.last = n;
    const down = smooth(Math.sin(act.time * 0.8), 0.86, 0.97);
    act.high = -0.4 * down;
    const hand = (s) => this.at(s * 0.3, 0.32 + (act.beat % 14 < 8 ? 0.34 * Math.max(0, s * Math.sin(act.beat)) : 0.1), 0.36);
    if (gap(eye, this) < 7) this.turn(delta, eye.x, eye.z, 2);
    return { look: gap(eye, this) < 7 ? eye : null, hands: { L: hand(1), R: hand(-1) } };
  }

  // Slår fast en stokk.
  hammer(delta, act) {
    const { to } = act;
    this.turn(delta, to.x, to.z, 6);
    const t = (act.time * 1.7) % 1;
    const n = Math.floor(act.time * 1.7 + 0.12);
    const rest = n % 7 > 4; // den stopper og ser på arbeidet
    if (!rest && n !== act.last && act.last !== undefined && gap(this.squad.game.head, this) < 18) this.sound?.from('kokos', [to.x, to.h, to.z], { level: 0.35, rate: 0.75 + 0.1 * Math.random(), reach: 4 });
    act.last = n;
    const up = rest ? 0.2 : 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.2));
    return { look: V(to.x, to.h, to.z), roll: rest ? 0.18 : 0, nod: V(rest ? 0.05 : 0.18, 0, 0), hands: { R: this.at(-0.14, 0.2 + up, 0.42), L: this.at(0.2, 0.14, 0.38) } };
  }

  // Varmer hendene over bålet, og ser på flammene og på de andre.
  warm(delta, act, eye) {
    this.turn(delta, FIRE.x, FIRE.z, 4);
    act.wait = (act.wait ?? 0) - delta;
    if (act.wait < 0) {
      act.wait = between(1.5, 4);
      const pal = pick(this.squad.bots);
      act.at = Math.random() < 0.5 ? null : gap(eye, this) < 6 && Math.random() < 0.6 ? eye : pal !== this && gap(pal, this) < 5 ? pal.head : null;
      act.out = Math.random() < 0.6;
    }
    const rub = 0.03 * Math.sin(act.time * 9);
    act.reach = (act.reach ?? 0) + ((act.out ? 1 : 0) - (act.reach ?? 0)) * Math.min(1, delta * 3);
    const hand = (s) => this.at(s * (0.2 - 0.08 * act.reach) + rub * act.reach, 0.1 + 0.34 * act.reach, 0.2 + 0.26 * act.reach);
    return { look: act.at ?? V(FIRE.x, this.chimp.ground + 0.5, FIRE.z), roll: 0.06 * Math.sin(this.time * 0.8), hands: { L: hand(1), R: hand(-1) } };
  }

  // Sover sittende. Kommer du helt bort, våkner den.
  nap(delta, act, eye) {
    this.turn(delta, FIRE.x, FIRE.z, 3);
    this.call = Math.max(this.call, 4);
    const deep = smooth(act.time, 0, 2);
    this.chimp.closed = deep > 0.6;
    if (act.time > 3 && gap(eye, this) < 1.7) { this.chimp.closed = false; this.stop('scratch', 2); return {}; }
    const breath = Math.sin(this.time * 1.3);
    return { nod: V(deep * (0.42 + 0.05 * breath), 0, 0), roll: 0.16 * deep + 0.03 * breath, hands: { L: this.at(0.13, 0.12, 0.2), R: this.at(-0.13, 0.12, 0.2) } };
  }

  // Danser rundt seg selv.
  dance(delta, act, eye) {
    if (!act.said) { act.said = true; this.cry('sjimp-glad', 0.8); }
    const beat = act.time * 7;
    if (act.time % 6 < 4) this.turn(delta, eye.x, eye.z, 3); else this.swing(delta, this.chimp.heading + 1.2, 5);
    act.high = 0.13 * Math.abs(Math.sin(beat / 2));
    const hand = (s) => this.at(s * 0.32, 0.72 + 0.26 * Math.sin(beat / 2 + s * 1.57), 0.14);
    return { look: eye, roll: 0.24 * Math.sin(beat / 2), hands: { L: hand(1), R: hand(-1) } };
  }

  // Klapper for deg.
  clap(delta, act, eye) {
    if (!act.said) { act.said = true; this.cry('sjimp-glad', 1); }
    this.turn(delta, act.at?.x ?? eye.x, act.at?.z ?? eye.z, 5);
    const wide = 0.05 + 0.13 * Math.abs(Math.sin(act.time * 11));
    act.high = 0.06 * Math.abs(Math.sin(act.time * 5.5));
    return { look: act.at ?? eye, hands: { L: this.at(wide, 0.55, 0.3), R: this.at(-wide, 0.55, 0.3) } };
  }

  // Spretter på en sopp, med en kollbøtte iblant.
  spring(delta, act) {
    const { chimp } = this;
    act.held = true;
    const { cap } = act;
    act.t = (act.t ?? 1) + delta / (act.long ?? 1);
    if (act.t >= 1) {
      if (act.left-- <= 0) { chimp.ground = cap.h; return null; }
      act.t = 0;
      act.up = between(0.7, 1.7);
      act.long = 0.9 * Math.sqrt(act.up);
      act.roll = act.up > 1.1 && Math.random() < 0.6;
      if (cap.hit) cap.hit(); else this.squad.bane.scenery.mushrooms.hit(cap.i, air.uTime.value);
      if (gap(this.squad.game.head, this) < 16) this.sound?.from('kroppsfall', [cap.x, cap.h, cap.z], { level: 0.4, rate: 1.9, reach: 3 });
      if (act.roll) this.cry('sjimp-glad', 0.9);
    }
    chimp.x += (cap.x - chimp.x) * Math.min(1, delta * 4);
    chimp.z += (cap.z - chimp.z) * Math.min(1, delta * 4);
    chimp.ground = cap.h + 4 * act.up * act.t * (1 - act.t);
    chimp.spin = act.roll ? 2 * Math.PI * smooth(act.t, 0.15, 0.85) : 0;
    const high = 0.6 + 0.4 * Math.sin(Math.PI * act.t) + (act.roll ? 0 : 0.8 * chimp.rises);
    return { leap: act.roll ? null : leapAt(act.t, act.form ??= []), hands: { L: this.at(0.36, high, 0.08), R: this.at(-0.36, high, 0.08) } };
  }
}

export class Life {
  constructor(tag) {
    const { game, bane } = tag;
    Object.assign(this, { tag, game, bane, laid: BEGUN, shown: -1, placed: 0, quiet: 0 });
    this.makeRaft();
  }

  get dark() { return this.tag.chapter.night.dark > 0.5; }

  // Stedet den som kommer nå, begynner.
  start() { return STARTS[this.placed++ % STARTS.length]; }

  // --- Flåten ---

  makeRaft() {
    const { mats } = this.bane.scenery;
    const pile = new Pile();
    this.ends = [];
    const step = () => this.ends.push(pile.index.length);
    for (let i = 0; i < LOGS; i++) { const [x, d] = [(i - (LOGS - 1) / 2) * 0.27, 0.12 * Math.sin(i * 5.1)]; pile.tube([x, 0.14, -1.5 + d], [x, 0.14, 1.5 + d], 0.13, [1.05 + 0.15 * Math.sin(i * 3), 0.9, 0.72], 9); step(); }
    for (const z of [-0.95, 0.95]) { pile.rod([-1.3, 0.31, z], [1.3, 0.31, z], 0.07, [0.8, 0.66, 0.5], 7); for (let i = 0; i < LOGS; i++) pile.box([(i - (LOGS - 1) / 2) * 0.27, 0.3, z], [0.05, 0.19, 0.2], { tint: [1.9, 1.6, 1.1] }); step(); }
    pile.rod([0, 0.2, -0.3], [0, 2.5, -0.3], 0.055, [0.8, 0.66, 0.5], 8); step();
    pile.rod([-0.75, 2.25, -0.26], [0.75, 2.25, -0.26], 0.035, [0.8, 0.66, 0.5], 6);
    for (const s of [0, 1]) for (let i = 0; i < 4; i++) { // seilet, litt buet, med begge sider
      const p = (k, y) => [(-0.68 + 0.34 * k), y, -0.22 + 0.16 * Math.sin((k / 4) * Math.PI) * (y < 1.5 ? 1 : 0.5)];
      const q = [p(i, 0.85), p(i + 1, 0.85), p(i + 1, 2.22), p(i, 2.22)];
      pile.quad(...(s ? [q[1], q[0], q[3], q[2]] : q), i % 2 ? [2.6, 0.75, 0.4] : [2.5, 2.2, 1.7]);
    }
    step();
    this.raft = pile.mesh(mats.wood);
    this.raft.position.set(RAFT.x, ground.at(RAFT.x, RAFT.z), RAFT.z);
    this.raft.rotation.y = RAFT.turn;
    // Stabelen med stokker, og den ene som bæres.
    const heap = new Pile();
    for (const [i, [x, y]] of [[-0.3, 0.13], [0, 0.13], [0.3, 0.13], [-0.15, 0.36], [0.15, 0.36]].entries()) heap.tube([x, y, -1.4 - 0.1 * Math.sin(i * 4)], [x, y, 1.4], 0.13, [1.05, 0.9, 0.72], 9);
    this.heap = heap.mesh(mats.wood);
    this.heap.position.set(STACK.x, ground.at(STACK.x, STACK.z), STACK.z);
    this.heap.rotation.y = -0.5;
    const one = new Pile();
    one.tube([-0.8, 0, 0], [0.8, 0, 0], 0.1, [1.05, 0.9, 0.72], 8);
    this.load = one.mesh(mats.wood);
    this.load.visible = false;
    this.tag.group.add(this.raft, this.heap, this.load);
  }

  // --- Hva de vil ---

  // Hvor mange andre som er på vei til det samme.
  taken(b, kind, spot = null) { return this.tag.bots.filter((o) => o !== b && o.who.pal === undefined && o.plan?.kind === kind && (!spot || o.plan.at === spot)).length; }

  choose(b) {
    const { head } = this.game;
    const { dark, tag } = this;
    const all = [];
    const add = (often, kind, spot, more = {}) => { if (often > 0) all.push({ often, kind, at: spot, ...more }); };
    const free = (kind, list) => list.filter((p) => !this.taken(b, kind, p));
    const seats = free('fire', SEATS);
    if (dark) {
      if (seats.length) add(9, 'fire', pick(seats), { long: between(35, 80), sleepy: !tag.bots.some((o) => o !== b && o.plan?.sleepy) && Math.random() < 0.5 });
      if (!this.taken(b, 'dance')) add(2, 'dance', at(FIRE.x + 1.1, FIRE.z + 2.9), { long: between(8, 14) });
    } else {
      if (this.laid < DONE && this.taken(b, 'build') < 2) add(5, 'build', at(STACK.x - 0.9, STACK.z + 0.3), { step: 'fetch', long: 90 });
      for (const p of free('pool', POOL)) add(1.1, 'pool', p, { long: between(12, 24) });
      if (!this.taken(b, 'dive')) add(2.5, 'dive', PIER, { long: 40, times: 1 + Math.floor(Math.random() * 3) });
      if (!this.taken(b, 'spring')) for (const i of CAPS) { const [x, z, r, h] = MUSHROOMS[i]; add(0.9, 'spring', at(x - r - 0.8, z), { cap: { x, z, h: ground.at(x, z) + h, i }, long: 40 }); }
      if (seats.length) add(0.6, 'fire', pick(seats), { long: between(8, 16) });
    }
    for (const p of free('look', LOOKOUTS)) add(dark ? 0.12 : 0.6, 'look', p, { long: between(12, 26) });
    const mates = tag.bots.filter((o) => o !== b && !o.tied && !['chase', 'along'].includes(o.plan?.kind) && gap(o, b) < 14);
    if (mates.length && !this.taken(b, 'chase')) add(dark ? 0.8 : 3, 'chase', null, { pal: pick(mates), long: between(14, 26) });
    // Den som er i nærheten, blir gjerne med deg. Er du alene ute om natten, kommer det alltid en.
    const far = gap(b, head);
    if (this.quiet < 0 && !this.taken(b, 'along') && !this.game.trip) add(far < 26 ? (dark ? 6 : 4) : 1, 'along', null, { long: between(22, 45) });
    // Sørg for at det skjer noe der du er.
    const close = tag.bots.filter((o) => o !== b && gap(o.plan?.at ?? o, head) < NEAR).length;
    const here = all.filter((p) => (p.at ? gap(p.at, head) < NEAR : p.kind === 'along' || far < NEAR));
    const list = close < 2 && here.length ? here : all;
    let left = Math.random() * list.reduce((n, p) => n + p.often, 0);
    const plan = list.find((p) => (left -= p.often) <= 0) ?? list[0];
    if (plan.kind === b.did && list.length > 2 && Math.random() < 0.7) return this.choose(b);
    return plan;
  }

  // Et sted like ved deg, for en venn som er med. Henger du i et tre, venter den til du er nede.
  beside() {
    const { head, forward } = this.game;
    const h = this.tag.feet;
    if (head.y - h > 2) return null;
    const way = Math.atan2(forward.x, forward.z);
    for (const a of [2.4, -2.4, 3.1, 1.2, -1.2]) { const p = { x: head.x + 1.8 * Math.sin(way + a), z: head.z + 1.8 * Math.cos(way + a) }; if (this.tag.ways.open(p.x, p.z, h) && Math.abs(this.tag.ways.floor(p.x, p.z, h) - h) < 0.6) return p; }
    return null;
  }

  // En av vennene dine går etter deg hele tiden. Kommer den ikke fram, dukker den opp hos deg.
  tags(b, delta) {
    if (b.plan?.kind !== 'along') { this.drop(b); b.plan = { kind: 'along', time: 0, long: Infinity, there: false, tries: 0 }; b.trail = null; }
    const far = gap(b, this.game.head) + Math.abs(b.chimp.ground - this.tag.feet);
    b.lost = far > 9 ? (b.lost ?? 0) + delta : 0;
    if (far > 40 || b.lost > 9) { const at = this.beside(); if (at) { b.lost = 0; b.leave(); b.trail = null; Object.assign(b.chimp, { ...at, ground: this.tag.feet }); b.was = b.chimp.ground; b.join(); } }
    return this.along(b, b.plan, delta) ?? this.stay(b);
  }

  // Svarer som et ønske til Bot: et sted den skal, eller noe den skal gjøre der den er.
  update(b, delta) {
    this.quiet -= delta / Math.max(1, this.tag.bots.length);
    if (b.tied || b.pause > 0) return null;
    if (this.meet(b, delta)) return null;
    if (b.who.pal !== undefined) return this.tags(b, delta);
    if (!b.plan || (b.plan.time > b.plan.long && !b.plan.busy)) { this.drop(b); b.plan = { time: 0, there: false, tries: 0, ...this.choose(b) }; b.did = b.plan.kind; b.trail = null; }
    const { plan } = b;
    if (!plan.at || plan.there) plan.time += delta; else if ((plan.tries += delta) > 75) { this.drop(b); return null; } // kom ikke fram
    const wish = this[plan.kind](b, plan, delta);
    return plan.kind === 'along' ? wish : this.skirt(b, wish);
  }

  // Slutter med det den holdt på med.
  drop(b) {
    if (this.carrier === b) { this.carrier = null; this.load.visible = false; }
    if (b.plan?.kind === 'along') this.quiet = between(12, 25);
    b.plan = null;
    if (!b.tied && b.act?.length === Infinity) b.leave();
  }

  // Står du eller en annen i veien, går den rundt.
  skirt(b, wish) {
    if (!wish || gap(wish, b) < 0.3) return wish;
    const pal = this.tag.bots.find((o) => o !== b && !o.moved && gap(o, b) < 1.2 && gap(o, b) < gap(wish, b));
    return this.round(b, wish, this.game.head, 2.2, 1.9) ?? (pal && this.round(b, wish, pal, 1.2, 1)) ?? wish;
  }

  // Et sted ved siden av who, når den er nærmere enn near og ligger på veien. wide er hvor langt til siden.
  round(b, wish, who, near, wide) {
    const [dx, dz] = [who.x - b.x, who.z - b.z];
    const far = Math.hypot(dx, dz);
    const [wx, wz] = [wish.x - b.x, wish.z - b.z];
    if (far > near || far < 0.01 || (dx * wx + dz * wz) / (far * Math.hypot(wx, wz)) < 0.45) return null;
    if (b.past?.who !== who) b.past = { who, side: dx * wz - dz * wx > 0 ? 1 : -1 };
    for (const side of [b.past.side, -b.past.side]) {
      const spot = { x: who.x + (dz / far) * side * wide, z: who.z - (dx / far) * side * wide };
      if (this.tag.free(b.x + (spot.x - b.x) * 0.3, b.z + (spot.z - b.z) * 0.3, b)) { b.past.side = side; return { ...wish, ...spot }; }
    }
    return null;
  }

  // Går til stedet. Svarer med null når den er framme.
  toward(b, plan, delta, speed = STROLL) {
    if (plan.there) return null;
    if (gap(b, plan.at) < 0.65 && Math.abs(b.chimp.ground - plan.at.h) < 0.7 || (b.still > 0.8 && gap(b, plan.at) < 1.6)) { plan.there = true; b.trail = null; return null; }
    return this.tag.go(b, delta, plan.at, speed * (0.85 + 0.12 * b.who.speed)) ?? { x: b.x, z: b.z };
  }

  stay(b, act = null, more = {}) { return { x: b.x, z: b.z, ...(act && { act, more }) }; }

  // Hilser når du kommer, og vil slå hånda di når du blir stående.
  meet(b, delta) {
    if (b.plan?.busy || b.act?.name === 'nap') return false;
    if (this.tag.greet(b, delta)) return true;
    const { head } = this.game;
    b.lone = gap(b, head) < 2.1 && Math.abs(head.y - b.head.y) < 1.3 ? (b.lone ?? 0) + delta : 0;
    if (b.lone < 2.5 || this.tag.clock - (b.fived ?? -99) < 50 || b.carries) return false;
    b.fived = this.tag.clock;
    b.stop('five', 3.6);
    return true;
  }

  // --- Det de finner på ---

  pool(b, plan, delta) { return this.toward(b, plan, delta) ?? this.stay(b, 'splash'); }

  look(b, plan, delta) {
    const go = this.toward(b, plan, delta);
    if (go) return go;
    const { head } = this.game;
    // Vinker til deg der nede, én gang.
    if (!plan.waved && plan.time > 2 && gap(b, head) < 22 && gap(b, head) > 4 && !this.tag.veiled(b, head)) { plan.waved = true; b.stop('wave', 2); return null; }
    return this.stay(b);
  }

  fire(b, plan, delta) {
    const go = this.toward(b, plan, delta);
    if (go) return go;
    return this.stay(b, plan.sleepy && plan.time > 8 ? 'nap' : 'warm');
  }

  dance(b, plan, delta) { return this.toward(b, plan, delta) ?? this.stay(b, 'dance'); }

  // Løper ut på brygga og stuper, svømmer litt og kommer opp igjen.
  dive(b, plan, delta) {
    if (!plan.wet) {
      const go = this.toward(b, plan, delta, JOG);
      if (go) return go;
      plan.wet = true;
      plan.swim = 0;
      b.begin('leap', { length: 9, to: at(PIER.x + between(-0.8, 0.8), PIER.z - between(3.6, 5), WATER) });
      return null;
    }
    plan.swim += delta;
    if (plan.swim < 5) return this.stay(b, 'splash');
    if (--plan.times <= 0) { plan.time = Infinity; return null; }
    Object.assign(plan, { wet: false, there: false, tries: 0 });
    return null;
  }

  spring(b, plan, delta) {
    const { cap } = plan;
    if (!plan.up) {
      const go = this.toward(b, plan, delta, JOG);
      if (go) return go;
      Object.assign(plan, { up: 1, busy: true });
      b.begin('leap', { length: 9, to: cap });
      return null;
    }
    if (plan.up === 1) { plan.up = 2; b.begin('spring', { cap, left: 6 + Math.floor(Math.random() * 7), length: 60 }); return null; }
    if (plan.up === 2) { plan.up = 3; b.begin('leap', { length: 9, to: plan.at }); return null; }
    Object.assign(plan, { busy: false, time: Infinity });
    return null;
  }

  // Henter en stokk, bærer den bort og slår den fast.
  build(b, plan, delta) {
    if (this.laid >= DONE && plan.step === 'fetch') { plan.time = Infinity; return null; }
    const go = this.toward(b, plan, delta, plan.step === 'carry' ? 1.3 : STROLL);
    if (plan.step === 'fetch') {
      if (go) return go;
      if (this.carrier && this.carrier !== b) { plan.wait = (plan.wait ?? 0) + delta; if (plan.wait > 25) plan.time = Infinity; return this.stay(b); }
      this.carrier = b;
      this.load.visible = true;
      const s = this.tag.bots.some((o) => o !== b && o.plan?.side === 1 && o.plan.kind === 'build') ? -1 : 1; // hver sin side
      Object.assign(plan, { step: 'carry', there: false, tries: 0, side: s, at: at(RAFT.x + s * 1.75 * Math.cos(RAFT.turn), RAFT.z - s * 1.75 * Math.sin(RAFT.turn)) });
      return null;
    }
    if (plan.step === 'carry') {
      if (go) return go;
      this.carrier = null;
      this.load.visible = false;
      this.laid = Math.min(DONE, this.laid + 1);
      this.game.world.puffs?.ring(RAFT.x, this.raft.position.y + 0.1, RAFT.z, 0.8, { many: 5, size: 0.4, seconds: 0.8, up: 0.2 });
      if (gap(this.game.head, b) < 18) this.game.sound?.from('kokos', [RAFT.x, 1, RAFT.z], { level: 0.7, rate: 0.6, reach: 5 });
      Object.assign(plan, { step: 'fix', busy: true, beat: 0 });
      if (this.laid === DONE) { plan.busy = false; plan.time = Infinity; this.cheer(RAFT, 14); return null; }
    }
    plan.beat += delta;
    if (plan.beat > 12) Object.assign(plan, { step: 'fetch', busy: false, there: false, tries: 0, at: at(STACK.x - 0.9, STACK.z + 0.3) });
    return this.stay(b, 'hammer', { to: { x: b.x + (RAFT.x - b.x) * 0.35, z: b.z + (RAFT.z - b.z) * 0.35, h: this.raft.position.y + 0.3 } });
  }

  // Den ene løper, den andre prøver å ta den, og så bytter de.
  chase(b, plan, delta) {
    const { pal } = plan;
    if (pal.plan?.pal !== b) {
      if (plan.on || pal.tied || pal.plan?.busy) { plan.time = Infinity; return null; }
      this.drop(pal);
      pal.plan = { kind: 'chase', pal: b, time: 0, long: plan.long, runs: true, on: true, at: null };
      pal.trail = null;
    }
    plan.on = true;
    if (plan.runs) {
      if (!plan.to || gap(plan.to, b) < 1.5) plan.to = pick(RUNS.filter((p) => gap(p, b) > 5 && gap(p, b) < 24 && gap(p, pal) > 5)) ?? pick(RUNS);
      return this.tag.go(b, delta, plan.to, JOG * 0.95) ?? null;
    }
    if (gap(b, pal) < 0.85 && Math.abs(b.chimp.ground - pal.chimp.ground) < 0.8) {
      Object.assign(plan, { runs: true, to: null });
      Object.assign(pal.plan, { runs: false });
      b.stop('hop', 0.9);
      pal.stop(Math.random() < 0.4 ? 'stumble' : 'hop', 1.7);
      return null;
    }
    return this.tag.go(b, delta, at(pal.x, pal.z, pal.chimp.ground), JOG * 1.12) ?? null;
  }

  // Blir med deg en stund, litt til siden for deg. Bygger du, ser den på.
  along(b, plan, delta) {
    const { game } = this;
    const { head, forward } = game;
    plan.side ??= Math.random() < 0.5 ? 1 : -1;
    const way = Math.atan2(forward.x, forward.z) + plan.side * 1.0;
    const h = this.tag.feet;
    // Henger eller klatrer du, venter den nedenfor og ser på.
    const spot = { x: head.x + Math.sin(way) * 2.3, z: head.z + Math.cos(way) * 2.3 };
    spot.h = this.tag.ways.floor(spot.x, spot.z, h);
    const far = gap(b, head);
    if (far > 45 && b.who.pal === undefined) { plan.time = Infinity; return null; }
    if (far < 1.7 && plan.near) return this.stay(b);
    plan.near = far < (plan.near ? 4.2 : 2.9) && Math.abs(b.chimp.ground - h) < 1.5;
    if (plan.near || !this.tag.ways.open(spot.x, spot.z, spot.h) || Math.abs(spot.h - h) > 1) return far < 5 ? this.stay(b) : this.tag.go(b, delta, { x: head.x, z: head.z, h }, JOG) ?? null;
    return this.tag.go(b, delta, spot, far > 6 ? JOG * 1.1 : 2) ?? null;
  }

  // --- Når det skjer noe ---

  // De som ser det, blir glade.
  cheer(spot, reach = 9) {
    if (this.tag.on) return;
    for (const b of this.tag.bots) {
      if (b.tied || b.pause > 0 || b.plan?.busy || this.carrier === b || gap(b, spot) > reach) continue;
      b.stop(pick(['clap', 'hop', 'clap', 'beat']), between(1.2, 2.4));
    }
  }

  splash(p, big = 1) {
    if (gap(p, this.game.head) < 30) this.game.water.spray.burst(p.x, SURFACE, p.z, Math.min(1, 0.55 * big));
    if (gap(p, this.game.head) < 20) this.game.sound?.from('plaskstor', [p.x, 0, p.z], { level: 0.35 * big, rate: 1.9 - 0.7 * big + 0.2 * Math.random(), reach: 4 });
  }

  tick() {
    if (this.shown !== this.laid) { this.shown = this.laid; this.raft.geometry.setDrawRange(0, this.ends[this.laid - 1]); }
    const { head } = this.game;
    this.raft.visible = gap(RAFT, head) < 26;
    this.heap.visible = gap(STACK, head) < 26 && this.laid < DONE;
    const b = this.carrier;
    if (!b) return;
    this.load.position.copy(b.at(0, 1.04, 0.05));
    this.load.rotation.set(0, b.chimp.heading + Math.PI / 2 + 0.2, 0.04 * Math.sin(b.time * 6));
  }

  dispose() { for (const m of [this.raft, this.heap, this.load]) { m.removeFromParent(); m.geometry.dispose(); } }
}
