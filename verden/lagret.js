// Hvor langt spilleren er kommet. Skrives når du kommer til en ny bane, og brukes av «Continue» på forsiden.
// Ligger bare i nettleseren.
const STORE = 'chimps.lagret';
const SINGLE = 'chimps.ettliv'; // turen i modusen Ett liv
const HOME = 'chimps.hjemme';

const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* da begynner man forfra neste gang */ } };

// Stedene i historien, med ord spilleren kjenner igjen.
export const PLACES = { havet: 'The sea', ruinbyen: 'The ruined city', storm: 'The storm', oya: 'The island', bum: 'The crooked houses', kopiene: 'The copies', romskip: 'The spaceship', arena: 'The arena' };

const names = (list) => (Array.isArray(list) ? list.filter((s) => typeof s === 'string') : []);

const storeOf = (single) => (single ? SINGLE : STORE);

// Fram til 25. desember 2026 lå arenaen før kopiene og romskipet. Turer uten dette tallet er lagret i den rekkefølgen.
const ROUTE = 2;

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
  // Var du i arenaen da den lå tidligere, har du kopiene og romskipet igjen. De kommer først nå.
  const map = t.map === 'arena' && t.route !== ROUTE ? 'kopiene' : t.map;
  return { map, lives, time, core: t.core === true, sword: sword || null, stage: typeof t.stage === 'string' ? t.stage : null, skills: names(t.skills), waiting: names(t.waiting) };
}

// Du kom deg hjem. Neste gang begynner spillet forfra.
export function madeIt() {
  write(HOME, true);
  dropTrip();
}

export const wasHome = () => read(HOME) === true;
