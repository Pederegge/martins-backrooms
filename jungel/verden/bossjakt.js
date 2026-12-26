// Bossjakt: de største monstrene etter hverandre i arenaen, på tid. Klokka går bare mens du slåss.
// Rekkefølgen og hvor vanskelig det er, står som BOSSES i lett.js.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { arenaMap, openGate, shutGate, standBoard } from './gladiator.js';
import { BOSSES } from './lett.js';
import { beat, clock, giveBack, recordOf, setAside } from './moduser.js';
import { BAD, DIM, ON, blank, write } from './teknikk.js';
import { Team } from './lagkamerater.js';
import { SKILLS } from '../monstre/evner.js';
import { CALM } from '../monstre/flokk.js';
import { KINDS } from '../monstre/monster.js';

// De store utgavene. second er slaget de lærer når de blir rasende, se monstre/monster.js. figure er figuren de er bygget av. dizzy er hvor lenge de blir satt ut av et slag, der 1 er som de andre.
const HARD = { dizzy: 0.35 };
Object.assign(KINDS, {
  storboss: { ...KINDS.stor, figure: 'stor', ...HARD, second: 'hornet', health: 15, size: 1.85, pitch: 0.5, choices: { ...KINDS.stor.choices, reach: 1.6 } },
  sagboss: { ...KINDS.miniboss, ...HARD, calls: [], health: 17 },
  kryperboss: { ...KINDS.kryper, figure: 'kryper', ...HARD, second: 'liten', calls: ['kryper'], health: 17, size: 1.6, pitch: 0.75, choices: { ...KINDS.kryper.choices, chase: 2, reach: 1.3 } },
  hornboss: { ...KINDS.hornet, figure: 'hornet', ...HARD, second: 'kjempe', health: 18, armour: 5, size: 1.75, pitch: 0.45, choices: { ...KINDS.hornet.choices, reach: 1.5 } },
  skjoldboss: { ...KINDS.skjold, ...HARD, second: 'stor', health: 19, shield: 7, size: 1.65, pitch: 0.55, choices: { ...KINDS.skjold.choices, reach: 1.4 } },
  kjempeboss: { ...KINDS.kjempe, figure: 'kjempe', ...HARD, second: 'hornet', health: 32, size: 2.3, pitch: 0.38, choices: { ...KINDS.kjempe.choices, reach: 1.9 } },
});

const LATER = ['sag', 'kryper', 'liten', 'hornet', 'kriger', 'kjempe']; // hentes mens du spiller, i den rekkefølgen de trengs
const ALL = BOSSES.order.length;
const HINT = 14;         // sekunder før du får høre om sverdet igjen

export const map = () => arenaMap('Boss rush', 'bossjakt', (quest) => new BossRush(quest));

export class BossRush {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, grit: 1, waiting: [], ready: new Set(['vanlig', 'stor']), hello: 'Pull out the sword.\nBeat all the bosses!' });
    setAside(quest);
    this.board = standBoard(quest);
    const water = bane.things.find((t) => t.type === 'sverd');
    this.spot = new THREE.Vector3((water.x + 0.5) * CELL, 0.6, (water.y + 0.5) * CELL + 3.4); // her dukker premiene opp
    this.fetch();
    this.team = new Team(this);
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
  }

  begin() {
    const { game, quest } = this;
    Object.assign(this, { state: 'sverd', beaten: 0, time: 0, wait: HINT, health: 1, best: recordOf('bossjakt').time ?? 0 });
    this.dropPrize();
    game.clearFoes();
    game.loseSkills();
    game.resetSword({ owned: false, power: 0 });
    quest.lives = BOSSES.lives;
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
    const { figure = this.boss.kind } = KINDS[this.boss.kind];
    if (this.ready.has(`uten ${figure}`)) { this.beaten++; if (this.beaten >= ALL) this.win(); return; }
    if (!this.ready.has(figure)) return; // ikke hentet ennå. Klokka står
    const { game, boss } = this;
    this.state = 'slag';
    this.left = Infinity;
    this.health = 1;
    this.bane.settings.danger = boss.danger;
    shutGate(game);
    const kinds = [boss.kind, ...(boss.helpers ?? []).filter((k) => this.ready.has(k))];
    game.crowd.pace = { ...CALM, ...boss.pace };
    game.wave(kinds.length, kinds, 3);
    game.sound.once('horn');
    game.sound.shine('stor', 24);
    this.cheer(5);
    game.say(boss.kind === 'sagboss' ? `${boss.name}!\nHit his shots back!` : `${boss.name}!`, 4);
  }

  fight(delta) {
    const { game, boss } = this;
    this.time += delta;
    const m = game.monsters.find((o) => o.name === boss.kind && o.away <= 0);
    if (m) {
      // Mister du et liv, er bossen like skadet når den kommer igjen.
      this.left = m.health = Math.min(m.health, this.left);
      this.health = Math.max(0, m.health / m.kind.health);
      return;
    }
    if (game.queue.includes(boss.kind)) return;
    // Bossen er slått, og da gir de små seg også.
    this.dropPrize();
    game.queue.length = 0;
    for (const o of game.monsters) if (o.away <= 0) game.fell(o);
    this.beaten++;
    this.team.won();
    this.health = 0;
    this.cheer(7);
    game.sound.once('jubel');
    if (this.beaten >= ALL) { this.win(); return; }
    if (boss.prize) {
      const free = Object.keys(SKILLS).filter((id) => !game.skills.owned.has(id) && !game.bracelet.waiting.includes(id));
      this.prize = this.quest.addItem(boss.prize, this.spot, boss.prize === 'evne' ? free[Math.floor(Math.random() * free.length)] : undefined);
    }
    game.say(`${this.beaten} of ${ALL} beaten!`, 3);
    this.state = 'pause';
    this.wait = BOSSES.rest;
  }

  win() {
    const { game } = this;
    const had = recordOf('bossjakt').time;
    const better = beat('bossjakt', { time: this.time, beaten: ALL }, ['time']) && (!had || this.time < had);
    this.state = 'ferdig';
    this.last = { better };
    this.best = recordOf('bossjakt').time;
    this.shut = true;
    game.sound.shine('stor', 16);
    game.sound.once('nokkel');
    game.say(`${better ? 'New record!' : 'You beat them all!'}\n${clock(this.time)}`, 9);
  }

  // Svarer ja når det var det siste livet.
  lose() {
    const { game, quest } = this;
    quest.lives--;
    if (quest.lives > 0) { game.say(`${quest.lives} ${quest.lives > 1 ? 'lives' : 'life'} left`, 4); return false; }
    beat('bossjakt', { beaten: this.beaten });
    const { beaten } = this;
    this.begin();
    game.say(`${beaten} of ${ALL} beaten.\nTry again!`, 7);
    return true;
  }

  reset() {}

  dropPrize() {
    const { quest, prize } = this;
    if (!prize) return;
    quest.group.remove(prize.mesh, prize.halo);
    quest.items = quest.items.filter((i) => i !== prize);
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
      pen.fillRect(512 - (ALL * 92) / 2 + i * 92 + 8, 352, 76, 30);
    }
    write(pen, best ? `BEST: ${clock(best)}` : 'NO RECORD YET', 512, 450, 64, '#ffc46a', { align: 'center', weight: 700 });
    map.needsUpdate = true;
  }

  leave() {
    this.gone = true;
    this.team.dispose();
    if (this.beaten) beat('bossjakt', { beaten: this.beaten });
    this.board.map.dispose();
    giveBack(this.quest);
  }
}
