// Kurven du og vennene fyller sammen: alt dere tjener, uansett hva dere spiller, legges i den. Når den er full, får alle poeng, og dere begynner på en ny.
// Hver tar vare på sin egen del, og kurven er summen av dem som er her. Derfor står den der den stod når dere møtes igjen, og ingen mister noe på å gå.
// Den er for venner i et rom med kode, og aldri for dem du ikke kjenner. Er du alene, fyller Pip, Bo og Kiki den med deg, litt saktere, og du kan få de samme tingene.
// Den som er med fra mobilen, legger også i den, når den har spilt ut minst ett kort i en runde som ble ferdig. Se card().
// Etter 1, 3, 6 og 10 kurver kommer det en ting å ha på, se crew i varer.js. Får én av dere den, får alle i rommet den, så dere kan gå like.
// Ingen blir spurt om hvem som er voksen, og det gir ingenting å være mange eller å hente noen nye. Høyst MOST kurver om dagen gir noe, og ingenting haster.
import { onFresh } from './friskt.js';
import { bonus, forBaskets, onGain, tell } from './oppgaver.js';
import { EXTRAS, dayOf } from './satser.js';
import { TESTING } from './tester.js';
import { CREW } from './varer.js';

const STORE = `chimps.felleskurv${TESTING ? '.test' : ''}`;
export const FULL = 400;      // så mange poeng til sammen fyller den
export const MOST = 3;        // så mange kurver gir noe på en dag
const EVERY = 2;              // sekunder mellom hver gang du sier fra om din del
const APES = 0.5;             // så mye legger apene i for hvert poeng du tjener alene
export const PHONE = 60;             // og så mye den på mobilen legger i for en runde den var med på
const count = (n) => (Number.isInteger(n) && n > 0 ? n : 0);
const whole = (n) => (Number.isFinite(n) && n > 0 ? Math.min(FULL, Math.floor(n)) : 0);

let mine = null;              // n er hvor mange kurver du har vært med på å fylle, p er det du har lagt i den som er framme, og g er kurvene som har gitt deg noe
let version = 0;
function read() {
  if (mine) return mine;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* da begynner den tom */ }
  mine = { n: count(s?.n), p: whole(s?.p), g: count(s?.g ?? s?.n), day: count(s?.day), today: count(s?.today) };
  return mine;
}
function save() { version++; try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da huskes den til siden lukkes */ } }
onFresh(() => { mine = null; version++; });

// Kurvene du har fått noe for i dag.
const today = () => (read().day === dayOf() ? mine.today : 0);

let now = null;               // kurven som er i gang
export const basketStamp = () => version;
// Det tavlene viser: hvor full den er, hvor mye som skal til, og om du er alene med apene. done er sant når du har fått det du kan i dag, og next er tingen du kan få.
export function basket() {
  if (!now) return null;
  const next = CREW.find((g) => g.crew > read().g);
  return { have: Math.min(FULL, now.total), full: FULL, each: EXTRAS.felles, alone: !now.on, done: today() >= MOST, next: next ? { id: next.id, name: next.name, left: next.crew - mine.g } : null };
}
export class Basket {
  constructor(together) {
    Object.assign(this, { together, parts: new Map(), wait: 0, stirred: false, on: false, rest: 0, phone: false, stake: 0 }); // stake er det dere har låst i The Colosseum, se settle() i tvarena.js
    now = this;
    const { room } = together;
    room.hear('kurv', (d, seat) => this.take(d, seat));
    room.on('inne', () => { this.parts.clear(); this.stirred = true; version++; });
    room.on('kom', () => { this.stirred = true; this.wait = 0; });
    room.on('borte', ({ seat }) => { this.parts.delete(seat); version++; });
    onGain((n) => this.add(this.on ? n : n * (1 + APES)), () => this.ended());
  }

  get total() { return [...this.parts.values()].reduce((sum, part) => sum + part.p, read().p); }

  add(n) {
    if (this.filling) return; // det du får for en full kurv, går ikke i den neste
    read();
    this.over = (this.over ?? 0) + n; // halve poeng blir med til neste gang
    mine.p = whole(mine.p + this.over);
    this.over %= 1;
    save();
    this.stirred = true;
    this.check();
  }

  // Den på mobilen spilte ut et kort, og det gikk gjennom. Kalles hos verten i tvsjef.js.
  card() { this.phone = true; }

  // En runde er slutt. Var den på mobilen med, legger den i sin del.
  ended() {
    if (!this.phone) return;
    this.phone = false;
    this.add(PHONE + this.stake);
    this.stake = 0;
  }

  // En venn sier fra om sin del. least er den første kurven vi hører på etter en full, så en melding som var underveis, ikke teller to ganger.
  // g er hvor mange kurver den har fått noe for, og m er om den får noe for denne.
  take(d, seat) {
    if (!this.on || !Number.isInteger(d?.n) || d.n < 0) return;
    const part = this.parts.get(seat) ?? { n: 0, p: 0, least: 0, g: 0, more: false };
    if (d.full === 1 && d.n > part.n && this.total >= FULL / 2 && this.parts.has(seat)) this.fill(false);
    if (d.n < part.least) return;
    this.parts.set(seat, { ...part, ...this.parts.get(seat), n: d.n, p: whole(d.p), g: Math.min(count(d.g), 1e4), more: d.m === 1 });
    version++;
    this.check();
  }

  check() { if (this.total >= FULL) this.fill(true); }

  // Full! first er den som så det først, og sier det til de andre.
  fill(first) {
    if (this.rest > 0) return;
    this.rest = 5;
    const pays = today() < MOST;
    // Det hver av dere er kommet til med denne kurven. Tingene som hører til, får alle.
    const reached = [...this.parts.values()].filter((part) => part.more).map((part) => part.g + 1);
    Object.assign(read(), { n: mine.n + 1, p: 0, ...(pays && { g: mine.g + 1, day: dayOf(), today: today() + 1 }) });
    const gifts = pays ? CREW.filter((g) => g.crew <= mine.g || reached.includes(g.crew)).map((g) => forBaskets(g.id)).filter(Boolean) : [];
    for (const [seat, part] of this.parts) this.parts.set(seat, { ...part, p: 0, least: part.n + 1 });
    save();
    if (first && this.on) this.say(1);
    this.stirred = true;
    const { game, guests } = this.together;
    const who = this.on ? 'You filled the basket\ntogether!' : 'You and the apes\nfilled the basket!';
    if (pays) {
      this.filling = true;
      bonus('felles');
      this.filling = false;
    }
    tell(`${who}${pays ? ` +${EXTRAS.felles}${this.on ? ' each' : ''}` : ''}`, true);
    for (const { name } of gifts) tell(`${this.on ? 'For all of you:' : 'For you:'}\n${name}!`, true);
    if (!this.on) return; // alene kommer jubelen når det er stille, se update() i oppgaver.js
    game.sound?.once('jubel');
    for (const guest of guests.values()) if (guest.shown) game.spark?.(guest.head, 24);
  }

  say(full = 0) { this.together.room.tell('kurv', { n: read().n, p: mine.p, g: mine.g, m: today() < MOST ? 1 : 0, ...(full && { full }) }); }

  update(delta) {
    const { room } = this.together;
    const on = room.inside && !room.open && !room.alone;
    if (on !== this.on) { this.on = on; this.parts.clear(); this.stirred = on; this.wait = 0; version++; }
    // Den som hadde fylt kurver før tingene kom, får sine når spillet starter.
    if (!this.paid) { this.paid = true; for (const good of CREW.filter((g) => g.crew <= read().g)) if (forBaskets(good.id)) tell(`From the basket:\n${good.name}!`, true); }
    if (this.rest > 0) this.rest -= delta;
    this.wait -= delta;
    if (!on || !this.stirred || this.wait > 0) return;
    Object.assign(this, { stirred: false, wait: EVERY });
    this.say();
  }
}
