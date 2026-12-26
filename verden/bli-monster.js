// Bli monsteret: apene gjemmer seg i gangene, og du er monsteret som leter. Ta på alle før tiden er ute.
// De du tar, blir med på laget ditt. Hva apene gjør, står i bytte.js.
// Hver runde er du et nytt monster, og det er flere aper som løper fortere. Tallene står i lett.js.
import * as THREE from 'three';
import * as look from './flater.js';
import { Curtains, Gate, halls } from './ganger.js';
import { Prey } from './bytte.js';
import { nameOf } from './slagene.js';
import { KINDS } from '../monstre/monster.js';
import { PREY } from './lett.js';
import { beat, clock, giveBack, setAside } from './moduser.js';
import { enter, openList } from './toppliste.js';

// Monstrene du er etter tur. Har du valgt et på tavla i lobbyen, begynner du som det. speed er farten din, reach hvor langt unna du kan ta en ape, og roar hvor langt brølet når.
const BEASTS = [
  { kind: 'vanlig', name: 'the thin one', speed: 1.1, reach: 1.15, roar: 12, pitch: 1.05 },
  { kind: 'sagmann', name: 'Saw monster', speed: 1.4, reach: 1.25, roar: 13, pitch: 0.95 },
  { kind: 'sag', name: 'the saw', speed: 1.3, reach: 1, roar: 11, pitch: 0.9 },
  { kind: 'stor', name: 'the big one', speed: 1.1, reach: 1.3, roar: 18, pitch: 0.7 },
  { kind: 'mutant', name: 'the mutant', speed: 1.2, reach: 1.1, roar: 13, pitch: 0.65 },
  { kind: 'hornet', name: 'the horned', speed: 1.2, reach: 1.1, roar: 15, pitch: 0.6 },
];
const HAND = 0.5;        // så nær en ape må hånda di være
const ROAR = 11;         // sekunder før du kan brøle igjen
const SHOWS = 3;         // og så lenge skinner apene gjennom veggene etterpå
const WAITS = 15;        // sekunder før det begynner med de apene som er kommet
const QUIET = 20;        // sekunder uten å se noen før en av dem røper seg
const HINTS = 8;         // og så lenge er det til neste gang
const OVER = 9;          // sekunder resultatet står på hånda

const V = (...a) => new THREE.Vector3(...a);

// Det du valgte på tavla. De som ikke står i lista over, er omtrent som den store.
function wishFor(kind) {
  return BEASTS.find((b) => b.kind === kind) ?? { kind, name: nameOf(kind).toLowerCase(), speed: 1.2, reach: 1.25, roar: 15, pitch: Math.max(0.5, KINDS[kind]?.pitch ?? 0.6) };
}

// Hvor mange aper, hvor lang tid og hvor fort de løper i denne runden, som begynner på 1.
export function roundOf(n) {
  const { rounds, least } = PREY;
  const r = rounds[Math.min(n, rounds.length) - 1];
  return { ...r, time: Math.max(least, r.time - 5 * Math.max(0, n - rounds.length)) };
}

export async function map() {
  const bane = halls({ wide: 15, high: 14, nooks: 8, lamps: 0.9 });
  Object.assign(bane, { name: 'Be the monster', key: 'monsteret' });
  bane.settings = { ...bane.settings, darkness: 0.05, fog: 0.1, fogColour: 'gul', music: '', surprises: 0, danger: 0 };
  bane.things.find((t) => t.type === 'portal').locked = true; // stengt mens apene gjemmer seg, så ingen går hjem ved et uhell
  bane.chapter = (quest) => new BeTheMonster(quest);
  return bane;
}

export class BeTheMonster {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, disguised: true, mercy: 0, time: 0, state: 'henter', caught: 0, round: 0, roared: 0 });
    if (game.wish) this.wish = wishFor(game.wish);
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    setAside(quest);
    openList('monsteret');
    this.curtains = new Curtains(bane, this.group);
    this.gate = new Gate(bane, this.group);
    this.gate.set(true);
    this.start = { ...bane.den, y: bane.den.y + 1, turn: 0 };
    game.sound.prepare('port', 'liv', 'alarm');
    this.prey = new Prey(this);
    this.tint = look.shared.uGrade.value;
  }

  get hello() { return 'You are the monster.\nFind the chimps!'; }

  get beast() {
    const turn = Math.max(1, this.round) - 1;
    const { wish } = this;
    if (!wish) return BEASTS[turn % BEASTS.length];
    return turn ? BEASTS.filter((b) => b.kind !== wish.kind)[(turn - 1) % (BEASTS.length - 1)] : wish;
  }

  get speed() { return this.beast.speed; }

  get left() { return this.prey.left.length; }

  // To korte linjer til klokka på håndleddet.
  get lines() {
    if (this.over > 0) return [`Round ${this.last.round}`, `${this.last.caught} caught`];
    if (this.state === 'jakt') return [`${this.left} left`, clock(Math.ceil(this.clock))];
    return ['They hide', this.state === 'teller' ? String(Math.ceil(this.wait)) : '...'];
  }

  // I stedet for liv står runden nederst på klokka.
  get below() { return `Round ${Math.max(1, this.round)}`; }

  get mood() {
    if (this.state !== 'jakt') return { tension: 0.25, hunted: false, heat: 0 };
    return { tension: this.clock < 25 ? 0.9 : 0.5, hunted: this.prey.left.some((a) => a.state === 'flykter' && a.seen), heat: Math.min(1, (this.round - 1) / 6 + (this.clock < 25 ? 0.4 : 0)) };
  }

  // En ny runde. Apene får noen sekunder til å gjemme seg mens porten er stengt.
  begin(round) {
    const { game } = this;
    this.round = round;
    this.plan = roundOf(round);
    Object.assign(this, { state: 'teller', wait: PREY.head, clock: this.plan.time + this.mercy, roared: 0, quiet: 0 });
    this.gate.set(true);
    game.relock(new Set());
    game.dress(this.beast.kind).catch((error) => console.warn(error));
    this.prey.begin(this.plan.chimps);
    game.cold = true;
    if ((round > 1 || this.wish) && !this.over) game.say(`Round ${round}\nYou are ${this.beast.name}.`, 4);
  }

  update(delta) {
    const { game } = this;
    this.time += delta;
    this.over = Math.max(0, (this.over ?? 0) - delta);
    this.roared = Math.max(0, this.roared - delta);
    this.tint.set(1.1, 0.96, 0.88); // slik ser et monster
    this.gate.update(delta);
    if (this.state === 'henter') this.fetch();
    if (this.state === 'teller') {
      const before = Math.ceil(this.wait);
      this.wait -= delta;
      if (Math.ceil(this.wait) < before && this.wait > 0 && this.wait < 4) game.flat('klikk', 0.5);
      if (this.wait <= 0) this.release();
    } else if (this.state === 'jakt') this.hunt(delta);
    else if (this.state === 'ferdig' && (this.wait -= delta) <= 0) this.goHome(this.round + 1);
    this.prey.update(delta);
    this.reach();
    this.curtains.update(delta, [game.head, ...this.prey.walkers], game.sound);
  }

  // Venter på apene. Kommer ikke alle fram, begynner vi med dem som er her.
  fetch() {
    const { game, prey } = this;
    if (prey.ready || (prey.here && (prey.fetched || this.time > WAITS))) { this.begin(1); return; }
    if (this.alone || prey.here || !(prey.fetched || this.time > 2 * WAITS)) return;
    this.alone = true;
    game.unlock();
    game.say('No chimps came.\nTry again later.', 6);
  }

  release() {
    const { game } = this;
    this.state = 'jakt';
    this.gate.set(false);
    game.unlock();
    game.sound.from('port', this.gate.mesh.position.toArray(), { level: 0.75, reach: 6 });
    game.shudder(0.6, 200);
    game.say(this.told ? 'Hunt!' : game.inVR ? 'Touch them!\nA to roar.' : 'Touch them!\nF to roar.', 4);
    this.told = true;
  }

  hunt(delta) {
    const { game } = this;
    const before = this.clock;
    this.clock -= delta;
    if (before > 20 && this.clock <= 20) { game.sound.once('alarm'); game.say('20 seconds!', 2); }
    if (this.clock <= 0) { this.lost(); return; }
    // Er det lenge siden du så noen, røper en av dem seg.
    this.quiet = this.prey.left.some((b) => b.seen) ? 0 : this.quiet + delta;
    if (this.quiet < QUIET) return;
    this.quiet = QUIET - HINTS;
    this.prey.giveAway(SHOWS);
  }

  lost() {
    const { game, round, caught } = this;
    this.last = { round, caught, better: caught > 0 && beat('monsteret', { caught, round }) };
    this.over = OVER;
    enter('monsteret', { caught, round });
    this.caught = 0;
    game.say(`${this.last.better ? 'New record!' : 'Time is up.'}\n${caught} ${caught === 1 ? 'chimp' : 'chimps'} caught`, 6);
    game.sound.once('horn');
    // Du får prøve den samme runden igjen, med litt bedre tid.
    this.mercy = Math.min(PREY.most, this.mercy + PREY.mercy);
    this.goHome(round);
  }

  // Bildet blir mørkt, og du står i rommet ditt igjen. sheathe kalles mens det er mørkt.
  goHome(round) {
    this.state = 'hjem';
    this.next = round;
    this.game.startTrip('hjem', { ...this.start, again: true });
  }

  sheathe() {
    if (!this.next || !this.game.trip?.moved) return;
    const round = this.next;
    this.next = null;
    this.begin(round);
  }

  // --- Det du kan gjøre ---

  // Brølet. Apene i nærheten skvetter, og et øyeblikk skinner de gjennom veggene.
  pressUse() {
    const { game, beast } = this;
    if (this.state !== 'jakt') return;
    if (this.roared > 0) { game.flat('klikk', 0.5); return; }
    this.roared = ROAR;
    game.flat('hyl2', 0.75, beast.pitch);
    game.shudder(0.9, 500);
    this.prey.roar(beast.roar, SHOWS);
  }

  // På skjermen har du ingen hender. Da holder monsteret armene fram foran seg, og strekker dem når en ape er nær.
  paws(hands) {
    const { game } = this;
    if (game.inVR) return hands;
    const { head, forward } = game;
    const flat = V(forward.x, 0, forward.z).normalize();
    this.grab = (this.grab ?? 0) + ((this.close ? 1 : 0) - (this.grab ?? 0)) * 0.12;
    const out = {};
    for (const [side, m] of [['L', 1], ['R', -1]]) {
      const sway = 0.02 * Math.sin(this.time * 1.7 + m);
      const position = head.clone().addScaledVector(flat, 0.4 + 0.22 * this.grab).add(V(flat.z * m * (0.27 - 0.1 * this.grab), -0.3 + sway + 0.12 * this.grab, -flat.x * m * (0.27 - 0.1 * this.grab)));
      out[side] = { position, direction: flat.clone().add(V(0, 0.25, 0)).normalize() };
    }
    return out;
  }

  // Har du tak i noen? En hånd på dem eller et langt skritt er nok.
  reach() {
    const { game } = this;
    const { head } = game;
    const hands = game.inVR ? Object.values(game.hands()) : [];
    this.close = false;
    if (this.state !== 'jakt') return;
    for (const b of this.prey.left) {
      const far = Math.hypot(b.x - head.x, b.z - head.z);
      if (far < 2.4 && b.seen) this.close = true;
      const touched = hands.some((h) => Math.hypot(h.position.x - b.x, h.position.z - b.z) < HAND && h.position.y < 1.9);
      if ((far < this.beast.reach || touched) && !this.bane.wallsBetween(head.x, head.z, b.x, b.z)) this.take(b);
    }
  }

  // Noen ble tatt, av deg eller av en på laget ditt. Nå jakter den sammen med dere.
  take(b, by = null) {
    const { game } = this;
    if (b.team || this.state !== 'jakt') return;
    this.prey.take(b);
    this.caught++;
    const { left } = this;
    const at = [b.x, 0.8, b.z];
    game.sound.from('gjennom', at, { level: 0.8, rate: 1.7, reach: 4 });
    game.sound.from('sjimp-klynk2', at, { level: 1.1, rate: 1.3, reach: 4 });
    if (!by) { game.sound.once('bit'); game.shudder(0.9, 160); }
    if (left) {
      this.clock += PREY.bonus;
      game.say(by ? `${by.name} got ${b.name}!\n${left} left` : this.joined ? `Got ${b.name}!\n${left} left` : `Got ${b.name}!\n${b.name} hunts with you.`, 2.4);
      this.joined = true;
      return;
    }
    this.state = 'ferdig';
    this.wait = 3.6;
    this.mercy = 0;
    beat('monsteret', { caught: this.caught, round: this.round });
    game.sound.once('liv');
    game.say('You got them all!', 2.6);
  }

  // Ingen kan ta deg her.
  lose() { return false; }

  reset() {}

  leave() {
    this.gone = true;
    if (this.caught) { beat('monsteret', { caught: this.caught, round: this.round }); enter('monsteret', { caught: this.caught, round: this.round }); }
    this.prey.dispose();
    this.curtains.dispose();
    giveBack(this.quest);
  }
}
