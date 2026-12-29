// Øya i ESCAPE, valget i portalen til Be the monster. Den er laget for én vakt mot fem aper, og er ikke den samme som i historien.
// Kartet: buret står på høyden i nord, og båten ligger på stranden i sør. Imellom er det fire veier:
//   jungelen i vest (treg, tett, med en grøft og en hul stokk), leiren i midten (rett fram, men åpen), ryggen i øst (høy, du ser alt og synes godt),
//   og lia bak ryggen (skjult for alle som ikke står oppå). De henger sammen på tvers i nord, i midten og foran muren.
// Hullene i murene og den hule stokken er for lave for vakten. Muren mot stranden har to porter langt fra hverandre, så ingen kan passe på begge.
// Hvert sted har minst to veier ut. Alle mål er i meter, x mot øst og z mot sør, og høydene regnes fra bakken der det ikke står noe annet.
import * as THREE from 'three';
import { Bane, CELL, SIZE, cellIndex } from './bane.js';
import { boatModel } from './baat.js';
import { Fires } from './bakkelys.js';
import { loadFoam } from './bolger.js';
import { buildWalls, THICK } from './leir.js';
import { portal } from './duellute.js';
import { place } from './ruinby.js';
import { Pile, Puffs, cards, grit, picture, skyDome, tuftsOfPalm } from './ruinlys.js';
import { Sea, boat, wet, wild } from './sjo.js';
import { rollB as roll, smooth } from './smaatt.js';
import { shared } from './flater.js';
import { bumps } from './terreng.js';
import { Things, footing, loadThings, plant } from './uteting.js';
import { loadMaterials } from './verden.js';

const WIDE = SIZE * CELL;
const [MID, ROUND] = [{ x: 32, z: 31 }, 29.5];
export const PEN = { x0: 29.4, x1: 34.6, z0: 8, z1: 12, door: [31, 33], high: 2.3 };       // buret alle begynner i
export const LOCKS = [{ x: 33.5, z: 12.5, turn: 0 }, { x: 30.4, z: 7.5, turn: Math.PI }];  // en foran og en bak, så du kan snike deg rundt
export const BOAT = { x: 32, z: 54.2, turn: 0.35 };
export const FENCE = 44;                                                                  // z for muren mot stranden
export const GATES = [[14, 18], [44, 48]];                                                // de to portene i den
const [TALL, WALL, LOW] = [3.3, 2.5, 1.15];
export const CRAWL = 1.2;                                                                 // så høye er hullene. En vakt er nesten det dobbelte
const RIDGE = { x0: 45, x1: 50, z0: 22, z1: 38, high: 2.5 };
const DECK = 2.6;                                                                         // høyden på tårnet og broa, regnet fra havet
// Den hule stokken i jungelen. Den ligger langs x.
const LOG = { x0: 8.6, x1: 15.4, z: 37.4, r: 1.02 };

// Murene: [ax, az, bx, bz, høyde, åpninger, hull]. Gjennom en åpning kommer alle, og gjennom et hull bare aper.
const LINES = [
  [3, FENCE, 61, FENCE, TALL, GATES, []],
  [21, 20, 21, 41, WALL, [[29, 32.6]], [[24.4, 25.7], [37, 38.3]]],      // mellom jungelen og leiren
  [21, 20, 43, 20, WALL, [[30, 34], [39.4, 43]], [[24, 25.3]]],          // mellom høyden og leiren
  [22.6, 40.6, 29, 40.6, WALL, [], [[25.6, 26.9]]], [35.4, 40.8, 42.4, 40.8, WALL, [], []], // mellom leiren og veien foran muren
  // Huset i nordvest og huset i sørøst. Begge har to dører og et hull.
  [24, 22.6, 30, 22.6, WALL, [], [[27.6, 28.9]]], [24, 27.6, 30, 27.6, WALL, [[25, 26.8]], []], [24, 22.6, 24, 27.6, WALL, [], []], [30, 22.6, 30, 27.6, WALL, [[24, 25.8]], []],
  [35.6, 34, 42, 34, WALL, [[37, 38.8]], []], [35.6, 38.8, 42, 38.8, WALL, [], [[39.6, 40.9]]], [35.6, 34, 35.6, 38.8, WALL, [[35.4, 37.2]], []], [42, 34, 42, 38.8, WALL, [], []],
  // Murrester i jungelen, ved siden av høyden og på stranden.
  [9, 23.6, 13, 23.6, 2.1, [], []], [16.6, 25.4, 16.6, 28.4, 2.1, [], []], [9.6, 32.6, 13.4, 32.6, 2.1, [], [[11, 12.3]]], [17.4, 34.4, 17.4, 39.4, 2.1, [], []],
  [22, 12.4, 22, 16.6, 2.1, [], []], [42, 11.4, 42, 16, 2.1, [], []], [26.4, 15.6, 29, 15.6, LOW, [], []], [35.2, 16, 37.8, 16, LOW, [], []],
  [23.4, 48, 27, 48, 2.1, [], []], [36.6, 48.6, 40.2, 48.6, 2.1, [], []],
];
// Høyt gress du kan gjemme deg i: x, z og radius.
export const GRASS = [[24.6, 8.4, 2], [39.8, 8, 2], [17.4, 14.2, 1.9], [47, 15.4, 1.9], [9.4, 20.4, 1.9], [17.6, 21.6, 1.7], [12.4, 28.6, 2], [8.4, 34.6, 1.7], [18.9, 41.6, 1.6], [10.4, 41.2, 1.7],
  [23.2, 33.6, 1.5], [33.4, 38.4, 1.6], [40.4, 28.4, 1.4], [54, 24.6, 1.9], [54.4, 33.6, 1.9], [51.6, 40.6, 1.8], [47.4, 26.4, 1.3], [19.6, 49.4, 1.8], [45, 49.6, 1.9], [28.4, 51, 1.3], [40.4, 51.6, 1.4]];
// Stedene et nøkkelkort kan ligge, og hvilken del av øya det er. De to ligger aldri i samme del.
export const CARDS = [
  { x: 9.6, z: 28.8, zone: 'vest' }, { x: 14, z: 18.4, zone: 'vest' }, { x: 12, z: 37.4, zone: 'vest' }, { x: 26, z: 25, zone: 'leir' }, { x: 40.4, z: 36.4, zone: 'leir' }, { x: 31, z: 29.4, up: true, zone: 'leir' },
  { x: 47.6, z: 35.6, zone: 'øst' }, { x: 55.2, z: 29.2, zone: 'øst' }, { x: 45.4, z: 11.6, zone: 'øst' }, { x: 21, z: 10.4, zone: 'vest' },
];
// Kasser og det som er stablet: x, z, slaget, og høyt eller lavt.
const STACKS = [[27.6, 18, 0], [36.4, 22.6, 1], [28.4, 36.4, 2], [24.4, 30.8, 0], [38.6, 31, 2], [33.4, 42.4, 1], [40.6, 43, 0], [23.4, 42.6, 2], [44.4, 18.6, 1], [19.2, 31, 1], [31.8, 47.6, 0], [48.6, 27.4, 2], [48.8, 23.6, 0]];
const ROCKS = [[16.2, 9.6, 1.2, 1.7], [47.6, 8.8, 1.3, 1.7], [7.6, 25, 1.3, 1.5], [14.6, 22, 1, 1.4], [6.8, 31, 1.3, 1.6], [18.6, 25.6, 0.9, 1.3], [15.2, 31, 1.1, 1.5], [53.4, 19.8, 1.4, 1.6], [56.6, 27, 1.3, 1.5], [52.6, 37.4, 1.4, 1.6], [56, 40, 1.1, 1.3], [14.6, 47, 1.3, 1.5], [49.6, 47.6, 1.3, 1.5], [23, 53, 1.1, 1.2], [41.4, 53.4, 1.1, 1.2]];
const PALMS = [[19, 17.6, 5.4], [11.4, 16, 5.8], [7.2, 28, 5.2], [18.4, 28.4, 5], [13.4, 34.6, 5.6], [6.6, 38.6, 5.1], [19.6, 36.6, 5.3], [26.4, 12.6, 4.8], [38, 12.8, 5], [44, 21.6, 4.9], [56.2, 22.4, 5.3], [56.6, 34.6, 5.4], [50.4, 44.8, 5.2], [20, 46.6, 5.2], [27.4, 53.6, 4.7], [38, 55, 4.9], [32.8, 24.4, 0]].filter((p) => p[2]);
// Bål i leiren, lykter i jungelen og på ryggen. Porten og båten har sine egne.
const FIRES = [[34.8, 26.6, 'ovn'], [28.6, 33.6, 'baal'], [27.4, 24.2, 'ovn'], [38.6, 36.6, 'ovn'], [26.8, 9.8, 'ovn'], [37.2, 9.8, 'ovn'], [35.6, 51.4, 'baal']];
const LANTERNS = [[13.4, 25.6], [15.6, 36], [8, 18.6], [20.2, 28.4], [46, 21.2], [49.6, 33], [53.8, 29], [43, 41.6], [19.2, 42.8]];

const TREE = [6.6, 21.6];                                                                 // det store treet i vest
const away = (x, z) => Math.hypot(x - MID.x, z - MID.z) / ROUND;
// Grøfta i jungelen svinger seg fra høyden og ned til muren. I bunnen av den ser ingen deg fra leiren.
const ditch = (z) => 12.6 + 2.1 * Math.sin(z * 0.27 + 0.6);
const bump = (x, z, x0, x1, z0, z1, w, e, n) => smooth(x0 - w, x0, x) * smooth(x1 + e, x1, x) * smooth(z0 - n, z0, z) * smooth(z1 + n, z1, z);
const ground = bumps(WIDE, WIDE, 1, (x, z) => {
  const wave = 0.1 * Math.sin(x * 0.5 + 1) + 0.09 * Math.sin(z * 0.43 + x * 0.21);
  let y = 0.95 + wave - 0.75 * smooth(43, 54, z);
  y = Math.max(y, THREE.MathUtils.lerp(y, 2.7, smooth(12.5, 6.4, Math.hypot(x - 32, (z - 9.6) * 1.05))));
  y = THREE.MathUtils.lerp(y, RIDGE.high + 0.4 * wave, bump(x, z, RIDGE.x0, RIDGE.x1, RIDGE.z0, RIDGE.z1, 1, 5.4, 5));
  y -= 0.85 * smooth(2.4, 0.5, Math.abs(x - ditch(z))) * smooth(15, 19, z) * smooth(42.5, 39.5, z);
  const r = away(x, z);
  return y * smooth(1.0, 0.84, r) - 1.6 * smooth(0.9, 1.14, r);
});
export { ground };

const slab = ([ax, az, bx, bz, top], more) => ({ x: (ax + bx) / 2, z: (az + bz) / 2, turn: Math.atan2(az - bz, bx - ax), wide: Math.hypot(bx - ax, bz - az) + THICK * 0.5, deep: THICK, high: top, cos: Math.cos(Math.atan2(az - bz, bx - ax)), sin: Math.sin(Math.atan2(az - bz, bx - ax)), ...more }); // siktlinjene bruker cos og sin rett herfra

// Deler murene opp i biter etter åpningene, så toppen følger bakken. holes er hullene, med bjelken over.
function layout() {
  const [walls, holes] = [[], []];
  for (const [ax, az, bx, bz, high, gaps, low] of LINES) {
    const across = az === bz;
    const at = (t) => (across ? [t, az] : [ax, t]);
    let [from, to] = across ? [ax, bx] : [az, bz];
    if (high === TALL) { while (away(...at(from)) > 1) from += 0.5; while (away(...at(to)) > 1) to -= 0.5; }
    const cuts = [...gaps.map((g) => [...g, false]), ...low.map((g) => [...g, true])].sort((a, b) => a[0] - b[0]);
    const put = (a, b) => {
      const many = Math.max(1, Math.ceil((b - a) / 6));
      for (let i = 0; i < many; i++) {
        const [p, q] = [a + ((b - a) * i) / many, a + ((b - a) * (i + 1)) / many];
        walls.push(Object.assign([...at(p), ...at(q), Math.max(...[p, (p + q) / 2, q].map((t) => ground.at(...at(t)))) + high], { sealed: high === TALL }));
      }
    };
    let a = from;
    for (const [p, q, hole] of cuts) {
      if (p - a > 0.15) put(a, p);
      a = q;
      if (!hole) continue;
      const [x, z] = at((p + q) / 2);
      const y = ground.at(x, z);
      holes.push({ x, z, y, across, wide: q - p, top: y + high, lift: y + CRAWL });
    }
    if (to - a > 0.15) put(a, to);
  }
  return { walls, holes };
}

// Muren som holder ryggen oppe mot leiren. Ovenfra kan du hoppe ned, men ikke opp igjen.
const banks = () => Array.from({ length: 8 }, (_, i) => RIDGE.z0 - 2 + i * 2.5).map((z) => [RIDGE.x0 - 0.5, z, RIDGE.x0 - 0.5, z + 2.5, Math.min(ground.at(RIDGE.x0, z), ground.at(RIDGE.x0, z + 2.5)) + 0.2])
  .filter(([x, z, , b, top]) => top - Math.min(ground.at(x - 0.5, z), ground.at(x - 0.5, b)) > 0.75);

export async function island() {
  const { walls, holes } = layout();
  const bank = banks();
  const bars = penBars();
  const set = [];
  const lamps = furnish({ add: (name, at, how) => { if (!how.tilt && !how.roll) set.push(...footing(name, at, how, ground.at)); } });
  const trunks = [
    ...PALMS.map(([x, z, h]) => ({ x, z, r: 0.3, top: ground.at(x, z) + h })),
    ...STACKS.map(([x, z]) => ({ x, z, r: 0.72, top: ground.at(x, z) + 1.12 })),
    ...FIRES.map(([x, z, kind]) => ({ x, z, r: kind === 'baal' ? 0.6 : 0.34, top: ground.at(x, z) + (kind === 'baal' ? 0.5 : 0.95) })),
    { x: TREE[0], z: TREE[1], r: 0.95, top: ground.at(...TREE) + 8 }, { x: 48.4, z: 32.6, r: 0.5, top: ground.at(48.4, 32.6) + 9 },
    ...LANTERNS.map(([x, z]) => ({ x, z, r: 0.12, top: ground.at(x, z) + 1.9 })),
    ...ROCKS.map(([x, z, r, h]) => ({ x, z, r: r * 0.85, top: ground.at(x, z) + h })),
  ];
  trunks.push(...set.filter((t) => !trunks.some((k) => Math.hypot(k.x - t.x, k.z - t.z) < k.r && k.top > t.top - 0.5)));
  const logs = [-1, 1].map((s) => [LOG.x0, LOG.z + s * (LOG.r - 0.1), LOG.x1, LOG.z + s * (LOG.r - 0.1), ground.at((LOG.x0 + LOG.x1) / 2, LOG.z) + 1.8]);
  const all = new Bane();
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (away((x + 0.5) * CELL, (y + 0.5) * CELL) < 0.9) all.floor[cellIndex(x, y)] = 3;
  const post = ({ x, z, r, top }) => ({ x, z, turn: 0, wide: r * 1.8, deep: r * 1.8, high: top });
  const land = {
    all, earth: ground.at, open: true, air: 'oy', mood: 'oy',
    walls: [...walls, ...logs].map((w) => slab(w)),
    posts: [
      ...trunks.map(post), ...bank.map((w) => slab(w)), ...bars,
      ...holes.map((h) => ({ x: h.x, z: h.z, turn: h.across ? 0 : Math.PI / 2, wide: h.wide, deep: THICK, high: h.top, lift: h.lift })),
      ...[-1.6, -0.8, 0, 0.8, 1.6].map((t) => ({ x: BOAT.x + Math.sin(BOAT.turn) * t, z: BOAT.z + Math.cos(BOAT.turn) * t, turn: BOAT.turn, wide: 1.5, deep: 0.9, high: ground.at(BOAT.x, BOAT.z) + 0.8 })),
    ],
    // Det som stopper vakten, men ikke apene.
    plugs: [...holes.map((h) => ({ x: h.x, z: h.z, turn: h.across ? 0 : Math.PI / 2, wide: h.wide + 0.1, deep: 0.5, high: h.top })), ...[LOG.x0, LOG.x1].map((x) => ({ x, z: LOG.z, turn: 0, wide: 0.5, deep: 1.9, high: ground.at(x, LOG.z) + 1.9 }))],
    holes,
    shades: [...trunks, ...[0.15, 0.5, 0.85].map((t) => ({ x: LOG.x0 + (LOG.x1 - LOG.x0) * t, z: LOG.z, r: 1.1 }))],
    // Så langt opp et sted er skjult: toppen av det som står der. Til siktlinjene, se clearView().
    build: (renderer, bane) => build({ walls, holes, bank, logs, trunks, land, lamps }, renderer, bane),
  };
  return land;
}

// Buret er av jernstenger, så alle ser inn og ut. Døra er for seg selv, se romning.js.
function penBars() {
  const { x0, x1, z0, z1, door: [a, b], high } = PEN;
  const y = ground.at((x0 + x1) / 2, (z0 + z1) / 2);
  return [[x0, z0, x1, z0], [x0, z0, x0, z1], [x1, z0, x1, z1], [x0, z1, a, z1], [b, z1, x1, z1]].map((w) => ({ ...slab([...w, y + high]), deep: 0.2, bars: true }));
}

// Alt som står rundt. Svarer med lysene.
function furnish(props) {
  const put = (name, x, z, more = {}) => props.add(name, [x, ground.at(x, z) + (more.up ?? 0) - 0.03, z], { floor: more.up ? null : ground.at, ...more });
  const lights = [];
  for (const [n, [x, z, kind]] of STACKS.entries()) {
    const turn = n * 1.3 + 0.3;
    const at = (a, b) => [x + Math.cos(turn) * a + Math.sin(turn) * b, z - Math.sin(turn) * a + Math.cos(turn) * b];
    if (kind === 0) {
      put('vaapenkasse', ...at(0, -0.3), { turn, tint: 0.9 }); put('vaapenkasse', ...at(0.04, 0.3), { turn: turn + 0.05 });
      put('vaapenkasse', ...at(-0.05, -0.16), { turn: turn - 0.12, up: 0.45 }); put('duk', ...at(0.08, 0.32), { turn: turn + 0.2, up: 0.45 });
    } else if (kind === 1) {
      for (const [k, [a, b]] of [[-0.36, -0.3], [0.38, -0.28], [0.02, 0.36]].entries()) put(k === 1 ? 'rusttonne' : 'tonne', ...at(a, b), { turn: turn + k * 2, size: 1.1, tint: [0.62, 0.66, 0.6] });
    } else for (const s of [-1, 1]) { put('kasse', ...at(s * 0.3, 0), { turn: turn + s * 0.04 }); put('kasse', ...at(s * 0.27, 0.03), { turn: turn + s * 0.08, up: 0.42 }); }
  }
  for (const [n, [x, z, r, h]] of ROCKS.entries()) {
    const [name, wide, tall] = [['mose', 2.7, 1.48], ['blokk', 2.5, 1.88], ['mose2', 2.05, 1.76], ['stein', 2.3, 1.22]][n % 4];
    put(name, x, z, { turn: n * 2.1, size: Math.max((r * 2.1) / wide, (h + 0.12) / tall), up: -0.12, floor: ground.at, tint: 0.85 });
  }
  for (let i = 0; i < 44; i++) { // vannkanten
    const a = (i / 44) * Math.PI * 2 + 0.05 * Math.sin(i * 5);
    const r = ROUND * (0.93 + 0.06 * roll(i * 3.3));
    const [x, z] = [MID.x + r * Math.sin(a), MID.z + r * Math.cos(a)];
    if (z > 50 && Math.abs(x - BOAT.x) < 8) continue;
    if (i % 3 === 0) put('strandstein', x, z, { turn: i * 1.7, size: 0.7 + 0.5 * roll(i), up: -0.25, tint: 0.75 });
    else if (i % 3 === 1) put('smaastein', x, z, { turn: i * 2.3, size: 0.8 + 0.4 * roll(i), up: -0.12, tint: 0.8 });
    else put(['flis', 'blokk'][i % 2], x, z, { turn: i, size: 0.5 + 0.5 * roll(i * 2), up: -0.3, tint: 0.7 });
  }
  for (const [n, [x, z]] of [[11, 26], [17, 33.4], [22.8, 17], [43.6, 30.6], [53, 31.4], [26.4, 46], [38, 46.6], [9.6, 39.6]].entries()) put('smaastein', x, z, { turn: n * 2, size: 0.62 + 0.3 * roll(n), up: -0.2, tint: 0.85 });
  for (const [name, x, z, turn] of [['stokk', 22, 51.4, 0.5], ['gren', 42.6, 51.4, 1.2], ['rot', 47.6, 52, 2.2], ['gren', 16.8, 19, 2.6]]) put(name, x, z, { turn, up: name === 'rot' ? -0.22 : -0.1, floor: ground.at, tint: 0.95 });
  for (const [n, [x, z, kind]] of FIRES.entries()) {
    put(kind, x, z, { turn: n * 1.4, up: kind === 'ovn' ? 0 : -0.07, floor: ground.at, size: kind === 'ovn' ? 1.08 : 0.86, tint: kind === 'ovn' ? 1.3 : 1 });
    lights.push({ at: [x, ground.at(x, z) + (kind === 'ovn' ? 0.88 : 0.16), z], flame: kind === 'ovn' ? 0.62 : 0.85, reach: 9, tint: [3.1, 1.36, 0.42] });
  }
  for (const [x, z] of LANTERNS) {
    const tint = x < 21 ? [0.7, 1.15, 0.45] : x > 43 ? [0.4, 0.8, 1.3] : [1.35, 0.78, 0.34]; // grønt i jungelen, blått i øst og varmt i leiren, så du vet hvor du er
    put('gren', x, z, { up: 0.83, tilt: 0, roll: Math.PI / 2, size: 0.62, floor: ground.at, wide: 0.2 });
    put('lykt', x + 0.17, z, { up: 1.32, turn: 0.4 });
    lights.push({ at: [x + 0.17, ground.at(x, z) + 1.48, z], reach: 7, tint });
  }
  const rooms = [
    ['seng', 28.9, 26.4, 0], ['bord', 25.2, 23.6, 0.1], ['radio', 25.2, 23.6, 0.3, 0.82], ['krakk', 26.2, 23.7, 1], ['soppel', 24.8, 26.8, 1],
    ['seng', 41.2, 35.4, 0], ['tretonne', 36.4, 34.8, 0], ['krakk', 39.2, 37.8, 2], ['kanne', 41.4, 38.2, 0.8],
    ['bil', 39.4, 24.6, 1.9], ['aggregat', 34.9, 37.6, 1.57], ['kanne', 34.8, 36.6, 1.3], ['dekk', 41.6, 26.2, 1], ['tralle', 22, 22.4, 0.2], ['tretonne', 22, 27.4, 0], ['tretonne', 22, 28.2, 1], ['sperre', 32, 18.6, 0], ['sperre2', 24, 45.2, 0.1], ['sperre', 41, 45.4, -0.1],
  ];
  for (const [name, x, z, turn, up] of rooms) put(name, x, z, { turn, up: up ?? 0, ...(name === 'dekk' ? { tilt: Math.PI / 2, up: 0.12, floor: ground.at } : {}) });
  return lights;
}

async function build({ walls, holes, bank, logs, trunks, land }, renderer, bane) {
  const foam = loadFoam(renderer);
  const things = loadThings(renderer);
  const [, sandMap, wallMap, cardMap, concreteMap, barkMap, palmMap] = await Promise.all([loadMaterials(renderer), picture('sand', { renderer }), picture('ruin-vegg', { renderer }), picture('planter', { repeat: false, renderer }), picture('by-betong', { renderer, along: 4 }), picture('bark', { renderer }), picture('palme', { repeat: false, renderer })]);
  wild.value = 0.12;
  wet.value = 0;
  boat.value.set(0, 0, 0, 0);
  const group = new THREE.Group();
  const mats = {
    sand: grit(sandMap, { pale: 0.42, bright: 1.25, side: THREE.FrontSide, relief: 0.05, ground: true }),
    concrete: grit(concreteMap, { pale: 0.35, bright: 1.7, side: THREE.FrontSide, relief: 0.03 }),
    leaf: grit(barkMap, { pale: 0.35, bright: 3.4, relief: 0.05 }),
    palm: cards(palmMap, { sway: 1.1, bright: 1.0, pale: 0.1 }),
    iron: grit(wallMap, { pale: 0.9, bright: 0.75, wet: 0.35 }),
    cards: cards(cardMap, { sway: 0.7, bright: 1.15, pale: 0.15 }),
    things: grit((await things).map, { pale: 0.15, bright: 1.9, relief: 0.03 }),
  };
  // Bakken: tråkkede stier i leiren, mose i jungelen og våt sand ved vannet.
  const sand = new Pile();
  const tone = (a, b) => {
    const damp = 0.5 + 0.5 * smooth(-0.1, 0.3, ground.at(a, b));
    const moss = smooth(22, 16, a) * smooth(45, 40, b) * (0.55 + 0.45 * Math.sin(a * 0.9 + b * 0.6)) + 0.5 * smooth(49, 53, a) * smooth(44, 40, b);
    const base = THREE.MathUtils.lerp(1, 0.86, smooth(1.9, 0.6, Math.abs(a - ditch(b))) * smooth(16, 20, b) * smooth(42, 38, b));
    return [1 - 0.36 * moss, 0.97 - 0.1 * moss, 0.93 - 0.5 * moss].map((c) => c * base * damp * (0.94 + 0.1 * roll(a + b * 3)));
  };
  for (let z = 0; z < WIDE; z++) for (let x = 0; x < WIDE; x++) {
    if (away(x + 0.5, z + 0.5) > 1.24) continue;
    const corners = [[x, z + 1], [x + 1, z + 1], [x + 1, z], [x, z]];
    sand.quad(...corners.map(([a, b]) => [a, ground.at(a, b), b]), corners.map(([a, b]) => tone(a, b)), null, 1 / 2.8);
  }
  const beach = sand.mesh(mats.sand);
  beach.renderOrder = -2;
  group.add(beach);
  const [trees, fronds] = [new Pile(), new Pile()];
  for (const [n, [x, z, h]] of PALMS.entries()) tuftsOfPalm(trees, new THREE.Vector3(x, ground.at(x, z) - 0.15, z), h, n * 3 + 1, { lean: 0.5, leaves: 11, sides: 7, fronds, bark: [1.1, 0.86, 0.62] });
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const [x, z] = [MID.x + ROUND * 0.93 * Math.sin(a), MID.z + ROUND * 0.93 * Math.cos(a)];
    if (z > 47) continue;
    tuftsOfPalm(trees, new THREE.Vector3(x, ground.at(x, z) - 0.2, z), 5 + 3 * roll(i + 4), i + 50, { lean: 2, leaves: 8, sides: 5, fronds });
  }
  hollow(trees);
  const [stone, iron] = [new Pile(), new Pile()];
  const beacons = marks(iron, trees, fronds);
  group.add(trees.mesh(mats.leaf), fronds.mesh(mats.palm));
  buildWalls(stone, iron, [...walls, ...bank], ground.at);
  for (const [n, h] of holes.entries()) arch(stone, h, n);
  cageOf(iron);
  paint(stone, walls);
  for (const [a, b] of GATES) for (const x of [a - 0.1, b + 0.1]) iron.tube([x, ground.at(x, FENCE) - 0.2, FENCE], [x, ground.at(x, FENCE) + TALL + 0.3, FENCE], 0.09, [1.5, 1.0, 0.7], 10);
  const [plants, props] = [new Pile(), new Things((await things).shapes, { piece: 12, gone: 34 })];
  green(plants, bane, trunks, holes);
  const wreck = boatModel(mats);
  wreck.root.position.set(BOAT.x, ground.at(BOAT.x, BOAT.z) + 0.24, BOAT.z);
  wreck.root.rotation.set(0.03, BOAT.turn + Math.PI, 0.03);
  wreck.cord();
  iron.swallow(wreck.root);
  group.add(stone.mesh(mats.concrete), iron.mesh(mats.iron), plants.mesh(mats.cards));
  const lights = [...furnish(props), ...beacons];
  lights.push({ at: [BOAT.x - 0.8, ground.at(BOAT.x, BOAT.z) + 1.9, BOAT.z - 0.6], reach: 11, tint: [1.9, 1.2, 0.5] });
  const fires = new Fires(group, lights, { wide: WIDE, long: WIDE, walls: walls.concat(logs), blocks: land.shades, paths: [] });
  group.add(props.meshes(mats.things));
  const sea = new Sea(shared.uNoise, { depth: `(length(vP.xz - vec2(${MID.x}.0, ${MID.z}.0)) / ${ROUND} - 0.955) * 7.5`, shore: 14 });
  await foam;
  const [sky, puffs] = [skyDome(shared.uNoise), new Puffs(shared.uNoise, 40, [0.75, 0.66, 0.55])];
  group.add(sky, sea.mesh, puffs.mesh);
  portal(bane, group);
  return Object.assign(place(group, { mats, puffs, sky, sea, mood: 'oy', dispose() { fires.dispose(); }, update(delta, head) { sea.update(32, 40); fires.update(shared.uTime.value, head); } }), { fires });
}

// Den hule stokken: bark utenpå, mørkt inni, og brukne kanter i endene.
function hollow(pile) {
  const { x0, x1, z, r } = LOG;
  const [sides, parts] = [16, 9];
  const y = (x) => ground.at(x, z) + r - 0.34;
  const at = (i, k, out) => {
    const a = (i / sides) * Math.PI * 2;
    const t = k / parts;
    const rough = k === 0 || k === parts ? 0.45 * roll(i % sides + k * 7) * (k ? 1 : -1) : 0;
    const x = x0 + (x1 - x0) * t + rough;
    const w = out * (1 + 0.05 * Math.sin(a * 5 + t * 9) + 0.04 * roll(i % sides * 3 + k));
    return [x, y(x0 + (x1 - x0) * t) + Math.cos(a) * w, z + Math.sin(a) * w];
  };
  for (let k = 0; k < parts; k++) for (let i = 0; i < sides; i++) {
    const top = 0.55 + 0.45 * Math.max(0, Math.cos(((i + 0.5) / sides) * Math.PI * 2));
    const moss = top > 0.85 ? [0.62, 0.95, 0.4] : [0.95, 0.74, 0.54].map((c) => c * top);
    pile.quad(at(i, k, r + 0.16), at(i + 1, k, r + 0.16), at(i + 1, k + 1, r + 0.16), at(i, k + 1, r + 0.16), moss, null, 0.4);
    const deep = 0.16 + 0.3 * Math.abs((k + 0.5) / parts - 0.5);
    pile.quad(at(i, k + 1, r - 0.06), at(i + 1, k + 1, r - 0.06), at(i + 1, k, r - 0.06), at(i, k, r - 0.06), [1.1, 0.7, 0.42].map((c) => c * deep), null, 0.4);
  }
  for (const k of [0, parts]) for (let i = 0; i < sides; i++) {
    const four = [at(i, k, r + 0.16), at(i, k, r - 0.06), at(i + 1, k, r - 0.06), at(i + 1, k, r + 0.16)];
    pile.quad(...(k ? four.reverse() : four), [1.6, 1.15, 0.72], null, 0.4);
  }
}

// Et hull i muren: en brukket bjelke over, stein som har rast ut, og hender malt på begge sider av dem som brukte det før deg.
function arch(pile, { x, z, across, wide, top, lift }, n) {
  const size = (l, h, d) => (across ? [l, h, d] : [d, h, l]);
  const at = (a, y, out) => (across ? [x + a, y, z + out] : [x + out, y, z + a]);
  pile.box(at(0, (top + lift) / 2, 0), size(wide + 0.04, top - lift, THICK), { tint: [0.76, 0.76, 0.74], skew: 0.01, seed: n, scale: 0.28 });
  for (let i = 0; i < 7; i++) { // brukne kanter rundt åpningen
    const t = (i + 0.5) / 7 - 0.5;
    pile.box(at(t * wide, lift + 0.02 - 0.1 * roll(i + n * 3), 0), size(wide / 6, 0.16 + 0.12 * roll(i * 3 + n), THICK * 0.96), { tint: [0.62, 0.6, 0.57], skew: 0.3, seed: i + n * 5, scale: 0.4 });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const big = 0.14 + 0.16 * roll(i + n * 7 + s);
    const p = at(s * (wide / 2 + 0.05 + 0.25 * roll(i * 5 + n)), 0, (i % 2 ? 1 : -1) * (0.24 + 0.3 * roll(i * 7 + n)));
    pile.box([p[0], ground.at(p[0], p[2]) + big * 0.3, p[2]], [big, big * 0.8, big * 1.1], { turn: new THREE.Matrix4().makeRotationY(i * 2 + n), tint: [0.7, 0.68, 0.64], skew: 0.35, seed: i + n, scale: 0.4 });
  }
  // Hendene: en flate og fem fingre i lys maling, på begge sider.
  for (const out of [-1, 1]) for (const [k, [a, up, lean]] of [[-wide * 0.3, 0.34, 0.3], [wide * 0.24, 0.46, -0.25]].entries()) {
    const flat = (u, v, w, h, r) => {
      const [c, s] = [Math.cos(r), Math.sin(r)];
      const four = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([p, q]) => at((u + p * c - q * s) * (across ? out : -out) + a, lift + up + v + p * s + q * c, out * (THICK / 2 + 0.012)));
      pile.quad(...four, [2.6, 2.1, 1.1].map((v2) => v2 * (k ? 0.85 : 1)), null, 0.5);
    };
    const turned = (u, v) => [u * Math.cos(lean) - v * Math.sin(lean), u * Math.sin(lean) + v * Math.cos(lean)];
    flat(...turned(0, 0), 0.055, 0.06, lean);
    for (let f = 0; f < 5; f++) { const way = f ? (2.5 - f) * 0.24 : 1.25; const long = f ? 0.045 : 0.034; const far = f ? 0.115 : 0.085; flat(...turned(-Math.sin(way) * far, Math.cos(way) * far), 0.013, long, lean + way); }
  }
}

function cageOf(iron) {
  const { x0, x1, z0, z1, door: [a, b], high } = PEN;
  const y = ground.at((x0 + x1) / 2, (z0 + z1) / 2) - 0.05;
  const rust = [1.15, 0.82, 0.58];
  const side = (ax, az, bx, bz) => {
    const n = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 0.26));
    for (let i = 0; i <= n; i++) { const t = i / n; iron.rod([ax + (bx - ax) * t, y, az + (bz - az) * t], [ax + (bx - ax) * t, y + high + (i % 2 ? 0.16 : 0.08), az + (bz - az) * t], i % n ? 0.021 : 0.055, rust, i % n ? 4 : 7); }
    for (const h of [0.12, high * 0.5, high]) iron.rod([ax, y + h, az], [bx, y + h, bz], 0.036, rust, 5);
  };
  side(x0, z0, x1, z0); side(x0, z0, x0, z1); side(x1, z0, x1, z1); side(x0, z1, a, z1); side(b, z1, x1, z1);
  iron.rod([a, y + high, z1], [b, y + high, z1], 0.05, rust, 6);
}

// Det du ser over murene, så du vet hvor du er: et stort tre med grønn lykt i vest, en flaggstang på tårnet, en radiomast i øst, og en lampe over hver port og ved båten. Svarer med lysene.
function marks(iron, bark, fronds) {
  const lights = [];
  const y = (x, z) => ground.at(x, z);
  const rust = [1.25, 0.88, 0.6];
  // Treet: en tykk stamme med støtterøtter og to kroner av blader.
  const [tx, tz] = TREE;
  let at = [tx, y(tx, tz) - 0.3, tz];
  for (let i = 0; i < 7; i++) {
    const next = [tx + 0.5 * Math.sin(i * 0.8), at[1] + 1.35, tz + 0.4 * Math.cos(i * 0.9) - 0.4];
    bark.tube(at, next, 0.78 - i * 0.07, [0.8, 0.66, 0.46].map((c) => c * (0.8 + 0.3 * roll(i))), 11, 0.71 - i * 0.07, true);
    at = next;
  }
  for (let i = 0; i < 7; i++) { const a = i * 0.9; bark.rod([tx + Math.sin(a) * 1.7, y(tx, tz) - 0.1, tz + Math.cos(a) * 1.7], [tx + Math.sin(a) * 0.35, y(tx, tz) + 1.5, tz + Math.cos(a) * 0.35], 0.17, [0.7, 0.62, 0.42], 6); }
  for (const [n, [dx, up, dz]] of [[0, 0, 0], [0.9, -0.9, 0.6], [-0.8, -1.3, -0.5]].entries()) {
    const top = new THREE.Vector3(at[0] + dx, at[1] + up - 1.2, at[2] + dz);
    if (n) bark.rod([tx, top.y - 1, tz], top.toArray(), 0.16, [0.72, 0.6, 0.42], 6);
    tuftsOfPalm(bark, top, 1.3, n * 7 + 3, { lean: 0.3, leaves: 13, sides: 6, fronds });
  }
  lights.push({ at: [tx + 0.9, y(tx, tz) + 5.6, tz + 0.7], reach: 12, tint: [0.75, 1.5, 0.45] });
  iron.rod([tx + 0.9, y(tx, tz) + 5.8, tz + 0.7], [tx + 0.5, y(tx, tz) + 7.6, tz + 0.2], 0.018, rust, 4);
  // Radiomasten: tre bein som møtes, med kryss imellom.
  const [mx, mz] = [48.4, 32.6];
  const foot = y(mx, mz);
  const leg = (k, h) => { const a = (k / 3) * Math.PI * 2 + 0.4; const w = 0.62 * (1 - h / 11); return [mx + Math.sin(a) * w, foot + h, mz + Math.cos(a) * w]; };
  for (let k = 0; k < 3; k++) {
    iron.rod(leg(k, -0.2), leg(k, 9.4), 0.045, rust, 5);
    for (let i = 0; i < 7; i++) iron.rod(leg(k, i * 1.3), leg(k + 1, i * 1.3 + 1.3), 0.022, rust, 4);
  }
  for (const h of [7.2, 8.4]) iron.rod([mx - 0.9, foot + h, mz], [mx + 0.9, foot + h, mz], 0.03, rust, 4);
  lights.push({ at: [mx, foot + 9.6, mz], reach: 12, tint: [0.4, 0.85, 1.7] });
  // Stanga på tårnet, med et flagg som er revet i kanten.
  const [fx, fz] = [30.2, 28.2];
  iron.rod([fx, DECK - 0.1, fz], [fx, DECK + 5.2, fz], 0.045, rust, 6);
  for (let i = 0; i < 5; i++) {
    const [a, b] = [i * 0.36, (i + 1) * 0.36];
    const wave = (t) => 0.16 * Math.sin(t * 3.4);
    const low = (t) => DECK + 4 - 0.1 * t + (t > 1.6 ? 0.22 : 0);
    iron.quad([fx + a, low(a), fz + wave(a)], [fx + b, low(b), fz + wave(b)], [fx + b, DECK + 5.05 - 0.12 * b, fz + wave(b)], [fx + a, DECK + 5.05 - 0.12 * a, fz + wave(a)], [2.6, 0.42, 0.22]);
    iron.quad([fx + a, DECK + 5.05 - 0.12 * a, fz + wave(a)], [fx + b, DECK + 5.05 - 0.12 * b, fz + wave(b)], [fx + b, low(b), fz + wave(b)], [fx + a, low(a), fz + wave(a)], [2.2, 0.34, 0.18]);
  }
  lights.push({ at: [fx, DECK + 5.4, fz], reach: 10, tint: [1.7, 0.9, 0.34] });
  // En lampe på bøyd stang over hver port, og en mast ved båten.
  for (const [, q] of GATES) {
    const x = q + 0.5;
    const base = y(x, FENCE);
    iron.rod([x, base, FENCE], [x, base + 5.4, FENCE], 0.05, rust, 6);
    iron.rod([x, base + 5.4, FENCE], [x - 1.3, base + 5.7, FENCE], 0.035, rust, 5);
    lights.push({ at: [x - 1.3, base + 5.4, FENCE], reach: 10, tint: [2, 0.62, 0.28] });
  }
  return lights;
}

// Et bånd av slitt maling på murene: grønt i jungelen, rødt i leiren og blått i øst. Ikke gult, for det betyr at du kan klatre.
function paint(pile, walls) {
  for (const [n, [ax, az, bx, bz, top]] of walls.entries()) {
    const across = az === bz;
    const long = Math.hypot(bx - ax, bz - az);
    const many = Math.max(1, Math.round(long / 0.55));
    for (const s of [-1, 1]) for (let i = 0; i < many; i++) {
      if (roll(n * 13 + i * 3 + s) < 0.24) continue; // der har den flasset av
      const [p, q] = [(i + 0.04 * roll(i)) / many, (i + 1) / many];
      const at = (t, up) => (across ? [ax + (bx - ax) * t, up, az + s * (THICK / 2 + 0.028)] : [ax + s * (THICK / 2 + 0.028), up, az + (bz - az) * t]);
      const [x, , z] = at((p + q) / 2, 0);
      const zone = x < 20.95 ? [0.42, 0.95, 0.34] : x > 43.2 ? [0.3, 0.72, 1.5] : [1.7, 0.3, 0.17];
      const tone = zone.map((c) => c * (0.72 + 0.4 * roll(n * 5 + i * 7)));
      const [low, high] = [top - 0.74 + 0.05 * roll(n + i * 2), top - 0.5 - 0.06 * roll(n * 3 + i)];
      if (low < ground.at(x, z) + 0.5) continue;
      const four = [at(p, low), at(q, low), at(q, high), at(p, high)];
      pile.quad(...((across ? s : -s) > 0 ? four : four.reverse()), tone, null, 0.3);
    }
  }
}

// Gress, bregner og kratt. Jungelen er tett, leiren er tråkket ned.
function green(pile, bane, trunks, holes) {
  const dim = (c, k) => c.map((v) => v * k);
  const { furniture } = bane;
  const busy = (x, z) => furniture.around(x, z).some((b) => b.lift === undefined && Math.hypot(b.x - x, b.z - z) < b.far + 0.3 && b.wide < 3) || holes.some((h) => Math.hypot(h.x - x, h.z - z) < 1.1) || Math.hypot(x - 32, z - 10) < 4.6 || Math.hypot(x - BOAT.x, z - BOAT.z) < 2.6;
  const wild = (x, z) => (x < 20.6 && z < 43 ? 1 : x > 50 && z < 43 ? 0.8 : z < 19 ? 0.5 : z > 45 ? 0.25 : 0.12);
  for (let i = 0, n = 0; i < 2200 && n < 330; i++) {
    const [x, z] = [5 + 54 * roll(i * 1.9), 4 + 50 * roll(i * 3.1 + 2)];
    if (away(x, z) > 0.9 || roll(i * 5.7) > wild(x, z) || busy(x, z)) continue;
    const kind = away(x, z) > 0.8 ? ['kratt', 'busk', 'bregne'][n % 3] : ['gress', 'bregne', 'bregne', 'gress'][n % 4];
    const wide = { kratt: 1.7, busk: 1.6, bregne: 1.15, gress: 0.95 }[kind] * (0.75 + 0.5 * roll(i));
    plant(pile, kind, [x, ground.at(x, z) - 0.04, z], wide, i, dim([0.78, 0.98, 0.66], 0.65 + 0.4 * roll(i + 3)));
    n++;
  }
  for (const [n, [cx, cz, wide]] of GRASS.entries()) for (let i = 0; i < 22; i++) {
    const [a, r] = [roll(n * 31 + i) * 6.28, wide * Math.sqrt(roll(n * 17 + i * 1.7))];
    const [x, z] = [cx + Math.sin(a) * r, cz + Math.cos(a) * r];
    plant(pile, i % 6 === 0 ? 'busk' : 'gress', [x, ground.at(x, z) - 0.05, z], i % 6 === 0 ? 1.7 : 2.6 + 0.6 * roll(i + n), i + n * 40, dim([0.72, 0.95, 0.6], 0.7 + 0.45 * roll(i + n * 3)));
  }
}
