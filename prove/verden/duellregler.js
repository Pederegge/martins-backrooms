// Reglene i modusen der alle er mot alle: hvem som er med, hvem som er truffet, og hvem som leder. Tallene står som DUEL i lett.js, og DUEL_BUBBLE er de samme reglene med boble.
// Her er det bare tall og navn, og ingenting om bilder, lyd eller hender. Da kan de samme reglene brukes av en som ikke er i samme rom, om vi en gang skal spille mot andre.
// Alle er et navn i players. on(hva, data) får vite alt som skjer, og det er det eneste resten av spillet trenger å høre på.
import { DUEL as D } from './lett.js';

const NOBODY = { score: 0, bonks: 0, bonked: 0, out: 0, best: 0, gold: 0, fired: 0, landed: 0, blasts: 0, close: 0, longest: 0, revenge: 0 };
// Hva du får av det som ligger på banen. Ammo og bananer er for seg.
export const GIVES = { nuts: 'nuts', pines: 'pines', spears: 'spears', bow: 'arrows', bazooka: 'rockets', sword: 'sword', hammer: 'hammer', shield: 'shield', gatling: 'gatling', mines: 'mines', gas: 'gas', pipe: 'pipe' };
const GONE = 9999;  // så lenge er den borte som ikke har flere liv
const LOUD = ['nøtt', 'granat', 'rakett', 'stor', 'pil', 'mine'];
// Så hardt slår dette på nært hold. headset er om den som slår, har briller, og flat om den som blir truffet, spiller på skjerm.
export const strike = (law, how, headset, flat) => ((headset && law.headset[how]) || law.harm[how]) * (headset && flat ? law.headset.flat : 1);
export const NEAR = ['dask', 'sverd', 'hammer', 'skjold', 'rør'];

const HUMAN = /^(you|p\d+)$/; // et menneske, og ikke en av apene som styres av spillet

// Prisene det går an å få. Over nettet sendes bare nummeret, så ingen kan finne på sin egen.
export const AWARDS = ['GOLDEN HAND', 'UNSTOPPABLE', 'BIGGEST BOOM', 'EAGLE EYE', 'SWEET REVENGE', 'UP CLOSE', 'LONG SHOT', 'BONK MAGNET', 'TRIGGER HAPPY', 'SNEAKY MONKEY', 'TRIED THEIR BEST'];

export class Match {
  // spots er tingene man kan plukke opp: { kind, x, z }. law er tallene som gjelder.
  constructor({ spots, on, law = D, random = Math.random }) {
    Object.assign(this, { on, law, random, players: new Map(), state: 'klar', time: law.time, wait: 0, clock: 0, gold: null, lives: 0, fell: 0, teams: 0, bombs: false, bomb: null, tally: [0, 0, 0], keen: [] });
    this.spots = spots.map((s, id) => ({ ...s, id, away: 0, big: s.kind === law.big?.kind }));
    this.lay();
  }

  // --- Spillerne ---

  join(id, name = id) {
    const p = { id, name, ...NOBODY, nemesis: null, by: {} };
    this.players.set(id, p);
    p.side = this.teams ? this.seat(p) : 0;
    this.ready(p);
    this.even();
    return p;
  }

  // --- Lagene ---

  // teams er hvor mange det skal være på hvert lag, og 0 er alle mot alle. side er 1 eller 2.
  members(side, only = () => true) { return [...this.players.values()].filter((p) => p.side === side && only(p)); }

  mates(a, b) { return Boolean(this.teams) && a !== b && this.get(a)?.side > 0 && this.get(a)?.side === this.get(b)?.side; }

  // Så mange mennesker er det plass til på et lag.
  get room() { return Math.max(this.teams, Math.ceil([...this.players.keys()].filter((id) => HUMAN.test(id)).length / 2)); }

  // Mennesker havner på samme lag så lenge det er plass. Apene fyller opp det laget som mangler noen.
  seat(p) {
    const count = (side, only) => this.members(side, (o) => o !== p && (!only || HUMAN.test(o.id))).length;
    if (!HUMAN.test(p.id)) return count(1) > count(2) ? 2 : 1;
    const first = count(2, true) > count(1, true) ? 2 : 1;
    return count(first, true) < this.room ? first : 3 - first;
  }

  // Gjør lagene like store ved å flytte aper. Midt i en runde flyttes ingen. keen er vennene dine fra historien, og de er helst på laget ditt.
  even() {
    if (!this.teams || ['teller', 'runde'].includes(this.state)) return;
    const apes = (side) => this.members(side, (p) => !HUMAN.test(p.id));
    for (let i = 0; i < 24; i++) {
      const big = this.members(1).length > this.members(2).length ? 1 : 2;
      if (this.members(big).length - this.members(3 - big).length < 2) break;
      const [p] = apes(big).sort((a, b) => this.keen.includes(a.id) - this.keen.includes(b.id));
      if (!p) break;
      p.side = 3 - big;
    }
    const mine = this.get('you')?.side;
    if (!mine) return;
    for (const p of apes(3 - mine)) {
      const other = this.keen.includes(p.id) && apes(mine).find((o) => !this.keen.includes(o.id));
      if (other) [p.side, other.side] = [other.side, p.side];
    }
  }

  // Bytter lag før runden. Svarer nei når det andre laget er fullt av mennesker.
  swap(id, side) {
    const p = this.get(id);
    if (!this.teams || !p || p.side === side || ![1, 2].includes(side) || ['teller', 'runde'].includes(this.state) || this.members(side, (o) => HUMAN.test(o.id)).length >= this.room) return false;
    p.side = side;
    this.even();
    return true;
  }

  // Så mange liv laget har igjen til sammen.
  lasts(side) { return this.members(side).reduce((n, p) => n + this.left(p), 0); }

  // Laget som ligger foran, eller 0 når det er likt.
  get ahead() {
    const [a, b] = this.lives && this.lasts(1) !== this.lasts(2) ? [this.lasts(1), this.lasts(2)] : [this.tally[1], this.tally[2]];
    return a === b ? 0 : a > b ? 1 : 2;
  }

  // Det det er om å gjøre å komme til. Lag samler poeng fortere, så da er det flere som skal til.
  get goal() {
    if (this.lives) return null;
    if (this.teams && this.bombs) return this.law.bomb.goal;
    return this.law.goal ? this.law.goal + 3 * this.teams : null;
  }

  get points() { return this.teams ? Math.max(this.tally[1], this.tally[2]) : 0; }

  drop(id) {
    if (this.gold?.owner === id) this.loseGold(null);
    if (this.bomb?.owner === id) this.loseBomb();
    this.players.delete(id);
    this.even();
  }

  // Slik alle begynner, hver gang de kommer inn på banen.
  ready(p) {
    Object.assign(p, { health: this.law.health, bubble: this.law.bubble?.holds ?? 0, down: 0, safe: this.law.safe, calm: 0, streak: 0, quick: 0, last: -99, rounds: this.law.rounds.start });
    for (const [what, { start }] of Object.entries(this.law.carry)) p[what] = start;
  }

  get(id) { return this.players.get(id); }

  up(id) { const p = this.get(id); return Boolean(p) && p.down <= 0; }

  isGold(id) { return this.gold?.owner === id; }

  // Med liv er den som er igjen til slutt, best, og så den som holdt ut lengst. lives er hvor mange alle begynner med, og 0 er uten grense.
  left(p) { return this.lives ? Math.max(0, this.lives - p.bonked) : Infinity; }

  // Alle etter poeng, med den beste først. Er det likt, er den som er blitt truffet minst, foran.
  get table() {
    const last = (p) => (this.lives ? p.out || Infinity : 0);
    return [...this.players.values()].sort((a, b) => (last(a) === last(b) ? 0 : last(b) - last(a)) || (this.lives ? a.bonked - b.bonked : 0) || b.score - a.score || a.bonked - b.bonked);
  }

  get leader() { const [a, b] = this.table; return a && a.score > (b?.score ?? 0) ? a : null; }

  // --- Runden ---

  start() {
    this.even();
    Object.assign(this, { state: 'teller', wait: 3.2, said: 4, time: this.law.time, clock: 0, gold: null, first: false, won: false, fell: 0, next: this.law.gold?.first, tally: [0, 0, 0], bomb: null, fuse: this.law.bomb.first });
    for (const p of this.players.values()) { Object.assign(p, NOBODY, { nemesis: null, by: {} }); this.ready(p); }
    this.lay();
  }

  // Det som ligger på banen når runden begynner. Resten av plassene er tomme.
  lay() {
    for (const s of this.spots) s.away = s.big ? this.law.big.first : this.law.late[s.kind] ?? (this.law.lies.some(([kinds]) => kinds.includes(s.kind)) ? Infinity : 0);
    this.refill(true);
  }

  // Er det for få ute av et slag, er en ny på vei til en av de tomme plassene, helst langt fra de andre. Er for mange på vei, blir de borte igjen.
  refill(now = false) {
    for (const [kinds, most] of this.law.lies) {
      const mine = this.spots.filter((s) => kinds.includes(s.kind) && !s.big);
      const [out, empty] = [mine.filter((s) => s.away < Infinity).sort((a, b) => a.away - b.away), mine.filter((s) => s.away === Infinity)];
      while (out.length > most && out.at(-1).away > 0) out.pop().away = Infinity;
      while (out.length < most && empty.length) {
        const worth = (s) => Math.min(12, ...out.map((o) => Math.hypot(o.x - s.x, o.z - s.z))) + 6 * this.random() - (s === this.taken ? 20 : 0);
        const next = empty.map((s) => [worth(s), s]).sort((a, b) => b[0] - a[0])[0][1];
        empty.splice(empty.indexOf(next), 1);
        next.away = now ? 0 : this.law.again[next.kind];
        out.push(next);
      }
    }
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
      if (p.out) continue;
      if (p.down > 0) { p.down -= delta; if (p.down <= 0) { this.ready(p); this.on('tilbake', { who: p }); } continue; }
      p.safe = Math.max(0, p.safe - delta);
      p.calm += delta;
      const { heal, bubble, health } = this.law;
      if (heal && p.calm > heal.after && p.health < health) p.health = Math.min(health, p.health + heal.speed * delta);
      if (bubble && p.calm > bubble.after && p.bubble < bubble.holds) p.bubble = Math.min(bubble.holds, p.bubble + bubble.speed * delta);
    }
    for (const s of this.spots) {
      if (s.away <= 0) continue;
      const left = s.away;
      s.away -= delta;
      if (s.big && left > this.law.big.horn && s.away <= this.law.big.horn) this.on('snart', { spot: s });
      if (s.away <= 0) this.on('ligger', { spot: s });
    }
    this.refill();
    if (this.bombs) this.bombing(delta); else if (this.law.gold) this.golden(delta); // to ting å løpe etter blir for mye
    if (this.fell) this.settle();
    if (this.time <= 0 || this.won) this.finish();
  }

  // Med liv er det slutt når bare én er igjen, eller når alle menneskene er ute. Da slipper du å se på at apene gjør seg ferdige.
  settle() {
    const all = [...this.players.values()];
    const people = all.filter((p) => HUMAN.test(p.id));
    if (this.teams && [1, 2].some((side) => this.members(side).every((p) => p.out))) this.won = true;
    if (all.filter((p) => !p.out).length < 2 || (people.length && people.every((p) => p.out))) this.won = true;
  }

  finish() {
    this.state = 'slutt';
    this.gold = this.bomb = null;
    this.on('slutt', { table: this.table, awards: this.awards() });
  }

  // --- Treff ---

  // by er den som gjorde det, og how hva det var, med navnene i this.law.harm. far er hvor langt unna den sto. Svarer ja når det gikk inn.
  hurt(id, by, how, { far = 0, much = this.law.harm[how] } = {}) {
    const p = this.get(id);
    if (this.state !== 'runde' || !p || p.down > 0 || p.safe > 0 || this.mates(id, by)) return false; // laget ditt kan du ikke skade
    const from = this.get(by);
    const self = id === by;
    if (self) much *= this.law.self;
    else if (from && this.isGold(by)) much = 99; // et treff er nok
    else if (this.isGold(id)) much *= this.law.gold.tough;
    let left = much;
    if (p.bubble > 0) { // boblen tar det først
      left = this.law.spills.includes(how) ? Math.max(0, much - p.bubble) : 0;
      p.bubble = Math.max(0, p.bubble - much);
      if (p.bubble < 0.05) p.bubble = 0;
    }
    p.health -= left;
    p.calm = 0;
    if (from && !self) from.landed++;
    if (p.health > 0.01) { this.on('treff', { who: p, by: from, how, much }); return true; }
    this.knock(p, from, how, far);
    return true;
  }

  knock(p, from, how, far) {
    const self = !from || from === p;
    const golden = this.isGold(p.id);
    p.health = p.bubble = 0;
    p.down = this.law.away;
    p.bonked++;
    p.streak = 0;
    if (this.lives && p.bonked >= this.lives) Object.assign(p, { out: ++this.fell, down: GONE });
    const said = [];
    if (self) p.score = Math.max(0, p.score - 1);
    else {
      from.bonks++;
      from.streak++;
      from.best = Math.max(from.best, from.streak);
      from.longest = Math.max(from.longest, far);
      if (LOUD.includes(how)) from.blasts++;
      if (NEAR.includes(how)) from.close++;
      from.quick = this.clock - from.last < this.law.quick ? from.quick + 1 : 1;
      from.last = this.clock;
      from.score += golden ? this.law.gold.prize : 1;
      if (this.teams && !this.bombs) this.tally[from.side] += golden ? this.law.gold.prize : 1;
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
    if (this.bomb?.owner === p.id) this.loseBomb();
    this.on('dunk', { who: p, by: self ? null : from, how, far, said, golden });
    if (!self && !this.lives && (this.teams ? !this.bombs && this.goal && this.tally[from.side] >= this.goal : from.score >= this.law.goal)) this.won = true; // runden slutter i neste bilde, så ingen kule er midt i noe
  }

  // --- Det man plukker opp ---

  // Kan den bruke dette nå? Har den alt et våpen, må den be om å bytte (trade), men det store våpenet tar den uansett.
  wants(id, kind) {
    const p = this.get(id);
    const what = GIVES[kind];
    if (!p.trade && kind !== this.law.big?.kind && this.other(p, what)) return false;
    return what ? p[what] < this.law.carry[what].most : { ammo: p.rounds < this.law.rounds.most, bananas: p.health < this.law.health - 0.05 }[kind];
  }

  // Våpenet den må gi fra seg for å ta dette.
  other(p, what) { const { slot } = this.law; return slot?.includes(what) ? slot.find((k) => k !== what && p[k] > 0) : null; }

  // Sekunder til det store våpenet kommer igjen. Det kommer alltid på det samme klokkeslettet i runden, så alle kan lære seg det.
  due() {
    const { first, every } = this.law.big;
    const left = every - ((this.clock - first) % every);
    return left < 20 ? left + every : left;
  }

  take(id, spot) {
    const p = this.get(id);
    if (this.state !== 'runde' || !this.up(id) || spot.away > 0 || !this.wants(id, spot.kind)) return false;
    this.taken = spot;
    spot.away = spot.big ? this.due() : this.law.lies.some(([kinds]) => kinds.includes(spot.kind)) ? Infinity : this.law.again[spot.kind];
    this.on('tok', { who: p, spot, ...this.gain(p, spot) });
    return true;
  }

  // Det du får av det. what er hva det var, og fresh om det er det første av det slaget.
  gain(p, spot) {
    if (spot.kind === 'ammo') p.rounds = Math.min(this.law.rounds.most, p.rounds + this.law.rounds.box);
    if (spot.kind === 'bananas') p.health = Math.min(this.law.health, p.health + this.law.bananas);
    const what = GIVES[spot.kind];
    const fresh = Boolean(what) && !p[what]; // det første av det slaget
    for (let old; (old = this.other(p, what));) p[old] = 0;
    if (what) p[what] = Math.min(this.law.carry[what].most, p[what] + this.law.carry[what].pile);
    return { what, fresh };
  }

  // Sekken er tom. Brukes for venner over nett, som selv holder rede på hva de har.
  empty(p) {
    p.rounds = 0;
    for (const what of Object.keys(this.law.carry)) p[what] = 0;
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
      if (this.next <= 0 && this.time > this.law.gold.last) { this.gold = { owner: null, at: null, left: this.law.gold.lies }; this.on('gullnøtt', { gold: this.gold }); }
      return;
    }
    gold.left -= delta;
    if (gold.left > 0) return;
    const had = gold.owner;
    this.gold = null;
    this.next = this.law.gold.again;
    this.on('gulltatt', { who: this.get(had) ?? null });
  }

  takeGold(id) {
    const { gold } = this;
    const p = this.get(id);
    if (!gold || gold.owner || !this.up(id) || this.state !== 'runde') return false;
    Object.assign(gold, { owner: id, left: this.law.gold.lasts });
    p.health = this.law.health;
    this.on('gullape', { who: p });
    return true;
  }

  // Gullapen ble slått ned. Gullnøtten ligger igjen, og alle kan ta den.
  loseGold() {
    this.gold = { owner: null, at: this.gold.owner, left: this.law.gold.lies };
    this.on('gulltapt', { gold: this.gold });
  }

  // --- Bomben ---

  // Én bombe kommer midt på banen. Bær den til leiren til de andre, så smeller den og laget ditt får et poeng.
  bombing(delta) {
    const { bomb } = this;
    if (!bomb) {
      this.fuse -= delta;
      if (this.fuse <= 0) { this.bomb = { owner: null, at: null, spot: null, left: Infinity }; this.on('bombe', { bomb: this.bomb }); }
      return;
    }
    if (bomb.owner || (bomb.left -= delta) > 0) return;
    this.bomb = { owner: null, at: null, spot: null, left: Infinity }; // ingen tok den der den falt, så den er tilbake på midten
    this.on('bombe', { bomb: this.bomb });
  }

  takeBomb(id) {
    if (!this.bomb || this.bomb.owner || !this.up(id) || this.state !== 'runde') return false;
    Object.assign(this.bomb, { owner: id, left: Infinity });
    this.on('bombetatt', { who: this.get(id), bomb: this.bomb });
    return true;
  }

  loseBomb() {
    this.bomb = { owner: null, at: this.bomb.owner, spot: null, left: this.law.bomb.lies };
    this.on('bombemist', { bomb: this.bomb });
  }

  // Den som bærer bomben, er framme i leiren til de andre.
  plant() {
    const who = this.get(this.bomb?.owner);
    if (!who || this.state !== 'runde') return;
    this.bomb = null;
    this.fuse = this.law.bomb.again;
    who.score += this.law.bomb.prize;
    this.tally[who.side]++;
    this.on('bombesmell', { who });
    if (this.goal && this.tally[who.side] >= this.goal) this.won = true;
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
