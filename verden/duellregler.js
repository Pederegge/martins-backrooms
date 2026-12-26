// Reglene i modusen der alle er mot alle: hvem som er med, hvem som er truffet, og hvem som leder. Tallene står som DUEL i lett.js.
// Her er det bare tall og navn, og ingenting om bilder, lyd eller hender. Da kan de samme reglene brukes av en som ikke er i samme rom, om vi en gang skal spille mot andre.
// Alle er et navn i players. on(hva, data) får vite alt som skjer, og det er det eneste resten av spillet trenger å høre på.
import { DUEL as D } from './lett.js';

const NOBODY = { score: 0, bonks: 0, bonked: 0, best: 0, gold: 0, fired: 0, landed: 0, blasts: 0, close: 0, longest: 0, revenge: 0 };
// Hva du får av det som ligger på banen. Ammo og bananer er for seg.
export const GIVES = { nuts: 'nuts', pines: 'pines', spears: 'spears', bow: 'arrows', bazooka: 'rockets', sword: 'sword', hammer: 'hammer', shield: 'shield' };
const LOUD = ['nøtt', 'granat', 'rakett', 'stor', 'pil'];
export const NEAR = ['dask', 'sverd', 'hammer', 'skjold'];

export class Match {
  // spots er tingene man kan plukke opp: { kind, x, z }.
  constructor({ spots, on, random = Math.random }) {
    Object.assign(this, { on, random, players: new Map(), state: 'klar', time: D.time, wait: 0, clock: 0, gold: null });
    this.spots = spots.map((s, id) => ({ ...s, id, away: 0 }));
  }

  // --- Spillerne ---

  join(id, name = id) {
    const p = { id, name, ...NOBODY, nemesis: null, by: {} };
    this.players.set(id, p);
    this.ready(p);
    return p;
  }

  drop(id) {
    if (this.gold?.owner === id) this.loseGold(null);
    this.players.delete(id);
  }

  // Slik alle begynner, hver gang de kommer inn på banen.
  ready(p) {
    Object.assign(p, { health: D.health, down: 0, safe: D.safe, calm: 0, streak: 0, quick: 0, last: -99, rounds: D.rounds.start });
    for (const [what, { start }] of Object.entries(D.carry)) p[what] = start;
  }

  get(id) { return this.players.get(id); }

  up(id) { const p = this.get(id); return Boolean(p) && p.down <= 0; }

  isGold(id) { return this.gold?.owner === id; }

  // Alle etter poeng, med den beste først. Er det likt, er den som er blitt truffet minst, foran.
  get table() { return [...this.players.values()].sort((a, b) => b.score - a.score || a.bonked - b.bonked); }

  get leader() { const [a, b] = this.table; return a && a.score > (b?.score ?? 0) ? a : null; }

  // --- Runden ---

  start() {
    Object.assign(this, { state: 'teller', wait: 3.2, said: 4, time: D.time, clock: 0, gold: null, first: false, warned: false, next: D.gold.first });
    for (const p of this.players.values()) { Object.assign(p, NOBODY, { nemesis: null, by: {} }); this.ready(p); }
    for (const s of this.spots) s.away = 0;
  }

  update(delta) {
    if (this.state === 'teller') {
      this.wait -= delta;
      const n = Math.ceil(this.wait);
      if (n < this.said && n > 0 && n < 4) { this.said = n; this.on('tell', { n }); }
      if (this.wait <= 0) { this.state = 'runde'; this.on('kjør', {}); }
      return;
    }
    if (this.state !== 'runde') return;
    this.clock += delta;
    const before = this.time;
    this.time = Math.max(0, this.time - delta);
    for (const mark of [60, 10]) if (before > mark && this.time <= mark) this.on('igjen', { seconds: mark });
    if (this.time < 5 && Math.ceil(before) !== Math.ceil(this.time) && this.time > 0) this.on('tikk', {});
    for (const p of this.players.values()) {
      if (p.down > 0) { p.down -= delta; if (p.down <= 0) { this.ready(p); this.on('tilbake', { who: p }); } continue; }
      p.safe = Math.max(0, p.safe - delta);
      p.calm += delta;
      if (p.calm > D.heal.after && p.health < D.health) p.health = Math.min(D.health, p.health + D.heal.speed * delta);
    }
    for (const s of this.spots) if (s.away > 0 && (s.away -= delta) <= 0) this.on('ligger', { spot: s });
    this.golden(delta);
    if (this.time <= 0) this.finish();
  }

  finish() {
    this.state = 'slutt';
    this.gold = null;
    this.on('slutt', { table: this.table, awards: this.awards() });
  }

  // --- Treff ---

  // by er den som gjorde det, og how hva det var, med navnene i D.harm. far er hvor langt unna den sto. Svarer ja når det gikk inn.
  hurt(id, by, how, { far = 0, much = D.harm[how] } = {}) {
    const p = this.get(id);
    if (this.state !== 'runde' || !p || p.down > 0 || p.safe > 0) return false;
    const from = this.get(by);
    const self = id === by;
    if (self) much *= D.self;
    else if (from && this.isGold(by)) much = 99; // et treff er nok
    else if (this.isGold(id)) much *= D.gold.tough;
    p.health -= much;
    p.calm = 0;
    if (from && !self) from.landed++;
    if (p.health > 0.01) { this.on('treff', { who: p, by: from, how, much }); return true; }
    this.knock(p, from, how, far);
    return true;
  }

  knock(p, from, how, far) {
    const self = !from || from === p;
    const golden = this.isGold(p.id);
    p.health = 0;
    p.down = D.away;
    p.bonked++;
    p.streak = 0;
    const said = [];
    if (self) p.score = Math.max(0, p.score - 1);
    else {
      from.bonks++;
      from.streak++;
      from.best = Math.max(from.best, from.streak);
      from.longest = Math.max(from.longest, far);
      if (LOUD.includes(how)) from.blasts++;
      if (NEAR.includes(how)) from.close++;
      from.quick = this.clock - from.last < D.quick ? from.quick + 1 : 1;
      from.last = this.clock;
      from.score += golden ? D.gold.prize : 1;
      if (this.isGold(from.id)) from.gold++;
      p.by[from.id] = (p.by[from.id] ?? 0) + 1;
      if (golden) said.push('gull');
      if (!this.first) { this.first = true; said.push('første'); }
      if (from.quick > 1) said.push(from.quick > 2 ? 'tre' : 'to');
      if (from.nemesis === p.id) { said.push('hevn'); from.revenge++; from.nemesis = null; }
      if (from.streak === 5) said.push('fem');
      p.nemesis = from.id;
    }
    if (golden) this.loseGold(from);
    this.on('dunk', { who: p, by: self ? null : from, how, far, said, golden });
  }

  // --- Det man plukker opp ---

  // Kan den bruke dette nå?
  wants(id, kind) {
    const p = this.get(id);
    const what = GIVES[kind];
    return what ? p[what] < D.carry[what].most : { ammo: p.rounds < D.rounds.most, bananas: p.health < D.health - 0.05 }[kind];
  }

  take(id, spot) {
    const p = this.get(id);
    if (this.state !== 'runde' || !this.up(id) || spot.away > 0 || !this.wants(id, spot.kind)) return false;
    spot.away = D.again[spot.kind];
    this.on('tok', { who: p, spot, ...this.gain(p, spot) });
    return true;
  }

  // Det du får av det. what er hva det var, og fresh om det er det første av det slaget.
  gain(p, spot) {
    if (spot.kind === 'ammo') p.rounds = Math.min(D.rounds.most, p.rounds + D.rounds.box);
    if (spot.kind === 'bananas') p.health = Math.min(D.health, p.health + D.bananas);
    const what = GIVES[spot.kind];
    const fresh = Boolean(what) && !p[what]; // det første av det slaget
    if (what) p[what] = Math.min(D.carry[what].most, p[what] + D.carry[what].pile);
    return { what, fresh };
  }

  // Sekken er tom. Brukes for venner over nett, som selv holder rede på hva de har.
  empty(p) {
    p.rounds = 0;
    for (const what of Object.keys(D.carry)) p[what] = 0;
  }

  // Bruker opp ett skudd. Svarer nei når det er tomt. Gullapen går aldri tom.
  spend(id, what) {
    const p = this.get(id);
    if (what === 'rounds' && this.isGold(id)) { p.fired++; return true; }
    if (p[what] < 1) return false;
    p[what]--;
    p.fired++;
    return true;
  }

  // --- Gullkokosnøtten ---

  golden(delta) {
    const { gold } = this;
    if (!gold) {
      this.next -= delta;
      if (this.next <= 0 && this.time > D.gold.last) { this.gold = { owner: null, at: null, left: D.gold.lies }; this.on('gullnøtt', { gold: this.gold }); }
      return;
    }
    gold.left -= delta;
    if (gold.left > 0) return;
    const had = gold.owner;
    this.gold = null;
    this.next = D.gold.again;
    this.on('gulltatt', { who: this.get(had) ?? null });
  }

  takeGold(id) {
    const { gold } = this;
    const p = this.get(id);
    if (!gold || gold.owner || !this.up(id) || this.state !== 'runde') return false;
    Object.assign(gold, { owner: id, left: D.gold.lasts });
    p.health = D.health;
    this.on('gullape', { who: p });
    return true;
  }

  // Gullapen ble slått ned. Gullnøtten ligger igjen, og alle kan ta den.
  loseGold() {
    this.gold = { owner: null, at: this.gold.owner, left: D.gold.lies };
    this.on('gulltapt', { gold: this.gold });
  }

  // --- Prisene til slutt ---

  // Alle får én hver, så lenge det er noe å gi for.
  awards() {
    const all = [...this.players.values()];
    const aim = (p) => (p.fired > 7 ? p.landed / p.fired : 0);
    const LIST = [
      ['GOLDEN HAND', (p) => p.gold, 2], ['UNSTOPPABLE', (p) => p.best, 3], ['BIGGEST BOOM', (p) => p.blasts, 2], ['EAGLE EYE', (p) => aim(p), 0.3], ['SWEET REVENGE', (p) => p.revenge, 2], ['UP CLOSE', (p) => p.close, 3],
      ['LONG SHOT', (p) => p.longest, 12], ['BONK MAGNET', (p) => p.bonked, 4], ['TRIGGER HAPPY', (p) => p.fired, 30], ['SNEAKY MONKEY', (p) => 9 - p.bonked, 7], ['TRIED THEIR BEST', () => 1, 1],
    ];
    const out = new Map();
    for (const [title, how, least] of LIST) {
      const [best] = all.filter((p) => !out.has(p.id)).map((p) => [how(p), p]).sort((a, b) => b[0] - a[0]);
      if (best && best[0] >= least) out.set(best[1].id, title);
    }
    return out;
  }

  // --- Hvor man kommer tilbake ---

  // Det stedet som er lengst fra alle som kan skyte deg. enemies er stedene de står, og seen(sted, fiende) om de ser det.
  spawn(places, enemies, seen = () => false) {
    const worth = (at) => Math.min(20, ...enemies.map((e) => Math.hypot(at.x - e.x, at.z - e.z) - (seen(at, e) ? 9 : 0))) + 3 * this.random();
    return places.map((at) => [worth(at), at]).sort((a, b) => b[0] - a[0])[0][1];
  }
}
