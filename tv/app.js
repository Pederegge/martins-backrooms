// Det som ligger mellom rommet (tv.js) og skjermene: studioet, boka over sendingen, gjetningene og hva brillene husker.
// Skjermene lytter med app.on(navn, f). Navnene er: studio (noe i studioet endret seg), bok (boka over sendingen), slutt (en sending er ferdig),
// gjett (et spørsmål kom, ble svart på eller er borte), jakt (noen er jaget, eller ikke lenger), minne (brillene husker studioer herfra), og er (alt om hvordan det står, fire ganger i sekundet).
import { cleanKit } from '../verden/studioting.js';
import { Store, nameOf, packed, stars, unpacked } from './lager.js';

export const store = new Store();
const CALL = { wait: 22, asks: 7, floor: 32, pays: 6 }; // sekunder mellom hvert spørsmål, så lenge kan man svare, når vi spør om portalen, og budsjettet for riktig svar

// Gjett hva som skjer: slipper apen unna, og rekker den portalen? Det koster ikke noe å gjette feil.
export class Calls {
  constructor(tell) { Object.assign(this, { tell, now: null, row: 0, rest: 6, lives: null, floor: null, calm: 0 }); }

  answer(yes) { if (this.now && this.now.yes === null) { this.now.yes = yes; this.tell('svart', this.now); } }

  ask(k, words, yes, no) { this.now = { k, words, answers: [yes, no], yes: null, left: CALL.asks }; this.calm = 0; this.tell('spor', this.now); }

  settle(truth) {
    const { now } = this;
    this.now = null;
    this.rest = CALL.wait;
    if (now.yes === null) { this.tell('borte'); return; }
    const right = now.yes === truth;
    this.row = right ? this.row + 1 : 0;
    this.tell('fasit', { ...now, right, row: this.row });
  }

  watch(d, delta) {
    if (!d.g || d.z) return;
    const hunted = d.m.some((m) => m[2] === 1);
    const lost = this.lives !== null && d.h < this.lives && d.e === this.floor;
    const down = this.floor !== null && d.e > this.floor;
    const began = d.x && d.x.s === 'slag' && this.part !== 'slag';
    const beaten = d.x && d.x.s === 'premie' && this.part === 'slag';
    this.part = d.x?.s;
    if (this.floor !== null && d.e < this.floor && this.now) { this.now = null; this.tell('borte'); } // en ny runde
    Object.assign(this, { lives: d.h, floor: d.e });
    this.rest -= delta;
    const { now } = this;
    if (now) {
      now.left -= delta;
      if (now.yes === null && now.left <= 0) { this.now = null; this.rest = CALL.wait / 2; this.tell('borte'); return; }
      this.calm = hunted ? 0 : this.calm + delta;
      if (now.k === 'bolge') { if (lost) this.settle(false); else if (beaten) this.settle(true); return; }
      if (now.k === 'jakt') { if (lost) this.settle(false); else if (down || this.calm > 1.5) this.settle(true); } else if (down) this.settle(true); else if (d.q) this.settle(false);
      return;
    }
    if (this.rest > 0 || !d.l) return;
    if (d.x) { if (began) this.ask('bolge', 'Can they beat this wave without getting caught?', 'Easy', 'No way'); return; } // i arenaen
    if (!d.q && d.t <= CALL.floor && d.t > CALL.floor - 6) this.ask('portal', 'Do they find the portal in time?', 'They make it', 'Too late');
    else if (hunted) this.ask('jakt', 'What happens now?', 'They get away', 'They get caught');
  }
}

export const app = {
  heard: {}, tell: null, now: null, calls: null, last: null, chased: false, since: 0, strain: null, memory: [],

  on(name, f) { (this.heard[name] ??= []).push(f); },
  says(name, what) { for (const f of this.heard[name] ?? []) f(what); },
  get live() { return Boolean(this.tell); },

  // Sluppet inn. Spillet får vite hva du eier, og brillene sier hvilke studioer som har vært der før.
  begin(tell, kept = []) {
    Object.assign(this, { tell, now: null, last: null, chased: false, since: performance.now() });
    this.calls = new Calls((what, more) => {
      if (what === 'fasit') { if (more.right) this.earns(CALL.pays, 'gjett'); this.prizes(store.record({ gjett: more.row })); }
      this.says('gjett', { what, ...more });
    });
    const known = (Array.isArray(kept) ? kept : []).map((o) => unpacked(o?.s)).filter(Boolean);
    // Er det samme studio, er alt fra den andre maskinen med med en gang.
    const mine = known.find((s) => s.id === store.now.id);
    if (mine) store.join(mine, false);
    this.memory = store.empty ? known : [];
    this.equip();
    if (this.memory.length) this.says('minne', this.memory.map((s) => ({ name: nameOf(s), stars: stars(s) })));
  },

  // Fortsetter på et studio brillene husker.
  carryOn(i) { const s = this.memory[i]; if (!s) return; store.join(s); this.memory = []; },

  equip() { this.tell?.({ a: 'utstyr', e: cleanKit(store.now.own), i: store.now.id, n: store.now.name, s: packed(store.now) }); },

  // Neste bølge i arenaen: hvem som kommer, og mutasjonen.
  sendWave(kinds, strain) { this.tell?.({ a: 'gjor', k: 'neste', v: kinds, ...(strain && { s: strain }) }); },

  // Budsjett fra et minispill eller en gjetning. Spillet har det siste ordet om hvor mye.
  earns(p, g = 'spill') { this.tell?.({ a: 'spill', g, p }); },

  // Et minispill er ferdig.
  finished(k, { score, pays }) { if (this.live) this.earns(pays); const best = score > store.now.best[k]; this.prizes(store.record({ [k]: score })); return { best, pays: this.live ? pays : 0 }; },

  prizes(won) { if (Array.isArray(won) && won.length) this.says('pris', won); },

  book(d) {
    const { a, ...book } = d; // a er meldingens navn. Snittet av seerne heter m
    if (!book.l || typeof book.l !== 'object' || typeof book.r !== 'string') return;
    if (this.now && this.now.r !== book.r) this.wrap();
    if (book.r === this.last) return;
    this.now = book;
    this.says('bok', book);
    if (book.x) this.wrap();
  },

  // Sendingen er slutt: apen er tatt for siste gang, gikk hjem, eller du gikk.
  wrap() {
    const book = this.now;
    if (!book) return;
    Object.assign(this, { now: null, last: book.r });
    this.says('slutt', { book, ...store.wrap(book) });
  },

  watch(d) {
    const now = performance.now();
    const delta = Math.min(2, (now - this.since) / 1000);
    this.since = now;
    if (d.k === 'ute') this.wrap();
    this.says('er', d);
    this.calls?.watch(d, delta);
    const chased = Boolean(d.g && d.m.some((m) => m[2] === 1));
    if (chased !== this.chased) { this.chased = chased; this.says('jakt', chased); }
  },

  end() { this.wrap(); if (this.calls?.now) this.says('gjett', { what: 'borte' }); Object.assign(this, { tell: null, calls: null, chased: false }); },
};
store.changed(() => { if (app.strain && !store.now.own[`m_${app.strain}`]) app.strain = null; app.equip(); app.says('studio', store.now); });
