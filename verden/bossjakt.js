// Bossjakt: de største monstrene etter hverandre i arenaen, på tid. Klokka går bare mens du slåss.
// Rekkefølgen og hvor vanskelig det er, står som BOSSES i lett.js, og hva hver av dem kan, i monstre/bosser.js.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { HUGE, MIDDLE, arenaMap, openGate, shutGate, standBoard } from './gladiator.js';
import { BOSSES } from './lett.js';
import { livesOf, rules } from './nivaa.js';
import { beat, clock, giveBack, recordOf, setAside } from './moduser.js';
import { enter, openList } from './toppliste.js';
import { BAD, DIM, ON, blank, write } from './teknikk.js';
import { Team } from './lagkamerater.js';
import { SKILLS } from '../monstre/evner.js';
import { CALM } from '../monstre/flokk.js';
import { PACKED } from '../monstre/kampspill.js';
import { Meal } from '../monstre/sluk.js';
import { KINDS } from '../monstre/monster.js';
import { Brood } from '../monstre/yngel.js';
import { livesOf } from './nivaa.js';
import { livesIn } from './valg.js';

const LATER = ['golem', 'sag', 'bamse', 'edderkopp', 'krabbe', 'kryper', 'bukk', 'kriger', 'sagmann', 'orm', 'flaggermus', 'mutant', 'romvesen', 'kjempe', 'liten']; // hentes mens du spiller, i den rekkefølgen de trengs
const ALL = BOSSES.order.length;
const RECORD = 'bossjakt15'; // en ny rekord begynner når det blir flere bosser
const SHIELDS = [2, 6, 10]; // etter disse bossene ligger det en del til skjoldet i sanden, aldri samtidig med en sverddel
const HINT = 14;         // sekunder før du får høre om sverdet igjen

export const map = () => arenaMap('Boss rush', 'bossjakt', (quest) => new BossRush(quest));

export class BossRush {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, grit: 1, giants: {}, waiting: [], ready: new Set(['vanlig', 'stor']), hello: 'Pull out the sword.\nBeat all the bosses!' });
    openList('bossjakt');
    setAside(quest);
    this.board = standBoard(quest);
    const water = bane.things.find((t) => t.type === 'sverd');
    this.spot = new THREE.Vector3((water.x + 0.5) * CELL, 0.6, (water.y + 0.5) * CELL + 3.4); // her dukker premiene opp
    this.fetch();
    this.team = new Team(this);
    this.meal = new Meal(game, this.team);
    this.brood = new Brood(game);
    this.begin();
  }

  // Henter figurene, én om gangen. Kommer en av dem ikke fram, hoppes den bossen over.
  async fetch() {
    for (const kind of LATER) {
      const learn = await this.game.recruit(kind).catch((error) => console.warn(kind, error));
      if (this.gone) return;
      if (learn) this.waiting.push([kind, learn]);
      else this.ready.add(`uten ${kind}`);
    }
    for (const [name, Kind] of Object.entries(HUGE)) {
      const one = await Kind.make(this.game).catch((error) => console.warn(name, error));
      if (this.gone) { one?.dispose(); return; }
      if (one) this.waiting.push([name, () => { this.giants[name] = one; }]);
      else this.ready.add(`uten ${name}`);
    }
  }

  begin() {
    const { game, quest } = this;
    Object.assign(this, { state: 'sverd', beaten: 0, time: 0, wait: HINT, health: 1, best: recordOf(RECORD).time ?? 0 });
    this.dropPrize();
    this.drop(this.shield);
    this.shield = null;
    this.meal.reset();
    this.brood.stop();
    this.huge?.clear();
    game.clearFoes();
    game.loseSkills();
    game.resetSword({ owned: false, power: 0 });
    quest.lives = livesIn('bossjakt', livesOf);
    this.team.begin();
    game.unlock();
  }

  get boss() { return BOSSES.order[Math.min(this.beaten, ALL - 1)]; }

  get lines() {
    if (this.state === 'sverd') return ['Pull out', 'the sword'];
    if (this.state === 'ferdig') return ['All beaten', clock(this.time)];
    return [this.state === 'slag' ? this.boss.name : `Boss ${this.beaten + 1} of ${ALL}`, clock(this.time)];
  }

  get mood() {
    const fighting = this.state === 'slag';
    return { tension: fighting ? 0.7 + 0.05 * this.beaten : 0.2, hunted: fighting, heat: Math.min(1, this.beaten / (ALL - 1)) };
  }

  update(delta) {
    const { game, state } = this;
    this.wait -= delta;
    this.team.update(delta);
    this.meal.update(delta, state === 'slag');
    this.huge?.update(delta);
    if (this.shut && state === 'ferdig') this.shut = !openGate(game);
    // Nye figurer settes inn når ingen slåss, én for hvert bilde.
    if (state !== 'slag' && this.waiting.length) {
      const [kind, learn] = this.waiting.shift();
      learn();
      this.ready.add(kind);
    }
    if (state === 'sverd') {
      if (game.sword.owned) {
        game.sword.power = BOSSES.power;
        game.gainBlaster();
        this.rest();
      }
    } else if (state === 'pause' && this.wait <= 0) this.next();
    else if (state === 'slag') this.fight(delta);
    this.draw();
  }

  rest() {
    this.state = 'pause';
    this.wait = BOSSES.rest;
    this.cheer(4);
  }

  next() {
    const { figure = this.boss.kind } = KINDS[this.boss.kind] ?? {};
    if (this.ready.has(`uten ${figure}`)) { this.beaten++; if (this.beaten >= ALL) this.win(); return; }
    if (!this.ready.has(figure)) return; // ikke hentet ennå. Klokka står
    const { game, boss } = this;
    this.state = 'slag';
    this.left = Infinity;
    this.health = 1;
    this.bane.settings.danger = boss.danger;
    shutGate(game);
    this.huge?.clear();
    this.huge = this.giants[boss.kind] ?? null;
    const { huge } = this;
    const kinds = huge ? [] : [boss.kind];
    game.crowd.pace = { ...CALM, ...boss.pace };
    game.wave(kinds.length, kinds, PACKED);
    this.brood.begin(boss.brood && this.ready.has(KINDS[boss.brood.kind].figure ?? boss.brood.kind) ? boss.brood : null);
    if (huge) huge.rouse(boss.blows * rules().tough, MIDDLE);
    game.sound.once('horn');
    game.sound.shine('stor', 24);
    this.cheer(5);
    game.say(boss.kind === 'sagboss' ? `${boss.name}!\nHit his shots back!` : `${boss.name}!`, 4);
  }

  fight(delta) {
    const { game, boss } = this;
    this.time += delta;
    const { huge } = this;
    if (huge?.alive) {
      this.health = huge.boss.health / huge.boss.whole;
      this.brood.update(delta, huge.state === 'opp' ? null : { x: huge.x, z: huge.z, angry: huge.boss.fury, wide: 2 });
      return;
    }
    const m = game.monsters.find((o) => o.name === boss.kind && o.away <= 0);
    if (m) {
      // Mister du et liv, er bossen like skadet når den kommer igjen.
      this.left = m.health = Math.min(m.health, this.left);
      this.health = Math.max(0, m.health / (m.whole ?? m.kind.health));
      this.brood.update(delta, m.sunk > 0 ? null : { x: m.hunter.x, z: m.hunter.z, angry: m.fury, wide: 0.4 * m.kind.size });
      return;
    }
    if (game.queue.includes(boss.kind)) return;
    // Bossen er slått, og da gir de små seg også.
    this.dropPrize();
    game.queue.length = 0;
    this.brood.stop();
    for (const o of game.monsters) if (o.away <= 0) game.fell(o, null, false);
    this.beaten++;
    this.team.won();
    this.health = 0;
    this.cheer(7);
    game.sound.once('jubel');
    if (this.beaten >= ALL) { this.win(); return; }
    if (boss.prize) {
      const free = Object.keys(SKILLS).filter((id) => !game.skills.owned.has(id) && !game.bracelet.waiting.includes(id));
      const prize = boss.prize === 'evne' && !free.length ? 'liv' : boss.prize; // har du alle evnene, får du et liv
      this.prize = this.quest.addItem(prize, this.spot, prize === 'evne' ? free[Math.floor(Math.random() * free.length)] : undefined);
    }
    // Ligger det en fra før, får den ligge. Den du ikke har tatt, er ikke borte.
    if (game.gainShield && SHIELDS.includes(this.beaten) && (!this.shield || this.shield.taken)) this.shield = this.quest.addItem('skjold', this.spot.clone().add(new THREE.Vector3(1.6, 0.35, 0)));
    game.say(`${this.beaten} of ${ALL} beaten!`, 3);
    game.refill?.(); // fullt magasin til neste boss
    this.state = 'pause';
    this.wait = BOSSES.rest;
  }

  win() {
    const { game } = this;
    const had = recordOf(RECORD).time;
    const better = beat(RECORD, { time: this.time, beaten: ALL }, ['time']) && (!had || this.time < had);
    const place = enter('bossjakt', { beaten: ALL, time: this.time });
    this.state = 'ferdig';
    this.last = { better };
    this.best = recordOf(RECORD).time;
    this.shut = true;
    game.sound.shine('stor', 16);
    game.sound.once('nokkel');
    game.say(`${place === 1 ? 'New record!' : 'You beat them all!'}\n${clock(this.time)}`, 9);
  }

  // Svarer ja når det var det siste livet.
  lose() {
    const { game, quest } = this;
    quest.lives--;
    if (quest.lives > 0) { game.say(`${quest.lives} ${quest.lives > 1 ? 'lives' : 'life'} left`, 4); return false; }
    this.list();
    const { beaten } = this;
    this.begin();
    game.say(`${beaten} of ${ALL} beaten.\nTry again!`, 7);
    return true;
  }

  // Runden stoppet før alle var slått.
  list() {
    beat(RECORD, { beaten: this.beaten });
    enter('bossjakt', { beaten: this.beaten, time: this.time });
  }

  reset() {}

  drop(item) {
    if (!item) return;
    this.quest.group.remove(item.mesh, item.halo);
    this.quest.items = this.quest.items.filter((i) => i !== item);
  }

  dropPrize() {
    this.drop(this.prize);
    this.prize = null;
  }

  cheer(seconds) {
    this.game.world.arena.cheer(seconds);
    this.game.sound.once('jubel');
  }

  // Tavla på tribunen: hvem du slåss mot, hvor mye den har igjen, og tiden.
  draw() {
    const { state, time, beaten, health, last } = this;
    const { best } = this;
    const seen = [state, Math.floor(time), beaten, Math.round(health * 40), best].join();
    if (seen === this.seen) return;
    this.seen = seen;
    const { pen, map } = this.board;
    blank(pen, 1024, 512);
    const title = state === 'slag' ? this.boss.name.toUpperCase() : state === 'ferdig' ? (last.better ? 'NEW RECORD' : 'ALL BEATEN') : 'BOSS RUSH';
    write(pen, title, 512, 66, 84, state === 'slag' ? BAD : ON, { align: 'center', weight: 800 });
    pen.fillStyle = '#3a1512';
    pen.fillRect(80, 132, 864, 56);
    pen.fillStyle = '#ff5a4a';
    if (state === 'slag') pen.fillRect(80, 132, 864 * health, 56);
    write(pen, clock(time), 512, 268, 124, ON, { align: 'center', weight: 700 });
    // En rute for hver boss.
    for (let i = 0; i < ALL; i++) {
      pen.fillStyle = i < beaten ? ON : DIM;
      pen.fillRect(80 + (i * 864) / ALL + 6, 352, 864 / ALL - 12, 30);
    }
    write(pen, best ? `BEST: ${clock(best)}` : 'NO RECORD YET', 512, 450, 64, '#ffc46a', { align: 'center', weight: 700 });
    map.needsUpdate = true;
  }

  leave() {
    this.gone = true;
    this.brood.stop();
    for (const o of Object.values(this.giants)) o.dispose();
    this.team.dispose();
    if (this.beaten && this.state !== 'ferdig') this.list();
    this.board.map.dispose();
    giveBack(this.quest);
  }
}
