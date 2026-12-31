// Kokosnøttkasting med venner over nett: de samme blinkene, den samme klokka, og poengene til alle på tavla.
// Lederen setter ut blinkene. Den som treffer, sier fra, og da er blinken borte hos alle. Uten venner her gjør filen ingenting.
import * as THREE from 'three';
import { Fellowship, number, short } from './fellesskap.js';

const STATE = 0.5;   // sekunder mellom hver gang lederen sier hvordan det står
const FAR = 200;     // meter. Alt utenfor er tull
const STATES = ['klar', 'teller', 'runde', 'slutt'];
const fine = (list) => Array.isArray(list) && list.length === 3 && list.every((x) => Number.isFinite(x) && Math.abs(x) < FAR);

class Thrower {
  constructor(net, seat) { Object.assign(this, { net, seat, id: `p${seat}`, heard: 0, friend: true, card: net.range.fresh(net.room.nameOf(seat)) }); }

  get guest() { return this.net.game.together.guests.get(this.seat); }

  update() {}
  dispose() {}
}

export class CoconutNet extends Fellowship {
  constructor(range) {
    super(range.game, { kind: 'kokos', me: 'you', Pal: Thrower, fits: (g) => g === 'kokos' });
    Object.assign(this, { range, stated: 0, gone: new Set(), count: 0 });
  }

  get ground() { return 'kokos'; }
  get settled() { return true; }
  get follows() { return this.company && !this.leads; }
  get gist() { const { you } = this.range; return { s: you.score, k: you.streak, h: you.hits }; }

  met(p, d) { Object.assign(p.card, { name: this.room.nameOf(p.seat), score: number(d.s, 0, 1e6), streak: number(d.k, 0, 1e4), hits: number(d.h, 0, 1e4) }); }

  inherit() { this.stated = 0; }

  heard(d, seat, pal) {
    const { range } = this;
    if (d.a === 'kast' && fine(d.f) && fine(d.v)) range.throwing.send(new THREE.Vector3(...d.f), new THREE.Vector3(...d.v), pal);
    if (d.a === 'traff') { const t = range.targets.find((o) => o.id === d.n); this.gone.add(d.n); if (t?.state === 'inn') range.struck(t); }
    if (d.a === 'gong' && this.leads) range.strike();
    if (seat !== this.boss) return;
    if (d.a === 'begynn' && range.state !== 'teller') range.start(number(d.w, 0, 9));
    if (d.a === 'ferdig' && ['runde', 'teller'].includes(range.state)) range.finish();
    if (d.a === 'stand') this.stands(d);
  }

  stands(d) {
    const { range } = this;
    if (!STATES.includes(d.s)) return;
    if (d.s === 'runde' || d.s === 'teller') {
      // Du kom midt i runden.
      if (!['runde', 'teller'].includes(range.state)) { range.start(number(d.w, 0, 9)); range.state = d.s; }
      if (d.s === 'runde' && range.state === 'teller') range.state = 'runde';
      const time = number(d.t, 0, 999);
      if (Math.abs(range.time - time) > 0.4) range.time = time;
    }
    if (!Array.isArray(d.l)) return;
    const here = new Set();
    for (const row of d.l.slice(0, 20)) {
      if (!Array.isArray(row) || !Number.isInteger(row[0])) continue;
      here.add(row[0]);
      if (!this.gone.has(row[0]) && !range.targets.some((t) => t.id === row[0])) range.set(row);
    }
    for (const t of range.targets) if (t.state === 'inn' && !here.has(t.id) && t.age > 1) t.state = 'ut';
  }

  // Dette skjedde her.
  threw(from, speed) { if (this.company) this.tell('kast', { f: from.toArray().map(short), v: speed.toArray().map(short) }); }
  hit(t) { this.gone.add(t.id); if (this.company) { this.tell('traff', { n: t.id }); this.beat = 0; } }
  begins() { this.gone.clear(); if (this.leads && this.company) { this.tell('begynn', { w: short(this.range.wait) }); this.stated = 0; } }
  ends() { if (this.leads && this.company) this.tell('ferdig'); }

  // Blinken har et nummer som er likt hos alle.
  number() { this.count = Math.max(this.count, ...this.range.targets.map((t) => t.id ?? 0), ...this.gone) + 1; this.stated = 0; return this.count; }

  lead(delta) {
    if ((this.stated -= delta) > 0) return;
    this.stated = STATE;
    const { state, wait, time, targets } = this.range;
    this.tell('stand', { s: state, w: short(wait ?? 0), t: short(time), l: targets.filter((t) => t.state === 'inn').map((t) => t.row) });
  }
}
