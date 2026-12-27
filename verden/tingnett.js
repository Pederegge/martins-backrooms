// Be a thing med venner over nett. I rundene der dere gjemmer dere, er det en av vennene som leter sammen med apene, og de bytter på det.
// Blir du funnet for siste gang, er du med og leter. I de andre rundene leter dere alle sammen. Den som leder, kjører rundene og apene, og resten viser det samme.
// Hver spiller sier selv hvilken ting den er, og når den er funnet. Uten venner her gjør filen ingenting.
import * as THREE from 'three';
import { Fellowship, number, short } from './fellesskap.js';
import { KINDS } from './ting.js';
import { wrap } from './smaatt.js';

const [MOVES, STATE] = [0.1, 0.4]; // sekunder mellom hver gang vi sier hvor alle er, og hvordan det står
const FAR = 500;                   // meter. Alt utenfor er tull
const LATE = 1.5;                  // sekunder en ape du nettopp fant, er funnet her selv om lederen ikke har fått det med seg
const CALLED = 8;                  // sekunder før de andre i rommet har rukket å si om de blir med
const EXPECTS = 25;                // så lenge venter lederen på venner som er på vei
const ACTS = { count: 0, giggle: 2.4, shrug: 0.9, oops: 1, search: 0, sit: 0, hop: 1.3, point: 1, knock: 0.65, cower: 0 };
const spot = (...a) => a.every((v) => Number.isFinite(v) && Math.abs(v) < FAR);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

class Pal {
  constructor(net, seat) { Object.assign(this, { net, seat, id: `p${seat}`, friend: true, name: net.room.nameOf(seat), heard: 0, thing: null, goal: null, hides: false, seeks: false, gliding: false, safe: false, ready: false, x: 0, z: -900 }); }

  get guest() { return this.net.game.together.guests.get(this.seat); }
  get forward() { return this.guest?.forward ?? { x: 0, z: 1 }; }

  update(delta) {
    const { guest, thing: t, goal: g } = this;
    if (guest) guest.ghost = this.hides; // den som er en ting, har ingen kropp
    if (!t) { if (guest) Object.assign(this, { x: guest.head.x, z: guest.head.z }); return; }
    const k = gap(t, g) > 2 ? 1 : 1 - Math.exp(-12 * delta);
    t.x += (g.x - t.x) * k;
    t.z += (g.z - t.z) * k;
    t.y = g.y;
    t.turn += wrap(g.turn - t.turn) * k;
    for (const what of ['hop', 'lean', 'open']) t[what] += (g[what] - t[what]) * k;
    if (t.grown >= 1) t.squash = Math.max(0, t.squash - delta * 0.7);
    Object.assign(this, { x: t.x, z: t.z });
  }

  // Den ble til noe, eller er ikke en ting lenger.
  show(row) {
    const { chapter } = this.net;
    const [kind, x, y, z, turn, hop, lean, squash, open] = row;
    if (!kind) { this.shed(true); return; }
    if (!Object.hasOwn(KINDS, kind) || !chapter.things.meshes[kind] || !spot(x, y, z, turn)) return;
    this.goal = { x, y, z, turn, hop: number(hop, 0, 2), lean: number(lean, -1, 1), open: number(open, 0, 1) };
    if (this.thing?.kind !== kind) {
      this.shed();
      this.thing = chapter.things.add(kind, x, z, turn, { y, fake: this });
      chapter.puff(this.thing, 0.6);
    }
    this.thing.squash = Math.max(this.thing.squash, number(squash, 0, 0.3));
  }

  shed(puff = false) {
    const { chapter } = this.net;
    if (this.thing) { if (puff) chapter.puff(this.thing, 1); chapter.things.remove(this.thing); }
    this.thing = null;
  }

  dispose() { this.shed(); if (this.guest) this.guest.ghost = false; }
}

export class ThingNet extends Fellowship {
  constructor(chapter) {
    super(chapter.game, { kind: 'ting', me: 'you', Pal, fits: (g) => g === 'ting' });
    Object.assign(this, { chapter, always: true, streamed: 0, stated: 0, rows: new Map(), found: new Map(), turns: 0 });
  }

  get ground() { return 'ting'; }
  get settled() { return true; }
  get follows() { return this.company && !this.leads; }
  get gist() { return { b: this.chapter.things.ready === true, s: Math.floor(this.chapter.score) }; }

  met(p, d) { p.ready = d.b === true; p.name = this.room.nameOf(p.seat); p.score = number(d.s, 0, 1e6); }

  get hidden() { return this.pals.filter((p) => p.thing && !p.safe).map((p) => p.thing); }
  get seekers() { return this.pals.filter((p) => p.seeks); }
  get hiding() { return this.pals.filter((p) => p.hides).length; }

  // Venter vi på noen som er på vei hit?
  waits(time) {
    if (this.asking || (!this.room.alone && !this.company && time < CALLED)) return true;
    const coming = [...this.game.together.convoy.rounds].filter(([seat, r]) => r.mode === 'ting' && this.room.people.has(seat)).length;
    return time < EXPECTS && (this.pals.length < coming || this.pals.some((p) => !p.ready));
  }

  // Den av dere som leter denne gangen, eller null når ingen andre er her.
  hunter() {
    if (!this.company) return null;
    const seats = [this.room.seat, ...this.pals.map((p) => p.seat)].sort();
    return seats[this.turns++ % seats.length];
  }

  // En ny runde. Alle tingene er borte.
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
    if (d.a === 'lyd') {
      const { thing } = pal;
      if (!thing) return;
      if (d.k) this.game.sound.from(d.k === 1 ? 'sjimp-klynk' : 'sjimp-glad', [thing.x, 0.5, thing.z], { level: d.k === 1 ? 0.8 : 1.2, rate: 1.6, reach: 6 });
      if (this.leads) apes.alert(thing, number(d.m, 0, 1));
      return;
    }
    if (this.leads) {
      const bot = apes.bots.find((b) => b.name === d.n);
      if (d.a === 'fant' && bot?.thing) chapter.found(bot, pal);
      if (d.a === 'feil' && chapter.state === 'leter') chapter.wait -= number(d.s, 0, 10);
      return;
    }
    if (seat !== this.boss) return;
    if (d.a === 'stand') chapter.stands(d);
    if (d.a === 'er' && d.n === chapter.seed && Array.isArray(d.l)) this.rows = new Map(d.l.slice(0, 8).map((r) => [r[0], r]));
  }

  // --- Apene hos den som ikke leder ---

  // Den gjør det den gjør hos lederen.
  puppet(b, delta) {
    const { apes, things } = this.chapter;
    const { head } = this.game;
    const row = this.rows.get(b.name);
    b.time += b.thing ? delta : 0;
    if (!row) { b.update(delta, head, { x: b.x, z: b.z }); return; }
    const [, x, z, turn, seeks, act, chase, found, kind, hop, lean, squash, open] = row;
    if (!spot(x, z, turn)) return;
    if (kind && !(this.found.get(b.name) > this.age) && Object.hasOwn(KINDS, kind) && things.meshes[kind]) {
      if (b.thing?.kind !== kind) {
        if (b.thing) things.remove(b.thing);
        apes.become(b, { kind, at: { x, z }, turn });
      }
      const { thing: t } = b;
      if (squash > 0.09 && t.grown >= 1 && !(t.squash > 0.03)) this.game.sound.from('sjimp-klynk', [x, 0.5, z], { level: 1.1, rate: b.rate + 0.4, reach: 3.5 });
      const k = 1 - Math.exp(-12 * delta);
      Object.assign(t, { x: t.x + (x - t.x) * k, z: t.z + (z - t.z) * k, turn: t.turn + wrap(turn - t.turn) * k, hop: number(hop, 0, 1), lean: number(lean, -1, 1), open: number(open, 0, 1) });
      if (t.grown >= 1) t.squash = number(squash, 0, 0.3);
      b.role = 'hide';
      b.label(head);
      return;
    }
    if (b.thing) apes.pop(b, null);
    Object.assign(b, { role: seeks ? 'seek' : 'hide', chase: chase ? { x, z } : null, found: found === 1 });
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

  noise(much, kind) { if (this.company) this.tell('lyd', { m: short(much), k: kind }); }

  update(delta) {
    super.update(delta);
    const { chapter } = this;
    if (!this.company || (this.streamed -= delta) > 0) return;
    this.streamed = MOVES;
    const { thing: t, apes } = chapter;
    const { role } = chapter;
    this.tell('jeg', { n: chapter.seed, r: role === 'hide' ? 'h' : role === 'seek' ? 's' : '-', g: chapter.gliding, f: chapter.safe > 0, t: t ? [t.kind, ...[t.x, t.y, t.z, t.turn, t.hop, t.lean, t.squash, t.open].map(short)] : [0] });
    if (!this.leads) return;
    this.tell('er', { n: chapter.seed, l: apes.bots.map((b) => {
      const { thing: o } = b;
      const at = o ?? { x: b.x, z: b.z, turn: b.chimp.heading };
      return [b.name, short(at.x), short(at.z), short(at.turn), b.role === 'seek' ? 1 : 0, b.act?.name ?? 0, b.chase ? 1 : 0, b.found ? 1 : 0, ...(o ? [o.kind, short(o.hop), short(o.lean), short(o.squash), short(o.open)] : [])];
    }) });
  }

  lead(delta) {
    if ((this.stated -= delta) > 0) return;
    this.stated = STATE;
    this.tell('stand', this.chapter.standing);
  }
}
