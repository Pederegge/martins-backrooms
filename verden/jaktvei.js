// Den siste flukten gjennom romskipet, fra der dere våkner til kontrollrommet (Peder 31.12.2026: rask, høy og truende, og det er her de blir aper igjen).
// Alt er hugget ut i kode: en teknisk sjakt, tårnet der de kloner aper, broa, skjermveggen, TV-studioet, sklia og leketøysfabrikken. Det som skjer, står i jakten.js.
// Gulvet i de store hallene er mykt: en hinne, luftputer og skumgummi. Faller du, spretter du opp igjen der du var, se jaktfart.js. Derfor er det ingen bunn å gå seg bort på.
import { CELL, HEIGHT, SHIP, SIZE, cellIndex } from './bane.js';
import { Levels } from './duellhoyder.js';

const EDGES = SIZE + 1;
const SKY = 25;                  // så høyt kan hodet komme i hallene
const [STEP, THICK, RIM] = [0.35, 0.2, 0.42]; // er føttene så lite under en kant, står du på den
// Hvor høyt det myke gulvet ligger. Utenfor er gulvet 0.
export const [GEL, BAGS, FOAM] = [5, 10, 1.2];
export const SOFT = {
  gel: { x0: 34, x1: 56, z0: 2, z1: 18, h: GEL },       // tårnet
  gel2: { x0: 34, x1: 42, z0: 18, z1: 30, h: GEL },     // under broa
  bags: { x0: 28, x1: 44, z0: 30, z1: 46.4, h: BAGS },  // studioet
  foam: { x0: 28, x1: 58, z0: 46.4, z1: 60, h: FOAM },  // fabrikken
};
// Det man går på. run er farten et bånd har, i meter i sekundet, og h1 er høyden i den andre enden av en skråning.
export const FLOORS = {
  hylla: { x0: 56.1, x1: 60, z0: 8, z1: 13.95, h: 4.4 },
  a: { x0: 51, x1: 56.1, z0: 6, z1: 11, h: 9 },
  b: { x0: 34.5, x1: 38.5, z0: 7.5, z1: 11.5, h: 10 },
  c: { x0: 34.5, x1: 38.5, z0: 23.5, z1: 29.95, h: 10 },
  d: { x0: 34.5, x1: 43, z0: 30, z1: 33.5, h: 15 },
  e: { x0: 28.6, x1: 33, z0: 46.6, z1: 50.4, h: 14 },
  sklie: { x0: 33, x1: 54, z0: 46.8, z1: 50.2, h: 14, h1: 6, slide: true },
  f: { x0: 54, x1: 57.6, z0: 46.6, z1: 56, h: 6 },
  band1: { x0: 44.7, x1: 54, z0: 52.6, z1: 56, h: 6, run: 1.5 },
  band2: { x0: 33.9, x1: 41.2, z0: 52.6, z1: 56, h: 5, run: 1.5 },
  g: { x0: 28, x1: 31, z0: 51, z1: 56, h: 1.9 },
};
// Stempler og kosedyr som spretter: midten, radien, toppen, og stedet de sender deg.
export const SPRINGS = [
  { x: 58, z: 10.2, r: 0.95, top: 4.55, to: [54, 9, 8.6] },
  { x: 49.75, z: 6.9, r: 1.15, top: 8.5, to: [43.3, 9.1, 3.9] },
  { x: 43.3, z: 3.9, r: 1.1, top: 9.1, to: [39.4, 9.7, 4.9] },
  { x: 39.4, z: 4.9, r: 1.1, top: 9.7, to: [36.6, 10, 9.3] },
  { x: 43.4, z: 54.3, r: 1.2, top: 5.3, to: [40.2, 5, 54.3], toy: true },
  { x: 32.7, z: 54.3, r: 1.1, top: 3.6, to: [29.6, 1.9, 53.6], toy: true },
];
// Veggene man klatrer i: midten, bredden, veien ut som [x, z], og hvor de begynner og slutter.
export const SHAFTS = [
  { x: 58, z: 14, wide: 3.9, out: [0, 1], low: 0, high: 4.4 },
  { x: 36.5, z: 30, wide: 4, out: [0, -1], low: GEL, high: 15 },
];
// Vegger som stopper deg inne i hallene: x, z, bredde langs x, bredde langs z, fra og til.
const WALLS = [
  [58, 14, 3.9, 0.24, 0, 3.9], [56, 5, 0.24, 6, 0, 26], [56, 14.5, 0.24, 7, 0, 26], [56, 9.5, 0.24, 3, 0, 8.5],
  [58, 8, 4, 0.24, 0, 26], [38, 30, 8, 0.24, 0, 14.5], [36, 46.4, 16, 0.24, 0, 9.7], [38, 18, 0.24, 0.24, 0, 0.1],
];
// Ledningene: x, z, veien de svinger, og høyden på det du kommer fra. De henger så høyt at man kan gripe dem fra kanten.
const way = (() => { const [a, b] = [31.6 - 41, 47 - 33.5]; const l = Math.hypot(a, b); return [a / l, b / l, l]; })();
export const RUN = { from: [41, 33.5], way };
const WIRES = [[36.5, 14.8, 0, 1, 10], [36.5, 20.2, 0, 1, 10], ...[3.25, 8.25, 13.25].map((s, i) => [41 + way[0] * s, 33.5 + way[1] * s, way[0], way[1], 15 - 0.3 * i])];
const [LONG, OVER] = [8.3, 6.6];
export const wires = () => WIRES.map(([x, z, a, b, h], i) => ({ x, y: h + OVER, z, long: LONG, wide: 0.25, way: [a, b], phase: i * 1.7, thick: 0.034, hoist: 0.8 }));
export const chains = [];
export const lands = () => ['a', 'b', 'c', 'd', 'e'].map((k) => { const p = FLOORS[k]; return { x0: p.x0, x1: p.x1, z0: p.z0, z1: p.z1, h0: p.h }; });
const at = (s) => [41 + way[0] * s, 33.5 + way[1] * s];
// Veien midt i ruta, som x, y og z i meter. Mango flyr langs den, og vennene følger den.
export const WAY = [
  [57, 0, 31], [58, 0, 26], [58, 0, 14.45, 'sjakt'], [58, 4.4, 14.4], [58, 4.4, 12.2], [58, 4.5, 10.3, 'hopp'],
  [54, 9, 8.6, 'tarn'], [51.6, 9, 7.6, 'hopp2'], [49.75, 8.5, 6.9, 'hopp3'], [43.3, 9.1, 3.9, 'hopp4'], [39.4, 9.7, 4.9, 'hopp5'],
  [36.6, 10, 8.8, 'landet'], [36.5, 10, 11.4, 'svev'], [36.5, 10, 23.7, 'bru'], [36.5, 10, 29.5, 'skjerm'], [36.5, 15, 29.6],
  [36.7, 15, 31.6, 'topp'], [40.6, 15, 32.4], [41, 15, 33.4, 'svev2'], [31.6, 14, 46.8, 'landet2'], [31.4, 14, 48.4], [33, 14, 48.5, 'rutsj'],
  [54, 6, 48.5, 'fabrikk'], [55.7, 6, 50.6], [55.6, 6, 54], [54, 6, 54.3, 'band'], [44.8, 6, 54.3, 'hopp6'], [43.4, 5.3, 54.3, 'hopp7'],
  [41, 5, 54.3, 'band2'], [34, 5, 54.3, 'hopp8'], [32.7, 3.6, 54.3, 'hopp9'], [30.4, 1.9, 53.8, 'ut'], [28.1, 1.9, 52.6, 'ned'], [26.8, 0, 52, 'gul'],
  [25, 0, 51.2], [25, 0, 48.6, 'studio'], [23.5, 0, 46.5], [17, 0, 46], [13, 0, 45.6], [10.5, 0, 46], [7.6, 0, 47.4],
];
void at;

const START = [28, 15];
// Rutene som er med, som x, y, bredde og høyde. Resten øst for kontrollrommet er borte.
const ROOMS = [[26, 11, 6, 9], [22, 15, 4, 2], [28, 4, 2, 7], [17, 1, 11, 8], [17, 9, 4, 6], [14, 15, 8, 9], [14, 22, 15, 8], [12, 25, 2, 2]];
const LAVA = { x: 11, y: 1 };
const LAMPS = [[29, 9, 'rod'], [12, 26, 'kald']];
const cells = ([x, y, w, h]) => Array.from({ length: w * h }, (_, i) => [x + i % w, y + Math.floor(i / w)]);
const HALLS = ROOMS.slice(3, 7).flatMap(cells).concat(cells([28, 4, 2, 4]));
const halls = new Set(HALLS.map(([x, y]) => cellIndex(x, y)));

// Er stedet like ved ruta, der den går på gulvet? Oppe i hallene skal det ikke ligge noe å hente.
const ASIDE = 3.4;
const beside = (bane, x, z) => WAY.some(([ax, ah, az], i) => {
  const [bx, bh, bz] = WAY[i + 1] ?? [];
  if (bx === undefined || ah || bh || WAY[i][3] === 'sjakt') return false;
  const long = (bx - ax) ** 2 + (bz - az) ** 2;
  const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long));
  const [px, pz] = [ax + t * (bx - ax), az + t * (bz - az)];
  return Math.hypot(px - x, pz - z) < ASIDE && !bane.wallsBetween(px, pz, x, z);
});

// Hugger hallene ut, og tar bort det som var der. Kalles rett etter carve i studio.js.
export function seal(bane) {
  bane.airy = open;
  const mine = (x, y) => x >= 13 || (x >= 11 && y >= 25);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (mine(x, y) || (y < 17 && x > 7)) bane.floor[cellIndex(x, y)] = 0;
  const lost = (x, y) => (mine(x, y) || (y < 17 && x > 7));
  for (let y = 0; y <= SIZE; y++) for (let x = 0; x <= SIZE; x++) {
    if (lost(x, y) && lost(x - 1, y)) bane.wallV[y * EDGES + x] = 0;
    if (lost(x, y) && lost(x, y - 1)) bane.wallH[y * EDGES + x] = 0;
  }
  for (const room of ROOMS) for (const [x, y] of cells(room)) { bane.floor[cellIndex(x, y)] = SHIP; bane.water[cellIndex(x, y)] = 0; }
  for (const y of [15, 16]) bane.wallV[y * EDGES + 22] = 1; // vaktene kommer ut her, og hallen er på den andre siden
  bane.things = bane.things.filter((t) => bane.floorAt(t.x, t.y) && !halls.has(cellIndex(t.x, t.y)) && !['celle', 'monster'].includes(t.type)
    && !(['tank', 'hologram', 'romvesen'].includes(t.type) && [28, 29].includes(t.x)));
  for (const y of [11, 13]) for (const x of [26, 31]) if (!bane.things.some((t) => t.x === x && t.y === y)) bane.things.push({ type: 'tank', x, y });
  for (const [x, y, colour] of LAMPS) bane.things.push({ type: 'lampe', x, y, colour });
  bane.within = (x, y) => !halls.has(cellIndex(x, y)) && beside(bane, (x + 0.5) * CELL, (y + 0.5) * CELL);
  void START; void LAVA;
}

export const keep = [...HALLS, ...cells([28, 8, 2, 12]), ...cells([12, 25, 2, 2])];

// Her er det ingen bjelker i taket.
export const open = (x, y) => halls.has(cellIndex(x, y));

const inside = (p, x, z, more = 0) => x > p.x0 - more && x < p.x1 + more && z > p.z0 - more && z < p.z1 + more;
const top = (p, x) => (p.h1 === undefined ? p.h : p.h + (p.h1 - p.h) * Math.min(1, Math.max(0, (x - p.x0) / (p.x1 - p.x0))));
const DISCS = SPRINGS.map((s) => ({ ...s, x0: s.x - s.r, x1: s.x + s.r, z0: s.z - s.r, z1: s.z + s.r, h: s.top, disc: true }));
const ALL = [...Object.entries(FLOORS).map(([key, p]) => Object.assign(p, { key })), ...DISCS];
const over = (p, x, z) => inside(p, x, z) && (!p.disc || Math.hypot(x - p.x, z - p.z) < p.r);

// Det du står på når føttene er i høyden from: et av gulvene, eller null når det er bakken.
export function floorOf(x, z, from) {
  let best = null;
  for (const p of ALL) if (over(p, x, z) && from > top(p, x) - STEP && (!best || top(p, x) > top(best, x))) best = p;
  return best;
}

// Rekkverk der man ikke skal utfor: langs sklia, bak dekkene og langs båndene er det åpent.
const rail = (x0, z0, x1, z1, h) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, turn: 0, wide: Math.max(0.16, x1 - x0), deep: Math.max(0.16, z1 - z0), low: h - THICK, lift: h - THICK, high: h + RIM, rail: true });
export const RAILS = [
  [51, 11, 56, 11, 9], [54, 6, 56, 6, 9], [34.5, 7.5, 34.5, 11.5, 10], [38.5, 8.6, 38.5, 11.5, 10],
  [34.5, 23.5, 34.5, 29.8, 10], [38.5, 23.5, 38.5, 29.8, 10], [34.5, 30.2, 34.5, 33.5, 15], [34.5, 33.5, 38.8, 33.5, 15], [43, 30.2, 43, 33.5, 15],
  [28.6, 46.8, 28.6, 50.4, 14], [28.6, 50.4, 33, 50.4, 14], [57.6, 46.6, 57.6, 56, 6], [54, 56, 57.6, 56, 6],
].map((r) => rail(...r));
const slope = (z) => Array.from({ length: 14 }, (_, i) => { const x = 33 + 1.5 * (i + 0.5); const h = top(FLOORS.sklie, x); return { x, z, turn: 0, wide: 1.5, deep: 0.2, low: h - 0.7, lift: h - 0.7, high: h + 0.9, rail: true }; });

// Gulvene i flere høyder. Den svarer på det samme som lofts i duellhoyder.js.
function levels(flat) {
  const soft = Object.values(SOFT);
  const solid = (x, z) => soft.find((s) => x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1)?.h ?? flat(x, z);
  return {
    list: ALL, solid, rims: [], ramped: new Set(),
    at: (x, z) => ALL.find((p) => over(p, x, z)) ?? null,
    floor(x, z, from) { const p = floorOf(x, z, from); return Math.max(solid(x, z), p ? top(p, x) : -Infinity); },
    // Det øverste gulvet. Vaktene spør om det.
    highest: (x, z) => ALL.reduce((h, p) => (over(p, x, z) ? Math.max(h, top(p, x)) : h), solid(x, z)),
    roof(x, z, from) { let low = Infinity; for (const p of ALL) if (!p.disc && over(p, x, z) && from <= top(p, x) - STEP) low = Math.min(low, top(p, x) - THICK); return low; },
    between(a, b) {
      return ALL.some((p) => {
        const h = top(p, (a.x + b.x) / 2);
        if ((a.y > h) === (b.y > h)) return false;
        const t = (h - a.y) / (b.y - a.y);
        return over(p, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
      });
    },
  };
}

// Setter det inn i banen. Kalles når alt annet på gulvet er satt ut.
export function build(bane) {
  const flat = bane.groundAt.bind(bane);
  const up = levels(flat);
  bane.lofts = up;
  bane.raised = true;
  bane.rims = [];
  bane.eyes = () => 0;
  const feet = () => bane.eyes() - 0.45;
  bane.floorFor = (x, z, from) => up.floor(x, z, from);
  bane.floorUnder = (x, z, from) => up.floor(x, z, from - 0.2);
  bane.groundAt = (x, z) => up.floor(x, z, feet());
  const hall = (x, z) => halls.has(cellIndex(Math.floor(x / CELL), Math.floor(z / CELL)));
  bane.roofOver = (x, z, from) => (hall(x, z) ? Math.min(SKY, up.roof(x, z, from - 0.2)) : HEIGHT + 0.3);
  const ceiling = bane.ceilingAt.bind(bane);
  bane.ceilingAt = (x, z) => (hall(x, z) ? Math.min(SKY, up.roof(x, z, feet())) : ceiling(x, z));
  bane.headroomAt = (x, z) => (hall(x, z) ? Math.min(SKY, up.roof(x, z, feet())) : flat(x, z) + HEIGHT);
  const walls = WALLS.map(([x, z, wide, deep, low, high]) => ({ x, z, turn: 0, wide, deep, low, high, rail: true }));
  bane.furniture = new Levels([...(bane.furniture?.boxes ?? []), ...walls, ...RAILS, ...slope(46.7), ...slope(50.3)], bane);
  bane.solidAt = (x, y, z) => bane.furniture.touches(x, y, z);
  // Man kan holde seg fast i sjakten, i skjermveggen, og i kanten av alle dekk.
  bane.holdAt = (x, y, z, hung = false) => {
    const reach = hung ? 0.42 : 0.24;
    for (const s of SHAFTS) {
      const [dx, dz] = s.out;
      const off = dx ? (x - s.x) * dx : (z - s.z) * dz;
      const along = dx ? z - s.z : x - s.x;
      if (y > s.low - 0.1 && y < s.high + 0.25 && Math.abs(along) < s.wide / 2 + 0.05 && off > -reach && off < 0.12 + reach) return s;
    }
    for (const p of ALL) {
      if (p.slide || !inside(p, x, z, reach) || Math.abs(y - (p.h - 0.1)) > reach + 0.1) continue;
      const deep = Math.min(x - p.x0, p.x1 - x, z - p.z0, p.z1 - z);
      if (deep < reach) return p;
    }
    return null;
  };
}
