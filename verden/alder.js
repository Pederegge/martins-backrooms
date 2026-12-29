// Tale er for dem over 13, og for yngre når en voksen har sagt ja. Jaet kan gjelde alle, eller bare venner i rom med kode. Her står bare svaret, aldri fødselsåret.
// I utgaven i Meta-butikken er det Meta som vet hvilken aldersgruppe spilleren er i. Der vises ikke spørsmålet, og det du har svart selv, teller ikke.
// Svarer ikke Meta, gjelder det Meta sa sist. Har Meta aldri svart, er talen med fremmede av til det kommer et svar.
const KEPT = 'chimps.alder';   // { teen, meta, parent, off }. meta: svaret i teen kom fra Meta. parent: sant fra familien og 'post' når tjenesten har jaet, se forelder.js. Gjelder jaet bare venner, er det 'venner' og 'post-venner'
const TEEN = 13;
const OLDEST = 110;

const read = () => { try { return JSON.parse(localStorage.getItem(KEPT)) ?? {}; } catch { return {}; } };
let mine = read();
function save(more) {
  mine = { ...mine, ...more };
  try { localStorage.setItem(KEPT, JSON.stringify(mine)); } catch { /* da spør vi igjen neste gang */ }
}

const app = globalThis.appStart; // finnes bare i appen fra butikken, se vrstart.js
app?.teen?.then((teen) => { if (teen !== null) save({ teen, meta: true }); });

// Er spørsmålet besvart?
export const settled = () => Boolean(app) || typeof mine.teen === 'boolean';
export const isTeen = () => mine.teen === true && (!app || mine.meta === true);
export const settle = (teen) => save({ teen: teen === true, meta: false });

// Et årstall. Svarer nei når det ikke kan stemme. Fyller du 13 i år, kan det hende du ikke har gjort det ennå, og da regnes du som yngre.
export function bornIn(year, now = new Date().getFullYear()) {
  if (!Number.isInteger(year) || year > now || year < now - OLDEST) return false;
  settle(now - year > TEEN);
  return true;
}

// Ja eller nei fra en voksen, for dem som er yngre.
const YES = ['post', 'venner', 'post-venner'];
export const parentSays = (yes) => save({ parent: YES.includes(yes) ? yes : yes === true });
// Er det tjenesten som har jaet? Da sjekker den det selv hver gang.
export const byPost = () => !isTeen() && String(mine.parent).startsWith('post');

// Får du snakke med vennene dine, og med fremmede? Og har du talen på?
export const mayTalk = () => isTeen() || Boolean(mine.parent);
export const friendsOpen = () => mayTalk() && mine.off !== true;
// Gangestykket i familien gjelder bare venner. Med fremmede må tjenesten ha fått ja fra en forelder (Peder 29.12.2026).
export const mayMeet = () => isTeen() || mine.parent === 'post';
export const talksOpen = () => mayMeet() && mine.off !== true;
export const switchOpen = (on) => save({ off: !on });
