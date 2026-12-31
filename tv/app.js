// Det som ligger mellom rommet (tv.js) og skjermene: studioet, boka over sendingen, gjetningene og hva brillene husker.
// Skjermene lytter med app.on(navn, f). Navnene er: studio (noe i studioet endret seg), bok (boka over sendingen), slutt (en sending er ferdig, med reprisen i clips og avisene i pages),
// gjett (et spørsmål kom, ble svart på eller er borte), jakt (noen er jaget, eller ikke lenger), minne (studioet kom tilbake fra brillene), kort (hånden endret seg), spilt (et kort gikk, eller ikke), kombo (to kort passet sammen), og er (alt om hvordan det står, fire ganger i sekundet).
import { cleanKit } from '../verden/tvting.js';
import { themeOf } from '../verden/klestema.js';
import { clip, emptyAlbum, papers } from './avis.js';
import { Hand, placeOf, bossOf, deckOf, messageOf, priceNow, card } from './kort.js';
import { Store, nameOf, packed, stars, unpacked } from './lager.js';
import { Replay } from './reprise.js';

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
    const lives = d.x?.g ? d.x.g[0] : d.h; // i Build to survive er det kokosnøttene det gjelder
    const lost = this.lives !== null && lives < this.lives && d.e === this.floor;
    const down = this.floor !== null && d.e > this.floor;
    const began = d.x && d.x.s === 'slag' && this.part !== 'slag';
    const beaten = d.x && d.x.s === 'premie' && this.part === 'slag';
    this.part = d.x?.s;
    if (this.floor !== null && d.e < this.floor && this.now) { this.now = null; this.tell('borte'); } // en ny runde
    Object.assign(this, { lives, floor: d.e });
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
    if (d.x) { if (began && !d.x.z) this.ask('bolge', { build: 'Can they keep every coconut in this wave?', boss: 'Can they beat this boss without losing a life?' }[placeOf(d)] ?? 'Can they beat this wave without getting caught?', 'Easy', 'No way'); return; } // i arenaen er det satsen som er gjettingen
    if (!d.q && d.t <= CALL.floor && d.t > CALL.floor - 6) this.ask('portal', 'Do they find the portal in time?', 'They make it', 'Too late');
    else if (hunted) this.ask('jakt', 'What happens now?', 'They get away', 'They get caught');
  }
}

export const app = {
  heard: {}, tell: null, now: null, calls: null, last: null, chased: false, since: 0, strain: null, replay: new Replay(), who: 0, faces: new Set(), hand: null, trying: null,

  on(name, f) { (this.heard[name] ??= []).push(f); },
  says(name, what) { for (const f of this.heard[name] ?? []) f(what); },
  get live() { return Boolean(this.tell); },

  // Sluppet inn. Spillet får vite hva du eier.
  begin(tell) {
    Object.assign(this, { tell, now: null, last: null, chased: false, since: performance.now() });
    this.calls = new Calls((what, more) => {
      if (what === 'fasit') { if (more.right) this.earns(CALL.pays, 'gjett'); this.prizes(store.record({ gjett: more.row })); }
      this.says('gjett', { what, ...more });
    });
    this.equip();
  },

  // Brillene hadde det samme studioet, eller spilleren ga oss et av dem som har vært der før, fordi vi er helt nye.
  remembers(text) {
    const old = unpacked(text);
    if (!old || (old.id !== store.now.id && !store.empty)) return;
    const back = store.empty;
    store.join(old, false);
    if (back) this.says('minne', { name: nameOf(store.now), stars: stars(store.now) });
  },

  equip() { this.tell?.({ a: 'utstyr', e: cleanKit(store.now.own), i: store.now.id, n: store.now.name, w: this.who, s: packed(store.now), l: { coat: store.now.coat, entrance: store.now.entrance }, ...(store.empty && { o: 1 }) }); },

  // Neste bølge i arenaen: hvem som kommer, og mutasjonen.
  sendWave(kinds, strain) { this.tell?.({ a: 'gjor', k: 'neste', v: kinds, ...(strain && { s: strain }) }); },

  // Porten åpnes nå, uten å vente til tiden er ute.
  openGate() { this.tell?.({ a: 'gjor', k: 'klar' }); },

  // --- Kortene ---

  // De fem følger stedet: ett lag til gangene og ett til arenaen. Går man mellom dem, begynner man på nytt.
  deal(d) {
    const place = placeOf(d);
    if ((this.hand?.place ?? null) !== place) { this.hand = place && new Hand(place, deckOf(store.now, place)); this.trying = null; this.says('kort', this.hand); }
    if (!place) return;
    // Seertallet åpnet noe du ikke eier. Det kan komme som vri i kveld.
    if (this.hand.invite(Object.keys(d.b), store.now.own)) this.says('kort', this.hand);
  },

  // Hva kortet koster nå, eller null hvis det ikke går an å spille det akkurat nå.
  price(k) { return this.state ? priceNow(k, this.state) : null; },

  // Bossen ved siden av de fem. Den er klar til hver femte bølge, og spilles med play('boss').
  get boss() { return ['arena', 'boss'].includes(this.hand?.place) ? bossOf(store.now) : null; },

  // Spiller kort nummer i. at er stedet på kartet, hvis kortet trenger det. Kortet blir på hånden til spillet har sagt ja.
  play(i, at = {}) {
    const k = i === 'boss' ? this.boss : this.hand?.cards[i];
    if (!k || !this.tell || (this.trying && performance.now() - this.trying.at < 2500)) return false;
    const made = messageOf(k, this.state);
    if (typeof made === 'string') { this.says('spilt', { k, ok: false, why: made }); return false; }
    this.trying = { i, k, act: made.k, at: performance.now() };
    this.tell({ a: 'gjor', ...made, ...at });
    return true;
  },

  // Svaret fra spillet på det som ble spilt.
  answered(act, why = null) {
    const { trying: t } = this;
    if (t?.act !== act) return;
    this.trying = null;
    if (!why && t.i !== 'boss' && this.hand?.cards[t.i] === t.k) { this.hand.play(t.i); this.says('kort', this.hand); }
    this.says('spilt', { k: t.k, card: card(t.k), ok: !why, why });
  },

  // Vrien du valgte. En mutasjon gjelder den neste bølgen med en gang, og resten blir stående til du bruker den.
  pick(k) {
    const { hand } = this;
    if (!hand?.offers.some((o) => o.k === k)) return false;
    Object.assign(hand, { twist: k, last: k, offers: [] });
    if (k.startsWith('m_') && this.state?.x && this.state.x.s !== 'slag') this.play(hand.cards.length - 1);
    this.says('kort', hand);
    return true;
  },

  combo(k) { const found = store.found(k); this.says('kombo', { k, fresh: Boolean(found) }); this.prizes(found?.awards); },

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
    const clips = this.replay.top();
    const pages = papers(book, { studio: nameOf(store.now), theme: themeOf(), outfit: book.o, faces: [...this.faces] });
    this.replay.clear();
    this.faces.clear();
    const ends = store.wrap(book);
    if (ends.real) clip(pages);
    this.says('slutt', { book, clips, pages, ...ends });
  },

  watch(d) {
    const now = performance.now();
    const delta = Math.min(2, (now - this.since) / 1000);
    this.since = now;
    if (d.k === 'ute') this.wrap();
    this.state = d;
    this.replay.take(d, delta);
    if (d.g) for (const m of d.m) if (typeof m[4] === 'string' && this.faces.size < 8) this.faces.add(m[4]);
    this.deal(d);
    this.says('er', d);
    this.calls?.watch(d, delta);
    const chased = Boolean(d.g && d.m.some((m) => m[2] === 1));
    if (chased !== this.chased) { this.chased = chased; this.says('jakt', chased); }
  },

  // Sletter alt mobilen husker: studioet og avisene.
  forget() { store.forget(); emptyAlbum(); try { for (const k of ['alene', 'hjelp', 'kortspill']) localStorage.removeItem(`apeduction.tv.${k}`); } catch { /* da var det ingenting der */ } },

  end() { this.wrap(); if (this.calls?.now) this.says('gjett', { what: 'borte' }); Object.assign(this, { tell: null, calls: null, chased: false, hand: null, trying: null, state: null }); },
};
store.changed(() => { if (app.strain && !store.now.own[`m_${app.strain}`]) app.strain = null; app.equip(); app.says('studio', store.now); });
