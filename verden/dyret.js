// Dyret ditt: hvilket du har, hvor mye det har spist, og hva de andre i rommet får vite om det. Hvordan de ser ut og går, står i monstre/smaadyr.js.
// Du velger det sammen med vennene dine på toppen av jungelen når historien er ferdig, se velgdyr.js. Det kan ikke kjøpes.
// Dyrene ligger blant varene med slot 'dog', så du har én av dem med deg om gangen. Max er en av dem, se makshund.js. Derfra følger det kontoen.
//
// Til oppdrag og annet: petKind() er dyret du har med deg eller null, fullPet() om det er mett, feedPet() gir det mat, og onFed(fn) sier fra når det har spist.
import { befriend, owns, putOn, worn } from './oppgaver.js';
import { onFresh } from './friskt.js';
import { TESTING } from './tester.js';
import { PETWEAR } from './dyrevarer.js';
import { GOODS, goodOf } from './varer.js';

const STORE = `chimps.dyr${TESTING ? '.test' : ''}`;
export const PETS = GOODS.filter((g) => g.pet);
const [SMALL, GROWN, MEALS] = [0.82, 1.18, 24]; // så stort er det først, så stort blir det, og så mange måltider tar det
// Noen dyr vokser gjennom fire trinn, fra søtt til farlig. Hver linje er [så mange ganger det har spist eller lekt, størrelsen, trinnet]. De som ikke står her, vokser bare i størrelse.
// Figurene til trinnene er laget med monstre/verktoy/lag_rovdyr.py og lag_rovdyr2.py. Et dyr går aldri tilbake til et tidligere trinn.
const STEPS = [[0, 0.82, 1], [4, 0.95, 1], [8, 1.22, 2], [14, 1.42, 2], [20, 1.72, 3], [30, 1.95, 3], [40, 2.25, 4]];
const FORMS = { katt: STEPS, jaguar: STEPS, panda: STEPS, tapir: STEPS, oegle: STEPS, frosk: STEPS, blekk: STEPS };
const CALLED = { // det du får høre når det går opp til trinn 2, 3 og 4
  katt: ['a WILDCAT', 'a HUNTER', 'a SABERTOOTH'],
  jaguar: ['a STALKER', 'a JAGUAR', 'a BLACK JAGUAR'],
  panda: ['a RAIDER', 'a MAULER', 'a FIRE BEAST'],
  tapir: ['a TUSKER', 'a RAZORBACK', 'a COLOSSUS'],
  oegle: ['a DRAKE', 'a WYVERN', 'a DRAGON'],
  frosk: ['a SNAPPER', 'a HORNED TOAD', 'a PLAGUE TOAD'],
  blekk: ['a GRABBER', 'a CRUSHER', 'a KRAKEN'],
};
export const DEEP = { jaguar: 0.86, panda: 1.12, tapir: 0.74, oegle: 0.80, frosk: 0.92, blekk: 0.68 }; // hvor dyp stemmen er mot kattens
const MIGHT = [1, 1, 0.8, 0.9, 1]; // hvor godt hvert trinn slåss. Aldri bedre enn Max, så topplistene er like for alle
const DAILY = 6;             // etter så mange måltider på en dag er det mett
const FUN = 4;               // så mange ganger om dagen vokser det av at dere leker eller slåss sammen
export const FIGHTERS = Object.keys(FORMS); // de som kan slåss sammen med deg, se kampdyr.js
const BRAVE = 0.5;           // så langt må det ha vokst før det tør å bli med i arenaen
const [FRESH, SLACK, WEAK] = [2, 0.15, 0.5]; // så mange dager holder et måltid. Så slåss det litt dårligere for hver dag, men aldri dårligere enn det siste
const [ROAMS, HOME] = [3, 2]; // så mange dager borte før det drar ut og leter etter mat, og så mange dager etterpå kommer det hjem av seg selv
export const STAGES = 4;     // så mange ganger får du høre at det har vokst

const today = () => Math.floor(Date.now() / 86400000);
const count = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
let mine = null;
onFresh(() => { mine = null; });

function read() {
  if (mine) return mine;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* da begynner det på nytt */ }
  mine = { meals: Object.fromEntries(PETS.map((p) => [p.pet, count(s?.meals?.[p.pet])])), last: PETS.some((p) => p.id === s?.last) ? s.last : null, fun: Object.fromEntries(PETS.map((p) => [p.pet, count(s?.fun?.[p.pet])])), played: count(s?.played), plays: count(s?.plays), day: count(s?.day), ate: count(s?.ate), free: s?.free === true, seen: count(s?.seen), trips: count(s?.trips), trip: PETS.some((p) => p.pet === s?.trip?.kind) ? { kind: s.trip.kind, n: count(s.trip.n), day: count(s.trip.day) } : null };
  return mine;
}
function save() { try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da huskes det til siden lukkes */ } }

export const petOwned = () => PETS.some((p) => owns(p.id));
// Har du valgt et dyr på toppen? De som låste opp Max i lobbyen før, har et dyr, men skal få den stunden likevel.
export const petPicked = () => Boolean(read().last) || PETS.some((p) => p.pet !== 'max' && owns(p.id));
export const nameOfPet = (kind) => PETS.find((p) => p.pet === kind)?.name ?? '';

// Dyret du har med deg nå. Har du ingen av dem på, kommer det du valgte sist, eller Max når du har ham fra før.
export function petKind() {
  const on = goodOf(worn().dog);
  if (on) return on.pet ?? null;
  const last = read().last ?? 'max';
  if (!owns(last)) return null;
  putOn(last);
  return goodOf(last).pet;
}

// Det blir ditt, eller du bytter til et du har fra før.
export function choosePet(kind) {
  const good = PETS.find((p) => p.pet === kind);
  if (!good) return;
  if (!befriend(good.id)) putOn(good.id);
  Object.assign(read(), { last: good.id, seen: today(), trip: null });
  save();
}

// Slapp du ut den lille klonen på klonebanen? Da kjenner den deg igjen på toppen.
export function freeTiny() { read().free = true; save(); }
export const freedTiny = () => read().free;

export const mealsOf = (kind) => read().meals[kind] ?? 0;
// Det vokser både av mat og av at dere gjør noe sammen. Max er voksen fra før.
const grown = (kind) => kind === 'max' ? 1 : Math.min(1, (mealsOf(kind) + (read().fun[kind] ?? 0)) / MEALS);
const eaten = (kind) => mealsOf(kind) + (read().fun[kind] ?? 0);
export const sizeOf = (kind) => FORMS[kind]?.[stageOf(kind)][1] ?? SMALL + (GROWN - SMALL) * grown(kind);
const stageOf = (kind) => (FORMS[kind] ? FORMS[kind].findLastIndex(([at]) => eaten(kind) >= at) : Math.floor(grown(kind) * STAGES));
// Trinnet det er på: 1 er slik du fikk det, og 4 er helt utvokst.
export const formOf = (kind) => FORMS[kind]?.[stageOf(kind)][2] ?? 1;
export const fullPet = () => read().day === today() && mine.ate >= DAILY;

const ears = new Set();
export function onFed(fn) { ears.add(fn); return () => ears.delete(fn); }

// Dyret har spist. Svarer med sant når det har vokst så mye at det er verdt å si fra.
export function feedPet() {
  const kind = petKind();
  if (!kind) return false;
  read();
  if (mine.day !== today()) Object.assign(mine, { day: today(), ate: 0 });
  const before = stageOf(kind);
  mine.meals[kind]++;
  mine.ate++;
  save();
  for (const fn of ears) fn(kind);
  return stageOf(kind) > before;
}

// Dere har lekt eller slåss sammen. Svarer som feedPet().
export function playPet() {
  const kind = petKind();
  if (!kind) return false;
  read();
  if (mine.played !== today()) Object.assign(mine, { played: today(), plays: 0 });
  if (mine.plays >= FUN) return false;
  const before = stageOf(kind);
  mine.plays++;
  mine.fun[kind]++;
  save();
  return stageOf(kind) > before;
}
// Det du får høre når det har vokst.
export function growth() {
  const kind = petKind();
  const [now, was] = [stageOf(kind), stageOf(kind) - 1].map((s) => FORMS[kind]?.[s]?.[2]);
  if (now > was) return `${nameOfPet(kind)} is now\n${CALLED[kind][now - 2]}!${now === 2 ? ' Ready to fight!' : ''}`;
  return `${nameOfPet(kind)} is growing!${!FORMS[kind] && fighter() && stageOf(kind) === BRAVE * STAGES ? '\nReady for the arena!' : ''}`;
}

// --- I kampen ---

// Max tar plassen sin selv, se callPartner() i kampdyr.js. Dette er de andre.
// Dyret som er stort nok til å slåss sammen med deg, eller null.
export function fighter() {
  const kind = petKind();
  return FIGHTERS.includes(kind) && (FORMS[kind] ? formOf(kind) > 1 : grown(kind) >= BRAVE) && !petAway() ? kind : null;
}
// Hvor godt det slåss, fra WEAK til 1. Det blir aldri sykt og går aldri ned i størrelse, og ett måltid er nok til at det er på topp igjen.
export const petPower = () => (read().day ? Math.max(WEAK, 1 - SLACK * Math.max(0, today() - mine.day - FRESH)) : 1); // har det aldri fått mat her, er det mett hjemmefra

export const petMight = (kind) => MIGHT[formOf(kind)];

// Er det lenge siden det spiste, tar det det med ro og ser etter mat. Ett måltid, og det er seg selv igjen.
export const petPeckish = () => { const { day } = read(); return day > 0 && today() - day > FRESH; };

// --- På tur ---

// Har du vært borte noen dager, har dyret gått ut i jungelen for å finne frukt. Du følger sporene og finner det, se dyretur.js.
// Det er fortsatt ditt, det mister ingenting, og leter du ikke, kommer det hjem av seg selv.
let home = false;
export function petAway() {
  const s = read();
  if (s.seen !== today() && petOwned()) {
    const gone = s.seen ? today() - s.seen : 0;
    const kind = petKind();
    s.seen = today();
    if (!s.trip) { if (kind && gone >= ROAMS) s.trip = { kind, n: s.trips, day: s.seen }; }
    else if (gone >= ROAMS || s.trip.day > s.seen) s.trip.day = s.seen;
    else if (s.seen - s.trip.day >= HOME) { s.trip = null; home = true; }
    save();
  }
  return s.trip && s.trip.kind === petKind() ? s.trip : null;
}
export function petFound() { Object.assign(read(), { trip: null, trips: mine.trips + 1 }); save(); }
// Sant én gang, når det nettopp kom hjem av seg selv.
export function cameHome() { const was = home; home = false; return was; }
// Til prøver: som om du hadde vært borte så mange dager.
export function beenAway(days, n = read().trips) { Object.assign(read(), { seen: today() - days, day: Math.min(mine.day, today() - days), trips: n, trip: null }); save(); }

// Det dyret ditt har på seg, se dyrepynt.js.
export const petWear = () => ({ neck: worn().petneck ?? null, hat: worn().pethat ?? null });

// --- De andre i rommet ---

// Kort, for alt om hvordan du ser ut må få plass i én liten melding. s er størrelsen i trinn, og n og h er numrene på det dyret har på hals og hode, fra 1.
const number = (id) => PETWEAR.findIndex((g) => g.id === id) + 1;
const thing = (n, slot) => { const g = Number.isInteger(n) ? PETWEAR[n - 1] : null; return g?.slot === slot ? g.id : null; };
export function petCard() {
  const k = petKind();
  if (!k || petAway()) return null;
  const [n, h] = Object.values(petWear()).map(number);
  return { k, s: stageOf(k), ...(n ? { n } : {}), ...(h ? { h } : {}) };
}
export function petOf(card) {
  if (!PETS.some((p) => p.pet === card?.k)) return null;
  const steps = FORMS[card.k];
  const s = Number.isInteger(card.s) ? Math.min(steps ? steps.length - 1 : STAGES, Math.max(0, card.s)) : 0;
  return { kind: card.k, form: steps?.[s][2] ?? 1, size: steps?.[s][1] ?? SMALL + (GROWN - SMALL) * (s / STAGES), wear: { neck: thing(card.n, 'petneck'), hat: thing(card.h, 'pethat') } };
}
