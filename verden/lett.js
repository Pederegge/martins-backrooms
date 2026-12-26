// Hvor lett spillet er. Alt som gjelder tid, liv, luft og hvor mange monstre det er, står her på ett sted.
// Banene i den rekkefølgen de kommer. Det er enkelt i starten, og hver bane er litt vanskeligere enn den forrige.
export const ORDER = ['martins-kart', 'havet', 'bum', 'ruinbyen', 'storm', 'oya', 'kopiene', 'arena', 'romskip'];
// Hvor langt ut i spillet banen er, fra 0 til 1. Kart som ikke er med i historien, ligger midt i.
export const step = (key) => (ORDER.includes(key) ? ORDER.indexOf(key) / (ORDER.length - 1) : 0.5);
const climb = (first, last) => (key) => first + (last - first) * step(key);

export const TIME = 480;       // sekunder kraftfeltet rundt lobbyen holder
// Sekunder på klokka på de andre kartene, før tempo.js retter dem etter spilleren. I arenaen går den bare mens dere slåss, og gladiatorkampene har ingen.
export const TIMES = { havet: 420, ruinbyen: 540, storm: 390, oya: 480, bum: 480, arena: 600, kopiene: 420, romskip: 420 };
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
export const GUARDS = 5;       // så mange vakter går runder på øya
export const HUNT = 6;         // sekunder du må holde deg skjult på øya før de slutter å lete etter deg
export const RELIEF = 40;      // sekunder før en ny vakt tar over runden til en du har felt
export const SEEN = 0.75;        // hvor fort du blir oppdaget på øya. Halvparten er dobbelt så snilt
export const HEAD = 4;         // så mange raketter tåler hodet til blekkspruten når alle armene er skutt av. Hver arm tåler én
export const LOADED = 3;       // så mange raketter ligger det i bazookaen når du finner den
export const CRATE = 2;        // og så mange i hver kasse som driver i sjøen
export const MOST_ROCKETS = 5; // flere får du ikke med deg
export const HULL = 7;         // så mange støt tåler båten
export const PRANKS = 2;       // så mange av husene har noe som venter på deg

// Kopiene av apene som slipper ut når du velger feil. health er slagene de tåler, og chase farten når de jager, i meter i sekundet.
export const COPIES = { health: 3, chase: 2.2, stamina: 12, breath: 6 };

// Hvor mange monstre som er på hvert kart. Der det ikke står noe, bestemmer kartet selv.
export const MONSTERS = { 'martins-kart': 3, bum: 2, romskip: 3 };

// Den første banen er den letteste: monstrene er litt tregere der, og gir seg før. De skal likevel søke etter deg og følge etter. I brillene løper man 3,6 meter i sekundet, så alt under det halve føles som om de ikke bryr seg. Se monstre/jeger.js.
// På romskipet får du litt mer fred, for der er det også hender ovenfra. Bare ett av dem jager deg om gangen. restless er hvor lenge det går uten å ha sett deg før det går dit du er. turns er sekunder de andre venter etterpå, og later hvor mye lenger hvert av dem går rundt før det bryr seg om deg.
export const GENTLE = {
  'martins-kart': { walk: 1.35, chase: 1.8, rush: 0.45, scent: 2, sight: 12, hearing: 6, memory: 6, stamina: 11, breath: 10, calm: 14, closer: 0.4, turns: 7, later: 12, restless: 14, notice: 1.2 },
  bum: { walk: 1.6, chase: 2.7, rush: 0.4, scent: 2.5, sight: 16, hearing: 7, memory: 7, stamina: 16, breath: 8, calm: 8, restless: 12, notice: 0.9 },
  romskip: { walk: 1.5, chase: 2.4, rush: 0.4, scent: 2.5, memory: 6, stamina: 14, calm: 12, turns: 3, breath: 8, restless: 13 },
};

// Hvor raske, våkne og utholdende monstrene og ålen er på de andre banene, der 1 er vanlig.
export const FIERCE = { havet: 0.8, bum: 0.85, kopiene: 1, romskip: 1.05 };
// Brukes alle livene opp på en bane, blir den litt lettere neste gang, så ingen blir sittende fast.
export const EASE = 0.88;
export const EASIEST = 0.65;

// Så langt skal det være mellom to like ting, i ruter. zones deler banen etter hvor langt det er å gå fra start, og hver nøkkeldel får sin del:
// de gule gangene, det mørke i sørvest, det våte i midten og de blå rommene innerst.
export const REACH = { 'martins-kart': { apart: 9, zones: [[8, 27], [28, 52], [53, 77], [78, 110]] }, romskip: { apart: 14 } };

// Spillmodusen der du er monsteret. For hver runde: hvor mange aper som gjemmer seg, sekundene du har, og hvor fort de løper mens de har krefter.
// Etter den siste runden i lista fortsetter det med de samme tallene, men med fem sekunder mindre for hver runde ned til least.
export const PREY = {
  rounds: [
    { chimps: 3, time: 150, run: 1.7 }, { chimps: 4, time: 140, run: 2 }, { chimps: 4, time: 125, run: 2.3 },
    { chimps: 5, time: 120, run: 2.6 }, { chimps: 6, time: 125, run: 2.7 },
  ],
  least: 80, tired: 1.2, breath: 4.5, bonus: 5, head: 8, mercy: 15, most: 45, // mercy er sekunder ekstra for hver gang du taper runden, og most det meste du får
};

// De uendelige gangene. floors er hvor mange monstre og hvilke slag det er på hver etasje, og siste linje gjelder videre nedover.
export const DEEPER = {
  lives: 3,
  floors: [['vanlig'], ['liten'], ['sag'], ['vanlig', 'liten'], ['stor', 'kryper'], ['sag', 'hornet'], ['vanlig', 'kryper', 'stor'], ['sag', 'liten', 'hornet'], ['kjempe', 'kryper', 'sag']],
  calm: (floor) => Math.max(8, 19 - 2 * floor),                  // sekunder du får i fred når du kommer
  fierce: (floor) => Math.min(1.3, 0.82 + 0.055 * (floor - 1)), // hvor raske og våkne de er, der 1 er vanlig
  restless: (floor) => Math.max(9, 20 - 1.5 * floor),           // sekunder uten å ha sett deg før et monster går dit du er
  patience: (floor) => Math.max(75, 170 - 10 * floor),          // sekunder før alle vet hvor du er
  size: (floor) => Math.min(23, 11 + floor),                    // hvor bredt gulvet er, i ruter
};

// Bossjakt. bosses er bossene etter tur. kind er slaget i KINDS, og bossene står i monstre/bosser.js.
// brood er de små som kommer opp rundt dem underveis, se monstre/yngel.js. danger og pace er hvor farlige og hissige de er.
export const BOSSES = {
  lives: 5, power: 1, rest: 6,
  order: [
    { kind: 'golemboss', name: 'The rock', danger: 0.1, brood: { kind: 'smaastein', first: 14, every: 12, most: 1 }, pace: { pause: 0.75 }, prize: 'sverddel' },
    { kind: 'sagboss', name: 'The saw', danger: 0.15, brood: { kind: 'liten', first: 12, every: 11, most: 1 }, pace: { pause: 0.6 }, prize: 'evne' },
    { kind: 'bamseboss', name: 'The teddy', danger: 0.2, brood: { kind: 'smaabamse', first: 12, every: 11, most: 2 }, pace: { pause: 0.5, windup: 0.95 }, prize: 'evne' },
    { kind: 'edderkoppboss', name: 'The spider', danger: 0.3, brood: { kind: 'smaaedderkopp', first: 9, every: 10, most: 2 }, pace: { pause: 0.39, windup: 0.9, together: 2, firm: 1.4 }, prize: 'sverddel' },
    { kind: 'krabbeboss', name: 'The crab', danger: 0.32, brood: { kind: 'smaakrabbe', first: 11, every: 8, most: 2 }, pace: { pause: 0.35, windup: 0.9, together: 2, firm: 1.5 }, prize: 'evne' },
    { kind: 'kraken', name: 'The kraken', blows: 46, danger: 0.3, brood: { kind: 'kryper', first: 14, every: 10, most: 1 }, pace: { pause: 0.49, windup: 0.95, steady: 1 }, prize: 'liv' }, // se monstre/blekkampen.js
    { kind: 'bukkboss', name: 'The ram', danger: 0.38, brood: { kind: 'liten', first: 10, every: 8, most: 2 }, pace: { pause: 0.27, windup: 0.86, steady: 1, together: 2, firm: 1.8 }, prize: 'evne' },
    { kind: 'skjoldboss', name: 'The warrior', danger: 0.45, brood: { kind: 'kryper', first: 6, every: 8, most: 2 }, pace: { pause: 0.22, windup: 0.83, steady: 1, together: 2, firm: 2.0, tricks: true }, prize: 'evne' },
    { kind: 'sagmannboss', name: 'Saw monster', danger: 0.52, brood: { kind: 'liten', first: 8, every: 7, most: 2 }, pace: { pause: 0.2, windup: 0.81, steady: 1, together: 3, firm: 2.2, tricks: true }, prize: 'sverddel' },
    { kind: 'ormboss', name: 'The worm', danger: 0.58, brood: { kind: 'smaaorm', first: 7, every: 7, most: 2 }, pace: { pause: 0.18, windup: 0.78, steady: 1, together: 3, firm: 2.3, tricks: true }, prize: 'evne' },
    { kind: 'flaggermusboss', name: 'The bat', danger: 0.62, brood: { kind: 'smaaflaggermus', first: 7, every: 7, most: 2 }, pace: { pause: 0.17, windup: 0.77, steady: 1, together: 3, firm: 2.3, tricks: true }, prize: 'sverddel' },
    { kind: 'mutantboss', name: 'The mutant', danger: 0.65, brood: { kind: 'kryper', first: 7, every: 7, most: 2 }, pace: { pause: 0.17, windup: 0.76, steady: 1, together: 3, firm: 2.4, tricks: true }, prize: 'evne' },
    { kind: 'romboss', name: 'The alien', danger: 0.72, brood: { kind: 'smaaedderkopp', first: 6, every: 6, most: 3 }, pace: { pause: 0.15, windup: 0.74, steady: 1, together: 3, firm: 2.6, tricks: true }, prize: 'liv' },
    { kind: 'kjempeboss', name: 'The giant', danger: 0.8, brood: { kind: 'smaastein', first: 6, every: 6, most: 3 }, pace: { pause: 0.13, windup: 0.7, steady: 1, together: 3, firm: 2.8, tricks: true }, prize: 'evne' },
    { kind: 'titan', name: 'The titan', blows: 98, danger: 0.8, brood: { kind: 'smaastein', first: 10, every: 8, most: 2 }, pace: { pause: 0.24, windup: 0.75, steady: 1, tricks: true } }, // se monstre/kjempekamp.js
  ],
};

// Gjemsel. For hver natt: sekundene du har til å gjemme deg, sekundene det varer, monsteret, hvor fort det går og jager, hvor langt det ser i mørket,
// hvor lenge det orker å jage og snuser på hvert sted, sekundene du kan bli på ett sted før det lukter deg, hvor gjerne det leter akkurat der du er,
// og hvor mange andre steder det høyst snuser på før det er din tur. grace er sekundene du får på deg etter «Move!»,
// og open hvor ofte det går rett mot deg når du ikke har gjemt deg.
export const NIGHTS = {
  lives: 3,
  nights: [
    { head: 25, time: 60, kind: 'vanlig', walk: 0.9, chase: 1.35, sight: 5, stamina: 5, sniff: 3, patience: 40, nose: 1, every: 2, grace: 7, open: 0.45 },
    { head: 20, time: 75, kind: 'vanlig', walk: 1, chase: 1.5, sight: 6, stamina: 6, sniff: 3.5, patience: 36, nose: 1.8, every: 2, grace: 6, open: 0.55 },
    { head: 18, time: 90, kind: 'kryper', walk: 1.1, chase: 1.6, sight: 6.5, stamina: 6, sniff: 4, patience: 33, nose: 1.6, every: 2, grace: 5, open: 0.6 },
    { head: 15, time: 100, kind: 'hornet', walk: 1.15, chase: 1.7, sight: 7, stamina: 7, sniff: 4.5, patience: 30, nose: 1.8, every: 1, grace: 4, open: 0.65 },
    { head: 13, time: 110, kind: 'kryper', walk: 1.25, chase: 1.8, sight: 7.5, stamina: 8, sniff: 5, patience: 27, nose: 2, every: 1, grace: 3, open: 0.7 },
  ],
  more: { time: 10, most: 150 }, // og så mye lengre blir hver natt etter det
};

// Kokosnøttkastingen. Runden er lik hver gang, så poengene kan sammenlignes. Tallene i par går fra starten av runden til slutten.
export const COCONUTS = {
  time: 60, apes: 3,
  points: { red: 10, blue: 20, gold: 50, barrel: 20, middle: 10 }, middle: 0.34, // middle er midten av skiva: hvor stor den er, og hva den gir ekstra
  streak: 3, most: 5,          // så mange treff på rad gir ett trinn til, og så mye kan poengene ganges med
  up: [4, 6], life: [7, 4.6], moving: [0.12, 0.6], blast: 5.5, // blinker framme, hvor lenge de står, hvor mange som beveger seg, og hvor langt tønna når
  help: [0.09, 0.8], loft: 0.55, // hvor skjevt du kan kaste og fortsatt treffe, og hvor lite høyden teller mot sideveien
  power: 2.1, slowest: 10, fastest: 19, mouse: 17, // fart i meter i sekundet
  first: 420, par: 180,        // poengene de andre sikter mot før de vet hvor god du er, og det minste
};

// Be a thing. I hver runde er du enten en ting som gjemmer seg, eller den som leter. Resten av apene gjør det motsatte, eller er med deg.
// seekers er hvor mange aper som leter mens du gjemmer deg, hiders hvor mange som gjemmer seg mens du leter, head sekunder til å gjemme seg,
// sharp hvor fort de legger merke til noe, og run farten når de har sett deg.
export const DISGUISES = {
  apes: 5, hearts: 3,
  rounds: [
    { you: 'hide', seekers: 2, head: 22, time: 45, sharp: 0.7, run: 1.5 },
    { you: 'seek', hiders: 4, head: 9, time: 100, sly: 0.3 },
    { you: 'hide', seekers: 3, head: 18, time: 60, sharp: 1, run: 1.8 },
    { you: 'seek', hiders: 5, head: 9, time: 95, sly: 0.7 },
  ],
  still: 1, near: [6, 1], close: [3, 3], // poeng i sekundet for å stå stille, og hvor mye mer når noen som leter er så nær
  dare: 10, daring: 9, lasted: 50,       // poeng for å lage lyd når noen er nærmere enn daring, og for å holde ut runden
  find: 40, wrong: 4,                    // poeng for hver du finner, og sekunder du mister når det bare var en ting
};

// Golden Ape: alle mot alle. Tidene er i sekunder, avstandene i meter, og liv og skade i hjerter.
export const DUEL = {
  bots: 4, time: 240, health: 4,
  heal: { after: 6, speed: 0.6 }, bananas: 3,   // så lenge etter et treff du begynner å bli bedre, og hva bananene gir
  safe: 1.6, away: 3, quick: 4,                 // urørlig når du kommer inn, borte når du er dunket, og så tett må to dunk være for å telle som to på rad
  harm: { pistol: 1, stor: 2, nøtt: 2.5, rakett: 4, dask: 2 }, self: 0.5,
  rounds: { start: 24, box: 20, most: 40, heavy: 3 }, nuts: { start: 1, pile: 2, most: 4 }, rockets: 2,
  again: { ammo: 14, nuts: 18, bazooka: 38, bananas: 22 },
  blast: { nøtt: 2.3, rakett: 3, stor: 1.5 }, fuse: 1.1,
  gold: { first: 55, again: 40, last: 20, lies: 22, lasts: 22, tough: 0.5, prize: 3 },
  // Slik skyter apene: farten på kulene, sekunder mellom skuddene og mellom rekkene, og hvor skjevt de sikter i radianer.
  bolt: 12, shots: [2, 4], every: 0.42, rest: [0.9, 2.2], miss: [0.06, 0.18], onYou: 2,
};
