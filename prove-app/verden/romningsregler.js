// Reglene i ESCAPE: hvem som er vakt, hvem som sitter i buret, hvor kortene er, og hva det gir. Tallene står som ESCAPE i lett.js.
// Som i jaktregler.js er det bare tall og navn her. Alt en spiller gjør, kommer inn som et kall med navnet på den som gjorde det, og on(hva, data) får vite alt som skjer.
//
// Rekkefølgen: 'hjem' (venter), 'klar' (alle står i buret), 'runde', 'ferdig', og så 'hjem' igjen. Etter den siste runden kommer 'slutt'.
// En ape er 'fri', 'nett' (i et nett, på vei til buret), 'bur' eller 'ute' (kom seg til båten).
import { ESCAPE as E } from './lett.js';

const NOTHING = { score: 0, got: 0, out: 0, freed: 0, cards: 0 };

export class Escape {
  // spots er stedene et kort kan ligge, { x, z, zone }.
  constructor({ on, spots, random = Math.random }) {
    Object.assign(this, { on, spots, random, players: new Map(), state: 'hjem', round: 0, match: 1, wait: 0, clock: 0, cards: [], read: 0, last: [] });
  }

  join({ id, name, ape = null, real = false }) {
    const p = { id, name, ape, real, x: 0, z: 0, guard: false, at: 'fri', turns: 0, last: -1, ...NOTHING };
    this.players.set(id, p);
    if (['klar', 'runde'].includes(this.state)) p.at = 'bur'; // kommer du midt i, må noen slippe deg ut
    this.on('kom', { who: p });
    return p;
  }

  drop(id) {
    const p = this.get(id);
    if (!p) return;
    this.lay(p);
    this.players.delete(id);
    this.on('gikk', { who: p });
    if (['klar', 'runde'].includes(this.state)) {
      // Går vakten før jakten er i gang, trekkes en ny, og runden begynner på nytt. Senere er runden over.
      if (p.guard && this.all.length > 1 && (this.state === 'klar' || this.early)) { this.round--; this.begin(); } else if (p.guard) this.finish(); else this.check();
    }
  }

  get(id) { return this.players.get(id); }
  get all() { return [...this.players.values()]; }
  get guard() { return this.all.find((p) => p.guard) ?? null; }
  get apes() { return this.all.filter((p) => !p.guard); }
  get free() { return this.apes.filter((p) => p.at === 'fri'); }
  get caught() { return this.apes.filter((p) => p.at === 'bur'); }
  get table() { return this.all.sort((a, b) => b.score - a.score || b.out - a.out); }
  get open() { return this.read >= this.cards.length && this.cards.length > 0; }
  get early() { return this.state === 'runde' && this.clock > E.time - E.head && !this.open; } // vakten må vente litt
  get plan() { return E.guards[Math.min(E.guards.length - 1, Math.max(0, Math.floor((this.round - 1) / 2) + this.match - 1))]; }

  give(p, points) { p.score += points; }

  // --- Runden ---

  begin() {
    if (this.state === 'slutt') { this.match++; this.round = 0; for (const p of this.all) Object.assign(p, NOTHING); }
    this.round++;
    for (const p of this.all) Object.assign(p, { guard: false, at: 'fri' });
    const g = this.cast();
    if (g) Object.assign(g, { guard: true, turns: g.turns + 1, last: this.match * 10 + this.round });
    this.deal();
    Object.assign(this, { state: 'klar', wait: E.start, clock: E.time, read: 0 });
    this.on('klar', { round: this.round, guard: g });
  }

  // Er du alene med apene i spillet, er du vakt annenhver runde. Er dere flere, går det på omgang mellom dere. Den som har ventet lengst, er først.
  cast() {
    const waited = (list) => list.map((p) => [p.turns * 1000 + p.last + this.random(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
    const [real, rest] = [waited(this.all.filter((p) => p.real)), waited(this.all.filter((p) => !p.real))];
    return (real.length > 1 || this.round % 2 === 0 ? real[0] : rest[0]) ?? rest[0] ?? real[0];
  }

  // To kort i hver sin del av øya, og aldri der de lå sist.
  deal() {
    const fresh = this.spots.map((s, i) => i).filter((i) => !this.last.includes(i));
    const take = (list) => list[Math.floor(this.random() * list.length)];
    const a = take(fresh);
    const b = take(fresh.filter((i) => this.spots[i].zone !== this.spots[a].zone));
    this.last = [a, b];
    this.cards = this.last.map((i) => ({ x: this.spots[i].x, z: this.spots[i].z, up: Boolean(this.spots[i].up), by: null, used: false }));
  }

  update(delta) {
    const { state } = this;
    if (state === 'hjem') return;
    if (state === 'runde') { this.run(delta); return; }
    const before = Math.ceil(this.wait);
    this.wait -= delta;
    if (state === 'klar' && Math.ceil(this.wait) < before && this.wait > 0 && this.wait < 4) this.on('tell', { n: Math.ceil(this.wait) });
    if (this.wait > 0) return;
    if (state === 'klar') { this.state = 'runde'; this.on('runde', {}); }
    else if (state === 'ferdig') {
      if (this.round >= E.rounds) { Object.assign(this, { state: 'slutt', wait: E.show }); this.on('slutt', { table: this.table }); } else { this.state = 'hjem'; this.on('hjem', {}); }
    } else if (state === 'slutt') { this.wait = 0; this.on('igjen', {}); }
  }

  run(delta) {
    const before = this.clock;
    this.clock = Math.max(0, this.clock - delta);
    const gone = E.time - E.head;
    if (before > gone && this.clock <= gone) this.on('slipp', {}); // vakten får gå
    for (const mark of [30, 10]) if (before > mark && this.clock <= mark) this.on('igjen-tid', { seconds: mark });
    if (this.clock <= 0) this.finish();
  }

  // --- Det en spiller gjør ---

  can(id) { const p = this.get(id); return this.state === 'runde' && p && !p.guard && p.at === 'fri' ? p : null; }

  // Fant kort nummer n. Man kan bare bære ett.
  grab(id, n) {
    const [p, card] = [this.can(id), this.cards[n]];
    if (!p || !card || card.by || card.used || this.cards.some((c) => c.by === id)) return false;
    card.by = id;
    if (!card.found) { card.found = true; p.cards++; this.give(p, E.points.card); this.on('kort', { who: p, n, first: true }); } else this.on('kort', { who: p, n, first: false }); // et kort noen mistet, gir ikke poeng en gang til
    return true;
  }

  // Dro kortet i leseren ved en av portene.
  use(id, gate = 0) {
    const p = this.can(id);
    const n = this.cards.findIndex((c) => c.by === id);
    if (!p || n < 0) return false;
    Object.assign(this.cards[n], { by: null, used: true });
    this.read++;
    this.give(p, E.points.open);
    if (this.open) this.clock = Math.min(this.clock, E.hurry);
    this.on('lest', { who: p, n, gate, open: this.open });
    return true;
  }

  // Nettet traff.
  catch(id) {
    const [p, { guard }] = [this.can(id), this];
    if (!p || this.early) return false;
    p.at = 'nett';
    this.lay(p);
    if (guard) guard.got++;
    this.on('fanget', { who: p, by: guard });
    return true;
  }

  // Den i nettet er kommet i buret.
  jail(id) {
    const p = this.get(id);
    if (this.state !== 'runde' || p?.at !== 'nett') return false;
    p.at = 'bur';
    this.on('bur', { who: p, left: this.free.length });
    this.check();
    return true;
  }

  // Mister kortet der den står.
  lay(p) {
    const n = this.cards.findIndex((c) => c.by === p.id);
    if (n < 0) return;
    Object.assign(this.cards[n], { by: null, x: p.x, z: p.z, up: Boolean(p.up) });
    this.on('mistet', { who: p, n });
  }

  // Åpnet buret for alle som sitter der.
  release(id) {
    const [p, out] = [this.can(id), this.caught];
    if (!p || !out.length) return false;
    for (const o of out) o.at = 'fri';
    p.freed += out.length;
    this.give(p, E.points.free * out.length);
    this.on('sluppet', { who: p, out });
    return true;
  }

  leave(id) {
    const p = this.can(id);
    if (!p || !this.open) return false;
    p.at = 'ute';
    p.out++;
    this.give(p, E.points.out);
    this.on('ute', { who: p, left: this.free.length });
    this.check();
    return true;
  }

  // Runden er over når ingen er fri lenger, og ingen er på vei til buret.
  check() { if (this.state === 'runde' && !this.apes.some((p) => ['fri', 'nett'].includes(p.at))) this.finish(); }

  finish() {
    if (!['klar', 'runde'].includes(this.state)) return;
    const { guard, apes } = this;
    const held = apes.filter((p) => ['bur', 'nett'].includes(p.at));
    const out = apes.filter((p) => p.at === 'ute');
    if (guard) this.give(guard, E.points.hold * held.length + (apes.length && held.length === apes.length ? E.points.all : 0));
    Object.assign(this, { state: 'ferdig', wait: E.after });
    this.on('ferdig', { held: held.length, out: out.length, all: held.length === apes.length });
  }
}
