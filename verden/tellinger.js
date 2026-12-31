// Det som kan telles, og ikke noe mer. Spillet i teller.js og tjenesten i tjeneste/tell.js bruker den samme lista, så ingenting annet kan sendes eller lagres.
// Hver telling er et kort navn og et helt tall, for eksempel dod-havet: 2. Skal noe nytt telles, må det først stå i tjeneste/LESMEG.md og i personvernteksten.
import { MACHINES } from './feilord.js';

export const STORY = ['havet', 'bum', 'ruinbyen', 'storm', 'oya', 'kopiene', 'arena', 'romskip', 'flukt', 'hjem'];
export const GAMES = ['gladiator', 'duell', 'overlev', 'kokos', 'ting', 'monsteret', 'uendelig', 'bossjakt', 'sandbox'];
export const SMALL = ['tennis', 'brawl', 'frukt', 'klatre', 'loype', 'loype2', 'mester', 'romning']; // spill inne på andre steder. De har bare runder
export const REST = ['meny', 'apning', 'topp', 'film', 'lobby', 'ganger', 'jungel', 'krone', 'butikk', 'tretopp', 'klosser', 'lava', 'kjokken', 'takene', 'maane'];
const SPOTS = new Set([...STORY, ...GAMES, ...SMALL, ...REST]);

// Hvor langt en ny spiller er kommet. Hvert steg telles én gang. Jungelen er en egen vei, og hører ikke til rekka.
export const STEPS = ['start', 'apning', 'topp', 'film', 'lobby', 'ganger', ...STORY];

// Det som telles på hvert sted. inn: kom dit, sammen: kom dit med andre, dod, slutt: tok av brillene eller lukket, igjen: fortsatte likevel, krasj: spillet stoppet av seg selv,
// fast: trykket I'M STUCK, jevn og hakk: halve minutter uten og med hakking, runde: en runde er ferdig, ferdig: spilte minst én runde før de gikk, mer: spilte minst to.
const KINDS = new Set(['inn', 'sammen', 'dod', 'slutt', 'igjen', 'krasj', 'fast', 'jevn', 'hakk', 'runde', 'ferdig', 'mer']);

// Varene i butikken, og det de heter. prov: så på eller prøvde, spar: valgte å spare til, fikk: skaffet seg. Er lista ulik varer.js, stopper sperre/telling.cjs det.
export const WARES = {
  nese: 'Clown nose', briller: 'Big glasses', lapp: 'Eye patch', band: 'Headband', stjernebriller: 'Star shades', votter: 'Red mittens', regnbue: 'Rainbow hands',
  is: 'Ice hands', lava: 'Lava hands', gullhender: 'Gold hands', and: 'Duckling', bobler: 'Bubble trail', salamander: 'Salamander', stjerner: 'Star trail',
  drage: 'Baby dragon', frosk: 'Frog suit', skjelett: 'Skeleton suit', ninja: 'Ninja suit', romfarer: 'Space suit', gull: 'Gold suit', max: 'Max',
  'pet-bell': 'Bell collar', 'pet-bandana': 'Blue bandana', 'pet-bow': 'Bow tie', 'pet-flowers': 'Flower necklace', 'pet-acorn': 'Acorn cap', 'pet-straw': 'Straw hat', 'pet-propeller': 'Tiny propeller',
  'pet-crown': 'Tiny crown', 'pet-armor': 'Pet armor', 'pet-helmet': 'Pet helmet', 'pels-zebra': 'Zebra fur', 'pels-rainbow': 'Rainbow fur', 'pels-frost': 'Frost fur', 'pels-glow': 'Glow dots', 'pels-lava': 'Lava fur', godteri: 'Candy pack',
  godteridrakt: 'Cupcake suit', sukkerstav: 'Candy sword', strossel: 'Sprinkle trail', kremtopp: 'Cream top', godterideler: 'Candy building', pirat: 'Pirate pack', piratdrakt: 'Pirate suit',
  sabel: 'Ruby cutlass', mynter: 'Coin trail', pirathatt: 'Pirate hat', piratdeler: 'Pirate building', robot: 'Robot pack', robotdrakt: 'Robot suit', kretsblad: 'Circuit sword',
  piksler: 'Pixel trail', robothode: 'Robot head', robotdeler: 'Robot building',
};
const DONE = new Set(['prov', 'spar', 'fikk']);

export const PLAYED = [5, 15, 30, 60, 120];     // minutter spilt på en dag. Hver grense telles når den er passert
export const LOADS = [5, 10, 20, 40];           // sekunder før spillet var klart. Tok det lenger, er det mer
export const GRADES = ['easy', 'medium', 'hard', 'legend'];

// Det som telles for hele spillet. besok er én gang om dagen, og kjent er de av dem som har spilt en tidligere dag.
// kom-igjen er en ny spiller som spiller en annen dag, og telles bare den første gangen. dag-1 og dag-7 er de som spilte akkurat én og sju dager etter den første.
const WHOLE = new Set(['besok', 'kjent', 'kom-igjen', 'dag-1', 'dag-7', ...[...STEPS, 'jungel'].map((s) => `ny-${s}`), ...PLAYED.map((m) => `min-${m}`), ...[...LOADS, 'mer'].map((s) => `last-${s}`),
  ...GRADES.map((g) => `grad-${g}`), ...MACHINES.map((m) => `maskin-${m}`)]);

export const KINDSOF = ['vr', 'skjerm'];        // tallene fra briller og skjerm holdes fra hverandre
export const MOST = 60;                         // det meste av én ting i en pakke
export const [LONG, KEYS] = [6000, 120];        // tegn og tellinger i en pakke

export function countable(key) {
  if (WHOLE.has(key)) return true;
  const at = key.indexOf('-');
  const [kind, what] = [key.slice(0, at), key.slice(at + 1)];
  return KINDS.has(kind) ? SPOTS.has(what) : DONE.has(kind) && Object.hasOwn(WARES, what);
}
