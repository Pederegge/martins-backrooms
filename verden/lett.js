// Hvor lett spillet er. Alt som gjelder tid, liv, luft og hvor mange monstre det er, står her på ett sted.
export const TIME = 480;       // sekunder kraftfeltet rundt lobbyen holder
// Sekunder på klokka på de andre kartene. I arenaen går den bare mens dere slåss, og gladiatorkampene har ingen.
export const TIMES = { havet: 420, ruinbyen: 540, storm: 180, oya: 480, bum: 480, arena: 600, romskip: 360 };
export const LEAST = 180;      // mister du et liv, har du minst så lang tid igjen
export const HURRY = 60;       // da begynner det å haste, med alarm, rød klokke og full musikk
export const LIVES = 5;
export const AIR = 75;         // sekunder du klarer deg under vann
export const SHORT = 16;       // da begynner det å haste
export const LEVERS = 2;       // så mange håndtak åpner muren i ruinbyen
export const TITAN = 14;       // sekunder før titanen kommer
export const GUARDS = 3;       // så mange vakter passer på portalen på øya
export const HULL = 7;         // så mange støt tåler båten
export const PRANKS = 1;       // så mange av husene har noe som venter på deg

// Hvor mange monstre som er på hvert kart. Der det ikke står noe, bestemmer kartet selv.
export const MONSTERS = { 'martins-kart': 1, bum: 1, romskip: 2 };

// Den første banen er den letteste: monsteret er tregt, ser og hører dårlig, og gir seg fort. Se monstre/jeger.js.
export const GENTLE = { 'martins-kart': { walk: 0.9, chase: 1.45, sight: 7, hearing: 2.5, memory: 2.5, stamina: 6, breath: 24, calm: 25, closer: 0.4 } };

// Så langt fra start kan tingene ligge, i ruter, og så langt det skal være mellom to like.
export const REACH = { 'martins-kart': { far: 20, apart: 5 } };
