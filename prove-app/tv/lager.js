// Studioet til Produsenten: det som huskes fra gang til gang. Alt ligger i nettleseren her. Ingen konto, ingen e-post, og ingenting om hvem du er.
// Stjernene telles for hver mobil og datamaskin for seg. Da kan to kopier av det samme studioet legges sammen uten at noe blir borte eller telles to ganger.
import { COMBOS, FIRST, SECOND, SKINS, THINGS, starsOf, startKit, studioName, thing } from '../verden/tvting.js';

import { STAGES, cleanDeck, letters, spelled } from './kort.js';

const LABEL = 'apeduction.tv.studio';
const DEVICE = 'apeduction.tv.her';
const GIVES = 3;            // stjerner for hver pris
const LATELY = 12;          // så mange sendinger huskes, så ingen av dem gir stjerner to ganger

export const RANKS = [[0, 'Runner'], [10, 'Camera operator'], [25, 'Director'], [50, 'Showrunner'], [90, 'Producer'], [150, 'Big shot'], [250, 'TV legend']];

// Utseendet på skjermen. Det er bare pynt. Skal noe selges en gang, er det her det hører hjemme, og aldri blant det som virker i spillet.
export const LOOKS = [{ k: 'tre', name: 'Village wood', price: 0 }, { k: 'blad', name: 'Deep jungle', price: 5 }, { k: 'natt', name: 'Night shift', price: 7 }, { k: 'gull', name: 'Solid gold', price: 12 }];

// Prisene. Hver av dem gis én gang, og det haster aldri. test får studioet (s) og boka over sendingen (b), hvis det nettopp var en.
export const AWARDS = [
  { k: 'forste', name: 'First show', says: 'Finish your first show', test: (s) => shows(s) >= 1 },
  { k: 'million', name: 'One million', says: 'Have 1 million people watching at once', test: (s) => s.best.seere >= 1e6 },
  { k: 'fem', name: 'The whole country', says: 'Have 5 million people watching at once', test: (s) => s.best.seere >= 5e6 },
  { k: 'femstjerner', name: 'Five stars', says: 'Get all five stars in one show', test: (s, b) => b && starsOf(b) === 5 },
  { k: 'redning', name: 'Lifesaver', says: 'Drop an extra life when they have only one left', test: (s, b) => b?.l.saved },
  { k: 'sekund', name: 'Last second', says: 'The ape gets out in the last 20 seconds', test: (s, b) => b?.l.last || b?.l.late },
  { k: 'etasje', name: 'Deep down', says: 'The ape reaches floor 5', test: (s) => s.best.etasje >= 5 },
  { k: 'skall', name: 'Slapstick', says: 'A monster slips on your banana peel', test: (s, b) => b?.l.slip },
  { k: 'alarm', name: 'Watch your step', says: 'Somebody steps on your alarm plate', test: (s, b) => b?.l.alarm },
  { k: 'feller', name: 'Trap master', says: 'Own all the traps', test: (s) => THINGS.filter((t) => t.part === 'traps').every((t) => s.own[t.k]) },
  { k: 'mutanter', name: 'Mad scientist', says: 'Own all the mutations', test: (s) => THINGS.filter((t) => t.part === 'mutations').every((t) => s.own[t.k]) },
  { k: 'spaa', name: 'I knew it', says: 'Guess right five times in a row', test: (s) => s.best.gjett >= 5 },
  { k: 'lian', name: 'Vine artist', says: 'Swing past 15 vines', test: (s) => s.best.lian >= 15 },
  { k: 'lab', name: 'Clever mixer', says: 'Find the recipe in three tries', test: (s) => s.best.lab >= 4 },
  { k: 'klipp', name: 'Sharp scissors', says: 'Get 20 clips right in the cutting room', test: (s) => s.best.klipp >= 20 },
  { k: 'ti', name: 'Ten shows', says: 'Finish ten shows', test: (s) => shows(s) >= 10 },
  { k: 'bolge', name: 'Main event', says: 'The ape reaches wave 10 in the arena', test: (s) => s.best.bolge >= 10 },
  { k: 'jevn', name: 'Matchmaker', says: 'Make five fair fights in one show', test: (s, b) => b && (b.l.even?.[0] ?? 0) + (b.l.brink?.[0] ?? 0) >= 5 },
  { k: 'kombo', name: 'Perfect pair', says: 'Find five combos', test: (s) => s.combos.length >= 5 },
  { k: 'kortene', name: 'Card shark', says: 'Find all the combos', test: (s) => s.combos.length === COMBOS.length },
];

const token = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('');
const pick = (list) => crypto.getRandomValues(new Uint8Array(1))[0] % list.length;
const whole = (n, most = 1e6) => { const v = Math.floor(Number(n)); return Number.isFinite(v) ? Math.max(0, Math.min(most, v)) : 0; };
const BESTS = { seere: 1e7, etasje: 999, gjett: 999, lian: 9999, lab: 9, klipp: 999, bolge: 999, natt: 999, boss: 999 };

export const fresh = () => ({ id: token(8), name: `${pick(FIRST)}-${pick(SECOND)}`, made: {}, own: startKit(), look: 'tre', looks: ['tre'], skins: [], coat: null, entrance: null, awards: [], combos: [], decks: { halls: null, arena: null, build: null, boss: null }, boss: null, best: Object.fromEntries(Object.keys(BESTS).map((k) => [k, 0])) });

// Bare det vi kjenner, slipper inn. Det kan komme fra en annen maskin.
export function clean(o) {
  if (!o || typeof o !== 'object' || !/^[a-z0-9]{6,12}$/.test(o.id)) return null;
  const s = fresh();
  const [a, b] = /^(\d{1,3})-(\d{1,3})$/.exec(o.name)?.slice(1).map(Number) ?? [];
  Object.assign(s, { id: o.id, name: FIRST[a] && SECOND[b] ? o.name : s.name });
  for (const [k, v] of Object.entries(o.made ?? {}).slice(0, 24)) if (/^[a-z0-9]{4,8}$/.test(k) && Array.isArray(v)) s.made[k] = [whole(v[0], 1e5), whole(v[1], 1e5)];
  for (const t of THINGS) s.own[t.k] = Math.max(t.start, whole(o.own?.[t.k], t.price.length));
  s.looks = LOOKS.map((l) => l.k).filter((k) => k === 'tre' || (Array.isArray(o.looks) && o.looks.includes(k)));
  s.look = s.looks.includes(o.look) ? o.look : 'tre';
  s.skins = SKINS.map((l) => l.k).filter((k) => Array.isArray(o.skins) && o.skins.includes(k));
  for (const slot of ['coat', 'entrance']) s[slot] = SKINS.find((l) => l.slot === slot && l.k === o[slot] && s.skins.includes(l.k))?.k ?? null;
  s.awards = AWARDS.map((w) => w.k).filter((k) => Array.isArray(o.awards) && o.awards.includes(k));
  s.combos = COMBOS.map((c) => c.k).filter((k) => Array.isArray(o.combos) && o.combos.includes(k));
  for (const place of Object.keys(s.decks)) s.decks[place] = cleanDeck(place, o.decks?.[place], s.own);
  if (thing(o.boss)?.part === 'bosses' && s.own[o.boss]) s.boss = o.boss;
  for (const k of Object.keys(BESTS)) s.best[k] = whole(o.best?.[k], BESTS[k]);
  return s;
}

// To studioer blir til ett. Navnet er det første sitt. Alt man har fått begge steder, er med.
export function together(a, b) {
  const s = structuredClone(a);
  for (const [k, [stars, n]] of Object.entries(b.made)) { const had = s.made[k] ?? [0, 0]; s.made[k] = [Math.max(had[0], stars), Math.max(had[1], n)]; }
  for (const t of THINGS) s.own[t.k] = Math.max(s.own[t.k], b.own[t.k]);
  s.looks = LOOKS.map((l) => l.k).filter((k) => a.looks.includes(k) || b.looks.includes(k));
  s.skins = SKINS.map((l) => l.k).filter((k) => a.skins.includes(k) || b.skins.includes(k));
  s.awards = AWARDS.map((w) => w.k).filter((k) => a.awards.includes(k) || b.awards.includes(k));
  s.combos = COMBOS.map((c) => c.k).filter((k) => a.combos.includes(k) || b.combos.includes(k));
  for (const place of Object.keys(s.decks)) s.decks[place] = a.decks[place] ?? b.decks[place];
  for (const k of Object.keys(BESTS)) s.best[k] = Math.max(a.best[k], b.best[k]);
  return s;
}

export const nameOf = (s) => studioName(s.name);
export const shows = (s) => Object.values(s.made).reduce((n, [, v]) => n + v, 0);
export const earned = (s) => Object.values(s.made).reduce((n, [v]) => n + v, 0) + GIVES * s.awards.length + s.combos.length;
const used = (s) => THINGS.reduce((n, t) => n + t.price.slice(0, s.own[t.k]).reduce((m, p) => m + p, 0), 0) + LOOKS.reduce((n, l) => n + (s.looks.includes(l.k) ? l.price : 0), 0) + SKINS.reduce((n, l) => n + (s.skins.includes(l.k) ? l.price : 0), 0);
export const stars = (s) => Math.max(0, earned(s) - used(s));
export const rank = (s) => { const n = earned(s); const at = RANKS.findLastIndex(([least]) => n >= least); return { name: RANKS[at][1], at, from: RANKS[at][0], next: RANKS[at + 1] ?? null, n }; };
export const priceOf = (s, k) => thing(k).price[s.own[k]] ?? null;

// Til en kort tekst og tilbake, så det kan ligge i brillene. Se KEPT i verden/tvsjef.js.
export const packed = (s) => btoa(JSON.stringify([s.id, s.name, s.made, Object.fromEntries(THINGS.filter((t) => s.own[t.k] > t.start).map((t) => [t.k, s.own[t.k]])), s.look, s.looks, s.awards.map((k) => AWARDS.findIndex((w) => w.k === k)), Object.values(s.best), s.combos.map((k) => COMBOS.findIndex((c) => c.k === k)), Object.values(s.decks).map((d) => (d ? letters(d) : 0)), s.boss ? letters([s.boss]) : 0, s.skins, s.coat, s.entrance])).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
export function unpacked(text) {
  try {
    const [id, name, made, own, look, looks, awards, best, combos = [], decks = [], boss = 0, skins = [], coat = null, entrance = null] = JSON.parse(atob(String(text).replace(/-/g, '+').replace(/_/g, '/')));
    return clean({ id, name, made, own, look, looks, awards: awards.map((i) => AWARDS[i]?.k), combos: combos.map((i) => COMBOS[i]?.k), decks: Object.fromEntries(Object.keys(STAGES).map((p, i) => [p, decks[i] ? spelled(decks[i]) : null])), boss: boss ? spelled(boss)[0] : null, skins, coat, entrance, best: Object.fromEntries(Object.keys(BESTS).map((k, i) => [k, best[i]])) });
  } catch { return null; }
}

// --- Studioet her ---

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export class Store {
  constructor() {
    this.device = /^[a-z0-9]{5}$/.test(read(DEVICE) ?? '') ? read(DEVICE) : token(5);
    write(DEVICE, this.device);
    this.now = clean(read(LABEL)) ?? fresh();
    this.lately = read(`${LABEL}.sist`) ?? {};
    this.listeners = [];
  }

  // Er det noe her å ta vare på?
  get empty() { return !earned(this.now) && !shows(this.now); }

  save() {
    // En annen fane kan ha lagret noe imens.
    const other = clean(read(LABEL));
    if (other?.id === this.now.id) { const { look, decks, boss, coat, entrance } = this.now; this.now = { ...together(this.now, other), look, decks, boss, coat, entrance, name: this.now.name }; }
    this.kept = write(LABEL, this.now);
    write(`${LABEL}.sist`, this.lately);
    for (const f of this.listeners) f();
  }

  changed(f) { this.listeners.push(f); }

  give(n, show = false) { const [a, b] = this.now.made[this.device] ?? [0, 0]; this.now.made[this.device] = [a + n, b + (show ? 1 : 0)]; }

  // En sending er slutt. Svarer med stjernene, og prisene den ga. Kommer den samme sendingen igjen, teller bare det som er nytt.
  wrap(book) {
    const got = starsOf(book);
    const bonus = Math.min(5, Math.max(0, Math.round(book.n ?? 0) || 0)); // for å vinne i Build to survive, flere jo vanskeligere det var
    const all = got + bonus;
    const had = this.lately[book.r];
    const real = book.t >= 20;
    if (real && !(had >= all)) {
      this.give(all - (had ?? 0), had === undefined);
      this.lately = Object.fromEntries([...Object.entries(this.lately).filter(([r]) => r !== book.r), [book.r, all]].slice(-LATELY));
    }
    this.record({ seere: book.b, [{ arena: 'bolge', build: 'natt', boss: 'boss' }[book.w] ?? 'etasje']: book.e }, false);
    const awards = this.judge(book);
    this.save();
    return { got, bonus, awards, real };
  }

  record(best, now = true) {
    let any = false;
    for (const [k, v] of Object.entries(best)) if (v > this.now.best[k]) { this.now.best[k] = whole(v, BESTS[k]); any = true; }
    if (!now) return any;
    const awards = this.judge();
    if (any || awards.length) this.save();
    return awards;
  }

  judge(book = null) {
    const won = AWARDS.filter((w) => !this.now.awards.includes(w.k) && w.test(this.now, book));
    this.now.awards.push(...won.map((w) => w.k));
    return won;
  }

  buy(k) {
    const price = priceOf(this.now, k);
    if (price === null || price > stars(this.now)) return null;
    this.now.own[k]++;
    const awards = this.judge();
    this.save();
    return { awards };
  }

  // Kortstokken. null er at appen setter den sammen selv.
  build(place, deck) { this.now.decks[place] = cleanDeck(place, deck, this.now.own); this.save(); return this.now.decks[place]; }

  // Bossen som står klar ved siden av stokken i arenaen.
  lead(k) { if (this.now.own[k] && thing(k)?.part === 'bosses') { this.now.boss = k; this.save(); } }

  // En kombo du ikke har funnet før, gir én stjerne.
  found(k) {
    if (this.now.combos.includes(k) || !COMBOS.some((c) => c.k === k)) return null;
    this.now.combos.push(k);
    const awards = this.judge();
    this.save();
    return { awards };
  }

  wear(k) {
    const look = LOOKS.find((l) => l.k === k);
    if (!this.now.looks.includes(k)) { if (look.price > stars(this.now)) return false; this.now.looks.push(k); }
    this.now.look = k;
    this.save();
    return true;
  }

  // Pynt til monstrene. Samme knapp skaffer den, tar den på og tar den av.
  paint(k) {
    const skin = SKINS.find((l) => l.k === k);
    if (!skin) return false;
    if (!this.now.skins.includes(k)) { if (skin.price > stars(this.now)) return false; this.now.skins.push(k); this.now[skin.slot] = k; } else this.now[skin.slot] = this.now[skin.slot] === k ? null : k;
    this.save();
    return true;
  }

  rename() { const { name } = this.now; while (this.now.name === name) this.now.name = fresh().name; this.save(); }

  // Et studio fra en annen maskin. Er dette nytt og tomt, blir det det andre. Ellers legges de sammen.
  join(other, theirs = true) {
    this.now = this.empty ? { ...other } : theirs ? together(other, this.now) : together(this.now, other);
    this.judge();
    this.save();
  }

  forget() { this.device = token(5); write(DEVICE, this.device); this.now = fresh(); this.lately = {}; try { localStorage.removeItem(LABEL); localStorage.removeItem(`${LABEL}.sist`); } catch { /* da var det ingenting der */ } this.save(); }
}
