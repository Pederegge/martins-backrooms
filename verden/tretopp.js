// Tretoppene: den første hemmelige verdenen. Dekk av planker høyt oppe i kjempetrær, med lianer mellom.
// Veien går i ring, så det er alltid to steder å dra, og fra den går det små avstikkere til stedene der nuggetene ligger.
import * as THREE from 'three';
import { Height, Secret, finish, pin } from './hemmelig.js';
import { forestFloor } from './langtned.js';
import { sign } from './skilt.js';
import { MOODS, Pile, falling, grit, gritMany, picture } from './ruinlys.js';
import { Shade, leafy, mist, rich, shafts, trunk } from './dagslys.js';
import { Bits, Parrots, Steady, butterflies, idol, loadBeasts, pour } from './dyr.js';
import { curl } from './slenge.js';
import { rollB as roll } from './smaatt.js';

const [WIDE, LONG] = [68, 72];
const START = { x: 16, y: 29, turn: 0 };

// Lav sol gjennom bladene, og dis som blir tettere nedover.
MOODS.tretopp = { low: [0.2, 0.24, 0.17], glow: [1.0, 0.68, 0.34], high: [0.2, 0.3, 0.34], sun: [2.5, 1.65, 0.85], soft: [0.24, 0.29, 0.25], way: [-0.62, 0.5, -0.6], thick: 0.0066 };

// Dekkene: x0, x1, z0, z1 og høyden. Det første er der du kommer.
const DECKS = [
  [28, 38, 54, 66, 10],     // der du kommer
  [28, 38, 40, 48, 10],     // midt i ringen, med utkikkstreet
  [50, 58, 38, 50, 10],     // øst
  [48, 58, 14, 24, 14],     // øst, øverst
  [28, 38, 14, 24, 12.5],   // det store treet
  [14, 22, 14, 24, 12.5],   // vest, øverst
  [14, 22, 40, 48, 10],     // vest
  [6, 11, 16, 23, 12.5],    // bak løvet
  [44.4, 48, 58, 61.4, 10.4], // den lille plassen i øst
  // Den gjemte stien under stokken i øst, og hyllen den fører til.
  [55.2, 57.6, 34, 36.6, 9.6], [55.4, 57.8, 29.9, 32.5, 9.8], [55, 57.4, 25.8, 28.4, 10], [50, 57.2, 17, 24.3, 10.2],
  // Trappen ned fra plassen bak løvet.
  [8.4, 11, 24.5, 27.6, 11.9], [9.6, 12.2, 29.1, 32.2, 11.3], [11, 14.6, 33.7, 38.6, 10.6],
];
// Stokkene man går på: x0, x1, z0, z1, høyden i den nordre enden og i den søndre.
const LOGS = [[52.2, 53.8, 23.6, 38.4, 14, 10], [17.2, 18.8, 23.6, 40.4, 12.5, 10]];
// Trærne man kan klatre i: x, z, radius, toppen og hvor bred plassen øverst er.
const CLIMBS = [[36, 45.6, 0.7, 15.6, 1.0], [33, 18.4, 1.05, 20.4, 1.1]];

const NUGGETS = [
  { at: [36, 16.3, 45.6], hint: 'Climb the lookout tree!' },   // i utkikkstreet
  { at: [51.15, 10.9, 18.3], hint: 'Look under\nthe high deck.' }, // på hyllen under dekket
  { at: [33, 21.2, 18.4], hint: 'Climb to the very top!' },   // helt øverst
  { at: [7.4, 13.2, 19.4], hint: 'Look behind the leaves!' },  // bak løvet
  { at: [45.9, 11.1, 59.8], hint: 'Swing to\nthe little deck!' }, // på den lille plassen
];

const ROPES = [
  { x: 33, y: 16.6, z: 51, long: 6.45, wide: 2.8, way: [0, 1] },
  { x: 41.2, y: 17, z: 44, long: 6.8, wide: 2.8, way: [1, 0] },
  { x: 46.8, y: 17, z: 44, long: 6.8, wide: 2.8, way: [1, 0], phase: Math.PI },
  { x: 25, y: 16.6, z: 44, long: 6.45, wide: 2.8, way: [1, 0], phase: 1 },
  { x: 25, y: 19.1, z: 20, long: 6.45, wide: 2.8, way: [1, 0], phase: 2 },
  { x: 41.2, y: 16.8, z: 59.7, long: 6.6, wide: 3.1, // videre enn de andre, så du når det igjen fra den lille plassen
    way: [1, 0], phase: 3 },
  { x: 12.5, y: 18.6, z: 19.4, long: 5.6, wide: 1.75, way: [1, 0], phase: 1.5 },
  // Taubanen fra øst til det store treet.
  { x: 47.7, y: 17.4, z: 19, long: 2.5, rail: [36.6, 16.2, 19] },
];

// Apekongen i stein bak den nordre veggen av trær, med fossen ut av munnen.
const KING = { at: [43, 19.5, 5], size: 7.2, turn: -0.12 };
// Stedene papegøyene kan sitte.
const PERCHES = [
  [28.3, 10, 54.5], [37.6, 10, 65.4], [37.7, 10, 40.4], [28.4, 10, 47.6], [50.3, 10, 49.6], [57.6, 10, 38.5], [57.6, 14, 14.4], [48.4, 14, 23.6], [37.6, 12.5, 23.6], [28.4, 12.5, 14.4], [14.4, 12.5, 14.4], [21.6, 12.5, 23.7],
  [14.3, 10, 47.6], [21.6, 10, 40.4], [6.4, 12.5, 22.6], [47.7, 10.4, 61.1], [53, 12.6, 28], [18, 11.8, 28], [36.9, 15.6, 46.6], [28.2, 11.42, 54.3], [16.6, 14.35, 14.3],
];

const DOWN = -64; // så langt ned går stammene. Er de kortere, ser du at de ender i løse lufta

export const LEAF = { branch: [0, 0.5, 0.5, 0.5], fern: [0.5, 0.5, 0.25, 0.5], broad: [0.75, 0.5, 0.25, 0.5], vine: [0, 0, 0.25, 0.5], flower: [0.25, 0, 0.25, 0.5], banana: [0.5, 0, 0.25, 0.5], monstera: [0.75, 0, 0.25, 0.5] }; // de to siste finnes bare i jungel-blader-2

export function map() {
  const bane = new Height({
    name: 'The treetops', key: 'tretopp', wide: WIDE / 2, long: LONG / 2, kill: 1, roof: 27, open: [[2, 6, WIDE - 2, LONG - 2]], start: START,
    pieces: [
      ...DECKS.map(([x0, x1, z0, z1, h]) => ({ x0, x1, z0, z1, h0: h, h1: h, along: 'x', solid: false })),
      ...LOGS.map(([x0, x1, z0, z1, h0, h1]) => ({ x0, x1, z0, z1, h0, h1, along: 'z', solid: false })),
    ],
    trunks: [...CLIMBS.map(([x, z, r, top, wide]) => ({ x, z, r, top, stand: true, wide })), SHAFT, ...CRATES],
    things: [{ type: 'portal', x: 16, y: 32, turn: 0, colour: 'varm', to: 'martins-kart' }, { type: 'portal', x: 15, y: 7, turn: 2, colour: 'varm', to: 'martins-kart' }],
  });
  bane.air = 'tre';
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new Secret(quest, { hello: 'Grab the vines!', nuggets: NUGGETS, chest: { at: [30.9, 55.3], turn: 0.5 }, slings: { list: ROPES, ...bane.vines } });
  return bane;
}

// Et blad eller en grein fra arket. at er festet, out er veien den peker, og size er hvor lang den er.
export function leaf(pile, kind, at, out, size, tint, twist = 0) {
  const [u, v, w, h] = LEAF[kind];
  const way = new THREE.Vector3(...out).normalize();
  const side = new THREE.Vector3(0, 1, 0).cross(way);
  if (side.lengthSq() < 0.01) side.set(1, 0, 0);
  side.normalize().applyAxisAngle(way, twist).multiplyScalar((size * w) / h / 2);
  const p = (s, t) => [at[0] + side.x * s + way.x * size * t, at[1] + side.y * s + way.y * size * t, at[2] + side.z * s + way.z * size * t];
  const e = 0.004;
  pile.quad(p(-1, 0), p(1, 0), p(1, 1), p(-1, 1), tint, [[u + e, v + e], [u + w - e, v + e], [u + w - e, v + h - e], [u + e, v + h - e]]);
}

// En klynge med løv rundt et punkt. Den er mørk innerst og nederst, og lysere ut mot kantene.
export function bush(pile, [x, y, z], wide, count, seed, tone = 1) {
  const many = Math.round(count * 1.7);
  for (let i = 0; i < many; i++) {
    const a = roll(seed + i * 1.7) * 6.28;
    const up = roll(seed + i * 2.9) * 1.5 - 0.5;
    const k = tone * (0.75 + 0.5 * roll(seed + i * 5.3)) * (0.72 + 0.3 * up);
    const from = 0.35 * wide * roll(seed + i * 7.1);
    const at = pile.position.length / 3;
    const dry = roll(seed + i * 9.7) > 0.93 ? 1.35 : 1;
    leaf(pile, 'branch', [x + Math.cos(a) * from, y + up * from, z + Math.sin(a) * from], [Math.cos(a), up, Math.sin(a)], wide * (0.62 + 0.45 * roll(seed + i * 3.7)), [0.9 * k * dry, 1.05 * k, 0.55 * k], (roll(seed + i) - 0.5) * 2.4);
    // Normalen peker ut fra midten, så hele klyngen er rund i lyset.
    for (let v = at; v < pile.position.length / 3; v++) {
      const d = [pile.position[v * 3] - x, (pile.position[v * 3 + 1] - y) * 1.2 + wide * 0.25, pile.position[v * 3 + 2] - z];
      const l = Math.hypot(...d) || 1;
      for (let c = 0; c < 3; c++) pile.normal[v * 3 + c] = d[c] / l;
    }
  }
}

// Et dekk av planker, med treet det hviler på. Svarer med midten og målene.
// Stammen under dekket øverst i øst går opp gjennom den gjemte hyllen.
const SHAFT = { x: 53, z: 19, r: 1.45, top: 13.6 };
// Kassene ved starten: de to nederste, og den oppå.
const CRATES = [{ x: 29.3, z: 64.65, r: 0.42, top: 11.04, stand: true }, { x: 29.9, z: 65.1, r: 0.32, top: 10.5, stand: true }];

export function planks(wood, trunks, [x0, x1, z0, z1, h], n) {
  const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  // Plankene ligger på tvers, og stikker litt ulikt ut.
  const count = Math.round(d / 0.42);
  for (let i = 0; i < count; i++) {
    const k = 0.7 + 0.4 * roll(n * 31 + i);
    const from = wood.uv.length / 2;
    const z = z0 + ((i + 0.5) * d) / count;
    wood.box([cx + (roll(n + i * 3) - 0.5) * 0.12, h - 0.05, z], [w + 0.12 * roll(i + n * 7), 0.1, d / count - 0.025], { tint: [k, k * 0.9, k * 0.76] });
    // Hver planke er ett av de åtte bordene i bildet, med årene på langs. Ellers ser gulvet ut som takstein.
    const board = Math.floor(8 * roll(n * 5 + i * 1.9));
    for (let c = from; c < wood.uv.length / 2; c++) {
      const [x, y, at] = wood.position.slice(c * 3, c * 3 + 3);
      wood.uv[c * 2] = (board + 0.5 + ((at - z) * count / d) * 0.9 + (y - h + 0.05) * 0.8) / 8;
      wood.uv[c * 2 + 1] = x * 0.3 + board * 0.37 + i * 0.13;
      if (wood.normal[c * 3 + 1] < 0.5) for (let e = 0; e < 3; e++) wood.tint[c * 3 + e] *= 0.4; // skyggen nede i sprekkene
    }
  }
  for (const s of [0.18, 0.82]) wood.box([x0 + w * s, h - 0.24, cz], [0.26, 0.28, d - 0.3], { tint: [0.45, 0.36, 0.28] });
  // Treet dekket hviler på.
  const r = Math.min(1.5, 0.3 + Math.min(w, d) * 0.11);
  trunk(trunks, cx, cz, r, DOWN, h - 0.3, n * 11, { sides: 14 });
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) trunks.rod([cx + a * r * 0.6, h - 1.2 - r, cz + b * r * 0.6], [cx + a * w * 0.42, h - 0.3, cz + b * d * 0.42], 0.09 + r * 0.07, [0.9, 0.85, 0.76], 6);
  return [cx, cz, w, d];
}

async function build(bane, renderer) {
  const [leaves, bark, plank, beasts] = await Promise.all([picture('jungel-blader', { repeat: false, renderer }), picture('bark', { renderer, along: 4 }), picture('hus-gulv', { renderer, along: 4 }), loadBeasts()]);
  const group = new THREE.Group();
  const mats = { bark: rich(grit(bark, { pale: 0.25, bright: 3.4, side: THREE.FrontSide }), { relief: 0.05, moss: 0.6, worn: 0.4 }), wood: rich(grit(plank, { pale: 0.55, bright: 2.3 }), { relief: 0.022, moss: 0.24, worn: 0.35 }), leaf: leafy(leaves, { bright: 1.6 }) };
  const [trunks, wood, green] = [new Pile(), new Pile(), new Pile()];

  for (const [n, [x0, x1, z0, z1, h]] of DECKS.entries()) {
    const [cx, cz, w, d] = planks(wood, trunks, [x0, x1, z0, z1, h], n);
    // Løv under kanten, så du ser hvor høyt det er.
    for (let i = 0; i < 3 + w * 0.5; i++) {
      const a = roll(n * 7 + i * 2.3) * 6.28;
      bush(green, [cx + Math.cos(a) * w * 0.42, h - 1.7 - 2.5 * roll(n + i), cz + Math.sin(a) * d * 0.42], 1.9, 6, n * 50 + i * 9, 0.75);
    }
  }
  for (const [n, [x0, x1, z0, z1, h0, h1]] of LOGS.entries()) {
    const cx = (x0 + x1) / 2;
    trunks.add(new THREE.CylinderGeometry(0.72, 0.8, Math.hypot(z1 - z0, h1 - h0), 14, 5).rotateX(Math.PI / 2), new THREE.Matrix4().makeRotationX(Math.atan2(h0 - h1, z1 - z0)).setPosition(cx, (h0 + h1) / 2 - 0.68, (z0 + z1) / 2), [1.05, 1, 0.9], 0.3);
    for (let i = 0; i < 5; i++) bush(green, [cx + (i % 2 ? 0.9 : -0.9), h0 + (h1 - h0) * (i + 0.7) / 5.4 - 0.7, z0 + ((z1 - z0) * (i + 0.7)) / 5.4], 0.8, 4, n * 90 + i * 13);
  }
  for (const [n, [x, z, r, top, wide]] of CLIMBS.entries()) {
    trunk(trunks, x, z, r, DOWN, top - 0.12, 200 + n, { sides: 16 });
    wood.add(new THREE.CylinderGeometry(r + wide, r + wide - 0.12, 0.16, 12), new THREE.Matrix4().makeTranslation(x, top - 0.08, z), [0.9, 0.8, 0.66], 0.34);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; trunks.rod([x + Math.cos(a) * r * 0.8, top - 1.1, z + Math.sin(a) * r * 0.8], [x + Math.cos(a) * (r + wide * 0.8), top - 0.16, z + Math.sin(a) * (r + wide * 0.8)], 0.07, [0.9, 0.85, 0.76], 5); }
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28 + n; bush(green, [x + Math.cos(a) * (r + wide + 0.5), top - 0.6 - roll(i), z + Math.sin(a) * (r + wide + 0.5)], 1.5, 5, n * 70 + i * 17); }
  }
  // Skogen rundt. De nærmeste stammene er der lianene henger.
  const around = [];
  for (let i = 0; i < 190 && around.length < 58; i++) {
    const [x, z] = [-22 + 112 * roll(i * 1.31), -26 + 118 * roll(i * 2.17 + 3)];
    const free = DECKS.every(([x0, x1, z0, z1]) => x < x0 - 3.4 || x > x1 + 3.4 || z < z0 - 3.4 || z > z1 + 3.4) && LOGS.every(([x0, x1, z0, z1]) => x < x0 - 3 || x > x1 + 3 || z < z0 - 3 || z > z1 + 3);
    if (!free || around.some(([a, b]) => Math.hypot(a - x, b - z) < 6.4) || (Math.abs(x - 43) < 11 && z < 14) || Math.abs(x - 43 + (z - 5) * 0.17) < 4 + (60 - z) * 0.03 || ROPES.some((s) => Math.hypot(s.x - x, s.z - z) < 5)) continue;
    around.push([x, z]);
    const r = 0.8 + 1.1 * roll(i + 9);
    // De som står et stykke unna, er like runde med færre sider.
    const close = DECKS.some(([x0, x1, z0, z1]) => x > x0 - 7 && x < x1 + 7 && z > z0 - 7 && z < z1 + 7);
    trunk(trunks, x, z, r, DOWN, 62, i, { sides: close ? 12 : 9 });
    if (x > 3 && x < WIDE - 3 && z > 7 && z < LONG - 3) bane.trunks.push({ x, z, r: r * 1.05, top: 62, tree: true });
    for (let k = 0; k < 6; k++) {
      const a = roll(i * 3 + k) * 6.28;
      const y = k < 2 ? 3 + 7 * roll(i + k * 3) : 17 + 12 * roll(i * 2 + k);
      const far = r + 1.5 + 2.5 * roll(i + k * 7);
      trunks.rod([x, y - 1.2, z], [x + Math.cos(a) * far, y, z + Math.sin(a) * far], 0.16, [0.9, 0.86, 0.78], 5);
      bush(green, [x + Math.cos(a) * far, y, z + Math.sin(a) * far], 3.4, 8, i * 40 + k * 11, 0.85);
    }
  }
  // Greinene lianene henger i, og løvtaket over dem.
  for (const [n, s] of ROPES.entries()) {
    const across = s.way?.[0] || s.rail ? [0, 1] : [1, 0];
    if (s.rail) {
      trunks.rod([s.x + 3, s.y + 0.3, s.z], [s.rail[0] - 1.6, s.rail[1] - 0.15, s.z], 0.035, [0.8, 0.75, 0.6], 5);
      for (const [x, y, low] of [[s.x + 3, s.y + 0.3, 13.9], [s.rail[0] - 1.6, s.rail[1] - 0.15, 12.4]]) trunks.rod([x, low, s.z], [x, y + 0.2, s.z], 0.13, [0.9, 0.86, 0.78], 7), bane.trunks.push({ x, z: s.z, r: 0.13, low, top: y });
      continue;
    }
    const e = 9;
    trunks.rod([s.x - across[0] * e, s.y + 0.5, s.z - across[1] * e], [s.x + across[0] * e, s.y + 0.1, s.z + across[1] * e], 0.3, [0.95, 0.9, 0.8], 8);
    for (let i = 0; i < 7; i++) { const t = (i / 6 - 0.5) * 2 * e; bush(green, [s.x + across[0] * t, s.y + 0.9 + 0.8 * roll(i + n), s.z + across[1] * t], 2.7, 7, n * 60 + i * 19 + 900); }
  }
  // Forhenget foran plassen i vest. Du går rett gjennom det.
  for (let i = 0; i < 26; i++) leaf(green, i % 3 ? 'vine' : 'fern', [13.9 + 0.5 * roll(i), 16.4 + 0.8 * roll(i * 3), 14.4 + i * 0.36], [0, -1, 0.08 * (roll(i) - 0.5)], 3.3 + roll(i * 7), [0.75, 0.9, 0.5], (roll(i * 5) - 0.5) * 1.1 + Math.PI / 2);
  for (let i = 0; i < 9; i++) bush(green, [13.6, 17 + roll(i), 14 + i * 1.2], 1.8, 5, i * 23 + 1500);
  // Blomster og bregner langs kantene.
  for (const [n, [x0, x1, z0, z1, h]] of DECKS.entries()) for (let i = 0; i < 5; i++) {
    const [x, z] = [roll(n + i * 9) < 0.5 ? x0 + 0.1 : x1 - 0.1, z0 + (z1 - z0) * roll(n * 3 + i)];
    for (let k = 0; k < 4; k++) leaf(green, k ? 'fern' : 'flower', [x, h, z], [Math.cos(k * 1.7 + i), 1.1, Math.sin(k * 1.7 + i)], 0.5 + 0.3 * roll(i + k), [0.9, 1, 0.75]);
  }
  // Et belte av løv under deg, med hull så du ser helt ned til elva.
  for (let i = 0; i < 24; i++) bush(green, [-8 + 84 * roll(i * 1.9), -14 - 16 * roll(i * 3.1), -8 + 88 * roll(i * 2.3)], 6.5, 4, i * 31 + 4000, 0.55);
  dwell(wood, trunks, green, bane);

  // Apekongen står på en pilar av stein. Vinrankene har vokst over ham.
  const [kx, ky, kz] = KING.at;
  const rock = new Pile();
  trunk(rock, kx, kz - 2.2, 6.2, DOWN, ky - 3.5, 77, { sides: 22, flare: 0.3, tint: [0.5, 0.47, 0.4] });
  for (let i = 0; i < 9; i++) rock.add(new THREE.DodecahedronGeometry(1, 1), new THREE.Matrix4().compose(new THREE.Vector3(kx + (i - 4) * 1.75, ky - 6.6 - 1.6 * roll(i) - 0.16 * (i - 4) ** 2, kz + 0.6 + 1.3 * roll(i * 3)), new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 2, i * 3)), new THREE.Vector3(1.9, 1.4 + roll(i * 5), 1.6)), [0.5, 0.47, 0.4], 0.3);
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1;
    leaf(green, i % 4 ? 'vine' : 'fern', [kx + s * (3.6 + 3.4 * roll(i)), ky + 6.6 - 3.5 * roll(i * 3), kz + 1.6 + 1.4 * roll(i * 5)], [0.1 * s, -1, 0.1], 5 + 4 * roll(i * 7), [0.7, 0.85, 0.45], (roll(i * 5) - 0.5) + Math.PI / 2);
  }
  for (let i = 0; i < 13; i++) bush(green, [kx + (i - 6) * 1.35, ky + 7.6 - 0.09 * (i - 6) ** 2, kz - 2.5 - roll(i)], 2.6, 7, i * 19 + 5200);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) bush(green, [kx + s * (7.4 + roll(i) * 2), ky - 7 + i * 2.5, kz - 1.5 + roll(i * 3)], 3, 7, i * 23 + 5600 + s * 40);
  const king = idol(beasts, { ...KING, kind: 'stein' });
  const meshes = [trunks.mesh(mats.bark), wood.mesh(mats.wood), green.mesh(mats.leaf), rock.mesh(mats.bark)];
  group.add(...meshes, king);
  group.add(pour([kx, ky - KING.size * 0.66, kz + KING.size * 0.72], { wide: 4.4, out: 3, fall: 60 }), mist(-26, [34, 36], 90, [0.62, 0.68, 0.55], 0.18), forestFloor());
  const spray = Array.from({ length: 7 }, (_, i) => ({ at: [kx + (i - 3) * 1.1, 1 + 2 * roll(i), kz + 6.5] }));
  const parrots = new Parrots(beasts, PERCHES, 11);
  group.add(parrots.group, butterflies(DECKS.slice(0, 9).flatMap(([x0, x1, z0, z1, h], n) => [[x0 + 0.6, h, z0 + (z1 - z0) * roll(n)], [x1 - 0.6, h, z0 + (z1 - z0) * roll(n + 5)]]), 2));
  group.add(shafts([[33, 10, 60], [30, 10, 44], [36, 10, 43], [54, 10, 44], [18, 10, 44], [33, 12.5, 21], [53, 14, 19], [18, 12.5, 18], [33, 14, 9], [44, 6, 34], [24, 6, 32], [45, 8, 56]].map((at, i) => ({ at, wide: 0.8 + 1.3 * roll(i * 3), long: 34 })), MOODS.tretopp.way, [1, 0.74, 0.4], 0.2));
  const falls = new Steady('foss', [kx, ky - 8, kz + 6], { level: 0.9, reach: 7 });
  const shade = new Shade(renderer, [{ geometry: meshes[0].geometry }, { geometry: meshes[1].geometry }, { geometry: meshes[2].geometry, map: leaves }, { geometry: meshes[3].geometry }], new THREE.Vector3(34, 12, 36), MOODS.tretopp.way);

  const strong = sign(['APES + TREES', '= STRONG'], { wide: 1.8, high: 0.9 });
  strong.position.set(16, 13.9, 14.3);
  const nothing = sign(['NOTHING', 'TO SEE HERE'], { wide: 1.3, high: 0.75, tilt: 0.05 });
  nothing.position.set(14.35, 13.5, 22.2);
  nothing.rotation.y = Math.PI / 2;
  const down = sign(["DON'T", 'LOOK DOWN'], { wide: 1.3, high: 0.75, tilt: -0.04 });
  down.position.set(36.6, 11, 54.4);
  for (const [s, y] of [[strong, 12.5], [nothing, 12.5], [down, 10]]) {
    group.add(s);
    const post = new Pile();
    post.box([s.position.x + (s === nothing ? -0.07 : 0), (y + s.position.y) / 2, s.position.z - (s === nothing ? 0 : 0.07)], [0.09, s.position.y - y + 0.5, 0.09], { tint: [0.6, 0.48, 0.36] });
    group.add(post.mesh(mats.wood));
    bane.plates.push(pin(s.position.x - (s === nothing ? 0.07 : 0), s.position.z - (s === nothing ? 0 : 0.07), y, s.position.y + 0.2));
  }
  const pollen = falling(220, { speed: 0.12, wide: 15, size: 0.022, tint: [1, 0.85, 0.5], alpha: 0.8, wind: [0.9, 0.3] });
  group.add(pollen);

  // Blader drysser når du griper en liane, og når du lander.
  const bits = new Bits([[0.14, 0.3, 0.05], [0.24, 0.36, 0.06], [0.5, 0.34, 0.07]], { size: 0.055 });
  group.add(bits.mesh);
  bane.shed = (at, many, wide) => bits.burst(at, many, 0.7, wide);
  const grabbed = (at, sling, hard) => {
    const { game } = bane;
    bits.burst(at, 7, 0.8);
    bits.burst({ x: game.head.x, y: Math.min(sling.top.y, game.head.y + 2.2), z: game.head.z }, 9 + Math.round(6 * hard), 0.7, 1);
    game.sound?.from('blader', at.toArray(), { level: 0.7, rate: 0.9 + 0.2 * Math.random(), reach: 2 });
  };
  bane.vines = { grabbed, leafy: 1, rope: grit(bark, { pale: 0.1, bright: 4.6 }), grip: { geometry: curl(), material: gritMany(bark, { pale: 0.1, bright: 4.6 }) } };
  const world = await finish(bane, renderer, group, { mood: 'tretopp', fog: [0.42, 0.36, 0.22], dispose: () => { shade.dispose(); falls.dispose(); }, update: (delta) => {
    const { game, wake = 0 } = bane;
    if (!game) return;
    parrots.update(delta, game);
    falls.update(game);
    // Kongen åpner øynene når du finner noe, og når du står rett foran ham.
    const close = Math.hypot(game.head.x - 40, game.head.z - 18) < 9 ? 0.55 : 0.06;
    bane.wake = Math.max(0, wake - delta * 0.35);
    const eyes = king.material.uniforms.uAwake;
    eyes.value += (Math.max(close, Math.min(1, bane.wake)) - eyes.value) * Math.min(1, delta * 1.6);
    bane.splash = (bane.splash ?? 0) - delta;
    if (bane.splash < 0) { bane.splash = 0.22; const [x, y, z] = spray[Math.floor(Math.random() * spray.length)].at; world.puffs.puff(x, y, z, 5, 3.4, (Math.random() - 0.5) * 2, 1.2, 1); }
  } });
  const { use } = world;
  world.use = () => { use.call(world); shade.use(); };
  return world;
}

// Sporene etter dem som bor her: flagg mellom trærne, reir av blader, bananskall, kasser og et rekkverk av tau.
function dwell(wood, trunks, green, bane) {
  const string = (from, to, sag, seed) => {
    const at = (t) => [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * t - (k === 1 ? sag * 4 * t * (1 - t) : 0));
    const many = Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / 0.55);
    for (let i = 0; i < 12; i++) trunks.rod(at(i / 12), at((i + 1) / 12), 0.014, [0.7, 0.6, 0.45], 4);
    for (let i = 1; i < many; i++) {
      const [p, q] = [at((i - 0.3) / many), at((i + 0.3) / many)];
      const low = at(i / many);
      const c = [[2.2, 0.5, 0.3], [2.3, 1.6, 0.4], [0.5, 1.1, 1.5], [1.9, 1.8, 1.6], [0.7, 1.4, 0.5]][Math.floor(roll(seed + i) * 5)];
      const drop = 0.3 + 0.06 * roll(i);
      const lean = 0.05 * (roll(seed + i * 3) - 0.5);
      wood.quad(p, q, [low[0] + lean, low[1] - drop, low[2] + lean], [low[0] + lean, low[1] - drop, low[2] + lean], c, null, 0.02);
      wood.quad(q, p, [low[0] + lean, low[1] - drop, low[2] + lean], [low[0] + lean, low[1] - drop, low[2] + lean], c, null, 0.02);
    }
  };
  // Flaggene henger over veien videre.
  string([28.1, 13.2, 54.2], [28.1, 13, 47.6], 0.6, 1);
  string([37.9, 13.2, 54.2], [37.9, 13, 47.6], 0.6, 20);
  string([38, 12.8, 41], [50, 12.9, 39.2], 1, 40);
  string([28, 12.8, 41], [22, 12.9, 40.8], 0.5, 60);
  string([28.2, 15.6, 14.4], [37.8, 15.6, 14.4], 0.7, 80);
  for (const [x, z, h, tall] of [[28.1, 54.2, 10, 3.2], [37.9, 54.2, 10, 3.2], [28.1, 47.6, 10, 3], [37.9, 47.6, 10, 3], [38, 41, 10, 2.9], [50.1, 39.2, 10, 3], [28, 41, 10, 2.9], [21.9, 40.8, 10, 3], [28.2, 14.4, 12.5, 3.2], [37.8, 14.4, 12.5, 3.2]]) {
    trunks.rod([x, h - 0.3, z], [x, h + tall, z], 0.055, [0.85, 0.75, 0.6], 7);
    bane.plates.push(pin(x, z, h - 0.3, h + tall));
    for (const y of [0.1, 0.22, tall - 0.12]) trunks.add(new THREE.TorusGeometry(0.075, 0.02, 5, 10).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(x, h + y, z), [1.5, 1.25, 0.9], 0.3);
  }
  // Rekkverk av tau på de sidene der det ikke er noe å slenge seg til.
  for (const [x0, z0, x1, z1, h] of [[28.1, 65.8, 37.9, 65.8, 10], [28.1, 55, 28.1, 65.8, 10], [57.8, 39.6, 57.8, 49.8, 10], [50.2, 49.8, 57.8, 49.8, 10], [57.8, 14.2, 57.8, 16.6, 14], [48.2, 14.2, 57.8, 14.2, 14], [14.2, 47.8, 21.8, 47.8, 10], [14.2, 40.4, 14.2, 47.8, 10], [15.4, 14.2, 21.8, 14.2, 12.5]]) {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.4));
    for (let i = 0; i <= n; i++) {
      const [x, z] = [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n];
      trunks.rod([x, h - 0.2, z], [x + 0.04 * (roll(i + x) - 0.5), h + 0.62, z], 0.045, [0.85, 0.75, 0.6], 6);
      if (i === n) continue;
      for (const y of [0.3, 0.56]) for (let k = 0; k < 5; k++) {
        const at = (t) => [x + ((x1 - x0) / n) * t, h + y - 0.32 * t * (1 - t), z + ((z1 - z0) / n) * t];
        trunks.rod(at(k / 5), at((k + 1) / 5), 0.017, [1.4, 1.15, 0.8], 5);
      }
    }
  }
  // Reir av blader, og det de har spist.
  for (const [n, [x, h, z]] of [[35.6, 10, 63.8], [55.8, 10, 47.6], [20, 12.5, 16.2], [30, 10, 41.6]].entries()) {
    for (let i = 0; i < 34; i++) {
      const a = roll(i * 1.7 + n) * 6.28;
      const far = 0.55 + 0.35 * roll(i * 3 + n);
      leaf(green, i % 5 ? 'fern' : 'broad', [x + Math.cos(a) * far, h + 0.05 + 0.12 * roll(i), z + Math.sin(a) * far], [-Math.sin(a) + 0.4 * (roll(i * 5) - 0.5), 0.25 * roll(i * 7), Math.cos(a)], 0.7, [1.05, 0.95, 0.5], Math.PI / 2 + roll(i) * 0.8);
    }
    for (let i = 0; i < 5; i++) {
      const a = roll(i * 5 + n * 3) * 6.28;
      const [bx, bz] = [x + Math.cos(a) * (1.1 + 0.6 * roll(i)), z + Math.sin(a) * (1.1 + 0.6 * roll(i))];
      if (i < 3) wood.add(peel(), new THREE.Matrix4().makeRotationY(a * 3).setPosition(bx, h + 0.012, bz), [2.2, 1.7, 0.35], 0.02);
      else trunks.add(new THREE.TorusGeometry(0.11, 0.028, 7, 9, 2), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 2, 0, a)).setPosition(bx, h + 0.03, bz), [5, 3.6, 0.6], 0.02);
    }
  }
  // Kasser og en kurv ved starten.
  for (const [x, z, s, turn] of [[29.2, 64.6, 0.62, 0.2], [29.9, 65.1, 0.5, 0.7], [29.4, 64.7, 0.42, 0.5]]) {
    const y = s === 0.42 ? 10.62 : 10;
    const m = new THREE.Matrix4().makeRotationY(turn);
    wood.box([x, y + s / 2, z], [s, s, s], { turn: m, tint: [0.62, 0.52, 0.4], scale: 0.6 });
    for (const k of [0.06, s - 0.06]) wood.box([x, y + k, z], [s + 0.05, 0.08, s + 0.05], { turn: m, tint: [0.95, 0.8, 0.6], scale: 0.6 });
  }
}

// Et bananskall med fire fliker.
export function peel() {
  const spots = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.3 * roll(i);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const p = (r, w, y) => [c * r - s * w, y, s * r + c * w];
    for (const [r0, r1, w0, w1, y0, y1] of [[0.01, 0.07, 0.018, 0.026, 0.07, 0.045], [0.07, 0.15, 0.026, 0.012, 0.045, 0.004]]) spots.push(...p(r0, -w0, y0), ...p(r0, w0, y0), ...p(r1, w1, y1), ...p(r0, -w0, y0), ...p(r1, w1, y1), ...p(r1, -w1, y1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  g.computeVertexNormals();
  return g;
}
