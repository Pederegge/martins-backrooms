// De uendelige gangene: finn portalen ned til neste etasje. Hver etasje er ny, litt større og litt farligere. Hvor langt kommer du?
// Tallene står som DEEPER i lett.js, og gangene lages i ganger.js.
import * as THREE from 'three';
import { SKILLS } from '../monstre/evner.js';
import { Curtains, centre, halls, shuffled } from './ganger.js';
import { DEEPER } from './lett.js';
import { Explorers } from './utforskere.js';
import { beat, giveBack, setAside, tensionOf } from './moduser.js';
import { enter, openList } from './toppliste.js';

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

export async function map(portal = null) {
  const floor = portal?.floor ?? 1;
  const { sounds, style, colour, pools = 0, ...settings } = LOOKS[(floor - 1) % LOOKS.length];
  const wide = DEEPER.size(floor);
  const bane = halls({
    wide, high: Math.min(HIGHEST, wide - 1), style, colour, pools, nooks: 3 + Math.floor(floor / 3), solid: 3 + Math.floor(floor / 2),
    lamps: Math.max(0.45, 0.85 - 0.04 * floor), flicker: Math.min(0.5, 0.15 + 0.04 * floor), apart: wide > 17 ? 4 : 3,
  });
  // Veien ned står blant de rutene som er lengst unna.
  const far = [...bane.inside].filter((c) => !bane.waterAt(c.x, c.y)).sort((a, b) => b.far - a.far);
  const exit = far[Math.floor(Math.random() * Math.min(5, far.length))];
  bane.things.push({ type: 'portal', x: exit.x, y: exit.y, colour: 'gronn', turn: 2, to: 'uendelig', floor: floor + 1 });
  const free = shuffled(bane.inside.filter((c) => c.far >= AWAY && Math.hypot(c.x - exit.x, c.y - exit.y) > 1.5));
  for (const kind of DEEPER.floors[Math.min(floor, DEEPER.floors.length) - 1]) bane.things.push({ type: 'monster', kind, ...pick(free.splice(0, 1)[0]) });
  for (const sound of sounds) bane.things.push({ type: 'lyd', sound, ...pick(free.splice(0, 1)[0]) });
  if (floor > 1) bane.things.push({ type: 'take', ...pick(free.splice(0, 1)[0]) });
  Object.assign(bane, { name: 'Endless halls', key: 'uendelig', level: floor, exit, treasure: free.splice(0, 2), prowled: true, fierce: DEEPER.fierce(floor), gentle: { calm: DEEPER.calm(floor), rush: 0.35, scent: 2, restless: DEEPER.restless(floor), later: 6, turns: floor < 7 ? 5 : 0 } });
  bane.settings = { ...bane.settings, ...settings, darkness: Math.min(0.42, settings.darkness + 0.02 * floor), surprises: floor > 3 ? 2 : 1, danger: 0 };
  bane.chapter = (quest) => new Endless(quest);
  return bane;
}

const pick = ({ x, y }) => ({ x, y });

export class Endless {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, floor: bane.level, time: 0, spent: 0 });
    // Livene og evnene du finner, følger deg nedover. Bare den første etasjen begynner på nytt.
    if (this.floor === 1 || !quest.aside) {
      setAside(quest);
      quest.lives = DEEPER.lives;
      this.before = quest.reached; // så langt kom du forrige gang
      quest.reached = null;
    }
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.curtains = new Curtains(bane, this.group, [0.3, 0.3, 0.28]);
    this.exit = centre(bane.exit, 1);
    const [first, second] = bane.treasure.map((c) => centre(c, 0.55));
    const free = Object.keys(SKILLS).filter((id) => !game.skills.owned.has(id) && !game.bracelet.waiting.includes(id));
    if (first && free.length) quest.addItem('evne', first, shuffled(free)[0]);
    if (second && this.floor % LUCKY === 0 && quest.lives < MOST) quest.addItem('liv', second);
    this.pals = new Explorers(this);
    if (this.floor === 1) openList('uendelig');
    beat('uendelig', { floor: this.floor });
  }

  get hello() { return this.before ? `You got to floor ${this.before}.\nTry again!` : this.floor > 1 ? `Floor ${this.floor}` : 'Find the green portal.\nHow deep can you get?'; }

  // Hvor langt det er til portalen, i luftlinje. Da vet du om du går riktig vei.
  get lines() {
    const { head } = this.game;
    return [`Floor ${this.floor}`, `${Math.round(Math.hypot(this.exit.x - head.x, this.exit.z - head.z))} m`];
  }

  get late() { return this.time > DEEPER.patience(this.floor); }

  get mood() { return { ...tensionOf(this.game, Math.min(0.5, 0.2 + 0.03 * this.floor + (this.late ? 0.2 : 0))), heat: Math.min(1, (this.floor - 1) / 10) }; }

  update(delta) {
    const { game } = this;
    const before = this.late;
    this.time += delta;
    this.spent += delta;
    this.curtains.update(delta, [game.head, ...game.hunters, ...this.pals.walkers], game.sound);
    this.pals.update(delta);
    if (this.late && !before) { game.sound.once('alarm'); game.say('They found you. RUN!', 3); }
    if (!this.over) return;
    // Alle livene er brukt. Nå begynner det på øverste etasje igjen.
    this.over = false;
    this.quest.reached = this.floor;
    game.startTrip('kart', { ...this.bane.den, to: 'uendelig', floor: 1, turn: 0 });
  }

  // Et monster tok deg. Du begynner på etasjen igjen til livene er brukt opp.
  lose() {
    const { game, quest } = this;
    quest.lives--;
    this.time = 0;
    if (quest.lives > 0) return;
    this.over = true;
    game.loseSkills();
  }

  reset() {}

  leave() {
    // Tiden for hele turen følger med nedover. Lista får den når du er tatt eller går hjem.
    const { quest } = this;
    quest.delved = (this.floor === 1 ? 0 : quest.delved ?? 0) + this.spent;
    const to = this.game.travelling?.target;
    if (to?.to !== 'uendelig' || to.floor === 1) enter('uendelig', { floor: this.floor, time: quest.delved });
    this.pals.dispose();
    this.curtains.dispose();
    giveBack(this.quest);
  }
}
