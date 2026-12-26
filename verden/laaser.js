// Hva som er låst i lobbyen til du har gjort noe i historien, og hva som skal til. Bare Be the monster er åpen fra begynnelsen.
// Vil man bytte en oppgave, er det linja i LOCKS som endres, og så kalles earn('nøkkel') der det skjer i spillet.
// Den som hadde spilt før låsene kom, beholder alt åpent. Når historien er fullført, er alt åpent for alle.
import { onFresh } from './friskt.js';
import { isNew, wasHome } from './lagret.js';
import { DUEL_NAME } from './lett.js';
import { tell } from './oppgaver.js';
import { TESTING } from './tester.js';

const STORE = `chimps.laaser${TESTING ? '.test' : ''}`;
const GUEST = 'chimps.gjest'; // et skilt i lobbyen lar gjester åpne alt. Det gjelder bare til siden lukkes

// name er det som står i beskjeden, og hint det som står på tavla. many er hvor mange ganger det må gjøres.
export const LOCKS = {
  gladiator: { name: 'Gladiator', hint: 'Block 10 hits in the arena', many: 10 },
  duell: { name: DUEL_NAME, hint: 'Gold hides in the ruined city' },
  overlev: { name: 'Build to survive', hint: 'Tree house: walls and a roof' },
  kokos: { name: 'Coconut throw', hint: 'Bonk every guard on the island' },
  ting: { name: 'Be a thing', hint: 'Clap twice at a window face' },
  uendelig: { name: 'Endless halls', hint: 'Some yellow walls are fake' },
  bossjakt: { name: 'Boss rush', hint: 'Beat a boss. Not a scratch' },
  ettliv: { name: 'One life', hint: 'Finish the story' },
  retro: { name: 'The TV games', hint: 'Look in the crooked houses' },
  jungel: { name: 'The jungle', hint: 'Finish the story' },
};

// Det som bare finnes hos noen som har spilt før. Leses før siden rekker å skrive noe selv.
const TRACES = ['chimps.hjemme', 'chimps.lagret', 'chimps.ettliv', 'chimps.intro-3', 'chimps.rekorder', 'chimps.toppliste', 'chimps.nuggets', 'chimps.poeng', 'martins-backrooms.gladiator'];

const lockOf = (key) => (['tennis', 'brawl'].includes(key) ? 'retro' : key); // spillene på TV-en deler lås
const get = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const words = (list) => (Array.isArray(list) ? list.filter((k) => Object.hasOwn(LOCKS, k)) : []);

let guest = false;
try { guest = sessionStorage.getItem(GUEST) === '1'; } catch { /* da spørres det på nytt */ }

let home = false;
const mine = { open: new Set(), all: false, counts: {} };
function load() {
  home = wasHome();
  let s = null;
  try { s = JSON.parse(get(STORE)); } catch { /* da begynner man med låsene på */ }
  if (s) Object.assign(mine, { open: new Set(words(s.open)), all: s.all === true, counts: Object.fromEntries(Object.entries(s.counts ?? {}).filter(([k, n]) => Object.hasOwn(LOCKS, k) && Number.isInteger(n) && n > 0)) });
  else if (TESTING) mine.all = true; // på testdager skal alt kunne prøves
  else { mine.all = TRACES.some((key) => get(key) !== null); save(); }
}
load();
onFresh(load);

function save() {
  try { localStorage.setItem(STORE, JSON.stringify({ open: [...mine.open], all: mine.all, counts: mine.counts })); } catch { /* da huskes det bare til siden lukkes */ }
}

// Har spilleren åpnet den selv? Det gjester åpner, teller ikke.
export const earned = (key) => !Object.hasOwn(LOCKS, key) || mine.all || mine.open.has(key) || home;
export const isOpen = (key) => guest || earned(lockOf(key));
export const anyLocked = () => Object.keys(LOCKS).some((key) => !isOpen(key));

// Har du ennå ikke vært lenger enn de gule gangene? Da er butikken, boka og lekene i lobbyen også stengt, se stengt.js.
// Gjelder ikke gjester, testdager eller den som hadde spilt før låsene kom.
export const firstVisit = () => isNew() && !guest && !mine.all;

// Porten til den store jungelen står i lobbyen fra begynnelsen, men er stengt til historien er fullført.
export const sealed = (portal) => portal.to === 'jungel' && !isOpen('jungel');

export function hintOf(key) {
  const { hint, many } = LOCKS[lockOf(key)];
  const n = mine.counts[key];
  return many && n ? `${hint}: ${n}` : hint;
}

// Kalles når du har gjort det som skal til, eller ett av slagene når det må gjøres flere ganger. Svarer ja når noe ble åpnet.
export function earn(key) {
  if (earned(key)) return false;
  const { name, many = 1 } = LOCKS[key];
  mine.counts[key] = (mine.counts[key] ?? 0) + 1;
  const done = mine.counts[key] >= many;
  if (done) { mine.open.add(key); tell(`Unlocked!\n${name}`, true); }
  save();
  return done;
}

// Du kom deg hjem. Da er det ingen låser igjen.
export function finished() {
  const news = Object.keys(LOCKS).some((key) => !earned(key));
  home = true;
  if (news) tell('Everything in the\nlobby is open!', true);
}

export function letGuestIn() {
  guest = true;
  try { sessionStorage.setItem(GUEST, '1'); } catch { /* da gjelder det til siden lastes på nytt */ }
}
