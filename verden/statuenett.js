// Be a statue med venner over nett. I rundene der dere er statuer, er en av vennene vakt sammen med apene, og de bytter på det.
// Blir du tatt for siste gang, er du med og leter. I de andre rundene leter dere alle sammen. Den som leder, kjører rundene og apene, og resten viser det samme.
// Hver spiller sier selv hvordan den står, og når den er tatt. Uten venner her gjør filen ingenting.
import * as THREE from 'three';
import { Fellowship, number, short } from './fellesskap.js';
import { wrap } from './smaatt.js';

const [MOVES, STATE] = [0.1, 0.4]; // sekunder mellom hver gang vi sier hvor alle er, og hvordan det står
const FAR = 500;                   // meter. Alt utenfor er tull
const LATE = 1.5;                  // sekunder en ape du nettopp fant, er funnet her selv om lederen ikke har fått det med seg
const CALLED = 8;                  // sekunder før de andre i rommet har rukket å si om de blir med
const EXPECTS = 25;                // så lenge venter lederen på venner som er på vei
const ACTS = { count: 0, giggle: 2.4, shrug: 0.9, oops: 1, search: 0, sit: 0, hop: 1.3, point: 1, knock: 0.65, cower: 0, inspect: 3 };
const spot = (...a) => a.every((v) => Number.isFinite(v) && Math.abs(v) < FAR);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const list = (a, n) => Array.isArray(a) && a.length === n && a.every((v) => Number.isFinite(v) && Math.abs(v) < 4);
const fine = (x) => Math.round(x * 1000) / 1000;

class Pal {
  constructor(net, seat) { Object.assign(this, { net, seat, id: `p${seat}`, friend: true, name: net.room.nameOf(seat), heard: 0, thing: null, goal: null, hides: false, seeks: false, gliding: false, moved: 9, safe: false, ready: false, x: 0, z: -900 }); }

  get ape() { return this.guest?.look?.ape; }
  get guest() { return this.net.game.together.guests.get(this.seat); }
  get forward() { return this.guest?.forward ?? { x: 0, z: 1 }; }

  update(delta) {
    const { guest, thing: t, goal: g } = this;
    this.moved = this.gliding ? 0 : this.moved + delta;
    if (guest) guest.ghost = this.hides; // den som er stein, har ingen annen kropp
    if (!t) { if (guest) Object.assign(this, { x: guest.head.x, z: guest.head.z }); return; }
    const k = gap(t, g) > 2 ? 1 : 1 - Math.exp(-12 * delta);
    t.x += (g.x - t.x) * k;
    t.z += (g.z - t.z) * k;
    t.turn += wrap(g.turn - t.turn) * k;
    // Støpes bare på nytt når den har en annen stilling enn sist.
    let off = 0;
    const next = { h: [], L: null, R: null };
    for (const part of ['h', 'L', 'R']) if (g.pose[part]) next[part] = g.pose[part].map((v, i) => { const was = t.pose[part]?.[i] ?? v; off = Math.max(off, Math.abs(v - was)); return was + (v - was) * k; });
    if (off > 0.004) this.net.chapter.statues.repose(t, off > 0.012 ? next : g.pose);
    Object.assign(this, { x: t.x, z: t.z });
  }

  // Den står slik nå, eller er ikke en statue lenger.
  show(row) {
    const { chapter } = this.net;
    const [on, x, z, turn, h, L, R] = row;
    if (!on) { this.shed(true); return; }
    if (!spot(x, z, turn) || !list(h, 7)) return;
    const pose = { h, L: list(L, 9) ? L : null, R: list(R, 9) ? R : null };
    // Det motsatte fortegnet er den samme retningen, og da må den ikke snurre rundt for å komme dit.
    const was = this.thing?.pose.h;
    if (was && was[3] * h[3] + was[4] * h[4] + was[5] * h[5] + was[6] * h[6] < 0) pose.h = [...h.slice(0, 3), ...h.slice(3).map((v) => -v)];
    this.goal = { x, z, turn, pose };
    if (this.thing) return;
    const ape = this.guest?.look?.ape ?? chapter.statues.mine;
    if (!chapter.statues.moulds.get(ape)?.geometry) return; // støpes snart, se update
    this.thing = chapter.statues.add(ape, { x, z, turn, pose, fake: this });
  }

  shed(puff = false) {
    const { chapter } = this.net;
    if (this.thing) { if (puff) chapter.puff(this.thing, 1); chapter.statues.remove(this.thing); }
    this.thing = null;
  }

  dispose() { this.shed(); if (this.guest) this.guest.ghost = false; }
}

export class StatueNet extends Fellowship {
  constructor(chapter) {
    super(chapter.game, { kind: 'ting', me: 'you', Pal, fits: (g) => g === 'ting' });
    Object.assign(this, { chapter, always: true, streamed: 0, stated: 0, rows: new Map(), found: new Map(), turns: 0 });
  }

  get ground() { return 'ting'; }
  get settled() { return true; }
  get follows() { return this.company && !this.leads; }
  get gist() { return { b: this.chapter.statues?.ready === true && this.cast, s: Math.floor(this.chapter.score) }; }

  met(p, d) { p.ready = d.b === true; p.name = this.room.nameOf(p.seat); p.score = number(d.s, 0, 1e6); }

  get hidden() { return this.pals.filter((p) => p.thing && !p.safe).map((p) => p.thing); }
  get seekers() { return this.pals.filter((p) => p.seeks); }
  get hiding() { return this.pals.filter((p) => p.hides).length; }

  // Slagene statuene kan være. Vennene dine er alltid med, ellers ville de vært lette å kjenne igjen. Den som leder, bestemmer.
  get kinds() { return [...new Set([this.chapter.statues.mine, ...this.pals.map((p) => p.ape).filter(Boolean), ...this.chapter.apes.bots.map((b) => b.who.ape)])].sort(); }

  // Har vi støpt alle disse? De som mangler, støpes. Svikter en av dem, ventes det ikke på den.
  has(kinds) {
    const { statues } = this.chapter;
    for (const ape of kinds) if (!statues.asked.has(ape)) statues.mould(ape).catch((error) => { console.warn(ape, error); (this.failed ??= new Set()).add(ape); });
    return kinds.every((ape) => statues.moulds.has(ape) || this.failed?.has(ape));
  }

  get cast() { return this.has(this.kinds); }

  // Venter vi på noen som er på vei hit?
  waits(time) {
    if (this.asking || (!this.room.alone && !this.company && time < CALLED)) return true;
    const coming = [...this.game.together.convoy.rounds].filter(([seat, r]) => r.mode === 'ting' && this.room.people.has(seat)).length;
    return time < EXPECTS && (this.pals.length < coming || !this.cast || this.pals.some((p) => !p.ready));
  }

  // Den av dere som er vakt denne gangen, eller null når ingen andre er her.
  hunter() {
    if (!this.company) return null;
    const seats = [this.room.seat, ...this.pals.map((p) => p.seat)].sort();
    return seats[this.turns++ % seats.length];
  }

  // En ny runde. Alle statuene er borte.
  fresh() { this.rows.clear(); this.found.clear(); for (const p of this.pals) Object.assign(p, { thing: null, hides: false, seeks: false }); }

  inherit() { this.chapter.apes.awake(); }

  // --- Det som kommer fra de andre ---

  heard(d, seat, pal) {
    const { chapter } = this;
    const { apes } = chapter;
    if (d.a === 'jeg') {
      if (d.n !== chapter.seed || !Array.isArray(d.t)) return;
      Object.assign(pal, { hides: d.r === 'h', seeks: d.r === 's', gliding: d.g === true, safe: d.f === true });
      pal.show(d.t);
      return;
    }
    if (d.a === 'tatt') { chapter.caught({ name: pal.name, friend: pal }); return; }
    if (this.leads) {
      const bot = apes.bots.find((b) => b.name === d.n);
      if (d.a === 'fant' && bot?.thing) chapter.found(bot, pal);
      if (d.a === 'feil' && chapter.watched) chapter.wait -= number(d.s, 0, 10);
      return;
    }
    if (seat !== this.boss) return;
    if (d.a === 'stand') chapter.stands(d);
    if (d.a === 'er' && d.n === chapter.seed && Array.isArray(d.l)) this.rows = new Map(d.l.slice(0, 8).filter(Array.isArray).map((r) => [r[0], r]));
  }

  // --- Apene hos den som ikke leder ---

  // Den gjør det den gjør hos lederen.
  puppet(b, delta) {
    const { apes } = this.chapter;
    const { head } = this.game;
    const row = this.rows.get(b.name);
    b.time += b.thing ? delta : 0;
    if (!row) { b.update(delta, head, { x: b.x, z: b.z }); return; }
    const [, x, z, turn, seeks, act, chase, found, no, open, tilt, tell, side] = row;
    if (!spot(x, z, turn)) return;
    if (no && Number.isInteger(no) && !(this.found.get(b.name) > this.age)) {
      if (b.no !== no || !b.thing) apes.become(b, { x, z, turn }, no);
      const { thing: t } = b;
      Object.assign(t, { x, z, turn, open: number(open, 0, 1), tilt: number(tilt, -0.1, 0.1) });
      // Klør den seg eller snur hodet hos lederen, gjør den det her også.
      if (tell && !b.tell && ['turn', 'scratch'].includes(tell)) b.tell = { kind: tell, time: 0, long: 1.25, side: side === 'L' ? 'L' : 'R' };
      if (b.tell) apes.tell(b, t, delta);
      b.role = 'hide';
      b.label(head);
      return;
    }
    if (b.thing) { if (found === 1 || this.found.get(b.name) > this.age) apes.pop(b, null); else { this.chapter.statues.remove(b.thing); b.thing = null; b.secret = false; } }
    const guard = Boolean(seeks) && found !== 1;
    Object.assign(b, { role: seeks ? 'seek' : 'hide', chase: chase ? { x, z } : null, found: found === 1, no: 0 });
    apes.dress(b, guard);
    const far = gap(b, { x, z });
    if (far > 2.5) Object.assign(b.chimp, { x, z, heading: turn });
    if (far > 0.15) {
      b.mimics = null;
      b.pause = 0;
      b.update(delta, head, { x, z, close: 0.1, speed: THREE.MathUtils.clamp(far * 5, 0.8, 4) });
    } else {
      if (act !== b.mimics) {
        b.mimics = act;
        if (Object.hasOwn(ACTS, act)) b.begin(act, { length: ACTS[act] || Infinity, to: b.chimp.spot?.(0, 0.6, 1) ?? head, then() {} }); else b.leave();
      }
      b.update(delta, head, { x: b.x, z: b.z });
      b.chimp.heading += wrap(turn - b.chimp.heading) * Math.min(1, 6 * delta);
    }
    apes.show(b);
  }

  // --- Det vi sier ---

  catches(pal) { this.tell('tatt', {}, pal.seat); }

  finds(b) { this.found.set(b.name, this.age + LATE); if (this.follows) this.tell('fant', { n: b.name }, this.boss); }

  wrong(seconds) { if (this.follows) this.tell('feil', { s: seconds }, this.boss); }

  update(delta) {
    super.update(delta);
    const { chapter } = this;
    if (this.company && chapter.statues.ready) this.has(this.kinds);
    if (!this.company || (this.streamed -= delta) > 0) return;
    this.streamed = MOVES;
    const { thing: t, apes, role, stood } = chapter;
    const pose = t && stood?.pose;
    this.tell('jeg', { n: chapter.seed, r: role === 'hide' ? 'h' : role === 'seek' ? 's' : '-', g: chapter.gliding, f: chapter.safe > 0, t: pose ? [1, short(stood.x), short(stood.z), fine(stood.turn), pose.h.map(fine), pose.L?.map(fine) ?? 0, pose.R?.map(fine) ?? 0] : [0] });
    if (!this.leads) return;
    this.tell('er', { n: chapter.seed, l: apes.bots.map((b) => {
      const { thing: o } = b;
      const at = o ?? { x: b.x, z: b.z, turn: b.chimp.heading };
      return [b.name, short(at.x), short(at.z), short(at.turn), b.role === 'seek' ? 1 : 0, b.act?.name ?? 0, b.chase ? 1 : 0, b.found ? 1 : 0, ...(o ? [b.no, short(o.open), short(o.tilt), b.tell?.kind ?? 0, b.tell?.side ?? 0] : [0])];
    }) });
  }

  lead(delta) {
    if ((this.stated -= delta) > 0) return;
    this.stated = STATE;
    this.tell('stand', this.chapter.standing);
  }
}
