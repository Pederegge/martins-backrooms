// De seks første oppdragene i den store jungelen: suppa som ikke må bli kald, kronen som ble stjålet, drikken til legen, perlene på bunnen, melodien på soppene og ildskålene ved tempelet.
import { PIC, SHAPES, SIGNS, pulse } from './oppdragjungelbygg.js';
import { Favour } from './oppdragjungelgrunn.js';
import { CROWN, shape } from './landsby.js';
import { DECK } from './lyktekart.js';
import { play } from './oppgaver.js';
import { clamp, gap } from './smaatt.js';
import { LAGOON, MUSHROOMS, RUIN, STORY, TOWN } from './villmark.js';

const { sin, cos, min, max, hypot, atan2, PI, abs } = Math;
const facing = (p, to) => atan2(to.x - p.x, to.z - p.z);

// Et sted utenfor døra på et av trehusene.
export function porch(n, side = 0) {
  const { x, z, h, door } = TOWN.houses[n];
  const a = door * PI / 4 + side;
  return { x: x + cos(a) * (DECK - 0.42), z: z + sin(a) * (DECK - 0.42), h, turn: atan2(cos(a), sin(a)) };
}

// --- 1. Suppa ---

const [GROUND, ALOFT] = [55, 165]; // sekunder skåla er varm nede på bakken, og oppe i trærne
const EATERS = [['Hoot', 6], ['Kip', 0], ['Turnip', 1], ['Muffin', 2], ['Twig', 3], ['Dizzy', 5]]; // hvem som venter i hvilket trehus

export class Soup extends Favour {
  static id = 'suppe';
  static title = 'HOT SOUP';
  static giver = 'Mumba';
  static pic = 0;
  static asks = ['Soup delivery! Can you help?', 'My friends are hungry! Help me?'];

  begin() {
    const { kit } = this;
    this.pot = kit.who('Mumba')?.home ?? { x: 39.3, z: 81.3, h: 1 };
    this.eaters = this.draw(EATERS, 2).map(([name, n], i) => {
      const at = porch(n);
      const p = kit.lend(name, at, 'vink');
      return { at: { x: at.x, y: at.h + 0.9, z: at.z }, p, i };
    });
    this.bowl = kit.props.add(SHAPES.soup());
    this.fill();
  }

  get says() { return 'Take it up to the treehouse! Hurry!'; }
  get brief() { return 'Soup stays hot up in the trees.\nIt cools fast on the ground!'; }
  get thanks() { return 'Mmm! Everybody ate!'; }
  get many() { return 2; }
  get known() { return true; }
  get next() { return this.eaters.find((e) => !this.got.has(e.i)); }
  get stage() { return `${this.got.size} ${Math.ceil(this.heat * 5)}`; }
  get progress() { return this.heat > 0 ? `${Math.max(1, Math.round(this.heat * 10)) * 10}° hot` : 'Cold! Get more'; }
  get goal() { return this.heat > 0 ? this.next?.at : { x: this.pot.x, y: this.pot.h + 1, z: this.pot.z }; }

  fill() { this.heat = 1; this.poured = this.time; }

  update(delta) {
    const { kit, kit: { game, props, dots }, heat } = this;
    const { head } = game;
    const high = game.low + 0.2 - kit.bane.earth(head.x, head.z) > 3;
    this.heat = max(0, heat - delta / (high ? ALOFT : GROUND));
    if (heat > 0 && !this.heat) { game.say('Brrr! The soup is cold.\nGet a new bowl!', 4); game.sound?.once('sjimp-klynk2'); }
    if (heat > 0.35 && this.heat <= 0.35) game.say('It is getting cold!', 2.5);
    // Skåla henger ved hofta og skvulper litt når du svinger.
    const at = kit.hip().clone();
    const last = this.was ?? at;
    const [vx, vz] = [(at.x - last.x) / max(delta, 0.005), (at.z - last.z) / max(delta, 0.005)];
    this.tilt = { x: (this.tilt?.x ?? 0) + (clamp(-vx * 0.05, -0.35, 0.35) - (this.tilt?.x ?? 0)) * min(1, delta * 5), z: (this.tilt?.z ?? 0) + (clamp(vz * 0.05, -0.35, 0.35) - (this.tilt?.z ?? 0)) * min(1, delta * 5) };
    this.was = at;
    if (this.heat > 0) {
      props.put(this.bowl, at, { yaw: kit.yaw, pitch: this.tilt.z, roll: this.tilt.x, size: game.inVR ? 1 : 0.8 });
      for (let i = 0; i < 6; i++) { const t = (this.time * 0.5 + i / 6) % 1; dots.dot(at.x + 0.05 * sin(i * 2.6 + this.time), at.y + 0.12 + 0.3 * t, at.z + 0.05 * cos(i * 3.1 + this.time), 0.1 + 0.14 * t, PIC.glow, { tint: [1, 0.97, 0.9], alpha: 0.3 * this.heat * sin(PI * t) }); }
    } else props.hide(this.bowl);
    for (const e of this.eaters) {
      if (this.got.has(e.i)) continue;
      const far = head.distanceTo(e.at);
      if (e.p) e.p.turn = facing(e.p, head);
      if (far < 26) dots.dot(e.at.x, e.at.y + 1.25 + 0.05 * sin(this.time * 2), e.at.z, 0.6, 1, { alpha: 1 });
      if (this.heat > 0 && far < 1.9 && abs(head.y - e.at.y) < 1.4) this.serve(e);
    }
    if (!this.heat && gap(head, this.pot) < 2.4 && head.y < 4) { this.fill(); kit.sound('bobler', { ...this.pot, y: 1.8 }, { level: 0.7 }); game.say('A fresh hot bowl!', 2); }
  }

  serve(e) {
    this.kit.hit(e.i);
    if (this.kit.active === this) this.fill();
  }

  took(i) {
    const { kit } = this;
    const e = this.eaters[i];
    if (!e) return;
    if (e.p) kit.join.say(e.p, ['Mmm! Still hot!', 'Yum yum yum!'], 2.4);
    kit.shine({ x: e.at.x, y: e.at.y + 0.3, z: e.at.z });
    kit.game.shudder?.(0.5, 120);
    if (this.got.size < this.many) kit.game.say('One more hungry ape!', 3);
  }
}

// --- 2. Kronen ---

// Der tyven stikker av til, i tre forskjellige runder. Høyden er den man står på der, og sted 0 er der den blir sett først.
const RUNS = [
  [[50, 76, 3], [57.6, 79.6, 3], [63.6, 77.8, 5], [69.1, 70, 6], [75.5, 54.5, 5], [81, 42, 2]],            // forbi leiren og ut på brygga
  [[47, 73, 3], [65.6, 88.6, 3], [79, 87, 3], [90.5, 73, 5], [99, 73, 6.5], [104.4, 69.4, 14]],               // opp i kjempetrærne
  [[28, 88, 3], [29.4, 98, 3], [36, 104.6, 3], [36, 109.4, 5], [36, 113, 7.5], [36, 118.2, 9]],                // til toppen av tempelet
];
const [CLOSE, LEAPS] = [3.1, 8.5]; // meter før den stikker, og farten i spranget

export class Crown extends Favour {
  static id = 'krone';
  static title = 'CROWN THIEF';
  static giver = 'Pepi';
  static pic = 1;
  static asks = ['Somebody stole the crown! Help?', 'The crown is gone! Help me?'];

  begin() {
    const { kit } = this;
    this.run = RUNS[Math.floor(this.rnd(1) * RUNS.length)].map(([x, z, h]) => ({ x, z, h: kit.floor(x, z, h) }));
    this.thief = kit.lend('Rolo', this.run[0], 'dans', () => this.touched());
    this.crown = kit.props.add(shape(CROWN));
    this.at = { ...this.run[0] };
    this.leap = null;
  }

  get says() { return 'A little thief! That way!'; }
  get brief() { return 'Chase the thief until\nit gets tired!'; }
  get thanks() { return 'You got the crown back!'; }
  get many() { return this.run.length; }
  get place() { return min(this.got.size, this.run.length - 1); }
  get tired() { return this.place === this.run.length - 1; }
  get progress() { return this.tired ? 'Now! Take it!' : 'Catch the thief!'; }
  get known() { return true; }
  get goal() { const { x, z, h } = this.at; return { x, y: h + 0.8, z }; }

  touched() { if (!this.leap) this.kit.hit(this.got.size); }

  took(i, mine) {
    const { kit, thief } = this;
    if (this.got.size >= this.many) { if (thief) kit.join.say(thief, ['Okay, okay! You win!', 'You are too fast!'], 3); kit.shine({ x: this.at.x, y: this.at.h + 1, z: this.at.z }); kit.game.shudder?.(0.7, 160); return; }
    this.leap = { from: { ...this.at }, to: this.run[this.place], t: 0 };
    if (thief && mine) kit.join.say(thief, ["Can't catch me!", 'Hee hee! Too slow!', 'Mine! All mine!', 'I am the queen now!'], 1.8);
  }

  update(delta) {
    const { kit, kit: { game: { head } }, thief, at, leap } = this;
    if (leap) {
      const { from, to } = leap;
      const long = max(gap(from, to), 2);
      leap.t += (delta * LEAPS) / long;
      const k = min(1, leap.t);
      const hops = max(1, Math.round(long / 5));
      const hop = abs(sin(PI * k * hops));
      const low = kit.bane.earth(from.x + (to.x - from.x) * k, from.z + (to.z - from.z) * k);
      Object.assign(at, { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k, h: max(max(low, -0.2), from.h + (to.h - from.h) * k) + 1.1 * hop });
      if (thief) { thief.turn = facing(from, to); thief.flock.play(thief, hop > 0.25 ? 'hopp' : 'lope'); }
      if (k >= 1) { Object.assign(at, to); this.leap = null; }
    } else {
      const far = hypot(gap(at, head), head.y - 0.8 - at.h);
      if (thief) { thief.turn = facing(at, head); thief.flock.play(thief, this.tired ? 'sitte' : far < 9 ? 'hopp' : 'dans'); }
      if (this.tired) { if (far < 1.5) kit.hit(this.got.size); } else if (far < CLOSE) kit.hit(this.got.size);
    }
    if (thief) Object.assign(thief, { x: at.x, z: at.z, h: at.h });
    const size = thief?.size ?? 0.68;
    kit.props.put(this.crown, { x: at.x, y: at.h + 1.12 * size + (this.leap ? 0.1 : 0.02 * sin(this.time * 8)), z: at.z }, { yaw: this.time, roll: 0.16, size: 1.15 });
    const t = this.time * 1.4;
    for (let i = 0; i < 3; i++) kit.dots.dot(at.x + 0.24 * sin(t + i * 2.1), at.h + 1.2 * size + 0.12 * sin(t * 1.7 + i), at.z + 0.24 * cos(t + i * 2.1), 0.1, PIC.star, { tint: [1, 0.85, 0.35], add: 1, alpha: pulse(this.time * 3 + i * 2) });
  }
}

// --- 3. Drikken til legen ---

const FINDS = [
  { form: 'cap', at: [113.6, 130, 1000], riddle: 'Blue cap: on the tallest\nfriend in mushroom land', tint: [0.4, 0.5, 1] },
  { form: 'crystal', at: [72, 13.4, 2], riddle: 'Crystal: in the room\nthat water hides', tint: [0.3, 1, 1] },
  { form: 'lily', at: [133.9, 93.9, 20], riddle: 'Moon lily: where giants\nhold up a porch', tint: [0.9, 0.7, 1] },
  { form: 'honey', at: [38, 31.6, 1000], riddle: 'Honey: high on the rock\nabove the lagoon', tint: [1, 0.7, 0.2] },
  { form: 'feather', at: [37.4, 119.6, 1000], riddle: 'Feather: on the roof of\nthe old stone house', tint: [0.3, 1, 0.8] },
  { form: 'berries', at: [62, 32, 2], riddle: 'Berries: on a floor\nthat floats', tint: [1, 0.35, 0.45] },
];
const FLOATS = 45; // sekunder du er lett etterpå

export class Potion extends Favour {
  static id = 'drikk';
  static title = 'MAGIC POTION';
  static giver = 'Figgy';
  static pic = 2;
  static asks = ['I need 3 things for a potion! Help?', "I'm the doctor! Can you help?"];

  begin() {
    const { kit } = this;
    this.finds = this.draw(FINDS, 3).map((f, i) => { const [x, z, h] = f.at; return { ...f, i, spot: { x, y: kit.floor(x, z, h) + 0.45, z }, item: kit.props.add(SHAPES[f.form]()) }; });
    this.home = kit.who('Figgy')?.home ?? { x: 29.6, z: 66.4, h: 1 };
    this.bottle = kit.props.add(SHAPES.soup());
  }

  get says() { return 'I will tell you riddles!'; }
  get brief() { return this.next?.riddle ?? null; }
  get thanks() { return 'Drink! Now you are light as a leaf!'; }
  get many() { return 4; }
  get next() { return this.finds.find((f) => !this.got.has(f.i)); }
  get known() { return !this.next; }
  get progress() { return this.next ? `${this.got.size} of 3 found` : 'Back to the doctor'; }
  get goal() { return this.next?.spot ?? { x: this.home.x, y: this.home.h + 1, z: this.home.z }; }

  update() {
    const { kit, kit: { game: { head }, props, dots } } = this;
    for (const f of this.finds) {
      if (this.got.has(f.i)) { // det du har funnet, svever med deg ved hofta
        const at = kit.hip(-0.13 * f.i - 0.06, 0.02 + 0.02 * sin(this.time * 2 + f.i));
        props.put(f.item, at, { yaw: this.time + f.i, size: 0.62 });
        continue;
      }
      const { x, y, z } = f.spot;
      props.put(f.item, { x, y: y + 0.06 * sin(this.time * 1.8 + f.i), z }, { yaw: this.time * 0.8, size: 2 });
      dots.glow(x, y + 0.15, z, 1.5 + 0.3 * pulse(this.time), f.tint, 0.55);
      for (let i = 0; i < 4; i++) { const t = (this.time * 0.35 + i / 4) % 1; dots.dot(x + 0.35 * sin(i * 1.6 + this.time), y + 0.9 * t, z + 0.35 * cos(i * 1.6 + this.time), 0.09, PIC.star, { tint: f.tint, add: 1, alpha: sin(PI * t) }); }
      if (kit.takes(f.spot, 1.1, 0.5)) kit.hit(f.i);
    }
    if (!this.next && gap(head, this.home) < 2.3 && head.y < 4) kit.hit(3);
  }

  took(i, mine) {
    const { kit } = this;
    if (i < 3) {
      const f = this.finds[i];
      kit.shine(f.spot);
      kit.game.sound?.once('nokkel');
      if (mine) kit.game.shudder?.(0.5, 120);
      kit.told = null;
      kit.game.say(this.next ? this.next.riddle : 'That is all of it!\nBack to the doctor.', 5);
      return;
    }
    kit.sound('bobler', { x: this.home.x, y: 1.8, z: this.home.z }, { level: 1 });
    kit.floats = kit.time + FLOATS;
  }
}

// --- 4. Perlene ---

const [CYCLE, OPENS] = [6.2, 2.7]; // sekunder mellom hver gang et skjell åpner seg, og så lenge det er åpent

export class Pearls extends Favour {
  static id = 'perler';
  static title = 'PEARL DIVE';
  static giver = 'Zuzu';
  static pic = 3;
  static asks = ['I can see pearls! Can you dive?', 'Pearls for the party! Help me?'];

  begin() {
    const { kit } = this;
    // Fra kanten og innover til det er passe dypt.
    this.clams = this.draw([0.35, 0.8, 1.25, 1.75, 2.3, 2.85, 3.5, 5.6], 5).map((a, i) => {
      let k = 0.96;
      let [x, z] = [0, 0];
      do { k -= 0.02; [x, z] = [LAGOON.x + LAGOON.rx * k * cos(a), LAGOON.z + LAGOON.rz * k * sin(a)]; } while (kit.bane.earth(x, z) > -2.7 && k > 0.4);
      const y = kit.bane.earth(x, z);
      const props = ['low', 'top'].map((half) => kit.props.add(SHAPES.clam(half === 'top')));
      return { i, x, z, y, turn: a * 3, late: this.rnd(20 + i) * CYCLE, low: props[0], top: props[1], pearl: kit.props.add(SHAPES.pearl()), wide: 0, at: { x, y: y + 0.32, z } };
    });
  }

  get says() { return 'Clams on the bottom! Grab when they open!'; }
  get brief() { return this.kit.game.inVR ? 'Look down and swim to dive.\nFollow the bubbles!' : 'Dive with C, rise with V.\nFollow the bubbles!'; }
  get thanks() { return 'Shiny! Pearls for everyone!'; }
  get many() { return 3; }
  get progress() { return `${this.got.size} of 3 pearls`; }
  get goal() { const { head } = this.kit.game; const near = this.clams.filter((c) => !this.got.has(c.i)).sort((a, b) => gap(a, head) - gap(b, head))[0]; return near && { x: near.x, y: max(0.4, near.y), z: near.z }; }
  get known() { return !lagoonNear(this.kit.game.head); }

  update(delta) {
    const { kit, kit: { game, props, dots } } = this;
    const { head } = game;
    for (const c of this.clams) {
      const t = (this.time + c.late) % CYCLE;
      const open = !this.got.has(c.i) && t < OPENS;
      const was = c.wide;
      c.wide += ((open ? 1 : 0) - c.wide) * min(1, delta * (open ? 5 : 16));
      const near = gap(c, head) < 14;
      if (was > 0.5 && c.wide <= 0.5 && near) kit.sound('steinklakk', c, { level: 0.6, rate: 1.4 });
      const lie = { yaw: c.turn, size: 1.5 };
      props.put(c.low, c, lie);
      props.put(c.top, { x: c.x, y: c.y + 0.02, z: c.z }, { ...lie, pitch: -1.05 * c.wide });
      const mid = { x: c.x + 0.45 * sin(c.turn), y: c.y + 0.12, z: c.z + 0.45 * cos(c.turn) };
      if (this.got.has(c.i)) { props.hide(c.pearl); continue; }
      props.put(c.pearl, mid, { size: 1.25 });
      if (c.wide > 0.3) dots.glow(mid.x, mid.y + 0.1, mid.z, 1.6 * c.wide, [1, 0.8, 0.95], 0.8);
      // Bobler stiger fra skjellet og helt opp, så du ser hvor du skal dykke.
      for (let i = 0; i < 7; i++) { const k = (this.time * 0.16 + i / 7) % 1; dots.dot(c.x + 0.16 * sin(i * 2 + this.time * 1.3), c.y + 0.5 - (c.y - 0.05) * k, c.z + 0.16 * cos(i * 2.7 + this.time), 0.09 + 0.1 * k, PIC.bubble, { alpha: 0.9 }); }
      if (gap(c, head) < 26) for (let i = 0; i < 2; i++) { const k = (this.time * 0.4 + i / 2) % 1; dots.dot(c.x, 0.05, c.z, 0.5 + 1.8 * k, PIC.ring, { alpha: 0.7 * (1 - k), lies: 2 }); }
      const reach = head.distanceTo(mid) < 1.35 || kit.hand(mid, 0.5);
      if (!reach) { c.told = false; continue; }
      if (c.wide > 0.55) kit.hit(c.i);
      else if (!c.told) { c.told = true; game.say('Wait for it to open...', 1.8); }
    }
  }

  took(i, mine) {
    const { kit } = this;
    const c = this.clams[i];
    if (!c) return;
    kit.shine({ x: c.x, y: c.y + 0.4, z: c.z });
    kit.game.sound?.once('nokkel');
    if (mine) kit.game.shudder?.(0.6, 140);
  }
}
const lagoonNear = ({ x, z }) => hypot((x - LAGOON.x) / LAGOON.rx, (z - LAGOON.z) / LAGOON.rz) < 1.25;

// --- 5. Melodien på soppene ---

const KEYS = [17, 1, 6, 7, 11]; // soppene som er tangenter, se MUSHROOMS i villmark.js
const TONES = [0, 4, 7, 9, 12];
const TINTS = [[1, 0.35, 0.3], [1, 0.75, 0.2], [0.45, 1, 0.35], [0.3, 0.8, 1], [0.85, 0.45, 1]];
const ROUNDS = [3, 4, 5];
const SPELL = 0.62; // sekunder mellom tonene når bandet viser den

export class Tune extends Favour {
  static id = 'melodi';
  static title = 'MUSHROOM SONG';
  static giver = 'Bibi';
  static pic = 4;
  static asks = ['Our band has no song! Can you help?', 'We need music! Help us?'];

  begin() {
    const { kit } = this;
    this.keys = KEYS.map((n, i) => { const [x, z, r, h] = MUSHROOMS[n]; return { x, z, r, y: kit.bane.earth(x, z) + h, i, lit: 0, tint: TINTS[i] }; });
    this.keys.forEach((k) => { k.y = kit.floor(k.x, k.z); });
    this.tunes = ROUNDS.map((many, r) => { const list = []; for (let i = 0; i < many; i++) { const free = [0, 1, 2, 3, 4].filter((k) => k !== list.at(-1)); list.push(free[Math.floor(this.rnd(10 * r + i + 40) * free.length)]); } return list; });
    this.band = [['Pogi', 109.4, 118.4], ['Marmalade', 113.9, 119.4]].map(([name, x, z]) => kit.lend(name, { x, z, h: kit.floor(x, z, 2), turn: facing({ x, z }, { x: 110, z: 122 }) }, 'klapp'));
    this.at = 0;
    this.show(2);
  }

  get middle() { return { x: 110.6, y: 2.4, z: 121 }; }
  get says() { return 'The mushrooms can sing! Go and listen!'; }
  get brief() { return 'Go to the mushroom forest.\nBounce the same tune!'; }
  get thanks() { return 'What a song! The band is ready!'; }
  get many() { return 3; }
  get here() { return gap(this.kit.game.head, this.middle) < 14; }
  get known() { return !this.here; }
  get round() { return min(this.got.size, 2); }
  get tune() { return this.tunes[this.round]; }
  get progress() { return this.here ? `Song ${this.round + 1} of 3` : 'Find the mushrooms'; }
  get stage() { return `${this.got.size} ${this.here}`; }
  get goal() { if (!this.here) return this.middle; if (this.plays) return null; const k = this.keys[this.tune[this.at]]; return k && { x: k.x, y: k.y + 0.6, z: k.z }; }

  show(late = 0.9) { this.plays = { from: this.time + late, n: 0 }; this.at = 0; }

  sing(i, level = 1) {
    const k = this.keys[i];
    k.lit = 1;
    this.kit.sound('ping', { x: k.x, y: k.y + 0.4, z: k.z }, { level, rate: 0.75 * 2 ** (TONES[i] / 12), reach: 14 });
  }

  // Et sprett på en av soppene, eller et slag med hånda.
  bounced(x, z) { const k = this.keys.find((o) => o.x === x && o.z === z); if (k) this.tap(k.i); }
  tap(i) { if (this.plays || !this.here || (this.last === i && this.time < this.held + 2.5)) { if (this.last === i) this.held = this.time; return; } this.kit.note(i); }

  note(i) {
    if (!this.keys[i]) return;
    Object.assign(this, { last: i, held: this.time });
    this.sing(i);
    if (this.plays) return;
    if (this.tune[this.at] !== i) {
      if (i === this.tune[0] && this.at) { this.at = 1; return; } // begynte på nytt selv
      this.wrong = (this.wrong ?? 0) + 1;
      this.kit.game.say(this.wrong % 3 === 1 ? 'Almost! Listen again.' : 'Listen...', 2);
      this.last = null;
      this.show(1.4);
      return;
    }
    this.at++;
    this.kit.shine({ x: this.keys[i].x, y: this.keys[i].y + 0.5, z: this.keys[i].z });
    if (this.at < this.tune.length) return;
    const n = this.got.size;
    this.last = null;
    this.kit.hit(n);
    if (this.kit.active === this) this.show(2.2);
  }

  took(i) { if (i < 2) { this.kit.game.say(['Yes! One more note!', 'Wow! Last one!'][i], 2.4); this.show(2.2); } this.kit.game.sound?.once('sjimp-glad'); }

  update(delta) {
    const { kit, kit: { dots }, plays } = this;
    if (plays && this.here && this.time > plays.from + SPELL * plays.n) {
      if (plays.n < this.tune.length) this.sing(this.tune[plays.n++], 0.9); else { this.plays = null; this.last = null; kit.game.say('Your turn! Bounce it!', 2); }
    } else if (plays && !this.here) plays.from = this.time + 1.2;
    for (const k of this.keys) {
      k.lit = max(0, k.lit - delta * 1.7);
      const { x, y, z, r, tint } = k;
      dots.glow(x, y + 0.2, z, 2.2 * r * (0.7 + k.lit), tint, 0.22 + 0.9 * k.lit);
      dots.dot(x, y + 0.75 + 0.25 * k.lit + 0.05 * sin(this.time * 2 + k.i), z, 0.42 + 0.3 * k.lit, PIC.note, { tint, add: 1, alpha: 0.75 + 0.6 * k.lit });
      const side = kit.game.inVR && kit.hand({ x, y: y + 0.05, z }, min(0.6, r * 0.5));
      if (side && !k.down) { kit.game.shudder?.(0.4, 60, side); this.tap(k.i); }
      k.down = Boolean(side);
    }
    for (const p of this.band) if (p) p.flock.play(p, plays ? 'tromme' : 'dans');
    // Kommer det ikke noe på en stund, spilles den en gang til.
    if (!this.plays && this.here && this.time > (this.held ?? 0) + 14) { this.held = this.time; this.show(0.3); }
  }
}

// --- 6. Ildskålene ved tempelet ---

const STAIR = RUIN.z - 15.6;
const BOWLS = [[-2.75, STAIR - 0.3, RUIN.base + 1.52], [2.75, STAIR - 0.3, RUIN.base + 1.52], [-2.5, RUIN.z - 9.85, RUIN.base + STORY * 2 + 0.9], [2.5, RUIN.z - 9.85, RUIN.base + STORY * 2 + 0.9]];
const COLOURS = [[1, 0.7, 0.2], [0.45, 0.6, 1], [0.5, 1, 0.35], [1, 0.4, 0.75]];

export class Fires extends Favour {
  static id = 'ild';
  static title = 'TEMPLE FIRES';
  static giver = 'Wobo';
  static pic = 5;
  static asks = ['The magic fires went out! Help?', 'Can you light the temple? Help us?'];

  begin() {
    const signs = this.draw([0, 1, 2, 3], 4);
    this.bowls = BOWLS.map(([x, z, y], i) => ({ i, sign: signs[i], at: { x: RUIN.x + x, y, z }, lit: false, glow: 0 }));
    this.order = [...this.bowls].sort((a, b) => this.rnd(60 + a.i) - this.rnd(60 + b.i)).map((b) => b.i);
    this.lit = 0;
  }

  get wall() { return { x: RUIN.x + 1, y: RUIN.base + 1.35, z: RUIN.z - 1.46 }; } // bildet inne i gangen
  get says() { return 'Light all four! But in the right order!'; }
  get brief() { return 'Four fires at the temple.\nThe order is painted inside.'; }
  get thanks() { return 'The temple is glowing!'; }
  get here() { return gap(this.kit.game.head, { x: RUIN.x, z: STAIR + 4 }) < 22; }
  get known() { return !this.here; }
  get progress() { return this.here ? `${this.lit} of 4 lit` : 'Go to the temple'; }
  get stage() { return `${this.lit} ${this.here}`; }
  get goal() {
    if (!this.here) return { x: RUIN.x, y: 3.4, z: STAIR - 1 };
    if (this.seen) return null;
    const { head } = this.kit.game;
    if (abs(head.x - RUIN.x) < 13.4 && head.y > 4) return null; // du er oppe på taket
    return abs(head.z - RUIN.z) < 1.6 || abs(head.x - RUIN.x) > 12.6 && head.z > RUIN.z - 3 ? this.wall : { x: RUIN.x + 15.4 * Math.sign(head.x - RUIN.x || 1), y: 2.4, z: head.z < RUIN.z - 12 ? RUIN.z - 11 : RUIN.z };
  }

  update(delta) {
    const { kit, kit: { dots, game: { head } } } = this;
    this.tip = null;
    for (const b of this.bowls) {
      const { x, y, z } = b.at;
      b.glow += ((b.lit ? 1 : 0) - b.glow) * min(1, delta * 4);
      const tint = COLOURS[b.sign];
      dots.dot(x, y + 0.62 + 0.85 * b.glow, z - 0.05, 0.5, SIGNS[b.sign], { tint, add: 1, alpha: 0.8 + 0.3 * pulse(this.time, 2) });
      if (b.glow > 0.02) for (let i = 0; i < 4; i++) dots.dot(x + 0.07 * sin(i * 2.2), y + 0.3 * b.glow + 0.06 * i, z + 0.07 * cos(i * 2.2), (0.85 - 0.12 * i) * b.glow * (0.9 + 0.12 * sin(this.time * (9 + i) + i * 3)), PIC.flame, { tint: i > 1 ? [1, 0.95, 0.8] : tint, add: 1, alpha: 0.75 });
      if (b.glow > 0.02) dots.glow(x, y + 0.3, z, 3.4 * b.glow, tint, 0.5);
      if (b.lit || this.rest > this.time) continue;
      const touch = kit.hand({ x, y: y + 0.1, z }, 0.42);
      if (touch && !b.down) { kit.game.shudder?.(0.5, 100, touch); kit.note(b.i); }
      b.down = Boolean(touch);
      if (!kit.game.inVR && !this.tip && kit.faces({ x, y: y + 0.2, z }, 2.6, 0.72)) this.tip = { words: 'light', at: { x, y: y + 0.35, z }, i: b.i };
    }
    // Fire tegn på rad på veggen inne i gangen. De lyser opp når du kommer.
    const { x, y, z } = this.wall;
    const near = clamp((9 - gap(head, this.wall)) / 5, 0, 1) * (abs(head.z - RUIN.z) < 1.7 ? 1 : 0.15);
    if (near > 0) this.order.forEach((n, i) => {
      const b = this.bowls[n];
      dots.dot(x + (1.5 - i) * -0.72, y, z, 0.62, SIGNS[b.sign], { tint: COLOURS[b.sign], add: 1, alpha: near * (0.7 + 0.4 * pulse(this.time - i * 0.35, 4)), lies: 1, turn: 0 });
      if (i < 3) dots.dot(x + (1.5 - i) * -0.72 + 0.36, y, z, 0.13, PIC.glow, { tint: [1, 0.9, 0.7], add: 1, alpha: near, lies: 1 });
    });
    if (near > 0.8 && gap(head, this.wall) < 5) this.seen = true;
  }

  use({ i }) { this.kit.note(i); }

  note(i, mine) {
    const b = this.bowls[i];
    const { kit } = this;
    if (!b || b.lit || this.rest > this.time) return;
    b.lit = true;
    kit.sound('ild', b.at, { level: 1, rate: 1.2, reach: 10 });
    if (this.order[this.lit] === i) {
      this.lit++;
      kit.shine({ ...b.at, y: b.at.y + 0.4 });
      if (this.lit === 4 && mine) kit.hit(0);
      return;
    }
    this.rest = this.time + 1.6;
    this.lit = 0;
    this.seen = false;
    this.kit.game.say(this.told ? 'Wrong order!' : 'Wrong order!\nLook inside the temple.', 3);
    this.told = true;
    for (const o of this.bowls) if (o.lit) { o.lit = false; if (o === b) o.glow = 0.7; kit.game.world.puffs?.ring(o.at.x, o.at.y + 0.2, o.at.z, 0.2, { many: 5, size: 0.4, seconds: 0.9, up: 0.9 }); }
    kit.game.sound?.once('sjimp-klynk2');
  }

  took() { play('tempelild', this.kit.game.head); }
}
