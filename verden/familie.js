// Det som ligger på nettet, kontoene og rommene, er bare for familien til alder og samtykke er løst.
// Åpne siden med ?family én gang, så husker brillene det. side.js bruker den samme merkelappen.
const LABEL = 'chimps.familie';

export const FAMILY = (() => {
  const asked = new URLSearchParams(location.search).has('family');
  try {
    if (asked) localStorage.setItem(LABEL, '1');
    return Boolean(localStorage.getItem(LABEL));
  } catch { return asked; }
})();

// Admin kan gå gjennom speilet i lobbyen. Åpne siden med ?admin én gang, så husker brillene det. Har du brukt datamaskinen der inne før, er du det alt.
const CHIEF = 'chimps.admin';
export const ADMIN = (() => {
  try {
    if (new URLSearchParams(location.search).has('admin')) localStorage.setItem(CHIEF, '1');
    return Boolean(localStorage.getItem(CHIEF) ?? localStorage.getItem('chimps.owner'));
  } catch { return false; }
})();

// Admin spiller som alle andre til bryteren bak speilet er på. Da er alle figurene åpne, og de følger med overalt.
const STAFF = 'chimps.stab';
let on = false;
try { on = ADMIN && localStorage.getItem(STAFF) === '1'; } catch { /* da er den av */ }
export const staff = () => on;
export function setStaff(value) {
  on = ADMIN && value;
  try { if (on) localStorage.setItem(STAFF, '1'); else localStorage.removeItem(STAFF); } catch { /* da gjelder det bare til du lukker spillet */ }
}

// Adressen til en tjeneste, eller '' hos alle andre. Da er tjenesten av, og ingenting sendes.
export const familyOnly = (address) => (FAMILY ? address : '');
