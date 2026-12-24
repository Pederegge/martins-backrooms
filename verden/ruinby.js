// Ruinbyen: kartet, og alt du ser der. Du kommer inn i sør (høy z) og skal nordover til porten i muren og stranden bak den.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { Terrain, bumps } from './terreng.js';
import { shared } from './flater.js';
import { loadMaterials } from './verden.js';
import * as ruinlys from './ruinlys.js';
import { makeTitan } from '../monstre/titan.js';
import { makeKraken } from '../monstre/blekksprut.js';
import { Sea } from './sjo.js';
import { Pile, Puffs, air, cards, falling, grit, gritMany, many, picture, setMood, skyDome } from './ruinlys.js';

export const [WIDE, LONG] = [64, 152];
export const SHORE = 9;          // z der sjøen begynner
export const WALL = { z0: 28, z1: 32, high: 42 }; // titanen er 26 meter, og skal ikke komme over
export const GATE = { x0: 28, x1: 36, high: 9 };
export const JETTY = { x0: 30, x1: 34, z0: 0, z1: 10, h: 0.55 };
export const START = { x: 16, y: 73, turn: 0 };
export const BEACH = { x: 16, y: 12, turn: 0 };

const roll = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Transformatoren som mangler deler, og bryteren ved porten. Transformatoren står under tak, så der er du trygg mens du reparerer.
export const STATION = { x: 42, z: 91.2, roof: [39.5, 87.5, 46, 93], high: 2.9 };
export const SWITCH = { x: 38.6, z: 33.6 };
// Kablene på bakken: én som viser veien fra start til transformatoren, og én fra den til porten.
export const CABLES = [
  [[34, 143], [37.2, 138], [37.4, 126], [37.3, 112], [37.5, 98], [38.6, 91.8], [40.6, 91.4]],
  [[40.6, 90.9], [38.4, 90.4], [37.3, 86], [37.5, 74], [37.2, 60], [37.5, 46], [38.2, 37], [38.6, 34]],
];
// Stedene en del kan ligge. To av dem brukes hver gang.
export const PARTS = [
  { x: 17, z: 99, h: 0, name: 'inne i ruinen' },
  { x: 53, z: 76, h: 4.4, name: 'på motorveien' },
  { x: 15, z: 66, h: 6.4, name: 'øverst i parkeringshuset' },
  { x: 43, z: 63, h: -2.2, name: 'nede i kanalen' },
];
// Der jerrykannen kan ligge på stranden.
export const CANS = [[9, 21], [52, 22], [46, 13], [16, 13], [57, 15]];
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

// Der man kan gå, i meter.
const OPEN = [
  [22, 138, 42, 152], [4, 128, 60, 140],                 // plassen der du kommer inn, og gata på tvers
  [4, 36, 12, 140], [26, 32, 38, 140], [50, 44, 60, 140], // tre gater nordover
  [4, 84, 60, 92],                                      // tverrgata på midten
  [14, 96, 24, 124], [12, 104, 14, 108], [24, 112, 26, 116], // rommet i ruinen, med en dør på hver side
  [12, 46, 26, 84], [42, 44, 46, 84],                   // parkeringshuset og kanalen
  [4, 32, 60, 44],                                      // plassen foran muren
  [GATE.x0, WALL.z0, GATE.x1, WALL.z1],
  [2, 10, 62, 28], [JETTY.x0, 0, JETTY.x1, 10],         // stranden og brygga
];
const CLOSED = [[16, 78, 26, 84]];

// Bilvrak og store steiner man går over.
const CARS = [[31, 134, 0.4], [36.4, 121, 1.9], [28.2, 90, 2.7], [35.5, 93.5, 0.2], [8, 112, 1.5], [57.6, 63, 1.4], [30, 52, 0.9], [47, 38, 2.2], [15, 37, 0.3], [9.6, 70, 1.2], [34.5, 66, 2.1]];
const ROCKS = [[24.5, 131.5, 0.9, 1.1], [41, 136, 1.1, 1.3], [5.5, 100, 0.8, 0.9], [10.8, 92, 0.9, 1.1], [58.4, 108, 0.7, 1], [27.6, 60, 0.9, 1.2], [36.7, 46, 0.8, 0.9], [21, 39, 1, 1.3], [53, 40, 1.1, 1.2], [11, 25, 1.2, 1.4], [40, 20, 1, 1.1], [24, 16, 0.8, 0.8], [55, 25, 1.3, 1.6]];
const POSTS = [[25.2, 136], [40.6, 128.6], [38.6, 84.6], [25.6, 93], [38.7, 97.5], [5, 118], [5, 94], [5, 74], [5, 54], [49.4, 85], [25, 43], [40, 43]];
// Søylene under motorveien og i parkeringshuset. De tåler vekten av en titan, så under der er du trygg.
const PILLARS = [
  ...[116, 108, 101, 93, 86, 78, 71.5].flatMap((z) => [[51, z, 4], [57, z, 4]]),
  ...[47, 54, 61, 69].flatMap((z) => [[13, z, 2.85], [19, z, 2.85], [25.2, z, 2.85]]),
  ...[63, 70, 77].flatMap((z) => [[12.6, z, 6], [21, z, 6]]),
  ...[100, 108, 116].map((z) => [19, z, 2.9]),
  ...SHELTERS.flatMap(([x, z, h = 2.25]) => [[-1.8, -1.6], [1.8, -1.6], [-1.8, 1.6], [1.8, 1.6]].filter((_, i) => roll(x + z + i) > 0.22).map(([a, b]) => [x + a, z + b, h, 0.17])),
  ...[[39.8, 87.8], [45.7, 87.8]].map(([x, z]) => [x, z, STATION.high, 0.17]),
];

const base = bumps(WIDE, LONG, 2, (x, z) => {
  const wild = 0.16 * Math.sin(x * 0.61 + z * 0.23) + 0.13 * Math.sin(z * 0.47 - x * 0.31 + 2) + 0.12 * (roll(x * 3.1 + z * 7.7) - 0.5);
  if (z > WALL.z1) return wild * smooth(WALL.z1, 44, z);
  // Stranden er en slak bakke ned mot vannet, med noen sanddyner.
  return wild * 0.8 * smooth(SHORE, 20, z) * smooth(WALL.z1, 26, z) + 0.35 * smooth(16, 24, z) * smooth(WALL.z0 + 2, 25, z) - 0.55 * smooth(17, 7, z);
});

export async function map() {
  const { City } = await import('./ruinkapittel.js');
  const trunks = [
    ...POSTS.map(([x, z]) => ({ x, z, r: 0.17, top: 9 })),
    ...PILLARS.map(([x, z, top, r = 0.36]) => ({ x, z, r, top })),
    ...[-0.8, 0, 0.8].map((s) => ({ x: STATION.x + s, z: STATION.z + 0.5, r: 0.62, top: 2.2 })),
  ];
  // Bilvrakene og steinene er ikke i veien. Du går rett over dem.
  const mounds = [
    ...CARS.flatMap(([x, z, a]) => [-1.4, 0, 1.4].map((s) => ({ x: x + Math.cos(a) * s, z: z - Math.sin(a) * s, r: 0.7, high: s ? 0.8 : 1.28 }))),
    ...ROCKS.map(([x, z, r, h]) => ({ x, z, r, high: h })),
  ];
  const bane = new Terrain({ name: 'The ruined city', key: 'ruinbyen', wide: WIDE / CELL, long: LONG / CELL, ground: base.at, open: OPEN, closed: CLOSED, pieces: PIECES, start: START, trunks, mounds });
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new City(quest);
  bane.gate(true);
  bane.air = 'by';
  return bane;
}

// Porten er stengt til strømmen er på og bryteren er dratt ned.
Terrain.prototype.gate = function gate(shut) {
  for (let x = GATE.x0 / CELL; x < GATE.x1 / CELL; x++) this.shut[shut ? 'add' : 'delete'](`h ${x} ${WALL.z1 / CELL}`);
};

// --- Alt du ser ---

const SOOT = [0.62, 0.58, 0.55];
const PALE = [1, 0.97, 0.93];

// Et utbombet hus: dekker, søyler og veggplater med hull til vinduer. Jo høyere opp, jo mer mangler. Det er tomt inni.
function ruin(pile, x0, z0, x1, z1, floors, seed, { high = 3.3, low = 0, worn = 1, open = [] } = {}) {
  const nx = Math.max(1, Math.round((x1 - x0) / 4));
  const nz = Math.max(1, Math.round((z1 - z0) / 4));
  const [dx, dz] = [(x1 - x0) / nx, (z1 - z0) / nz];
  // Hvor høyt hver søyle står. Ett hjørne har rast.
  const [cx, cz] = [roll(seed) * nx, roll(seed + 1) * nz];
  const tall = (i, j) => floors - worn * (3.4 * floors / 7) * Math.max(0, 1.25 - Math.hypot(i - cx, j - cz) / (0.55 * Math.max(nx, nz) + 0.8)) - 1.3 * roll(seed + i * 7.1 + j * 13.7);
  const at = (i, j) => [x0 + i * dx, z0 + j * dz];
  const shade = (y) => { const s = 0.55 + 0.45 * smooth(-1, 9, y) - 0.12 * roll(seed + y); return [s, s * 0.965, s * 0.92]; };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const top = Math.max(0.35, tall(i, j)) * high + low;
    if ((i && i < nx && j && j < nz) && top > low + 2 * high) continue; // søylene inne i huset ses nesten ikke
    const [x, z] = at(i, j);
    pile.box([x, (top + low) / 2, z], [0.55, top - low, 0.55], { tint: shade(top * 0.6), under: false, skew: 0.12, seed: seed + i + j });
  }
  for (let f = 1; f <= floors; f++) {
    const y = low + f * high;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const here = Math.min(tall(i, j), tall(i + 1, j), tall(i, j + 1), tall(i + 1, j + 1));
      if (here < f - 0.6) continue;
      const [x, z] = at(i, j);
      const inner = i > 0 && j > 0 && i < nx - 1 && j < nz - 1;
      if (inner && f < floors && roll(seed + f + i * 3 + j) > 0.4) continue;
      const cut = here < f + 0.2 ? 0.25 + 0.4 * roll(seed + f * 3.3 + i * 5 + j * 11) : 0;
      const tilt = cut > 0.45 ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((roll(i + f + seed) - 0.5) * 0.7, 0, (roll(j + f + seed) - 0.5) * 0.7)) : null;
      pile.box([x + dx / 2, y - 0.15, z + dz / 2], [dx * (1 - cut * 0.6) + 0.3, 0.3, dz * (1 - cut * 0.5) + 0.3], { tint: shade(y).map((c) => c * 0.85), turn: tilt, skew: cut * 0.5, seed: seed + f + i + j });
    }
  }
  const wall = (ax, az, bx, bz, f, k, i0, j0, i1, j1) => {
    const h = Math.min(tall(i0, j0), tall(i1, j1));
    if (h < f + 0.15) return;
    const kind = roll(seed + k * 3.7 + f * 17.3);
    if (f === 0 && open.some(([ox, oz]) => Math.hypot((ax + bx) / 2 - ox, (az + bz) / 2 - oz) < 3)) return;
    if (kind > 0.86) return;
    const y0 = low + f * high;
    const y1 = Math.min(y0 + high - 0.3, low + h * high + (roll(k + f) - 0.3));
    const tone = shade(y0).map((c, n) => c * (0.85 + 0.3 * roll(seed + k + f * 5)) * [1, 0.985, 0.96][n]);
    const p = (t, y) => [ax + (bx - ax) * t, y, az + (bz - az) * t];
    const part = (t0, a, t1, b, slope = 0) => pile.quad(p(t0, a), p(t1, a), p(t1, b - slope), p(t0, b + slope), tone);
    if (kind > 0.72 || y1 - y0 < 1.8) { part(0, y0, 1, y0 + Math.min(y1 - y0, 1 + kind), 0.4 * (roll(k) - 0.5)); return; }
    // To vinduer i hver plate.
    const [s, t] = [y0 + 0.9, Math.min(y1, y0 + 2.45)];
    part(0, y0, 1, s);
    part(0, s, 0.13, t);
    part(0.42, s, 0.58, t);
    part(0.87, s, 1, t);
    if (y1 > t + 0.1) part(0, t, 1, y1);
  };
  let k = 0;
  for (let f = 0; f < floors; f++) {
    for (let i = 0; i < nx; i++) {
      const [ax, az] = at(i, 0);
      wall(ax + dx, az, ax, az, f, k++, i + 1, 0, i, 0);
      wall(ax, z1, ax + dx, z1, f, k++, i, nz, i + 1, nz);
    }
    for (let j = 0; j < nz; j++) {
      const [ax, az] = at(0, j);
      wall(ax, az, ax, az + dz, f, k++, 0, j, 0, j + 1);
      wall(x1, az + dz, x1, az, f, k++, nx, j + 1, nx, j);
    }
  }
}

// Husene som står i kvartalene, innenfor det man kan gå på: x0, z0, x1, z1, etasjer.
const HOUSES = [
  [13, 93.5, 25, 127, 3, { open: [[13, 106], [25, 114]], low: 3.3 }],
  [39, 94, 49, 109, 8], [39, 113, 49, 127, 4],
  [27, 0, 0, 0, 0],
  [47, 58, 50, 83, 3], [38.6, 46, 41.6, 82, 5],
  [0.4, 104, 3.4, 134, 6], [0.4, 60, 3.4, 96, 4], [60.6, 96, 63.6, 134, 5], [60.6, 48, 63.6, 90, 7],
  [6, 141, 21, 151, 5], [43, 141, 58, 151, 7],
  [16.4, 78.6, 25.6, 83.6, 4],
];
// Det titanen ikke kan se gjennom. De øverste etasjene er så ødelagte at de ikke teller.
export const BLOCKS = HOUSES.filter((h) => h[4]).map(([x0, z0, x1, z1, floors, { high = 3.3, low = 0 } = {}]) => ({ x0, z0, x1, z1, high: low + floors * high * 0.7 }));
// Skyskraperne utenfor muren. De er bare omriss i tåka.
const FAR = [[-34, 118, 16, 15], [-22, 60, 14, 22], [-48, 84, 20, 12], [84, 110, 18, 19], [78, 66, 13, 27], [104, 84, 22, 14], [92, 30, 14, 11], [-30, 22, 15, 13], [14, 178, 17, 24], [50, 186, 20, 16], [-16, 170, 14, 13], [78, 164, 16, 20], [-70, 40, 24, 18], [118, 130, 22, 20]];

const chunk = (z) => Math.min(4, Math.max(0, Math.floor(z / 31)));

export async function build(bane, renderer) {
  const rest = () => new Promise((done) => setTimeout(done));
  const [, floorMap, wallMap, cardMap, sandMap] = await Promise.all([loadMaterials(renderer), picture('ruin-bunn', { renderer }), picture('ruin-vegg', { renderer }), picture('ruin-kort', { repeat: false, renderer }), picture('sand', { renderer })]);
  const group = new THREE.Group();
  const mats = {
    ground: grit(floorMap, { pale: 0.4, bright: 1.35, side: THREE.FrontSide }),
    sand: grit(sandMap, { pale: 0.35, bright: 1.25, side: THREE.FrontSide }),
    wall: grit(wallMap, { pale: 0.35, bright: 2.1 }),
    chips: gritMany(wallMap, { pale: 0.4, bright: 2.3, side: THREE.FrontSide }),
    cards: cards(cardMap, { sway: 0.5, bright: 0.5 }),
    iron: grit(wallMap, { pale: 0.9, bright: 0.75, wet: 0.35 }),
  };
  const piles = Array.from({ length: 5 }, () => ({ ground: new Pile(), wall: new Pile(), cards: new Pile(), iron: new Pile() }));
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
      [[x, z + 2], [x + 2, z + 2], [x + 2, z], [x, z]].map(([a, b]) => (beach ? [1, 1, 1].map((c) => c * (0.45 + 0.55 * smooth(SHORE - 1, SHORE + 6, b))) : shade(a, b))), null, beach ? 1 / 2.8 : 1 / 6);
  }
  await rest();
  for (const [n, h] of HOUSES.entries()) {
    if (!h[4]) continue;
    const [x0, z0, x1, z1, floors, more = {}] = h;
    ruin(piles[chunk((z0 + z1) / 2)].wall, x0, z0, x1, z1, floors, n * 31 + 3, more);
    if (n % 3 === 2) await rest();
  }
  parkedAndPaved(piles);
  theWall(piles[0].wall, piles[0].iron);
  sheds(piles[0].wall, piles[0].iron);
  await rest();
  wrecks(bane, piles);
  wires(piles);
  weeds(bane, piles);
  for (const p of piles) for (const [kind, pile] of Object.entries(p)) if (!pile.empty) group.add(pile.mesh(mats[kind]));
  group.add(sand.mesh(mats.sand));
  const skyline = new Pile();
  for (const [n, [x, z, w, f]] of FAR.entries()) far(skyline, x, z, w, f, n * 17 + 5);
  group.add(skyline.mesh(mats.wall));
  rubble(bane, mats.chips).forEach((m) => group.add(m));
  await rest();
  const [titan, kraken] = await Promise.all([makeTitan(ruinlys), makeKraken(ruinlys)]);
  const gate = theGate(mats);
  const sky = skyDome(shared.uNoise);
  const sea = new Sea(shared.uNoise);
  group.add(sea.mesh);
  const ash = falling(260);
  const puffs = new Puffs(shared.uNoise);
  group.add(gate.group, sky, ash, puffs.mesh);
  return place(group, { gate, puffs, ash, sky, sea, mats, titan, kraken, mood: 'by', dispose: () => kraken.dispose(), update: (delta, head) => {
    gate.update(delta);
    // Sjøen ses bare fra porten og stranden.
    sea.mesh.visible = head.z < 60;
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
    const { x0, x1, z0, z1, h0, h1, along, solid, kind } = p;
    const pile = piles[chunk((z0 + z1) / 2)][['ras', 'vei'].includes(kind) ? 'ground' : 'wall'];
    const tint = { vei: [0.6, 0.62, 0.66], ras: [0.95, 0.95, 0.95], plate: [0.72, 0.7, 0.67], kanal: [0.5, 0.5, 0.47], tak: [0.45, 0.43, 0.41], brygge: [0.42, 0.34, 0.27], skjul: [0.62, 0.55, 0.5] }[kind];
    const at = (x, z) => Terrain.heightOf(p, x, z);
    const steps = 2;
    // Oppsiden, delt i ruter så lyset blir ujevnt.
    for (let x = x0; x < x1; x += steps) for (let z = z0; z < z1; z += steps) {
      const t = (a, b) => tint.map((c) => c * (0.72 + 0.4 * roll(a * 1.3 + b * 2.7 + n)));
      pile.quad([x, at(x, z + 2) + 0.01, z + 2], [x + 2, at(x + 2, z + 2) + 0.01, z + 2], [x + 2, at(x + 2, z) + 0.01, z], [x, at(x, z) + 0.01, z], [t(x, z + 2), t(x + 2, z + 2), t(x + 2, z), t(x, z)], null, ['ras', 'vei'].includes(kind) ? 1 / 6 : 0.25);
    }
    const thick = solid ? null : kind === 'skjul' ? 0.2 : 0.45;
    const under = (x, z) => (p.dug ? 0.02 + base.at(x, z) : thick ? at(x, z) - thick : Math.min(at(x, z), base.at(x, z)) - 0.4);
    const dark = tint.map((c) => c * 0.62);
    const side = (ax, az, bx, bz) => {
      const cut = (x, z) => (p.dug ? at(x, z) : at(x, z) + 0.01);
      pile.quad([ax, under(ax, az), az], [bx, under(bx, bz), bz], [bx, cut(bx, bz), bz], [ax, cut(ax, az), az], [dark, dark, tint, tint].map((c) => (p.dug ? c.map((v) => v * 0.8) : c)));
    };
    if (!p.dug) { side(x0, z1, x1, z1); side(x1, z0, x0, z0); }
    side(x1, z1, x1, z0);
    side(x0, z0, x0, z1);
    if (thick) pile.quad([x0, at(x0, z0) - thick, z0], [x1, at(x1, z0) - thick, z0], [x1, at(x1, z1) - thick, z1], [x0, at(x0, z1) - thick, z1], dark.map((c) => c * 0.55));
    if (kind === 'vei') {
      // Autovernet, med hull der det er revet av.
      for (const s of [x0, x1]) for (let z = z0; z < z1; z += 2) {
        if (roll(z * 3 + s) > 0.7) continue;
        pile.box([s, at(s, z + 1) + 0.35, z + 1], [0.12, 0.3, 2.02], { tint: [0.6, 0.55, 0.5], turn: new THREE.Matrix4().makeRotationX(-Math.atan2(at(s, z + 2) - at(s, z), 2)) });
      }
    }
    // Knuste kanter.
    if (!['kanal', 'brygge', 'ras'].includes(kind)) for (let i = 0; i < 7; i++) {
      const u = roll(n * 7 + i);
      const [x, z] = i % 2 ? [x0 + (x1 - x0) * u, i % 4 > 1 ? z0 : z1] : [i % 4 ? x0 : x1, z0 + (z1 - z0) * u];
      pile.box([x, at(x, z) - 0.25, z], [0.9 + u, 0.42, 0.9 + roll(i + n)], { tint: dark, skew: 0.8, seed: n + i, turn: new THREE.Matrix4().makeRotationY(u * 3) });
    }
  }
  for (const [n, [x, z, top, r = 0.36]] of PILLARS.entries()) {
    const low = PIECES.some((p) => p.kind === 'plate' && top > 5) ? 0 : base.at(x, z) - 0.3;
    piles[chunk(z)].wall.box([x, (top + low) / 2, z], [r * 1.72, top - low + 0.1, r * 1.72], { tint: [0.6, 0.58, 0.55], under: false, skew: 0.08, seed: n });
  }
}

// Muren rundt hele byen. Den er mye høyere enn titanen, med ribber, bånd og en gang på toppen.
function theWall(pile, iron) {
  const { z0, z1, high } = WALL;
  const mid = (z0 + z1) / 2;
  const run = (ax, az, bx, bz, from = 0) => {
    const long = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(long / 8));
    const across = Math.abs(bx - ax) > Math.abs(bz - az);
    const box = (x, y, z, l, h, deep, tone, skew, seed) => pile.box([x, y, z], across ? [l, h, deep] : [deep, h, l], { tint: [tone, tone * 0.97, tone * 0.92], under: y > 10, skew, seed });
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
      const l = long / n;
      // Tre lag stein oppå hverandre, litt ulike i fargen.
      for (let k = 0; k < 3; k++) {
        const [low, top] = [from + ((high - from) * k) / 3, from + ((high - from) * (k + 1)) / 3];
        box(x, (low + top) / 2 - (k || from ? 0 : 0.5), z, l + 0.05, top - low + (k || from ? 0 : 1), 3.4 - 0.25 * k, 0.6 + 0.12 * k + 0.13 * roll(i * 3 + k * 7 + ax + az), 0.012, i + k);
        box(x, top - 0.35, z, l + 0.1, 0.7, 4.1 - 0.25 * k, 0.5 + 0.08 * k, 0.02, i);
      }
      // Ribber som gjør den tyngre å se på.
      if (!from) box(ax + (bx - ax) * (i / n), high * 0.46 - 0.5, az + (bz - az) * (i / n), 1.5, high * 0.92, 5, 0.46 + 0.1 * roll(i + ax), 0.02, i + 9);
      if (i % 2) for (let k = 0; k < 2; k++) {
        const o = (roll(i * 5 + k + ax) - 0.5) * 6;
        const at = across ? [x + o, high - 0.5, z] : [x, high - 0.5, z + o];
        iron.rod(at, [at[0] + (roll(k + i) - 0.5) * 1.4, high + 2 + roll(i + k * 3), at[2] + (roll(k * 2 + i) - 0.5) * 1.4], 0.07, [0.8, 0.5, 0.35], 3);
      }
    }
  };
  run(-2, mid, GATE.x0 - 1.2, mid);
  run(GATE.x1 + 1.2, mid, WIDE + 2, mid);
  run(GATE.x0 - 1.2, mid, GATE.x1 + 1.2, mid, GATE.high);
  run(-2.4, mid, -2.4, LONG + 3);
  run(WIDE + 2.4, mid, WIDE + 2.4, LONG + 3);
  run(-2, LONG + 3, WIDE + 2, LONG + 3);
  // Tårnene på hver side av porten.
  for (const s of [-1, 1]) {
    const x = (GATE.x0 + GATE.x1) / 2 + s * 5.9;
    pile.box([x, high / 2, mid], [3.4, high, 6], { tint: [0.52, 0.5, 0.47], under: false, skew: 0.015 });
    pile.box([x, high + 1, mid], [4.6, 2, 7.2], { tint: [0.42, 0.4, 0.38] });
    for (let i = 0; i < 4; i++) iron.box([x - s * 1.75, 2 + i * 3.4, mid + 2.2], [0.3, 0.5, 0.6], { tint: [0.7, 0.4, 0.2] });
  }
}

// Porten: to tunge ståldører med tre lamper over. To for delene og én for strømmen.
function theGate(mats) {
  const group = new THREE.Group();
  const doors = [-1, 1].map((s) => {
    const p = new Pile();
    p.box([0, GATE.high / 2, 0], [4, GATE.high, 0.5], { tint: [1.1, 0.82, 0.66], scale: 0.18 });
    for (let i = 0; i < 5; i++) p.box([0, 1 + i * 1.8, 0.32], [3.9, 0.3, 0.22], { tint: [0.6, 0.46, 0.4] });
    for (const x of [-1.8, 1.8]) p.box([x, GATE.high / 2, 0.32], [0.3, GATE.high, 0.2], { tint: [0.6, 0.46, 0.4] });
    p.box([0, 4.4, 0.42], [3.6, 0.24, 0.16], { tint: [0.8, 0.5, 0.36], turn: new THREE.Matrix4().makeRotationZ(0.62 * s) });
    const m = p.mesh(mats.iron);
    m.position.set(32 + s * 2, 0, WALL.z1 - 1.2);
    group.add(m);
    return m;
  });
  const bulb = new THREE.SphereGeometry(0.24, 14, 10);
  const lamps = [-1.4, 0, 1.4].map((x) => {
    const m = new THREE.Mesh(bulb, new THREE.MeshBasicMaterial({ color: 0xff2a14 }));
    m.position.set(32 + x, GATE.high + 1.2, WALL.z1 + 0.15);
    group.add(m);
    return m;
  });
  return {
    group, doors, open: 0, goal: 0,
    show(n) { lamps.forEach((m, i) => m.material.color.set(i < n ? 0x4dff8a : 0xff2a14)); },
    update(delta) {
      this.open += Math.sign(this.goal - this.open) * Math.min(Math.abs(this.goal - this.open), delta / 5);
      doors.forEach((m, i) => { m.position.x = 32 + (i ? 1 : -1) * (2 + 3.9 * smooth(0, 1, this.open)); });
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
  shed(10, 22.6, 0.3);
  shed(52, 23.6, -0.25);
  // Skrog som ligger på siden i sanden.
  for (const [x, z, a, long] of [[47.4, 14.2, 0.5, 7], [15, 14.6, 2.4, 5.4], [58, 17, 1.4, 6]]) {
    const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.12, a, 0.75, 'YXZ'));
    for (let i = 0; i < 9; i++) {
      const t = i / 8 - 0.5;
      const w = 1.25 * Math.sqrt(Math.max(0.05, 1 - (2 * Math.abs(t)) ** 2.6));
      for (const s of [-1, 1]) {
        const v = new THREE.Vector3(s * w * 0.8, 0.5, t * long).applyMatrix4(turn);
        if (roll(i * 3 + s + x) < 0.84) pile.box([x + v.x, base.at(x, z) + v.y + 0.4, z + v.z], [0.09, 1.15, long / 8 + 0.03], { turn: turn.clone().multiply(new THREE.Matrix4().makeRotationZ(s * -0.35)), tint: s > 0 ? [0.55, 0.36, 0.3] : [0.42, 0.46, 0.5], skew: 0.08, seed: i });
      }
      iron.rod(new THREE.Vector3(-w, 0.75, t * long).applyMatrix4(turn).add(new THREE.Vector3(x, base.at(x, z) + 0.2, z)).toArray(), new THREE.Vector3(w, 0.3, t * long).applyMatrix4(turn).add(new THREE.Vector3(x, base.at(x, z) + 0.1, z)).toArray(), 0.05, [0.6, 0.45, 0.35], 4);
    }
  }
  // Stolpene brygga står på, og plankene.
  for (let i = 0; i < 25; i++) pile.box([(JETTY.x0 + JETTY.x1) / 2 + 0.1 * (roll(i) - 0.5), JETTY.h - 0.02, 0.2 + i * 0.4], [4.1, 0.09, 0.36], { tint: wood.map((c) => c * (0.6 + 0.6 * roll(i * 3))), skew: 0.03, seed: i, scale: 0.6, turn: new THREE.Matrix4().makeRotationY(0.03 * (roll(i + 2) - 0.5)) });
  for (let z = 0; z <= 10; z += 2.5) for (const x of [JETTY.x0 + 0.1, JETTY.x1 - 0.1]) iron.rod([x, -3, z], [x, 1.1 + 0.3 * roll(z + x), z], 0.12, [0.65, 0.5, 0.4], 6);
}

function wrecks(bane, piles) {
  for (const [n, [x, z, a]] of CARS.entries()) {
    const y = base.at(x, z);
    const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((roll(n) - 0.5) * 0.14, a, (roll(n + 5) - 0.5) * 0.18, 'YXZ'));
    const { iron, wall } = piles[chunk(z)];
    const colour = [[0.72, 0.42, 0.3], [0.5, 0.42, 0.36], [0.62, 0.5, 0.4]][n % 3];
    const put = (at, size, tint, skew = 0.1) => { const v = new THREE.Vector3(...at).applyMatrix4(turn); iron.box([x + v.x, y + v.y, z + v.z], size, { turn, tint, skew, seed: n }); };
    put([0, 0.5, 0], [4.1, 0.5, 1.65], colour, 0.05);
    put([-0.25, 1.24, 0], [1.9, 0.07, 1.4], colour.map((c) => c * 0.8), 0.12);
    for (const [u, w] of [[-1.25, 0.7], [-1.25, -0.7], [0.72, 0.7], [0.72, -0.7]]) {
      const p = new THREE.Vector3(u, 0.75, w).applyMatrix4(turn);
      const q = new THREE.Vector3(u * 0.8 - 0.1, 1.24, w * 0.9).applyMatrix4(turn);
      iron.rod([x + p.x, y + p.y, z + p.z], [x + q.x, y + q.y, z + q.z], 0.05, colour, 4);
    }
    put([0, 0.78, 0], [1.7, 0.1, 1.3], [0.12, 0.11, 0.1]);
    for (const [u, w] of [[-1.35, 0.8], [-1.35, -0.8], [1.3, 0.8], [1.3, -0.8]]) if (roll(n + u * w) > 0.25) put([u, 0.26, w], [0.6, 0.6, 0.2], [0.16, 0.15, 0.14], 0.2);
  }
  const rock = new THREE.DodecahedronGeometry(1, 0);
  for (const [n, [x, z, r, h]] of ROCKS.entries()) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, base.at(x, z) + h * 0.35, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(n, n * 2, n * 3)), new THREE.Vector3(r * 1.05, h * 0.75, r * 1.05));
    piles[chunk(z)].wall.add(rock, m, [0.62, 0.6, 0.57], 0.35);
  }
}

function wires(piles) {
  const tops = [];
  for (const [n, [x, z]] of POSTS.entries()) {
    const lean = [(roll(n) - 0.5) * 1.6, (roll(n + 3) - 0.5) * 1.6];
    const top = [x + lean[0], 7.6, z + lean[1]];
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
    const inside = bane.isInside(x, z);
    if (z > WALL.z0 - 1 && z < WALL.z1 + 1) continue;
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
    for (let f = 3; f < top / high; f += 2) pile.box([cx, f * high, cz], [w / n + 0.8, 0.5, w / n + 0.8], { tint: [0.6, 0.57, 0.54], skew: 0.1, seed: f + i });
  }
}

// Betongbiter i alle størrelser. De ligger tettest inntil husene.
function rubble(bane, material) {
  const out = [];
  const shapes = [0, 1, 2].map((s) => {
    const p = new Pile();
    p.box([0, 0, 0], [[1.2, 0.35, 0.9], [0.7, 0.6, 0.8], [1.7, 0.16, 0.7]][s], { skew: 0.75, seed: s * 5 + 2, tint: [0.9, 0.88, 0.85] });
    return p.geometry();
  });
  const turn = new THREE.Euler();
  for (let c = 0; c < 5; c++) {
    const places = [[], [], []];
    let made = 0;
    for (let i = 0; made < (c ? 330 : 70) && i < 9000; i++) {
      const k = i + c * 9001;
      const [x, z] = [roll(k * 1.31) * 64, Math.max(10, c * 31 + roll(k * 2.17) * 31)];
      if (z > LONG || (z > WALL.z0 - 1 && z < WALL.z1)) continue;
      const cell = bane.isInside(x, z);
      // Avstanden til nærmeste hus.
      let gap = 9;
      for (const [x0, z0, x1, z1, f] of HOUSES) if (f) gap = Math.min(gap, Math.max(x0 - x, x - x1, z0 - z, z - z1));
      if (gap < -1.5 || roll(k * 3.7) > 0.12 + 0.88 * smooth(3.2, 0, gap)) continue;
      const over = PIECES.find((p) => x > p.x0 - 0.3 && x < p.x1 + 0.3 && z > p.z0 - 0.3 && z < p.z1 + 0.3);
      if (over && over.kind !== 'ras' && over.kind !== 'tak') continue;
      const size = (cell ? 0.16 + 0.5 * roll(k + 0.5) ** 3 : 0.4 + 1.1 * roll(k + 0.5) ** 2);
      const y = (over && over.kind === 'ras' ? Terrain.heightOf(over, x, z) : base.at(x, z)) + size * 0.1 + (cell ? 0 : 0.7 * smooth(1, -1.5, gap) * roll(k));
      turn.set((roll(k + 1) - 0.5) * 1.3, roll(k + 2) * 6.3, (roll(k + 3) - 0.5) * 1.3);
      places[k % 3].push({ at: [x, y, z], size, turn: new THREE.Quaternion().setFromEuler(turn), tone: 0.45 + 0.55 * roll(k + 4) });
      made++;
    }
    places.forEach((list, s) => { if (list.length) out.push(many(shapes[s], list, material)); });
  }
  return out;
}
export { PALE, SOOT, base };
