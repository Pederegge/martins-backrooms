// Hvilken ape spilleren har valgt ved speilet i lobbyen. Alle har samme skjelett og de samme delene, så de kan byttes fritt.
// Valget ligger bare i nettleseren.
const STORE = 'chimps.ape';

// Rekkefølgen er den samme som på bildet i figurer/aper.webp. Den første er den vanlige.
export const APES = ['blaa', 'r3', 'r4', 'anime', 'baby', 'loeve', 'natt', 'stjerne'];

let mine = null;

export function chosenApe() {
  if (!mine) {
    try { mine = localStorage.getItem(STORE); } catch { /* da blir det den vanlige */ }
    if (!APES.includes(mine)) [mine] = APES;
  }
  return mine;
}

export function chooseApe(name) {
  mine = name;
  try { localStorage.setItem(STORE, name); } catch { /* da gjelder valget bare til du lukker spillet */ }
}

const file = (part, ape = chosenApe()) => `./figurer/${part}${ape === APES[0] ? '' : `-${ape}`}.glb`;

// Uten ape er det den du har valgt.
export const apeFile = (ape) => file('spiller', ape);      // hele figuren
export const smallApeFile = (ape) => file('fange', ape);   // en lettere utgave, når flere skal stå ved siden av hverandre
