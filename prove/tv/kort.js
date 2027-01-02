// De som er med i sendingen. Du velger fem monstre til hvert sted, og alle fem kan sendes inn hele tiden. Hjelpen er de samme knappene hver gang, og mellom rundene velger du én av tre vrier.
// Reglene står øverst. Skjermene bruker app.hand, app.play(i, sted), app.pick(vri) og store.build(sted, liste), se app.js. Spillet i brillene bestemmer fortsatt hva som går an og hva det koster.
import { THINGS } from '../verden/tvting.js';

export const CREW = 5;      // så mange er med i sendingen
const HALLS = ['port', 'lys', 'alarm', 'lyd', 'monster', 'fart', 'sans', 'tid', 'liv', 'skall', 'roer', 'venn', 'reklame', 'jubel'];
const ARENA = ['raseri', 'evne', 'liv', 'skall', 'reklame', 'jubel'];
const BUILD = ['raseri', 'skall', 'reklame', 'jubel', 'tips', 'nott'];
const PLACES = { halls: HALLS, arena: ARENA, build: BUILD, boss: ARENA };
// Hvilke monstre som er med i Build to survive og Boss rush. I arenaen er alle med.
const CAST = { build: ['vanlig', 'liten', 'kryper', 'stor', 'hornet'], boss: ['vanlig', 'liten', 'kryper', 'stor', 'sag', 'kriger', 'mutant', 'sagmann'] };
const inPlaces = (k) => Object.keys(PLACES).filter((p) => PLACES[p].includes(k));
const onStage = (kind) => ['arena', ...Object.keys(CAST).filter((p) => CAST[p].includes(kind))];
// Stokkene, i den rekkefølgen de lagres, og hva stedet heter. d.k i meldingen fra spillet sier hvilken som gjelder.
export const STAGES = { halls: 'Endless halls', arena: 'Gladiator', build: 'Build to survive', boss: 'Boss rush' };
export const placeOf = (d) => (d?.g ? { uendelig: 'halls', gladiator: 'arena', overlev: 'build', bossjakt: 'boss' }[d.k] ?? (d.x ? 'arena' : 'halls') : null);
const HELPS = ['tid', 'liv', 'skall', 'roer', 'venn', 'evne', 'reklame', 'tips', 'nott'];
const SPOTS = ['port', 'alarm', 'lyd', 'monster', 'liv', 'skall', 'roer', 'evne']; // de må legges på et sted på kartet
const FREE = [['vanlig', 'Thin one', 'Slow and creepy'], ['liten', 'Creep', 'Small, and hard to spot'], ['kryper', 'Crawler', 'Comes along the floor'], ['stor', 'Big one', 'Heavy hands']]; // monstrene alle har fra start

const LATE = ['a_bueskytter', 'a_pistolvakt', 'a_rakettbamse', 'a_lavakaster', 'a_ildmaker']; // monstrene som kom etter at appen var ute, i den rekkefølgen de kom

// Alle kortene. Rekkefølgen er fast, for stokkene lagres etter den: nye kort legges bare til bakerst.
export const CARDS = [
  ...[...new Set([...HALLS, ...ARENA])].map((k) => ({ k, places: inPlaces(k) })),
  ...THINGS.filter((t) => t.part === 'mutations').map((t) => ({ k: t.k, places: Object.keys(PLACES) })),
  ...FREE.map(([kind, name, says]) => ({ k: `a_${kind}`, places: onStage(kind), name, says })),
  ...THINGS.filter((t) => t.k.startsWith('a_') && !LATE.includes(t.k)).map((t) => ({ k: t.k, places: onStage(t.k.slice(2)) })), // kortene lagres etter plassen her, så nye monstre må inn bakerst når dette er ute
  ...THINGS.filter((t) => t.part === 'bosses').map((t) => ({ k: t.k, places: [] })), // de ligger ved siden av stokken, se bossOf
  ...['tips', 'nott'].map((k) => ({ k, places: inPlaces(k) })),
  ...LATE.map((k) => ({ k, places: onStage(k.slice(2)) })),
].map((c) => {
  const t = THINGS.find((o) => o.k === c.k);
  // kind er slaget: feller, monstre, mutasjoner, hjelp eller show. steps er hvor mange trinn kortet har.
  return { name: t?.name, says: t?.says[0], kind: t?.part ?? 'fighters', steps: t?.price.length ?? 1, helps: HELPS.includes(c.k), spot: SPOTS.includes(c.k), ...c };
});
const byKey = new Map(CARDS.map((c) => [c.k, c]));
export const card = (k) => byKey.get(k) ?? null;
// Hvor langt kortet er kommet. 0 er at du ikke har det.
export const stepOf = (k, own) => own[k] ?? (card(k) ? 1 : 0);
// Kan kortet ligge i denne stokken? Mutasjonene virker i gangene når du har Mutate.
export const has = (place, k, own) => Boolean(card(k)?.places.includes(place)) && stepOf(k, own) > 0 && (place !== 'halls' || !k.startsWith('m_') || own.mutant > 0);
export const cardsFor = (place, own) => CARDS.filter((c) => has(place, c.k, own));

// Kan den være en av de fem? I gangene er fellene også med. Hjelp, show og mutasjoner er det egne knapper og vrier til.
export const plays = (place, k, own) => has(place, k, own) && (place === 'halls' ? !card(k).helps && !['show', 'mutations'].includes(card(k).kind) : k.startsWith('a_'));
// Fem ulike, av dem du har. Mangler det noen, fylles det opp med det nyeste. En kortstokk fra den gamle utgaven blir til de fem første monstrene i den.
export function autoDeck(place, own, first = []) {
  const worth = (c) => THINGS.find((t) => t.k === c.k)?.price.slice(0, stepOf(c.k, own)).reduce((n, p) => n + p, 0) ?? 0;
  const rest = CARDS.filter((c) => plays(place, c.k, own)).sort((a, b) => worth(b) - worth(a)).map((c) => c.k);
  return [...new Set([...first.filter((k) => plays(place, k, own)), ...rest])].slice(0, CREW);
}
export const cleanDeck = (place, deck, own) => (Array.isArray(deck) ? autoDeck(place, own, deck) : null);
// Bossen du har valgt, eller den største du eier.
export const bossOf = (studio) => (studio.own[studio.boss] ? studio.boss : THINGS.findLast((t) => t.part === 'bosses' && studio.own[t.k])?.k ?? null);
export const deckOf = (studio, place) => studio.decks[place] ?? autoDeck(place, studio.own);

// En bokstav for hvert kort, så stokken tar liten plass i brillene.
export const letters = (deck) => deck.map((k) => String.fromCharCode(48 + CARDS.findIndex((c) => c.k === k))).join('');
export const spelled = (text) => [...String(text)].map((c) => CARDS[c.charCodeAt(0) - 48]?.k);

// Hjelpen som alltid står der, og vriene man kan få tilbud om. En vri er til den neste runden, og byttes ut med den man velger etterpå.
const HELP = { halls: ['skall', 'liv'], arena: ['skall', 'liv'], boss: ['skall', 'liv'], build: ['skall', 'nott'] };
const TWISTS = { halls: ['roer', 'venn', 'tid', 'jubel', 'reklame'], arena: ['raseri', 'evne', 'jubel', 'reklame'], boss: ['raseri', 'evne', 'jubel', 'reklame'], build: ['raseri', 'tips', 'jubel', 'reklame'] };
const OFFERS = 3;
const LOW = 45;             // forbi dette er kampen for lett eller for hard, se EVEN i verden/seertall.js

export class Hand {
  constructor(place, crew) { Object.assign(this, { place, crew, help: HELP[place], twist: null, offers: [], guests: new Set() }); }
  get cards() { return [...this.crew, ...this.help, this.twist]; }

  // En vri er brukt. De fem og hjelpen blir stående.
  play(i) { if (i === this.cards.length - 1) this.twist = null; }

  // Seertallet har åpnet noe du ikke eier. Da kan det komme som vri resten av sendingen.
  invite(open, own) {
    const fresh = open.filter((k) => TWISTS[this.place].includes(k) && !has(this.place, k, own) && !this.guests.has(k));
    for (const k of fresh) this.guests.add(k);
    return fresh.length > 0;
  }

  // Tre vrier, valgt etter hvordan det går: helst én som hjelper, én som gjør det verre og én til publikum. why er grunnen som står på den.
  offer(d, own) {
    const { place } = this, even = d.v ?? 0, few = (d.x?.g && place === 'build' ? d.x.g[0] : d.h) <= 2;
    const able = [...TWISTS[place], ...CARDS.filter((c) => c.k.startsWith('m_')).map((c) => c.k)].filter((k) => (has(place, k, own) || this.guests.has(k)) && k !== this.last && (k.startsWith('m_') || Object.hasOwn(d.b, k)));
    const mean = (k) => k.startsWith('m_') || k === 'raseri', kind = (k) => card(k).helps && k !== 'reklame';
    const why = (k) => (kind(k) && few ? 'Good now: not much left' : kind(k) && even > LOW ? 'Good now: it is too hard' : mean(k) && even < -LOW ? 'Good now: it is too easy' : kind(k) ? 'Helps the ape' : mean(k) ? 'For braver apes' : 'For the crowd');
    const mixed = able.map((k) => [Math.random() - (why(k).startsWith('Good') ? 1 : 0), k]).sort((a, b) => a[0] - b[0]).map(([, k]) => k);
    const out = [mixed.find(kind), mixed.find(mean), mixed.find((k) => !kind(k) && !mean(k))].filter(Boolean);
    for (const k of mixed) if (out.length < OFFERS && !out.includes(k)) out.push(k);
    this.offers = out.slice(0, OFFERS).map((k) => ({ k, why: why(k) }));
    return this.offers;
  }
}

// --- Fra kort til det spillet forstår. d er meldingen om hvordan det står ---

const COSTS = { vanlig: 10, liten: 10, kryper: 10, stor: 15, sag: 20, spytter: 15, kriger: 20, vakt: 20, bueskytter: 20, pistolvakt: 20, rakettbamse: 30, lavakaster: 25, ildmaker: 30, hornet: 25, mutant: 20, sagmann: 20, skjold: 25, kjempe: 35 }; // det samme som costOf, BREEDS og CHIEFS i verden/tvarena.js
const BREEDS = { m_rask: 15, m_lyser: 20, m_kjempe: 25, m_gull: 30 };
const CHIEFS = { b_golemboss: 25, b_krabbeboss: 30, b_edderkoppboss: 30, b_bukkboss: 35, b_bamseboss: 35, b_ormboss: 40, b_flaggermusboss: 45, b_romboss: 50, b_kjempeboss: 55, b_kraken: 70, b_titan: 80 };
export const GATE = 3; // så mange monstre får plass i neste bølge

// Meldingen kortet blir til, eller hvorfor det ikke går.
export function messageOf(k, d) {
  if (k.startsWith('a_')) {
    const kind = k.slice(2);
    const v = d.x?.v ?? [];
    if (!d.x) return 'Not in the halls';
    const lock = d.x?.k[kind];
    if (lock > 1) return `Comes from wave ${lock}`;
    if (lock) return 'On the way';
    if (v.includes(kind)) return 'Already behind the gate';
    if (d.x.s === 'slag') return d.x.r > 0 ? { k: 'en', v: [kind] } : 'That is enough for this fight'; // midt i kampen går det rett inn
    if (v.length >= (placeOf(d) === 'boss' ? 2 : GATE)) return 'The gate is full';
    return { k: 'neste', v: [...v, kind], ...(d.x.m && { s: d.x.m }), ...(d.x.y && { b: d.x.y }) };
  }
  if (k.startsWith('b_')) {
    const kind = k.slice(2);
    if (!d.x?.h) return placeOf(d) === 'boss' ? 'Wait for the next boss' : 'Bosses come every fifth wave';
    if (d.x.y === kind) return 'Already behind the gate';
    if (d.x.h[kind]) return d.x.h[kind] > 1 ? `Comes from wave ${d.x.h[kind]}` : 'Not this time';
    return { k: 'neste', v: d.x.v ?? [], b: kind, ...(d.x.m && { s: d.x.m }) };
  }
  if (k.startsWith('m_')) {
    const s = k.slice(2);
    // Mellom bølgene gjelder mutasjonen den neste bølgen. Midt i kampen tar den et monster som er der.
    if (!d.x || d.x.s === 'slag') return d.x || Object.hasOwn(d.b, 'mutant') ? { k: 'mutant', s } : 'Not open yet';
    return d.x.m === s ? 'The next wave has it already' : { k: 'neste', v: d.x.v ?? [], s, ...(d.x.y && { b: d.x.y }) };
  }
  return Object.hasOwn(d.b, k) ? { k } : 'Not open yet';
}

export function priceNow(k, d) {
  if (typeof messageOf(k, d) === 'string') return null;
  if (k.startsWith('a_')) return COSTS[k.slice(2)];
  if (k.startsWith('b_')) return CHIEFS[k];
  return k.startsWith('m_') ? (d.x ? BREEDS[k] : d.b.mutant) : d.b[k];
}
