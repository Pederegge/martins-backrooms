// Dyret ditt: hvilket du har, hvor mye det har spist, og hva de andre i rommet får vite om det. Hvordan de ser ut og går, står i monstre/smaadyr.js.
// Du velger det sammen med vennene dine på toppen av jungelen når historien er ferdig, se velgdyr.js. Det kan ikke kjøpes.
// Dyret ligger blant varene med slot 'dog', samme plass som Max, så du har én av dem med deg om gangen. Derfra følger det kontoen.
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
const DAILY = 6;             // etter så mange måltider på en dag er det mett
const FUN = 4;               // så mange ganger om dagen vokser det av at dere leker eller slåss sammen
export const FIGHTERS = ['katt']; // de som kan slåss sammen med deg, se kampdyr.js
const BRAVE = 0.5;           // så langt må det ha vokst før det tør å bli med i arenaen
const [FRESH, SLACK, WEAK] = [2, 0.15, 0.5]; // så mange dager holder et måltid. Så slåss det litt dårligere for hver dag, men aldri dårligere enn det siste
export const STAGES = 4;     // så mange ganger får du høre at det har vokst

const today = () => Math.floor(Date.now() / 86400000);
const count = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
let mine = null;
onFresh(() => { mine = null; });

function read() {
  if (mine) return mine;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* da begynner det på nytt */ }
  mine = { meals: Object.fromEntries(PETS.map((p) => [p.pet, count(s?.meals?.[p.pet])])), last: PETS.some((p) => p.id === s?.last) ? s.last : null, fun: Object.fromEntries(PETS.map((p) => [p.pet, count(s?.fun?.[p.pet])])), played: count(s?.played), plays: count(s?.plays), day: count(s?.day), ate: count(s?.ate), free: s?.free === true };
  return mine;
}
function save() { try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da huskes det til siden lukkes */ } }

export const petOwned = () => PETS.some((p) => owns(p.id));
export const nameOfPet = (kind) => PETS.find((p) => p.pet === kind)?.name ?? '';

// Dyret du har med deg nå. Er Max hjemme i kurven, kommer dyret av seg selv.
export function petKind() {
  const on = goodOf(worn().dog);
  if (on) return on.pet ?? null;
  const { last } = read();
  if (!last || !owns(last)) return null;
  putOn(last);
  return goodOf(last).pet;
}

// Det blir ditt, eller du bytter til et du har fra før.
export function choosePet(kind) {
  const good = PETS.find((p) => p.pet === kind);
  if (!good) return;
  if (!befriend(good.id)) putOn(good.id);
  read().last = good.id;
  save();
}

// Slapp du ut den lille klonen på klonebanen? Da kjenner den deg igjen på toppen.
export function freeTiny() { read().free = true; save(); }
export const freedTiny = () => read().free;

export const mealsOf = (kind) => read().meals[kind] ?? 0;
// Det vokser både av mat og av at dere gjør noe sammen.
const grown = (kind) => Math.min(1, (mealsOf(kind) + (read().fun[kind] ?? 0)) / MEALS);
export const sizeOf = (kind) => SMALL + (GROWN - SMALL) * grown(kind);
const stageOf = (kind) => Math.floor(grown(kind) * STAGES);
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
  return `${nameOfPet(kind)} is growing!${fighter() && stageOf(kind) === BRAVE * STAGES ? '\nReady for the arena!' : ''}`;
}

// --- I kampen ---

// Dyret som er stort nok til å slåss sammen med deg, eller null.
export function fighter() {
  const kind = petKind();
  return FIGHTERS.includes(kind) && grown(kind) >= BRAVE ? kind : null;
}
// Hvor godt det slåss, fra WEAK til 1. Det blir aldri sykt og går aldri ned i størrelse, og ett måltid er nok til at det er på topp igjen.
export const petPower = () => Math.max(WEAK, 1 - SLACK * Math.max(0, today() - read().day - FRESH));

// Det dyret ditt har på seg, se dyrepynt.js.
export const petWear = () => ({ neck: worn().petneck ?? null, hat: worn().pethat ?? null });

// --- De andre i rommet ---

// Kort, for alt om hvordan du ser ut må få plass i én liten melding. s er størrelsen i trinn, og n og h er numrene på det dyret har på hals og hode, fra 1.
const number = (id) => PETWEAR.findIndex((g) => g.id === id) + 1;
const thing = (n, slot) => { const g = Number.isInteger(n) ? PETWEAR[n - 1] : null; return g?.slot === slot ? g.id : null; };
export function petCard() {
  const k = petKind();
  if (!k) return null;
  const [n, h] = Object.values(petWear()).map(number);
  return { k, s: stageOf(k), ...(n ? { n } : {}), ...(h ? { h } : {}) };
}
export function petOf(card) {
  if (!PETS.some((p) => p.pet === card?.k)) return null;
  const s = Number.isInteger(card.s) ? Math.min(STAGES, Math.max(0, card.s)) : 0;
  return { kind: card.k, size: SMALL + (GROWN - SMALL) * (s / STAGES), wear: { neck: thing(card.n, 'petneck'), hat: thing(card.h, 'pethat') } };
}
