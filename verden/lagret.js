// Hvor langt spilleren er kommet. Skrives når du kommer til en ny bane, og brukes av «Continue» på forsiden.
// Ligger bare i nettleseren.
const STORE = 'chimps.lagret';
const HOME = 'chimps.hjemme';

const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* da begynner man forfra neste gang */ } };

const names = (list) => (Array.isArray(list) ? list.filter((s) => typeof s === 'string') : []);

export const saveTrip = (trip) => write(STORE, trip);

// Hvert felt sjekkes, for fila kan være skrevet av en eldre utgave av spillet.
export function readTrip() {
  const t = read(STORE);
  if (typeof t?.map !== 'string') return null;
  const lives = Number.isInteger(t.lives) && t.lives > 0 ? t.lives : null;
  const sword = t.sword && { owned: t.sword.owned === true, power: Number.isInteger(t.sword.power) ? t.sword.power : 0, blaster: t.sword.blaster === true };
  return { map: t.map, lives, core: t.core === true, sword: sword || null, stage: typeof t.stage === 'string' ? t.stage : null, skills: names(t.skills), waiting: names(t.waiting) };
}

// Du kom deg hjem. Neste gang begynner spillet forfra.
export function madeIt() {
  write(HOME, true);
  try { localStorage.removeItem(STORE); } catch { /* ingenting å slette */ }
}

export const wasHome = () => read(HOME) === true;
