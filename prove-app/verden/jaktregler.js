// Reglene i Be the monster: hvem som er med, hvem som er monster, hvem som er tatt, og hva det gir. Tallene står som CATCH i lett.js.
// Her er det bare tall og navn, og ingenting om bilder, lyd eller hender. En spiller er like mye en venn på nett som en av apene her inne.
// Alt en spiller gjør, kommer inn som et kall med navnet på den som gjorde det. on(hva, data) får vite alt som skjer.
//
// Rekkefølgen: 'velger' (alle velger monster mens de andre ser på), 'gjemmer', 'jakt', 'ferdig', og så 'velger' igjen. Etter den siste runden kommer 'slutt'.
// Mellom rundene venter reglene i 'hjem' til alle er tilbake i rommet. Da kalles open().
import { CATCH as H } from './lett.js';
import { rules } from './nivaa.js';

const NOTHING = { score: 0, got: 0, hid: 0, safe: 0 };

export class Hunt {
  constructor({ on, random = Math.random }) {
    Object.assign(this, { on, random, players: new Map(), state: 'hjem', round: 0, match: 1, wait: 0, clock: 0 });
  }

  // --- Spillerne ---

  // real er en som spiller selv. De får være monster annenhver runde, så ingen må vente lenge.
  // x, z, head og hands er hvor den er. Det fylles inn av den som flytter på den.
  join({ id, name, ape = null, real = false }) {
    const p = { id, name, ape, real, x: 0, z: 0, head: null, hands: null, kind: null, ready: false, monster: false, first: false, turns: 0, last: -1, share: 0, ...NOTHING };
    this.players.set(id, p);
    // Kommer du midt i en jakt, er du på laget som leter.
    if (this.state === 'jakt') p.monster = true;
    this.on('kom', { who: p });
    return p;
  }

  drop(id) {
    const p = this.get(id);
    if (!p) return;
    this.players.delete(id);
    this.on('gikk', { who: p });
    if (this.state === 'velger' && !this.monsters.length) this.cast();
    if (this.state === 'jakt') this.check();
  }

  get(id) { return this.players.get(id); }

  get all() { return [...this.players.values()]; }
  get monsters() { return this.all.filter((p) => p.monster); }
  get apes() { return this.all.filter((p) => !p.monster); }

  // Alle etter poeng, med den beste først.
  get table() { return this.all.sort((a, b) => b.score - a.score || b.got - a.got); }

  // Det blir litt vanskeligere for hver runde, og for hver omgang.
  get plan() {
    const n = this.round - 1 + H.step * (this.match - 1);
    const last = H.plans.length - 1;
    const plan = H.plans[n > last ? last - ((last - n) % 2 ? 1 : 0) : Math.max(0, n)];
    const more = Math.min(H.most, Math.max(0, n - last) * H.more);
    const { fierce, aim } = rules();
    return { ...plan, run: plan.run * (1 + more) * fierce, chase: plan.chase * (1 + more) * fierce, nose: plan.nose * aim, patience: plan.patience / aim };
  }

  // --- Runden ---

  // Alle er i rommet, og valget begynner.
  open() {
    if (this.state === 'slutt') { this.match++; this.round = 0; for (const p of this.all) Object.assign(p, NOTHING); }
    this.round++;
    Object.assign(this, { state: 'velger', wait: this.round === 1 && this.match === 1 ? H.pick.first : H.pick.next });
    for (const p of this.all) Object.assign(p, { ready: false, monster: false, first: false, share: 0 });
    this.cast();
    this.on('velger', { round: this.round });
  }

  // Hvem er monster nå? Annenhver runde en som spiller selv, ellers en av de andre. Er dere flere som spiller selv, er en av dere monster hver runde. Den som har ventet lengst, går først.
  cast() {
    const many = Math.max(1, Math.min(this.plan.monsters, Math.floor(this.players.size / 2)));
    const waited = (list) => list.map((p) => [p.turns * 100 + p.last + this.random(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
    const [real, rest] = [waited(this.all.filter((p) => p.real)), waited(this.all.filter((p) => !p.real))];
    const row = this.round % 2 || real.length > 1 ? [real.shift(), ...rest, ...real] : [...rest, ...real];
    for (const p of row.filter(Boolean).slice(0, many)) Object.assign(p, { monster: true, first: true, turns: p.turns + 1, last: this.match * 10 + this.round });
  }

  // who valgte et monster. Det kan byttes så lenge man ikke er klar.
  choose(id, kind) {
    const p = this.get(id);
    if (this.state !== 'velger' || !p || p.ready || p.kind === kind) return false;
    p.kind = kind;
    this.on('valgte', { who: p, kind });
    return true;
  }

  // Er alle klare, begynner det med en gang.
  ready(id) {
    const p = this.get(id);
    if (this.state !== 'velger' || !p || p.ready || !p.kind) return false;
    p.ready = true;
    this.on('klar', { who: p });
    if (this.all.every((o) => o.ready)) this.wait = Math.min(this.wait, H.pick.all);
    return true;
  }

  // En venn som kom etter at valget var over, får det som ble valgt ved portalen.
  late(id, kind) { const p = this.players.get(id); if (this.state === 'gjemmer' && this.round === 1 && p && !p.monster) p.kind = kind; }

  // Den som ikke rakk å velge, får det den hadde sist, eller et tilfeldig av dem i kinds.
  settle(kinds) {
    for (const p of this.all) p.kind ??= kinds[Math.floor(this.random() * kinds.length)];
  }

  update(delta) {
    const { state } = this;
    if (state === 'hjem') return;
    if (state === 'jakt') { this.hunt(delta); return; }
    const before = Math.ceil(this.wait);
    this.wait -= delta;
    if (Math.ceil(this.wait) < before && this.wait > 0 && this.wait < 5) this.on('tell', { n: Math.ceil(this.wait) });
    if (this.wait > 0) return;
    if (state === 'velger') { Object.assign(this, { state: 'gjemmer', wait: H.head }); this.on('gjemmer', {}); }
    else if (state === 'gjemmer') { Object.assign(this, { state: 'jakt', clock: this.plan.time }); this.on('jakt', {}); }
    else if (state === 'ferdig') {
      if (this.round >= H.rounds) { Object.assign(this, { state: 'slutt', wait: H.show }); this.on('slutt', { table: this.table }); } else { this.state = 'hjem'; this.on('hjem', {}); }
    } else if (state === 'slutt') { this.wait = 0; this.on('igjen', {}); }
  }

  hunt(delta) {
    const before = this.clock;
    this.clock = Math.max(0, this.clock - delta);
    for (const p of this.apes) {
      p.hid += delta;
      p.share += delta * H.points.second;
      const whole = Math.floor(p.share);
      if (whole) { p.share -= whole; p.score += whole; }
    }
    for (const mark of [30, 10]) if (before > mark && this.clock <= mark) this.on('igjen-tid', { seconds: mark });
    if (this.clock <= 0) this.finish(false);
  }

  // by tok id. Den som blir tatt, er på laget som leter resten av runden. Svarer ja når det gjaldt.
  take(id, by) {
    const [p, from] = [this.get(id), this.get(by)];
    if (this.state !== 'jakt' || !p || p.monster) return false;
    p.monster = true;
    if (from) { from.got++; from.score += H.points.take; }
    this.on('tatt', { who: p, by: from ?? null, left: this.apes.length });
    this.check();
    return true;
  }

  check() { if (!this.apes.length) this.finish(true); }

  finish(all) {
    if (this.state !== 'jakt') return;
    Object.assign(this, { state: 'ferdig', wait: H.after });
    if (all) for (const p of this.all.filter((o) => o.first)) p.score += H.points.all;
    else for (const p of this.apes) { p.score += H.points.safe; p.safe++; }
    this.on('ferdig', { all, safe: this.apes });
  }
}
