// Du henter en venn som gikk tapt i arenaen. Den henger i strålen over sanden, og du må slå hele flokken for å få den ned.
// Hit kommer du fra steinen, se steinen.js. Du kan prøve så mange ganger du vil, og ingen flere kan gå tapt.
import * as THREE from 'three';
import { loadApes } from './ape.js';
import { FRIENDS, Mate } from './apeliv.js';
import { CELL } from './bane.js';
import { MIDDLE, arenaMap, shutGate } from './gladiator.js';
import { broughtBack, gang } from './lagret.js';
import { LIVES } from './lett.js';
import { giveBack, setAside } from './moduser.js';
import { note } from './funn.js';
import { Beam, Friends } from './venner.js';

export const FOES = ['kryper', 'sag', 'vanlig', 'kriger', 'stor', 'liten', 'sag']; // i den rekkefølgen de kommer
const MOST = 3;               // så mange kan være oppe samtidig. Én mindre for hver gang du går i bakken, ned til én
const PACE = { pause: 0.6, windup: 1, steady: 1, together: 2, tricks: true };
const MERCY = { pause: 0.4, windup: 0.15 };
const [HANGS, SWAYS] = [2.7, 0.22]; // så høyt henger den, og så mye svinger den
const BEGINS = 5;             // sekunder du får se den først
const [FALLS, LEAVES] = [1.3, 6.5]; // så lenge bruker den ned, og så lenge er dere der etterpå
const SHIELD = 2;             // skjoldet du får låne
const V = (...a) => new THREE.Vector3(...a);

export const map = () => arenaMap('The rescue', 'henting', (quest) => new Rescue(quest));

export class Rescue {
  constructor(quest) {
    const { game, bane } = quest;
    const { lost } = gang();
    this.who = FRIENDS[game.journey?.target.friend] ?? FRIENDS[lost[0]] ?? FRIENDS[0];
    Object.assign(this, { quest, game, bane, state: 'ser', time: 0, falls: 0, hello: `Get ${this.who.name} down!` });
    setAside(quest);
    quest.lives = LIVES;
    game.resetSword({ owned: true, power: 3, blaster: true, shield: SHIELD });
    const from = bane.start();
    const home = { x: (from.x + 0.5) * CELL, z: (from.y + 0.5) * CELL, r: 4.5 };
    this.friends = new Friends(quest, null, { home, ids: FRIENDS.map((f) => f.id).filter((id) => id !== this.who.id && !lost.includes(id)) });
    this.friends.scares = () => game.monsters.filter((m) => m.root.visible && m.sunk < 0.5 && m.away <= 0).map((m) => m.hunter);
    this.beam = new Beam(quest.group, 1.05);
    game.sound.prepare?.('horn', 'jubel', 'straale', 'loft', 'sjimp-skrik', 'sjimp-glad');
    const place = { home, pals: [], perches: [], ground: () => 0, free: () => true };
    loadApes().then((file) => {
      if (this.gone) return;
      this.captive = new Mate(file, game.figureLight, quest.group, place, { x: MIDDLE.x, z: MIDDLE.z, who: this.who, sound: game.sound });
      this.captive.chimp.figure.uniforms.uAura.value.set(0.01, 0.04, 0.03);
      game.cold = true;
    }).catch((error) => { console.error(error); game.onTrouble?.(error); });
  }

  // To korte linjer til klokka på håndleddet.
  get lines() { return this.state === 'slag' ? [`Save ${this.who.name}`, `${this.game.foes} left`] : [this.state === 'ser' ? 'Get ready' : 'You did it', this.who.name]; }

  get mood() {
    const on = this.state === 'slag';
    return { tension: on ? 0.8 : 0.3, hunted: on && this.game.hunters.some((h) => h.state === 'jager'), heat: 0.6 };
  }

  update(delta) {
    const { game, state } = this;
    this.time += delta;
    this.friends.update(delta);
    this.hang(delta);
    if (state === 'ser' && this.time > BEGINS) this.send(FOES);
    else if (state === 'slag') {
      this.friends.help(delta);
      if (!game.foes) this.won();
    } else if (state === 'fri' && this.time > LEAVES && !game.trip) {
      this.state = 'ferdig';
      game.whisk({ to: 'jungel', dark: true, rescued: this.who.id });
    }
  }

  next(state) { this.state = state; this.time = 0; }

  send(kinds) {
    const { game, falls } = this;
    this.next('slag');
    this.bane.settings.danger = Math.max(0.3, 0.9 - 0.2 * falls);
    shutGate(game);
    game.crowd.pace = { ...PACE, pause: PACE.pause + MERCY.pause * falls, windup: PACE.windup + MERCY.windup * Math.min(4, falls), tricks: falls < 2, together: falls ? 1 : PACE.together };
    game.wave(kinds.length, kinds, Math.max(1, MOST - falls));
    game.sound.once('horn');
    game.sound.shine('jakt', 14);
    game.world.arena?.cheer(5);
  }

  // Den henger i strålen og spreller, og roper når du er i fare.
  hang(delta) {
    const { captive: m, game: { head } } = this;
    if (!m) return;
    const { chimp } = m;
    if (this.state === 'fri' || this.state === 'ferdig') {
      if (this.freed) return;
      const down = Math.min(1, this.time / FALLS);
      chimp.ground = this.high * (1 - down * down);
      this.beam.set(0.5 * (1 - down), MIDDLE.x, 0, MIDDLE.z);
      chimp.update(delta, head, { look: head, mood: 'laugh', hands: { L: m.at(0.35, 1.05, 0.1), R: m.at(-0.35, 1.05, 0.1) } });
      if (down === 1) this.free();
      return;
    }
    this.clock = (this.clock ?? 0) + delta;
    const t = this.clock;
    this.high = HANGS + SWAYS * Math.sin(t * 1.3);
    chimp.ground = this.high;
    m.turn(delta, head.x, head.z, 1.5);
    const kick = 0.12 * Math.sin(t * 6);
    chimp.update(delta, head, { look: head, mood: this.state === 'ser' ? 'sad' : 'horror', hands: { L: m.at(0.36, 0.75 + kick, 0.18), R: m.at(-0.36, 0.75 - kick, 0.18) } });
    // Et eget lys foran, og mindre tåke, så du ser hvem du skal redde tvers over arenaen.
    const { uHazeMix, uLamp, uLampAt } = chimp.figure.uniforms;
    uHazeMix.value *= 0.3;
    uLamp.value.set(1.1, 1.15, 1);
    uLampAt.value.set(head.x - MIDDLE.x, 0, head.z - MIDDLE.z).setLength(1.3);
    uLampAt.value.x += MIDDLE.x;
    uLampAt.value.y = this.high + 1.6;
    uLampAt.value.z += MIDDLE.z;
    this.beam.set(0.13 + 0.03 * Math.sin(t * 3), MIDDLE.x, 0, MIDDLE.z);
    this.calls = (this.calls ?? 2) - delta;
    if (this.calls < 0) { this.calls = 6 + 6 * Math.random(); m.cry('sjimp-skrik', 1.5); }
  }

  // Nede på sanden er den en av dere igjen.
  free() {
    const { captive: m, game, who } = this;
    this.freed = true;
    this.beam.set(0);
    const { x, z, chimp: { heading } } = m;
    m.dispose();
    this.captive = null;
    if (!this.friends.file) return; // de andre er ikke hentet, men den er reddet likevel
    this.friends.join(who.id, { x, z, heading }).begin('tumble');
    game.sound.from('sjimp-glad', [x, 0.8, z], { level: 1.6, reach: 8 });
    for (const f of this.friends.mates) if (f.id !== who.id) f.begin('hop', { length: 4 });
  }

  won() {
    const { game, who } = this;
    this.next('fri');
    broughtBack(who.id);
    note(`venn-${who.name}`);
    game.sound.once('jubel');
    game.sound.once('loft');
    game.world.arena?.cheer(8);
    game.say(`${who.name} is free!`, 4);
  }

  // Du gikk i bakken. De som er slått, er slått, og resten har det roligere.
  lose() {
    const { game } = this;
    if (this.state !== 'slag') return false;
    this.falls++;
    const left = game.foesLeft;
    game.clearFoes();
    game.refill?.();
    this.send(left.length ? left : FOES.slice(0, 1));
    game.say(`${this.who.name} still needs you!`, 4);
    return false;
  }

  leave() {
    this.gone = true;
    this.friends.dispose();
    this.captive?.dispose();
    this.beam.dispose();
    giveBack(this.quest);
  }
}
