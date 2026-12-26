// Hvor langt spilleren er kommet. Skrives når du kommer til en ny bane, og brukes av «Continue» på forsiden.
// Ligger bare i nettleseren.
const STORE = 'chimps.lagret';
const SINGLE = 'chimps.ettliv'; // turen i modusen Ett liv
const HOME = 'chimps.hjemme';

const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* da begynner man forfra neste gang */ } };

// Stedene i historien, med ord spilleren kjenner igjen.
export const PLACES = { bum: 'The crooked houses', romskip: 'The spaceship', havet: 'The sea', ruinbyen: 'The ruined city', storm: 'The storm', oya: 'The island', kopiene: 'The copies', arena: 'The arena' };

const names = (list) => (Array.isArray(list) ? list.filter((s) => typeof s === 'string') : []);

const storeOf = (single) => (single ? SINGLE : STORE);

// Rekkefølgen på banene er endret to ganger, og hver tur er merket med den den ble lagret i. Uten tall er den fra før 25. desember 2026.
// Her står hvor turen fortsetter nå, så du aldri må gjennom noe du alt har klart. De skeive husene og romskipet lå før etter øya.
const ROUTE = 3;
const MOVED = { 1: { bum: 'kopiene', arena: 'kopiene', romskip: 'arena' }, 2: { bum: 'kopiene', romskip: 'arena' } };

export const saveTrip = (trip, single = false) => write(storeOf(single), { ...trip, route: ROUTE });

export function dropTrip(single = false) {
  try { localStorage.removeItem(storeOf(single)); } catch { /* ingenting å slette */ }
}

// Hvert felt sjekkes, for fila kan være skrevet av en eldre utgave av spillet.
export function readTrip(single = false) {
  const t = read(storeOf(single));
  if (typeof t?.map !== 'string') return null;
  const lives = Number.isInteger(t.lives) && t.lives > 0 ? t.lives : null;
  const sword = t.sword && { owned: t.sword.owned === true, power: Number.isInteger(t.sword.power) ? t.sword.power : 0, blaster: t.sword.blaster === true };
  const time = Number.isFinite(t.time) && t.time > 0 ? t.time : 0; // sekunder du har spilt, bare i Ett liv
  const map = t.route === ROUTE ? t.map : MOVED[t.route ?? 1]?.[t.map] ?? t.map;
  return { map, lives, time, core: t.core === true, sword: sword || null, stage: typeof t.stage === 'string' ? t.stage : null, skills: names(t.skills), waiting: names(t.waiting) };
}

// Du kom deg hjem. Neste gang begynner spillet forfra.
export function madeIt() {
  write(HOME, true);
  dropTrip();
}

export const wasHome = () => read(HOME) === true;
