// Hvor langt spilleren er kommet. Skrives når du kommer til en ny bane, og brukes av «Continue» på forsiden.
// Ligger bare i nettleseren.
import { ORDER } from './lett.js';
import { TESTING } from './tester.js';

const own = (key) => (TESTING ? `${key}.test` : key); // på testdager røres ikke den vanlige turen
const STORE = own('chimps.lagret');
const OTHER = own('chimps.lagret.annen'); // turen du la fra deg da du begynte på en ny
const SINGLE = own('chimps.ettliv'); // turen i modusen Ett liv
const HOME = own('chimps.hjemme');
const DONE = own('chimps.klart');     // banene du har kommet deg gjennom før
const NEW = own('chimps.ny');        // sann til du er kommet forbi den første banen

const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* da begynner man forfra neste gang */ } };

// Stedene i historien, med ord spilleren kjenner igjen.
export const PLACES = { havet: 'The sea', bum: 'The crooked houses', ruinbyen: 'The ruined city', storm: 'The storm', oya: 'The island', kopiene: 'The copies', arena: 'The arena', romskip: 'The spaceship' };
// Hvor tingen er gjemt, når du må finne den selv. Se utforsk.js.
export const wayTo = ({ story, hidden }) => (hidden ? `Hidden in ${PLACES[story]?.toLowerCase() ?? 'the maze'}` : passed(story));
// Det man må klare for å få tingen fra en bane, se STORY i varer.js.
export const passed = (map) => ({ 'martins-kart': 'Get out of the maze', romskip: 'Fly home from the spaceship' })[map] ?? `Get through ${PLACES[map].toLowerCase()}`;

const names = (list) => (Array.isArray(list) ? list.filter((s) => typeof s === 'string') : []);

const storeOf = (single) => (single ? SINGLE : STORE);

// Rekkefølgen på banene er endret fire ganger, og hver tur er merket med den den ble lagret i. Uten tall er den fra før 25. desember 2026.
// Her står hvor turen fortsetter nå, så du aldri må gjennom noe du alt har klart. De skeive husene lå først etter øya, og romskipet har ligget både før havet og før arenaen. Til og med rute 4 kom husene før havet.
const ROUTE = 5;
const MOVED = { 1: { bum: 'kopiene', arena: 'kopiene', romskip: 'arena' }, 2: { bum: 'kopiene', romskip: 'arena' }, 3: { romskip: 'havet', bum: 'havet' }, 4: { bum: 'havet' } };
const EARLY = ['havet', 'bum']; // her har du ikke funnet strømkjernen ennå

export function saveTrip(trip, single = false) {
  const before = readTrip(single);
  const from = before?.map ?? 'martins-kart';
  const ahead = !single && far(from) > far(trip.map); // du har begynt på nytt, og var kommet lenger på den gamle turen
  if (ahead) { if (far(from) > far(readTrip(false, OTHER)?.map)) write(OTHER, read(STORE)); }
  else if (from !== trip.map) through(from);
  write(storeOf(single), { ...trip, route: ROUTE });
  isNew(); // du er kommet videre, og det skal huskes også om turen slettes
}

const far = (map) => ORDER.indexOf(map);

// Den andre turen, hvis du har en. Den tar du opp igjen med swapTrips.
export function otherTrip() {
  const t = readTrip(false, OTHER);
  return t && t.map !== readTrip()?.map ? t : null;
}

// Bytter om de to turene, så ingen av dem blir borte.
export function swapTrips() {
  const [mine, other] = [read(STORE), read(OTHER)];
  write(STORE, other);
  if (mine) write(OTHER, mine); else try { localStorage.removeItem(OTHER); } catch { /* ingenting å slette */ }
}

export function dropTrip(single = false) {
  try { localStorage.removeItem(storeOf(single)); } catch { /* ingenting å slette */ }
}

// Hvert felt sjekkes, for fila kan være skrevet av en eldre utgave av spillet.
export function readTrip(single = false, store = storeOf(single)) {
  const t = read(store);
  if (typeof t?.map !== 'string') return null;
  const lives = Number.isInteger(t.lives) && t.lives > 0 ? t.lives : null;
  const sword = t.sword && { owned: t.sword.owned === true, power: Number.isInteger(t.sword.power) ? t.sword.power : 0, blaster: t.sword.blaster === true, shield: Number.isInteger(t.sword.shield) ? t.sword.shield : 0 };
  const time = Number.isFinite(t.time) && t.time > 0 ? t.time : 0; // sekunder du har spilt, bare i Ett liv
  const map = t.route === ROUTE ? t.map : MOVED[t.route ?? 1]?.[t.map] ?? t.map;
  // Er du forbi de skeive husene, har du strømkjernen. I rute 3 og 4 var de unnagjort før havet, og da går porten der rett til byen, se oppdrag.js.
  const core = t.core === true || !EARLY.includes(map) || ([3, 4].includes(t.route) && t.map !== 'bum');
  // Midt i arenaen: bølgene som er slått, og om delen etter den siste ligger igjen.
  const f = map === 'arena' && sword?.owned && Number.isInteger(t.fight?.wave) && t.fight.wave > 0 ? t.fight : null;
  const fight = f && { wave: f.wave, owed: f.owed === true };
  return { map, lives, time, core, fight, sword: sword || null, stage: typeof t.stage === 'string' ? t.stage : null, skills: names(t.skills), waiting: names(t.waiting), keeps: names(t.keeps) };
}

// Du kom deg hjem. Neste gang begynner spillet forfra.
export function madeIt() {
  through('romskip');
  write(HOME, true);
  freeMango(); // fortsatte du en gammel tur, var buret satt opp igjen da spillet åpnet
  dropTrip();
}

// Har du klart denne banen før? Da kan du veien, og Mango hjelper bare hvis du står helt fast.
const through = (map) => { const done = names(read(DONE)); if (!done.includes(map)) write(DONE, [...done, map]); };
export const cleared = (map) => wasHome() || names(read(DONE)).includes(map);

// Mango sitter i bur i lobbyen den aller første gangen, til du slipper den ut, se mangobur.js. Begynner du historien på nytt etter det,
// er den fri og venter ved porten, se startvei.js (Peder 28.12.2026).
const FREE = own('chimps.mango-fri');
let free = null;
export const mangoFree = () => (free ??= read(FREE) ?? !isNew());
export function freeMango() { write(FREE, free = true); }

// Har du sluppet den ut en gang, eller spilt før dette kom? Å ha lekt med venner først teller ikke.
const MET = own('chimps.mango-kjent');
export function meetMango() { write(MET, true); freeMango(); }

// Historien begynner forfra, og gjør det til du er ute av lobbyen eller velger noe annet i startmenyen.
let begins = false;
export const storyBegins = () => begins;
export function beginStory() { begins = true; write(FREE, free = read(MET) === true || !isFresh()); }
export function storyBegun() { begins = false; }

export const wasHome = () => read(HOME) === true;

// Har du aldri vært lenger enn den første banen? Da er lobbyen mørk, se skumring.js. Den som har spilt før dette kom, er aldri ny.
// Må spørres når siden åpnes, før det er lagret noe annet.
const PLAYED = ['chimps.lagret', 'chimps.hjemme', 'chimps.rekorder', 'chimps.poeng', 'chimps.nuggets', 'chimps.toppliste'];
export const isNew = () => !playsFirst() && isFresh();

// Valgte du å spille med venner før du begynte på historien? Da er lobbyen lys og åpen, og Mango er ute av buret.
const FIRST = own('chimps.lek-forst');
export const playsFirst = () => read(FIRST) === true;
export function playFirst() { if (isNew()) { write(FIRST, true); freeMango(); } }

// Det samme som isNew, men uten hensyn til at du valgte å leke først. Har du klart den første banen, er du ikke fersk.
export function isFresh() {
  const before = read(NEW);
  let blank = false;
  try { blank = !PLAYED.some((key) => localStorage.getItem(own(key))); } catch { /* uten lagring er alt åpent */ }
  const now = (before ?? blank) === true && !readTrip() && !wasHome();
  if (before !== now) write(NEW, now);
  return now;
}
