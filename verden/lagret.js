// Hvor langt spilleren er kommet. Skrives når du kommer til en ny bane, og brukes av «Continue» på forsiden.
// Ligger bare i nettleseren.
import { TESTING } from './tester.js';

const own = (key) => (TESTING ? `${key}.test` : key); // på testdager røres ikke den vanlige turen
const STORE = own('chimps.lagret');
const SINGLE = own('chimps.ettliv'); // turen i modusen Ett liv
const HOME = own('chimps.hjemme');
const GANG = own('chimps.gjengen'); // hvem av vennene som mangler
const DONE = own('chimps.klart');     // banene du har kommet deg gjennom før
const NEW = own('chimps.ny');        // sann til du er kommet forbi den første banen

const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* da begynner man forfra neste gang */ } };

// Stedene i historien, med ord spilleren kjenner igjen.
export const PLACES = { havet: 'The sea', bum: 'The crooked houses', ruinbyen: 'The ruined city', storm: 'The storm', oya: 'The island', kopiene: 'The copies', arena: 'The arena', romskip: 'The spaceship' };

const names = (list) => (Array.isArray(list) ? list.filter((s) => typeof s === 'string') : []);

const storeOf = (single) => (single ? SINGLE : STORE);

// Rekkefølgen på banene er endret fire ganger, og hver tur er merket med den den ble lagret i. Uten tall er den fra før 25. desember 2026.
// Her står hvor turen fortsetter nå, så du aldri må gjennom noe du alt har klart. De skeive husene lå først etter øya, og romskipet har ligget både før havet og før arenaen. Til og med rute 4 kom husene før havet.
const ROUTE = 5;
const MOVED = { 1: { bum: 'kopiene', arena: 'kopiene', romskip: 'arena' }, 2: { bum: 'kopiene', romskip: 'arena' }, 3: { romskip: 'havet', bum: 'havet' }, 4: { bum: 'havet' } };
const EARLY = ['havet', 'bum']; // her har du ikke funnet strømkjernen ennå

export function saveTrip(trip, single = false) {
  const from = read(storeOf(single))?.map ?? 'martins-kart';
  if (from !== trip.map) through(from);
  write(storeOf(single), { ...trip, route: ROUTE });
  isNew(); // du er kommet videre, og det skal huskes også om turen slettes
}

export function dropTrip(single = false) {
  try { localStorage.removeItem(storeOf(single)); } catch { /* ingenting å slette */ }
}

// Hvert felt sjekkes, for fila kan være skrevet av en eldre utgave av spillet.
export function readTrip(single = false) {
  const t = read(storeOf(single));
  if (typeof t?.map !== 'string') return null;
  const lives = Number.isInteger(t.lives) && t.lives > 0 ? t.lives : null;
  const sword = t.sword && { owned: t.sword.owned === true, power: Number.isInteger(t.sword.power) ? t.sword.power : 0, blaster: t.sword.blaster === true, shield: Number.isInteger(t.sword.shield) ? t.sword.shield : 0 };
  const time = Number.isFinite(t.time) && t.time > 0 ? t.time : 0; // sekunder du har spilt, bare i Ett liv
  const map = t.route === ROUTE ? t.map : MOVED[t.route ?? 1]?.[t.map] ?? t.map;
  // Er du forbi de skeive husene, har du strømkjernen. I rute 3 og 4 var de unnagjort før havet, og da går porten der rett til byen, se oppdrag.js.
  const core = t.core === true || !EARLY.includes(map) || ([3, 4].includes(t.route) && t.map !== 'bum');
  const friends = Array.isArray(t.friends) ? t.friends.filter((id) => [0, 1, 2].includes(id)) : null; // de som klarte seg i arenaen
  // Midt i arenaen: bølgene som er slått, om delen etter den siste ligger igjen, og hvem av vennene som lever.
  const f = map === 'arena' && sword?.owned && Number.isInteger(t.fight?.wave) && t.fight.wave > 0 ? t.fight : null;
  const fight = f && { wave: f.wave, owed: f.owed === true, friends: Array.isArray(f.friends) ? f.friends.filter((id) => [0, 1, 2].includes(id)) : undefined };
  return { map, lives, time, core, friends, fight, sword: sword || null, stage: typeof t.stage === 'string' ? t.stage : null, skills: names(t.skills), waiting: names(t.waiting) };
}

// Du kom deg hjem. Neste gang begynner spillet forfra.
export function madeIt() {
  through('romskip');
  write(HOME, true);
  dropTrip();
}

// Vennene som ikke kom med hjem, og om alle fire noen gang har kommet hjem uten at noen gikk tapt. Den som var hjemme før dette fantes, mangler ingen.
export function gang() {
  const g = read(GANG);
  return { lost: Array.isArray(g?.lost) ? [0, 1, 2].filter((id) => g.lost.includes(id)) : [], gold: g?.gold === true };
}

// ids er dem du kom hjem med.
export function cameHome(ids) {
  const lost = [0, 1, 2].filter((id) => !ids.includes(id));
  write(GANG, { lost, gold: gang().gold || !lost.length });
}

// Du hentet en av dem i arenaen, se hente.js.
export function broughtBack(id) {
  const g = gang();
  write(GANG, { ...g, lost: g.lost.filter((other) => other !== id) });
}

// Har du klart denne banen før? Da kan du veien, og Mango hjelper bare hvis du står helt fast.
const through = (map) => { const done = names(read(DONE)); if (!done.includes(map)) write(DONE, [...done, map]); };
export const cleared = (map) => wasHome() || names(read(DONE)).includes(map);

export const wasHome = () => read(HOME) === true;

// Har du aldri vært lenger enn den første banen? Da er lobbyen mørk, se skumring.js. Den som har spilt før dette kom, er aldri ny.
// Må spørres når siden åpnes, før det er lagret noe annet.
const PLAYED = ['chimps.lagret', 'chimps.hjemme', 'chimps.rekorder', 'chimps.poeng', 'chimps.nuggets', 'chimps.toppliste'];
export function isNew() {
  const before = read(NEW);
  let blank = false;
  try { blank = !PLAYED.some((key) => localStorage.getItem(own(key))); } catch { /* uten lagring er alt åpent */ }
  const now = (before ?? blank) === true && !readTrip() && !wasHome();
  if (before !== now) write(NEW, now);
  return now;
}
