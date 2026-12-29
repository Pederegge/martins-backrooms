// Hva som er låst til du har spilt litt eller gjort noe i historien, og hva som skal til.
// Fra start er den store jungelen, Be the monster og Gun Ape PvP åpne, så man kan leke med venner med en gang. Resten kommer litt etter litt.
// after er så mange minutter du har spilt til sammen når den åpnes uansett. De med first åpnes også når den første banen i historien er klart.
// Vil man være rausere eller strengere, er det tallene som endres. Det som står i hint, åpner den med en gang, og da kalles earn('nøkkel') der det skjer i spillet.
// Den som hadde spilt før låsene kom, beholder alt åpent. Når historien er fullført, er alt åpent for alle.
import { staff } from './familie.js';
import { onFresh } from './friskt.js';
import { note, noted } from './funn.js';
import { isFresh, isNew, wasHome } from './lagret.js';
import { DUEL_NAME } from './lett.js';
import { tell } from './oppgaver.js';
import { TESTING } from './tester.js';

const STORE = `chimps.laaser${TESTING ? '.test' : ''}`;
const GUEST = 'chimps.gjest'; // et skilt i lobbyen lar gjester åpne alt. Det gjelder bare til siden lukkes

const WRITES = 15;            // så mange sekunder er det mellom hver gang spilletiden huskes
const SOON = 'Play for 15 minutes';
const FIRST = 'Story: escape the halls';

// name er det som står i beskjeden, og hint det som står på tavla. free er åpen for alle fra start.
export const LOCKS = {
  jungel: { name: 'The jungle', hint: 'Open for everyone', free: true },
  duell: { name: DUEL_NAME, hint: 'Open for everyone', free: true },
  overlev: { name: 'Build to survive', hint: SOON, first: true, after: 15 },
  kokos: { name: 'Coconut throw', hint: SOON, first: true, after: 15 },
  gladiator: { name: 'Gladiator', hint: FIRST, first: true, after: 30 },
  sandbox: { name: 'Sandbox', hint: FIRST, first: true, after: 30 },
  ting: { name: 'Be a thing', hint: "Find Pip's glasses by the crooked houses", after: 120 },
  uendelig: { name: 'Endless halls', hint: 'Some yellow walls are fake', after: 120 },
  bossjakt: { name: 'Boss rush', hint: 'Beat a boss. Not a scratch', after: 120 },
  retro: { name: 'The TV games', hint: 'Look in the crooked houses', after: 120 },
  garderobe: { name: 'The wardrobe', hint: 'Meet 3 new faces', after: 45 }, // se MEETS i figurer.js og garderobeport.js
  krone: { name: 'The top of the jungle', hint: 'Finish the story' }, // bålene, trommene og alt det andre der oppe er premien for historien
};

const GIFT = Object.keys(LOCKS).filter((key) => LOCKS[key].first);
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
  if (!isFresh()) gift(true); // var forbi den første banen før gaven fantes
}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify({ open: [...mine.open], all: mine.all, counts: mine.counts, time: Math.round(mine.time) })); } catch { /* da huskes det bare til siden lukkes */ }
}

// Har spilleren åpnet den selv? Det gjester åpner, teller ikke.
export const earned = (key) => !Object.hasOwn(LOCKS, key) || LOCKS[key].free || mine.all || mine.open.has(key) || home;
export const isOpen = (key) => guest || joined.has(key) || (key === 'garderobe' && staff()) || earned(lockOf(key));
export const anyLocked = () => Object.keys(LOCKS).some((key) => !isOpen(key));

// Har du ennå ikke vært lenger enn de gule gangene? Da er butikken, boka og lekene i lobbyen også stengt, se stengt.js.
// Gjelder ikke gjester, testdager eller den som hadde spilt før låsene kom.
export const firstVisit = () => isNew() && !guest && !mine.all;

// Portalene i hallen har samme lås som modusen de fører til.
export const sealed = (portal) => (portal.to === 'jungel' || Boolean(portal.gate)) && !isOpen(portal.to);

export const hintOf = (key) => LOCKS[lockOf(key)].hint;

// Kom det i gave? Da står det NEW på tavla til du har prøvd det.
export const isGift = (key) => Boolean(LOCKS[key]?.after) && !mine.all && mine.open.has(key);

// Kalles når du har gjort det som skal til. Svarer ja når noe ble åpnet.
export function earn(key) {
  if (earned(key)) return false;
  mine.open.add(key);
  tell(`Unlocked!\n${LOCKS[key].name}`, true);
  save();
  return true;
}

// Premien for den første banen. Kalles når du er kommet videre i historien, og gjør ingenting neste gang.
// quiet er uten beskjed, for når siden åpnes, er ikke beskjedene klare.
export function gift(quiet = false) { give(GIFT, quiet); }

function give(keys, quiet = false) {
  const news = keys.filter((key) => !earned(key));
  if (!news.length) return;
  for (const key of news) mine.open.add(key);
  if (!quiet) tell(news.length > 1 ? `${news.length} new games\nin the lobby!` : `Unlocked!\n${LOCKS[news[0]].name}`, true);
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
export function allIn() { guest = true; }

// Du kom deg hjem. Da er det ingen låser igjen.
export function finished() {
  const news = Object.keys(LOCKS).some((key) => !earned(key));
  home = true;
  if (news) tell('Everything is open!\nEven the top of the jungle.', true);
}

export function letGuestIn() {
  guest = true;
  try { sessionStorage.setItem(GUEST, '1'); } catch { /* da gjelder det til siden lastes på nytt */ }
}

// Til slutt, for den bruker det som står over.
load();
onFresh(load);
