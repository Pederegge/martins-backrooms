// Det som ligger på nettet, kontoene og rommene, er bare for familien til alder og samtykke er løst.
// Åpne siden med ?family én gang, så husker brillene det. side.js bruker den samme merkelappen.
import { onFresh } from './friskt.js';

const LABEL = 'chimps.familie';

export const FAMILY = (() => {
  const asked = new URLSearchParams(location.search).has('family');
  try {
    if (asked) localStorage.setItem(LABEL, '1');
    return Boolean(localStorage.getItem(LABEL));
  } catch { return asked; }
})();

// Admin kan gå gjennom speilet i lobbyen. Åpne siden med ?admin én gang, så husker brillene det. Har du brukt datamaskinen der inne før, er du det alt.
// Merkelappen følger kontoen til nye briller, se flytting.js. Derfor kan ADMIN bli sann mens spillet står på.
const CHIEF = 'chimps.admin';
// Admin kan være hvem som helst, overalt, til bryteren bak speilet slås av. Da spiller du som alle andre. '0' er av.
const STAFF = 'chimps.stab';
export let ADMIN = false;
let on = false;
function read() {
  try {
    if (new URLSearchParams(location.search).has('admin') || (localStorage.getItem(CHIEF) === null && localStorage.getItem('chimps.owner') !== null)) localStorage.setItem(CHIEF, '1');
    ADMIN = Boolean(localStorage.getItem(CHIEF));
    on = ADMIN && localStorage.getItem(STAFF) !== '0';
  } catch { /* da er du ikke admin */ }
}
read();
onFresh(read);

export const staff = () => on;
export function setStaff(value) {
  on = ADMIN && value;
  try { localStorage.setItem(STAFF, on ? '1' : '0'); } catch { /* da gjelder det bare til du lukker spillet */ }
}

// Adressen til en tjeneste, eller '' hos alle andre. Da er tjenesten av, og ingenting sendes.
export const familyOnly = (address) => (FAMILY ? address : '');
