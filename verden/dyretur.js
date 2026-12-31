// Dyret på tur. Har du vært borte noen dager, har dyret gått ut i jungelen for å lete etter frukt. Ved leiren står det en lapp, og derfra går det poter og rester av frukt.
// Du følger dem og finner dyret der det sitter og spiser. Det blir overlykkelig, og har med noe til seg selv som ikke kan kjøpes. Stedet er et nytt hver gang.
// Det er aldri borte for godt: leter du ikke, kommer det hjem av seg selv. Når det går ut, og hva som huskes, står i dyret.js.
import * as THREE from 'three';
import { petAway, petFound, nameOfPet } from './dyret.js';
import { petThing } from './dyrepynt.js';
import { PETWEAR } from './dyrevarer.js';
import { Dots, PIC, Props, SHAPES, pulse } from './oppdragjungelbygg.js';
import { Favours } from './oppdragjungel.js';
import { gift, owns, play } from './oppgaver.js';
import { CLOTH, FRUIT, Pile } from './ruinlys.js';
import { sign } from './skilt.js';
import { clamp, gap, smooth } from './smaatt.js';

const { sin, cos, min, max, hypot, atan2, PI } = Math;
// Hit går det en vei på bakken fra leiren. Gaven hører til stedet.
export const TRIPS = [
  { x: 66, z: 57, at: 'by the lagoon', gift: 'pet-shells' },
  { x: 110, z: 118, at: 'in the mushroom forest', gift: 'pet-mushroom' },
  { x: 36, z: 104, at: 'at the temple', gift: 'pet-leaves' },
  { x: 34, z: 78, at: 'in the village', gift: 'pet-coconut' },
];
const NOTE = { x: 77, z: 82.4 };  // foran deg når du kommer til leiren
const [PACE, WIDE] = [0.5, 0.085]; // meter mellom hvert spor, og hvor langt til siden
const [SEEN, SHOWS] = [15, 30];   // så langt unna synes sporene, og så nær stedet er dyret framme
const FINDS = 4.6;                // så nær må du komme før det ser deg
const EVERY = 6.5;                // meter mellom hver frukt det har smakt på
const PATIENCE = 18;              // sekunder du får lete selv før ildfluene hjelper
const OPENS = 2.6;                // sekunder gaven står før den åpner seg selv, om du ikke tar i den
const PARTY = [[1, 0.35, 0.6], [1, 0.78, 0.2], [0.35, 0.8, 1], [0.6, 1, 0.35]];

// Lappen er klemt fast på en bambuspinne med et blad, og det ligger noen steiner rundt foten.
function stake() {
  const p = new Pile();
  p.rod([0, -0.1, 0], [0.02, 1.16, -0.03], 0.021, [2.2, 1.9, 0.9], 8);
  for (const y of [0.3, 0.68, 1.04]) p.rod([0.004 + y * 0.013, y - 0.007, -y * 0.026], [0.004 + y * 0.013, y + 0.007, -y * 0.026], 0.026, [1.4, 1.1, 0.5], 8);
  p.rod([-0.27, 1.06, -0.005], [0.30, 1.075, -0.005], 0.013, [2.0, 1.6, 0.8], 7);
  for (let i = 0; i < 4; i++) p.rod([-0.012, 1.045 + 0.012 * i, 0.012], [0.046, 1.052 + 0.012 * i, 0.012], 0.0045, [0.8, 1, 0.5], 4);
  for (const [a, s] of [[0.5, 0.2], [-0.7, 0.17]]) p.as(CLOTH).quad([0.02, 1.14, -0.03], [0.02 + s * cos(a) - 0.05, 1.18 + s * 0.6, -0.02], [0.02 + 1.7 * s * Math.sign(a), 1.17 + s * 0.4, 0.02], [0.02 + s * 0.7 * Math.sign(a), 1.10, 0], [0.5, 1.7, 0.4]);
  for (let i = 0; i < 6; i++) { const a = i * 1.1; p.add(new THREE.IcosahedronGeometry(0.055 + 0.018 * (i % 3), 1), new THREE.Matrix4().makeScale(1.2, 0.75, 1).setPosition(0.12 * sin(a), 0.02, 0.12 * cos(a)), [1.2, 1.15, 1.05], 0.4); }
  return p;
}
// Det dyret la igjen: et bananskall, en skrott og et par bær.
function scraps(kind) {
  const p = new Pile(), f = p.as(FRUIT);
  if (kind === 0) {
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4, [x, z] = [sin(a), cos(a)]; f.quad([0, 0.10, 0], [x * 0.09 - z * 0.03, 0.07, z * 0.09 + x * 0.03], [x * 0.20, 0.008, z * 0.20], [x * 0.09 + z * 0.03, 0.07, z * 0.09 - x * 0.03], i % 2 ? [3.4, 2.7, 0.5] : [3.0, 2.2, 0.4]); f.quad([0, 0.094, 0], [x * 0.09 + z * 0.03, 0.064, z * 0.09 - x * 0.03], [x * 0.20, 0.004, z * 0.20], [x * 0.09 - z * 0.03, 0.064, z * 0.09 + x * 0.03], [3.4, 3.2, 2.2]); }
    f.rod([0, 0.09, 0], [0.012, 0.15, 0], 0.011, [1.2, 0.8, 0.3], 6);
  } else if (kind === 1) {
    f.add(new THREE.LatheGeometry([[0.001, 0], [0.045, 0.004], [0.052, 0.02], [0.024, 0.05], [0.022, 0.075], [0.046, 0.108], [0.034, 0.122], [0.001, 0.118]].map(([r, y]) => new THREE.Vector2(r, y)), 14).rotateZ(1.2), new THREE.Matrix4().makeTranslation(0.05, 0.045, 0), [3.3, 2.9, 1.9], 0.3);
    for (const x of [-0.052, 0.047]) f.add(new THREE.SphereGeometry(0.047, 12, 6).scale(0.4, 1, 1), new THREE.Matrix4().makeTranslation(x + 0.0, 0.05, 0), [3, 0.45, 0.4], 0.3);
    f.rod([0.055, 0.055, 0], [0.11, 0.085, 0.01], 0.006, [0.6, 0.4, 0.2], 5);
  } else for (let i = 0; i < 6; i++) f.add(new THREE.IcosahedronGeometry(0.026, 1), new THREE.Matrix4().makeTranslation(0.09 * sin(i * 2.4) * (0.4 + 0.12 * i), 0.022, 0.09 * cos(i * 2.4) * (0.4 + 0.12 * i)), i % 3 ? [2.9, 0.4, 0.9] : [1.3, 0.5, 2.8], 0.3);
  return p;
}
// Tingen i gaven, i samme stoff som resten.
function prize(id) {
  const p = new Pile(), g = petThing(id), c = g?.attributes.color;
  if (c) p.as(CLOTH).add(g, new THREE.Matrix4().makeScale(1.7, 1.7, 1.7), Array.from({ length: c.count }, (_, i) => [c.getX(i), c.getY(i), c.getZ(i)].map((v) => v * 3)).flat(), 0.3);
  return p;
}

export class PetTrip {
  constructor(chapter) { Object.assign(this, { chapter, game: chapter.game, bane: chapter.bane, state: null, time: 0, idle: 0, at: 0 }); }

  get name() { return nameOfPet(this.trip.kind); }
  floor(x, z, h) { return this.bane.floorFor(x, z, h + 0.9); }

  // Lager lappen og sporene. Er alle stedene besøkt, er det bare å gå runden igjen.
  begin(trip) {
    const { chapter, game } = this;
    const { ways } = chapter.tag;
    Object.assign(this, { trip, state: 'spor', idle: 0, at: 0, quiet: 0, read: false, group: new THREE.Group() });
    chapter.group.add(this.group);
    const from = { ...NOTE, h: this.floor(NOTE.x, NOTE.z, 2) };
    const fresh = TRIPS.filter((t) => !owns(t.gift));
    const order = trip.kind === 'klone' || !fresh.length ? TRIPS.map((_, i) => TRIPS[(trip.n + i) % TRIPS.length]) : fresh;
    let way = [];
    for (const t of order) { // har noen bygget midt i veien, tar vi det neste
      const found = ways.find(from, { x: t.x, z: t.z, h: this.floor(t.x, t.z, 3) }, null, (l) => l.how === 'go').map(({ to }) => to);
      if (found.length > way.length) { way = found; this.place = t; }
      if (found.length && gap(found.at(-1), t) < 3) break;
    }
    if (way.length < 2) { petFound(); this.end(); return; } // da var det visst hjemme likevel
    // Myke svinger, så det ser ut som noen har gått der, og ikke en linje fra punkt til punkt.
    const line = new THREE.CatmullRomCurve3([from, ...way.filter((n, i) => i === way.length - 1 || gap(n, from) > 1.2)].map((n) => new THREE.Vector3(n.x, n.h, n.z)), false, 'centripetal');
    const long = line.getLength(), many = Math.floor((long - 1) / PACE);
    const spots = line.getSpacedPoints(many);
    this.prints = spots.slice(1).map((p, i) => {
      const a = atan2(p.x - spots[i].x, p.z - spots[i].z), s = i % 2 ? 1 : -1;
      const [x, z] = [p.x + cos(a) * WIDE * s, p.z - sin(a) * WIDE * s];
      return { x, z, y: this.floor(x, z, p.y) + 0.035, turn: a + PI + 0.12 * s };
    });
    const last = this.prints.at(-1);
    this.goal = { x: last.x, z: last.z, h: last.y - 0.035, heading: this.prints.at(-2).turn };
    this.props = new Props(this.group, this.bane.scenery.mats.wood);
    this.dots = new Dots(this.group);
    const { props } = this;
    const face = atan2(game.head.x - from.x, game.head.z - from.z);
    const yaw = gap(game.head, from) < 12 ? face : 0;
    props.put(props.add(stake()), { x: from.x, y: from.h, z: from.z }, { yaw });
    this.note = sign(['Gone to', 'find fruit!'], { kind: 'papir', wide: 0.56, high: 0.42, board: '#f6e7c2', ink: '#5a3216', bright: 0.95 });
    this.note.position.set(from.x + 0.03 * sin(yaw), from.h + 0.86, from.z + 0.03 * cos(yaw));
    this.note.rotation.y = yaw;
    this.group.add(this.note);
    this.from = { ...from, yaw };
    for (let d = EVERY * 0.6, i = 0; d < long - 3; d += EVERY, i++) {
      const p = this.prints[min(this.prints.length - 1, Math.floor(d / PACE))], s = i % 2 ? 1 : -1, a = p.turn;
      const [x, z] = [p.x + cos(a) * 0.3 * s, p.z - sin(a) * 0.3 * s];
      props.put(props.add(scraps(i % 3)), { x, y: this.floor(x, z, p.y), z }, { yaw: i * 2.1, size: 1.15 });
    }
    // Festmåltidet der det sitter.
    [2, 0, 1, 2].forEach((k, i) => { const a = this.goal.heading + 0.7 + i * 1.25; const [x, z] = [this.goal.x + 0.55 * sin(a), this.goal.z + 0.55 * cos(a)]; props.put(props.add(scraps(k)), { x, y: this.floor(x, z, this.goal.h), z }, { yaw: i, size: 1.25 }); });
    this.snack = props.add(SHAPES.fruit(0));
    this.tip = null;
  }

  // Rydder bort alt.
  end() {
    if (this.chapter.pets) this.chapter.pets.waits = null;
    this.props?.dispose();
    this.dots?.dispose();
    if (this.note) { this.note.geometry.dispose(); this.note.material.map.dispose(); this.note.material.dispose(); }
    this.group?.removeFromParent();
    Object.assign(this, { group: null, props: null, dots: null, note: null, state: null });
  }

  // Gaven er gitt når du har funnet det, også om du går før den er åpnet.
  give() {
    if (this.given !== undefined) return;
    this.given = this.wins ? gift(this.place.gift) : false;
  }

  dispose() { if (this.state === 'funnet') this.give(); this.end(); }

  update(delta) {
    const { chapter, game } = this;
    if (!this.state) { const trip = petAway(); if (!trip || game.trip) return; this.begin(trip); if (!this.state) return; }
    this.time += delta;
    const { dots, props } = this;
    const { head } = game;
    dots.begin();
    const busy = chapter.favours?.busy;
    if (this.state === 'spor' && !petAway()) { this.end(); return; } // du valgte det på toppen i stedet
    if (this.state === 'spor') this.search(delta, busy || Boolean(chapter.favours?.active)); else this.meet(delta);
    if (!this.state) return;
    dots.end();
    props.update(head);
    this.note.visible = gap(head, this.from) < SHOWS;
  }

  search(delta, busy) {
    const { chapter: { pets }, game, dots, prints, goal, from, time } = this;
    const { head } = game;
    // Hvor langt du er kommet på sporet.
    let near = this.at;
    for (let i = this.at; i < min(prints.length, this.at + 24); i++) if (gap(prints[i], head) < 2.6) near = i;
    if (near > this.at) { this.at = near; this.idle = 0; } else this.idle += delta;
    // Potene, og et svakt lys som løper bortover dem mot dyret.
    const lead = (time * 7) % 34 + this.at - 4;
    for (let i = 0; i < prints.length; i++) {
      const p = prints[i], far = gap(p, head);
      if (far > SEEN) continue;
      const alpha = clamp((SEEN - far) / 5, 0, 1);
      dots.dot(p.x, p.y, p.z, 0.21, PIC.print, { alpha: 0.95 * alpha, lies: 2, turn: p.turn });
      const wave = max(0, 1 - Math.abs(i - lead) / 5);
      if (wave > 0 && i % 2) dots.glow(p.x, p.y + 0.26 + 0.06 * sin(time * 3 + i), p.z, 0.3, [1, 0.74, 0.32], 0.75 * wave * alpha);
    }
    // En pote på lappen, nede i hjørnet som en underskrift.
    if (gap(head, from) < 9) { const { yaw } = from; dots.dot(from.x + 0.215 * cos(yaw) + 0.13 * sin(yaw), from.h + 0.705, from.z - 0.215 * sin(yaw) + 0.13 * cos(yaw), 0.1, PIC.print, { lies: 1, turn: yaw, tint: [0.62, 0.34, 0.16] }); }
    if (busy) return;
    this.quiet += delta;
    if (!this.read && this.quiet > 3 && !game.note?.visible) {
      this.read = true;
      game.say(gap(head, from) < 12 ? `${this.name} left a note!\nFollow the paw prints.` : `${this.name} left a note\nat the camp!`, 5);
      if (gap(head, from) < 12) game.sound?.from('blader', [from.x, from.h + 0.9, from.z], { level: 0.6, reach: 4 });
    }
    if (this.idle > PATIENCE && this.quiet > PATIENCE) { const p = prints[min(prints.length - 1, this.at + 12)]; Favours.prototype.guide.call(this, { x: p.x, y: p.y + 0.5, z: p.z }); }
    // Der sitter det og spiser. Det ser ikke opp før du er nær.
    const far = gap(goal, head);
    if (far < SHOWS && !pets.waits) pets.waits = { x: goal.x, z: goal.z, ground: goal.h, heading: goal.heading, how: { pose: 'eat', happy: 1 } };
    if (far > SHOWS + 6 && pets.waits) pets.waits = null;
    const pet = pets.waits && pets.pet;
    if (!pet) return;
    const [, ahead] = pet.own.crown;
    const bite = pet.spot(0, 0.07, (ahead + 0.16) * pet.size);
    this.props.put(this.snack, bite, { yaw: 1, roll: 0.3 * sin(time * 7), size: 0.55 });
    for (let i = 0; i < 3; i++) { const t = (time * 1.1 + i / 3) % 1, a = i * 2.1 + Math.floor(time * 1.1) * 1.3; dots.dot(bite.x + sin(a) * 0.22 * t, bite.y + 0.5 * t * (1 - t), bite.z + cos(a) * 0.22 * t, 0.035, PIC.crumb, { tint: [1, 0.5, 0.3], alpha: 1 - t, turn: a }); }
    if (far < FINDS && Math.abs(head.y - goal.h) < 3.2) this.found(pet);
  }

  found(pet) {
    const { game, chapter: { pets }, place, trip } = this;
    Object.assign(this, { state: 'funnet', since: 0, wins: trip.kind !== 'klone' && !owns(place.gift), given: undefined, box: null });
    pets.waits = null;
    petFound();
    this.props.hide(this.snack);
    pet.trail = [];
    pet.mood = 1;
    pet.jump();
    pet.loved();
    game.sound?.once('jubel');
    if (trip.kind === 'katt') game.sound?.from('katt-mjau', [pet.x, pet.ground + 0.3, pet.z], { level: 0.9, reach: 5 });
    game.shudder?.(0.6, 160);
    game.say(`You found ${this.name}\n${place.at}!`, 3.5);
    play('dyretur', game.head);
    this.things = this.wins ? [SHAPES.gift(), SHAPES.lid(), prize(place.gift)].map((p) => this.props.add(p)) : null;
  }

  // Det løper bort til deg, spretter rundt og setter fra seg gaven.
  meet(delta) {
    const { game, dots, props, things, time, chapter } = this;
    const { head } = game;
    const pet = chapter.pets?.pet;
    const t = (this.since += delta);
    if (!pet) { this.give(); this.end(); return; }
    pet.mood = 1;
    if (t < 4 && Math.floor(t / 0.62) !== Math.floor((t - delta) / 0.62)) { pet.jump(); if (Math.floor(t / 0.62) % 2) pet.loved(); }
    if (!this.box) {
      if (t < 2.4 || (gap(pet, head) > 2.4 && t < 8)) return;
      if (!this.wins) { this.share(pet); return; }
      // Midt mellom dere, der det er plass.
      const a = atan2(head.x - pet.x, head.z - pet.z), d = clamp(gap(pet, head) * 0.5, 0.45, 0.9);
      const [x, z] = [pet.x + sin(a) * d + cos(a) * 0.3, pet.z + cos(a) * d - sin(a) * 0.3];
      this.box = { x, z, h: this.floor(x, z, pet.ground), yaw: a, at: time };
      game.sound?.once('nokkel');
      game.say(`${this.name} has a gift!`, 2.5);
    }
    const { box } = this;
    const u = time - box.at;
    if (!this.opened) {
      const rise = min(1, u * 1.8), hop = 0.3 * Math.abs(sin(rise * PI)) + 0.012 * pulse(time, 5);
      props.put(things[0], { x: box.x, y: box.h + hop, z: box.z }, { yaw: box.yaw, size: 0.8 * rise });
      props.put(things[1], { x: box.x, y: box.h + 0.208 * rise + hop + 0.012 * pulse(time, 7), z: box.z }, { yaw: box.yaw, size: 0.8 * rise });
      dots.glow(box.x, box.h + 0.25, box.z, 1.2, [1, 0.75, 0.35], 0.4 + 0.15 * pulse(time, 3));
      const touched = u > 0.7 && Favours.prototype.hand.call(this, { x: box.x, y: box.h + 0.25, z: box.z }, 0.3);
      if (touched || u > OPENS) {
        this.opened = time;
        this.give(); // dyret får den på med en gang
        game.sound?.once('jubel');
        game.shudder?.(0.8, 200);
        pet.jump();
        pet.loved();
        game.say(`${petName(this.place.gift)}!\nFrom ${this.place.at.replace(/^\w+ /, '')}.`, 5);
      }
      return;
    }
    const o = time - this.opened, out = min(1, o * 1.6), gone = smooth(3.2, 2.6, o);
    props.put(things[0], { x: box.x, y: box.h, z: box.z }, { yaw: box.yaw, size: 0.8 * gone + 0.001 });
    props.put(things[1], { x: box.x - 0.6 * sin(box.yaw) * out, y: max(box.h + 0.02, box.h + 0.21 + 2.4 * o - 4.4 * o * o), z: box.z - 0.6 * cos(box.yaw) * out }, { yaw: box.yaw + 2 * min(1, o * 1.4), pitch: 2 * PI * min(1, o * 1.4), size: 0.8 * gone + 0.001 });
    const lift = smooth(0.1, 0.9, o);
    props.put(things[2], { x: box.x, y: box.h + 0.12 + 0.55 * lift + 0.02 * sin(o * 5), z: box.z }, { yaw: box.yaw + o * 2.2, size: (0.4 + 1.2 * lift) * gone + 0.001 });
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4, wide = (0.25 + 0.09 * (i % 9)) * (1 - Math.exp(-2.5 * o)) * 1.5;
      dots.dot(box.x + cos(a) * wide, max(box.h + 0.02, box.h + 0.3 + (1.7 + 0.22 * (i % 6)) * o - 1.35 * o * o), box.z + sin(a) * wide, 0.07, PIC.bit, { tint: PARTY[i % 4], alpha: clamp((2.6 - o) * 3, 0, 1), turn: o * (3 + i % 5) + i });
    }
    dots.glow(box.x, box.h + 0.4, box.z, 1.5, [1, 0.8, 0.4], 0.8 * smooth(3, 0.2, o));
    if (o > 3.3) this.end();
  }

  // Har det alt gitt deg alt det kan finne, har det spart en frukt, og den spiser dere sammen.
  share(pet) {
    const { game, chapter } = this;
    game.say(`${this.name} saved you a fruit!\nShare it.`, 4);
    chapter.food?.hold(pet.spot(0, 0.3, 0.3));
    this.end();
  }
}
const petName = (id) => PETWEAR.find((g) => g.id === id)?.name ?? 'A gift';
