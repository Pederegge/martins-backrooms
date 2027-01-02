// De uendelige gangene: finn portalen ned til neste etasje før tiden er ute. Hver etasje er ny, litt større og litt farligere.
// Klokka går hele tiden, og hver etasje du klarer, gir mer tid. Poengene er sekundene du holder ut, etasjene og bananene du finner.
// Tallene står som DEEPER i lett.js, og gangene lages i ganger.js.
import * as THREE from 'three';
import { thinFoes } from './grovt.js';
import { SKILLS } from '../monstre/evner.js';
import { CELL, cellIndex } from './bane.js';
import { footing, stepsFrom } from './steder.js';
import { dress } from './gangrom.js';
import { Curtains, centre, halls, shapes, shuffled } from './ganger.js';
import { number } from './fellesskap.js';
import { newSeed, same } from './froe.js';
import { note } from './funn.js';
import { FightNet } from './kampnett.js';
import { DEEPER, TEAM } from './lett.js';
import { Tide } from './medgang.js';
import { livesOf, rules } from './nivaa.js';
import { Marks } from './duellting.js';
import { Bananas } from './frukt.js';
import { Explorers } from './utforskere.js';
import { beat, clock, giveBack, setAside, tensionOf } from './moduser.js';
import { Race } from './rekordjakt.js';
import { Pipe } from './ror.js';
import { enter, openList } from './toppliste.js';
import { livesIn } from './valg.js';
import { RICH } from './svake.js';
import { around, shaft, site } from './heissjakt.js';

// Slik kan en etasje se ut. other er det andre slaget rom på den samme etasjen. Rekkefølgen er ny hver runde, og ingen kommer igjen før alle er brukt. Her er det skummelt, så lampene er matte. Sterke farger hører til på glade steder.
const LOOKS = [
  { style: 1, colour: 'varm', fogColour: 'gul', darkness: 0.1, fog: 0.12, music: 'morke', sounds: ['summing', 'knirk', 'skritt'] },
  { style: 2, colour: 'hvit', fogColour: 'gra', darkness: 0.2, fog: 0.14, music: 'spilledase', sounds: ['drypp', 'drypp', 'metall'], pools: 4 },
  { style: 3, colour: 'hvit', fogColour: 'gra', darkness: 0.18, fog: 0.22, music: 'morke', sounds: ['vind', 'banking', 'metall'] },
  { style: 4, colour: 'rust', fogColour: 'gra', darkness: 0.2, fog: 0.18, music: 'kor', sounds: ['piping', 'metall', 'torden'] },
  { style: 5, colour: 'kald', fogColour: 'gra', darkness: 0.1, fog: 0.16, music: 'romskip', sounds: ['summing', 'hvisking', 'piping'] },
  { style: 1, colour: 'varm', other: { style: 2, colour: 'syk' }, fogColour: 'gra', darkness: 0.12, fog: 0.14, music: 'spilledase', sounds: ['knirk', 'drypp', 'summing'], pools: 2 },
  { style: 3, colour: 'varm', other: { style: 4, colour: 'rust' }, fogColour: 'gra', darkness: 0.16, fog: 0.16, music: 'morke', sounds: ['banking', 'metall', 'vind'] },
  { style: 2, colour: 'syk', other: { style: 3, colour: 'hvit' }, fogColour: 'gra', darkness: 0.14, fog: 0.2, music: 'kor', sounds: ['drypp', 'pust', 'metall'], flood: true },
  { style: 4, colour: 'varm', other: { style: 1, colour: 'sot' }, fogColour: 'gul', darkness: 0.14, fog: 0.14, music: 'morke', sounds: ['piping', 'knirk', 'hvisking'] },
  { style: 3, colour: 'sot', other: { style: 2, colour: 'kald' }, fogColour: 'gra', darkness: 0.12, fog: 0.18, music: 'romskip', sounds: ['vind', 'drypp', 'hvisking'], pools: 3 },
];
const BLACKOUT = { from: 2, share: 0.6, wait: [18, 30], lasts: 7, light: 0.14 }; // strømmen kan gå fra og med denne etasjen: hvor ofte, når, hvor lenge, og hvor mye lys som er igjen
const HIGHEST = 20;      // gulvet blir aldri dypere enn dette, i ruter
const AWAY = 8;          // så langt fra start står det nærmeste monsteret, i ruter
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
  // Formene og utseendet kommer i en rekkefølge som hører til runden. Den første etasjen er lett å lese.
  const [order, forms] = same(seed, () => [shuffled(LOOKS), shuffled(shapes)]);
  if (['caves', 'pillars'].includes(forms[0])) forms.push(forms.shift());
  return same(seed + 7919 * floor, () => dig(floor, seed, order[(floor - 1) % order.length], forms[(floor - 1) % forms.length]));
}

function dig(floor, seed, look, shape) {
  const { sounds, style, colour, other = null, flood = false, pools = 0, ...settings } = look;
  const wide = DEEPER.size(floor);
  const bane = halls({
    wide, high: Math.min(HIGHEST, wide - 1), shape, style, colour, other, flood, pools, slanted: Math.random() < 0.4 ? 0.7 : 0, secrets: 1, nooks: 3 + Math.floor(floor / 3), solid: 3 + Math.floor(floor / 2),
    lamps: Math.max(0.5, 0.95 - 0.04 * floor), flicker: Math.min(0.5, 0.15 + 0.04 * floor), apart: wide > 17 ? 4 : 3,
  });
  // Veien ned står blant de rutene som er lengst unna.
  const far = [...bane.inside].filter((c) => !bane.waterAt(c.x, c.y)).sort((a, b) => b.far - a.far);
  const exit = far[Math.floor(Math.random() * Math.min(5, far.length))];
  bane.things.push({ type: 'portal', x: exit.x, y: exit.y, colour: 'gronn', turn: 2, to: 'uendelig', floor: floor + 1, seed, glow: 6 });
  const free = shuffled(bane.inside.filter((c) => c.far >= AWAY && Math.hypot(c.x - exit.x, c.y - exit.y) > 1.5));
  // Ingen av dem står der du ser dem med en gang.
  const door = centre(bane.den);
  const unseen = free.filter((c) => bane.wallsBetween((c.x + 0.5) * CELL, (c.y + 0.5) * CELL, door.x, door.z));
  const lair = () => { const c = unseen.shift() ?? free[0]; free.splice(free.indexOf(c), 1); return pick(c); };
  for (const kind of DEEPER.floors[Math.min(floor, DEEPER.floors.length) - 1]) bane.things.push({ type: 'monster', kind, ...lair() });
  for (const sound of sounds) bane.things.push({ type: 'lyd', sound, ...pick(free.splice(0, 1)[0]) });
  if (floor > 1) bane.things.push({ type: 'take', ...pick(free.splice(0, 1)[0]) });
  // Bananene ligger i små klaser, og gullkokosnøtten i en krok langt fra veien ned. Bak den falske veggen er det en hel haug.
  const hidden = shuffled(bane.corners).sort((a, b) => Math.hypot(b.x - exit.x, b.y - exit.y) - Math.hypot(a.x - exit.x, a.y - exit.y)).slice(0, 4);
  const gold = hidden[Math.floor(Math.random() * hidden.length)] ?? free[0];
  const bunches = shuffled(free.filter((c) => c !== gold)).slice(0, DEEPER.bunches(floor));
  const stash = bane.secrets.flatMap(({ cells }) => ring(centre(cells[1]), 5));
  bane.fruit = [...stash, ...bunches.flatMap((c) => bunch(centre(c))), { ...flat(centre(gold)), gold: true }];
  Object.assign(bane, { block: 99, hides: true, name: 'Endless halls', key: 'uendelig', shared: `uendelig:${seed}:${floor}`, seed, level: floor, exit, treasure: free.splice(0, 2), prowled: true, fierce: DEEPER.fierce(floor), gentle: { haste: DEEPER.haste(floor), top: DEEPER.top(floor), notice: 0.6 / rules().fierce ** 3, stamina: DEEPER.stamina(floor), memory: 5, calm: DEEPER.calm(floor), rush: 0.4, scent: 2.5, restless: DEEPER.restless(floor), later: DEEPER.later(floor), turns: floor < 4 ? 3 : 0 } });
  // Jernrøret ligger ikke langt fra der du kommer inn.
  const near = [...free].sort((a, b) => a.far - b.far).slice(0, 4);
  bane.pipe = near[Math.floor(Math.random() * near.length)] ?? null;
  // Et område har mange like ting på rekke, og et annet er så høyt at taket blir borte i mørket.
  const [here, high] = [pick(free[Math.floor(Math.random() * free.length)] ?? exit), pick(free[Math.floor(Math.random() * free.length)] ?? exit)];
  const shafted = RICH ? site(bane, high) : null;
  const tall = shafted ? around(bane, shafted) : new Set(bane.inside.concat(bane.cut).filter((c) => Math.max(Math.abs(c.x - high.x), Math.abs(c.y - high.y)) <= 2).map((c) => cellIndex(c.x, c.y)));
  dress(bane, { goal: exit, arrows: DEEPER.arrows(floor), outer: 0.2, rows: { ...here, r: 3 }, tall });
  if (shafted) Object.assign(bane, { tallRoom: (x, y) => tall.has(cellIndex(x, y)), above: () => shaft(bane, shafted) });
  // Ett til for hver venn, av de samme slagene.
  const lairs = shuffled(unseen.filter((c) => free.includes(c)));
  bane.spare = lairs.slice(0, TEAM.extra).map((c, i) => ({ type: 'monster', kind: DEEPER.floors[Math.min(floor, DEEPER.floors.length) - 1][i], ...pick(c) }));
  bane.blackout = floor >= BLACKOUT.from && Math.random() < BLACKOUT.share ? BLACKOUT.wait[0] + Math.random() * (BLACKOUT.wait[1] - BLACKOUT.wait[0]) : Infinity;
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

// Mange bananer i ring.
const ring = ({ x, z }, many) => Array.from({ length: many }, (_, i) => ({ x: x + 0.45 * Math.cos((i / many) * Math.PI * 2), z: z + 0.45 * Math.sin((i / many) * Math.PI * 2) }));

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
    Object.assign(this, { game, bane, floor: bane.level, nose: 0, over: false, here: 0, dark: false });
    // Livene, evnene, klokka og poengene følger deg nedover. Bare den første etasjen begynner på nytt.
    const begins = this.floor === 1 || !quest.aside;
    if (begins) {
      setAside(quest);
      quest.lives = livesIn('uendelig', livesOf);
      this.before = quest.reached; // så langt kom du forrige gang
      quest.reached = null;
      quest.run = { left: DEEPER.time, time: 0, cleared: this.floor - 1, fruit: 0, crew: 0, tide: new Tide() };
    } else {
      const { run } = quest;
      run.tide.judge(run.had - (run.lives ?? quest.lives), run.crew + 1);
      this.bonus = Math.round(DEEPER.bonus(this.floor) * TEAM.uendelig.bonus ** run.crew);
      quest.run.left += this.bonus;
      quest.run.cleared++;
      quest.lives = quest.run.lives ?? quest.lives;
      quest.run.lives = null;
    }
    this.run = quest.run;
    this.run.had = quest.lives;
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.curtains = new Curtains(bane, this.group, [0.3, 0.3, 0.28]);
    this.bananas = new Bananas(this.group, bane.fruit, game.world.light);
    this.marks = new Marks(this.group);
    this.board = new Race(game, this.group, 'uendelig', { jump: 4 });
    this.exit = centre(bane.exit, 1);
    this.pipe = new Pipe(game, this.group, bane.pipe ? [centre(bane.pipe, 0)] : [], true);
    if (this.run.pipe > 0) this.pipe.take(); // det du har fra etasjen over, er med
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
    this.board.race(delta, !this.over && !game.scare, this.score, { time: run.left, team: this.net.company });
    this.gloom = (this.gloom ?? 1) + ((this.late ? DARK : this.dark ? BLACKOUT.light : 1) - (this.gloom ?? 1)) * Math.min(1, delta * (this.dark ? 5 : 1.6));
    game.world.setPower(this.gloom);
    thinFoes(game.monsters, head);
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
      for (const { hunter } of game.monsters) { hunter.wait = Math.min(hunter.wait, 0.5); hunter.choices.secretWalls = true; hunter.choices.chase = Math.min(DEEPER.last, hunter.choices.chase * (1 + 0.03 * delta)); }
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
    this.crowd();
    this.prowl(delta);
    this.outage(delta);
  }

  // Strømmen går én gang på noen av etasjene. Den går ikke mens noe er etter deg.
  outage(delta) {
    const { game, bane } = this;
    this.here += delta;
    if (!this.dark && this.here >= bane.blackout && game.monsters.every((m) => m.hunter.state !== 'jager')) { this.dark = true; this.back = this.here + (this.gloomy ?? BLACKOUT.lasts); this.gloomy = null; bane.blackout = Infinity; }
    else if (this.dark && this.here >= this.back) this.dark = false;
    else return;
    game.sound.once(this.dark ? 'feltav' : 'stot');
    game.shudder?.(this.dark ? 0.6 : 0.3, this.dark ? 300 : 90);
    if (this.dark) game.say('Lights out!', 2);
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

  // Et slag som ikke er på denne etasjen fra før, hentes mens dere spiller. De som alt er blitt til det hos den som styrer dem, får kroppen når den er her. Se tvganger.js.
  learnNow(kind) {
    const { monsters } = this.game;
    if (monsters.every((m) => m.figures[kind])) return Promise.resolve();
    this.lessons ??= new Map();
    if (!this.lessons.has(kind)) this.lessons.set(kind, this.game.recruit(kind).then((learn) => {
      if (this.gone) return;
      learn();
      this.game.cold = true;
      for (const m of monsters) if (m.name === kind) m.become(kind);
    }).catch((error) => { this.lessons.delete(kind); console.warn(kind, error); }));
    return this.lessons.get(kind);
  }

  // Jernrøret. Et slag sender et monster bakover og gjør det ør en stund, men det dør ikke. Etter noen slag ryker røret.
  armed(delta, hands, camera) {
    const { game, pipe, run } = this;
    if (pipe.find(hands)) {
      run.pipe = pipe.tough ?? DEEPER.pipe.hits; // et rør fra Produsenten kan vare lenger
      pipe.tough = null;
      game.sound.once('metall');
      game.shudder?.(0.7, 110);
      game.say(game.inVR ? 'Iron pipe!\nSwing it hard!' : game.clickShoots ? 'Iron pipe!\nPress E to swing' : 'Iron pipe!\nClick to swing', 3);
    }
    if (!pipe.owned) return;
    pipe.carry(delta, hands.R ?? null, game.inVR && !hands.R ? null : camera, Math.sqrt(game.big ?? 1));
    pipe.sings();
    if (!pipe.root.visible || !pipe.swinging || game.scare || game.trip || (game.inVR && game.arms.hands.R.touch)) return; // en hånd i gulvet er et skritt
    const { head } = game;
    for (const m of game.monsters) {
      if (!m.root.visible || m.away > 0 || m.sunk > 0.6) continue;
      const { x, z } = m.hunter;
      const [low, high] = [m.root.position.y + 0.1, m.root.position.y + 1.6 * m.kind.size];
      if (!pipe.strikes(m, x, z, low, high, 0.42 * m.kind.size)) continue;
      const at = pipe.contact(x, z, low, high);
      m.shove(head.x, head.z, DEEPER.pipe.far / Math.sqrt(m.kind.size));
      m.hunter.stun = Math.max(m.hunter.stun, DEEPER.pipe.stun);
      m.shaking = true;
      m.voice?.bite();
      game.spark(at, 20);
      game.sound.from('rorslag', at.toArray(), { level: 1.8, reach: 6, rate: 0.94 + 0.12 * Math.random() });
      game.shudder?.(1, 170, 'R');
      if (--run.pipe > 0) continue;
      pipe.drop();
      game.sound.once('metall', 0.9, undefined, 0.6);
      game.say('The pipe broke!', 2);
      return;
    }
  }

  pressSwing() { if (this.game.inVR || !this.pipe.owned || this.game.trip) return false; this.pipe.slash(); return true; }

  pressFire() { return this.pressSwing(); }

  // Når noe annet tar over bildet, er røret borte.
  sheathe() { this.pipe.root.visible = false; }

  get others() { return this.net.company ? this.net.pals.length : 0; }

  // Monstrene som bare er med når dere er flere. Den som styrer dem, vekker dem og legger dem til å sove igjen når en venn går.
  crowd() {
    const { game, net, others, run } = this;
    if (!net.asking) run.crew = others;
    game.monsters.forEach((m, i) => {
      if (!m.spare || (net.company && !net.twins[i]?.mine)) return;
      const wanted = others >= m.spare && i < net.pool;
      if (wanted && m.away === Infinity) { m.restart(game.head.x, game.head.z); m.hunter.wait = DEEPER.calm(this.floor); }
      if (wanted || m.away === Infinity || (net.company && m.hunter.state === 'jager')) return;
      game.crowd.stop(m);
      m.settle();
      m.banish();
      m.sunk = 1;
      m.root.visible = false;
    });
  }

  // Med jevne mellomrom får ett av dem teften av deg og går dit du er. Jo dypere du er, jo oftere skjer det, og jo kortere hviler de.
  prowl(delta) {
    const { game } = this;
    const { others, run: { tide } } = this;
    const ease = others ? tide.pause : 1;
    const rest = DEEPER.rest(this.floor) * TEAM.uendelig.rest ** others * ease;
    for (const { hunter } of game.monsters) hunter.tired = Math.min(hunter.tired, rest);
    this.nose += delta;
    if (this.nose < DEEPER.nose(this.floor) * TEAM.uendelig.nose ** others * ease) return;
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
    this.gone = true;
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
    this.board.dispose();
    giveBack(this.quest);
  }
}
