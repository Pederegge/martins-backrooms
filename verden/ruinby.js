// Ruinbyen: kartet, og alt du ser der. Du kommer inn i sør (høy z) og skal nordover til porten i muren og stranden bak den.
import * as THREE from 'three';
import { rooms } from './ruinrom.js';
import { CELL, LAMP_COLOURS } from './bane.js';
import { standing } from './portaler.js';
import { addSecrets } from './skjult.js';
import { Terrain, bumps } from './terreng.js';
import { facade } from './bymur.js';
import { parted } from './naert.js';
import { shipwreck } from './skipsvrak.js';
import { RICH } from './svake.js';
import { shared } from './flater.js';
import { loadMaterials } from './verden.js';
import * as ruinlys from './ruinlys.js';
import { LEVEL } from './sjo.js';
import { makeTitan } from '../monstre/titan.js';
import { makeKraken } from '../monstre/blekksprut.js';
import { loadFoam } from './bolger.js';
import { Sea } from './sjo.js';
import { loadRoom, surface } from './ruinflate.js';
import { LAMP, WARN } from './ruinlys.js';
import { Roads, tallest } from './titanvei.js';
import { car, column, drift, lump, roll, ruin, slab, smooth } from './ruinhus.js';
import { Fires } from './bakkelys.js';
import { Things, footing, loadThings } from './uteting.js';
import { Parrots, loadBeasts } from './dyr.js';
import { legs, overgrown, wheel } from './landemerker.js';
import { FIRES, LANTERNS, SHORELINE, litter } from './gaterot.js';
import { Pile, Puffs, air, cards, falling, grit, many, picture, setMood, skyDome } from './ruinlys.js';

export const [WIDE, LONG] = [64, 152];
export const SHORE = 9;          // z der sjøen begynner
export const WALL = { z0: 28, z1: 32, high: 42 }; // titanen er 26 meter, og skal ikke komme over
export const GATE = { x0: 28, x1: 36, high: WALL.high - 0.6 }; // porten går helt opp, så titanen kommer gjennom når den er åpen
const GULLS = [[30.1, 0, 1.18], [33.9, 5, 1.25], [30.1, 7.5, 1.3], [24.4, 12.6, 1.02], [39.8, 13.2, 0.9], [12.6, 9.6], [46.4, 13], [20, 16.4], [51.4, 14.2]]; // der måkene sitter: x, z og høyden
export const JETTY = { x0: 30, x1: 34, z0: 0, z1: 10, h: 0.55 };
export const START = { x: 16, y: 73, turn: 0 };
export const BEACH = { x: 16, y: 7, turn: 0 }; // et stykke fra porten, for titanen kommer ut der

// Transformatoren som mangler deler, og bryteren ved porten. Transformatoren står under tak, så der er du trygg mens du reparerer.
export const STATION = { x: 42, z: 91.2, roof: [39.5, 87.5, 46, 93], high: 2.9 };
// Kablene på bakken: én fra start til transformatoren, og én fra den til porten.
export const CABLES = [
  [[34, 143], [37.2, 138], [37.4, 126], [37.3, 112], [37.5, 98], [38.6, 91.8], [40.6, 91.4]],
  [[40.6, 90.9], [38.4, 90.4], [37.3, 86], [37.5, 74], [37.2, 60], [37.5, 46], [37.6, 37], [36.6, 33]],
];
// Stedene en del kan ligge. Den første er på hver sin side av byen før maskinen, og den neste langt bortenfor. Alle er på bakken og synes fra gata.
export const PARTS = [
  [{ x: 8.8, z: 118.4, h: 0, name: 'i gata mot vest' }, { x: 54, z: 114.4, h: 0, name: 'under motorveien' }],
  [{ x: 8.5, z: 54, h: 0, name: 'langt vest' }, { x: 53.5, z: 54, h: 0, name: 'langt øst' }, { x: 30.6, z: 56, h: 0, name: 'nesten ved muren' }],
];
// Der jerrykannen kan ligge på stranden.
export const CANS = [[9.7, 22.9], [52.2, 23.9], [44.6, 12.6], [18.2, 13], [57, 15]];
// Skurene og skrogene på stranden: x, z, hvilken vei de står, og hvor lange skrogene er.
const SHEDS = [[10, 22.6, 0.3], [52, 23.6, -0.25]];
const HULLS = [[47.4, 14.2, 0.5, 7], [15, 14.6, 2.4, 5.4], [58, 17, 1.4, 6]];
export const STONES = [[29, 142], [35, 131], [9, 126], [47, 131], [56, 128], [15, 115], [21, 103], [36, 112], [27, 95], [9, 88], [45, 87], [57, 88], [55, 81], [51, 68], [29, 80], [36, 62], [19, 82], [19, 70], [15, 58], [24, 48], [43, 72], [45, 57], [44, 42], [30, 38], [12, 40], [8, 52], [56, 48]];

// Småtak av betong og blikk: x og z midt på. De står tett nok til at du rekker fra det ene til det neste.
const SHELTERS = [
  [14, 133.5], [46.5, 134], [29, 127.5], [35.4, 117], [7, 121], [9, 104.5], [28.4, 95.5], [7.2, 86], [29, 82.5], [35.8, 78.5], [7, 74.5], [28.4, 65.5], [9, 61.5],
  [35.6, 58], [7, 48.5], [29, 46], [19, 35.6], [41.5, 40.5], [54, 50], [55.5, 36.5], [54, 89],
];

// Ramper og dekk.
const PIECES = [
  // Motorveien på søyler langs østsiden. Den er brukket på midten, men man kommer over.
  { x0: 50, x1: 56, z0: 118, z1: 132, h0: 4.4, h1: 0, along: 'z', solid: true, kind: 'vei' },
  { x0: 50, x1: 58, z0: 100, z1: 118, h0: 4.4, h1: 4.4, along: 'z', kind: 'vei' },
  { x0: 54, x1: 58, z0: 94, z1: 100, h0: 4.4, h1: 4.4, along: 'z', kind: 'vei' },
  { x0: 50, x1: 58, z0: 70, z1: 94, h0: 4.4, h1: 4.4, along: 'z', kind: 'vei' },
  { x0: 52, x1: 58, z0: 56, z1: 70, h0: 0, h1: 4.4, along: 'z', solid: true, kind: 'vei' },
  // Haugen av ras over hovedgata.
  { x0: 28, x1: 38, z0: 106, z1: 114, h0: 2.2, h1: 0, along: 'z', solid: true, kind: 'ras' },
  { x0: 28, x1: 38, z0: 98, z1: 106, h0: 0, h1: 2.2, along: 'z', solid: true, kind: 'ras' },
  // Parkeringshuset: opp, bortover, opp igjen og ned en veltet vegg.
  { x0: 12, x1: 16, z0: 72, z1: 84, h0: 3.2, h1: 0, along: 'z', solid: true, kind: 'plate' },
  { x0: 12, x1: 26, z0: 46, z1: 72, h0: 3.2, h1: 3.2, along: 'z', kind: 'plate' },
  { x0: 22, x1: 26, z0: 50, z1: 62, h0: 3.2, h1: 6.4, along: 'z', kind: 'plate' },
  { x0: 12, x1: 26, z0: 62, z1: 78, h0: 6.4, h1: 6.4, along: 'z', kind: 'plate' },
  { x0: 26, x1: 34, z0: 70, z1: 76, h0: 6.4, h1: 0, along: 'x', solid: true, kind: 'plate' },
  // Kanalen: ned, langs bunnen og opp igjen.
  { x0: 42, x1: 46, z0: 74, z1: 84, h0: -2.2, h1: 0, along: 'z', solid: true, dug: true, kind: 'kanal' },
  { x0: 42, x1: 46, z0: 54, z1: 74, h0: -2.2, h1: -2.2, along: 'z', solid: true, dug: true, kind: 'kanal' },
  { x0: 42, x1: 46, z0: 44, z1: 54, h0: 0, h1: -2.2, along: 'z', solid: true, dug: true, kind: 'kanal' },
  // Taket over rommet i ruinen. Dit opp kommer du ikke.
  { x0: 14, x1: 24, z0: 96, z1: 124, h0: 3.3, h1: 3.3, along: 'z', kind: 'tak' },
  // Småtakene du kan løpe mellom når titanen leter.
  ...SHELTERS.map(([x, z, h = 2.25]) => ({ x0: x - 2, x1: x + 2, z0: z - 1.8, z1: z + 1.8, h0: h, h1: h + 0.25, along: 'x', kind: 'skjul' })),
  { x0: STATION.roof[0], x1: STATION.roof[2], z0: STATION.roof[1], z1: STATION.roof[3], h0: STATION.high, h1: STATION.high, along: 'z', kind: 'tak' },
  // Brygga, med en landgang opp fra sanden.
  { x0: JETTY.x0, x1: JETTY.x1, z0: JETTY.z1, z1: 14, h0: JETTY.h, h1: -0.1, along: 'z', solid: true, kind: 'brygge' },
  { x0: JETTY.x0, x1: JETTY.x1, z0: JETTY.z0, z1: JETTY.z1, h0: JETTY.h, h1: JETTY.h, along: 'z', solid: true, kind: 'brygge' },
];

// Stolpene brygga står på: x, z og toppen.
const moorings = () => [0, 2.5, 5, 7.5, 10].flatMap((z) => [JETTY.x0 + 0.1, JETTY.x1 - 0.1].map((x) => [x, z, 1.1 + 0.3 * roll(z + x)]));
const KIST = [[JETTY.x0 + 0.6, JETTY.h + 0.02, 3.4], { turn: 0.2 }]; // kassen på brygga

// Alt innenfor murene er åpent. Det som er i veien, er veggene, søylene og kantene du ser.
const OPEN = [[0, 32, WIDE, LONG], [GATE.x0, WALL.z0, GATE.x1, WALL.z1], [0, 2, WIDE, 28], [JETTY.x0, 0, JETTY.x1, 10]]; // stranden går helt ut i sjøen, for der kan du svømme

// Gatene, der titanen går og leter.
const STREETS = [
  [22, 138, 42, 152], [4, 128, 60, 140],                 // plassen der du kommer inn, og gata på tvers
  [4, 36, 12, 140], [26, 32, 38, 140], [50, 44, 60, 140], // tre gater nordover
  [4, 84, 60, 92],                                      // tverrgata på midten
  [14, 96, 24, 124], [12, 104, 14, 108], [24, 112, 26, 116], // rommet i ruinen, med en dør på hver side
  [12, 46, 26, 84], [42, 44, 46, 84],                   // parkeringshuset og kanalen
  [4, 32, 60, 44],                                      // plassen foran muren
];

// Bilvrak og store steiner man går over.
const CARS = [[31, 134, 0.4], [36.4, 121, 1.9], [28.2, 90, 2.7], [35.5, 93.5, 0.2], [8, 112, 1.5], [57.6, 63, 1.4], [30, 52, 0.9], [47, 38, 2.2], [15, 37, 0.3], [9.6, 70, 1.2], [34.5, 66, 2.1]];
const ROCKS = [[24.5, 131.5, 0.9, 1.1], [41, 136, 1.1, 1.3], [5.5, 100, 0.8, 0.9], [10.8, 92, 0.9, 1.1], [58.4, 108, 0.7, 1], [27.6, 60, 0.9, 1.2], [36.7, 46, 0.8, 0.9], [21, 39, 1, 1.3], [53, 40, 1.1, 1.2], [11, 25, 1.2, 1.4], [40, 20, 1, 1.1], [24, 16, 0.8, 0.8], [55, 25, 1.3, 1.6]];
// Klipper på hver side av stranden, så du ser at den slutter der. x, z, bredde og høyde.
const CLIFFS = [0, 1].flatMap((s) => Array.from({ length: 9 }, (_, i) => { const r = 2.1 + 0.7 * roll(i * 3 + s); return [(s ? WIDE : 0) + (s ? 1 : -1) * r * 0.55, 8.4 + i * 2.35, r, 3.2 + 2.6 * roll(i * 5 + s)]; }));
const POSTS = [[25.2, 136], [40.6, 128.6], [38.6, 84.6], [25.6, 93], [38.7, 97.5], [5, 118], [5, 94], [5, 74], [5, 54], [49.4, 85], [25, 43], [40, 43]];
// Søylene under motorveien og i parkeringshuset. De tåler vekten av en titan, så under der er du trygg.
const PILLARS = [
  ...[116, 108, 101, 93, 86, 78, 71.5].flatMap((z) => [[51, z, 4], [57, z, 4]]),
  ...[47, 54, 61, 69].flatMap((z) => [[13, z, 2.85], [19, z, 2.85], [25.2, z, 2.85]]),
  ...[63, 70, 77].flatMap((z) => [[12.6, z, 6], [21, z, 6]]),
  ...[100, 108, 116].map((z) => [19, z, 2.9]),
  ...[96.6, 104.5, 112, 117, 123.4].flatMap((z) => [[14.5, z, 2.9], [23.5, z, 2.9]]),
  ...SHELTERS.flatMap(([x, z, h = 2.25]) => [[-1.8, -1.6], [1.8, -1.6], [-1.8, 1.6], [1.8, 1.6]].map(([a, b]) => [x + a, z + b, h, 0.17])),
  ...[[39.8, 87.8], [45.7, 87.8], [45.7, 92.7]].map(([x, z]) => [x, z, STATION.high, 0.17]),
];

const base = bumps(WIDE, LONG, 2, (x, z) => {
  const wild = 0.16 * Math.sin(x * 0.61 + z * 0.23) + 0.13 * Math.sin(z * 0.47 - x * 0.31 + 2) + 0.12 * (roll(x * 3.1 + z * 7.7) - 0.5);
  if (z > WALL.z1) return wild * smooth(WALL.z1, 44, z);
  // Stranden er en slak bakke ned mot vannet, med noen sanddyner. Der brygga står, er det dypt nok til at sanden aldri kommer fram mellom bølgene.
  return wild * 0.8 * smooth(SHORE, 20, z) * smooth(WALL.z1, 26, z) + 0.35 * smooth(16, 24, z) * smooth(WALL.z0 + 2, 25, z) - 0.55 * smooth(17, 7, z) - 3.6 * smooth(9, 1, z);
});

export async function map() {
  const { City } = await import('./ruinkapittel.js');
  // Hva av husene som er i veien nede på gata. Regnes ut av det samme som tegner dem.
  const solid = { walls: [], posts: [], floors: [], top: 12.6 };
  const rooms = [];
  for (const [n, [x0, z0, x1, z1, floors, more = {}]] of HOUSES.entries()) {
    if (!floors) continue;
    ruin({}, x0, z0, x1, z1, floors, n * 31 + 3, more, solid);
    if (!more.low) rooms.push({ x0, z0, x1, z1, high: 2.9 });
  }
  // Husene ytterst står inntil kanten av byen. Baksiden er tett i alle høyder, så ingen drar seg ut gjennom vinduene og blir sittende i den smale stripen bak.
  for (const [x0, z0, x1, z1, floors] of HOUSES) {
    if (!floors || (x0 > 1 && x1 < WIDE - 1)) continue;
    const x = x0 > 1 ? x1 : x0;
    solid.walls.push(Object.assign([x, z0, x, z1, -2, 42], { slick: true }));
  }
  for (const { walls, floor } of HULLS.map(hull)) { solid.walls.push(...walls); solid.floors.push(floor); }
  // Skurene har vegger på tre sider, og åpningen vender mot porten.
  for (const [x, z, a] of SHEDS) {
    rooms.push({ x0: x - 2.4, z0: z - 2, x1: x + 2.4, z1: z + 2, high: base.at(x, z) + 2.3, open: true }); // under taket ser ikke titanen deg
    const at = (u, v) => [x + u * Math.cos(a) + v * Math.sin(a), z - u * Math.sin(a) + v * Math.cos(a)];
    const roof = (px, pz) => { // taket heller litt framover
      const [u, v] = [(px - x) * Math.cos(a) - (pz - z) * Math.sin(a), (px - x) * Math.sin(a) + (pz - z) * Math.cos(a) + 0.2];
      return Math.abs(u) < 2.3 && Math.abs(v) < 1.7 ? base.at(x, z) + 2.4 - 0.14 * v : base.at(px, pz);
    };
    solid.floors.push({ x0: x - 2.9, x1: x + 2.9, z0: z - 2.7, z1: z + 2.7, at: roof });
    for (const [p, q] of [[at(-2, -1.5), at(2, -1.5)], [at(-2, -1.5), at(-2, 1.5)], [at(2, -1.5), at(2, 1.5)]]) solid.walls.push([...p, ...q, base.at(x, z) - 0.5, base.at(x, z) + 2.2]);
  }
  // Tårnene ved porten, på begge sider av muren.
  for (const s of [-1, 1]) for (const [z, back] of [[32.85, 31.8], [27.15, 28.2]]) {
    const [x0, x1] = [GATE.x0 + 4 + s * 5.9 - 1.55, GATE.x0 + 4 + s * 5.9 + 1.55];
    solid.walls.push([x0, z, x1, z, -1, 42], [x0, back, x0, z, -1, 42], [x1, back, x1, z, -1, 42]);
  }
  const trunks = [
    ...solid.posts,
    ...rot().trunks,
    ...cliffs().flatMap((set) => footing(...set, base.at, { top: 9 })).map((t) => ({ ...t, r: t.r + 0.2 })), // dem kommer du ikke opp på
    ...rocks().filter(([, [, , z]]) => z < WALL.z0).flatMap((set) => footing(...set, base.at)),
    ...shoreline().flatMap((set) => footing(...set, base.at)),
    ...footing('kasse', ...KIST, base.at),
    ...moorings().map(([x, z, top]) => ({ x, z, r: 0.12, top })),
    ...POSTS.map(([x, z]) => ({ x, z, r: 0.17, top: 9 })),
    ...PILLARS.map(([x, z, top, r = 0.36]) => ({ x, z, r, top })),
    ...[-0.8, 0, 0.8].map((s) => ({ x: STATION.x + s, z: STATION.z + 0.5, r: 0.62, top: 2.2 })),
    { x: STATION.x + 2.6, z: STATION.z - 0.2, r: 0.3, top: 1 },
  ];
  // Bilvrakene og steinene i gatene er ikke i veien. Du går rett over dem.
  const mounds = [
    ...CARS.flatMap(([x, z, a]) => [-1.4, 0, 1.4].map((s) => ({ x: x + Math.cos(a) * s, z: z - Math.sin(a) * s, r: 0.7, high: s ? 0.8 : 1.28 }))),
    ...ROCKS.filter(([, z]) => z > WALL.z1).map(([x, z, r, h]) => ({ x, z, r, high: h })), // på stranden er de i veien, for der er det god plass
  ];
  const bane = new Terrain({ name: 'The ruined city', key: 'ruinbyen', wide: WIDE / CELL, long: LONG / CELL, ground: base.at, open: OPEN, pieces: PIECES, start: START, trunks, mounds, walls: solid.walls.filter((w) => w[4] < 1 && w[5] > 0.6), rooms, streets: STREETS, houses: solid, climb: true });
  backs(bane);
  addSecrets(bane);
  bane.marks = 2; // bare et par håndavtrykk der du står, ellers ble hele gata full
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new City(quest);
  bane.gate(true);
  bane.air = 'by';
  swimmable(bane);
  return bane;
}

// Veggene du møter når du kommer gående under et dekk. De fire første tallene i hver er streken, så hvor den begynner og slutter i høyden, tykkelsen, og hvor høyt du stiger over den.
function backs(bane) {
  const put = (w) => { for (let j = Math.floor((Math.min(w[1], w[3]) - 0.8) / CELL); j <= Math.floor((Math.max(w[1], w[3]) + 0.8) / CELL); j++) for (let i = Math.floor((Math.min(w[0], w[2]) - 0.8) / CELL); i <= Math.floor((Math.max(w[0], w[2]) + 0.8) / CELL); i++) bane.grid[j * bane.wide + i]?.walls.push(w); };
  for (const p of PIECES) {
    const [low, high] = [Math.min(p.h0, p.h1), Math.max(p.h0, p.h1)];
    const { x0, x1, z0, z1 } = p;
    if (p.dug || high < 2 || high - low < 2) continue;
    // Baksiden av en rampe som møter et dekk i samme høyde, for eksempel under motorveien. Oppe er det ingen kant der.
    const [x, z] = p.h0 > p.h1 ? [x0, z0] : [x1, z1];
    if (p.solid) { put(p.along === 'x' ? [x, z0, x, z1, -1, high, 0.04, 0.65] : [x0, z, x1, z, -1, high, 0.04, 0.65]); continue; }
    // En skrå plate med luft under: sidene av den til det er plass til hodet, og en strek på tvers der.
    const at = (h) => z0 + ((h - p.h0) / (p.h1 - p.h0)) * (z1 - z0);
    const end = low + 1.3;
    for (let h = low + 0.4; h < end; h += 0.1) for (const side of [x0, x1]) put([side, at(h), side, at(h + 0.1), h - 0.4, h + 0.1, 0.04, 0.42]);
    put([x0, at(end), x1, at(end), low + 0.5, end, 0.04, 0.42]);
  }
}

// Ytterst på stranden er det så dypt at du flyter og kan dykke. Bakken er så dyp ved SWIM at øynene dine er i flaten når du går ut dit.
export const SWIM = 8;
function swimmable(bane) {
  const land = bane.groundAt.bind(bane);
  // På brygga er det ikke vann, så lenge du er oppe på den.
  const deck = (x, z) => x >= JETTY.x0 && x < JETTY.x1 && z < JETTY.z1 && bane.eyes() > JETTY.h + 0.3;
  const wet = (x, z) => z >= 0 && z < SWIM && x >= 0 && x < WIDE && !deck(x, z);
  bane.waterAt = (x, y) => (wet((x + 0.5) * CELL, (y + 0.5) * CELL) ? 2 : 0);
  bane.depthAt = (x, y) => (bane.waterAt(x, y) ? -base.at((x + 0.5) * CELL, (y + 0.5) * CELL) : 0);
  bane.groundAt = (x, z) => (wet(x, z) ? Math.max(0, land(x, z)) : land(x, z)); // der du svømmer, er det flaten som gjelder
}

// Porten er stengt til strømmen er på og bryteren er dratt ned.
// gap er hvor langt hver dør har kommet fra midten, så du ikke går gjennom en dør som fortsatt er i veien.
// Bak dørene er det stengt i alle høyder, så ingen klatrer over.
Terrain.prototype.gate = function gate(shut, gap = 0) {
  for (let x = GATE.x0 / CELL; x < GATE.x1 / CELL; x++) this.shut[shut && Math.max(Math.abs(x * CELL - 32), Math.abs((x + 1) * CELL - 32)) > gap + 0.45 ? 'add' : 'delete'](`h ${x} ${(WALL.z1 - 2) / CELL}`);
  if (!this.leaves) {
    this.leaves = [-1, 1].map((s) => Object.assign([32, WALL.z1 - 0.95, 32 + s * 4.4, WALL.z1 - 0.95, -1, GATE.high], { slick: true }));
    for (const w of this.leaves) for (let x = GATE.x0 / CELL - 1; x <= GATE.x1 / CELL; x++) for (let z = WALL.z1 / CELL - 2; z <= WALL.z1 / CELL; z++) this.grid[z * this.wide + x].walls.push(w);
  }
  this.leaves.forEach((w, i) => { w[0] = 32 + (i ? 1 : -1) * (shut ? Math.min(4.3, Math.max(0, gap)) : 4.3); });
};

// --- Alt du ser ---

// Husene som står i kvartalene, innenfor det man kan gå på: x0, z0, x1, z1, etasjer.
const HOUSES = [
  [13, 93.5, 25, 127, 3, { open: [[13, 106], [25, 114]], low: 3.3 }],
  [39, 94, 49, 109, 8], [39, 113, 49, 127, 4],
  [27, 0, 0, 0, 0],
  [47, 58, 50, 83, 3, { firm: true, worn: 0.4 }], [38.6, 46, 41.6, 82, 5],
  [0.4, 104, 3.4, 134, 6], [0.4, 60, 3.4, 96, 4], [60.6, 96, 63.6, 134, 5], [60.6, 48, 63.6, 90, 7],
  [6, 141, 21, 151, 5], [43, 141, 58, 151, 7],
  [16.4, 78.6, 25.6, 83.6, 4],
];
// Det titanen ikke kan se gjennom. De øverste etasjene er så ødelagte at de ikke teller.
export const BLOCKS = HOUSES.filter((h) => h[4]).map(([x0, z0, x1, z1, floors, { high = 3.3, low = 0 } = {}]) => ({ x0, z0, x1, z1, high: low + floors * high * 0.7 }));
// Skyskraperne utenfor muren. De er bare omriss i tåka.
const WHEEL = { x: 9.5, y: 55, z: 30, r: 17 };
const FAR = [[-34, 118, 16, 15], [-22, 60, 14, 22], [-48, 84, 20, 12], [84, 110, 18, 19], [78, 66, 13, 27], [104, 84, 22, 14], [92, 30, 14, 11], [-30, 22, 15, 13], [14, 178, 17, 24], [50, 186, 20, 16], [-16, 170, 14, 13], [78, 164, 16, 20], [-70, 40, 24, 18], [118, 130, 22, 20]];

// Rotet i gatene. Det ligger aldri der du må fram, på en rampe eller oppå noe annet.
const rot = () => litter(HOUSES, base.at, (x, z) => x > 1.2 && x < WIDE - 1.2 && z > WALL.z1 + 1.5 && z < LONG - 1.5 && Math.hypot(x - 33, z - 147) > 4
  && !PIECES.some((p) => x > p.x0 - 0.6 && x < p.x1 + 0.6 && z > p.z0 - 0.6 && z < p.z1 + 0.6) && !HOUSES.some(([x0, z0, x1, z1, f]) => f && x > x0 - 0.2 && x < x1 + 0.2 && z > z0 - 0.2 && z < z1 + 0.2)
  && ![...PARTS.flat(), STATION].some((p) => Math.hypot(p.x - x, p.z - z) < 2.4) && !CABLES.flat().some(([a, b]) => Math.hypot(a - x, b - z) < 0.9) && !STONES.some(([a, b]) => Math.hypot(a - x, b - z) < 0.8));

// Spantene i et skrog som ligger på siden: rib(i, k) er et sted i skroget, i av HULL[0] langs det og k av HULL[1] rundt det.
const HULL = [9, 7];
function ribs(x, z, a, long) {
  const [parts, boards] = HULL;
  const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.1, a, 0.7, 'YXZ')).setPosition(x, base.at(x, z) + 0.62, z);
  return (i, k, grow = 1) => {
    const t = i / parts - 0.5;
    const w = 1.15 * Math.sqrt(Math.max(0.004, 1 - Math.max(0, (t + 0.12) / 0.62) ** 2.3)) * grow; // spiss i den ene enden
    const b = ((k / boards) * 2 - 1) * 1.45;
    return new THREE.Vector3(Math.sin(b) * w, 0.35 - Math.cos(b) * 1.05 * grow * (0.45 + 0.55 * w / 1.15 / grow) + 0.3 * Math.max(0, t) ** 1.5, t * long).applyMatrix4(turn).toArray();
  };
}
// Skroget slik du møter det: sidene er murer du kan klatre over, og inni står du på bordene. walls og floors er som i ruin().
const hull = ([x, z, a, long]) => {
  const rib = ribs(x, z, a, long), ground = base.at(x, z), walls = [];
  const out = ([px, , pz]) => (px - x) * Math.cos(a) - (pz - z) * Math.sin(a);
  for (const side of [0, 1]) {
    let last = null;
    for (let i = 0; i <= HULL[0]; i += 0.5) {
      const high = Array.from({ length: 12 }, (_, n) => rib(i, side ? HULL[1] - n / 3 : n / 3)).filter(([, y]) => y > ground + 0.42);
      if (!high.length) { last = null; continue; }
      const way = Math.sign(out(high[0]) - out(rib(i, HULL[1] / 2))) || 1;
      const far = high.reduce((p, q) => (out(q) * way > out(p) * way ? q : p)), near = high.at(-1), top = Math.max(...high.map((p) => p[1]));
      if (last) for (const [n, p] of [far, near].entries()) walls.push([last[n][0], last[n][2], p[0], p[2], ground - 1, Math.min(last[2], top)]); // utenfra, og innenfra der bordene blir for bratte
      // Endene er åpne lavt nede, og tette der spantet er høyere enn et skritt.
      if (!i || i === HULL[0] || !last) walls.push([near[0], near[2], far[0], far[2], ground - 1, top]);
      last = [far, near, top];
    }
  }
  // Høyden på bordene, i ruter på en desimeter.
  const [STEP, half] = [0.1, long / 2 + 1], n = Math.ceil((half * 2) / STEP), lie = new Float32Array(n * n).fill(Infinity);
  for (let i = 0; i <= HULL[0]; i += 0.08) for (let k = 0; k <= HULL[1]; k += 0.08) {
    const [px, py, pz] = rib(i, k), c = Math.floor((pz - z + half) / STEP) * n + Math.floor((px - x + half) / STEP);
    lie[c] = Math.min(lie[c], py);
  }
  const at = (px, pz) => {
    const y = lie[Math.floor((pz - z + half) / STEP) * n + Math.floor((px - x + half) / STEP)], low = base.at(px, pz);
    return y < Infinity ? Math.max(low, y + 0.03) : low;
  };
  return { walls, floor: { x0: x - half + STEP, x1: x + half - STEP, z0: z - half + STEP, z1: z + half - STEP, at } };
};

// Steinene, klippene og drivveden på stranden: navn, sted og hvordan de står. Det som tegnes og det du støter mot, er det samme.
const ROCK = [['mose', 2.7, 1.48], ['blokk', 2.5, 1.88], ['stein', 2.3, 1.22], ['mose2', 2.05, 1.76]];
const cliffs = () => CLIFFS.map(([x, z, r, h], n) => { const [name, wide, tall] = ROCK[n % 2 ? 1 : 3]; return [name, [x, -0.7, z], { turn: n * 1.7, size: Math.max((r * 2.2) / wide, (h * 0.95 + 0.7) / tall), tint: 0.9 }]; });
const rocks = () => ROCKS.map(([x, z, r, h], n) => { const [name, wide, tall] = ROCK[n % 4]; return [name, [x, base.at(x, z) - 0.14, z], { turn: n * 2.3, size: Math.max((r * 2.1) / wide, (h + 0.14) / tall), floor: base.at }]; });
const shoreline = () => SHORELINE.map(([name, x, z, turn, size]) => [name, [x, base.at(x, z) - ({ smaastein: 0.24, strandstein: 0.3, rot: 0.22 }[name] ?? 0.1), z], { turn, size, floor: name === 'smaastein' ? null : base.at }]);

const chunk = (z) => Math.min(4, Math.max(0, Math.floor(z / 31)));

export async function build(bane, renderer) {
  const rest = () => new Promise((done) => setTimeout(done));
  const names = ['puss', 'betong', 'grus', 'asfalt', 'rust'].flatMap((n) => [`by-${n}`, `by-${n}-r`]);
  const foam = loadFoam(renderer), wall = RICH ? import('./skyvegg.js').then((m) => m.loadWall()).catch((error) => console.error(error)) : null; // skyene i stormen
  const leaves = picture('jungel-blader', { repeat: false, renderer });
  const props = loadThings(renderer);
  const beasts = loadBeasts();
  const [, , woodMap, boardMap, cardMap, sandMap, ...maps] = await Promise.all([loadMaterials(renderer), loadRoom(renderer), picture('ruin-vegg', { renderer }), picture('hus-kledning', { renderer, along: 4 }), picture('ruin-kort', { repeat: false, renderer }), picture('sand', { renderer }),
    ...names.map((n) => picture(n, { renderer, colour: !n.endsWith('-r'), along: 4 }))]);
  const [puss, pussR, betong, betongR, grus, grusR, asfalt, asfaltR, rust, rustR] = maps;
  const group = new THREE.Group();
  const mats = {
    ground: surface({ map: asfalt, relief: asfaltR, over: grus, overRelief: grusR, bright: 1.9, deep: 1.1, dust: 0.25 }),
    sand: grit(sandMap, { shore: LEVEL + 0.02, pale: 0.42, bright: 1.15, side: THREE.FrontSide, relief: 0.05, ground: true }),
    things: surface({ map: (await props).map, bump: 0.03, bright: 1.6, dust: 0.3 }),
    soaked: surface({ map: (await props).map, bump: 0.05, bright: 1.25, dust: 0, wet: 0.9 }), // det samme bildet, gjennomvått
    wall: surface({ map: puss, relief: pussR, bright: 1.55, streaks: 0.5, dust: 0.35, side: THREE.DoubleSide }),
    concrete: surface({ map: betong, relief: betongR, bright: 1.9, streaks: 0.45, dust: 0.35, side: THREE.DoubleSide }),
    cliff: surface({ map: betong, relief: betongR, bright: 1.9, deep: 1.6, clear: 0.42, side: THREE.DoubleSide }),
    edge: surface({ map: grus, relief: grusR, bright: 1.5, deep: 1.3, dust: 0.15, side: THREE.DoubleSide }),
    chips: surface({ map: betong, relief: betongR, bright: 1.8, dust: 0.4, copies: true }),
    posts: surface({ map: rust, relief: rustR, bright: 1.7, dust: 0.3, copies: true }),
    cards: cards(cardMap, { sway: 0.5, bright: 0.42 }),
    iron: surface({ map: rust, relief: rustR, bright: 1.7, dust: 0.25, wet: 0.25, side: THREE.DoubleSide }),
    paint: surface({ map: betong, bright: 1.75, streaks: 0.4, dust: 0, wet: 0.45, side: THREE.DoubleSide }), // malt stål, til krigsskipene
    gear: surface({ map: rust, relief: rustR, bright: 2.1, dust: 0.2, wet: 0.4, lift: 0.55, side: THREE.DoubleSide }),
    wood: grit(boardMap, { pale: 0.45, bright: 1.8 }),
    far: grit(woodMap, { pale: 0.35, bright: 2.1 }),
  };
  const piles = Array.from({ length: 5 }, () => ({ ground: new Pile(), wall: new Pile(), concrete: new Pile(), edge: new Pile(), cards: new Pile(), iron: new Pile(), wood: new Pile() }));
  const sand = new Pile();

  // Bakken. Der det er gravd ned eller ligger en rampe, tegnes den ikke.
  for (let j = 0; j < LONG / 2; j++) for (let i = -8; i < WIDE / 2 + 8; i++) {
    const [x, z] = [i * 2, j * 2];
    if (PIECES.some((p) => p.dug && x >= p.x0 && x < p.x1 && z >= p.z0 && z < p.z1)) continue;
    const h = (a, b) => base.at(Math.min(WIDE, Math.max(0, a)), b);
    // Mørkere inntil husene.
    const shade = (a, b) => { let s = 1; for (const [x0, z0, x1, z1, f] of HOUSES) if (f) s = Math.min(s, 0.42 + 0.58 * smooth(-0.3, 3.4, Math.max(x0 - a, a - x1, z0 - b, b - z1))); return [s, s, s]; };
    const beach = z < WALL.z0;
    (beach ? sand : piles[chunk(z)].ground).quad([x, h(x, z + 2), z + 2], [x + 2, h(x + 2, z + 2), z + 2], [x + 2, h(x + 2, z), z], [x, h(x, z), z],
      [[x, z + 2], [x + 2, z + 2], [x + 2, z], [x, z]].map(([a, b]) => (beach ? [1, 1, 1].map((c) => c * (0.45 + 0.55 * smooth(SHORE - 1, SHORE + 6, b))) : shade(a, b))), null, beach ? 1 / 2.8 : 1 / 3.4);
  }
  await rest();
  const inside = []; // rommene bak vinduene høyt oppe
  for (const [n, h] of HOUSES.entries()) {
    if (!h[4]) continue;
    const [x0, z0, x1, z1, floors, more = {}] = h;
    const pile = piles[chunk((z0 + z1) / 2)];
    ruin({ ...pile, inside }, x0, z0, x1, z1, floors, n * 31 + 3, more);
    // Grus langs veggene, der man ikke går.
    if (!more.open) for (const [ax, az, bx, bz] of [[x1, z0 - 0.3, x0, z0 - 0.3], [x0, z1 + 0.3, x1, z1 + 0.3], [x0 - 0.3, z0, x0 - 0.3, z1], [x1 + 0.3, z1, x1 + 0.3, z0]]) {
      // Ved kanalen er det smalt mellom huset og kanten, så der holder grusen seg på land.
      const room = ax === bx ? PIECES.filter((p) => p.dug && p.z0 < Math.max(az, bz) && p.z1 > Math.min(az, bz)).map((p) => (ax < p.x0 ? p.x0 - ax : ax - p.x1)).filter((v) => v > 0) : [];
      const wide = Math.min(1.3, (Math.min(...room) - 0.2) / 1.15);
      if (ax > 1 && ax < WIDE - 1 && wide > 0.15) drift(pile.edge, ax, az, bx, bz, (x, z) => base.at(Math.min(WIDE, Math.max(0, x)), z), n * 7 + ax, wide, 0.55 * Math.min(1, 0.4 + wide / 2));
    }
    if (n % 3 === 2) await rest();
  }
  parkedAndPaved(piles);
  theWall(piles[0].concrete, piles[0].iron);
  sheds(piles[0].wood, piles[0].iron);
  await rest();
  wrecks(bane, piles);
  wires(piles);
  weeds(bane, piles);
  // Hvor titanen har plass. Ledninger, gress og bakken teller ikke.
  const high = tallest(piles.flatMap((p) => [p.wall, p.concrete, p.edge, ...(p === piles[0] ? [p.wood] : [])]), WIDE, LONG);
  const roads = new Roads(high, WIDE, LONG);
  // Og på stranden, når den har kommet ut. Den vasser i vannkanten, så brygga er ikke trygg. I båten setter den aldri foten.
  const low = high.slice();
  for (let z = 1; z < 9; z++) for (let x = 33; x < 38; x++) low[z * WIDE + x] = Math.max(low[z * WIDE + x], 1.9);
  const shore = new Roads(low, WIDE, LONG, 1, WALL.z1 + 4);
  await rest();
  if (RICH) { // etter at veiene til titanen er regnet ut, for den skal gå der den alltid har gått
    const [half, mid] = [1.7, (WALL.z0 + WALL.z1) / 2], [west, east, south] = [-1.9 + half, WIDE + 1.9 - half, LONG + 1.9 - half];
    const next = (x, z) => HOUSES.reduce((h, [x0, z0, x1, z1, floors, { high = 3.3, low = 0 } = {}]) => (floors && x > x0 - 1.2 && x < x1 + 1.2 && z > z0 - 0.8 && z < z1 + 0.8 ? Math.max(h, low + floors * high) : h), 0);
    const gates = [[-2, GATE.x0 - 1.2 + 2, 3], [GATE.x1 + 1.2, WIDE + 2 - GATE.x1 - 1.2, 0]].flatMap(([from, long, bare]) => [1, -1].map((s) => ({ a: [from, mid + s * half], along: [1, 0], out: [0, s], long, n: Math.round(long / 8), plain: [bare], shady: s > 0 })));
    const sides = [[west, 1], [east, -1]].map(([x, s]) => ({ a: [x, mid + 2], along: [0, 1], out: [s, 0], long: LONG + 1.9 - mid - 2, n: 15 }));
    facade({ low: piles[0].trim = new Pile(), high: piles[0].ledge = new Pile(), iron: piles[0].bars = new Pile() }, [...gates, ...sides, { a: [-2, south], along: [1, 0], out: [0, -1], long: WIDE + 4, n: 8 }], next);
    Object.assign(mats, { trim: mats.concrete, ledge: mats.concrete, bars: mats.iron });
  }
  const offing = new Pile(); // for seg selv, så byen bak muren slipper å tegne det
  whale(offing);
  stacks(offing);
  const out = offing.mesh(mats.cliff);
  group.add(out);
  const wreck = RICH ? shipwreck() : null;
  if (wreck) group.add(wreck);
  // Smått som ligger langt unna, forsvinner i tåka uansett. Da slipper brillene å tegne det.
  const small = [];
  // Deles formene i ruter, teller avstanden til hver rute for seg.
  const nearby = (m, c, reach) => { group.add(m); small.push({ m, z0: c * 31, z1: c < 4 ? c * 31 + 31 : LONG, reach }); };
  const split = (m, reach) => { for (const part of parted(m, 11)) { part.geometry.computeBoundingBox(); const { min, max } = part.geometry.boundingBox; group.add(part); small.push({ m: part, z0: min.z, z1: max.z, reach }); } };
  for (const [c, p] of piles.entries()) for (const [kind, pile] of Object.entries(p)) if (!pile.empty) { const reach = { iron: 48, cards: 48, edge: 48, trim: 62, bars: 34, ledge: 98 }[kind] ?? 999; if (RICH) split(pile.mesh(mats[kind]), reach); else nearby(pile.mesh(mats[kind]), c, reach); }
  group.add(sand.mesh(mats.sand), rooms(inside, puss));
  // Det folk etterlot, med bål og lykter der det er trygt.
  const things = new Things((await props).shapes, { piece: 32, near: 12, gone: 60 });
  for (const { name, x, y, z, floor = true, ...more } of rot().list) things.add(name, [x, y, z], { ...more, floor: floor ? base.at : null });
  beach(things);
  const fires = new Fires(group, [
    ...FIRES.map(([x, z]) => ({ at: [x, base.at(x, z) + 0.86, z], flame: 0.6, reach: 8, tint: [4.4, 1.9, 0.6] })),
    ...LANTERNS.map(([x, z, up]) => ({ at: [x, base.at(x, z) + up + 0.17, z], reach: 6.5, tint: [2.6, 1.5, 0.66] })),
  ], { wide: WIDE, long: LONG, walls: bane.walls.filter((w) => (w[4] ?? 0) < 1), blocks: bane.trunks });
  group.add(things.meshes(mats.things));
  await rest();
  const skyline = new Pile();
  for (const [n, [x, z, w, f]] of FAR.entries()) far(skyline, x, z, w, f, n * 17 + 5);
  // Pariserhjulet henger igjen på muren over stranden. Det svaier så vidt i vinden.
  legs(skyline, [WHEEL.x, WHEEL.y, WHEEL.z], WHEEL.y - WALL.high + 3, 7);
  const round = new Pile();
  wheel(round, WHEEL.r);
  const ferris = round.mesh(mats.far);
  ferris.position.set(WHEEL.x, WHEEL.y, WHEEL.z);
  // Slyngplantene har tatt husene.
  const green = new Pile();
  const up = (x, z) => (x < 0 || z < 0 || x >= WIDE || z >= LONG ? -9 : high[Math.floor(z) * WIDE + Math.floor(x)]);
  overgrown(green, HOUSES.filter((h) => h[4]), up, base.at, (x, z) => x > 1 && x < WIDE - 1 && z > WALL.z1 + 1 && z < LONG - 1 && !bane.covered(x, z));
  group.add(skyline.mesh(mats.far), ferris, green.mesh(cards(await leaves, { sway: 0.3, bright: 0.8, pale: 0.3 })));
  rubble(bane, mats.chips).forEach(([m, c]) => nearby(m, c, 34));
  await rest();
  const [titan, kraken] = await Promise.all([makeTitan(ruinlys), makeKraken(ruinlys)]);
  // Bildene til skjermkortet mens det er mørkt, ellers hakker det når de reiser seg. Ett om gangen.
  const skins = new Set();
  for (const { root } of [titan, kraken]) root.traverse((o) => { for (const { value } of Object.values(o.material?.uniforms ?? {})) if (value?.isTexture && value.image) skins.add(value); });
  for (const skin of skins) { renderer?.initTexture(skin); await rest(); }
  const gate = theGate(mats);
  // Kråker på biler og sperringer, og måker ved vannet. De letter når du eller titanen kommer nær.
  const seats = rot().trunks.filter((t, i) => t.stand && t.r < 0.9 && !bane.covered(t.x, t.z)).filter((t, i) => i % 2).map((t) => [t.x, t.top - 0.02, t.z]);
  const crows = new Parrots(await beasts, seats, 9, { coat: 'kraake', call: 'kraake', shy: 4.2, size: 1.05, arc: 15, lean: 0.6 });
  const gulls = new Parrots(await beasts, GULLS.map(([x, z, up]) => [x, up ?? base.at(x, z), z]), 4, { coat: 'maake', call: 'maake', shy: 3.4, size: 1.1, arc: 4, lean: 0.75 });
  crows.group.visible = gulls.group.visible = false; // til de har fått plassene sine
  group.add(crows.group, gulls.group);
  const birds = (delta, game, titan) => {
    crows.group.visible = game.head.z > 24;
    gulls.group.visible = game.head.z < 40;
    if (crows.group.visible) crows.update(delta, game, titan);
    if (gulls.group.visible) gulls.update(delta, game);
  };

  for (const t of bane.things) if (t.type === 'portal') group.add(standing([(t.x + 0.5) * CELL, bane.topAt((t.x + 0.5) * CELL, (t.y + 0.5) * CELL), (t.y + 0.5) * CELL], LAMP_COLOURS[t.colour].rgb.map((c) => c * 0.4), t.to));
  await Promise.all([foam, wall]);
  const sky = skyDome(shared.uNoise);
  const sea = new Sea(shared.uNoise, { depth: '(11.4 - vP.z) * 0.17', shore: 1, ends: 30 });
  group.add(sea.mesh);
  const ash = falling(260);
  const puffs = new Puffs(shared.uNoise);
  group.add(gate.group, sky, ash, puffs.mesh);
  return place(group, { birds, props: (await props).shapes, gate, puffs, ash, sky, sea, mats, titan, roads, shore, kraken, mood: 'by', fires, dispose: () => { kraken.dispose(); fires.dispose(); }, update: (delta, head) => {
    ferris.rotation.z = 0.05 * Math.sin(air.uTime.value * 0.23) - 0.09;
    gate.update(delta);
    fires.update(air.uTime.value, head);
    for (const { m, z0, z1, reach } of small) m.visible = Math.max(z0 - head.z, head.z - z1) < reach;
    // Sjøen ses bare fra porten og stranden.
    out.visible = sea.mesh.visible = head.z < (gate.open > 0 ? 110 : 60);
    if (wreck) wreck.visible = head.z < 30; // fra byen står muren foran
    sea.update(head.x, Math.min(head.z, 14));
  } });
}

// Verdenen slik resten av spillet kjenner den. Se det siste i verden.js.
export function place(group, { mood, update = () => {}, dispose = () => {}, ...more }) {
  let safe = false;
  let dim = 0;
  return {
    ...more, group, sun: { day: 0, low: 1, night: 0, update() {}, use() {}, reset() {} }, murk: null, arena: null, night: 0, path: [], alarm: 0,
    setAlarm() {}, setSafe(on) { safe = on; }, setDim(much) { dim = much; }, openPortal() {}, closePortal() {}, morning() {},
    use() {
      setMood(mood);
      air.uBolt.value = 0;
      air.uDim.value = 1;
      shared.uFogColour.value.setRGB(...mood === 'by' ? [0.4, 0.3, 0.27] : [0.1, 0.11, 0.14], THREE.LinearSRGBColorSpace);
      shared.uMoon.value = 0;
      shared.uDay.value = 0;
    },
    update(time, delta, head) {
      air.uTime.value = shared.uTime.value = time;
      air.uDim.value = (safe ? 1.15 : 1) * (1 - dim);
      shared.uFog.value = safe ? 0 : air.uThick.value * 0.9;
      shared.uAmbient.value.setRGB(...air.uSoft.value.toArray(), THREE.LinearSRGBColorSpace).multiplyScalar(1 - dim);
      shared.uGain.value = 1 - dim;
      shared.uLevels.value.set(1, 1, 1, 1);
      if (!safe) update(delta, head);
    },
    dispose() {
      dispose();
      group.traverse((o) => { o.geometry?.dispose(); });
    },
  };
}

function parkedAndPaved(piles) {
  for (const [n, p] of PIECES.entries()) {
    const { x0, x1, z0, z1, solid, kind } = p;
    const pile = piles[chunk((z0 + z1) / 2)];
    const tint = { vei: [0.9, 0.9, 0.92], ras: [0.4, 0.4, 0.4], plate: [0.95, 0.94, 0.92], kanal: [0.6, 0.61, 0.58], tak: [0.8, 0.79, 0.77], brygge: [0.42, 0.34, 0.27], skjul: [0.9, 0.87, 0.84] }[kind];
    const at = (x, z) => Terrain.heightOf(p, x, z);
    const top = kind === 'brygge' ? pile.wood : ['ras', 'vei'].includes(kind) ? pile.ground : pile.concrete;
    if (!solid) {
      // Der et annet dekke fortsetter, er kanten hel.
      const meets = (x, z) => PIECES.some((q) => q !== p && x > q.x0 - 0.1 && x < q.x1 + 0.1 && z > q.z0 - 0.1 && z < q.z1 + 0.1 && Math.abs(Terrain.heightOf(q, x, z) - at(x, z)) < 0.3);
      const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
      const broken = [[x0, mz], [x1, mz], [mx, z0], [mx, z1]].map(([x, z]) => !meets(x, z));
      const small = kind === 'skjul';
      slab({ top, edge: pile.concrete, iron: pile.iron }, [x0, x1, z0, z1], at, small ? 0.2 : 0.42, n * 19 + 5, { broken, tint, bars: small ? 1.1 : 0.4, joints: small ? 2 : 1, step: small ? 0.7 : 1.1, rough: small ? 0.5 : 0.4 });
    } else {
      // Der kanalen kommer opp i gata, følger den asfalten, ellers ble det en glipe man så gjennom.
      const up = (x, z) => (p.dug && at(x, z) > -0.01 ? base.at(x, z) : at(x, z) + 0.01);
      for (let x = x0; x < x1; x += 2) for (let z = z0; z < z1; z += 2) {
        top.quad([x, up(x, z + 2), z + 2], [x + 2, up(x + 2, z + 2), z + 2], [x + 2, up(x + 2, z), z], [x, up(x, z), z], tint, null, 1 / 3.4);
      }
      const under = (x, z) => (p.dug ? 0.02 + base.at(x, z) : Math.min(at(x, z), base.at(x, z)) - 0.4);
      const wall = kind === 'brygge' ? pile.wood : kind === 'ras' ? pile.edge : pile.concrete;
      const side = (ax, az, bx, bz) => {
        const cut = (x, z) => (p.dug ? up(x, z) : at(x, z) + 0.01);
        wall.quad([ax, under(ax, az), az], [bx, under(bx, bz), bz], [bx, cut(bx, bz), bz], [ax, cut(ax, az), az], kind === 'ras' ? [0.9, 0.9, 0.9] : tint, null, 0.3);
      };
      if (!p.dug) { side(x0, z1, x1, z1); side(x1, z0, x0, z0); }
      // Asfalten har et knekkpunkt for hver andre meter, og kanten av kanalen må ha de samme.
      const step = p.dug ? 2 : z1 - z0;
      for (let z = z0; z < z1; z += step) {
        side(x1, z + step, x1, z);
        side(x0, z, x0, z + step);
      }
    }
    if (kind === 'vei') {
      // Autovernet, med hull der det er revet av.
      for (const s of [x0, x1]) for (let z = z0; z < z1; z += 2) {
        if (roll(z * 3 + s) > 0.7) continue;
        const lean = (roll(z + s * 3) - 0.5) * 0.5;
        const a = [s + lean * 0.4, at(s, z) + 0.42, z];
        const b = [s + (roll(z + 2 + s * 3) - 0.5) * 0.2, at(s, z + 2) + 0.42, z + 2.05];
        for (const [low, high, out] of [[-0.14, -0.03, 0.04], [-0.03, 0.03, -0.03], [0.03, 0.14, 0.04]]) pile.iron.quad([a[0] + out, a[1] + low, a[2]], [b[0] + out, b[1] + low, b[2]], [b[0] + out, b[1] + high, b[2]], [a[0] + out, a[1] + high, a[2]], [0.9, 0.9, 0.9]);
        pile.iron.rod([s, at(s, z + 1), z + 1], [s + lean * 0.3, at(s, z + 1) + 0.5, z + 1], 0.05, [0.7, 0.66, 0.62], 4);
      }
    }
  }
  for (const [n, [x, z, top, r = 0.36]] of PILLARS.entries()) {
    const low = PIECES.some((p) => p.kind === 'plate' && top > 5) ? 0 : base.at(x, z) - 0.3;
    const pile = piles[chunk(z)];
    column({ wall: pile.concrete, iron: pile.iron }, x, z, low, top + 0.05, r * 0.92, n * 13, { tint: [0.92, 0.9, 0.87], parts: r > 0.2 ? 3 : 2, sides: r > 0.2 ? 8 : 4 });
  }
}

// Muren rundt hele byen. Den er mye høyere enn titanen, med ribber, bånd og en gang på toppen.
function theWall(pile, iron) {
  const { z0, z1, high } = WALL;
  const mid = (z0 + z1) / 2;
  const run = (ax, az, bx, bz, from = 0, to = high, into = pile) => {
    const long = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(long / 8));
    const across = Math.abs(bx - ax) > Math.abs(bz - az);
    const box = (x, y, z, l, h, deep, tone, skew, seed) => into.box([x, y, z], across ? [l, h, deep] : [deep, h, l], { tint: [tone, tone * 0.97, tone * 0.92], under: y > 10, skew, seed, scale: 0.1 });
    // Øverst er muren skutt i stykker, så den ikke slutter med en rett strek mot himmelen. Et stykke er borte her og der, og noen steder står det bare en tann igjen.
    const bite = (x, z) => { const a = (across ? x : z) + (across ? 0 : x); const big = Math.max(0, roll(Math.floor(a / 11) + 3.3) - 0.35) * 8; return big * (0.45 + 0.55 * roll(a * 1.7)) + 0.9 * roll(a * 3.1 + 1); };
    const crumbled = (i, x, z, l, low, top) => {
      const many = 5;
      for (let j = 0; j < many; j++) {
        const o = ((j + 0.5) / many - 0.5) * l;
        const [px, pz] = across ? [x + o, z] : [x, z + o];
        const up = top - Math.min(bite(px, pz), (top - low) * 0.8);
        box(px, (low + up) / 2, pz, l / many + 0.05, up - low, 2.9, 0.84 + 0.13 * roll(i * 3 + 14 + ax + az), 0.06, i * 5 + j);
        if (up > top - 0.6) box(px, up - 0.3, pz, l / many + 0.1, 0.7, 3.6, 0.66, 0.05, i + j);
      }
    };
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
      const l = long / n;
      // Tre lag stein oppå hverandre, litt ulike i fargen.
      for (let k = 0; k < 3; k++) {
        const [low, top] = [from + ((to - from) * k) / 3, from + ((to - from) * (k + 1)) / 3];
        if (k === 2 && !from) { crumbled(i, x, z, l, low, top); continue; }
        box(x, (low + top) / 2 - (k || from ? 0 : 0.5), z, l + 0.05, top - low + (k || from ? 0 : 1), 3.4 - 0.25 * k, 0.6 + 0.12 * k + 0.13 * roll(i * 3 + k * 7 + ax + az), 0.012, i + k);
        box(x, top - 0.35, z, l + 0.1, 0.7, 4.1 - 0.25 * k, 0.5 + 0.08 * k, 0.02, i);
      }
      // Ribber som gjør den tyngre å se på.
      if (!from) box(ax + (bx - ax) * (i / n), high * 0.46 - 0.5, az + (bz - az) * (i / n), 1.5, high * 0.92, 4.1, 0.46 + 0.1 * roll(i + ax), 0.02, i + 9);
      if (i % 2) for (let k = 0; k < 2; k++) {
        const o = (roll(i * 5 + k + ax) - 0.5) * 6;
        const down = from ? 0 : bite(...(across ? [x + o, z] : [x, z + o]));
        const at = across ? [x + o, high - 0.9 - down, z] : [x, high - 0.9 - down, z + o];
        iron.rod(at, [at[0] + (roll(k + i) - 0.5) * 1.4, high + 1.4 - down + roll(i + k * 3), at[2] + (roll(k * 2 + i) - 0.5) * 1.4], 0.07, [0.8, 0.5, 0.35], 3);
      }
    }
  };
  run(-2, mid, GATE.x0 - 1.2, mid);
  run(GATE.x1 + 1.2, mid, WIDE + 2, mid);
  run(-1.9, mid, -1.9, LONG + 1.9);
  run(WIDE + 1.9, mid, WIDE + 1.9, LONG + 1.9);
  run(-2, LONG + 1.9, WIDE + 2, LONG + 1.9);
  // Tårnene på hver side av porten.
  for (const s of [-1, 1]) {
    const x = (GATE.x0 + GATE.x1) / 2 + s * 5.9;
    pile.box([x, high / 2, mid], [3.4, high, 6], { tint: [0.52, 0.5, 0.47], under: false, skew: 0.015 });
    pile.box([x, high + 1, mid], [4.6, 2, 7.2], { tint: [0.42, 0.4, 0.38] });
    for (let i = 0; i < 12; i++) iron.box([x - s * 1.75, 2 + i * 3.4, mid + 2.2], [0.3, 0.5, 0.6], { tint: [0.7, 0.4, 0.2] });
  }
}

// Porten: to tunge ståldører som går helt opp til toppen av muren, med tre lamper på. To for delene og én for strømmen.
function theGate(mats) {
  const group = new THREE.Group();
  const doors = [-1, 1].map((s) => {
    const p = new Pile();
    p.box([0, GATE.high / 2, 0], [4, GATE.high, 0.5], { tint: [0.62, 0.6, 0.57], scale: 0.18 });
    for (let i = 0; i < 12; i++) p.box([0, 1 + i * 3.6, 0.32], [3.9, 0.42, 0.22], { tint: [0.6, 0.46, 0.4] });
    for (const x of [-1.8, 1.8]) p.box([x, GATE.high / 2, 0.32], [0.3, GATE.high, 0.2], { tint: [0.6, 0.46, 0.4] });
    for (let i = 0; i < 6; i++) p.box([0, 2.8 + i * 7.2, 0.42], [4.4, 0.24, 0.16], { tint: [0.8, 0.5, 0.36], turn: new THREE.Matrix4().makeRotationZ((i % 2 ? -0.6 : 0.6) * s) });
    const m = p.mesh(mats.gear);
    m.position.set(32 + s * 2, 0, WALL.z1 - 1.2);
    group.add(m);
    return m;
  });
  const bulb = new THREE.SphereGeometry(0.13, 14, 10);
  const lamps = [-1.4, 0, 1.4].map((x) => {
    const m = new THREE.Mesh(bulb, new THREE.MeshBasicMaterial({ color: WARN }));
    m.position.set(37.9 + 0.75 * x, 9.4, WALL.z1 + 1.12); // på tårnet, for dørene ruller vekk
    group.add(m);
    return m;
  });
  return {
    group, doors, open: 0, goal: 0, time: 0, speed: 0,
    get gap() { return 3.9 * this.open; },
    show(n) { lamps.forEach((m, i) => m.material.color.set(i < n ? LAMP : WARN)); },
    update(delta) {
      // Dørene rister i hengslene når titanen slår.
      this.rattle = (this.rattle ?? 0) * Math.exp(-delta * 5);
      this.shook = (this.shook ?? 0) + delta;
      doors.forEach((m, i) => { m.rotation.y = this.rattle > 0.01 ? (i ? -1 : 1) * 0.035 * this.rattle * Math.sin(this.shook * 34) : 0; m.position.z = WALL.z1 - 1.2 - 0.22 * this.rattle * Math.abs(Math.sin(this.shook * 17)); });
      if (!this.goal || this.open >= 1) return;
      this.time += delta;
      // Et lite rykk når låsene slipper, og så skyter den tungt fart og bremser mykt.
      const want = this.time < 0.9 ? 0 : Math.min(0.2, 0.03 + (1 - this.open) * 0.6);
      this.speed += (want - this.speed) * (1 - Math.exp(-delta * 1.3));
      this.open = Math.min(1, this.open + this.speed * delta);
      if (this.open >= 1) this.speed = 0;
      const jolt = this.time > 0.35 && this.time < 1.6 ? 0.03 * smooth(0.35, 0.42, this.time) * (1 - smooth(0.9, 1.6, this.time)) : 0;
      doors.forEach((m, i) => { m.position.x = 32 + (i ? 1 : -1) * (2 + 3.9 * this.open + jolt); });
    },
  };
}

// Skurene, båtvrakene og brygga på stranden.
function sheds(pile, iron) {
  const wood = [0.62, 0.48, 0.36];
  const shed = (x, z, a) => {
    const turn = new THREE.Matrix4().makeRotationY(a);
    const put = (at, size, tint, tilt = null) => {
      const v = new THREE.Vector3(...at).applyMatrix4(turn);
      pile.box([x + v.x, base.at(x, z) + v.y, z + v.z], size, { turn: tilt ? turn.clone().multiply(tilt) : turn, tint, skew: 0.05, seed: x + at[0] });
    };
    for (let i = 0; i < 7; i++) if (i !== 3) put([-1.8 + i * 0.6, 1.1, -1.5], [0.54, 2.3 + 0.2 * roll(i), 0.08], wood.map((c) => c * (0.7 + 0.5 * roll(i + x))));
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) if (roll(i * s + x) > 0.2) put([s * 2, 1.05, -1.2 + i * 0.6], [0.08, 2.2, 0.54], wood.map((c) => c * (0.6 + 0.5 * roll(i + z))));
    put([0, 2.35, -0.2], [4.6, 0.1, 3.4], [0.62, 0.42, 0.34], new THREE.Matrix4().makeRotationX(0.14));
  };
  for (const at of SHEDS) shed(...at);
  // Skrog som ligger på siden i sanden: bord langs spantene, og noen av bordene er slått ut.
  for (const [n, [x, z, a, long]] of HULLS.entries()) {
    const [parts, boards] = HULL;
    const rib = ribs(x, z, a, long);
    for (let i = 0; i < parts; i++) for (let k = 0; k < boards; k++) {
      if (roll(n * 97 + i * 3.1 + k * 7.7) < (k > 4 ? 0.42 : 0.12)) continue;
      const tone = 0.75 + 0.45 * roll(n + i * 5 + k * 3);
      const c = (k === 0 || k === boards - 1 ? [0.5, 0.58, 0.6] : [0.66, 0.5, 0.38]).map((v) => v * tone);
      const uv = [[k, i], [k, i + 1], [k + 1, i + 1], [k + 1, i]].map(([p, q]) => [q * long / parts * 0.3 + k * 0.37, (p + k + n) / 14]);
      pile.quad(rib(i, k + 0.04), rib(i + 1, k + 0.04), rib(i + 1, k + 0.96), rib(i, k + 0.96), c, uv);
    }
    for (let i = 0; i <= parts; i++) for (let k = 0; k < boards; k++) pile.rod(rib(i, k, 0.96), rib(i, k + 1, 0.96), 0.045, wood.map((c) => c * 0.62), 4);
    for (const k of [0, boards / 2, boards]) for (let i = 0; i < parts; i++) pile.rod(rib(i, k, 1.01), rib(i + 1, k, 1.01), 0.06, wood.map((c) => c * 0.75), 4);
  }
  // Stolpene brygga står på, og plankene.
  for (let i = 0; i < 25; i++) pile.box([(JETTY.x0 + JETTY.x1) / 2 + 0.1 * (roll(i) - 0.5), JETTY.h - 0.02, 0.2 + i * 0.4], [4.1, 0.09, 0.36], { tint: wood.map((c) => c * (0.6 + 0.6 * roll(i * 3))), skew: 0.03, seed: i, scale: 0.6, turn: new THREE.Matrix4().makeRotationY(0.03 * (roll(i + 2) - 0.5)) });
  for (const [x, z, top] of moorings()) iron.rod([x, -3, z], [x, top, z], 0.12, [0.65, 0.5, 0.4], 6);
}

function wrecks(bane, piles) {
  for (const [n, [x, z, a]] of CARS.entries()) {
    const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((roll(n) - 0.5) * 0.14, a, (roll(n + 5) - 0.5) * 0.18, 'YXZ')).setPosition(x, base.at(x, z) - 0.2, z); // sunket ned i sanden, ellers ser de ut til å sveve på felgene
    const { iron } = piles[chunk(z)];
    car(iron, iron, turn, n * 5 + 2);
    iron.box([0, 0.12, 0], [3.7, 0.5, 1.36], { tint: [0.05, 0.045, 0.04], turn, skew: 0, seed: n }); // mørkt under bilen, så den står på bakken
  }
}

// Steinene i gatene, klippene som stenger stranden, og det sjøen har skylt i land.
function beach(things) {
  for (const set of [...cliffs(), ...rocks(), ...shoreline()]) things.add(...set);
  for (let i = 0; i < 14; i++) { const [x, z] = [6 + 52 * roll(i * 7.1), 10.5 + 6 * roll(i * 3.7)]; things.add('skjell', [x, base.at(x, z) - 0.01, z], { turn: i * 1.9, size: 1 + 0.6 * roll(i) }); }
  things.add('livboye', [JETTY.x1 + 0.28, 0.62, 6.2], { turn: Math.PI / 2, size: 0.9 });
  things.add('kasse', ...KIST).add('botte', [JETTY.x0 + 0.5, JETTY.h + 0.02, 4.6], { turn: 1 });
}

// Skjelettet av en hval i vannkanten, der ingen går: ryggraden, ribbeina og skallen. Det legges til etter at titanen har fått veiene sine.
function whale(pile) {
  const [x0, z0, turn] = [18.5, 3.4, 0.22];
  const at = (long, up, out) => [x0 + long * Math.cos(turn) - out * Math.sin(turn), up - 0.45, z0 + long * Math.sin(turn) + out * Math.cos(turn)];
  const bone = (k) => [1.5, 1.42, 1.22].map((c) => c * (0.72 + 0.4 * roll(k)));
  const spine = (t) => 1.25 + 1.5 * Math.sin(Math.PI * Math.min(1, t * 1.12)) ** 0.8;
  for (let i = 0; i < 22; i++) {
    const t = i / 21, thick = 0.2 * (1 - 0.72 * t) + 0.03;
    pile.rod(at(-4.2 + 11 * t, spine(t), 0), at(-4.2 + 11 * t + 0.47, spine(t + 0.043), 0), thick, bone(i), 6);
    pile.rod(at(-4.2 + 11 * t, spine(t), 0), at(-4.2 + 11 * (t + 1 / 21), spine(t + 1 / 21), 0), thick * 0.5, [0.75, 0.66, 0.55], 4);
    if (t < 0.8) pile.rod(at(-4.05 + 11 * t, spine(t), 0), at(-3.85 + 11 * t, spine(t) + 0.55 * (1 - t), 0), 0.05, bone(i + 40), 4);
  }
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) {
    if (i === 6 && s > 0) continue; // ett er brukket av
    const t = 0.05 + i * 0.053, wide = 1.75 * Math.sin(Math.PI * (0.18 + 0.68 * i / 10)), low = i % 4 === 3 ? 0.55 : 0.05;
    let last = at(-4.2 + 11 * t, spine(t), 0);
    for (let k = 1; k <= 6; k++) {
      const a = k / 6, next = at(-4.2 + 11 * t + 0.35 * a * a, spine(t) * (1 - a ** 1.7) + low * a + 0.12 * Math.sin(a * 3.14), s * wide * Math.sin(a * 2.15) ** 0.85);
      pile.rod(last, next, 0.095 - 0.045 * a, bone(i * 7 + s), 5);
      last = next;
    }
  }
  // Skallen: to lange kjever som møtes, og bakhodet.
  for (const s of [-1, 1]) for (const [up, wide, thick] of [[1.15, 0.85, 0.17], [0.42, 1.15, 0.12]]) {
    let last = at(-4.4, up + 0.15, s * wide * 0.7);
    for (let k = 1; k <= 6; k++) { const a = k / 6, next = at(-4.4 - 3.6 * a, up + 0.35 * Math.sin(a * 2.4) - 0.45 * a, s * wide * Math.cos(a * 1.45) ** 0.6); pile.rod(last, next, thick * (1 - 0.55 * a), bone(k + s * 5), 6); last = next; }
  }
  pile.add(lump(4, 1), new THREE.Matrix4().makeScale(0.85, 0.72, 0.95).setPosition(...at(-4.5, 1.2, 0)), bone(3), 0.6);
}

// Klippesøyler ute i havet på hver side av leia, og en bue av stein. De står langt unna i disen, så lagene, sprekkene og skyggen er malt i hjørnene.
function stacks(pile) {
  const AROUND = 17;
  const smooth = (v) => v * v * (3 - 2 * v);
  const noise = (v, seed) => { const [i, f] = [Math.floor(v), v - Math.floor(v)]; return roll(i * 1.7 + seed) + (roll((i + 1) * 1.7 + seed) - roll(i * 1.7 + seed)) * smooth(f); };
  // Rundt hele søyla, uten skjøt.
  const ring = (a, many, seed) => { const v = (a / (Math.PI * 2)) * many, i = Math.floor(v), at = (k) => roll(((k % many) + many) % many * 2.3 + seed); return at(i) + (at(i + 1) - at(i)) * smooth(v - i); };
  // En søyle fra vannet og opp. lean er hvor langt toppen er flyttet.
  const cliff = (x, z, tall, wide, seed, { lean = [0, 0], slim = 0.5 } = {}) => {
    const [place, tint, index] = [[], [], []];
    const levels = Math.round(8 + tall * 0.3);
    for (let r = 0; r <= levels; r++) {
      const h = r / levels;
      const shelf = noise(h * levels * 0.55, seed + 40); // harde lag stikker ut, og de myke under er gnagd vekk
      const body = (1.12 - (1.12 - slim) * h ** 0.8) * (0.74 + 0.46 * smooth(shelf)) * (h > 0.86 ? Math.sqrt(Math.max(0, 1 - ((h - 0.86) / 0.15) ** 2)) : 1) * (1 - 0.16 * Math.exp(-((h - 0.07) ** 2) * 900));
      for (let k = 0; k < AROUND; k++) {
        const a = (k / AROUND) * Math.PI * 2;
        const cleft = ring(a + h * 0.5, 7, seed + 3) * 0.6 + ring(a - h * 0.25, 11, seed + 9) * 0.4;
        const rough = roll(k * 3.1 + r * 7.7 + seed) - 0.5;
        const out = wide * body * (0.5 + 0.86 * cleft + 0.16 * rough);
        place.push(x + lean[0] * h * h + Math.cos(a) * out, h * tall - 1 + rough * tall * 0.03, z + lean[1] * h * h + Math.sin(a) * out);
        // Mørkt i sprekkene og under hyllene, vått nederst, og lyst av fugl på toppen og hyllene.
        const deep = 0.22 + 1.15 * smooth(Math.min(1, Math.max(0, cleft * 1.5 - 0.25)));
        const wet = smooth(Math.min(1, Math.max(0, h * tall * 0.28 - 0.2)));
        const pale = Math.max(smooth(Math.max(0, h * 3.2 - 2.2)), shelf > 0.72 ? 0.45 : 0) * (0.5 + 0.5 * roll(k + r * 5 + seed));
        const l = deep * (0.45 + 0.75 * shelf) * (0.4 + 0.6 * wet) * (0.85 + 0.3 * rough + 0.75 * pale);
        tint.push(0.6 * l, 0.52 * l, 0.46 * l);
        if (r < levels) { const [p, q] = [r * AROUND + k, r * AROUND + ((k + 1) % AROUND)]; index.push(p, p + AROUND, q, q, p + AROUND, q + AROUND); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    pile.add(g, new THREE.Matrix4(), tint, 0.12);
  };
  for (const [x, z, tall, wide] of [[-13, -16, 17, 4.6], [-21, -30, 26, 6], [-6, -44, 12, 4], [80, -20, 22, 6], [90, -40, 30, 7.5], [73, -46, 11, 4.4]]) {
    cliff(x, z, tall, wide, x * 0.7, { lean: [wide * 0.3 * Math.sign(roll(x) - 0.5), 0], slim: 0.4 });
    if (tall > 14) cliff(x + wide * 1.15, z + 1.5, tall * 0.5, wide * 0.6, x * 0.7 + 21, { slim: 0.45 });
  }
  // Buen: to søyler som lener seg mot hverandre og møtes.
  cliff(-39, -60, 18, 4.4, 5.3, { lean: [8.5, 0], slim: 0.62 });
  cliff(-23, -60, 17, 4, 8.1, { lean: [-7.5, 0], slim: 0.66 });
}

// Toppen av strømstolpene. De heller litt hver sin vei.
const topOf = (n) => [POSTS[n][0] + (roll(n) - 0.5) * 1.6, 7.6, POSTS[n][1] + (roll(n + 3) - 0.5) * 1.6];
export const tops = () => POSTS.map((_, n) => topOf(n));

function wires(piles) {
  const tops = [];
  for (const [n, [x, z]] of POSTS.entries()) {
    const top = topOf(n);
    const { iron } = piles[chunk(z)];
    iron.rod([x, base.at(x, z) - 0.3, z], top, 0.13, [0.42, 0.33, 0.27], 6);
    iron.rod([top[0] - 1.1, 7, top[2] - 0.2], [top[0] + 1.1, 7.2, top[2] + 0.2], 0.06, [0.42, 0.33, 0.27], 4);
    tops.push([top[0], 7.1, top[2]]);
  }
  for (const [a, b] of [[0, 1], [1, 4], [4, 2], [2, 3], [5, 6], [6, 7], [7, 8], [2, 9], [10, 11], [0, 5]]) {
    const [p, q] = [tops[a], tops[b]];
    const { iron } = piles[chunk((p[2] + q[2]) / 2)];
    for (const s of [-0.8, 0.8]) {
      let last = null;
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const at = [p[0] + s + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 4 * (1.3 + roll(a + s)) * t * (1 - t), p[2] + (q[2] - p[2]) * t];
        if (last) iron.rod(last, at, 0.022, [0.1, 0.1, 0.1], 3);
        last = at;
      }
    }
  }
}

// Gress og armeringsjern som stikker opp.
function weeds(bane, piles) {
  let made = 0;
  for (let i = 0; made < 760 && i < 6000; i++) {
    const [x, z] = [2 + roll(i * 1.7) * 60, 11 + roll(i * 2.9 + 1) * 138];
    const inside = bane.street(x, z);
    if (z > WALL.z0 - 1 && z < WALL.z1 + 1) continue;
    if (Math.hypot(x - 33, z - 147) < 3) continue; // ikke rett i ansiktet der du kommer inn
    if (PIECES.some((p) => x > p.x0 - 0.5 && x < p.x1 + 0.5 && z > p.z0 - 0.5 && z < p.z1 + 0.5)) continue;
    // Gresset vokser i flekker, og mest langs kantene.
    const patch = Math.sin(x * 0.35 + 1) + Math.sin(z * 0.27) + Math.sin((x + z) * 0.19);
    if (patch < 0.1 + (z < WALL.z0 ? 0.9 : 0)) continue;
    const kind = roll(i + 0.4) > 0.94 && !inside ? 2 + Math.floor(roll(i * 5) * 2) : roll(i * 3.3) > 0.7 ? 1 : 0;
    if (kind > 1 && Math.hypot(x - 33, z - 147) < 14) continue; // ikke rett i ansiktet der du kommer inn
    const size = [0.36, 0.5, 2.1, 1.6][kind] * (0.7 + 0.7 * roll(i + 9));
    const y = base.at(x, z) - 0.04;
    const turn = roll(i * 7) * Math.PI;
    const tone = 0.6 + 0.5 * roll(i + 2);
    for (const a of [turn, turn + 1.57]) {
      const [c, s] = [Math.cos(a) * size, Math.sin(a) * size];
      const [u0, u1] = [kind / 4 + 0.004, (kind + 1) / 4 - 0.004];
      piles[chunk(z)].cards.quad([x - c, y, z - s], [x + c, y, z + s], [x + c, y + 2 * size, z + s], [x - c, y + 2 * size, z - s], [tone, tone, tone], [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
    }
    made++;
  }
}

function far(pile, x, z, w, floors, seed) {
  const high = 3.4;
  const n = 3;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const top = (floors * (0.62 + 0.5 * roll(seed + i * 3 + j * 7)) - (i === 0 && j === 1 ? floors * 0.3 : 0)) * high;
    const [cx, cz] = [x + (i - 1) * w / n, z + (j - 1) * w / n];
    if (i === 1 && j === 1) continue;
    pile.box([cx, top / 2, cz], [w / n, top, w / n], { tint: [0.4, 0.38, 0.36], under: false, skew: 0.03, seed: seed + i });
    for (let f = 4; f < top / high; f += 4) pile.box([cx, f * high, cz], [w / n + 0.8, 0.5, w / n + 0.8], { tint: [0.6, 0.57, 0.54], skew: 0.1, seed: f + i });
  }
}

// Betongbiter i alle størrelser. De ligger tettest inntil husene.
function rubble(bane, material) {
  const out = [];
  const shapes = [0, 1, 2].map((s) => {
    const p = new Pile();
    p.add(lump(s * 5 + 2, s === 1 ? 0 : -1), new THREE.Matrix4().makeScale(...[[0.75, 0.3, 0.6], [0.5, 0.42, 0.55], [0.95, 0.16, 0.5]][s]), [0.95, 0.93, 0.9], 0.6);
    return p.geometry();
  });
  const turn = new THREE.Euler();
  for (let c = 0; c < 5; c++) {
    const places = [[], [], []];
    let made = 0;
    for (let i = 0; made < (c ? 180 : 0) && i < 9000; i++) {
      const k = i + c * 9001;
      const [x, z] = [roll(k * 1.31) * 64, Math.max(10, c * 31 + roll(k * 2.17) * 31)];
      if (z > LONG || (z > WALL.z0 - 1 && z < WALL.z1)) continue;
      const cell = bane.street(x, z);
      // Avstanden til nærmeste hus.
      let gap = 9;
      for (const [x0, z0, x1, z1, f] of HOUSES) if (f) gap = Math.min(gap, Math.max(x0 - x, x - x1, z0 - z, z - z1));
      if (gap < -1.5 || roll(k * 3.7) > 0.12 + 0.88 * smooth(3.2, 0, gap)) continue;
      const over = PIECES.find((p) => x > p.x0 - 0.3 && x < p.x1 + 0.3 && z > p.z0 - 0.3 && z < p.z1 + 0.3);
      if (over && over.kind !== 'ras' && over.kind !== 'tak') continue;
      const size = (cell ? 0.16 + 0.5 * roll(k + 0.5) ** 3 : 0.3 + 0.55 * roll(k + 0.5) ** 2);
      const y = (over && over.kind === 'ras' ? Terrain.heightOf(over, x, z) : base.at(x, z)) + size * 0.1 + (cell ? 0 : 0.7 * smooth(1, -1.5, gap) * roll(k));
      turn.set((roll(k + 1) - 0.5) * 1.3, roll(k + 2) * 6.3, (roll(k + 3) - 0.5) * 1.3);
      places[k % 3].push({ at: [x, y, z], size, turn: new THREE.Quaternion().setFromEuler(turn), tone: 0.45 + 0.55 * roll(k + 4) });
      made++;
    }
    // Søylene har slått ned gjennom asfalten, så det ligger brokker rundt føttene deres.
    for (const [n, [x, z, , r = 0.36]] of PILLARS.entries()) if (chunk(z) === c) for (let i = 0; i < 4; i++) {
      const k = n * 13 + i * 5;
      const [a, far] = [i * 1.57 + roll(k), r + 0.06 + 0.24 * roll(k + 1)];
      const [px, pz] = [x + Math.cos(a) * far, z + Math.sin(a) * far];
      const size = 0.14 + 0.24 * roll(k + 2) ** 2;
      turn.set((roll(k + 3) - 0.5) * 1.6, roll(k + 4) * 6.3, (roll(k + 6) - 0.5) * 1.6);
      if (PIECES.some((p) => p.dug && px > p.x0 && px < p.x1 && pz > p.z0 && pz < p.z1)) continue;
      places[k % 3].push({ at: [px, base.at(px, pz) + size * 0.12, pz], size, turn: new THREE.Quaternion().setFromEuler(turn), tone: 0.5 + 0.45 * roll(k + 7) });
    }
    places.forEach((list, s) => { if (list.length) out.push([many(shapes[s], list, material), c]); });
  }
  return out;
}
export { base };
