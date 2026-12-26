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
export const COPIES = { health: 3, chase: 1.7, stamina: 8, breath: 9 };

// Hvor mange monstre som er på hvert kart. Der det ikke står noe, bestemmer kartet selv.
export const MONSTERS = { 'martins-kart': 3, bum: 2, romskip: 3 };

// Den første banen er den letteste: monstrene er trege, ser og hører dårlig, og gir seg fort. Se monstre/jeger.js.
// På romskipet får du litt mer fred, for der er det også hender ovenfra. Bare ett av dem jager deg om gangen. restless er hvor lenge det går uten å ha sett deg før det går dit du er. turns er sekunder de andre venter etterpå, og later hvor mye lenger hvert av dem går rundt før det bryr seg om deg.
export const GENTLE = { 'martins-kart': { walk: 1, chase: 1.45, sight: 8, hearing: 3, memory: 3.5, stamina: 6, breath: 22, calm: 25, closer: 0.4, turns: 14, later: 25, restless: 42, notice: 1.6 }, bum: { calm: 14, breath: 12, restless: 20 }, romskip: { calm: 18, turns: 4, breath: 12, restless: 20 } };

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
// helpers er de små som er med, danger og pace hvor farlige og hissige de er.
export const BOSSES = {
  lives: 5, power: 1, rest: 6,
  order: [
    { kind: 'golemboss', name: 'The rock', danger: 0.1, pace: { pause: 0.8 }, prize: 'sverddel' },
    { kind: 'sagboss', name: 'The saw', danger: 0.1, pace: { pause: 0.7 }, prize: 'liv' },
    { kind: 'bamseboss', name: 'The teddy', danger: 0.15, pace: { pause: 0.6 }, prize: 'evne' },
    { kind: 'edderkoppboss', name: 'The spider', danger: 0.25, pace: { pause: 0.45, windup: 0.9, firm: 1.2 }, prize: 'sverddel' },
    { kind: 'kraken', name: 'The kraken', blows: 32, danger: 0.25, pace: { pause: 0.7, windup: 1, steady: 1 }, prize: 'liv' }, // se monstre/blekkampen.js
    { kind: 'bukkboss', name: 'The ram', danger: 0.3, pace: { pause: 0.4, windup: 0.9, steady: 1, firm: 1.3 }, prize: 'evne' },
    { kind: 'skjoldboss', name: 'The warrior', danger: 0.4, helpers: ['kryper'], pace: { pause: 0.35, windup: 0.85, steady: 1, together: 2, firm: 1.4 }, prize: 'liv' },
    { kind: 'sagmannboss', name: 'Saw monster', danger: 0.45, pace: { pause: 0.32, windup: 0.85, steady: 1, firm: 1.5 }, prize: 'sverddel' },
    { kind: 'ormboss', name: 'The worm', danger: 0.5, pace: { pause: 0.3, windup: 0.8, steady: 1, firm: 1.6 }, prize: 'evne' },
    { kind: 'mutantboss', name: 'The mutant', danger: 0.55, pace: { pause: 0.28, windup: 0.8, steady: 1, firm: 1.6 }, prize: 'liv' },
    { kind: 'romboss', name: 'The alien', danger: 0.6, helpers: ['kryper', 'kryper'], pace: { pause: 0.25, windup: 0.78, steady: 1, together: 2, firm: 1.7 }, prize: 'liv' },
    { kind: 'kjempeboss', name: 'The giant', danger: 0.7, helpers: ['liten', 'kryper'], pace: { pause: 0.2, windup: 0.72, steady: 1, together: 2, firm: 2 }, prize: 'liv' },
    { kind: 'titan', name: 'The titan', blows: 70, danger: 0.7, helpers: ['kryper'], pace: { pause: 0.4, windup: 0.8, steady: 1 } }, // se monstre/kjempekamp.js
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

// Navnet på modusen der alle er mot alle. Det står bare her. Nøkkelen er duell, og den endres ikke, for den er i lagringen til folk.
export const DUEL_NAME = 'Gun Ape PvP';
// Alle mot alle. Tidene er i sekunder, avstandene i meter, og liv og skade i hjerter.
export const DUEL = {
  bots: 3, time: 240, health: 4,
  heal: { after: 6, speed: 0.6 }, bananas: 3,   // så lenge etter et treff du begynner å bli bedre, og hva bananene gir
  safe: 2.6, away: 4.5, quick: 4,                 // urørlig når du kommer inn, borte når du er dunket, og så tett må to dunk være for å telle som to på rad
  harm: { pistol: 1, stor: 2, nøtt: 2.5, rakett: 4, dask: 1.5, sverd: 2, hammer: 4, spyd: 3, pil: 3, granat: 4, skjold: 1 }, self: 0.5,
  rounds: { start: 24, box: 20, most: 40, heavy: 3 },
  // Det du bærer i tillegg til pistolen: hva du begynner med, hva du får når du finner det, og det meste du kan ha.
  carry: {
    nuts: { start: 1, pile: 2, most: 4 }, pines: { start: 1, pile: 2, most: 3 }, spears: { start: 0, pile: 2, most: 3 }, arrows: { start: 0, pile: 4, most: 4 }, rockets: { start: 0, pile: 2, most: 2 },
    sword: { start: 0, pile: 1, most: 1 }, hammer: { start: 0, pile: 1, most: 1 }, shield: { start: 0, pile: 1, most: 3 },
  },
  again: { ammo: 14, nuts: 18, bananas: 22, pines: 20, spears: 20, bow: 32, bazooka: 38, sword: 26, hammer: 34, shield: 30 },
  blast: { nøtt: 2.3, granat: 3, rakett: 3, stor: 1.5, pil: 1.8 }, fuse: 1.1, pine: 2,   // pine er lunta på ananasen, fra den slippes
  melee: { reach: 1.35, ready: 0.5 },             // så langt når et slag fra en av apene, og så lenge ser du at det kommer
  gold: { first: 55, again: 40, last: 20, lies: 22, lasts: 22, tough: 0.5, prize: 3 },
  // Slik skyter apene: farten på kulene, sekunder mellom skuddene og mellom rekkene, og hvor skjevt de sikter i radianer.
  bolt: 12, shots: [2, 4], every: 0.42, rest: [0.9, 2.2], miss: [0.06, 0.18], onYou: 1,
  // Du skal rekke å se dem: de kommer inn så langt unna, i ruter å gå. Er de utenfor synet ditt, roper de og venter så lenge før de skyter, og da bommer de mer.
  // calm er pausen du får etter at noen har skutt på deg.
  fair: { far: 6, side: 0.95, warn: 1.7, miss: 1.7, calm: 1.1 },
};
