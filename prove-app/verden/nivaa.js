// Vanskelighetsgraden. Den er felles for hele spillet: historien, modusene, startmenyen, pausemenyen og portalene leser og endrer den samme.
// Medium er spillet slik tallene står i lett.js. De andre gradene er ganget ut fra det, og alt som skiller dem, står i LEVELS.
// Hvor mye poeng de gir, står i satser.js, for det må tjenesten på nettet også vite. Fila henter ingenting fra resten av spillet.
const STORE = 'chimps.nivaa';
const USUAL = 'medium';

// fierce er hvor raske, våkne og utholdende de som jager er. tough er slagene de tåler, pause tiden mellom angrepene og warning varselet før hvert slag.
// more er hvor mange flere som kan angripe samtidig i kampene. lives er liv mer eller mindre. clock er farten på klokka, og breath farten på lufta under vann.
// seen er hvor fort vaktene oppdager deg, aim hvor godt de andre apene sikter og leter, og help hvor mye du får hjelp til å treffe.
export const LEVELS = [
  { id: 'easy', name: 'EASY', about: 'Slow monsters, more lives', fierce: 0.82, tough: 0.75, pause: 1.4, warning: 1.2, more: 0, lives: 2, clock: 0.8, breath: 0.75, seen: 0.7, aim: 0.75, help: 1.3 },
  { id: 'medium', name: 'MEDIUM', about: 'A good fight', fierce: 1, tough: 1, pause: 1, warning: 1, more: 0, lives: 0, clock: 1, breath: 1, seen: 1, aim: 1, help: 1 },
  { id: 'hard', name: 'HARD', about: 'Fast, strong and sneaky', fierce: 1.12, tough: 1.2, pause: 0.8, warning: 0.92, more: 0, lives: -1, clock: 1.05, breath: 1.15, seen: 1.2, aim: 1.2, help: 0.75 },
  { id: 'legend', name: 'LEGEND', about: 'Only for the bravest apes', fierce: 1.25, tough: 1.45, pause: 0.62, warning: 0.84, more: 1, lives: -2, clock: 1.1, breath: 1.3, seen: 1.4, aim: 1.4, help: 0.5 },
];

const rank = (id) => LEVELS.findIndex((l) => l.id === id);
const stored = () => { try { return localStorage.getItem(STORE); } catch { return null; } };

let now = rank(stored()) < 0 ? null : stored();
let shared = null; // graden til vennen som startet runden dere er i, se lagferd.js
let lowest = null; // den letteste graden siden runden begynte
const listeners = [];

// Id-en til graden som gjelder.
export const level = () => shared ?? now ?? USUAL;
export const isLevel = (id) => rank(id) >= 0;

// Alt om den, som en linje i LEVELS.
export const rules = () => LEVELS[rank(level())];

// Bytter graden og husker den.
export function setLevel(id) {
  if (rank(id) < 0) return;
  const before = rules();
  shared = null;
  keep(id);
  if (id === before.id) return;
  if (rank(id) < rank(lowest ?? before.id)) lowest = id;
  for (const f of listeners) f(rules(), before);
}

// Graden dere spiller på sammen. Den lagres ikke. Uten id er det din egen igjen.
export function shareLevel(id) {
  const before = rules();
  shared = id ?? null;
  if (rules().id !== before.id) for (const f of listeners) f(rules(), before);
}

function keep(id) {
  now = id;
  try { localStorage.setItem(STORE, id); } catch { /* da gjelder den til siden lukkes */ }
}

// Kalles med den nye og den gamle når noen bytter.
export function onLevel(f) { listeners.push(f); }

// En ny runde eller bane begynner.
export function begins() { lowest = level(); }

// Graden runden gir poeng for. Bytter du underveis, er det den letteste som teller, så ingen kan sette den opp rett før slutten.
export const earnedLevel = () => lowest ?? level();

// Så mange liv du begynner med der det vanlige er usual.
export const livesOf = (usual) => Math.max(1, usual + rules().lives);
