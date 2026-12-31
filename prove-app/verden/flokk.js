// Hvem av Bo, Kiki og Pip som er med deg. Du ber dem selv, på toppen av jungelen eller i panelet foran en portal, og så følger de etter deg og blir med inn i modusene.
// Der tar hver av dem plassen til én av de tilfeldige apene. Spør du ingen, er det bare de tilfeldige (Peder 28.12.2026).
// Er dere flere i rommet, vet alle hvem som følger hvem, og den som ble spurt sist, er med den som spurte. Går dere inn i en modus, blir alle som følger noen av dere med, se lagferd.js.
import { chosenApe } from '../monstre/valgt.js';
import { TESTING } from './tester.js';

const STORE = TESTING ? 'chimps.flokk.test' : 'chimps.flokk';
export const NAMES = ['Bo', 'Kiki', 'Pip']; // samme nummer som i FRIENDS i apeliv.js
const APES = ['bo', 'kiki', 'pip'];

// Bare ekte numre, hvert av dem én gang.
export const crewOf = (list) => (Array.isArray(list) ? [0, 1, 2].filter((id) => list.includes(id)) : []);

let mine = [];
try { mine = crewOf(JSON.parse(localStorage.getItem(STORE))); } catch { /* da er de hjemme */ }
const others = new Map(); // de som følger en annen i rommet, og hvem det er
let round = null;         // de som er med i runden dere er i
let told = () => {};
const keep = () => { try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da gjelder det til du lukker spillet */ } told(); };

export const follows = (id) => mine.includes(id);
export const owner = (id, seat) => (mine.includes(id) ? seat : others.get(id) ?? null);

export function ask(id, on = true) {
  if (follows(id) === on) return;
  mine = on ? crewOf([...mine, id]) : mine.filter((i) => i !== id);
  if (on) others.delete(id);
  keep();
}

export function askAll(ids) { mine = crewOf(ids); for (const id of mine) others.delete(id); keep(); }

// De som blir med inn der du går nå. Er du selv en av dem, er den ikke med to ganger.
export const crew = () => round ?? crewOf([...mine, ...others.keys()]);
export const along = () => crew().filter((id) => APES[id] !== chosenApe());

// Runden dere er i sammen. Uten noe er det dine egne igjen.
export function travel(ids) { round = ids ? crewOf(ids) : null; }

// De som skal være med: vennene først, og så så mange av de andre som det er plass til.
export function fill(names, most = names.length) {
  const pals = along().map((id) => NAMES[id]).slice(0, most);
  return [...pals, ...names.filter((n) => !NAMES.includes(n))].slice(0, most);
}

// Holder de andre i rommet oppdatert.
export function connect(room) {
  const tell = told = (to) => { if (!room.alone && !room.open) room.tell('flokk', { l: mine }, to); };
  const forget = (seat) => { for (const [id, s] of others) if (s === seat) others.delete(id); };
  room.hear('flokk', (d, seat) => {
    const list = crewOf(d?.l);
    forget(seat);
    for (const id of list) others.set(id, seat);
    // Kommer dere sammen og har spurt den samme, er den med den som kom først i rommet.
    const both = mine.filter((id) => list.includes(id));
    if (d?.n && both.length && room.seat < seat) { for (const id of both) others.delete(id); tell(); return; }
    if (both.length) { mine = mine.filter((id) => !both.includes(id)); keep(); }
  });
  room.on('kom', ({ seat }) => { if (!room.open && mine.length) room.tell('flokk', { l: mine, n: 1 }, seat); });
  room.on('inne', () => { others.clear(); if (!room.alone && !room.open && mine.length) room.tell('flokk', { l: mine, n: 1 }); });
  room.on('borte', ({ seat }) => forget(seat));
}
