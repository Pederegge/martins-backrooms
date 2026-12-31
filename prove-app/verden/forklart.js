// Ting Mango forklarer den første gangen du møter dem på denne enheten: hva de er til, og ikke bare at du fant dem.
const STORE = 'chimps.forklart';

const told = () => { try { return new Set(JSON.parse(localStorage.getItem(STORE)) ?? []); } catch { return new Set(); } };

export const knows = (what) => told().has(what);

// Er det første gang? Da huskes det til neste gang.
export function firstTime(what) {
  const known = told();
  if (known.has(what)) return false;
  known.add(what);
  try { localStorage.setItem(STORE, JSON.stringify([...known])); } catch { /* da forklarer den det igjen neste gang */ }
  return true;
}
