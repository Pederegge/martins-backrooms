// Borgen i Build to survive: tårnet bak reiret med gullkokosnøttene, dekkene og taubanene ute på sletta, og de tre lange stiene monstrene kommer på.
// Her er bare steder og utseende. Det man setter på plassene er i forsvar.js, og runden er i overlev.js.
import * as THREE from 'three';
import { rich } from './dagslys.js';
import { Pile, grit } from './ruinlys.js';
import { BARK, BLOOD, CORD, DARK, GREY, IRON, RUST, STRAW, STONE, ROCK as GRAVEL, beam, bind, hoop, rag, shade, sheet } from './raavirke.js';
import { roll } from './smaatt.js';
import { LIGHT } from './svake.js';
import { field } from './villglans.js';
import { ROPES, ground } from './villmark.js';

export const CORE = { x: 60, z: 114 };

// Hver sti går fra reiret og ut til skogkanten, godt over førti meter, så du ser dem komme lenge før de er framme.
// gate er meter ut til porten med stokken, og pull er tauet som slipper den. towers er plassene ved siden av stien. Kjempen kommer på den første.
export const LANES = [
  { name: 'east', points: [[62, 114], [69, 110.5], [79, 114.5], [88, 109.5], [101, 112]], gate: 7, pull: [67.2, 113.9], towers: [[72.6, 115.4], [80, 103.6, 1]] },
  { name: 'north', points: [[61.2, 112.2], [65.5, 103], [71, 94], [79.5, 90.6], [87, 86.8], [95.4, 84]], gate: 8, pull: [66.6, 105.6], towers: [[62, 102.4], [76.6, 95.4]] },
  { name: 'south', points: [[61.2, 115.8], [64, 124], [72, 128.5], [82, 126], [90, 131], [100, 129.5]], gate: 7.4, pull: [65.6, 121.6], towers: [[66.4, 131], [80.6, 121.4, 0]] },
].map((lane) => {
  const { points } = lane;
  const legs = points.slice(1).map((b, i) => ({ a: points[i], b, long: Math.hypot(b[0] - points[i][0], b[1] - points[i][1]) }));
  const long = legs.reduce((sum, l) => sum + l.long, 0);
  // Stedet s meter fra kokosnøtten, og veien utover der.
  const at = (s) => {
    let left = Math.min(long, Math.max(0, s));
    const leg = legs.find((l) => { if (left <= l.long || l === legs.at(-1)) return true; left -= l.long; return false; });
    const [dx, dz] = [(leg.b[0] - leg.a[0]) / leg.long, (leg.b[1] - leg.a[1]) / leg.long];
    const t = Math.min(left, leg.long);
    return { x: leg.a[0] + dx * t, z: leg.a[1] + dz * t, dx, dz };
  };
  // Hvor langt ute på stien man er.
  const along = (x, z) => {
    let best = { off: Infinity, s: 0 };
    let before = 0;
    for (const { a, b, long: l } of legs) {
      const t = Math.min(l, Math.max(0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l));
      const off = Math.hypot(x - a[0] - ((b[0] - a[0]) * t) / l, z - a[1] - ((b[1] - a[1]) * t) / l);
      if (off < best.off) best = { off, s: before + t };
      before += l;
    }
    return best;
  };
  return { ...lane, long, at, along };
});

// Plassene man kan sette noe på. De på stien er til feller og murer, og de ved siden av er til tårn. To av dem er på høyder av tømmer og rekker over til nabostien.
// De tre siste er til bygninger ved reiret. Nye plasser må legges sist, for vennene og appen kjenner dem på nummeret.
const RISE = 1.9;                    // meter opp til dekket
export const SLOTS = LANES.flatMap((lane, n) => [
  ...[4, 11, 18].map((far) => { const s = lane.gate + far; const { x, z, dx, dz } = lane.at(s); return { lane: n, lanes: [n], s, x, z, turn: Math.atan2(dx, dz), shape: 'sti', path: true }; }),
  ...lane.towers.map(([x, z, other]) => ({ lane: n, lanes: [n, ...(other === undefined ? [] : [other])], x, z, turn: 0, shape: 'tårn', path: false, ...(other === undefined ? {} : { high: RISE }) })),
]).concat([[58.9, 107.4, 0.9], [54.4, 109.4, 1.3], [55.4, 121.9, 2.1]].map(([x, z, turn]) => ({ lane: -1, lanes: [], x, z, turn, shape: 'leir', path: false, yard: true })));
export const FIRST_SLOT = 0;         // plassen Mango viser deg først, midt i porten på den første stien
// Arbeidsbenken ved reiret, der du gjør våpnene dine bedre. Den er en plass som de andre.
export const BENCH = { x: 58.6, z: 118.4, turn: 2.6, bench: true };

// Delene er de samme som i den frie byggingen, men her står de fast. Høydene er en meter hver, og den nederste er i en meters høyde.
// Tårnet ligger bak reiret, med alle stiene foran seg. To dekk står lenger ute, og taubanene går dit fra toppen.
// Festningsverket rundt, og sekkene på dekkene, er i festning.js.
export const [HIGH, TOP] = [3, 7];
const floor = (list, k = HIGH, kind = 'gulv') => list.map(([i, j]) => [kind, i, j, k, 0]);
const square = (i, j, wide = 2) => Array.from({ length: wide * 2 }, (_, n) => [i + (n % wide), j + Math.floor(n / wide)]);
const ladder = (i, j, d, from = 0) => [0, 1].map((n) => ['stige', i, j, from + n * (from ? 2 : 1), d]);
export const FRONT = [[36, 51], [35, 59]]; // dekkene ute på sletta, i ruter på to meter. Det andre er rundt et tre
export const LOOKOUTS = [[29, 51], [28, 62]]; // utkikkspostene i hjørnene av palisaden
export const BASE = [
  ...floor(square(25, 56, 3)), ...floor(square(26, 56), TOP), ...FRONT.flatMap(([i, j]) => floor(square(i, j))), ...floor(LOOKOUTS),
  ...ladder(28, 57, 1), ...ladder(26, 56, 1, HIGH), ...ladder(36, 51, 1), ...ladder(35, 60, 1), ...ladder(29, 52, 0), ...ladder(28, 62, 0),
  ['lykt', 25, 57, HIGH, 0], ...FRONT.map(([i, j]) => ['lykt', i + 1, j, HIGH, 0]),
  ['sprett', 28, 55, 0, 0], ['sprett', 35, 53, 0, 0], ['sprett', 34, 58, 0, 0],
];
export const up = (k) => 1 + k;
const NEST = [60, 12.4, 110.6];                   // der lianen er festet, ved siden av reiret så den ikke henger midt i utsikten
const [MAST, ROOF] = [[53.9, 114], 11.6];         // masta gjennom tårnet, og høyden på taket
const ZIPS = FRONT.map(([i, j], n) => ({ from: [56.3, 12.1, 112.9 + 2.2 * n], to: [i * 2 + 0.2, up(HIGH) + 4.1, j * 2 + 2] }));

// Lianen over reiret, og taubanene fra toppen av tårnet.
export const VINES = [
  ...ROPES,
  { x: NEST[0], y: NEST[1], z: NEST[2], long: 7.4, wide: 3.2, way: [1, 0] },
  ...ZIPS.map(({ from: [x, y, z], to }) => ({ x, y, z, long: 2.5, rail: to })),
];

export const KNOBS = [5.35, 2.35];   // høyden på kulene i tauet, en for deg oppe og en for deg nede
export const HANG = 2.5;             // så høyt henger stokken
export const TORCHES = LANES.map(({ at, gate }) => { const { x, z, dx, dz } = at(gate); return { at: [x - dz * 1.95, ground.at(x, z) + 3.75, z + dx * 1.95], tint: [2.6, 1.2, 0.4], reach: 9 }; });

const WOOD = BARK;
const HAY = [1.5, 1.2, 0.68];

// Veggene rundt hula til monstrene. Monstrene følger stien ut av den, og du skal ikke inn.
export const DENS = LANES.flatMap((lane) => {
  const { x, z, dx, dz } = lane.at(lane.long);
  const at = (aside, out) => [x - dz * aside + dx * out, z + dx * aside + dz * out];
  const round = [at(-2, 0.3), at(2, 0.3), at(2.2, 1.4), at(1.4, 2.2), at(-1.4, 2.2), at(-2.2, 1.4)], y = ground.at(x, z);
  return round.map(([ax, az], i) => { const [bx, bz] = round[(i + 1) % round.length]; return { ax, az, bx, bz, lo: y - 1, hi: y + 2.4, leaf: true }; });
});

// Hula ytterst på stien, der monstrene kommer fra: en haug av stein og svarte røtter rundt et mørkt hull, med røde øyne inni.
function den(p, lane, n) {
  const { x, z, dx, dz } = lane.at(lane.long);
  const at = (aside, up, out) => { const [a, b] = [x - dz * aside + dx * out, z + dx * aside + dz * out]; return [a, ground.at(a, b) + up, b]; };
  const turn = Math.atan2(dx, dz);
  const [ROCK, ROOT, GLOW] = [shade(GRAVEL, 0.6), [0.34, 0.22, 0.2], [7, 0.7, 0.25]];
  const rock = p.as(STONE);
  // Hullet er en svart, buet vegg litt inne i haugen.
  p.add(new THREE.CircleGeometry(1.45, 20).rotateY(Math.PI + turn), new THREE.Matrix4().makeTranslation(...at(0, 0.75, 0.75)), [0.01, 0.005, 0.01], 0.3);
  for (let i = 0; i < 13; i++) {
    const a = (i / 12) * Math.PI;
    const r = 1.75 + 0.22 * roll(i + n * 20);
    const g = new THREE.DodecahedronGeometry(0.52 + 0.2 * roll(i * 3 + n), 0);
    rock.add(g, new THREE.Matrix4().makeRotationY(roll(i * 7 + n) * 6).setPosition(...at(r * Math.cos(a), r * Math.sin(a) * 1.05 + 0.1, 0.7 + 0.3 * roll(i * 5))), ROCK.map((c) => c * (0.8 + 0.5 * roll(i * 11 + n))), 0.5);
  }
  for (let i = 0; i < 9; i++) rock.add(new THREE.DodecahedronGeometry(0.75 + 0.3 * roll(i + n * 9), 0), new THREE.Matrix4().makeRotationY(i).setPosition(...at(-1.5 + 0.38 * i, 0.5 + 0.9 * Math.sin((i / 8) * Math.PI), 1.6)), ROCK.map((c) => c * 0.75), 0.5);
  // Røttene stikker fram som klør.
  for (let i = 0; i < 7; i++) {
    const a = 0.35 + (i / 6) * 2.45;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    p.tube(at(1.95 * c, 1.95 * s, 0.6), at(1.7 * c, 1.75 * s, 0), 0.13, ROOT, 7, 0.09);
    p.tube(at(1.7 * c, 1.75 * s, 0), at(1.05 * c, 1.2 * s, -0.25), 0.09, ROOT, 7, 0.012);
  }
  for (const [u, up] of [[-0.55, 0.85], [0.5, 1.15], [0.05, 0.5]]) for (const s of [-1, 1]) p.add(new THREE.SphereGeometry(0.065, 7, 5), new THREE.Matrix4().makeTranslation(...at(u + s * 0.12, up, 0.66)), GLOW, 0.05);
}

// Åpner sletta: jordsti der monstrene går, ingen planter på den, og bare lave bregner ved siden av, så du ser dem hele veien.
// walls er pålene i festningen, og der vokser det ingenting.
export function mow({ below, meadow, thicket }, walls = []) {
  const off = (x, z) => Math.min(...LANES.map((l) => l.along(x, z).off));
  const bare = (x, z) => Math.min(off(x, z), Math.hypot(x - CORE.x, z - CORE.z) - 3.4);
  const kept = [...SLOTS.filter((s) => !s.path).map((s) => ({ ...s, wide: s.high ? 2.2 : s.yard ? 1.9 : 1.5 })), BENCH, ...FRONT.map(([i, j]) => ({ x: i * 2 + 2, z: j * 2 + 2, wide: 3 })), ...LOOKOUTS.map(([i, j]) => ({ x: i * 2 + 1, z: j * 2 + 1, wide: 2.2 })), { x: MAST[0], z: MAST[1], wide: 5 }];
  for (const [key, list] of meadow.cells) meadow.cells.set(key, list.filter(({ kind, x, z }) => {
    const far = bare(x, z);
    return far > 1.7 && (kind === 0 || far > 7) && !kept.some((s) => Math.hypot(s.x - x, s.z - z) < (s.wide ?? 1.5)) && !walls.some((s) => Math.hypot(s.x - x, s.z - z) < 0.9);
  }).map((q) => (q.kind === 0 && bare(q.x, q.z) < 9 ? { ...q, size: q.size * 0.6 } : q)));
  thicket.plants = thicket.plants.filter(({ x, z }) => bare(x, z) > 7 && !kept.some((s) => Math.hypot(s.x - x, s.z - z) < (s.wide ?? 1.5) + 1.5));
  const trod = (x, z) => (x < 45 || z < 65 ? 0 : Math.min(1, Math.max(0, (2.3 - bare(x, z)) / 1.5)));
  for (const { geometry } of below.children) { // bakken er i flere deler på Quest 3
    const { position, mixed } = geometry?.attributes ?? {};
    if (!mixed) continue;
    for (let i = 0; i < position.count; i++) mixed.setY(i, Math.max(mixed.getY(i), trod(position.getX(i), position.getZ(i))));
    mixed.needsUpdate = true;
  }
  field.mow(trod);
}

// Tårnet: fire tømmerstokker med kryss imellom, et stråtak over toppen, bommen lianen henger i, og kablene til taubanene.
function tower(p) {
  const [x0, x1, z0, z1] = [52, 56, 112, 116];
  const foot = (x, z) => ground.at(x, z) - 0.3;
  const leg = (x, z, top, r = 0.15) => {
    p.tube([x, foot(x, z), z], [x, top, z], r, shade(WOOD, 0.9 + 0.3 * roll(x + z)), 9, r * 0.85);
    for (const y of [up(HIGH) - 0.2, top - 0.3]) bind(p, [x, y, z], r, 'y', x + z);
    if (top > 6) hoop(p, [x, up(HIGH) + 1.5, z], [x, up(HIGH) + 1.6, z], r * 0.96, z);
  };
  for (const x of [x0, x1]) for (const z of [z0, z1]) leg(x, z, ROOF);
  for (const z of [z0, z1]) leg(50.05, z, up(HIGH) - 0.05, 0.12);
  // Kryssene er bare under og bak, så ingen av dem står i veien for sikten.
  for (const [a, b] of [[[x0, z0], [x1, z0]], [[x0, z1], [x1, z1]], [[x0, z0], [x0, z1]]]) for (const [s, t] of [[a, b], [b, a]]) p.tube([s[0], up(HIGH) + (a[0] === b[0] ? 2.3 : 0.1), s[1]], [t[0], up(TOP) - 0.2, t[1]], 0.06, DARK, 7);
  // Taket er stråbunter i to lag ned fra mønet.
  const peak = [MAST[0] + 0.1, ROOF + 1.7, MAST[1]];
  p.tube([MAST[0], ROOF - 0.2, MAST[1]], [MAST[0], ROOF + 2.6, MAST[1]], 0.09, WOOD, 8, 0.05);
  for (const [a, b] of [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]]) p.tube([a[0], ROOF - 0.05, a[1]], [b[0], ROOF - 0.05, b[1]], 0.08, DARK, 8);
  for (let i = 0; i < 88; i++) {
    const a = (i / 88) * Math.PI * 2;
    const far = 3.05 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) + 0.35 * roll(i * 3);
    const pale = 0.75 + 0.5 * roll(i * 7);
    p.as(STRAW).tube([peak[0] + 0.1 * Math.cos(a), peak[1] - 0.05 * roll(i), peak[2] + 0.1 * Math.sin(a)], [peak[0] + far * Math.cos(a), ROOF - 0.25 - 0.25 * roll(i * 5), peak[2] + far * Math.sin(a)], 0.05, shade(HAY, pale), 5, 0.17);
  }
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    p.as(STRAW).tube([peak[0], peak[1] + 0.12, peak[2]], [peak[0] + 1.6 * Math.cos(a), peak[1] - 0.72 - 0.15 * roll(i), peak[2] + 1.6 * Math.sin(a)], 0.05, shade(HAY, 0.95 + 0.4 * roll(i * 9)), 5, 0.14);
  }
  // Vimpelen på toppen, så du finner hjem.
  rag(p, (v, u) => [MAST[0] + 0.05 + 1.7 * u, ROOF + 2.5 - 0.55 * v * (1 - 0.4 * u) - 0.15 * u + 0.05 * Math.sin(u * 6), MAST[1] + 0.12 * Math.sin(u * 5)], BLOOD, { wide: 4, tall: 8, torn: 0.35, seed: 3 });
  // Plater av bølgeblikk der stråtaket er blåst bort, og skjold av jern under rekka på forsiden.
  const roofed = (a, b, k) => { const at = (u, w) => { const t = a + u; const far = 3.05 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))); return [peak[0] + (1 - w) * far * Math.cos(t) + 0.02, peak[1] + 0.16 - (1 - w) * (1.75), peak[2] + (1 - w) * far * Math.sin(t)]; }; sheet(p, at(0, 0.72), at(b * 0.9, 0.72), at(b, 0), at(0, 0.02), k); };
  roofed(0.5, 0.42, 1); roofed(2.5, 0.35, 5); roofed(-1.35, 0.4, 8);
  for (const [z, w, k] of [[112.15, 1.15, 0], [114.7, 1.2, 4]]) sheet(p, [x1 + 0.09, up(TOP) + 0.02, z], [x1 + 0.09, up(TOP) - 0.02, z + w], [x1 + 0.09, up(TOP) - 0.78, z + w], [x1 + 0.09, up(TOP) - 0.7, z], k, k ? RUST : undefined);
  // Bommen over reiret, med støtte.
  p.tube([MAST[0], ROOF + 0.6, MAST[1]], [NEST[0] + 0.5, NEST[1] + 0.08, NEST[2]], 0.13, WOOD, 9, 0.09);
  p.tube([x1, ROOF - 0.6, z0], [NEST[0] - 1.4, NEST[1] + 0.02, NEST[2]], 0.07, DARK, 7);
  p.tube([x1, ROOF - 0.6, z0], [x1, ROOF - 0.6, z1], 0.08, DARK, 8);
  for (const { from: a, to: b } of ZIPS) {
    p.tube([x1 - 0.1, a[1] + 0.02, a[2]], [a[0] + 0.25, a[1] + 0.02, a[2]], 0.06, DARK, 7);
    p.tube([x1, ROOF - 0.2, a[2]], [x1, a[1] + 0.3, a[2]], 0.07, WOOD, 7);
    // Kabelen henger litt.
    const sag = (t) => [a[0] + (b[0] + 0.8 - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.9 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i < 6; i++) p.tube(sag(i / 6), sag((i + 1) / 6), 0.02, CORD, 5);
    const end = sag(1);
    p.tube([end[0] + 0.1, up(HIGH), end[2]], [end[0] + 0.1, end[1] + 0.35, end[2]], 0.1, WOOD, 8, 0.08);
    p.tube([end[0] + 0.1, end[1] + 0.05, end[2]], [end[0] + 0.1, end[1] + 0.2, end[2]], 0.13, CORD, 8);
  }
  // Beina under dekkene ute på sletta.
  for (const [i, j] of FRONT) for (const a of [0, 4]) for (const b of [0, 4]) {
    const [x, z] = [i * 2 + a, j * 2 + b];
    beam(p, [x, foot(x, z), z], [x, up(HIGH) + 0.5, z], 0.13, x + z);
    bind(p, [x, up(HIGH) - 0.3, z], 0.13, 'y', x);
    p.tube([x, up(HIGH) - 1.1, z], [x + (a ? -0.9 : 0.9), up(HIGH) - 0.12, z], 0.06, DARK, 7);
  }
}

// Beina under en høyde: fire på skrå, med stein rundt.
export const PERCHES = SLOTS.filter((s) => s.high).flatMap((s) => [-1, 1].flatMap((a) => [-1, 1].map((b) => [s.x + a * 1.2, s.z + b * 1.2, s])));

// En høyde for et tårn: et tykt dekk på fire bein, med kryss, stein og sekker rundt foten, og en stige opp siden.
function perch(p, { x, z, high }) {
  const y = ground.at(x, z);
  const deck = y + high;
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    beam(p, [x + a * 1.25, y - 0.3, z + b * 1.25], [x + a * 1.02, deck - 0.02, z + b * 1.02], 0.15, a + b * 3 + x, BARK);
    bind(p, [x + a * 1.04, deck - 0.24, z + b * 1.04], 0.16, 'y', a + b);
    const [c, d] = [-b, a]; // neste hjørne
    beam(p, [x + a * 1.2, y + 0.25, z + b * 1.2], [x + c * 1.05, deck - 0.3, z + d * 1.05], 0.06, a * 5 + b, DARK);
    for (let i = 0; i < 5; i++) { const [u, w] = [x + a * 1.25 + 0.75 * (roll(i + a * 3 + x) - 0.5), z + b * 1.25 + 0.75 * (roll(i * 3 + b + z) - 0.5)]; p.as(STONE).add(new THREE.DodecahedronGeometry(0.17 + 0.15 * roll(i * 7 + a), 0), new THREE.Matrix4().makeRotationY(i * 2).setPosition(u, ground.at(u, w) + 0.05, w), shade(GRAVEL, 0.5 + 0.3 * roll(i + b)), 0.5); }
  }
  for (const s of [-1, 1]) beam(p, [x + s * 0.98, deck - 0.2, z - 1.3], [x + s * 0.98, deck - 0.18, z + 1.3], 0.1, s + z, GREY);
  for (let i = 0; i < 9; i++) p.box([x + 0.05 * (roll(i) - 0.5), deck - 0.06, z - 1.12 + i * 0.28], [2.5 + 0.25 * roll(i * 3), 0.1, 0.26], { tint: shade(i % 3 ? GREY : BARK, 0.75 + 0.4 * roll(i * 5)), skew: 0.04, seed: i });
  for (const s of [-1, 1]) beam(p, [x - 1.42, y - 0.1, z + s * 0.24], [x - 1.24, deck + 0.35, z + s * 0.22], 0.045, s, GREY);
  for (let i = 0; i < 6; i++) p.tube([x - 1.39 + i * 0.028, y + 0.25 + i * 0.31, z - 0.32], [x - 1.39 + i * 0.028, y + 0.27 + i * 0.31, z + 0.32], 0.034, shade(GREY, 0.8 + 0.3 * roll(i)), 6);
  sheet(p, [x + 1.28, deck + 0.02, z - 0.9], [x + 1.3, deck - 0.02, z + 0.35], [x + 1.36, deck - 0.86, z + 0.3], [x + 1.34, deck - 0.8, z - 0.85], x);
  rag(p, (v, u) => [x + 1.12 + 0.02 * u, deck + 0.02 - 0.75 * u, z + 0.5 + 0.5 * v], BLOOD, { wide: 3, tall: 5, torn: 0.4, seed: z });
}

// Stiene, portene og tauene som slipper stokkene. Alt tegnes i én omgang.
// more er det som skal tegnes sammen med den.
export function castle(scenery, more) {
  const p = new Pile();
  tower(p);
  more?.(p);
  for (const s of SLOTS) if (s.high) perch(p, s);
  for (const [n, lane] of LANES.entries()) {
    for (let s = 2.4, i = n * 90; s < lane.long; s += 0.82, i += 2) for (const side of [-1, 1]) {
      const { x, z, dx, dz } = lane.at(s + 0.3 * side + 0.25 * roll(i + side));
      const off = side * (0.55 + 0.5 * roll(i * 3 + side));
      const [a, b] = [x - dz * off, z + dx * off];
      const pale = 0.75 + 0.4 * roll(i * 7 + side);
      const g = new THREE.CylinderGeometry(0.3 + 0.17 * roll(i + 5 * side), 0.44 + 0.12 * roll(i + 5 * side), 0.12, 7);
      p.as(STONE).add(g, new THREE.Matrix4().makeRotationY(roll(i * 5) * 6).setPosition(a, ground.at(a, b) - 0.02, b), shade(GRAVEL, 0.55 * pale), 0.5);
    }
    den(p, lane, n);
    const { x, z, dx, dz } = lane.at(lane.gate);
    const y = ground.at(x, z);
    const post = (s) => [x - dz * s, z + dx * s];
    for (const s of [-1.95, 1.95]) {
      const [a, b] = post(s);
      p.tube([a, y - 0.3, b], [a, y + 3.5, b], 0.13, WOOD, 9, 0.11);
      for (const h of [0.5, 2.95, 3.25]) bind(p, [a, y + h, b], 0.13, 'y', h + a);
      p.tube([a, y + 3.45, b], [a, y + 3.95, b], 0.112, shade(GREY, 1.4), 8, 0.012);
    }
    const [l, r] = [post(-2.35), post(2.35)];
    beam(p, [l[0], y + 3.25, l[1]], [r[0], y + 3.25, r[1]], 0.12, n, BARK);
    // Tauet du drar i, og snora fra det og bort til porten.
    const [a, b] = lane.pull;
    const top = 5.9;
    p.tube([a, 2.05, b], [a, top, b], 0.022, CORD, 6);
    p.tube([a, top, b], [x, y + 3.3, z], 0.014, CORD, 5);
    p.tube([a - 0.3, top, b], [a + 0.3, top, b], 0.05, DARK, 7);
  }
  const mesh = p.mesh(rich(grit(scenery.plank, { pale: 0.84, bright: 3 }), { relief: 0.024, moss: 0.08, worn: 0.4, kinds: true }));
  return LIGHT ? quarters(mesh) : mesh;
}

// Deler formen i fire etter hvilken side av reiret den står på. Punktene er felles, så det er bare trekantene som deles.
function quarters({ geometry, material }) {
  const { attributes: { position }, index: { array } } = geometry;
  const lists = [[], [], [], []];
  for (let i = 0; i < array.length; i += 3) {
    const [x, z] = [position.getX(array[i]) - CORE.x, position.getZ(array[i]) - CORE.z];
    lists[(x + z > 0 ? 1 : 0) + (x - z > 0 ? 2 : 0)].push(array[i], array[i + 1], array[i + 2]);
  }
  const group = new THREE.Group();
  const at = new THREE.Vector3();
  for (const list of lists) {
    const g = new THREE.BufferGeometry();
    Object.assign(g.attributes, geometry.attributes);
    g.setIndex(list);
    g.boundingBox = new THREE.Box3();
    for (const i of list) g.boundingBox.expandByPoint(at.fromBufferAttribute(position, i));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    group.add(new THREE.Mesh(g, material));
  }
  return group;
}
