// Hva som er låst til du har spilt litt eller gjort noe i historien, og hva som skal til.
// Den store jungelen og alle modusene som er sluppet, er åpne fra start. Historien åpner ingen moduser. De som ikke er sluppet, står i slipp.js,
// og dem åpner verken spilletid, historien, gjesteknappen eller en venn i rommet. Bare familien, testdager og den som hadde spilt før låsene kom, har dem.
// after er så mange minutter du har spilt til sammen når den åpnes uansett.
// Vil man være rausere eller strengere, er det tallene som endres. Det som står i hint, åpner den med en gang, og da kalles earn('nøkkel') der det skjer i spillet.
// Den som hadde spilt før låsene kom, beholder alt åpent. Når historien er fullført, er alt som er sluppet, åpent.
import { FAMILY, staff } from './familie.js';
import { onFresh } from './friskt.js';
import { note, noted } from './funn.js';
import { isNew, wasHome } from './lagret.js';
import { DUEL_NAME } from './lett.js';
import { tell } from './oppgaver.js';
import { turnOf } from './slipp.js';
import { TESTING } from './tester.js';

const STORE = `chimps.laaser${TESTING ? '.test' : ''}`;
const GUEST = 'chimps.gjest'; // et skilt i lobbyen lar gjester åpne alt. Det gjelder bare til siden lukkes

const WRITES = 15;            // så mange sekunder er det mellom hver gang spilletiden huskes
const ALL = 'Open for everyone';

// name er det som står i beskjeden, og hint det som står på tavla. free er åpen for alle fra start.
export const LOCKS = {
  jungel: { name: 'The jungle', hint: ALL, free: true },
  duell: { name: DUEL_NAME, hint: ALL, free: true },
  overlev: { name: 'Build to survive', hint: ALL, free: true },
  kokos: { name: 'Coconut throw', hint: ALL, free: true },
  gladiator: { name: 'Gladiator', hint: ALL, free: true },
  sandbox: { name: 'Sandbox', hint: ALL, free: true },
  ting: { name: 'Be a statue', hint: ALL, free: true },
  uendelig: { name: 'Endless halls', hint: ALL, free: true },
  bossjakt: { name: 'Boss rush', hint: ALL, free: true },
  retro: { name: 'The TV games', hint: 'Look in the crooked houses', after: 120 },
  garderobe: { name: 'The wardrobe', hint: 'Meet 3 new faces', after: 45 }, // se MEETS i figurer.js og garderobeport.js
  krone: { name: 'The top of the jungle', hint: 'Finish the story' }, // bålene, trommene og alt det andre der oppe er premien for historien
};

const TIMED = Object.keys(LOCKS).filter((key) => LOCKS[key].after);

// Vanskelige ting i historien som gir et merke i samleboka. many er hvor mange ganger det må gjøres, og icon er bildet.
export const FEATS = {
  blokk: { name: 'Iron arms', hint: 'Arena: block 10 hits with the sword', many: 10, icon: 'utstyr-sverd' },
  vakter: { name: 'Bonk master', hint: 'Bonk every guard on the island', icon: 'monster-vakt' },
  fest: { name: 'Party ape', hint: 'Jungle: help twelve village apes and join the party', icon: 'hatt-party' },
};

// Det som bare finnes hos noen som har spilt før. Leses før siden rekker å skrive noe selv.
const TRACES = ['chimps.hjemme', 'chimps.lagret', 'chimps.ettliv', 'chimps.intro-3', 'chimps.rekorder', 'chimps.toppliste', 'chimps.nuggets', 'chimps.poeng', 'apeduction.gladiator'];

const lockOf = (key) => (['tennis', 'brawl'].includes(key) ? 'retro' : key); // spillene på TV-en deler lås
const get = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const words = (list) => (Array.isArray(list) ? list.filter((k) => Object.hasOwn(LOCKS, k)) : []);

let guest = false;
let crew = false; // du er i et rom med familien
try { guest = sessionStorage.getItem(GUEST) === '1'; } catch { /* da spørres det på nytt */ }

let home = false;
const joined = new Set(); // det vennene i rommet ditt spiller. Det er åpent til siden lukkes
const mine = { open: new Set(), all: false, counts: {}, time: 0 };
function load() {
  home = wasHome();
  let s = null;
  try { s = JSON.parse(get(STORE)); } catch { /* da begynner man med låsene på */ }
  if (s) Object.assign(mine, { open: new Set(words(s.open)), all: s.all === true, time: s.time > 0 ? s.time : 0, counts: Object.fromEntries(Object.entries(s.counts ?? {}).filter(([k, n]) => Object.hasOwn(FEATS, k) && Number.isInteger(n) && n > 0)) });
  else if (TESTING) mine.all = true; // på testdager skal alt kunne prøves
  else { mine.all = TRACES.some((key) => get(key) !== null); save(); }
}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify({ open: [...mine.open], all: mine.all, counts: mine.counts, time: Math.round(mine.time) })); } catch { /* da huskes det bare til siden lukkes */ }
}

// Er den laget, men ikke sluppet ennå?
export const unreleased = (key) => turnOf(lockOf(key)) > 0 && !(TESTING || FAMILY || crew || mine.all || staff());
// Det som står i en tekst om noe som ikke er sluppet. Er alt i den sluppet, eller finnes det en annen vei, blir det ingenting.
export const waitsFor = (text) => { const key = !text.includes(' or ') && Object.keys(LOCKS).find((k) => text.includes(LOCKS[k].name) && unreleased(k)); return key ? `${LOCKS[key].name} is coming ${turnOf(key) > 1 ? 'later' : 'next'}` : ''; };

// Har spilleren åpnet den selv? Det gjester åpner, teller ikke.
export const earned = (key) => !Object.hasOwn(LOCKS, key) || (!unreleased(key) && (LOCKS[key].free || mine.all || mine.open.has(key) || home));
export const isOpen = (key) => !unreleased(key) && (crew || guest || joined.has(key) || (key === 'garderobe' && staff()) || earned(lockOf(key)));
export const anyLocked = () => Object.keys(LOCKS).some((key) => !unreleased(key) && !isOpen(key));

// Har du begynt på historien og ikke vært lenger enn de gule gangene? Ingenting i lobbyen er stengt av det, men porten til historien lyser svakt til Mango viser deg den,
// vennene er ikke der, og gjesteknappen er borte.
// Gjelder ikke gjester, testdager eller den som hadde spilt før låsene kom.
export const firstVisit = () => isNew() && !guest && !crew && !mine.all;

// Portalene i hallen har samme lås som modusen de fører til. Fører den til flere, er den åpen når en av dem er det.
export const sealed = (portal) => (portal.to === 'jungel' || Boolean(portal.gate)) && ![portal.to, ...(portal.also ?? [])].some(isOpen);

export const hintOf = (key) => (unreleased(key) ? (turnOf(key) > 1 ? 'Coming later' : 'Coming next') : LOCKS[lockOf(key)].hint);

// Kom det i gave? Da står det NEW på tavla til du har prøvd det.
export const isGift = (key) => Boolean(LOCKS[key]?.after) && !mine.all && mine.open.has(key);

// Kalles når du har gjort det som skal til. Svarer ja når noe ble åpnet.
export function earn(key) {
  if (earned(key) || unreleased(key)) return false;
  mine.open.add(key);
  tell(`Unlocked!\n${LOCKS[key].name}`, true);
  save();
  return true;
}

function give(keys) {
  const news = keys.filter((key) => !earned(key));
  if (!news.length) return;
  for (const key of news) mine.open.add(key);
  tell(`Unlocked!\n${news.map((key) => LOCKS[key].name).join('\n')}`, true);
  save();
}

// Teller spilletiden, så det kommer noe nytt også når man bare leker. Kalles i hvert bilde.
export function played(delta) {
  if (TIMED.every(earned)) return;
  const before = mine.time;
  mine.time += delta;
  const ripe = TIMED.filter((key) => mine.time >= LOCKS[key].after * 60 && !earned(key));
  if (ripe.length) give(ripe);
  else if (Math.floor(mine.time / WRITES) > Math.floor(before / WRITES)) save();
}

// Du klarte noe i FEATS, eller et av slagene når det må gjøres flere ganger.
export function feat(key) {
  const { name, many = 1 } = FEATS[key];
  if (noted(`merke-${key}`)) return;
  mine.counts[key] = (mine.counts[key] ?? 0) + 1;
  if (mine.counts[key] >= many) { note(`merke-${key}`); tell(`New badge in the book!\n${name}`, true); }
  save();
}

// En venn i rommet ditt er på dette kartet. Er det en låst modus, kan du bli med.
export function joinIn(key) {
  if (Object.hasOwn(LOCKS, key)) joined.add(key);
}

// Familien er i et rom sammen. Da er alt åpent for alle der, også om noen kom inn med den vanlige lenken. Det gjelder til siden lukkes.
export function allIn() { crew = true; }

// Du kom deg hjem. Da er det ingen låser igjen.
export function finished() {
  const news = Object.keys(LOCKS).some((key) => !unreleased(key) && !earned(key));
  home = true;
  if (news) tell('The top of the jungle\nis open!', true);
}

export function letGuestIn() {
  guest = true;
  try { sessionStorage.setItem(GUEST, '1'); } catch { /* da gjelder det til siden lastes på nytt */ }
}

// Til slutt, for den bruker det som står over.
load();
onFresh(load);
