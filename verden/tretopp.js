// Tretoppene: den første hemmelige verdenen. Dekk av planker høyt oppe i kjempetrær, med lianer mellom.
// Veien går i ring, så det er alltid to steder å dra, og fra den går det små avstikkere til stedene der nuggetene ligger.
import * as THREE from 'three';
import { Height, Secret, finish, sign } from './hemmelig.js';
import { MOODS, Pile, cards, falling, grit, gritMany, picture } from './ruinlys.js';

const [WIDE, LONG] = [68, 72];
const START = { x: 16, y: 29, turn: 0 };

// Lav sol gjennom bladene, og dis som blir tettere nedover.
MOODS.tretopp = { low: [0.2, 0.24, 0.17], glow: [1.0, 0.68, 0.34], high: [0.2, 0.3, 0.34], sun: [2.5, 1.65, 0.85], soft: [0.24, 0.29, 0.25], way: [-0.62, 0.5, -0.6], thick: 0.0125 };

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
  { at: [36, 16.3, 45.6] },   // i utkikkstreet
  { at: [51.4, 10.9, 18.6] }, // på hyllen under dekket
  { at: [33, 21.2, 18.4] },   // helt øverst
  { at: [7.4, 13.2, 19.4] },  // bak løvet
  { at: [45.9, 11.1, 59.8] }, // på den lille plassen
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

const DOWN = -64; // så langt ned går stammene. Er de kortere, ser du at de ender i løse lufta

const roll = (n) => { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
const LEAF = { branch: [0, 0.5, 0.5, 0.5], fern: [0.5, 0.5, 0.25, 0.5], broad: [0.75, 0.5, 0.25, 0.5], vine: [0, 0, 0.25, 0.5], flower: [0.25, 0, 0.25, 0.5] };

export function map() {
  const bane = new Height({
    name: 'The treetops', key: 'tretopp', wide: WIDE / 2, long: LONG / 2, kill: 1, roof: 27, open: [[2, 6, WIDE - 2, LONG - 2]], start: START,
    pieces: [
      ...DECKS.map(([x0, x1, z0, z1, h]) => ({ x0, x1, z0, z1, h0: h, h1: h, along: 'x', solid: false })),
      ...LOGS.map(([x0, x1, z0, z1, h0, h1]) => ({ x0, x1, z0, z1, h0, h1, along: 'z', solid: false })),
    ],
    trunks: CLIMBS.map(([x, z, r, top, wide]) => ({ x, z, r, top, stand: true, wide })),
    things: [{ type: 'portal', x: 16, y: 32, turn: 0, colour: 'varm', to: 'martins-kart' }, { type: 'portal', x: 15, y: 7, turn: 2, colour: 'varm', to: 'martins-kart' }],
  });
  bane.air = 'ute';
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new Secret(quest, { hello: 'Grab the vines!', nuggets: NUGGETS, slings: { list: ROPES, ...bane.vines } });
  return bane;
}

// Et blad eller en grein fra arket. at er festet, out er veien den peker, og size er hvor lang den er.
function leaf(pile, kind, at, out, size, tint, twist = 0) {
  const [u, v, w, h] = LEAF[kind];
  const way = new THREE.Vector3(...out).normalize();
  const side = new THREE.Vector3(0, 1, 0).cross(way);
  if (side.lengthSq() < 0.01) side.set(1, 0, 0);
  side.normalize().applyAxisAngle(way, twist).multiplyScalar((size * w) / h / 2);
  const p = (s, t) => [at[0] + side.x * s + way.x * size * t, at[1] + side.y * s + way.y * size * t, at[2] + side.z * s + way.z * size * t];
  const e = 0.004;
  pile.quad(p(-1, 0), p(1, 0), p(1, 1), p(-1, 1), tint, [[u + e, v + e], [u + w - e, v + e], [u + w - e, v + h - e], [u + e, v + h - e]]);
}

// En klynge med løv rundt et punkt.
function bush(pile, [x, y, z], wide, count, seed, tone = 1) {
  for (let i = 0; i < count; i++) {
    const a = roll(seed + i * 1.7) * 6.28;
    const up = roll(seed + i * 2.9) * 1.3 - 0.45;
    const k = tone * (0.65 + 0.6 * roll(seed + i * 5.3));
    const from = 0.25 * wide * roll(seed + i * 7.1);
    leaf(pile, 'branch', [x + Math.cos(a) * from, y + up * from, z + Math.sin(a) * from], [Math.cos(a), up, Math.sin(a)], wide * (0.7 + 0.5 * roll(seed + i * 3.7)), [0.9 * k, 1.05 * k, 0.62 * k], (roll(seed + i) - 0.5) * 2.4);
  }
}

// En stamme med røtter av dis nederst og litt sving på seg.
function tree(pile, x, z, r, from, to, seed, sides = 9) {
  const parts = Math.max(3, Math.round((to - from) / 6));
  const at = (i) => [x + (i && i < parts ? (roll(seed + i) - 0.5) * r * 0.25 : 0), from + ((to - from) * i) / parts, z + (i && i < parts ? (roll(seed + i * 3) - 0.5) * r * 0.25 : 0)];
  const wide = (i) => r * (1 + 0.55 * (1 - i / parts) ** 3);
  for (let i = 0; i < parts; i++) {
    const [a, b] = [at(i), at(i + 1)];
    for (let k = 0; k < sides; k++) {
      const p = (c, j, w) => { const t = (j / sides) * 6.2832; const ridge = 1 + 0.09 * Math.sin(j * 2.6 + seed); return [c[0] + Math.cos(t) * w * ridge, c[1], c[2] + Math.sin(t) * w * ridge]; };
      const n = Math.max(2, Math.round(r * 3));
      const [u0, u1, v0, v1] = [(k / sides) * n, ((k + 1) / sides) * n, a[1] * 0.22, b[1] * 0.22];
      pile.quad(p(a, k + 1, wide(i)), p(a, k, wide(i)), p(b, k, wide(i + 1)), p(b, k + 1, wide(i + 1)), [1, 0.96, 0.88], [[u1, v0], [u0, v0], [u0, v1], [u1, v1]]);
    }
  }
}

async function build(bane, renderer) {
  const [leaves, bark, plank] = await Promise.all([picture('jungel-blader', { repeat: false, renderer }), picture('bark', { renderer }), picture('hus-gulv', { renderer, along: 4 })]);
  const group = new THREE.Group();
  const mats = { bark: grit(bark, { pale: 0.15, bright: 3.4, side: THREE.FrontSide }), wood: grit(plank, { pale: 0.6, bright: 1.75 }), leaf: cards(leaves, { sway: 1, pale: 0.05, bright: 1.5 }) };
  const [trunks, wood, green] = [new Pile(), new Pile(), new Pile()];

  for (const [n, [x0, x1, z0, z1, h]] of DECKS.entries()) {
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
    tree(trunks, cx, cz, r, DOWN, h - 0.3, n * 11, 9);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) trunks.rod([cx + a * r * 0.6, h - 1.2 - r, cz + b * r * 0.6], [cx + a * w * 0.42, h - 0.3, cz + b * d * 0.42], 0.09 + r * 0.07, [0.9, 0.85, 0.76], 6);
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
    tree(trunks, x, z, r, DOWN, top - 0.12, 200 + n, 12);
    wood.add(new THREE.CylinderGeometry(r + wide, r + wide - 0.12, 0.16, 12), new THREE.Matrix4().makeTranslation(x, top - 0.08, z), [0.9, 0.8, 0.66], 0.34);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; trunks.rod([x + Math.cos(a) * r * 0.8, top - 1.1, z + Math.sin(a) * r * 0.8], [x + Math.cos(a) * (r + wide * 0.8), top - 0.16, z + Math.sin(a) * (r + wide * 0.8)], 0.07, [0.9, 0.85, 0.76], 5); }
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28 + n; bush(green, [x + Math.cos(a) * (r + wide + 0.5), top - 0.6 - roll(i), z + Math.sin(a) * (r + wide + 0.5)], 1.5, 5, n * 70 + i * 17); }
  }
  // Skogen rundt. De nærmeste stammene er der lianene henger.
  const around = [];
  for (let i = 0; i < 150 && around.length < 46; i++) {
    const [x, z] = [-22 + 112 * roll(i * 1.31), -26 + 118 * roll(i * 2.17 + 3)];
    const free = DECKS.every(([x0, x1, z0, z1]) => x < x0 - 3.4 || x > x1 + 3.4 || z < z0 - 3.4 || z > z1 + 3.4) && LOGS.every(([x0, x1, z0, z1]) => x < x0 - 3 || x > x1 + 3 || z < z0 - 3 || z > z1 + 3);
    if (!free || around.some(([a, b]) => Math.hypot(a - x, b - z) < 7) || ROPES.some((s) => Math.hypot(s.x - x, s.z - z) < 5)) continue;
    around.push([x, z]);
    const r = 0.8 + 1.1 * roll(i + 9);
    tree(trunks, x, z, r, DOWN, 62, i, 8);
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
      for (const [x, y, low] of [[s.x + 3, s.y + 0.3, 13.9], [s.rail[0] - 1.6, s.rail[1] - 0.15, 12.4]]) trunks.rod([x, low, s.z], [x, y + 0.2, s.z], 0.13, [0.9, 0.86, 0.78], 7);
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
  group.add(trunks.mesh(mats.bark), wood.mesh(mats.wood), green.mesh(mats.leaf));

  const strong = sign(['APES + TREES', '= STRONG'], { wide: 1.8, high: 0.9 });
  strong.position.set(16, 13.9, 14.3);
  const nothing = sign(['NOTHING', 'TO SEE HERE'], { wide: 1.3, high: 0.75, tilt: 0.05 });
  nothing.position.set(14.35, 13.5, 22.2);
  nothing.rotation.y = Math.PI / 2;
  const down = sign(["DON'T", 'LOOK DOWN'], { wide: 1.3, high: 0.75, tilt: -0.04 });
  down.position.set(30, 11, 54.3);
  for (const [s, y] of [[strong, 12.5], [nothing, 12.5], [down, 10]]) {
    group.add(s);
    const post = new Pile();
    post.box([s.position.x + (s === nothing ? -0.07 : 0), (y + s.position.y) / 2, s.position.z - (s === nothing ? 0 : 0.07)], [0.09, s.position.y - y + 0.5, 0.09], { tint: [0.6, 0.48, 0.36] });
    group.add(post.mesh(mats.wood));
  }
  const pollen = falling(160, { speed: 0.12, wide: 15, size: 0.022, tint: [1, 0.85, 0.5], alpha: 0.8, wind: [0.9, 0.3] });
  group.add(pollen);

  const knot = new THREE.IcosahedronGeometry(0.085, 1);
  knot.setAttribute('tint', new THREE.Float32BufferAttribute(new Float32Array(knot.attributes.position.count * 3).fill(0.9), 3));
  bane.vines = { rope: grit(bark, { pale: 0.1, bright: 4.6 }), grip: { geometry: knot, material: gritMany(bark, { pale: 0.1, bright: 4.6 }) } };
  return finish(bane, renderer, group, { mood: 'tretopp', fog: [0.42, 0.36, 0.22] });
}
