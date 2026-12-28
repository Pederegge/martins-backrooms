// Rekka i Be the monster: ett monster om gangen er det neste, og det låses opp med en liten oppgave mens du spiller.
// Oppgavene går helst innom et monster du nettopp har fått, så du får prøvd det det kan. De seks første går på omtrent en omgang hver, så det kommer noe nytt med en gang. Resten tar to til tre.
// Monstre du har møtt andre steder i spillet, hoppes over, og de gamle måtene å låse opp på virker som før.
// Vil man bytte på rekkefølgen eller gjøre noe lettere, er det bare LADDER som endres. Modusen kaller did() når noe skjer, og viser goal().
import { met, meet, onChange } from './figurer.js';
import { onFresh } from './friskt.js';
import { MONSTERS, nameOf } from './slagene.js';
import { TESTING } from './tester.js';

const STORE = `chimps.monsterrekke${TESTING ? '.test' : ''}`;

// kind er monsteret du får, need hvor mange ganger, og on det som må skje. as er monsteret du må være, og round betyr at alt må skje i samme runde.
// tatt: du tok en ape. via er evnen du brukte, stuck at den satt i nettet, cloth at den gjemte seg bak et forheng, og early at det var i de første sekundene.
// traff: evnen din traff en ape. gjemt: sekunder bak et forheng. trygg: du klarte en hel runde. alle: dere tok alle da du var monster. vant: du vant omgangen.
const LADDER = [
  { kind: 'kryper', on: 'tatt', need: 2, words: 'Catch 2 apes' },
  { kind: 'edderkoppboss', on: 'gjemt', need: 20, words: 'Hide behind curtains for 20 seconds' },
  { kind: 'sag', on: 'tatt', need: 2, as: 'edderkoppboss', stuck: true, words: 'Catch 2 apes in your web' },
  { kind: 'hornet', on: 'tatt', need: 2, cloth: true, words: 'Catch 2 apes behind curtains' },
  { kind: 'sagmann', on: 'tatt', need: 3, as: 'sag', via: 'sag', words: 'Catch 3 apes with the chainsaw' },
  { kind: 'spytter', on: 'trygg', need: 1, words: 'Hide a whole round' },
  { kind: 'kriger', on: 'traff', need: 6, as: 'spytter', via: 'skudd', words: 'Hit 6 apes with acid' },
  { kind: 'skjold', on: 'tatt', need: 10, words: 'Catch 10 apes' },
  { kind: 'golemboss', on: 'tatt', need: 3, early: true, words: 'Catch 3 apes in the first 20 seconds' },
  { kind: 'bamseboss', on: 'traff', need: 6, as: 'golemboss', via: 'kast', words: 'Hit 6 apes with lava balls' },
  { kind: 'mutant', on: 'tatt', need: 5, as: 'bamseboss', via: 'klem', words: 'Hug 5 apes' },
  { kind: 'flaggermusboss', on: 'gjemt', need: 150, words: 'Hide behind curtains for 150 seconds' },
  { kind: 'kjempe', on: 'tatt', need: 3, round: true, words: 'Catch 3 apes in one round' },
  { kind: 'vakt', on: 'traff', need: 7, as: 'kjempe', via: 'kast', words: 'Hit 7 apes with boulders' },
  { kind: 'bamsejeger', on: 'alle', need: 2, words: 'Catch everyone in 2 rounds' },
  { kind: 'krabbeboss', on: 'tatt', need: 8, cloth: true, words: 'Catch 8 apes behind curtains' },
  { kind: 'bukkboss', on: 'traff', need: 9, as: 'krabbeboss', via: 'skudd', words: 'Hit 9 apes with bubbles' },
  { kind: 'ormboss', on: 'tatt', need: 7, as: 'bukkboss', via: 'storm', words: 'Ram 7 apes' },
  { kind: 'romboss', on: 'trygg', need: 4, words: 'Hide 4 whole rounds' },
  { kind: 'titan', on: 'traff', need: 9, as: 'romboss', via: 'skudd', words: 'Zap 9 apes with lightning' },
  { kind: 'sagboss', on: 'vant', need: 2, words: 'Win 2 games' },
  { kind: 'skjoldboss', on: 'tatt', need: 9, as: 'sagboss', via: 'sag', words: 'Catch 9 apes with the chainsaws' },
  { kind: 'mutantboss', on: 'tatt', need: 7, as: 'skjoldboss', via: 'storm', words: 'Bash 7 apes' },
  { kind: 'kjempeboss', on: 'tatt', need: 20, words: 'Catch 20 apes' },
];
const RULES = ['as', 'via', 'stuck', 'cloth', 'early'];

// Slik står de på tavla: de du begynner med først, og så i den rekkefølgen du får dem.
const place = ([kind]) => LADDER.findIndex((g) => g.kind === kind);
export const ORDER = [...MONSTERS].sort((a, b) => place(a) - place(b));

let mine = null; // { kind: monsteret du holder på med, done: hvor langt du er kommet }
function read() {
  if (mine) return mine;
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* da begynner målet på nytt */ }
  mine = { kind: s?.kind ?? null, done: Number.isFinite(s?.done) ? s.done : 0 };
  return mine;
}
function keep() { try { localStorage.setItem(STORE, JSON.stringify(mine)); } catch { /* da huskes det til spillet lukkes */ } }

let next; // det neste målet. Det regnes ut på nytt når noe er låst opp
onChange(() => { next = undefined; });
onFresh(() => { mine = null; next = undefined; });

// Det neste målet som { kind, name, words, as, need, done }, eller null når alle er åpne.
export function goal() {
  next ??= LADDER.find((g) => !met(g.kind)) ?? null;
  if (!next) return null;
  if (read().kind !== next.kind) Object.assign(mine, { kind: next.kind, done: 0 });
  return { ...next, name: nameOf(next.kind), done: Math.floor(mine.done) };
}

export const unlocked = () => MONSTERS.filter(([kind]) => met(kind)).length;

// Noe skjedde. Svarer null når det ikke gjaldt målet, ellers målet slik det er nå, med open når monsteret ble låst opp.
export function did(on, facts = {}, much = 1) {
  const g = goal();
  if (!g || g.on !== on || RULES.some((k) => g[k] !== undefined && g[k] !== facts[k])) return null;
  mine.done = Math.min(g.need, mine.done + much);
  const open = mine.done >= g.need;
  if (open) meet(g.kind);
  if (open || Math.floor(mine.done) !== g.done) keep();
  return { ...g, done: Math.floor(mine.done), open, moved: Math.floor(mine.done) !== g.done };
}

// En ny runde begynner. Det som må klares i én runde, begynner på nytt.
export function begin() {
  if (!goal()?.round || !mine.done) return;
  mine.done = 0;
  keep();
}
