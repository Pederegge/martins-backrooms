// Tale med dem du ikke kjenner, er for dem over 13, og for yngre når en voksen har sagt ja. Her står bare svaret, aldri fødselsåret.
// I utgaven i Meta-butikken er det Meta som vet hvilken aldersgruppe spilleren er i. Der kalles settle() med svaret, og spørsmålet vises ikke.
const KEPT = 'chimps.alder';   // { teen, parent, off }
const TEEN = 13;
const OLDEST = 110;

const read = () => { try { return JSON.parse(localStorage.getItem(KEPT)) ?? {}; } catch { return {}; } };
let mine = read();
function save(more) {
  mine = { ...mine, ...more };
  try { localStorage.setItem(KEPT, JSON.stringify(mine)); } catch { /* da spør vi igjen neste gang */ }
}

// Er spørsmålet besvart?
export const settled = () => typeof mine.teen === 'boolean';
export const isTeen = () => mine.teen === true;
export const settle = (teen) => save({ teen: teen === true });

// Et årstall. Svarer nei når det ikke kan stemme. Fyller du 13 i år, kan det hende du ikke har gjort det ennå, og da regnes du som yngre.
export function bornIn(year, now = new Date().getFullYear()) {
  if (!Number.isInteger(year) || year > now || year < now - OLDEST) return false;
  settle(now - year > TEEN);
  return true;
}

// Ja eller nei fra en voksen, for dem som er yngre.
export const parentSays = (yes) => save({ parent: yes === true });

// Får du snakke med fremmede, og har du det på?
export const mayMeet = () => isTeen() || mine.parent === true;
export const talksOpen = () => mayMeet() && mine.off !== true;
export const switchOpen = (on) => save({ off: !on });
