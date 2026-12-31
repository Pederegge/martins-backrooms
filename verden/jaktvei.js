// Ruta gjennom romskipet, fra der dere våkner til romjageren: én vei, med to sjakter å klatre opp og ledninger å svinge i (Peder 30.12.2026).
// Det som ikke er på ruta, er borte. Banene dere har vært på, står langs den som kulisser, se jaktbygg.js. Selve jakten er i jakten.js.
// Bruene er et ekstra gulv oppe i høyden, se duellhoyder.js. Vakter og venner spør om gulvet nede, for groundAt svarer etter hvor høyt øynene dine er.
import { CELL, HEIGHT, SIZE, cellIndex } from './bane.js';
import { Levels, lofts, raise } from './duellhoyder.js';

const EDGES = SIZE + 1;
export const HIGH = 3.2;         // så høyt ligger bruene, over kanten på veggene
export const LIP = 2.7;          // så høyt når veggen under dem
const SKY = 12;                  // der man klatrer og svinger, er det åpent oppover
// Bruene: x, y, bredde og dybde i ruter. A er toppen av den første sjakten, B er der ledningene slutter, C er den lange brua, og D er midt i kamerahallen.
export const DECKS = { a: [28, 3, 2, 4], b: [21, 3, 1, 2], c: [16, 6, 2, 5], d: [16, 17, 2, 2] };
// Her er det ikke noe rekkverk, for her kommer man opp, svinger seg av gårde eller lander.
const OPEN = [[28, 7], [29, 7], [27, 3], [27, 4], [22, 3], [22, 4], [20, 4], [20, 3], [16, 5], [17, 5], [16, 11], [17, 11], [16, 16], [17, 16], [16, 19], [17, 19]];
// Buret Kiki lurer vaktene inn i: midten, og hvor langt det er. Det er åpent mot øst.
export const CAGE = { x: 28.6, z: 5, long: 3.2, wide: 2.6, high: 2.5 };
// Veggene under bruene som man klatrer opp langs: midten, bredden, og veien ut fra dem som [x, z]. Alle når opp til kanten.
export const SHAFTS = [
  { x: 58, z: 14, wide: 3.9, out: [0, 1] },   // den første sjakten
  { x: 56, z: 8, wide: 3.9, out: [-1, 0] },   // tilbake opp fra laserne
  { x: 44, z: 8, wide: 3.9, out: [1, 0] },    // eller opp på den andre siden
  { x: 34, z: 12, wide: 3.9, out: [0, -1] },  // den andre sjakten
  { x: 34, z: 22, wide: 3.9, out: [0, 1] },   // tilbake opp fra kamerahallen
];
const BACK = { x: 42, z: 8, wide: 3.9, out: [-1, 0] }; // baksiden av bru B, der det ikke er noe å klatre i
// Ledningene: x, z og veien de svinger. De henger så høyt at man kan gripe dem fra brua.
const WIRES = [[52.7, 7.8, 1, 0], [47.3, 8.2, 1, 0], [34, 25.4, 0, 1], [34, 31.1, 0, 1]];
const [LONG, TOP] = [8.3, HIGH + 6.6];
export const wires = () => WIRES.map(([x, z, ...way], i) => ({ x, y: TOP, z, long: LONG, wide: 0.25, way, phase: i * 1.7, thick: 0.034 }));
export const chains = [{ x: 34, y: 7, z: 46, long: Math.hypot(7 - 0.95, 2.2), wide: 2.2, way: [0, 1], phase: 1, thick: 0.05 }];
export const lands = () => Object.values(DECKS).map(([x, y, w, h]) => ({ x0: x * CELL, x1: (x + w) * CELL, z0: y * CELL, z1: (y + h) * CELL, h0: HIGH }));
// Veien midt i ruta, som x, y og z i meter. Den går også opp sjaktene og gjennom lufta. Mango flyr langs den, og vennene følger den.
export const WAY = [
  [57, 0, 31], [58, 0, 26], [58, 0, 14.45, 'sjakt'], [58, HIGH, 14.4], [58, HIGH, 9.5], [56.8, HIGH, 8, 'svev'],
  [43, HIGH, 8, 'landet'], [41.4, HIGH, 8.8], [40.4, 0, 9, 'lab'], [36, 0, 9.2], [34, 0, 11.55, 'sjakt2'],
  [34, HIGH, 11.6, 'bru'], [34, HIGH, 21.6, 'svev2'], [34, HIGH, 34.6, 'landet2'], [34, HIGH, 37.6], [34, 0, 38.8, 'gang'],
  [34, 0, 42.6, 'svev3'], [34, 0, 49.4, 'landet3'], [33, 0, 51], [30, 0, 51.2, 'gul'], [25, 0, 51], [25, 0, 48.6, 'studio'],
  [23.5, 0, 46.5], [17, 0, 46], [13, 0, 45.6], [10.5, 0, 46], [7.6, 0, 47.4],
];
const START = [28, 15];
const SHUT = [['v', 21, 15, 16], ['v', 13, 11, 19], ['v', 18, 25, 29], ['h', 17, 10, 11], ['h', 18, 10, 11]];
const LAVA = { x: 11, y: 1 };    // porten til smelteverket er innerst i laboratoriet nå, for den gamle kroken er borte
const LAMPS = [[25, 4, 'kald'], [15, 3, 'syk'], [16, 14, 'kald'], [19, 17, 'bla'], [16, 23, 'rust'], [15, 27, 'kald'], [12, 27, 'varm']];

// Er stedet like ved ruta, der den går på gulvet? Under bruene og bak sjaktene kommer man ikke, så der skal det ikke ligge noe å hente.
const ASIDE = 3.4;
const beside = (bane, x, z) => WAY.some(([ax, ah, az], i) => {
  const [bx, bh, bz, how = ''] = WAY[i + 1] ?? [];
  if (bx === undefined || ah || bh || WAY[i][3]?.startsWith('svev') || (how.startsWith('landet'))) return false;
  const long = (bx - ax) ** 2 + (bz - az) ** 2;
  const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long));
  const [px, pz] = [ax + t * (bx - ax), az + t * (bz - az)];
  return Math.hypot(px - x, pz - z) < ASIDE && !bane.wallsBetween(px, pz, x, z);
});

// Stenger det som ikke er på ruta, og tar bort det bak. Kalles rett etter carve i studio.js.
export function seal(bane) {
  bane.airy = open;
  const wall = (kind, x, y) => { (kind === 'v' ? bane.wallV : bane.wallH)[y * EDGES + x] = 1; };
  for (const [kind, at, from, to] of SHUT) for (let i = from; i <= to; i++) if (kind === 'v') wall('v', at, i); else wall('h', i, at);
  const kept = new Set([cellIndex(...START)]);
  const queue = [START];
  while (queue.length) {
    const [x, y] = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [a, b] = [x + dx, y + dy];
      if (!bane.floorAt(a, b) || kept.has(cellIndex(a, b)) || bane.edge(dx !== 0, Math.max(x, a), Math.max(y, b))) continue;
      kept.add(cellIndex(a, b));
      queue.push([a, b]);
    }
  }
  // Gangen vaktene kommer fra, er med. Den ender i en lukket dør.
  for (let i = 0; i < SIZE * SIZE; i++) if (!kept.has(i)) bane.floor[i] = 0;
  const decks = new Set(Object.values(DECKS).flatMap(([x, y, w, h]) => Array.from({ length: w * h }, (_, i) => cellIndex(x + i % w, y + Math.floor(i / w)))));
  const clear = new Set([...decks, ...WAY.map(([x, , z]) => cellIndex(Math.floor(x / CELL), Math.floor(z / CELL)))]);
  bane.things = bane.things.filter((t) => {
    if (!bane.floorAt(t.x, t.y) || t.type === 'celle' || t.type === 'monster') return false; // vaktene og hendene er nok, og ingen skal lete
    return !(clear.has(cellIndex(t.x, t.y)) && ['tank', 'hologram', 'romvesen', 'lampe'].includes(t.type));
  });
  bane.within = (x, y) => !decks.has(cellIndex(x, y)) && beside(bane, (x + 0.5) * CELL, (y + 0.5) * CELL);
  for (const [x, y, colour] of LAMPS) bane.things.push({ type: 'lampe', x, y, colour });
}

export const keep = Object.values(DECKS).flatMap(([x, y, w, h]) => Array.from({ length: w * h }, (_, i) => [x + i % w, y + Math.floor(i / w)]))
  .concat([[28, 7], [29, 7], [28, 8], [29, 8], [16, 5], [17, 5], [LAVA.x, LAVA.y], ...[11, 12, 13, 14, 15].flatMap((x) => [1, 2, 3, 4, 5].map((y) => [x, y])), ...[22, 23, 24, 25, 26, 27].flatMap((x) => [[x, 3], [x, 4]]), ...[21, 22, 23, 24].flatMap((y) => [[16, y], [17, y]]), ...[11, 12, 13, 14, 15, 16, 17].flatMap((x) => [25, 26, 27, 28, 29].map((y) => [x, y]))]);

// Her er det ingen bjelker i taket, for her går veien i høyden. Da ser du lerretene over veggene.
export const open = (x, y) => (y <= 9 && x >= 20) || (y <= 19 && x >= 13 && x <= 20);

const board = ({ x, z, wide, out: [dx, dz] }) => ({ x, z, turn: 0, wide: dx ? 0.24 : wide, deep: dz ? 0.24 : wide, low: 0, high: LIP, rail: true });

const bars = () => { const { x, z, long, wide, high } = CAGE; return [...[-1, 1].map((k) => ({ x, z: z + k * wide / 2, turn: 0, wide: long, deep: 0.14, high })), { x: x - long / 2, z, turn: 0, wide: 0.14, deep: wide, high }]; };

// Løfter bruene på plass. Kalles når alt annet på gulvet er satt ut.
export function build(bane) {
  const flat = bane.groundAt.bind(bane);
  const walled = (x, y, dx, dy) => bane.edge(dx !== 0, Math.max(x, x + dx), Math.max(y, y + dy)) > 0;
  const up = lofts(Object.values(DECKS).map((r) => ({ rects: [r], ramps: [], level: HIGH, open: OPEN })), flat, walled);
  raise(bane, up, { solid: flat, ship: true });
  bane.raised = true;
  const old = bane.furniture?.boxes ?? [];
  const wide = (x, z) => ['a', 'b', 'c', 'd'].some((k) => { const [a, b, w, h] = DECKS[k]; return x > a * CELL && x < (a + w) * CELL && z > b * CELL && z < (b + h) * CELL; });
  bane.furniture = new Levels([...old, ...SHAFTS.map(board), board(BACK), ...bars(), ...up.fences, ...up.posts.filter((p) => !WAY.some(([x, y, z]) => !y && Math.hypot(x - p.x, z - p.z) < 1.3) && !SHAFTS.some((q) => Math.abs(q.x - p.x) < (q.out[0] ? 0.4 : q.wide / 2) && Math.abs(q.z - p.z) < (q.out[1] ? 0.4 : q.wide / 2)))], bane);
  bane.solidAt = (x, y, z) => bane.furniture.touches(x, y, z);
  // Der man klatrer, svinger og går i høyden, er det åpent oppover. Ellers når hodet til kanten av veggen, som før.
  const free = (x, z) => wide(x, z) || (x > 42 && x < 60 && z > 6 && z < 20) || (x > 40 && x < 60 && z > 6 && z < 10) || (x > 32 && x < 36 && z > 8 && z < 40);
  bane.headroomAt = (x, z) => (free(x, z) ? Math.min(SKY, up.roof(x, z, bane.eyes() - 0.45)) : flat(x, z) + HEIGHT);
  const lip = bane.holdAt;
  bane.holdAt = (x, y, z, hung = false) => {
    const reach = hung ? 0.42 : 0.24;
    for (const s of SHAFTS) {
      const [dx, dz] = s.out;
      const off = dx ? (x - s.x) * dx : (z - s.z) * dz;
      const along = dx ? z - s.z : x - s.x;
      if (y > -0.1 && y < HIGH + 0.25 && Math.abs(along) < s.wide / 2 + 0.05 && off > -reach && off < 0.12 + reach) return s;
    }
    return lip(x, y, z, hung);
  };
}
