// Kurven du og vennene fyller sammen: alt dere tjener, uansett hva dere spiller, legges i den. Når den er full, får alle poeng, og dere begynner på en ny.
// Hver tar vare på sin egen del, og kurven er summen av dem som er her. Derfor står den der den stod når dere møtes igjen, og ingen mister noe på å gå.
// Den er bare for venner i et rom med kode, og ikke for dem du ikke kjenner.
import { onFresh } from './friskt.js';
import { bonus, onGain, tell } from './oppgaver.js';
import { EXTRAS } from './satser.js';
import { TESTING } from './tester.js';

const STORE = `chimps.felleskurv${TESTING ? '.test' : ''}`;
export const FULL = 400;      // så mange poeng til sammen fyller den
const EVERY = 2;              // sekunder mellom hver gang du sier fra om din del
const whole = (n) => (Number.isFinite(n) && n > 0 ? Math.min(FULL, Math.floor(n)) : 0);

let mine = null;              // n er hvor mange kurver du har vært med på å fylle, og p er det du har lagt i den som er framme
let version = 0;
function read() {
  if (mine) return mine;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* da begynner den tom */ }
  mine = { n: Number.isInteger(s?.n) && s.n > 0 ? s.n : 0, p: whole(s?.p) };
  return mine;
}
function save() { version++; try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da huskes den til siden lukkes */ } }
onFresh(() => { mine = null; version++; });

let now = null;               // kurven som er i gang, eller ingenting når du er alene
export const basketStamp = () => version;
// Det tavlene viser: hvor full den er, og hvor mye som skal til. Null når du ikke er sammen med noen.
export const basket = () => (now?.on ? { have: Math.min(FULL, now.total), full: FULL, each: EXTRAS.felles } : null);

export class Basket {
  constructor(together) {
    Object.assign(this, { together, parts: new Map(), wait: 0, stirred: false, on: false });
    now = this;
    const { room } = together;
    room.hear('kurv', (d, seat) => this.take(d, seat));
    room.on('inne', () => { this.parts.clear(); this.stirred = true; version++; });
    room.on('kom', () => { this.stirred = true; this.wait = 0; });
    room.on('borte', ({ seat }) => { this.parts.delete(seat); version++; });
    onGain((n) => this.add(n));
  }

  get total() { return [...this.parts.values()].reduce((sum, part) => sum + part.p, read().p); }

  add(n) {
    if (!this.on || this.filling) return; // det du får for en full kurv, går ikke i den neste
    read().p = whole(mine.p + n);
    save();
    this.stirred = true;
    this.check();
  }

  // En venn sier fra om sin del. least er den første kurven vi hører på etter en full, så en melding som var underveis, ikke teller to ganger.
  take(d, seat) {
    if (!this.on || !Number.isInteger(d?.n) || d.n < 0) return;
    const part = this.parts.get(seat) ?? { n: 0, p: 0, least: 0 };
    if (d.full === 1 && d.n > part.n && this.total >= FULL / 2 && this.parts.has(seat)) this.fill(false);
    if (d.n < part.least) return;
    this.parts.set(seat, { ...part, n: d.n, p: whole(d.p) });
    version++;
    this.check();
  }

  check() { if (this.total >= FULL) this.fill(true); }

  // Full! first er den som så det først, og sier det til de andre.
  fill(first) {
    if (this.rest > 0) return;
    this.rest = 5;
    Object.assign(read(), { n: mine.n + 1, p: 0 });
    for (const [seat, part] of this.parts) this.parts.set(seat, { n: part.n, p: 0, least: part.n + 1 });
    save();
    if (first) this.say(1);
    this.stirred = true;
    this.filling = true;
    bonus('felles');
    this.filling = false;
    tell(`You filled the basket\ntogether! +${EXTRAS.felles} each`, true);
    const { game, guests } = this.together;
    game.sound?.once('jubel');
    for (const guest of guests.values()) if (guest.shown) game.spark?.(guest.head, 24);
  }

  say(full = 0) { this.together.room.tell('kurv', { n: read().n, p: mine.p, ...(full && { full }) }); }

  update(delta) {
    const { room } = this.together;
    const on = room.inside && !room.open && !room.alone;
    if (on !== this.on) { this.on = on; this.parts.clear(); this.stirred = on; this.wait = 0; version++; }
    if (this.rest > 0) this.rest -= delta;
    this.wait -= delta;
    if (!on || !this.stirred || this.wait > 0) return;
    Object.assign(this, { stirred: false, wait: EVERY });
    this.say();
  }
}
