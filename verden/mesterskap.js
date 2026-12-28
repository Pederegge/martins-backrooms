// Mesterskapet på skytebanen: fem runder med hvert sitt våpen, mot tre aper eller mot vennene dine. Alle skyter samtidig, og den med flest poeng til slutt vinner.
// Jo lenger unna blinken står, jo mer er den verdt. Tallene står som CUP i lett.js.
import * as THREE from 'three';
import { litMaterial } from '../monstre/figur.js';
import { CELL } from './bane.js';
import { launcher, pistol } from './duellanter.js';
import { number as whole, short } from './fellesskap.js';
import { reach } from './kokos.js';
import { CUP as C, DUEL as D } from './lett.js';
import { Bot, Squad, between, gap } from './medspillere.js';
import { beat, recordOf } from './moduser.js';
import { Range, RangeNet, ROW, WEAPONS } from './skytebane.js';
import * as style from './tavlestil.js';
import { enter, openList } from './toppliste.js';

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const ROUNDS = C.rounds.map((kind) => WEAPONS.find((w) => w.kind === kind));
const STATES = ['venter', 'klar', 'skyt', 'slutt'];
const PLACES = [{ x: 30.4, z: 43.9 }, { x: 36, z: 43.9 }, { x: 28, z: 44.2 }]; // der apene står, med plass til deg i midten
const LEVELS = [0.6, 0.86, 1.04];                                             // hvor gode de er i forhold til deg
const [WIND, GOES] = [0.4, 0.55];                                             // sekunder: når armen er lengst bak, og når det slipper
const LINE = ROW.z;                                                           // foran stokken teller det ikke

export async function map() {
  const bane = await (await import('./skytebane.js')).map('mesterskap');
  bane.name = 'Championship';
  bane.chapter = (quest) => new Cup(quest);
  return bane;
}

// En ape som skyter og kaster med det samme våpenet som deg.
class Rival extends Bot {
  constructor(squad, file, who, at) {
    super(squad, file, who, at);
    const { cup } = squad;
    this.tone = squad.tones.shift();
    this.card = cup.fresh(this.name, this.tone);
    this.home = squad.homes.shift();
    this.level = squad.levels.shift();
    this.rest = between(0.5, 1.5);
    const held = (geometry) => new THREE.Mesh(geometry, litMaterial(new THREE.MeshBasicMaterial({ vertexColors: true }), this.chimp.figure.uniforms));
    this.kit = { ammo: held(pistol(this.tone)), bazooka: held(launcher()), nuts: cup.throws.build('nuts'), spears: cup.throws.build('spears'), bow: cup.throws.build('arrows') };
    for (const mesh of Object.values(this.kit)) { mesh.visible = false; mesh.frustumCulled = false; squad.group.add(mesh); }
  }

  update(delta, eye) {
    const { cup } = this.squad;
    const on = cup.state === 'skyt';
    this.rest -= delta;
    for (const mesh of Object.values(this.kit)) mesh.visible = false;
    this.secret = on; // da står navnet på tavla
    if (on && this.rest <= 0 && gap(this, this.home) < 0.6 && this.act?.name !== 'toss') this.choose();
    super.update(delta, eye, cup.state === 'slutt' ? null : { ...this.home, close: 0.3, speed: 1.8 });
  }

  // Helst en på sin egen side, og helst ikke den du sikter på.
  choose() {
    const { cup } = this.squad;
    const { head, forward } = cup.game;
    let best = null;
    for (const d of cup.dummies) {
      if (d.down || this.squad.bots.some((b) => b !== this && b.act?.mark === d)) continue;
      const yours = d.chest.clone().sub(head).normalize().dot(forward) > 0.985 ? 6 : 0;
      const cost = Math.abs(d.at.x - this.x) * 0.4 + yours - (this.level * d.worth) / 12 + 4 * Math.random();
      if (!best || cost < best.cost) best = { d, cost };
    }
    if (best) this.begin('toss', { length: 1, mark: best.d, held: true }); else this.rest = 0.2;
  }

  // Pistolen og bazookaen holdes fram. Resten kastes: armen bakover, og så slipper den.
  toss(delta, act) {
    const { cup } = this.squad;
    const { mark } = act;
    const { kind } = cup.weapon;
    const gun = kind === 'ammo' || kind === 'bazooka';
    this.turn(delta, mark.at.x, mark.at.z, 9);
    const back = smooth(act.time, 0.05, WIND);
    const go = smooth(act.time, WIND, GOES + 0.05);
    const hand = gun ? this.at(-0.13, 0.4 + 0.18 * back, 0.42 - 0.1 * smooth(act.time - (act.sent ?? 9), 0.12, 0)) : this.at(-0.24 + 0.08 * go, 0.5 + 0.5 * back - 0.34 * go * smooth(act.time, GOES, 0.75), 0.22 - 0.42 * back + 0.78 * go);
    const mesh = this.kit[kind];
    if (mesh && (gun || act.sent === undefined)) {
      mesh.visible = true;
      mesh.position.copy(hand);
      const way = mark.chest.clone().sub(hand);
      if (kind === 'spears') mesh.quaternion.setFromUnitVectors(V(0, 0, -1), way.normalize()); else mesh.lookAt(gun ? hand.clone().sub(way) : mark.chest);
    }
    if (act.sent === undefined && act.time >= GOES) { act.sent = act.time; this.release(mark, hand); }
    return { look: mark.chest, hands: { R: hand, L: gun ? this.at(0.2, 0.45, 0.3) : this.at(0.22, 0.4 + 0.2 * back * (1 - go), 0.3 * (1 - go) + 0.08) } };
  }

  // Ligger den an til mer enn den skal ha, bommer den oftere og tar seg bedre tid.
  release(mark, from) {
    const { cup } = this.squad;
    const ahead = (this.card.score - this.level * Math.max(cup.you.score, C.par * cup.part)) / 60;
    const spread = THREE.MathUtils.clamp(0.7 + 0.35 * ahead, 0.3, 1.8) * 0.5;
    const at = mark.chest.clone();
    const [a, r] = [Math.random() * 6.28, spread * Math.sqrt(-2 * Math.log(1 - 0.95 * Math.random()))];
    at.add(V(Math.cos(a) * r, 0.6 * Math.sin(a) * r, 0));
    this.rest = between(...C.rest) + THREE.MathUtils.clamp(0.7 * ahead, -0.4, 2);
    const { kind } = cup.weapon;
    const far = from.distanceTo(at);
    if (kind === 'ammo') cup.shot(this, from, at.sub(from).normalize(), 'pistol');
    else if (kind === 'bazooka') cup.shot(this, from, at.sub(from).normalize(), 'rakett');
    else {
      const time = far / { nuts: 12, spears: 16, bow: 22 }[kind];
      at.addScaledVector(mark.speed, time * between(0.7, 1.1));
      cup.throws.send(from, reach(from, at, time), this.name, kind === 'bow' ? 'arrows' : kind);
    }
  }

  dispose() {
    for (const mesh of Object.values(this.kit)) mesh.removeFromParent();
    super.dispose();
  }
}

class Rivals extends Squad {
  constructor(cup) {
    super(cup.game, cup.group, { count: C.apes, door: { x: 33, z: 49 }, Kind: Rival });
    Object.assign(this, { cup, homes: [...PLACES], levels: [...LEVELS].sort(() => Math.random() - 0.5), tones: ['#ff7a5a', '#6fc3ff', '#ffc94d'], next: 0.6 });
  }

  block(x, z) { return z < 43 || Math.hypot(x - ROW.x, z - 45) < 0.9; }

  update(delta) {
    super.update(delta);
    const { cup, game } = this;
    if (this.bots.length < C.apes && ['venter', 'klar'].includes(cup.state) && cup.round === 0 && (this.next -= delta) <= 0) { this.next = 0.5; this.admit(); }
    for (const b of [...this.bots]) {
      b.update(delta, game.head);
      b.inked(cup.state !== 'skyt' && gap(b, game.head) < 4);
    }
  }

  // Vinneren slår seg på brystet eller hopper, og de andre tar det ulikt.
  end(table) {
    for (const b of this.bots) {
      const rank = table.indexOf(b.card);
      if (rank === 0) b.stop(Math.random() < 0.5 ? 'beat' : 'hop', between(2, 3)); else b.stop(rank === table.length - 1 ? 'shrug' : 'wave', between(1.2, 1.8));
    }
  }
}

// Vennene har den samme klokka, og hver sine blinker. Bare poengene sendes.
class CupNet extends RangeNet {
  heard(d, seat, pal) {
    const { range } = this;
    if (d.a !== 'cup') { super.heard(d, seat, pal); return; }
    range.cards.set(seat, Object.assign(range.cards.get(seat) ?? range.fresh(''), { name: this.room.nameOf(seat), score: whole(d.p, 0, 1e5), tone: pal?.tone }));
    if (seat === this.boss && STATES.includes(d.s)) range.led(d.s, whole(d.n, 0, ROUNDS.length - 1), whole(d.t, 0, 99));
    if (d.g && this.leads && range.state === 'slutt') range.again();
  }

  update(delta) {
    super.update(delta);
    if (!this.company || (this.due = (this.due ?? 0) - delta) > 0) return;
    this.due = 0.4;
    this.says();
  }

  says(more = {}) {
    const { state, round, left, you } = this.range;
    this.tell('cup', { s: state, n: round, t: short(left), p: you.score, ...more });
  }
}

export class Cup extends Range {
  constructor(quest) {
    super(quest);
    openList('mester');
    Object.assign(this, { state: 'venter', round: 0, left: C.arrives, waited: 0, cards: new Map(), you: this.fresh('You'), best: recordOf('mester').score ?? 0, weapon: ROUNDS[0], result: null });
  }

  link() { return new CupNet(this); }

  fresh(name, tone) { return { name, tone, score: 0, hits: 0 }; }

  get numbered() { return true; }

  // Rett bak stokken, siden ingen skal velge våpen. Er dere flere, står dere ved siden av hverandre.
  get begins() { return { x: ROW.x / CELL - 0.5 + ([0, 0.7, -0.7, 1.4][this.net.room?.seat] ?? 0), y: 22, turn: 0 }; }

  // Hvor langt ut i mesterskapet dere er, fra 0 til 1.
  get part() { return (this.round + (this.state === 'skyt' ? 1 - this.left / C.time : 0)) / ROUNDS.length; }

  async dress() {
    await super.dress();
    if (this.gone) return;
    this.rivals = new Rivals(this);
    // Her er det ingen bord. Våpenet får du i hånden.
    for (const { spot } of this.tables.list) spot.away = 9;
    this.labels.visible = false;
    this.sign.put(V(ROW.x, this.floor(ROW.x, 38) + 3.7, 38), V(ROW.x, 0, 46));
    this.hands();
  }

  // --- Rundene ---

  clocks(delta) {
    const { game, net } = this;
    if (game.trip || game.entering || !this.tables) return;
    if (this.state === 'venter') {
      this.waited += delta;
      if (net.asking || (this.follower && this.waited < C.late) || !(this.rivals.fetched || net.company || this.waited > C.late)) return;
      this.enters('klar', 0, C.arrives);
      return;
    }
    const before = Math.ceil(this.left);
    this.left = Math.max(0, this.left - delta);
    const now = Math.ceil(this.left);
    if (this.state === 'slutt') return; // da er det et treff som setter i gang igjen
    if (now < before && now > 0 && now <= (this.state === 'klar' ? 3 : 5)) { game.sound.once('nottstokk'); if (this.state === 'klar') game.say(String(now), 0.9); }
    if (this.left > 0 || this.follower) return; // lederen sier når det er neste runde
    if (this.state === 'klar') this.enters('skyt', this.round, C.time);
    else if (this.round < ROUNDS.length - 1) this.enters('klar', this.round + 1, C.pause);
    else this.enters('slutt', this.round, C.shows);
  }

  get follower() { return this.net.company && !this.net.leads; }

  follows() {} // våpenet bestemmes av runden

  // Det lederen sier. Er vi på det samme stedet, er det bare klokka som rettes.
  led(state, round, left) {
    if (!this.tables || !state || state === 'venter') return;
    if (state !== this.state || round !== this.round) this.enters(state, round, left);
    else if (Math.abs(left - this.left) > 0.5) this.left = left;
  }

  enters(state, round, left) {
    const { game } = this;
    const fresh = state !== 'slutt' && round === 0 && (this.state === 'venter' || this.state === 'slutt');
    Object.assign(this, { state, round, left, weapon: ROUNDS[round] });
    if (fresh) {
      this.result = null;
      this.you = this.fresh('You');
      for (const b of this.rivals.bots) Object.assign(b.card, { score: 0, hits: 0 });
    }
    if (state === 'klar') {
      this.hands();
      game.sound.once('ping');
      game.say(`Round ${round + 1} of ${ROUNDS.length}\n${this.weapon.name}`, 2.2);
    } else if (state === 'skyt') {
      game.sound.once('horn');
      game.shudder(0.6, 120);
      game.say('Go!', 1);
    } else this.finish();
    if (this.net.leads && this.net.company) this.net.says();
  }

  // Alle får det samme våpenet i hånden, og ingenting annet.
  hands() {
    const { arms, game, weapon } = this;
    this.unarmed = Boolean(weapon.hold);
    game.blaster.owned = !this.unarmed;
    if (!this.unarmed) { this.arm(); game.blaster.put(weapon.load); }
    this.fill();
    if (weapon.hold) arms.held = weapon.hold;
    game.shudder(0.5, 60, weapon.hold ? 'R' : 'L');
  }

  fill() {
    const { me, weapon, game: { blaster } } = this;
    for (const { hold } of WEAPONS) if (hold) me[hold] = hold === weapon?.hold ? D.carry[hold].most : 0;
    blaster.spare = Math.max(blaster.spare, D.rounds.most - blaster.rounds);
    me.rounds = D.rounds.most;
  }

  get scoreSign() { return this.tables && [this.sign.position, 1.15, 0.65]; }

  gather() {}
  turns() {}

  again() { this.enters('klar', 0, C.pause); }

  // --- Treffene ---

  land(f, by, how, from, much) {
    if (!f.dummy) return false;
    if (f.down) return false;
    const { game } = this;
    f.hit();
    game.spark(f.chest, 20);
    const mine = by === 'you';
    const card = mine ? this.you : this.rivals?.bots.find((b) => b.name === by)?.card;
    game.sound.from('nottdunk', f.chest.toArray(), { level: mine ? 1.2 : 0.7, rate: 0.95 + 0.1 * Math.random() + (mine ? f.worth / 150 : 0), reach: 14 });
    if (mine) game.shudder(0.5, 55);
    if (this.state === 'slutt' && mine && this.left <= 0) { if (this.follower) this.net.says({ g: 1 }); else this.again(); return true; }
    if (this.state !== 'skyt' || !card) return true;
    if (mine && game.head.z < LINE) { this.marks.show(f.chest, 'TOO CLOSE', '#ff9a4a', game.head); return true; }
    card.score += f.worth;
    card.hits++;
    if (mine) this.marks.show(f.chest, `+${f.worth}`, f.worth > 20 ? '#ffd257' : '#fff3dc', game.head);
    else this.rivals.bots.find((b) => b.card === card).feeling = f.worth > 20 ? 'happy' : null;
    return true;
  }

  // Smellene til de andre er små og tar bare én blink, så de ikke skjuler dem du sikter på.
  blow(p, how, by, direct = null) {
    if (by === 'you') { super.blow(p, how, by, direct); return; }
    const near = direct ?? this.dummies.filter((d) => !d.down && d.chest.distanceTo(p) < 0.9)[0];
    this.puffs.puff(p.x, p.y, p.z, 0.5, 0.7, 0, 0.5, 0);
    if (near) this.land(near, by, how, p);
  }

  get table() { return [this.you, ...(this.net?.company ? [...this.cards].filter(([seat]) => this.net.room.people.has(seat)).map(([, c]) => c) : (this.rivals?.bots ?? []).map((b) => b.card))].sort((a, b) => b.score - a.score); }

  finish() {
    const { game, you, table } = this;
    const [first] = table;
    const won = first === you && you.score > 0;
    const record = beat('mester', { score: you.score });
    enter('mester', { score: you.score, hits: you.hits });
    this.best = Math.max(this.best, you.score);
    this.result = { record, won };
    this.rivals.end(table);
    game.sound.once('horn');
    if (won || record) game.sound.once('jubel');
    game.say(`${!first.score ? 'Nobody scored!' : won ? 'You win the cup!' : `${first.name} wins the cup!`}\n${record ? 'New record: ' : 'You got '}${you.score} points`, 4);
  }

  // --- Hvert bilde ---

  update(delta) {
    this.clocks(delta);
    // I de siste rundene glir alle blinkene fram og tilbake.
    for (const d of this.dummies) d.slide += ((d.still + (this.round >= C.moves ? C.slide : 0)) - d.slide) * Math.min(1, delta);
    super.update(delta);
    if (!this.rivals) return;
    this.rivals.apart(this.net.company);
    this.rivals.update(delta);
  }

  get ranked() { return this.state !== 'venter'; }

  tally() { return { rows: this.table.map((p) => ({ id: p.name, name: p.name, score: p.score, you: p === this.you, colour: p.tone })), time: this.state === 'skyt' ? Math.ceil(this.left) : null }; }

  reads() {
    const { sign, weapon, game, state, round, you, result, best } = this;
    const again = state === 'slutt' && this.left <= 0;
    const seen = [state, round, game.inVR, again, you.score, best, state === 'skyt' && Math.ceil(this.left)].join();
    if (seen === sign.seen) return;
    sign.seen = seen;
    const mid = { align: 'center', weight: 900, room: 960 };
    // En rute med et navn over et stort tall.
    const card = (pen, x, wide, name, value, tone, big = style.PALE) => {
      style.panel(pen, x - wide / 2, 314, wide, 226, { tone });
      style.write(pen, name, x, 362, 42, tone, { align: 'center' });
      style.write(pen, String(value), x, 458, 116, big, mid);
    };
    sign.paint((pen) => {
      if (state === 'slutt') {
        style.headline(pen, result?.won ? 'YOU WIN THE CUP!' : 'YOUR SCORE', 512, 82, 84, style.SUN, { room: 960 });
        style.headline(pen, String(you.score), 512, 236, 180, style.LEAF);
        style.chip(pen, result?.record ? 'NEW RECORD!' : `BEST ${best}`, 512, 382, 44, result?.record ? style.SUN : style.ICE);
        if (again) style.button(pen, 'HIT A TARGET TO PLAY AGAIN', 132, 454, 760, 82);
        return true;
      }
      style.chip(pen, `ROUND ${round + 1} OF ${ROUNDS.length}`, 512, 52, 36);
      style.headline(pen, weapon.name, 512, 146, 112, style.SUN, { room: 960 });
      style.write(pen, game.inVR ? weapon.how.vr : weapon.hold === 'arrows' ? weapon.how.screen : 'CLICK', 512, 254, 50, style.PALE, mid);
      if (state === 'skyt') { card(pen, 270, 440, 'TIME', Math.ceil(this.left), style.ICE); card(pen, 754, 440, 'SCORE', you.score, style.SUN, style.SUN); }
      else [['RED', 10, '#ff6a4d'], ['BLUE', 20, '#6fc3ff'], ['GOLD', 30, '#ffc94d']].forEach(([name, worth, colour], i) => card(pen, 192 + i * 320, 300, name, worth, colour));
      return true;
    });
  }

  get lines() { return this.state === 'slutt' ? ['Points', String(this.you.score)] : [`Score ${this.you.score}`, this.state === 'skyt' ? `0:${String(Math.ceil(this.left)).padStart(2, '0')}` : `Round ${this.round + 1}`]; }

  get below() { return this.best ? `Best ${this.best}` : 'Championship'; }

  get mood() { const on = this.state === 'skyt'; return { tension: on ? 0.5 + 0.4 * this.part : 0.2, hunted: on && this.left < 6, heat: on ? 0.35 + 0.6 * this.part : 0.15 }; }

  leave() {
    // Går du midt i, teller det du rakk.
    if (['klar', 'skyt'].includes(this.state) && this.you.score > 0) { beat('mester', { score: this.you.score }); enter('mester', { score: this.you.score, hits: this.you.hits }); }
    this.rivals?.dispose();
    super.leave();
  }
}
