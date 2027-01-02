// Hvilken ape spilleren har valgt ved speilet i lobbyen. Alle har samme skjelett og de samme delene, så de kan byttes fritt.
// Valget ligger bare i nettleseren.
const STORE = 'chimps.ape';

// Rekkefølgen er den samme som på bildet i figurer/aper-2.webp. Den første er den vanlige.
export const APES = ['blaa', 'r3', 'r4', 'anime', 'baby', 'loeve', 'natt', 'stjerne'];

// Vennene fra historien. Dem kan du bare være i lobbyen og i modusene, for i historien er de der selv. Rekkefølgen er den samme som i figurer/venneaper-2.webp.
export const PALS = ['kiki', 'bo', 'pip'];
const PAL = 'chimps.modusape';

let mine = null;
let pal;             // vennen du er i modusene, eller null
let playful = false; // er du et sted der du kan være en av dem nå?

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

// Sier fra om du er et sted der du kan være en av vennene, se figurer.js.
export function allowPal(on) { playful = on; }

// Apen du er akkurat nå.
export const chosenApe = () => (playful && chosenPal()) || homeApe();

export function chooseApe(name) {
  mine = name;
  try { localStorage.setItem(STORE, name); } catch { /* da gjelder valget bare til du lukker spillet */ }
}

// Hvilken utgave av figuren som gjelder. Endres en figur som er ute, må filen få nytt navn, ellers kan noen få hodet fra den gamle og kroppen fra den nye.
const EDITION = { blaa: 3, bo: 3, kiki: 5, pip: 3, anime: 2, baby: 2, loeve: 2, natt: 2, r3: 2, r4: 2, stjerne: 2, gibbon: 2, orang: 2, brole: 2, tamarin: 2, mandrill: 2, saki: 2 };
const file = (part, ape = chosenApe()) => `./figurer/${part}${ape === APES[0] ? '' : `-${ape}`}${EDITION[ape] ? `-${EDITION[ape]}` : ''}.glb`;

// Uten ape er det den du har valgt.
export const apeFile = (ape) => file('spiller', ape);      // hele figuren
export const smallApeFile = (ape) => file('fange', ape);   // en lettere utgave, når flere skal stå ved siden av hverandre
