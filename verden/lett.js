// Hvor lett spillet er. Alt som gjelder tid, liv, luft og hvor mange monstre det er, står her på ett sted.
export const TIME = 480;       // sekunder kraftfeltet rundt lobbyen holder
// Sekunder på klokka på de andre kartene, før tempo.js retter dem etter spilleren. I arenaen går den bare mens dere slåss, og gladiatorkampene har ingen.
export const TIMES = { havet: 420, ruinbyen: 540, storm: 390, oya: 420, bum: 480, arena: 600, kopiene: 420, romskip: 420 };
export const LEAST = 180;      // mister du et liv, har du minst så lang tid igjen
export const HURRY = 60;       // da begynner det å haste, med alarm, rød klokke og full musikk
export const SPARE = 35;       // sekunder som er igjen når du kommer deg ut, hvis klokka treffer. Se tempo.js
export const LIVES = 5;
export const AIR = 75;         // sekunder du klarer deg under vann
export const SHORT = 16;       // da begynner det å haste
export const PARTS = 2;        // så mange deler mangler transformatoren i ruinbyen
export const TITAN = 10;       // sekunder før titanen begynner å lete etter deg
export const GLANCE = 1;       // hvor fort titanen oppdager deg. Halvparten er dobbelt så snilt
export const RUNES = 3;        // så mange runesteiner mangler porten på øya
export const GUARDS = 4;       // så mange vakter går patrulje på øya
export const SEEN = 1;         // hvor fort du blir oppdaget på øya. Halvparten er dobbelt så snilt
export const ROCKETS = 9;      // så mange raketter tåler blekkspruten i stormen. Kampen har tre deler, og hver del er en tredel av dem
export const HULL = 7;         // så mange støt tåler båten
export const PRANKS = 1;       // så mange av husene har noe som venter på deg

// Kopiene av apene som slipper ut når du velger feil. health er slagene de tåler, chase farten når de jager, i meter i sekundet,
// calm sekundene du får i fred etter et tap, og loose når de to siste bryter seg ut etter at porten har åpnet.
export const COPIES = { health: 3, chase: 1.7, calm: 12, loose: [4, 20], stamina: 8, breath: 9 };

// Hvor mange monstre som er på hvert kart. Der det ikke står noe, bestemmer kartet selv.
export const MONSTERS = { 'martins-kart': 1, bum: 1, romskip: 2 };

// Den første banen er den letteste: monsteret er tregt, ser og hører dårlig, og gir seg fort. Se monstre/jeger.js.
export const GENTLE = { 'martins-kart': { walk: 0.9, chase: 1.45, sight: 7, hearing: 2.5, memory: 2.5, stamina: 6, breath: 24, calm: 25, closer: 0.4 } };

// Så langt fra start kan tingene ligge, i ruter, og så langt det skal være mellom to like.
export const REACH = { 'martins-kart': { far: 20, apart: 5 }, romskip: { apart: 14 } };
