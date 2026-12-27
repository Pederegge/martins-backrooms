// Hvilken ape spilleren har valgt ved speilet i lobbyen. Alle har samme skjelett og de samme delene, så de kan byttes fritt.
// Valget ligger bare i nettleseren.
const STORE = 'chimps.ape';

// Rekkefølgen er den samme som på bildet i figurer/aper.webp. Den første er den vanlige.
export const APES = ['blaa', 'r3', 'r4', 'anime', 'baby', 'loeve', 'natt', 'stjerne'];

// Vennene fra historien. Dem kan du bare være i modusene, for i historien er de der selv. Rekkefølgen er den samme som i figurer/venneaper.webp.
export const PALS = ['kiki', 'bo', 'pip'];
const PAL = 'chimps.modusape';
const GAMES = ['duell', 'overlev', 'kokos', 'ting', 'monsteret', 'uendelig', 'bossjakt'];

let mine = null;
let pal;             // vennen du er i modusene, eller null
let gaming = false;  // er du i en av dem nå?

// Apen du er i historien og på topplistene.
export function homeApe() {
  if (!mine) {
    try { mine = localStorage.getItem(STORE); } catch { /* da blir det den vanlige */ }
    if (!APES.includes(mine)) [mine] = APES;
  }
  return mine;
}

export function chosenPal() {
  if (pal === undefined) {
    try { pal = localStorage.getItem(PAL); } catch { /* da er du den samme overalt */ }
    if (!PALS.includes(pal)) pal = null;
  }
  return pal;
}

export function choosePal(name) {
  pal = name;
  try { if (name) localStorage.setItem(PAL, name); else localStorage.removeItem(PAL); } catch { /* da gjelder valget bare til du lukker spillet */ }
}

// key er banen du er på vei inn på.
export function goingTo(key) { gaming = GAMES.includes(key); }

// Apen du er akkurat nå.
export const chosenApe = () => (gaming && chosenPal()) || homeApe();

export function chooseApe(name) {
  mine = name;
  try { localStorage.setItem(STORE, name); } catch { /* da gjelder valget bare til du lukker spillet */ }
}

const file = (part, ape = chosenApe()) => `./figurer/${part}${ape === APES[0] ? '' : `-${ape}`}.glb`;

// Uten ape er det den du har valgt.
export const apeFile = (ape) => file('spiller', ape);      // hele figuren
export const smallApeFile = (ape) => file('fange', ape);   // en lettere utgave, når flere skal stå ved siden av hverandre
