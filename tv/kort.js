// Kortspillet: en kortstokk til gangene (halls), en til arenaen, en til Build to survive (build) og en til Boss rush (boss). Du eier kortene, setter sammen stokken selv, og spiller fem på hånd mens sendingen går.
// Reglene står øverst. Skjermene bruker app.hand, app.play(i, sted), app.swap(i) og store.build(sted, stokk), se app.js. Spillet i brillene bestemmer fortsatt hva som går an og hva det koster.
import { THINGS } from '../verden/tvting.js';

export const RULES = {
  deck: 12, copies: 2,    // så mange kort i stokken, og høyst så mange like
  helps: 3, trouble: 3,   // minst så mange som hjelper apen, og så mange som lager trøbbel. I arenaen er det monstre
  hand: 5, foes: 2, most: 2, // på hånden er det alltid minst ett som hjelper og to som lager trøbbel, og helst ikke mer enn to som hjelper
  draws: 3, swaps: 6,     // sekunder før et nytt kort kommer når du har spilt ett, og mellom hver gang du kan bytte
};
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

const LATE = ['a_bueskytter', 'a_pistolvakt', 'a_rakettbamse', 'a_lavakaster']; // monstrene som kom etter at appen var ute, i den rekkefølgen de kom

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

const count = (deck, k) => deck.filter((o) => o === k).length;
const troubles = (place, k) => (place !== 'halls' ? k.startsWith('a_') : !card(k).helps && card(k).kind !== 'show');
const helpers = (deck) => deck.filter((k) => card(k)?.helps).length;

// Hva som er galt med stokken, som skjermen kan vise. null er at den er klar.
export function wrong(place, deck, own) {
  if (deck.some((k) => !has(place, k, own))) return 'You do not have all of these cards';
  if (deck.some((k) => count(deck, k) > RULES.copies)) return `Only ${RULES.copies} of the same card`;
  if (deck.length > RULES.deck) return `Take out ${deck.length - RULES.deck}`;
  if (deck.length < RULES.deck) return `${RULES.deck - deck.length} to go`;
  if (helpers(deck) < RULES.helps) return `You need ${RULES.helps} cards that help the ape`;
  return deck.filter((k) => troubles(place, k)).length < RULES.trouble ? `You need ${RULES.trouble} ${place === 'halls' ? 'traps or monsters' : 'monsters'}` : null;
}
export const cleanDeck = (place, deck, own) => (Array.isArray(deck) && !wrong(place, deck, own) ? [...deck] : null);

// En stokk som virker, for den som ikke vil bygge selv. Den tar med det nyeste og dyreste du har, og fordeler på slagene.
// mix er hvor mange av hvert slag, og READY er de tre ferdige stokkene man kan velge mellom.
const MIX = { get build() { return this.arena; }, get boss() { return this.arena; }, halls: { traps: 3, monsters: 2, mutations: 2, helps: 4 }, arena: { a_: 6, mutations: 2, helps: 4 } };
export const READY = {
  halls: [{ k: 'jevn', name: 'A bit of everything', mix: MIX.halls }, { k: 'felle', name: 'Full of trouble', mix: { traps: 6, monsters: 3, mutations: 2, helps: 3 } }, { k: 'snill', name: 'The kind boss', mix: { traps: 3, monsters: 2, helps: 7 } }],
  get build() { return this.arena; }, get boss() { return this.arena; },
  arena: [{ k: 'jevn', name: 'A fair fight', mix: MIX.arena }, { k: 'fest', name: 'Monster party', mix: { a_: 8, mutations: 1, helps: 3 } }, { k: 'snill', name: 'The kind boss', mix: { a_: 4, mutations: 1, helps: 7 } }],
};
export function autoDeck(place, own, mix = MIX[place]) {
  const worth = (c) => THINGS.find((t) => t.k === c.k)?.price.slice(0, stepOf(c.k, own)).reduce((n, p) => n + p, 0) ?? 0;
  const all = cardsFor(place, own).sort((a, b) => worth(b) - worth(a));
  const parts = Object.entries(mix).map(([kind, n]) => [all.filter((c) => (kind === 'helps' ? c.helps : kind === 'a_' ? c.k.startsWith('a_') : c.kind === kind && !c.helps)), n]);
  // Først det stokken må ha, så resten av blandingen, og så det som er igjen.
  const groups = [...parts.filter(([list]) => list[0]?.helps), ...parts.filter(([list]) => list.length && !list[0].helps), [all, RULES.deck]];
  const deck = [];
  for (const [list, n] of groups) {
    let left = n;
    for (let copy = 1; copy <= RULES.copies; copy++) for (const c of list) if (left > 0 && deck.length < RULES.deck && count(deck, c.k) < copy) { deck.push(c.k); left--; }
  }
  return deck;
}
// Bossen du har valgt, eller den største du eier.
export const bossOf = (studio) => (studio.own[studio.boss] ? studio.boss : THINGS.findLast((t) => t.part === 'bosses' && studio.own[t.k])?.k ?? null);
export const deckOf = (studio, place) => studio.decks[place] ?? autoDeck(place, studio.own);

// En bokstav for hvert kort, så stokken tar liten plass i brillene.
export const letters = (deck) => deck.map((k) => String.fromCharCode(48 + CARDS.findIndex((c) => c.k === k))).join('');
export const spelled = (text) => [...String(text)].map((c) => CARDS[c.charCodeAt(0) - 48]?.k);

const shuffled = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Hånden mens sendingen går. cards er fem plasser, og null er en plass som venter på et nytt kort.
export class Hand {
  constructor(place, deck) {
    Object.assign(this, { place, pile: shuffled(deck), used: [], cards: Array(RULES.hand).fill(null), coming: [], rest: 0, guests: new Set() });
    for (let i = 0; i < RULES.hand; i++) this.draw(i);
  }

  // Trekker det øverste kortet. Helst ikke to like. Se RULES.
  draw(i) {
    if (!this.pile.length) { this.pile = shuffled(this.used); this.used = []; }
    const rest = this.cards.filter((k, n) => k && n !== i);
    const { place } = this;
    const [helps, bad] = [rest.filter((k) => card(k).helps).length, rest.filter((k) => troubles(place, k)).length];
    // Uten fiender på hånden har du ingenting å gjøre før neste bølge, og med for mye hjelp står hånden stille.
    const need = !helps ? (k) => card(k).helps : bad < RULES.foes ? (k) => troubles(place, k) : helps >= RULES.most ? (k) => !card(k).helps : () => true;
    const from = (list) => { let at = list.findIndex((k) => need(k) && !rest.includes(k)); if (at < 0) at = list.findIndex(need); return at < 0 ? null : list.splice(at, 1)[0]; };
    this.cards[i] = from(this.pile) ?? from(this.used) ?? this.pile.shift() ?? null;
  }

  play(i) { this.used.push(this.cards[i]); this.cards[i] = null; this.coming.push({ i, left: RULES.draws }); }

  // Legger kortet nederst i stokken og tar et nytt med en gang.
  swap(i) {
    if (this.rest > 0 || !this.cards[i]) return false;
    const old = this.cards[i];
    this.cards[i] = null;
    this.draw(i);
    this.pile.push(old);
    this.rest = RULES.swaps;
    return true;
  }

  // Seertallet har åpnet noe du ikke eier. Kortet legges øverst og er med resten av sendingen.
  invite(open, own) {
    const fresh = open.map((k) => (k === 'mutant' && this.place === 'halls' ? 'm_rask' : k)).filter((k) => card(k)?.places.includes(this.place) && !has(this.place, k, own) && !this.guests.has(k));
    for (const k of fresh) { this.guests.add(k); this.pile.unshift(k); }
    return fresh.length > 0;
  }

  tick(delta) {
    this.rest = Math.max(0, this.rest - delta);
    for (const c of this.coming) c.left -= delta;
    const due = this.coming.filter((c) => c.left <= 0);
    this.coming = this.coming.filter((c) => c.left > 0);
    for (const c of due) this.draw(c.i);
    return due.length > 0;
  }
}

// --- Fra kort til det spillet forstår. d er meldingen om hvordan det står ---

const COSTS = { vanlig: 10, liten: 10, kryper: 10, stor: 15, sag: 20, spytter: 15, kriger: 20, vakt: 20, bueskytter: 20, pistolvakt: 20, rakettbamse: 30, lavakaster: 25, hornet: 25, mutant: 20, sagmann: 20, skjold: 25, kjempe: 35 }; // det samme som costOf, BREEDS og CHIEFS i verden/tvarena.js
const BREEDS = { m_rask: 15, m_lyser: 20, m_kjempe: 25, m_gull: 30 };
const CHIEFS = { b_golemboss: 25, b_krabbeboss: 30, b_edderkoppboss: 30, b_bukkboss: 35, b_bamseboss: 35, b_ormboss: 40, b_flaggermusboss: 45, b_romboss: 50, b_kjempeboss: 55, b_kraken: 70, b_titan: 80 };
const GATE = 3; // så mange monstre får plass i neste bølge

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
  return Object.hasOwn(d.b, k) ? { k } : 'Not right now';
}

export function priceNow(k, d) {
  if (typeof messageOf(k, d) === 'string') return null;
  if (k.startsWith('a_')) return COSTS[k.slice(2)];
  if (k.startsWith('b_')) return CHIEFS[k];
  return k.startsWith('m_') ? (d.x ? BREEDS[k] : d.b.mutant) : d.b[k];
}
