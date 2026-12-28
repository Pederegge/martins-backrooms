// Borgen i Build to survive: fire dekk i trærne rundt gullkokosnøtten, broene og lianene mellom dem, og de tre stiene monstrene kommer på.
// Her er bare steder og utseende. Det man setter på plassene er i forsvar.js, og runden er i overlev.js.
import * as THREE from 'three';
import { rich } from './dagslys.js';
import { Pile, grit } from './ruinlys.js';
import { roll } from './smaatt.js';
import { ROPES, ground } from './villmark.js';

export const CORE = { x: 29, z: 75 };

// Hver sti går fra kokosnøtten og ut i skogen. gate er meter ut til porten med stokken, og pull er tauet som slipper den.
// towers er plassene ved siden av stien.
export const LANES = [
  { name: 'south', points: [[28.6, 77], [27, 82], [28.3, 89], [27, 98]], gate: 5, pull: [26.3, 79.4], towers: [[23.8, 84.4], [31.9, 87.4]] },
  { name: 'north', points: [[29, 73.2], [29, 64], [30, 57], [30.5, 50]], gate: 8.2, pull: [28.3, 65], towers: [[32.4, 65.6], [26, 59.5]] },
  { name: 'east', points: [[31, 75], [36, 73.4], [44, 73], [50, 76], [54, 78.4]], gate: 8, pull: [38.3, 73], towers: [[41, 69.8], [44.4, 76.9]] },
].map((lane) => {
  const { points } = lane;
  const legs = points.slice(1).map((b, i) => ({ a: points[i], b, long: Math.hypot(b[0] - points[i][0], b[1] - points[i][1]) }));
  const long = legs.reduce((sum, l) => sum + l.long, 0);
  // Stedet s meter fra kokosnøtten, og veien utover der.
  const at = (s) => {
    let left = Math.min(long, Math.max(0, s));
    const leg = legs.find((l) => { if (left <= l.long) return true; left -= l.long; return false; }) ?? legs.at(-1);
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

// Plassene man kan sette noe på. De på stien er til feller og murer, og de ved siden av er til tårn.
export const SLOTS = LANES.flatMap((lane, n) => [
  ...[3.4, 7.8, 12.2].map((far) => { const s = lane.gate + far; const { x, z, dx, dz } = lane.at(s); return { lane: n, s, x, z, turn: Math.atan2(dx, dz), path: true }; }),
  ...lane.towers.map(([x, z]) => ({ lane: n, x, z, turn: 0, path: false })),
]);
export const FIRST_SLOT = 0;         // plassen Mango viser deg først, midt i porten på den første stien
// Arbeidsbenken ved reiret, der du gjør våpnene dine bedre. Den er en plass som de andre.
export const BENCH = { x: 24.4, z: 75.4, turn: 2.2, bench: true };

// Delene er de samme som i den frie byggingen, men her står de fast. Gulvene er tre meter over bakken.
const HIGH = 3;
const floor = (list, kind = 'gulv') => list.map(([i, j]) => [kind, i, j, HIGH, 0]);
const ladder = (i, j, d) => [0, 1].map((k) => ['stige', i, j, k, d]);
const fence = (d, ...list) => list.map(([i, j]) => ['rekkverk', i, j, HIGH, d]);
export const BASE = [
  ...floor([[15, 35], [16, 35], [15, 36], [16, 36], [12, 32], [13, 32], [12, 33], [13, 33], [11, 38], [12, 38], [11, 39], [12, 39], [18, 36], [18, 37], [19, 37], [18, 38], [19, 38]]),
  ...floor([[17, 36], [14, 35], [14, 34], [14, 33]], 'bro'),
  ...ladder(15, 36, 1), ...ladder(12, 34, 0), ...ladder(13, 39, 1), ...ladder(18, 39, 0),
  ...fence(0, [15, 35], [16, 35], [12, 32], [13, 32], [11, 40], [12, 40], [19, 37]), ...fence(1, [17, 35], [12, 32], [12, 33], [11, 38], [11, 39], [20, 37], [20, 38]),
  ...[[16, 35], [12, 32], [11, 39], [19, 38]].map(([i, j]) => ['lykt', i, j, HIGH, 0]),
  ['sprett', 12, 36, 0, 0], ['sprett', 17, 39, 0, 0],
];

// Lianene mellom dekkene. Den første svinger rett over kokosnøtten.
export const VINES = [
  ...ROPES,
  { x: 28, y: 12.2, z: 75, long: 7.1, wide: 2.5, way: [-0.71, 0.71] },
  { x: 25, y: 13, z: 72, long: 7.9, wide: 3.1, way: [0, 1], phase: 1.6 },
];

export const KNOBS = [5.35, 2.35];   // høyden på kulene i tauet, en for deg oppe og en for deg nede
export const HANG = 2.5;             // så høyt henger stokken
export const TORCHES = LANES.map(({ at, gate }) => { const { x, z, dx, dz } = at(gate); return { at: [x - dz * 1.95, ground.at(x, z) + 3.75, z + dx * 1.95], tint: [2.6, 1.2, 0.4], reach: 9 }; });

const DARK = [0.95, 0.58, 0.3];
const WOOD = [1.5, 0.95, 0.48];
const CORD = [2.1, 1.65, 1.0];
const RED = [2.6, 0.45, 0.25];

// Hula ytterst på stien, der monstrene kommer fra: en haug av stein og svarte røtter rundt et mørkt hull, med røde øyne inni.
function den(p, lane, n) {
  const { x, z, dx, dz } = lane.at(lane.long);
  const at = (aside, up, out) => { const [a, b] = [x - dz * aside + dx * out, z + dx * aside + dz * out]; return [a, ground.at(a, b) + up, b]; };
  const turn = Math.atan2(dx, dz);
  const [ROCK, ROOT, GLOW] = [[0.62, 0.58, 0.56], [0.42, 0.24, 0.2], [7, 0.7, 0.25]];
  // Hullet er en svart, buet vegg litt inne i haugen.
  p.add(new THREE.CircleGeometry(1.45, 20).rotateY(Math.PI + turn), new THREE.Matrix4().makeTranslation(...at(0, 0.75, 0.75)), [0.01, 0.005, 0.01], 0.3);
  for (let i = 0; i < 13; i++) {
    const a = (i / 12) * Math.PI;
    const r = 1.75 + 0.22 * roll(i + n * 20);
    const g = new THREE.DodecahedronGeometry(0.52 + 0.2 * roll(i * 3 + n), 0);
    p.add(g, new THREE.Matrix4().makeRotationY(roll(i * 7 + n) * 6).setPosition(...at(r * Math.cos(a), r * Math.sin(a) * 1.05 + 0.1, 0.7 + 0.3 * roll(i * 5))), ROCK.map((c) => c * (0.8 + 0.5 * roll(i * 11 + n))), 0.5);
  }
  for (let i = 0; i < 9; i++) p.add(new THREE.DodecahedronGeometry(0.75 + 0.3 * roll(i + n * 9), 0), new THREE.Matrix4().makeRotationY(i).setPosition(...at(-1.5 + 0.38 * i, 0.5 + 0.9 * Math.sin((i / 8) * Math.PI), 1.6)), ROCK.map((c) => c * 0.75), 0.5);
  // Røttene stikker fram som klør.
  for (let i = 0; i < 7; i++) {
    const a = 0.35 + (i / 6) * 2.45;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    p.tube(at(1.95 * c, 1.95 * s, 0.6), at(1.7 * c, 1.75 * s, 0), 0.13, ROOT, 7, 0.09);
    p.tube(at(1.7 * c, 1.75 * s, 0), at(1.05 * c, 1.2 * s, -0.25), 0.09, ROOT, 7, 0.012);
  }
  for (const [u, up] of [[-0.55, 0.85], [0.5, 1.15], [0.05, 0.5]]) for (const s of [-1, 1]) p.add(new THREE.SphereGeometry(0.065, 7, 5), new THREE.Matrix4().makeTranslation(...at(u + s * 0.12, up, 0.66)), GLOW, 0.05);
}

// Stiene, portene og tauene som slipper stokkene. Alt tegnes i én omgang.
export function castle(scenery) {
  const p = new Pile();
  for (const [n, lane] of LANES.entries()) {
    for (let s = 2.4, i = n * 90; s < lane.long; s += 0.82, i += 2) for (const side of [-1, 1]) {
      const { x, z, dx, dz } = lane.at(s + 0.3 * side + 0.25 * roll(i + side));
      const off = side * (0.55 + 0.5 * roll(i * 3 + side));
      const [a, b] = [x - dz * off, z + dx * off];
      const pale = 0.75 + 0.4 * roll(i * 7 + side);
      const g = new THREE.CylinderGeometry(0.3 + 0.17 * roll(i + 5 * side), 0.44 + 0.12 * roll(i + 5 * side), 0.12, 7);
      p.add(g, new THREE.Matrix4().makeRotationY(roll(i * 5) * 6).setPosition(a, ground.at(a, b) + 0.005, b), [1.2 * pale, 1.0 * pale, 0.72 * pale], 0.5);
    }
    den(p, lane, n);
    const { x, z, dx, dz } = lane.at(lane.gate);
    const y = ground.at(x, z);
    const post = (s) => [x - dz * s, z + dx * s];
    for (const s of [-1.95, 1.95]) {
      const [a, b] = post(s);
      p.tube([a, y - 0.3, b], [a, y + 3.5, b], 0.13, WOOD, 9, 0.11);
      for (const h of [0.5, 2.9]) p.tube([a, y + h, b], [a, y + h + 0.12, b], 0.155, CORD, 9);
      p.add(new THREE.ConeGeometry(0.17, 0.3, 8), new THREE.Matrix4().makeTranslation(a, y + 3.62, b), RED, 0.3);
    }
    const [l, r] = [post(-2.35), post(2.35)];
    p.tube([l[0], y + 3.25, l[1]], [r[0], y + 3.25, r[1]], 0.12, DARK, 9);
    // Tauet du drar i, og snora fra det og bort til porten.
    const [a, b] = lane.pull;
    const top = 5.9;
    p.tube([a, 2.05, b], [a, top, b], 0.022, CORD, 6);
    p.tube([a, top, b], [x, y + 3.3, z], 0.014, CORD, 5);
    p.tube([a - 0.3, top, b], [a + 0.3, top, b], 0.05, DARK, 7);
  }
  return p.mesh(rich(grit(scenery.plank, { pale: 0.84, bright: 3 }), { relief: 0.02, moss: 0.08, worn: 0.25 }));
}
