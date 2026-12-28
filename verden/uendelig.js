// De uendelige gangene: finn portalen ned til neste etasje før tiden er ute. Hver etasje er ny, litt større og litt farligere.
// Klokka går hele tiden, og hver etasje du klarer, gir mer tid. Poengene er sekundene du holder ut, etasjene og bananene du finner.
// Tallene står som DEEPER i lett.js, og gangene lages i ganger.js.
import * as THREE from 'three';
import { SKILLS } from '../monstre/evner.js';
import { CELL, cellIndex } from './bane.js';
import { footing, stepsFrom } from './steder.js';
import { dress } from './gangrom.js';
import { Curtains, centre, halls, shuffled } from './ganger.js';
import { number } from './fellesskap.js';
import { newSeed, same } from './froe.js';
import { note } from './funn.js';
import { FightNet } from './kampnett.js';
import { DEEPER } from './lett.js';
import { livesOf } from './nivaa.js';
import { Marks } from './duellting.js';
import { Bananas } from './frukt.js';
import { Explorers } from './utforskere.js';
import { beat, clock, giveBack, setAside, tensionOf } from './moduser.js';
import { enter, openList } from './toppliste.js';
import { livesIn } from './valg.js';

// Slik ser etasjene ut etter tur.
const LOOKS = [
  { style: 1, colour: 'varm', fogColour: 'gul', darkness: 0.1, fog: 0.12, music: 'morke', sounds: ['summing', 'knirk', 'skritt'] },
  { style: 2, colour: 'hvit', fogColour: 'gra', darkness: 0.2, fog: 0.14, music: 'spilledase', sounds: ['drypp', 'drypp', 'metall'], pools: 4 },
  { style: 3, colour: 'hvit', fogColour: 'gra', darkness: 0.18, fog: 0.22, music: 'morke', sounds: ['vind', 'banking', 'metall'] },
  { style: 4, colour: 'rod', fogColour: 'rod', darkness: 0.2, fog: 0.18, music: 'kor', sounds: ['piping', 'metall', 'torden'] },
  { style: 5, colour: 'bla', fogColour: 'bla', darkness: 0.1, fog: 0.16, music: 'romskip', sounds: ['summing', 'hvisking', 'piping'] },
];
const HIGHEST = 20;      // gulvet blir aldri dypere enn dette, i ruter
const AWAY = 5;          // så langt fra start står det nærmeste monsteret, i ruter
const LUCKY = 3;         // på hver tredje etasje ligger det et ekstra liv
const MOST = 5;          // flere liv enn dette får du ikke
const SHORT = 10;        // de siste sekundene tikker det
const DARK = 0.35;       // så mye lys er det igjen i lampene når tiden er ute
const SNEAKY = 0.35;     // så lukket må forhenget være før du er skjult bak det
const FOLLOWS = 3;       // sekunder fra en venn går ned til du kommer etter
const HERE = /^uendelig:(\d+):(\d+)$/; // tallet gangene er laget av, og etasjen

// Alle som kommer hit med det samme tallet, går i de samme gangene.
export async function map(portal = null) {
  const [floor, seed] = [portal?.floor ?? 1, portal?.seed ?? newSeed()];
  return same(seed + 7919 * floor, () => dig(floor, seed));
}

function dig(floor, seed) {
  const { sounds, style, colour, pools = 0, ...settings } = LOOKS[(floor - 1) % LOOKS.length];
  const wide = DEEPER.size(floor);
  const bane = halls({
    wide, high: Math.min(HIGHEST, wide - 1), style, colour, pools, nooks: 3 + Math.floor(floor / 3), solid: 3 + Math.floor(floor / 2),
    lamps: Math.max(0.5, 0.95 - 0.04 * floor), flicker: Math.min(0.5, 0.15 + 0.04 * floor), apart: wide > 17 ? 4 : 3,
  });
  // Veien ned står blant de rutene som er lengst unna.
  const far = [...bane.inside].filter((c) => !bane.waterAt(c.x, c.y)).sort((a, b) => b.far - a.far);
  const exit = far[Math.floor(Math.random() * Math.min(5, far.length))];
  bane.things.push({ type: 'portal', x: exit.x, y: exit.y, colour: 'gronn', turn: 2, to: 'uendelig', floor: floor + 1, seed, glow: 6 });
  const free = shuffled(bane.inside.filter((c) => c.far >= AWAY && Math.hypot(c.x - exit.x, c.y - exit.y) > 1.5));
  for (const kind of DEEPER.floors[Math.min(floor, DEEPER.floors.length) - 1]) bane.things.push({ type: 'monster', kind, ...pick(free.splice(0, 1)[0]) });
  for (const sound of sounds) bane.things.push({ type: 'lyd', sound, ...pick(free.splice(0, 1)[0]) });
  if (floor > 1) bane.things.push({ type: 'take', ...pick(free.splice(0, 1)[0]) });
  // Bananene ligger i små klaser, og gullkokosnøtten i en krok langt fra veien ned.
  const hidden = shuffled(bane.corners).sort((a, b) => Math.hypot(b.x - exit.x, b.y - exit.y) - Math.hypot(a.x - exit.x, a.y - exit.y)).slice(0, 4);
  const gold = hidden[Math.floor(Math.random() * hidden.length)] ?? free[0];
  const bunches = shuffled(free.filter((c) => c !== gold)).slice(0, DEEPER.bunches(floor));
  bane.fruit = [...bunches.flatMap((c) => bunch(centre(c))), { ...flat(centre(gold)), gold: true }];
  Object.assign(bane, { name: 'Endless halls', key: 'uendelig', shared: `uendelig:${seed}:${floor}`, seed, level: floor, exit, treasure: free.splice(0, 2), prowled: true, fierce: DEEPER.fierce(floor), gentle: { calm: DEEPER.calm(floor), rush: 0.35, scent: 2, restless: DEEPER.restless(floor), later: DEEPER.later(floor), turns: floor < 4 ? 3 : 0 } });
  dress(bane, { goal: exit, arrows: DEEPER.arrows(floor) });
  bane.settings = { ...bane.settings, ...settings, darkness: Math.min(0.42, settings.darkness + 0.02 * floor), surprises: floor > 3 ? 2 : 1, danger: 0 };
  bane.chapter = (quest) => new Endless(quest);
  return bane;
}

const pick = ({ x, y }) => ({ x, y });
const flat = ({ x, z }) => ({ x, z });

// En til tre bananer på rad.
function bunch({ x, z }) {
  const [many, way] = [1 + Math.floor(Math.random() * 3), Math.random() * Math.PI];
  return Array.from({ length: many }, (_, i) => ({ x: x + Math.cos(way) * 0.5 * (i - (many - 1) / 2), z: z + Math.sin(way) * 0.5 * (i - (many - 1) / 2) }));
}

const points = ({ time, cleared, fruit }) => Math.floor(time) + DEEPER.points.floor * cleared + fruit;

// Vennene i de samme gangene. Klokka, livene og poengene er felles, og når en av dere går ned, kommer resten etter. Se kampnett.js.
class HallNet extends FightNet {
  constructor(chapter) { super(chapter, { alike: (g) => HERE.test(g) }); }

  update(delta) {
    super.update(delta);
    const { game, chapter } = this;
    const { target } = game.travelling ?? {};
    if (target?.to === 'uendelig' && target.floor > chapter.floor && !this.told) { this.told = true; if (this.company) this.tell('ned', { e: target.floor }); }
    if (!this.down || game.trip || game.travelling || game.scare || game.light || chapter.over) return;
    if ((this.down.left -= delta) > 0) return;
    const { floor } = this.down;
    this.down = null;
    game.startTrip('kart', { ...game.bane.den, to: 'uendelig', floor, seed: game.bane.seed, turn: 0 });
  }

  // En av de andre er på vei ned, eller alt der.
  below(pal, floor) {
    const { chapter, game } = this;
    if (this.down || game.travelling || !Number.isInteger(floor) || floor <= chapter.floor || floor > 999) return;
    this.down = { floor, left: FOLLOWS };
    if (!game.trip) game.say(`${pal.name} found the portal!\nDown you go.`, FOLLOWS);
  }

  met(p, d) {
    super.met(p, d);
    const [, seed, floor] = HERE.exec(d.g) ?? [];
    if (Number(seed) === this.game.bane.seed) this.below(p, Number(floor));
  }

  heard(d, seat, pal) {
    if (d.a === 'ned') this.below(pal, d.e);
    else if (d.a === 'banan') this.chapter.gathered(d.i);
    else super.heard(d, seat, pal);
  }
}

export class Endless {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, floor: bane.level, nose: 0, over: false });
    // Livene, evnene, klokka og poengene følger deg nedover. Bare den første etasjen begynner på nytt.
    const begins = this.floor === 1 || !quest.aside;
    if (begins) {
      setAside(quest);
      quest.lives = livesIn('uendelig', livesOf);
      this.before = quest.reached; // så langt kom du forrige gang
      quest.reached = null;
      quest.run = { left: DEEPER.time, time: 0, cleared: this.floor - 1, fruit: 0 };
    } else {
      this.bonus = DEEPER.bonus(this.floor);
      quest.run.left += this.bonus;
      quest.run.cleared++;
      quest.lives = quest.run.lives ?? quest.lives;
      quest.run.lives = null;
    }
    this.run = quest.run;
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.curtains = new Curtains(bane, this.group, [0.3, 0.3, 0.28]);
    this.bananas = new Bananas(this.group, bane.fruit, game.world.light);
    this.marks = new Marks(this.group);
    this.exit = centre(bane.exit, 1);
    const [first, second] = bane.treasure.map((c) => centre(c, 0.55));
    const free = Object.keys(SKILLS).filter((id) => !game.skills.owned.has(id) && !game.bracelet.waiting.includes(id));
    if (first && free.length) quest.addItem('evne', first, shuffled(free)[0]);
    if (second && this.floor % LUCKY === 0 && quest.lives < MOST) quest.addItem('liv', second);
    this.pals = new Explorers(this);
    this.net = new HallNet(this);
    if (begins) this.net.start(quest.lives);
    else { this.net.counted = this.run.counted; this.net.count(quest.lives); }
    this.run.counted = this.net.counted;
    game.together.convoy.deeper(this.floor, bane.seed);
    if (this.floor === 1) openList('uendelig');
    beat('uendelig', { floor: this.floor });
  }

  get score() { return points(this.run); }

  get hello() {
    if (this.before) return `${this.before.score} points!\nFloor ${this.before.floor}. Try again!`;
    return this.floor > 1 ? `Floor ${this.floor}${this.bonus ? `\n+${this.bonus} seconds` : ''}` : 'Find the green portal\nbefore time runs out!';
  }

  // På skjerm er det så langt du må gå, for der sto folk to meter fra portalen med en vegg imellom.
  get away() {
    const { head } = this.game;
    const straight = Math.hypot(this.exit.x - head.x, this.exit.z - head.z);
    if (this.game.inVR) return Math.round(straight);
    const { bane } = this;
    this.steps ??= stepsFrom(bane, bane.exit);
    const at = footing(bane, this.steps, head);
    const walk = at ? this.steps[cellIndex(at.x, at.y)] : 0;
    return Math.round(walk > 1 ? Math.max(straight, walk * CELL) : straight);
  }

  // Klokka er størst. Ved siden av står poengene, og hvor langt det er til portalen i luftlinje. Da vet du om du går riktig vei.
  get lines() {
    return [`Floor ${this.floor}`, clock(Math.ceil(this.run.left)), `${this.away} m`, `${this.score}`];
  }

  get hurry() { return this.run.left <= SHORT; }

  // Når tiden er ute, vet alle hvor du er.
  get late() { return this.run.left <= 0; }

  get mood() { return { ...tensionOf(this.game, Math.min(0.5, 0.2 + 0.03 * this.floor + (this.hurry ? 0.2 : 0))), heat: Math.min(1, (this.floor - 1) / 8) }; }

  // Bak et forheng som er falt igjen, ser de deg ikke. Så de deg gå inn, kommer de etter, og da glir det til side.
  get unseen() {
    const { head } = this.game;
    const nook = this.curtains.at(head.x, head.z);
    return Boolean(nook) && nook.open < SNEAKY;
  }

  update(delta) {
    const { game, run } = this;
    const { head } = game;
    this.pals.apart(this.net.peers.size > 0 || this.net.asking);
    if ((!game.trip && !game.scare || this.net.company) && !this.over) this.tick(delta);
    this.curtains.update(delta, [head, ...game.hunters, ...this.pals.walkers, ...this.net.pals], game.sound);
    this.pals.update(delta);
    for (const b of this.bananas.update(delta, head, Object.values(game.hands()).map((h) => h.position))) this.pick(b);
    this.marks.update(delta);
    this.gloom = (this.gloom ?? 1) + ((this.late ? DARK : 1) - (this.gloom ?? 1)) * Math.min(1, delta * 1.6);
    game.world.setPower(this.gloom);
    if (!this.over) return;
    // Alle livene er brukt. Nå begynner det på øverste etasje igjen.
    this.over = false;
    this.quest.reached = { floor: this.floor, score: points(run) };
    game.startTrip('kart', { ...this.bane.den, to: 'uendelig', floor: 1, seed: same(this.bane.seed, newSeed), turn: 0 });
  }

  tick(delta) {
    const { game, run } = this;
    if (this.late) {
      // Du får fortsatt lov til å rekke portalen, men de blir raskere og raskere, og poengene står.
      for (const { hunter } of game.monsters) { hunter.wait = Math.min(hunter.wait, 0.5); hunter.choices.chase = Math.min(DEEPER.last, hunter.choices.chase * (1 + 0.03 * delta)); }
      return;
    }
    const before = run.left;
    run.left = Math.max(0, run.left - delta);
    run.time += before - run.left;
    if (run.left < SHORT && Math.ceil(run.left) !== Math.ceil(before)) { game.sound.once('knapp'); game.shudder?.(0.2 + 0.04 * (SHORT - run.left), 40); }
    if (run.left <= 0) {
      if (this.net.follows) run.left = 0.01; // den som leder, sier fra når tiden er ute
      else this.end(this.quest.lives);
      return;
    }
    this.prowl(delta);
  }

  // Tiden er ute. Nå har du bare ett liv å gå på. Rekker du portalen, får du de andre tilbake.
  end(lives) {
    const { game, run } = this;
    Object.assign(run, { left: 0, lives });
    this.net.count(1);
    game.sound.once('alarm');
    game.shudder?.(0.9, 500);
    game.say('Time is up!\nRUN to the portal!', 4);
  }

  // --- Med venner over nett ---

  get ready() { return true; }

  get standing() {
    const { left, time, cleared, fruit, lives } = this.run;
    return { v: Math.round(left * 100) / 100, t: Math.round(time * 10) / 10, c: cleared, f: fruit, r: lives ?? null, b: this.bananas.list.flatMap((b, i) => (b.taken ? [i] : [])) };
  }

  // Det lederen sier.
  stands(d) {
    const { run } = this;
    const left = number(d.v, 0, 1e4);
    Object.assign(run, { time: number(d.t, 0, 1e5), cleared: number(d.c, 0, 999), fruit: Math.max(run.fruit, number(d.f, 0, 1e5)) });
    if (Array.isArray(d.b)) for (const i of d.b) this.bananas.gone(i);
    if (left > 0) { run.left = left; run.lives = null; } else if (!this.late) this.end(number(d.r, 1, 99));
  }

  // En av de andre fant en banan. Den er deres alle sammen.
  gathered(i) {
    const b = this.bananas.gone(i);
    if (!b) return;
    const worth = b.gold ? DEEPER.points.gold : DEEPER.points.banana;
    this.run.fruit += worth;
    this.marks.show(b.at, `+${worth}`, b.gold ? '#ffd84a' : '#ffe9a0', this.game.head, { big: b.gold ? 1.3 : 0.8 });
    if (b.gold) this.game.say('The golden coconut!', 2.5);
  }

  // Det ekstra livet ble tatt. Det var til dere alle.
  gained() { for (const item of this.quest.items) if (item.kind === 'liv' && !item.taken) { item.taken = true; item.mesh.visible = item.halo.visible = false; } }

  // Livene er brukt opp.
  defeated() {
    if (this.over) return;
    this.over = true;
    this.game.loseSkills();
  }

  // Med jevne mellomrom får ett av dem teften av deg og går dit du er. Jo dypere du er, jo oftere skjer det, og jo kortere hviler de.
  prowl(delta) {
    const { game } = this;
    const rest = DEEPER.rest(this.floor);
    for (const { hunter } of game.monsters) hunter.tired = Math.min(hunter.tired, rest);
    this.nose += delta;
    if (this.nose < DEEPER.nose(this.floor)) return;
    this.nose = 0;
    const far = (h) => Math.hypot(h.x - game.head.x, h.z - game.head.z);
    const [near] = game.monsters.filter((m) => !m.prey && m.root.visible !== false && !m.sunk).map((m) => m.hunter)
      .filter((h) => h.state === 'lusker' && h.wait <= 0 && h.tired <= 0 && h.stun <= 0 && far(h) > 4).sort((a, b) => far(a) - far(b));
    const goal = near?.near(game.head, 0, 2);
    if (goal) Object.assign(near, { goal, spotted: null });
  }

  pick(b) {
    const { game, run } = this;
    const worth = b.gold ? DEEPER.points.gold : DEEPER.points.banana;
    run.fruit += worth;
    if (this.net.company) this.net.tell('banan', { i: this.bananas.list.indexOf(b) });
    // Tar du flere på rad, stiger tonen.
    this.row = performance.now() - (this.last ?? 0) < 1800 ? Math.min(7, (this.row ?? 0) + 1) : 0;
    this.last = performance.now();
    const at = b.at.toArray();
    game.sound.from(b.gold ? 'nokkel' : 'bit', at, { level: b.gold ? 0.9 : 0.5, rate: b.gold ? 1.15 : 1.25 * 2 ** (this.row / 12), reach: 4 });
    game.shudder?.(b.gold ? 0.7 : 0.35, b.gold ? 220 : 60);
    this.marks.show(b.at, `+${worth}`, b.gold ? '#ffd84a' : '#ffe9a0', game.head, { big: b.gold ? 1.3 : 0.8 });
    if (b.gold) { note('skatt-etasje'); game.say('The golden coconut!', 2.5); }
  }

  // Et monster tok deg. Du begynner på etasjen igjen til livene er brukt opp, men klokka spoles ikke tilbake.
  lose() {
    const { quest } = this;
    quest.lives--;
    this.nose = 0;
    if (quest.lives <= 0 && !this.net.company) this.defeated(); // med venner er det lederen som sier når det er slutt
  }

  reset() {}

  leave() {
    // Lista får runden når du er tatt eller går hjem.
    const to = this.game.travelling?.target;
    if (to?.to !== 'uendelig' || (to.floor ?? 1) === 1) {
      beat('uendelig', { score: this.score });
      enter('uendelig', { floor: this.floor, score: this.score });
    }
    this.net.dispose();
    this.pals.dispose();
    this.curtains.dispose();
    this.bananas.dispose();
    this.marks.dispose();
    giveBack(this.quest);
  }
}
