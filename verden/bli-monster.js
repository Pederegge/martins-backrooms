// Bli monsteret: apene gjemmer seg i gangene, og du er monsteret som leter. Ta på alle før tiden er ute.
// Hver runde er du et nytt monster, og det er flere aper som løper fortere. Tallene står i lett.js.
import * as THREE from 'three';
import * as look from './flater.js';
import { CELL, cellIndex } from './bane.js';
import { Chimp, loadApes } from './ape.js';
import { Curtains, Gate, centre, halls, shuffled } from './ganger.js';
import { PREY } from './lett.js';
import { beat, clock, giveBack, setAside } from './moduser.js';
import { Hunter, CHOICES } from '../monstre/jeger.js';

// Monstrene du er etter tur. speed er farten din, reach hvor langt unna du kan ta en ape, og roar hvor langt brølet når.
const BEASTS = [
  { kind: 'vanlig', name: 'the thin one', speed: 1.1, reach: 1.15, roar: 12, pitch: 1.05 },
  { kind: 'sag', name: 'the saw', speed: 1.3, reach: 1, roar: 11, pitch: 0.9 },
  { kind: 'stor', name: 'the big one', speed: 1.1, reach: 1.3, roar: 18, pitch: 0.7 },
  { kind: 'hornet', name: 'the horned', speed: 1.2, reach: 1.1, roar: 15, pitch: 0.6 },
];
const HAND = 0.5;        // så nær en ape må hånda di være
const ROAR = 11;         // sekunder før du kan brøle igjen
const SHOWS = 3;         // og så lenge skinner apene gjennom veggene etterpå
const NOTICE = 6.5;      // så nær må du være før en ape som ikke er skjult, legger på sprang
const JUMPY = 2.3;       // og så nær et forheng kan en ape miste nervene
const SHOWN = 20;        // aper lenger unna enn dette tegnes ikke, i meter
const NEAR = 3.2;        // er du så nær, løper den en ny vei hvis den er på vei mot deg
const PEEPS = [5, 11];   // sekunder mellom lydene fra en ape som gjemmer seg
const FLASH = 0.55;      // sekunder en ape bruker på å bli borte
const OVER = 9;          // sekunder resultatet står på hånda

const V = (...a) => new THREE.Vector3(...a);
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const between = ([a, b]) => a + Math.random() * (b - a);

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
  bane.chapter = (quest) => new BeTheMonster(quest);
  return bane;
}

export class BeTheMonster {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, disguised: true, apes: [], flashes: [], time: 0, state: 'henter', caught: 0, round: 0, roared: 0 });
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    setAside(quest);
    this.curtains = new Curtains(bane, this.group);
    this.gate = new Gate(bane, this.group);
    this.gate.set(true);
    // Den som finner veien for apene. Porten er stengt nå, så de går aldri inn i rommet ditt.
    this.guide = new Hunter(bane, CHOICES);
    this.places = [...bane.spots, ...bane.corners].map((p) => ({ ...p, at: centre(p), cell: cellIndex(p.x, p.y) }));
    this.start = { ...bane.den, y: bane.den.y + 1, turn: 0 };
    game.sound.prepare('sjimp-klynk', 'sjimp-klynk2', 'sjimp-skrik', 'sjimp-skrik2', 'gjennom', 'port', 'steg', 'liv', 'alarm');
    this.tint = look.shared.uGrade.value;
    loadApes().then((file) => { if (!this.gone) { this.file = file; this.begin(1); } }).catch((error) => { console.error(error); game.onTrouble(error); });
  }

  get hello() { return 'You are the monster.\nFind the chimps!'; }

  get beast() { return BEASTS[(Math.max(1, this.round) - 1) % BEASTS.length]; }

  get speed() { return this.beast.speed; }

  get left() { return this.apes.filter((a) => a.state !== 'tatt').length; }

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
    return { tension: this.clock < 25 ? 0.9 : 0.5, hunted: this.apes.some((a) => a.state === 'flykter' && a.seen), heat: Math.min(1, (this.round - 1) / 6 + (this.clock < 25 ? 0.4 : 0)) };
  }

  // En ny runde. Apene får noen sekunder til å gjemme seg mens porten er stengt.
  begin(round) {
    const { game } = this;
    this.round = round;
    this.plan = roundOf(round);
    Object.assign(this, { state: 'teller', wait: PREY.head, clock: this.plan.time, roared: 0 });
    this.gate.set(true);
    game.dress(this.beast.kind).catch((error) => console.warn(error));
    while (this.apes.length < this.plan.chimps) this.apes.push(this.newApe());
    while (this.apes.length > this.plan.chimps) this.drop(this.apes.pop());
    const free = shuffled(this.places);
    // De fleste er bak forheng i starten. Senere er flere ute i krokene, der de løper så snart de ser deg.
    free.sort((a, b) => ('side' in b) - ('side' in a));
    const hidden = Math.ceil(this.plan.chimps * 0.6);
    const taken = [...free.slice(0, hidden), ...shuffled(free.slice(hidden)).slice(0, this.plan.chimps - hidden)];
    this.apes.forEach((a, i) => this.settle(a, taken[i % taken.length]));
    game.cold = true;
    if (round > 1) game.say(`Round ${round}\nYou are ${this.beast.name}.`, 4);
  }

  newApe() {
    const chimp = new Chimp(this.file, this.game.figureLight, this.group, { x: 0, z: 0, heading: 0, whole: true });
    const a = { chimp, state: 'gjemt', offset: Math.random() * 9 };
    chimp.onStep = (at) => { if (a.state === 'flykter' && at.distanceTo(this.game.head) < SHOWN) this.game.sound.from('steg', at.toArray(), { level: 0.4, rate: 1.6, reach: 3 }); };
    return a;
  }

  drop({ chimp }) {
    chimp.root.removeFromParent();
    chimp.dispose();
  }

  // Apen er framme på gjemmestedet.
  settle(a, place) {
    const { chimp } = a;
    Object.assign(a, { place, state: 'gjemt', peep: between(PEEPS), notice: 0, nerve: Math.random() < Math.min(0.7, 0.15 + 0.12 * this.round) ? JUMPY : 0, shown: 0, breath: PREY.breath, behind: 'side' in place });
    Object.assign(chimp, { x: place.at.x, z: place.at.z, pace: 0 });
    chimp.root.scale.setScalar(1);
    // Bak forhenget ser den ut mot deg. I en krok står den med ansiktet inn mot veggen.
    chimp.heading = a.behind ? [Math.PI, Math.PI / 2, 0, -Math.PI / 2][place.side] : Math.random() * 2 * Math.PI;
    for (const arm of chimp.own) arm.foot = null;
    chimp.place();
  }

  update(delta) {
    const { game } = this;
    this.time += delta;
    this.over = Math.max(0, (this.over ?? 0) - delta);
    this.roared = Math.max(0, this.roared - delta);
    this.tint.set(1.1, 0.96, 0.88); // slik ser et monster
    this.gate.update(delta);
    if (this.state === 'teller') {
      const before = Math.ceil(this.wait);
      this.wait -= delta;
      if (Math.ceil(this.wait) < before && this.wait > 0 && this.wait < 4) game.flat('klikk', 0.5);
      if (this.wait <= 0) this.release();
    } else if (this.state === 'jakt') this.hunt(delta);
    else if (this.state === 'ferdig' && (this.wait -= delta) <= 0) this.goHome(this.round + 1);
    this.move(delta);
    this.shine(delta);
  }

  release() {
    const { game } = this;
    this.state = 'jakt';
    this.gate.set(false);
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
    if (this.clock > 0) return;
    this.lost();
  }

  lost() {
    const { game, round, caught } = this;
    this.last = { round, caught, better: beat('monsteret', { caught, round }) };
    this.over = OVER;
    this.caught = 0;
    game.say(`${this.last.better ? 'New record!' : 'Time is up.'}\n${caught} ${caught === 1 ? 'chimp' : 'chimps'} caught`, 6);
    game.sound.once('horn');
    this.goHome(1);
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
    for (const a of this.apes) {
      const far = Math.hypot(a.chimp.x - game.head.x, a.chimp.z - game.head.z);
      if (a.state === 'tatt' || (far > beast.roar && this.left > 1)) continue; // den siste hører deg overalt
      a.shown = SHOWS;
      a.peep = 0.35 + 0.05 * far + 0.4 * Math.random();
    }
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

  // --- Apene ---

  // Er det fri sikt mellom deg og apen? Et forheng som er for, skjuler den.
  spots(a) {
    const { head } = this.game;
    const { chimp, place } = a;
    const cloth = this.curtains.at(chimp.x, chimp.z);
    if (cloth && cloth.open < 0.35 && this.curtains.at(head.x, head.z) !== cloth && place.cell === cellIndex(cloth.x, cloth.y)) return false;
    return !this.bane.wallsBetween(head.x, head.z, chimp.x, chimp.z);
  }

  move(delta) {
    const { game, curtains } = this;
    const { head } = game;
    const hands = game.inVR ? Object.values(game.hands()) : [];
    this.close = false;
    for (const c of curtains.list) c.shiver = 0;
    const walkers = [head];
    for (const a of this.apes) {
      const { chimp } = a;
      if (a.state === 'tatt') continue;
      const far = Math.hypot(chimp.x - head.x, chimp.z - head.z);
      a.look = (a.look ?? Math.random() * 0.1) - delta;
      if (a.look <= 0) {
        a.look = 0.1;
        a.seen = far < SHOWN && this.spots(a);
        // Litt slingringsmonn, så den er tegnet før den kommer rundt hjørnet.
        const side = (dx, dz) => !this.bane.wallsBetween(head.x, head.z, chimp.x + dx, chimp.z + dz);
        a.drawn = far < SHOWN && (a.seen || far < 4 || side(0.8, 0) || side(-0.8, 0) || side(0, 0.8) || side(0, -0.8));
      }
      if (a.state === 'flykter') { this.flee(delta, a, far); walkers.push(chimp); } else if (this.state === 'jakt') this.sit(delta, a, far);
      this.draw(delta, a, far);
      if (this.state !== 'jakt') continue;
      if (far < 2.4 && a.seen) this.close = true;
      const touched = hands.some((h) => Math.hypot(h.position.x - chimp.x, h.position.z - chimp.z) < HAND && h.position.y < 1.9);
      if ((far < this.beast.reach || touched) && !this.bane.wallsBetween(head.x, head.z, chimp.x, chimp.z)) this.take(a);
    }
    curtains.update(delta, walkers, game.sound);
  }

  // Den sitter stille, men helt stille klarer den ikke å være.
  sit(delta, a, far) {
    const { game } = this;
    const { chimp } = a;
    a.peep -= delta;
    if (a.peep <= 0) {
      a.peep = between(PEEPS) * (this.left > 1 ? 1 : 0.5);
      if (far < SHOWN) game.sound.from(Math.random() < 0.5 ? 'sjimp-klynk' : 'sjimp-klynk2', [chimp.x, 0.9, chimp.z], { level: 1.2, rate: 1.05 + 0.15 * Math.random(), reach: 3.5 });
    }
    if (a.behind && far < 6) {
      const cloth = this.curtains.at(chimp.x, chimp.z);
      if (cloth) cloth.shiver = 0.012 * (1 + Math.sin(this.time * 19 + a.offset)) * (1 - far / 6);
      if (a.nerve && far < a.nerve) this.bolt(a);
      return;
    }
    // Ute i en krok ser den deg komme.
    a.notice = a.seen && far < NOTICE ? a.notice + delta : Math.max(0, a.notice - delta);
    if (a.notice > 0.55) this.bolt(a);
  }

  // Den legger på sprang.
  bolt(a) {
    const { game } = this;
    a.state = 'flykter';
    a.behind = false;
    game.sound.from(Math.random() < 0.5 ? 'sjimp-skrik' : 'sjimp-skrik2', [a.chimp.x, 1, a.chimp.z], { level: 1.1, rate: 1.1, reach: 5 });
    this.choose(a);
  }

  // Et nytt gjemmested: langt fra deg, og et den kan nå før du er der.
  choose(a) {
    const { guide } = this;
    const { head } = this.game;
    const cell = (x, z) => [Math.floor(x / CELL), Math.floor(z / CELL)];
    const yours = guide.distances(...cell(head.x, head.z));
    const mine = guide.distances(...cell(a.chimp.x, a.chimp.z));
    const taken = new Set(this.apes.filter((o) => o !== a && o.state !== 'tatt').map((o) => o.place.cell));
    let best = null;
    for (const p of this.places) {
      if (taken.has(p.cell) || mine[p.cell] < 3) continue;
      const lead = yours[p.cell] < 0 ? 20 : yours[p.cell] - mine[p.cell];
      const score = Math.min(12, yours[p.cell] < 0 ? 12 : yours[p.cell]) + 2 * Math.min(3, lead) - 0.3 * mine[p.cell] + 3 * Math.random();
      if (!best || score > best.score) best = { p, score };
    }
    if (best) a.place = best.p;
    a.step = null;
    a.think = 0;
    a.again = 1.2;
  }

  flee(delta, a, far) {
    const { guide } = this;
    const { head } = this.game;
    const { chimp } = a;
    a.breath -= delta;
    a.again -= delta;
    a.think -= delta;
    if (a.think <= 0 || !a.step || Math.hypot(a.step.x - chimp.x, a.step.z - chimp.z) < 0.06) {
      a.think = 0.15;
      Object.assign(guide, { x: chimp.x, z: chimp.z });
      a.step = guide.next(a.place.at) ?? a.place.at;
    }
    let [dx, dz] = [a.step.x - chimp.x, a.step.z - chimp.z];
    const gap = Math.hypot(dx, dz) || 1;
    // Er den på vei rett mot deg, snur den.
    if (far < NEAR && a.again <= 0 && (dx * (head.x - chimp.x) + dz * (head.z - chimp.z)) / (gap * far) > 0.3) this.choose(a);
    const tired = THREE.MathUtils.smoothstep(-a.breath, -0.5, 0.5);
    const go = Math.min(gap, (this.plan.run + (PREY.tired - this.plan.run) * tired) * delta);
    chimp.x += (dx / gap) * go;
    chimp.z += (dz / gap) * go;
    chimp.heading += wrap(Math.atan2(dx, dz) - chimp.heading) * Math.min(1, delta * 9);
    if (a.breath < 0 && far < 9 && (a.pant = (a.pant ?? 0) - delta) <= 0) { a.pant = 2.2; this.game.sound.from('pesing', [chimp.x, 0.9, chimp.z], { level: 0.7, rate: 1.2, reach: 3 }); }
    if (Math.hypot(a.place.at.x - chimp.x, a.place.at.z - chimp.z) < 0.12) this.settle(a, a.place);
  }

  draw(delta, a, far) {
    const { chimp } = a;
    const { uFront, uAura, uTorch } = chimp.figure.uniforms;
    uTorch.value = 0.55 * Math.max(0, 1 - far / 9); // et monster ser godt i mørket
    a.shown = Math.max(0, a.shown - delta);
    const glow = Math.min(1, a.shown / 0.8);
    uFront.value = glow > 0 ? 1 : 0;
    uAura.value.set(0.5, 0.2, 0.03).multiplyScalar(glow);
    chimp.root.visible = a.drawn || glow > 0;
    if (!chimp.root.visible) { chimp.place(); return; }
    const { head } = this.game;
    if (a.state === 'flykter') { chimp.update(delta, head, { moving: true, mood: 'horror' }); return; }
    // Hendene foran øynene. Av og til kikker den mellom fingrene.
    const peek = Math.sin(this.time * 0.8 + a.offset) > 0.55 || (a.seen && far < NOTICE) ? 0.13 : 0;
    const shake = 0.008 * Math.sin(this.time * 31 + a.offset);
    chimp.update(delta, head, { look: a.seen ? head : null, mood: a.seen ? 'horror' : 'scared', hands: { L: chimp.spot(0.085 + peek * 0.6 + shake, 0.78 - peek * 1.6, 0.3), R: chimp.spot(-0.085 - peek * 0.6 + shake, 0.78 - peek * 1.6, 0.3) } });
  }

  // Du fikk tak i den, og den blir borte i et lite lysglimt.
  take(a) {
    const { game } = this;
    const { chimp } = a;
    a.state = 'tatt';
    this.caught++;
    const left = this.left;
    const at = V(chimp.x, 0.8, chimp.z);
    const halo = look.billboards([{ place: [at.x, at.y, at.z, 0], size: [2, 2], tint: [2.4, 1.9, 1, 0] }], look.halo());
    this.group.add(halo);
    this.flashes.push({ a, halo, age: 0 });
    game.spark(at, 34);
    game.sound.from('gjennom', at.toArray(), { level: 0.8, rate: 1.7, reach: 4 });
    game.sound.from('sjimp-klynk2', at.toArray(), { level: 1.1, rate: 1.3, reach: 4 });
    game.sound.once('bit');
    game.shudder(0.9, 160);
    if (left) {
      this.clock += PREY.bonus;
      game.say(`Got one!\n${left} left`, 1.8);
      return;
    }
    this.state = 'ferdig';
    this.wait = 2.6;
    beat('monsteret', { caught: this.caught, round: this.round });
    game.sound.once('liv');
    game.say('You got them all!', 2.6);
  }

  shine(delta) {
    for (const f of [...this.flashes]) {
      f.age += delta / FLASH;
      const t = Math.min(1, f.age);
      const { root } = f.a.chimp;
      root.scale.set(1 - t, 1 + 0.4 * t, 1 - t);
      f.a.chimp.figure.uniforms.uAura.value.set(1.6, 1.2, 0.6).multiplyScalar(t);
      f.halo.visible = t < 0.7;
      if (t < 1) continue;
      root.visible = false;
      f.halo.removeFromParent();
      this.flashes.splice(this.flashes.indexOf(f), 1);
    }
  }

  // Ingen kan ta deg her.
  lose() { return false; }

  reset() {}

  leave() {
    this.gone = true;
    if (this.caught) beat('monsteret', { caught: this.caught, round: this.round });
    for (const a of this.apes) this.drop(a);
    this.curtains.dispose();
    giveBack(this.quest);
  }
}
