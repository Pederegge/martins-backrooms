// Hva alt er verdt i poeng, dagens utfordring, og navnene på topplista. Brukes både av spillet og av tjenesten i tjeneste/, så de alltid regner likt.
// Fila må derfor klare seg uten resten av spillet: ingen skjerm og ingen lagring, og ingen andre filer enn slipp.js.
import { turnOf } from './slipp.js';

export const MOST = 40;          // det meste én runde i en modus gir på letteste grad, uten fiendene
// Så mye mer gir hver vanskelighetsgrad, se nivaa.js. De som ikke har fiender som blir vanskeligere, står i PLAIN og gir det samme uansett.
export const EFFORT = { easy: 1, medium: 1.25, hard: 1.5, legend: 2 };
const PLAIN = ['tennis', 'brawl', 'frukt', 'klatre', 'loype', 'loype2'];
export const MACHINE = { keys: ['frukt', 'klatre'], most: 60 }; // spillemaskinen i lobbyen gir ikke mer enn dette på en dag
const OTHER = 8;                 // for en runde i en modus som ikke har fått sin egen linje i ROUNDS

// Småting. Den som henter en ting, får dette hver gang.
// lek er noe man gjør i jungelen eller Sandbox, én gang om dagen for hver ting, se play() i oppgaver.js. bok er noe nytt i samleboka, og pokal er en ny pokal.
// gull er en pokal i gull. felles er en full kurv sammen med vennene, se felleskurv.js.
// skift er en runde i en annen modus enn de to du spilte sist, så det lønner seg å variere. Den følger ikke klokka, så ingen mister noe på å ta pause.
export const EXTRAS = { nugget: 10, banan: 5, kurv: 1, sted: 50, igjen: 10, hjem: 60, dagens: 30, nivaa: 1, lek: 5, bok: 10, pokal: 40, skift: 10, gull: 100, felles: 30 };

// Oppgavene. Hver liste gås gjennom ovenfra og ned, så de blir vanskeligere. Vil man ha andre oppgaver, er det bare å bytte linjene her.
// on er det som teller, goal hvor mye som skal til, og best betyr at alt må skje i én runde. Er lista ferdig, kommer de med again på nytt.
// Å gå og hoppe gir ingenting, for det er ingen kunst (Peder 28.12.2026).
// Det som kan telles: fiende, bok, skift, opp, kurv, klem, stup, lek, nugget, banan, sanket, bygd, sted, hjem, leder, og det som er i ROUNDS.
export const LISTS = {
  move: [
    { id: 'kurv1', text: 'Score 3 baskets', on: 'kurv', goal: 3, points: 20 },
    { id: 'opp1', text: 'Climb 10 metres up', on: 'opp', goal: 10, points: 20 },
    { id: 'stup1', text: 'Jungle: dive from high up', on: 'stup', goal: 1, points: 20 },
    { id: 'lek3', text: 'Jungle: try 3 fun things', on: 'lek', goal: 3, points: 25 },
    { id: 'kurv2', text: 'Score 15 baskets', on: 'kurv', goal: 15, points: 35, again: true },
    { id: 'opp2', text: 'Climb 50 metres up', on: 'opp', goal: 50, points: 40, again: true },
    { id: 'lek10', text: 'Jungle: try 10 fun things', on: 'lek', goal: 10, points: 40, again: true },
    { id: 'stup5', text: 'Jungle: dive 5 times', on: 'stup', goal: 5, points: 30, again: true },
  ],
  play: [
    { id: 'kokos1', text: 'Hit 5 coconut targets', on: 'treff', goal: 5, points: 20 },
    { id: 'bolge2', text: 'Gladiator: reach wave 2', on: 'bolge', goal: 2, best: true, points: 20 },
    { id: 'dunk3', text: 'Gun Ape: bonk 3 apes', on: 'dunk', goal: 3, points: 20 },
    { id: 'tatt1', text: 'Be the monster: catch 3', on: 'tatt', goal: 3, points: 25 },
    { id: 'skift3', text: 'Switch games 3 times', on: 'skift', goal: 3, points: 30 },
    { id: 'tv1', text: 'Score in a TV game', on: 'tv', goal: 1, points: 20 },
    { id: 'ting1', text: 'Play Be a statue', on: 'ting', goal: 1, points: 20 },
    { id: 'lop1', text: 'Jungle: finish a tree race', on: 'lop', goal: 1, points: 25 },
    { id: 'boss1', text: 'Boss rush: beat 1 boss', on: 'boss', goal: 1, points: 30 },
    { id: 'etasje3', text: 'Endless halls: floor 3', on: 'etasje', goal: 3, best: true, points: 30 },
    { id: 'natt2', text: 'Be the monster: hide 2 rounds', on: 'natt', goal: 2, points: 30 },
    { id: 'overlev2', text: 'Build to survive: 3 waves', on: 'overlevd', goal: 3, best: true, points: 40 },
    { id: 'fiende25', text: 'Beat 25 monsters', on: 'fiende', goal: 25, points: 30 },
    { id: 'bolge5', text: 'Gladiator: reach wave 5', on: 'bolge', goal: 5, best: true, points: 50 },
    { id: 'leder', text: 'Take the lead in a game', on: 'leder', goal: 1, points: 40 },
    { id: 'dunk25', text: 'Gun Ape: bonk 25 apes', on: 'dunk', goal: 25, points: 50, again: true },
    { id: 'lop5', text: 'Jungle: finish 5 tree races', on: 'lop', goal: 5, points: 40, again: true },
    { id: 'overlev5', text: 'Build to survive: 5 waves', on: 'overlevd', goal: 5, best: true, points: 70, again: true },
    { id: 'skift10', text: 'Switch games 10 times', on: 'skift', goal: 10, points: 60, again: true },
    { id: 'fiende100', text: 'Beat 100 monsters', on: 'fiende', goal: 100, points: 70, again: true },
    { id: 'kokos2', text: 'Hit 60 coconut targets', on: 'treff', goal: 60, points: 50, again: true },
    { id: 'boss5', text: 'Boss rush: beat 5 bosses', on: 'boss', goal: 5, points: 60, again: true },
    { id: 'etasje6', text: 'Endless halls: floor 6', on: 'etasje', goal: 6, best: true, points: 70 },
    { id: 'bolge10', text: 'Gladiator: reach wave 10', on: 'bolge', goal: 10, best: true, points: 120, again: true },
    { id: 'tatt2', text: 'Be the monster: catch 25', on: 'tatt', goal: 25, points: 70, again: true },
  ],
  find: [
    { id: 'klem1', text: 'Get a hug from an ape', on: 'klem', goal: 1, points: 15 },
    { id: 'nugget1', text: 'Find a gold nugget', on: 'nugget', goal: 1, points: 20 },
    { id: 'sted1', text: 'Story: reach a new place', on: 'sted', goal: 1, points: 25 },
    { id: 'sank1', text: 'Jungle: gather 20 materials', on: 'sanket', goal: 20, points: 20 },
    { id: 'bygg1', text: 'Jungle: build 10 parts', on: 'bygd', goal: 10, points: 20 },
    { id: 'banan1', text: 'Jungle: find a gold coconut', on: 'banan', goal: 1, points: 20 },
    { id: 'bok5', text: 'Book: find 5 new things', on: 'bok', goal: 5, points: 30 },
    { id: 'nugget3', text: 'Find 3 gold nuggets', on: 'nugget', goal: 3, points: 40 },
    { id: 'sted3', text: 'Story: reach 3 new places', on: 'sted', goal: 3, points: 60 },
    { id: 'banan4', text: 'Jungle: find 4 gold coconuts', on: 'banan', goal: 4, points: 50 },
    { id: 'hjem', text: 'Story: get back home', on: 'hjem', goal: 1, points: 150, again: true },
    { id: 'bygg2', text: 'Jungle: build 60 parts', on: 'bygd', goal: 60, points: 50, again: true },
    { id: 'bok20', text: 'Book: find 20 new things', on: 'bok', goal: 20, points: 80 },
    { id: 'nugget5', text: 'Find 5 gold nuggets', on: 'nugget', goal: 5, points: 80 },
    { id: 'klem2', text: 'Get 5 hugs from the apes', on: 'klem', goal: 5, points: 25, again: true },
  ],
};
export const KINDS = Object.keys(LISTS);

// Hva en runde i hver modus teller som, og hva den gir i poeng uansett oppgave.
export const ROUNDS = {
  gladiator: (r) => ({ counts: { bolge: r.wave }, points: 2 + 3 * (r.wave - 1) }),
  bossjakt: (r) => ({ counts: { boss: r.beaten }, points: 5 * r.beaten }),
  duell: (r) => ({ counts: { dunk: r.bonks }, points: 4 + (r.score ?? 0) }),
  kokos: (r) => ({ counts: { treff: r.hits }, points: 3 + Math.round((r.hits ?? 0) / 2) }),
  mester: (r) => ({ counts: { treff: r.hits }, points: 5 + Math.round((r.hits ?? 0) / 2) }),
  tennis: (r) => ({ counts: { tv: 1 }, points: 3 + 4 * (r.wins ?? 0) }),
  brawl: (r) => ({ counts: { tv: 1 }, points: 3 + 4 * (r.wins ?? 0) }),
  frukt: (r) => ({ counts: { tv: 1 }, points: r.best ? 15 : 5 }),
  klatre: (r) => ({ counts: { tv: 1 }, points: r.best ? 15 : 5 }),
  ting: () => ({ counts: { ting: 1 }, points: 8 }),
  monsteret: (r) => ({ counts: { tatt: r.caught, natt: r.safe }, points: 2 + (r.score ?? 0) / 8 }),
  romning: (r) => ({ counts: { tatt: r.caught }, points: 3 + (r.score ?? 0) / 8 }),
  uendelig: (r) => ({ counts: { etasje: r.floor }, points: 4 * (r.floor - 1) + (r.score ?? 0) / 25 }),
  overlev: (r) => ({ counts: { overlevd: r.night }, points: 3 + 4 * r.night }),
  loype: () => ({ counts: { lop: 1 }, points: 8 }),
  loype2: () => ({ counts: { lop: 1 }, points: 16 }),
  ettliv: (r) => (r.time ? { counts: { levende: 1 }, points: MOST } : { counts: {}, points: 5 * (r.place ?? 0) }),
};

// Hva en runde gir. Svarer med det som telles i oppgavene, og poengene.
export function scoreOf(key, row) {
  const { counts, points } = ROUNDS[key]?.(row) ?? { counts: {}, points: OTHER };
  const effort = PLAIN.includes(key) || !Object.hasOwn(EFFORT, row?.level ?? '') ? 1 : EFFORT[row.level];
  return { counts, points: Math.round(Math.min(MOST, Math.max(1, Math.round(points > 0 ? points : 1))) * effort) };
}

// Hva en fiende er verdt. health er slagene den tåler, og alt over ti er en boss. De største, som titanen, har ikke health på samme måte.
export const HUGE = 25;
export function worth({ health = 1, size = 1, shield = 0 } = {}) {
  if (health >= 10) return Math.min(HUGE, Math.round(5 + health / 4));
  return Math.max(1, Math.round(((health + shield) * size) / 2));
}

// --- Uka og dagen. Alle følger samme klokke, så lista bytter samtidig overalt. ---

const DAY = 864e5;
export const dayOf = (now = Date.now()) => Math.floor(now / DAY);
export const weekOf = (now = Date.now()) => Math.floor((dayOf(now) + 3) / 7);           // mandag til søndag
export const weekLeft = (now = Date.now()) => ((weekOf(now) + 1) * 7 - 3) * DAY - now;  // millisekunder

// Dagens utfordring er lik for alle. score gjør en runde om til ett tall, der mest er best, og top er mer enn noen kan få.
export const DAILY = [
  { key: 'kokos', name: 'Coconut throw', score: (r) => r.score, unit: 'points', top: 12000 },
  { key: 'gladiator', name: 'Gladiator', score: (r) => r.felled, unit: 'beaten', top: 900 },
  { key: 'tennis', name: 'Treetop Tennis', score: (r) => r.score, unit: 'points', top: 3000 },
  { key: 'monsteret', name: 'Be the monster', score: (r) => r.score, unit: 'points', top: 600 },
  { key: 'bossjakt', name: 'Boss rush', score: (r) => r.beaten, unit: 'bosses', top: 13 },
  { key: 'brawl', name: 'Alley Apes', score: (r) => r.score, unit: 'points', top: 100000 },
  { key: 'uendelig', name: 'Endless halls', score: (r) => r.score, unit: 'points', top: 20000 },
];
// Det som ikke er sluppet, blir ikke dagens utfordring for noen.
// Gladiator er åpen, men blir ikke dagens utfordring før tjenesten er lagt ut på nytt med den. Ellers regner spillet og tjenesten ulikt.
const NOT_YET = ['gladiator'];
const OUT = DAILY.filter((d) => !turnOf(d.key) && !NOT_YET.includes(d.key));
export const dailyOf = (day = dayOf()) => OUT[((day % OUT.length) + OUT.length) % OUT.length];

// --- Navnene. Ingen skriver sitt eget, så ingen kan røpe hvem de er eller skrive noe stygt. ---

// De lagres som plassen i listene. Et ord kan byttes, men ingenting må flyttes eller tas ut, for da får spillerne et annet navn.
export const FIRST = ['Turbo', 'Sneaky', 'Mighty', 'Fuzzy', 'Golden', 'Cosmic', 'Bouncy', 'Sleepy', 'Brave', 'Rapid', 'Jolly', 'Thunder', 'Super', 'Hungry', 'Silent', 'Lucky', 'Wild', 'Frosty', 'Electric', 'Giant', 'Tiny', 'Happy', 'Royal', 'Ninja', 'Rocket', 'Grumpy', 'Dizzy', 'Funky', 'Clever', 'Stormy', 'Shiny', 'Mega'];
export const LAST = ['Mango', 'Coconut', 'Mandrill', 'Parrot', 'Gibbon', 'Panda', 'Tiger', 'Lemur', 'Toucan', 'Falcon', 'Gecko', 'Otter', 'Badger', 'Koala', 'Llama', 'Yeti', 'Dragon', 'Wombat', 'Pickle', 'Waffle', 'Pancake', 'Noodle', 'Papaya', 'Kiwi', 'Comet', 'Wizard', 'Pirate', 'Robot', 'Captain', 'Champion', 'Jaguar', 'Baboon'];
export const NUMBERS = 99;
export const randomName = (roll = Math.random) => [Math.floor(roll() * FIRST.length), Math.floor(roll() * LAST.length), 1 + Math.floor(roll() * NUMBERS)];
export const isName = (n) => Array.isArray(n) && n.length === 3 && n.every(Number.isInteger) && n[0] >= 0 && n[0] < FIRST.length && n[1] >= 0 && n[1] < LAST.length && n[2] >= 1 && n[2] <= NUMBERS;
// Et navn regnet ut av et stort tall. Det samme tallet gir alltid det samme navnet.
export const nameOf = (n) => [n % FIRST.length, Math.floor(n / 1000) % LAST.length, 1 + (Math.floor(n / 1e6) % NUMBERS)];
export const spell = (n) => (isName(n) ? `${FIRST[n[0]]} ${LAST[n[1]]} ${n[2]}` : 'Mystery Ape');

// --- Regnskapet som sendes. ---

// loot er alt som er gjort siden sist: { rounds: [[modus, runde]], foes: { verdi: antall }, extras: { navn: antall }, tasks: [id] }.
export const empty = () => ({ rounds: [], foes: {}, extras: {}, tasks: [] });
const whole = (n, most) => (Number.isFinite(n) && n > 0 ? Math.min(most, Math.floor(n)) : 0);
const ALL = Object.values(LISTS).flat();
// Oppgaver som er tatt bort. En eldre utgave av spillet kan fortsatt sende dem.
const GONE = { gaa1: 15, gaa2: 30, gaa3: 80, hopp1: 15, hopp2: 25 };

export function sum(loot) {
  let n = 0;
  for (const [key, row] of (loot?.rounds ?? []).slice(0, 60)) if (row && typeof row === 'object') n += scoreOf(String(key), row).points;
  for (const [each, many] of Object.entries(loot?.foes ?? {}).slice(0, 40)) n += whole(+each, HUGE * EFFORT.legend) * whole(many, 2000);
  for (const [what, many] of Object.entries(loot?.extras ?? {}).slice(0, 20)) n += (Object.hasOwn(EXTRAS, what) ? EXTRAS[what] : 0) * whole(many, 500);
  for (const id of (loot?.tasks ?? []).slice(0, 60)) n += ALL.find((t) => t.id === id)?.points ?? (Object.hasOwn(GONE, id) ? GONE[id] : 0);
  return n;
}

export function together(a, b) {
  const out = { rounds: [...a.rounds, ...b.rounds], foes: { ...a.foes }, extras: { ...a.extras }, tasks: [...a.tasks, ...b.tasks] };
  for (const k of ['foes', 'extras']) for (const [what, n] of Object.entries(b[k])) out[k][what] = (out[k][what] ?? 0) + n;
  return out;
}
