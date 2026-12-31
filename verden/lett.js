// Hvor lett spillet er. Alt som gjelder tid, liv, luft og hvor mange monstre det er, står her på ett sted.
import { pick } from './valg.js';

// Banene i den rekkefølgen de kommer. Det er enkelt i starten, og hver bane er litt vanskeligere enn den forrige.
export const ORDER = ['martins-kart', 'havet', 'bum', 'ruinbyen', 'storm', 'oya', 'kopiene', 'arena', 'romskip'];
// Hvor langt ut i spillet banen er, fra 0 til 1. Kart som ikke er med i historien, ligger midt i.
export const step = (key) => (ORDER.includes(key) ? ORDER.indexOf(key) / (ORDER.length - 1) : 0.5);
const climb = (first, last) => (key) => first + (last - first) * step(key);

export const TIME = 480;       // sekunder kraftfeltet rundt lobbyen holder
// Sekunder på klokka på de andre kartene, før tempo.js retter dem etter spilleren. I arenaen går den bare mens dere slåss, og gladiatorkampene har ingen.
export const TIMES = { havet: 540, ruinbyen: 540, storm: 390, oya: 480, bum: 480, arena: 600, kopiene: 330, romskip: 420 };
export const LEAST = climb(210, 120); // mister du et liv, har du minst så mange sekunder igjen
export const HURRY = 60;       // da begynner det å haste, med alarm, rød klokke og full musikk
export const SPARE = climb(50, 22);   // sekunder som er igjen når du kommer deg ut, hvis klokka treffer. Se tempo.js
export const LIVES = 5;
export const LUCK = climb(0.4, 0.15); // sjansen for at et ekstra liv ligger på plassen sin
export const AIR = 85;         // sekunder du klarer deg under vann
export const SHORT = 16;       // da begynner det å haste
export const PARTS = 2;        // så mange deler mangler transformatoren i ruinbyen
export const TITAN = 14;       // sekunder før titanen begynner å lete etter deg
export const GLANCE = 0.9;       // hvor fort titanen oppdager deg. Halvparten er dobbelt så snilt
export const GUARDS = 6;       // så mange vakter går runder på øya, den siste på stranden utenfor porten
export const HUNT = 6;         // sekunder du må holde deg skjult på øya før de slutter å lete etter deg
// Nøklene på øya. Vakten mister nøkkelen selv når du er tatt så mange ganger, eller har lett så mange sekunder, uten å få den.
// slow er farten på runden til en vakt med nøkkel, og stands hvor mye lenger den står på hjørnene.
export const KEYHELP = {
  easy: { caught: 1, after: 30, slow: 0.6, stands: 2 },
  medium: { caught: 1, after: 35, slow: 0.7, stands: 1.7 },
  hard: { caught: 4, after: 150, slow: 1, stands: 1 },
  legend: { caught: 6, after: 200, slow: 1, stands: 1 },
};
export const RELIEF = 40;      // sekunder før en ny vakt tar over runden til en du har felt
export const SEEN = 0.7;        // hvor fort du blir oppdaget på øya. Halvparten er dobbelt så snilt
export const HEAD = 4;         // så mange raketter tåler hodet til blekkspruten når alle armene er skutt av. En rakett tar to armer
export const ROCKETS = 5;      // så mange raketter er det plass til. Det kommer alltid flere før du går tom
export const HULL = 7;         // så mange støt tåler båten
export const PRANKS = 2;       // så mange av husene har noe som venter på deg

// Kopiene av apene som slipper ut når du velger feil. health er slagene de tåler, og chase farten når de jager, i meter i sekundet.
export const COPIES = { health: 3, chase: 2.2, stamina: 12, breath: 6 };

// Hvor mange monstre som er på hvert kart. Der det ikke står noe, bestemmer kartet selv.
export const MONSTERS = { 'martins-kart': 6, bum: 2, romskip: 3 };

// Den første banen er den letteste: monstrene er litt tregere der, og gir seg før. De skal likevel søke etter deg og følge etter. I brillene løper man 3,6 meter i sekundet, så alt under det halve føles som om de ikke bryr seg. Se monstre/jeger.js.
// På romskipet får du litt mer fred, for der er det også hender ovenfra. Bare ett av dem jager deg om gangen. restless er hvor lenge det går uten å ha sett deg før det går dit du er. turns er sekunder de andre venter etterpå, og later hvor mye lenger hvert av dem går rundt før det bryr seg om deg.
// På romskipet kommer hendene først og monstrene etterpå, så du lærer én ting om gangen.
export const GENTLE = {
  'martins-kart': { walk: 1.45, chase: 1.95, rush: 0.5, scent: 2, sight: 13, hearing: 6.5, memory: 6, stamina: 12, breath: 9, calm: 12, closer: 0.4, turns: 3.5, later: 7, restless: 14, notice: 1.1, swim: 0.7, dry: 5 },
  bum: { walk: 1.6, chase: 2.7, rush: 0.4, scent: 2.5, sight: 16, hearing: 7, memory: 7, stamina: 16, breath: 8, calm: 8, restless: 12, notice: 0.9 },
  romskip: { walk: 1.5, chase: 2.4, rush: 0.4, scent: 2.5, memory: 6, stamina: 14, calm: 12, later: 30, turns: 3, breath: 8, restless: 13 },
};

// Hvor raske, våkne og utholdende monstrene og ålen er på de andre banene, der 1 er vanlig.
export const FIERCE = { havet: 0.8, bum: 0.85, kopiene: 1, romskip: 1.05 };
// Brukes alle livene opp på en bane, blir den litt lettere neste gang, så ingen blir sittende fast.
export const EASE = 0.88;
export const EASIEST = 0.65;

// Så langt skal det være mellom to like ting, i ruter. zones deler banen etter hvor langt det er å gå fra start, og hver nøkkeldel får sin del:
// den første like utenfor døra, så du lærer hva du leter etter, og så det mørke i sørvest, det våte i midten og de blå rommene innerst.
export const REACH = { 'martins-kart': { apart: 9, zones: [[8, 15], [28, 52], [53, 77], [78, 110]] }, romskip: { apart: 14 } };

// Be the monster. En omgang er rounds runder, og plans er rundene etter tur: hvor mange som er monster fra starten, sekundene, og hvor fort apene løper.
// walk, chase, sight, stamina og sniff er for apene som er monstre. patience er sekunder før de lukter deg bak et forheng, nose hvor ofte de velger stedet ditt, og every hvor mange andre steder de tar først.
export const CATCH = {
  get rounds() { return pick('monsteret', 'rounds'); }, apes: 5, most_bodies: 2,
  pick: { first: 3, next: 18, all: 1.5 }, head: 12, after: 4, show: 25, // sekunder til å velge (den første runden er valget gjort ved portalen), til å gjemme seg, før neste runde, og med vinneren på skjermen
  points: { take: 15, all: 20, safe: 15, second: 0.5 },                  // for hver du tar, for å ta alle, for å klare hele runden, og for hvert sekund du ikke er tatt
  plans: [
    { monsters: 1, time: 110, run: 1.75, walk: 1, chase: 1.45, sight: 5.5, stamina: 5, sniff: 3, patience: 36, nose: 1, every: 3, grace: 7, open: 0.4 },
    { monsters: 1, time: 80, run: 2, walk: 1.1, chase: 1.5, sight: 6, stamina: 6, sniff: 3, patience: 32, nose: 1.4, every: 2, grace: 6, open: 0.5 },
    { monsters: 2, time: 100, run: 2.3, walk: 1.15, chase: 1.65, sight: 6.5, stamina: 6, sniff: 3.2, patience: 30, nose: 1.6, every: 2, grace: 5, open: 0.55 },
    { monsters: 2, time: 90, run: 2.4, walk: 1.2, chase: 1.7, sight: 7, stamina: 7, sniff: 3.5, patience: 27, nose: 1.8, every: 2, grace: 4, open: 0.6 },
    { monsters: 2, time: 90, run: 2.6, walk: 1.25, chase: 1.8, sight: 7.5, stamina: 8, sniff: 4, patience: 25, nose: 2, every: 1, grace: 3.5, open: 0.65 },
    { monsters: 2, time: 95, run: 2.7, walk: 1.3, chase: 1.85, sight: 7.5, stamina: 8, sniff: 4, patience: 24, nose: 2, every: 1, grace: 3, open: 0.7 },
  ],
  step: 2, more: 0.03, most: 0.18, // så mange trinn lenger ute begynner neste omgang, og så mye fortere går det etter det siste
  tired: 1.2, breath: 4.5,
};

// ESCAPE, det andre valget i portalen til Be the monster. En ape er vakt, og de andre skal ut av buret og ned til båten. Kartet er i romningsoy.js.
export const ESCAPE = {
  get rounds() { return pick('monsteret', 'rounds'); }, apes: 6,       // så mange er med til sammen, også vakten
  time: 180, start: 5, head: 7, after: 5, show: 20,                    // sekunder en runde varer, før buret går opp, forspranget apene får, mellom rundene, og med vinneren på tavla
  hurry: 60,                                                            // så mange sekunder er igjen når porten går opp
  points: { out: 30, card: 10, open: 10, free: 15, hold: 15, all: 20 }, // for å komme seg ut, finne et kort, bruke det, slippe ut hver venn, og vakten for hver i buret til slutt, og for alle
  cool: 2.6, web: 1.3, reach: 1.25,                                     // sekunder mellom kastene til vakten, så lenge du henger i nettet, og hvor nær det må lande
  horn: { every: 14, shows: 3, far: 26 },                               // hornet: sekunder mellom hver gang, så lenge apene synes gjennom veggene, og hvor langt det når
  // Den datastyrte vakten, fra runde til runde: farten når den går og løper, hvor langt den ser, sekunder den sikter, hvor fort nettet flyr, og hvor lenge den leter.
  guards: [{ walk: 1.5, run: 2.5, sight: 13, aim: 0.95, throw: 9, seek: 6 }, { walk: 1.6, run: 2.75, sight: 15, aim: 0.8, throw: 10, seek: 8 }, { walk: 1.7, run: 3, sight: 16, aim: 0.7, throw: 11, seek: 9 }],
};

// De uendelige gangene. floors er hvor mange monstre og hvilke slag det er på hver etasje, og siste linje gjelder videre nedover.
export const DEEPER = {
  get time() { return pick('uendelig', 'time'); },                // sekunder på klokka når du begynner. Livene står i valg.js
  bonus: (floor) => Math.max(28, 72 - 5 * floor),                // og så mange du får når du kommer ned hit
  points: { floor: 25, banana: 5, gold: 50 },                     // og ett for hvert sekund du holder ut
  bunches: (floor) => Math.min(11, 5 + floor),                    // klaser med bananer
  floors: [['vanlig', 'liten'], ['liten', 'vanlig', 'sag'], ['sag', 'liten', 'vanlig'], ['vanlig', 'liten', 'kryper'], ['stor', 'kryper', 'sag'], ['sag', 'hornet', 'liten'], ['vanlig', 'kryper', 'stor', 'liten'], ['sag', 'liten', 'hornet', 'kryper'], ['kjempe', 'kryper', 'sag', 'hornet']],
  calm: (floor) => Math.max(5, 10 - 0.6 * floor),                 // sekunder du får i fred når du kommer, og etter at noe har tatt deg
  later: (floor) => Math.max(0, 2.5 - 0.5 * floor),                       // og så mye lenger for hvert monster til
  fierce: (floor) => Math.min(1.45, 0.86 + 0.07 * (floor - 1)),  // hvor raske og våkne de er, der 1 er vanlig
  haste: (floor) => Math.min(1.62, 1.5 + 0.02 * floor),          // hvor mye fortere de går og løper her enn ellers. Du løper 3,6 meter i sekundet
  top: (floor) => Math.min(3.2, 2.15 + 0.11 * floor),             // men aldri fortere enn dette når de er nær, så du rekker å svinge unna
  stamina: (floor) => 6 + 0.5 * floor,                            // sekunder de orker å jage før de må puste
  restless: (floor) => Math.max(5, 11 - floor),                 // sekunder uten å ha sett deg før et monster går dit du er
  nose: (floor) => Math.max(3, 8 - 0.8 * floor),                     // sekunder mellom hver gang ett av dem får teften av deg
  rest: (floor) => Math.max(1, 4.5 - 0.5 * floor),                // lenger enn dette hviler de ikke etter en jakt
  arrows: (floor) => Math.max(1, 7 - floor),                      // piler på veggene som viser veien
  pipe: { hits: 3, stun: 3.5, far: 1.8 },                         // jernrøret på hver etasje: slag før det ryker, og sekunder og meter de slås bort
  last: 4.2,                                                      // så fort kan de løpe når tiden er ute, i meter i sekundet
  size: (floor) => Math.min(23, 11 + floor),                    // hvor bredt gulvet er, i ruter
};

// På skjerm ser du ikke til sidene, og sverdet når kortere enn en arm i brillene. Der varsler monstrene i arenaen lenger, det går lenger mellom angrepene, og én færre går mot deg om gangen. MORE_LIVES er liv i tillegg i Gladiator, der du ellers har tre.
export const onScreen = (pace, inVR) => (inVR ? pace : { ...pace, windup: (pace.windup ?? 1) * 1.3, pause: Math.max(1.2, pace.pause ?? 1), together: Math.max(1, (pace.together ?? 1) - 1) });
export const MORE_LIVES = 2;

// Bossjakt. bosses er bossene etter tur. kind er slaget i KINDS, og bossene står i monstre/bosser.js.
// brood er de små som kommer opp rundt dem underveis, se monstre/yngel.js. danger og pace er hvor farlige og hissige de er.
export const BOSSES = {
  power: 1, rest: 6, // livene og antall runder står i valg.js
  // Hvor sterke bossene er på hver grad, i tillegg til det som står i nivaa.js. tough ganger det de tåler. stand og heave står i CALM i monstre/flokk.js.
  grades: {
    easy: { tough: 1, stand: 1, heave: 12 }, medium: { tough: 1, stand: 2, heave: 8 },
    hard: { tough: 1.1, stand: 4, heave: 7 }, legend: { tough: 1.5, stand: 6, heave: 5 },
  },
  // friend er hvor mye mer de tåler for hver venn over nett, og bot for hver bot etter de to som alltid er med. En bot slår mye svakere enn et menneske.
  // Den andre og tredje vennen teller litt mindre. haste ganger pausene, og miss ganger tiden de bruker på å ta seg inn etter en bom når dere er flere, og keeps er sekunder før bossen kan snu seg mot en annen. more er hvor mange flere små som kommer, og soon ganger tiden mellom dem.
  // firm er hvor mye mer som skal til før bossen mister balansen, for hver venn. Ellers står den åpen dobbelt så ofte når to slår.
  friend: 1.5, bot: 0.12, haste: 0.4, miss: 0.35, firm: 0.8, keeps: 5, more: 1, soon: 0.6,
  // Bossen er bare etter én om gangen. Derfor har den med seg en livvakt for hver av dere. first er sekunder før den første, every før det kommer en ny, tough hvor mye den tåler,
  // og kinds hvem de er, fra den første bossen til den siste.
  guards: { first: 1, every: 1.5, tough: 2.4, kinds: ['vanlig', 'stor', 'kriger', 'skjold', 'sagmann'] },
  // Runde to og utover: de tåler så mye mer og slår så mye oftere for hver runde. pause og windup er de roligste de får være da.
  laps: { tough: 0.25, haste: 0.85, warning: 0.94, pause: 0.35, windup: 0.8 },
  order: [
    { kind: 'golemboss', name: 'The rock', danger: 0.1, brood: { kind: 'smaastein', first: 14, every: 12, most: 1 }, pace: { pause: 0.75 }, prize: 'sverddel' },
    { kind: 'sagboss', name: 'The saw', danger: 0.15, brood: { kind: 'liten', first: 12, every: 11, most: 1 }, pace: { pause: 0.6 }, prize: 'evne' },
    { kind: 'bamseboss', name: 'The teddy', danger: 0.2, brood: { kind: 'smaabamse', first: 12, every: 11, most: 2 }, pace: { pause: 0.5, windup: 0.95 }, prize: 'evne' },
    { kind: 'edderkoppboss', name: 'The spider', danger: 0.3, brood: { kind: 'smaaedderkopp', first: 9, every: 10, most: 2 }, pace: { pause: 0.39, windup: 0.9, together: 2, firm: 1.4 }, prize: 'sverddel' },
    { kind: 'krabbeboss', name: 'The crab', danger: 0.32, brood: { kind: 'smaakrabbe', first: 11, every: 8, most: 2 }, pace: { pause: 0.35, windup: 0.87, together: 2, firm: 1.5 }, prize: 'evne' },
    { kind: 'kraken', name: 'The kraken', blows: 52, danger: 0.3, brood: { kind: 'kryper', first: 14, every: 10, most: 1 }, pace: { pause: 0.49, windup: 0.9, steady: 1 }, prize: 'liv' }, // se monstre/blekkampen.js
    { kind: 'bukkboss', name: 'The ram', danger: 0.38, brood: { kind: 'liten', first: 10, every: 8, most: 2 }, pace: { pause: 0.27, windup: 0.79, steady: 1, together: 2, firm: 1.8 }, prize: 'evne' },
    { kind: 'skjoldboss', name: 'The warrior', danger: 0.45, brood: { kind: 'kryper', first: 6, every: 8, most: 3 }, pace: { pause: 0.22, windup: 0.74, steady: 1, together: 2, firm: 2.0, tricks: true }, prize: 'evne' },
    { kind: 'sagmannboss', name: 'Sword-Saw', danger: 0.52, brood: { kind: 'liten', first: 8, every: 7, most: 3 }, pace: { pause: 0.2, windup: 0.7, steady: 1, together: 3, firm: 2.2, tricks: true }, prize: 'sverddel' },
    { kind: 'ormboss', name: 'The worm', danger: 0.58, brood: { kind: 'smaaorm', first: 7, every: 7, most: 3 }, pace: { pause: 0.18, windup: 0.65, steady: 1, together: 3, firm: 2.3, tricks: true }, prize: 'evne' },
    { kind: 'flaggermusboss', name: 'The bat', danger: 0.62, brood: { kind: 'smaaflaggermus', first: 7, every: 7, most: 3 }, pace: { pause: 0.17, windup: 0.64, steady: 1, together: 3, firm: 2.3, tricks: true }, prize: 'sverddel' },
    { kind: 'mutantboss', name: 'The mutant', danger: 0.65, brood: { kind: 'kryper', first: 7, every: 7, most: 3 }, pace: { pause: 0.17, windup: 0.63, steady: 1, together: 3, firm: 2.4, tricks: true }, prize: 'evne' },
    { kind: 'romboss', name: 'The alien', danger: 0.72, brood: { kind: 'smaaedderkopp', first: 6, every: 6, most: 3 }, pace: { pause: 0.15, windup: 0.61, steady: 1, together: 3, firm: 2.6, tricks: true }, prize: 'liv' },
    { kind: 'kjempeboss', name: 'The giant', danger: 0.8, brood: { kind: 'smaastein', first: 6, every: 6, most: 3 }, pace: { pause: 0.13, windup: 0.58, steady: 1, together: 3, firm: 2.8, tricks: true }, prize: 'evne' },
    { kind: 'titan', name: 'The titan', blows: 110, danger: 0.8, brood: { kind: 'smaastein', first: 10, every: 8, most: 2 }, pace: { pause: 0.24, windup: 0.62, steady: 1, tricks: true } }, // se monstre/kjempekamp.js
  ],
};

// Når flere mennesker spiller sammen. Alt her gjelder for hver venn over nett, så alene er spillet nøyaktig som ellers. Bossjakt har sitt i BOSSES.
export const TEAM = {
  // foes er hvor mange fiender det er for hver av dere, der 1,5 er en runde alene med to boter. room er hvor mange flere som er oppe samtidig, og extra det meste maskinen tåler av dem.
  // boss er hvor mye mer sjefen tåler, pause ganger tiden mellom angrepene, miss tiden de bruker på å ta seg inn etter en bom, soon tiden til den neste kommer opp, og tough hvor mye mer de vanlige tåler for hver venn.
  gladiator: { foes: 1.6, room: 1, boss: 1, pause: 0.5, miss: 0.6, soon: 0.4, tough: 0.4 },
  extra: 2,
  // I gangene er det et monster til for hver venn. nose og rest er som i DEEPER, og bonus er sekundene for en ny etasje, for flere finner veien fortere.
  uendelig: { nose: 0.8, rest: 0.8, bonus: 0.88 },
  // foes er hvor mange flere tyver det er i bølgen, tough hvor mye mer de tåler, og haste farten deres. more ganger bølgene etter den femte, som ellers er mindre enn den femte.
  overlev: { foes: 0.5, tough: 0.5, soon: 0.55, haste: 1.18, more: 1.35 },
  // Går det lett, stiger det ett trinn for hver bølge, og sliter dere, synker det. For hvert trinn er det så mange flere fiender og så mye kortere pauser. Se medgang.js.
  tide: { low: -2, high: 5, foes: 0.1, pause: 0.94, haste: 0.05 },
};

// Kokosnøttkastingen. Runden er lik hver gang, så poengene kan sammenlignes. Tallene i par går fra starten av runden til slutten.
export const COCONUTS = {
  get time() { return pick('kokos', 'time'); }, get apes() { return pick('kokos', 'apes'); },
  points: { red: 10, blue: 20, gold: 50, barrel: 20, middle: 10 }, middle: 0.34, // middle er midten av skiva: hvor stor den er, og hva den gir ekstra
  streak: 3, most: 5,          // så mange treff på rad gir ett trinn til, og så mye kan poengene ganges med
  up: [4, 6], life: [7, 4.6], moving: [0.12, 0.6], blast: 5.5, // blinker framme, hvor lenge de står, hvor mange som beveger seg, og hvor langt tønna når
  help: [0.09, 0.8], loft: 0.55, // hvor skjevt du kan kaste og fortsatt treffe, og hvor lite høyden teller mot sideveien
  power: 2.1, slowest: 10, fastest: 19, mouse: 21, // fart i meter i sekundet
  first: 420, par: 180,        // poengene de andre sikter mot før de vet hvor god du er, og det minste
};

// Mesterskapet på skytebanen: våpnene i rundene, sekunder per runde, før den første, mellom dem og før du kan spille igjen, og hvor lenge vi venter på apene.
// moves er runden da alle blinkene begynner å gli, slide hvor langt, rest pausen mellom skuddene til apene, og par det minste de sikter mot til sammen.
export const CUP = { apes: 3, rounds: ['nuts', 'ammo', 'spears', 'bow', 'bazooka'], time: 25, arrives: 6, pause: 5, shows: 6, late: 7, moves: 2, slide: 0.8, rest: [1, 2], par: 700 };

// Be a statue. I hver runde er du enten en statue eller vakten. Resten av apene gjør det motsatte, eller er med deg.
// guards er hvor mange aper som er vakter mens du er statue, hiders hvor mange som er statuer mens du er vakt, og statues hvor mange som bare er stein.
// head er sekunder før den første gangen lyset kommer, lit hvor lenge lyset er på hver gang, og dark hvor lenge det er av imellom.
// sharp er hvor fort vaktene legger merke til at noe rører seg, run farten når de har sett deg, og sly hvor flinke apene er til å stå stille.
export const STATUES = {
  apes: 5,               // hjertene står i valg.js
  rounds: [
    { you: 'hide', guards: 1, statues: 20, head: 13, lit: [16, 18, 20], dark: 7, sharp: 0.9, run: 1.7 },
    { you: 'seek', hiders: 4, statues: 16, head: 5, lit: [40, 34, 30], dark: 3.5, sly: 0.3 },
    { you: 'hide', guards: 2, statues: 22, head: 11, lit: [18, 20, 22], dark: 6, sharp: 1.3, run: 2 },
    { you: 'seek', hiders: 5, statues: 22, head: 5, lit: [38, 32, 28], dark: 3.5, sly: 0.75 },
  ],
  grace: 0.8,                              // sekunder etter at lyset kommer før du må stå stille
  still: [0.09, 0.11, 0.24], look: 0.5,    // så langt kan hodet og hendene flytte seg i meter, og hodet snu seg i radianer, før det synes. look er på skjermen
  stand: 1, bold: 2, near: [4, 1], close: [1.7, 2], // poeng i sekundet for å stå stille, hvor mye mer for en modig positur, og når en vakt er så nær
  banana: 15, bananas: 3, lasted: 50,      // gullbananene som kommer i mørket, og poeng for å holde ut runden
  find: 40, wrong: 4,                      // poeng for hver du finner, og sekunder du mister når det bare var stein
};

// Navnet på modusen der alle er mot alle. Det står bare her. Nøkkelen er duell, og den endres ikke, for den er i lagringen til folk.
export const DUEL_NAME = 'Gun Ape PvP';
// Alle mot alle. Tidene er i sekunder, avstandene i meter, og liv og skade i hjerter.
export const DUEL = {
  get bots() { return pick('duell', 'apes'); }, get time() { return pick('duell', 'time'); }, health: 4,
  heal: { after: 6, speed: 0.6 }, bananas: 3,   // så lenge etter et treff du begynner å bli bedre, og hva bananene gir
  safe: 2.6, away: 4.5, quick: 4,                 // urørlig når du kommer inn, borte når du er dunket, og så tett må to dunk være for å telle som to på rad
  harm: { pistol: 1, stor: 2, nøtt: 2.5, rakett: 4, dask: 1.5, sverd: 2, hammer: 4, spyd: 4, pil: 3, granat: 4, skjold: 1, gatling: 0.45, mine: 4, gass: 0.45, rør: 1.5 }, self: 0.5,
  // Et sverd i brillene svinges mye fortere enn ett på skjerm, så der trengs det tre slag og ikke to. flat er hvor mye av et slag fra noen med briller en på skjerm kjenner.
  // slash er sekunder mellom to sverdhugg på den samme, og guard er hvor ofte sverdet tar imot et slag av seg selv på skjerm.
  headset: { sverd: 1.35, rør: 1, flat: 0.75 }, slash: 0.55, guard: 1.5,
  // Jernrøret gjør lite skade, men sender den som blir truffet bakover: farten i meter i sekundet, og hvor lenge en ape må samle seg.
  shove: { you: 4.6, speed: 6.5, lasts: 0.75 },
  stink: 0.7,                                     // sekunder mellom hver gang stanken svir
  rounds: { start: 24, box: 20, most: 40, heavy: 3 },
  // Det du bærer i tillegg til pistolen: hva du begynner med, hva du får når du finner det, og det meste du kan ha.
  carry: {
    nuts: { start: 1, pile: 2, most: 3 }, pines: { start: 1, pile: 1, most: 2 }, spears: { start: 0, pile: 2, most: 3 }, arrows: { start: 0, pile: 4, most: 4 }, rockets: { start: 0, pile: 2, most: 2 }, gatling: { start: 0, pile: 60, most: 60 },
    mines: { start: 0, pile: 2, most: 3 }, gas: { start: 0, pile: 1, most: 2 },
    pipe: { start: 0, pile: 1, most: 1 }, sword: { start: 0, pile: 1, most: 1 }, hammer: { start: 0, pile: 1, most: 1 }, shield: { start: 0, pile: 1, most: 3 },
  },
  // Så mange sekunder må det gå mellom to kast av det samme, og all mellom to kast av hva som helst. Kastene til en venn som kommer dobbelt så tett, blir ikke tatt imot.
  pace: { nuts: 0.8, pines: 1.8, spears: 0.7, mines: 1, gas: 1.8, all: 0.6 },
  again: { ammo: 14, nuts: 24, bananas: 22, pines: 30, spears: 20, bow: 32, bazooka: 38, sword: 26, hammer: 34, shield: 30, gatling: 70, mines: 28, gas: 28, pipe: 18 },
  // Banen har flere plasser enn det som ligger der samtidig, så gulvet ikke blir fullt: så mange er ute av hvert slag. Når noen tar en, kommer den neste på en annen plass.
  lies: [[['ammo'], 4], [['nuts'], 2], [['bananas'], 2], [['pines'], 1], [['sword', 'hammer', 'bow', 'spears', 'shield'], 3], [['mines', 'gas'], 1], [['pipe'], 1]],
  late: { gatling: 45 },                          // det som ikke ligger der fra start, og sekunder til det kommer
  blast: { nøtt: 2.3, granat: 3, rakett: 3, stor: 1.5, pil: 1.8, mine: 3, gass: 2.5 }, fuse: 1.1, pine: 2,   // pine er lunta på ananasen, fra den slippes
  melee: { reach: 1.35, ready: 0.5 },             // så langt når et slag fra en av apene, og så lenge ser du at det kommer
  // Bomben når dere er to lag: når den kommer, hvor lenge den ligger der den falt, hvor mange poeng til den som bar den fram, og hvor mange smell laget trenger.
  // Den som bærer den, går litt saktere.
  bomb: { first: 3, again: 6, lies: 15, prize: 3, goal: 3, slow: 0.85 },
  gold: { first: 55, again: 40, last: 20, lies: 22, lasts: 22, tough: 0.5, prize: 3 },
  // Slik skyter apene: farten på kulene, sekunder mellom skuddene og mellom rekkene, og hvor skjevt de sikter i radianer.
  bolt: 12, shots: [2, 4], every: 0.42, rest: [0.9, 2.2], miss: [0.06, 0.18], onYou: 1,
  // Du skal rekke å se dem: de kommer inn så langt unna, i ruter å gå. Er de utenfor synet ditt, roper de og venter så lenge før de skyter, og da bommer de mer.
  // calm er pausen du får etter at noen har skutt på deg.
  fair: { far: 6, side: 0.95, warn: 1.7, miss: 1.7, calm: 1.1 },
};
// Reglene med boble, som BUNKER har. Det som ikke står her, er som i DUEL.
// Boblen tåler treff først, og den kommer tilbake når du har vært i fred en stund. Under den er hjertene, og de kommer bare av bananer.
// Bare det i spills går gjennom en boble som sprekker. Det store våpenet er det eneste som dunker noen på ett treff. Spydet sprekker en hel boble og tar halvparten av hjertene.
export const DUEL_BUBBLE = Object.assign(Object.create(DUEL), {
  health: 3, heal: null, gold: null, away: 3.5, goal: 8,   // goal er så mange dunk det er til man har vunnet
  bubble: { holds: 3, after: 5, speed: 3 }, spills: ['rakett', 'spyd'],
  harm: { ...DUEL.harm, nøtt: 2, rakett: 8, spyd: 4.5 },
  lies: [[['ammo'], 3], [['nuts'], 2], [['bananas'], 2], [['pines'], 1], [['bow', 'spears', 'mines', 'gas'], 3]],
  // Når alle tåler mer, må apene også skyte tettere og litt rettere. Ellers er boblen alltid hel igjen før neste treff.
  bolt: 14, shots: [3, 5], every: 0.36, rest: [0.5, 1.3], miss: [0.035, 0.12],
  fair: { ...DUEL.fair, miss: 2.6, warn: 2.2, few: 2, calm: 0.7 }, // few er hvor mange skudd de får når de står bak deg, og så må de rope igjen
  // Hvor flinke apene er på hver grad, i tillegg til det som står i LEVELS: hvor fort de skjønner ting, hvor ofte de hopper unna og går i dekning,
  // hvor ofte de står bak noe mellom skuddene, hvor gjerne de vil ha det store våpenet, hvor mange flere som kan gå etter deg,
  // og hvor hardt de presser den som nettopp mistet boblen. fair er som over, together at to kan skyte på deg samtidig,
  // hunt hvor mye heller de går etter mennesker enn hverandre, brawl hvor skjevt de sikter på hverandre,
  // lead hvor gjerne de går etter den som leder, strafe hvor fort de går til siden mens de skyter,
  // og mercy hvor skjevt de høyst sikter på deg.
  skill: {
    easy: { quick: 0.75, dodge: 0.5, hide: 0.6, cover: 0.1, rocket: 0, crowd: 0, press: 0, hunt: 0, brawl: 2.2, fair: { warn: 2.6, few: 1, calm: 1.1 } },
    medium: { quick: 1.1, dodge: 1.15, hide: 1, cover: 0.45, rocket: 6, crowd: 1, press: 4, lead: 5, hunt: 0, brawl: 1, mercy: 1.1, fair: { warn: 1.9, few: 3, calm: 0.4, miss: 2 } },
    hard: { quick: 1.4, dodge: 1.3, hide: 1, cover: 0.6, rocket: 14, crowd: 1, press: 6, lead: 6, hunt: 0, brawl: 0.62, mercy: 0.6, strafe: 1.7, fair: { warn: 1.3, few: 4, calm: 0, miss: 1.2, together: true } },
    legend: { quick: 1.8, dodge: 1.45, hide: 1, cover: 0.7, rocket: 20, crowd: 2, press: 8, lead: 7, hunt: 2, brawl: 0.5, mercy: 0.45, strafe: 2.2, fair: { warn: 1, few: 5, calm: 0, miss: 1, together: true } },
  },
  // I høyre hånd har du ett av våpnene i slot om gangen, og to kokosnøtter.
  slot: ['arrows', 'spears', 'pines', 'rockets', 'gatling', 'mines', 'gas'],
  carry: { ...DUEL.carry, nuts: { start: 2, pile: 2, most: 2 }, pines: { start: 0, pile: 1, most: 1 }, spears: { start: 0, pile: 2, most: 2 }, mines: { start: 0, pile: 2, most: 2 }, gas: { start: 0, pile: 1, most: 1 } },
  again: { ...DUEL.again, ammo: 18, nuts: 20, bananas: 30, pines: 35, spears: 25, bow: 30 },
  big: { kind: 'bazooka', first: 30, every: 60, horn: 10 }, // det store våpenet: når det kommer, og hvor lenge før hornet går
});
