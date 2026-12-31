// Den siste, store kampen: Pip har skjønt at himmelen er en skjerm, og kobler laptopen sin rett i muren, se oppdagelse.js.
// Du, Bo og Kiki holder vaktene unna mens Pip hacker, i tre omganger som blir lengre og verre. For hver omgang ryker mer av illusjonen, og mesteren, den beste gladiatoren de har, kommer ut av den store døra. Han kommer én gang til i den siste omgangen.
// Når Pip er inne, blir alle borte, for de var aldri ekte.
// Blir Pip slått over ende, stopper hackingen og går litt tilbake, men den kan aldri mislykkes.
import * as THREE from 'three';
import * as look from './flater.js';
import { BAD, DIM, ON, blank, write } from './teknikk.js';
import { Laptop, typing } from './laptop.js';
import { gap } from './smaatt.js';
import { CALM } from '../monstre/flokk.js';

const PLACE = { x: 33, z: 18.02 };             // inntil muren, midt imot der du kom inn
const DESK = { x: 33, z: 19.06 };              // der Pip står
const OPENS = 1.2;                             // sekunder Pip bruker på å åpne den
export const RIG = { y: 0.4, z: 0.46, legs: 0.4, wire: [0.32, 0.2, -0.6] }; // der laptopen står, målt fra PLACE, og der den er koblet til muren
const TYPES = [14, 18, 24];                    // så lenge hacker Pip i hver omgang
const SLIPS = 2.5;                             // og så mye går tapt når Pip blir slått over ende
const BEGINS = 4.2;                            // sekunder før de første kommer, så Pip rekker å si hva som skal skje
const LATE = 12;                               // kommer Pip ikke fram, går det likevel etter så lenge
const HUNTS = [2, 4];                          // sekunder mellom hver gang en av dem går etter Pip
// Hvem som kommer i hver omgang, og hva som ryker når den er ferdig. Blir det tomt før Pip er ferdig, kommer det en vakt til.
const BOSS = 'mester';
const ROUNDS = [[BOSS, 'vakt', 'vakt'], ['vakt', 'kriger', 'vakt', 'kryper', 'skjold'], [BOSS, 'vakt', 'vakt', 'kriger', 'vakt', 'liten']];
const BIG = [BOSS, 'kjempe'];
const PARTS = ['SKY', 'WALLS', 'SAND'];
const TORN = [0, 0.16, 0.34, 0.5];             // så mye av himmelen er borte etter hver omgang, fra 0 til 1
const [MOST, KEPT] = [3, 2];                   // så mange er oppe samtidig, og så mange i køen blir med til neste omgang
const MERCY = 3;                               // for hvert liv du mister, kommer det én færre, til det er så få igjen
const EMPTY = 2.5;                             // sekunder det er tomt før det kommer en vakt til
const PACE = { pause: 1.15, windup: 1.35, steady: 1 };
const SPARED = 0.7;                            // sekunder etter at Pip er trygg igjen, før en ny går etter deg. Du skal kunne løpe bort og hjelpe uten å bli tatt bakfra
const FLICKERS = 1.1;                          // så lenge varer hvert flimmer
const [W, H] = [512, 358];
const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;

export class Hack {
  constructor(fight) {
    const { quest, friends } = fight;
    const { game } = quest;
    Object.assign(this, { fight, game, friends, time: 0, round: 0, typed: 0, late: 0, tick: 0, wait: 4, falls: 0, calm: 0, shook: 9, shown: '', done: false, desk: DESK });
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.group = new THREE.Group();
    this.group.position.set(PLACE.x, game.bane.groundAt(PLACE.x, PLACE.z + RIG.z), PLACE.z);
    this.laptop = new Laptop(this.map, RIG);
    this.laptop.group.position.set(0, RIG.y, RIG.z);
    this.laptop.open(0);
    this.keys = this.group.position.clone().add(this.laptop.group.position);
    // Et grønt skinn, så du finner den fra andre siden av arenaen.
    this.halo = look.billboards([{ place: [0, 1.2, 0.5, 0], size: [7, 7], tint: [0.2, 1.3, 0.65, 3] }], look.halo());
    this.group.add(this.laptop.group, this.halo);
    quest.group.add(this.group);
    this.draw();
    game.sound.prepare?.('knapp', 'holo', 'feltav');
    this.noise('holo', 0.8, { level: 1.2, reach: 12 });
    friends.post = (mate) => this.post(mate);
    this.pip?.cry('sjimp-rop', 1.6);
    game.say('“Cover me!\nI can break this!”', 3.8, 'pip');
    const [x, z] = [PLACE.x - 2.6, PLACE.z + 3.4];
    game.offerBazooka?.(V(x, game.bane.groundAt(x, z), z));
    game.sound.shine('stor', 60);
    this.back = BEGINS;
  }

  noise(name, y, more) { this.game.sound.from(name, [PLACE.x, y, PLACE.z + 0.4], more); }

  // Figuren kan være borte et øyeblikk, for den lastes inn etter at man fortsetter fra lagringen.
  get pip() { return this.friends.left.find((m) => m.id === 2); }

  // Mesteren, eller kjempen hvis figuren ikke kom fram. Den er sann også når han står i køen.
  get boss() {
    const { monsters, queue } = this.game;
    return monsters.find((m) => BIG.includes(m.name) && m.away <= 0) ?? (queue.some((k) => BIG.includes(k)) ? {} : null);
  }

  // Bare Pip har en fast plass. De andre slåss.
  post(mate) {
    if (mate.id !== 2) return null;
    return { ...DESK, close: 0.2, slack: 0.25, speed: 4.4, act: 'type', more: { keys: (time) => typing(this.keys, time), at: V(PLACE.x, RIG.y + 0.04, PLACE.z + RIG.z), screen: V(PLACE.x, RIG.y + 0.25, PLACE.z + RIG.z - 0.2) } };
  }

  // Slipper løs fiendene i denne omgangen.
  send() {
    const { game } = this;
    const { falls, round } = this;
    const can = game.monsters.some((m) => m.boss && m.figures.mester);
    const busy = Boolean(this.sent && this.boss); // han er her fortsatt, eller på vei
    const all = ROUNDS[round].filter((k) => k !== BOSS || !busy).map((k) => (k === BOSS && !can ? 'kjempe' : k));
    const kinds = all.slice(0, Math.max(MERCY, all.length - falls));
    const most = falls ? MOST - 1 : MOST;
    if (!this.sent) game.wave(kinds.length, kinds, most); else game.queue.splice(0, Infinity, ...kinds, ...game.queue.slice(0, KEPT));
    this.sent = true;
    this.big = round === ROUNDS.length - 1;    // den store er på vei, og den skal rett mot Pip
    if (game.crowd) game.crowd.pace = { ...CALM, ...PACE, pause: PACE.pause + 0.3 * Math.min(3, falls), windup: PACE.windup + 0.1 * Math.min(3, falls) };
    this.fight.alarm(round > 0);
    game.sound.once('horn');
    if (!round && !falls) game.say('The last fight!\nProtect Pip!', 3.5);
  }

  // Du mistet et liv. Fiendene er borte et øyeblikk, og Pip fortsetter der det slapp.
  again() { this.sent = false; this.back = 5; this.falls++; }

  update(delta) {
    const { game, friends, pip } = this;
    this.time += delta;
    this.laptop.open(smooth(this.time, 0, OPENS));
    friends.turns[2] = 9;                       // ingen lyn mens Pip har hendene fulle
    if (this.back > 0 && (this.back -= delta) <= 0) this.send();
    this.flicker(delta);
    if (this.done) return;
    // Det skal aldri bli stille så lenge Pip holder på.
    this.calm = this.sent && !game.foes ? this.calm + delta : 0;
    if (this.calm > EMPTY) { this.calm = 0; game.queue.push('vakt'); }
    const boss = this.big && this.boss?.away <= 0 && !this.boss.entry && this.boss;
    if (boss) { this.big = false; friends.next(boss, 2, 8); boss.voice.once('uhyre', 1.3, undefined, 0.9); }
    // En av dem går etter Pip. Det er den du må stoppe.
    this.wait -= delta;
    if (pip && this.wait < 0 && !pip.hunter && pip.act?.name === 'type') {
      this.wait = HUNTS[0] + (HUNTS[1] - HUNTS[0]) * Math.random();
      const [m] = friends.able().sort((a, b) => gap(a.hunter, pip) - gap(b.hunter, pip));
      if (m) friends.chase(m, pip);
    }
    if (pip?.hunter && game.crowd) game.crowd.pause = Math.max(game.crowd.pause, SPARED);
    const down = pip?.act?.name === 'knocked';
    if (down && !this.down) { game.say('Pip is down!\nProtect Pip!', 2.5); this.typed = Math.max(0, this.typed - SLIPS); }
    if (down) pip.health = 2;                     // så Pip reiser seg fort igjen hver gang
    this.down = down;
    const there = pip?.act?.name === 'type';
    this.late = there || down ? 0 : this.late + delta;
    if (this.time > OPENS && (there || this.late > LATE)) {
      this.typed += delta;
      this.tick -= delta;
      if (this.tick < 0) { this.tick = 0.09 + 0.12 * Math.random(); this.noise('knapp', 0.7, { level: 0.6, rate: 1.7 + 0.5 * Math.random(), reach: 5 }); }
    }
    if (this.typed > TYPES[this.round]) this.next();
    this.draw();
  }

  // En omgang er ferdig.
  next() {
    const { game } = this;
    this.typed = 0;
    this.round++;
    this.shook = 0;
    this.noise('holo', 1, { level: 1.6, reach: 14 });
    game.sound.once('feltav');
    game.shudder?.(0.6, 500);
    if (this.round < ROUNDS.length) {
      game.say(this.round === 1 ? 'The sky is breaking!\nKeep them away!' : this.boss ? 'More guards!\nProtect Pip!' : 'The champion is back!\nProtect Pip!', 3.5);
      this.send();
      return;
    }
    // Pip er inne. De som er igjen, var aldri ekte.
    this.done = true;
    this.fight.alarm(false);
    game.queue.length = 0;
    for (const m of game.monsters) if (m.root.visible && m.away <= 0) game.spark?.(V(m.hunter.x, m.root.position.y + 0.8 * m.kind.size, m.hunter.z), 60);
    this.friends.calm();                       // ingen skal stå igjen med en fiende som ikke finnes
    for (const mate of this.friends.left) mate.foe = null;
    this.friends.post = null;
    game.clearFoes?.();
    this.pip?.cry('sjimp-glad', 1.8);
    game.say('They were never real!', 3.5);
    this.draw();
  }

  // Himmelen flimrer: hullene åpner seg og lukker seg igjen, litt større for hver gang.
  flicker(delta) {
    this.shook += delta;
    const rest = TORN[this.round];
    const big = 0.12 + 0.08 * this.round;
    const k = Math.min(1, this.shook / FLICKERS);
    this.game.world.arena?.illusion.glitch(this.done ? Math.max(rest, big * smooth(this.shook, 0, 0.6)) : rest + big * Math.sin(Math.PI * k) * (this.round ? 1 : 0));
  }

  // Det som står på skjermen nå. Den tegnes bare på nytt når noe er endret.
  draw() {
    const { pen, round, done } = this;
    const share = done ? 1 : (round + Math.min(1, this.typed / TYPES[round])) / ROUNDS.length;
    const now = [Math.floor(share * 36), this.down, done].join();
    if (now === this.shown) return;
    this.shown = now;
    blank(pen, W, H);
    const mid = { align: 'center', weight: 800 };
    write(pen, done ? 'ACCESS OK' : this.down ? 'STOPPED' : 'HACKING', W / 2, 84, 68, this.down ? BAD : ON, mid);
    for (let i = 0; i < ROUNDS.length; i++) {
      pen.strokeStyle = ON;
      pen.lineWidth = 4;
      pen.strokeRect(46 + i * 144, 160, 132, 64);
      pen.fillStyle = ON;
      pen.fillRect(53 + i * 144, 167, 118 * THREE.MathUtils.clamp(share * ROUNDS.length - i, 0, 1), 50);
      write(pen, i < round ? 'FAKE' : PARTS[i], 112 + i * 144, 278, 38, i < round ? BAD : i === round ? ON : DIM, mid);
    }
    this.map.needsUpdate = true;
  }

  dispose() {
    this.friends.post = null;
    this.game.world.arena?.illusion.glitch(0);
    this.map.dispose();
    this.laptop.dispose();
    this.halo.geometry.dispose();
    this.group.removeFromParent();
  }
}
