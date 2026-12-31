// MEADOW i Gun Ape PvP: en liten grend rundt en møllebakke. Den er tegnet for å slåss i og har ikke noe med gressbanen i historien å gjøre.
// Banen er lik på begge sider av en strek midt gjennom mølla, så ingen side er bedre. Mølla og de store våpnene står på streken.
// Tre veier over: gata med plattformen i nord, rett gjennom mølla, og hagen bak hekkene i sør.
import * as THREE from 'three';
import { Bane, CELL, GRASS, HOUSE, SIZE, cellIndex, edgeIndex } from './bane.js';
import * as look from './flater.js';
import { buildMill, millHub } from './duellmolle.js';
import { roll } from './smaatt.js';

const [WEST, EAST, NORTH, SOUTH] = [6, 25, 7, 22]; // rutene som er med
const MIDDLE = 32;                                 // streken, i meter
const other = ([x, ...rest]) => [SIZE - 1 - x, ...rest];
// Det som står på begge sider.
export const both = (...list) => list.flatMap((c) => [c, other(c)]);

// x, y, bredde, dybde, etasjer og dørene: side og rute bortover eller nedover. Rekkefølgen gir fargen: gul, rød, blå, rosa og gul.
// Det første er rommet nederst i mølla. Det har ikke hustak, for tårnet står oppå, se duellmolle.js.
const HOUSES = [
  [14, 13, 4, 4, 1, 'n1 n2 s1 s2 v1 ø1'],
  [21, 13, 2, 3, 1, 'v1 ø1 s0'],
  [9, 13, 2, 3, 1, 'v1 ø1 s1'],
  [12, 19, 2, 2, 1, 'v1 ø0'],
  [18, 19, 2, 2, 1, 'v0 ø1'],
];
// Hva som står i dem, se stueting.js.
export const HOMES = {
  '14,13': 'NV gyngestol, NØ bord+lampe, SV ovn, SØ skap+vase',
  '21,13': 'NØ dagseng, NV bord+lampe, SØ ovn', '9,13': 'NV dagseng, NØ bord+lampe, SV ovn',
  '12,19': 'NØ kommode+klokke, SØ sofa', '18,19': 'NV kommode+klokke, SV sofa',
};

export function village() {
  const bane = new Bane();
  for (let y = NORTH; y <= SOUTH; y++) for (let x = WEST; x <= EAST; x++) bane.floor[cellIndex(x, y)] = GRASS;
  for (const [x, y, w, h, floors, doors] of HOUSES) {
    bane.things.push({ type: 'hus', x, y, w, h, floors, lean: 0, roofless: w === 4 });
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) bane.floor[cellIndex(i, j)] = HOUSE;
    const open = (side, i) => (doors.split(' ').includes(side + i) ? 0 : 1);
    for (let i = 0; i < w; i++) { bane.wallH[edgeIndex(x + i, y)] = open('n', i); bane.wallH[edgeIndex(x + i, y + h)] = open('s', i); }
    for (let i = 0; i < h; i++) { bane.wallV[edgeIndex(x, y + i)] = open('v', i); bane.wallV[edgeIndex(x + w, y + i)] = open('ø', i); }
    bane.things.push({ type: 'lampe', x: x + (w >> 2), y: y + (h >> 2), colour: 'varm', mode: 'lyser' });
    if (w > 2) bane.things.push({ type: 'lampe', x: x + 1, y: y + 2, colour: 'varm', mode: 'lyser' });
  }
  return bane;
}

// --- Dekning ---
// En ape er omtrent en meter høy. Hekker, baller og vogna skjuler deg helt, og bak murene og halmen kan du dukke og skyte over.
const SORTS = { hedge: { high: 1.5, deep: 0.8 }, wall: { high: 0.6, deep: 0.44 }, bale: { high: 1.25, wide: 1.2, deep: 1.25 }, stack: { high: 0.62, wide: 1.36, deep: 0.96 }, wagon: { high: 1.4, wide: 2.9, deep: 1.4 } };
const flip = (l) => (l.length > 4 ? [l[0], 2 * MIDDLE - l[1], l[2], 2 * MIDDLE - l[3], l[4]] : [l[0], 2 * MIDDLE - l[1], l[2], -l[3]]);
const pair = (...list) => list.flatMap((l) => [l, flip(l)]);

// Hekker og murer går fra et sted til et annet. Resten står et sted og er dreid litt.
const COVERS = [
  ...pair(
    ['wall', 12.3, 24.2, 15, 24.2], ['wall', 12.3, 40.2, 15, 40.2], ['hedge', 18, 22.3, 18, 25.3], ['hedge', 18, 34.7, 18, 37.3], // tunet
    ['hedge', 20.6, 14, 20.6, 17], ['hedge', 21.2, 21.4, 23.9, 21.4], ['bale', 16.8, 18.4, 0.3], ['bale', 28.4, 15, 1.4], // gata
    ['wall', 24.4, 23.9, 24.4, 26.6], ['wall', 24.6, 31.4, 24.6, 33.6], ['hedge', 22.2, 35.9, 25, 35.9], ['stack', 26.4, 18.9, 0.12], // bakken
    ['hedge', 21.4, 39.6, 21.4, 42], ['hedge', 18.6, 43, 18.6, 45.6], ['hedge', 24, 43.6, 24, 46], ['wall', 25.6, 43.6, 27.6, 43.6], ['bale', 29.1, 40.9, 0.5], ['stack', 15.6, 44.6, 0.3], // hagen
  ),
  ['wagon', MIDDLE, 14.9, 0.05],
];

// Det som er i veien, i biter så korte at de følger bakken.
export function coverBoxes(ground) {
  return COVERS.flatMap(([kind, x, z, a, b]) => {
    const { high, wide, deep } = SORTS[kind];
    if (b === undefined) return [{ kind, x, z, turn: a, wide, deep, low: ground(x, z), high: ground(x, z) + high }];
    const far = Math.hypot(a - x, b - z);
    const n = Math.ceil(far / 1.1);
    return Array.from({ length: n }, (_, i) => {
      const [px, pz] = [x + (a - x) * (i + 0.5) / n, z + (b - z) * (i + 0.5) / n];
      const low = Math.min(...[-0.5, 0, 0.5].map((t) => ground(px + (a - x) * t / n, pz + (b - z) * t / n)));
      return { kind, x: px, z: pz, turn: Math.atan2(z - b, a - x), wide: far / n + 0.02, deep, low, high: ground(px, pz) + high };
    });
  });
}

// --- Slik det ser ut. Alt er ett tegnekall ---
const [LEAF, CARD, ROCK, STRAW, WOOD, CLOTH] = [0, 1, 2, 3, 4, 5];
const V = (...a) => new THREE.Vector3(...a);

class Heap {
  constructor() { Object.assign(this, { position: [], normal: [], uv: [], tint: [], sort: [], index: [] }); }

  // tint er en farge, eller en funksjon av stedet. spin er hvor mye av tingen som følger vingene rundt.
  add(g, m, sort, tint, { spin = 0 } = {}) {
    const from = this.position.length / 3;
    const turn = new THREE.Matrix3().getNormalMatrix(m);
    const { position: p, normal: n, uv } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      const at = V().fromBufferAttribute(p, i).applyMatrix4(m);
      const way = V().fromBufferAttribute(n, i).applyMatrix3(turn).normalize();
      this.position.push(at.x, at.y, at.z); this.normal.push(way.x, way.y, way.z);
      this.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      this.tint.push(...(typeof tint === 'function' ? tint(at, way) : tint));
      this.sort.push(sort, spin);
    }
    if (g.index) for (const i of g.index.array) this.index.push(from + i); else for (let i = 0; i < p.count; i++) this.index.push(from + i);
  }

  box(m, [x, y, z], [w, h, d], tint, sort = WOOD, more) { this.add(new THREE.BoxGeometry(w, h, d), m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)), sort, (at, way) => tint.map((c) => c * (way.y > 0.5 ? 1.12 : way.y < -0.5 ? 0.5 : 1)), more); }

  mesh() {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['tint', 3], ['sort', 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(this[name], size));
    g.setIndex(this.index);
    const mesh = new THREE.Mesh(g, stuff());
    mesh.frustumCulled = false;
    mesh.userData.shadow = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    return mesh;
  }
}

const place = (x, y, z, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);

// En ujevn, rund klump: en terning som er blåst opp og ristet på. sharp er hvor mye av terningen som er igjen.
function lump(w, h, d, seed, { fine = 3, sharp = 0.6, rough = 0.12 } = {}) {
  const g = new THREE.BoxGeometry(1, 1, 1, fine, fine, fine);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = V().fromBufferAttribute(p, i);
    const ball = v.clone().normalize().multiplyScalar(0.62);
    v.lerp(ball, 1 - sharp);
    const k = 1 + rough * (roll(Math.round(v.x * 40) * 1.3 + Math.round(v.y * 40) * 7.1 + Math.round(v.z * 40) * 3.7 + seed) - 0.5) * 2;
    p.setXYZ(i, v.x * w * k, v.y * h * k, v.z * d * k);
  }
  g.computeVertexNormals();
  return g;
}

// En hekk: et tett, mørkt indre, og blader som stikker ut av det og bryter omrisset.
function hedge(heap, { x, z, turn, wide, deep, low, high }, seed, leaves) {
  const tall = high - low;
  const m = place(x, low - 0.12, z, turn);
  const green = [0.2 + 0.05 * roll(seed), 0.36 + 0.06 * roll(seed + 1), 0.1];
  heap.add(lump(wide * 1.12, tall * 1.06, deep * 0.98, seed, { sharp: 0.82, rough: 0.07 }).translate(0, tall / 2 + 0.02, 0), m, LEAF, (at) => green.map((c) => c * (0.35 + 0.65 * THREE.MathUtils.smoothstep(at.y - low, 0, tall * 0.9))));
  const n = Math.round(1.5 * leaves * (2 * wide * tall + wide * deep));
  for (let i = 0; i < n; i++) {
    const r = (k) => roll(seed * 13.7 + i * 3.1 + k * 17.9);
    const u = r(0) * (2 * tall + deep);
    const side = u < tall ? -1 : u < 2 * tall ? 1 : 0;
    const at = side ? V((r(1) - 0.5) * wide * 1.06, 0.1 + (side < 0 ? u : u - tall) * 0.98, side * deep * (0.46 + 0.07 * r(2))) : V((r(1) - 0.5) * wide * 1.06, tall * (1 + 0.07 * r(2)), u - 2 * tall - deep / 2);
    const out = side ? V(0.5 * (r(3) - 0.5), 0.35, side) : V(r(3) - 0.5, 1, r(4) - 0.5);
    const size = 0.13 + 0.09 * r(5);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), out.normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), r(6) * 6.28));
    const bright = (0.62 + 0.75 * r(7)) * (0.45 + 0.55 * THREE.MathUtils.smoothstep(at.y, 0, tall));
    heap.add(new THREE.PlaneGeometry(size, size), m.clone().multiply(new THREE.Matrix4().compose(at, q, V(1, 1, 1))), CARD, [green[0] * 0.95 * bright, green[1] * 1.05 * bright, green[2] * bright]);
  }
}

// En mur av rund stein: to lag og hattestein på toppen, med mose der det er skygge.
function wall(heap, { x, z, turn, wide, deep, low, high }, seed) {
  const m = place(x, low, z, turn);
  const tall = high - low;
  const grey = (k) => { const g = 0.36 + 0.2 * roll(k); return [g * (0.98 + 0.12 * roll(k + 2)), g, g * (0.86 + 0.1 * roll(k + 3))]; };
  for (const [row, y, h] of [[0, 0.1, 0.36], [1, tall * 0.55, 0.3]]) {
    const n = 2 + ((seed + row) % 2);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const k = seed * 5.3 + row * 31 + i * 7.7 + s;
      const tone = grey(k);
      heap.add(lump(wide / n * 1.12, h, deep * 0.62, k, { fine: 2, sharp: 0.55, rough: 0.16 }).rotateY((roll(k) - 0.5) * 0.3).translate((i + 0.5 - n / 2) * wide / n, y, s * deep * 0.23), m, ROCK, (at) => tone.map((c) => c * (0.5 + 0.5 * THREE.MathUtils.smoothstep(at.y - low, -0.05, 0.35))));
    }
  }
  for (let i = 0; i < 2; i++) { const k = seed * 3.9 + i * 11; heap.add(lump(wide / 2 * 1.08, 0.17, deep * 1.12, k, { fine: 2, sharp: 0.7, rough: 0.12 }).rotateY((roll(k) - 0.5) * 0.12).translate((i - 0.5) * wide / 2, tall - 0.06, 0), m, ROCK, grey(k).map((c) => c * 1.15)); }
}

const HAY = [1.0, 0.72, 0.26];
const straws = (heap, m, spread, n, seed) => { // løse strå på bakken og ut av kantene
  for (let i = 0; i < n; i++) {
    const r = (k) => roll(seed * 7.7 + i * 2.3 + k * 5.9);
    const a = r(0) * 6.28, far = 0.75 + 0.35 * r(1);
    heap.add(new THREE.PlaneGeometry(0.016, 0.2 + 0.22 * r(2)), m.clone().multiply(new THREE.Matrix4().compose(V(Math.cos(a) * spread[0] * far, 0.03 + 0.05 * r(3), Math.sin(a) * spread[1] * far), new THREE.Quaternion().setFromEuler(new THREE.Euler(1.35 + 0.4 * r(4), r(5) * 6.28, 0)), V(1, 1, 1))), WOOD, HAY.map((c) => c * (0.6 + 0.5 * r(6))));
  }
};

// En rund høyball på siden, med tråd rundt.
function bale(heap, { x, z, turn, wide, low, high }, seed) {
  const r = (high - low) / 2;
  const m = place(x, low + r - 0.03, z, turn);
  const across = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
  heap.add(new THREE.CylinderGeometry(r, r, wide - 0.12, 26, 4, true), m.clone().multiply(across), STRAW, (at, way) => HAY.map((c) => c * (0.62 + 0.38 * THREE.MathUtils.smoothstep(way.y, -0.8, 0.5))));
  for (const s of [-1, 1]) {
    heap.add(new THREE.CylinderGeometry(s > 0 ? r - 0.055 : r, s > 0 ? r : r - 0.055, 0.06, 26, 1, true), m.clone().multiply(new THREE.Matrix4().makeTranslation(-s * (wide / 2 - 0.03), 0, 0)).multiply(across), STRAW, HAY.map((c) => c * 0.95));
    const lid = new THREE.CircleGeometry(r - 0.055, 26);
    heap.add(lid, m.clone().multiply(new THREE.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(s * wide / 2, 0, 0)), STRAW + 0.25, HAY.map((c) => c * 0.86));
    for (const o of [0.2]) heap.add(new THREE.TorusGeometry(r + 0.004, 0.011, 4, 26), m.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(s * o, 0, 0)), WOOD, [0.5, 0.26, 0.1]);
  }
  straws(heap, place(x, low, z, turn), [wide * 0.62, r * 0.9], 16, seed);
}

// Tre små baller i en stabel: to nede og en på skrå oppå.
function stack(heap, { x, z, turn, wide, deep, low, high }, seed) {
  const m = place(x, low, z, turn);
  const h = (high - low) / 2;
  const one = (px, py, pz, w, d, t, k) => {
    const at = m.clone().multiply(place(px, py, pz, t));
    heap.add(lump(w, h * 1.02, d, k, { fine: 4, sharp: 0.9, rough: 0.035 }), at, STRAW + 0.5, (p) => HAY.map((c) => c * (0.72 + 0.36 * roll(k)) * (0.6 + 0.4 * THREE.MathUtils.smoothstep(p.y - low, 0, h))));
    for (const s of [-1, 1]) heap.box(at, [s * w * 0.26, 0, 0], [0.022, h * 1.01, d * 0.99], [0.5, 0.26, 0.1]);
  };
  for (const s of [-1, 1]) one(0, h / 2, s * deep * 0.25, wide, deep * 0.49, s * 0.02, seed + s);
  one(0.05, h * 1.5, 0, wide * 0.92, deep * 0.62, 0.13, seed + 5);
  straws(heap, m, [wide * 0.6, deep * 0.62], 14, seed);
}

const OAK = [0.62, 0.4, 0.22], DARK = [0.34, 0.2, 0.11], RED = [0.72, 0.17, 0.09];

// Høyvogna i enden av gata: planker, eikehjul og et høylass.
function wagon(heap, { x, z, turn, wide, deep, low }, seed) {
  const m = place(x, low, z, turn);
  for (let i = 0; i < 5; i++) heap.box(m, [0, 0.52, (i - 2) * deep / 5], [wide, 0.05, deep / 5 - 0.012], OAK.map((c) => c * (0.85 + 0.3 * roll(i + seed))));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) heap.box(m, [0, 0.64 + i * 0.17, s * deep / 2], [wide, 0.145, 0.04], RED.map((c) => c * (0.85 + 0.3 * roll(i * 3 + s))));
    for (const px of [-1.3, 0, 1.3]) heap.box(m, [px, 0.76, s * (deep / 2 + 0.035)], [0.07, 0.62, 0.05], DARK);
    for (let i = 0; i < 3; i++) heap.box(m, [s * wide / 2, 0.64 + i * 0.17, 0], [0.04, 0.145, deep], RED.map((c) => c * (0.8 + 0.3 * roll(i * 5 + s))));
    for (const px of [-0.95, 0.95]) {
      const hub = m.clone().multiply(place(px, 0.4, s * (deep / 2 + 0.03)));
      heap.add(new THREE.TorusGeometry(0.36, 0.042, 6, 22), hub, WOOD, DARK);
      heap.add(new THREE.CylinderGeometry(0.085, 0.085, 0.16, 12).rotateX(Math.PI / 2), hub, WOOD, OAK);
      for (let k = 0; k < 5; k++) heap.add(new THREE.BoxGeometry(0.045, 0.7, 0.035), hub.clone().multiply(new THREE.Matrix4().makeRotationZ(k * Math.PI / 5)), WOOD, OAK.map((c) => c * 0.9));
    }
  }
  heap.box(m, [0, 0.4, 0], [wide * 0.96, 0.1, 0.12], DARK);
  // Under vogna er det tett: sekker og kasser, så ingen ser gjennom.
  for (let i = 0; i < 4; i++) heap.add(lump(0.68, 0.5, 0.5, seed + i, { sharp: 0.5, rough: 0.08 }).translate((i - 1.5) * 0.66, 0.2, 0), m, STRAW + 0.5, [0.58, 0.46, 0.3].map((c) => c * (0.7 + 0.35 * roll(i + 9))));
  heap.add(lump(wide * 0.98, 0.85, deep * 0.98, seed + 3, { fine: 7, sharp: 0.55, rough: 0.08 }).translate(0, 1.08, 0), m, STRAW + 0.5, (p) => HAY.map((c) => c * (0.7 + 0.4 * THREE.MathUtils.smoothstep(p.y - low, 0.8, 1.45))));
  straws(heap, m, [wide * 0.55, deep * 0.8], 26, seed);
}

export function buildVillage(bane) {
  const heap = new Heap();
  const draw = { hedge: (b, i) => hedge(heap, b, i + 1, 40), wall: (b, i) => wall(heap, b, i + 1), bale: (b, i) => bale(heap, b, i), stack: (b, i) => stack(heap, b, i), wagon: (b, i) => wagon(heap, b, i) };
  const ground = (x, z) => bane.groundAt(x, z);
  coverBoxes(ground).forEach((b, i) => draw[b.kind](b, i));
  // Hekken rundt hele banen. Den står utenfor kanten, så den er bare til å se på.
  const [x0, x1, z0, z1] = [WEST * CELL, (EAST + 1) * CELL, NORTH * CELL, (SOUTH + 1) * CELL];
  const rim = (ax, az, bx, bz, k) => {
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 1.6);
    for (let i = 0; i < n; i++) {
      const [x, z] = [ax + (bx - ax) * (i + 0.5) / n, az + (bz - az) * (i + 0.5) / n];
      const low = bane.groundAt(Math.min(x1 - 0.1, Math.max(x0 + 0.1, x)), Math.min(z1 - 0.1, Math.max(z0 + 0.1, z)));
      hedge(heap, { x, z, turn: Math.atan2(az - bz, bx - ax), wide: 1.62, deep: 0.9, low, high: low + 1.65 + 0.35 * roll(k + i * 1.9) }, k + i, 9);
    }
  };
  const o = 0.5;
  rim(x0 - o, z0 - o, x1 + o, z0 - o, 100); rim(x1 + o, z0 - o, x1 + o, z1 + o, 200); rim(x1 + o, z1 + o, x0 - o, z1 + o, 300); rim(x0 - o, z1 + o, x0 - o, z0 - o, 400);
  const low = bane.groundAt(MIDDLE, 30);
  buildMill(heap, low, HOUSES[0][5].split(' '));
  MILL = millHub(low);
  return heap.mesh();
}
let MILL = millHub(2);

function stuff() {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uMill: { value: MILL.at }, uAxis: { value: MILL.axis } }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec3 tint; attribute vec2 sort; // hva det er laget av, og hvilken vei vingen går rundt
      uniform vec3 uMill, uAxis; varying vec3 vWorld, vN, vTint; varying vec2 vUv; varying float vSort, vSun;
      ${look.WIND}
      ${look.SUN}
      void main() {
        vUv = uv; vTint = tint; vSort = sort.x;
        vec3 p = position, n = normal;
        if (sort.y != 0.0) { // rundt akselen på mølla, en runde på 17 sekunder
          float a = uTime * 0.37 * sort.y, c = cos(a), s = sin(a);
          vec3 q = p - uMill;
          p = uMill + q * c + cross(uAxis, q) * s + uAxis * dot(uAxis, q) * (1.0 - c);
          n = n * c + cross(uAxis, n) * s + uAxis * dot(uAxis, n) * (1.0 - c);
        }
        if (sort.x > 0.5 && sort.x < 1.5) p += n * wind(p, 0.5).x * 0.05 * smoothstep(0.2, 1.4, uv.y + 0.6);
        vWorld = p; vN = n; vSun = sunlit(p, n);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uDay; uniform vec3 uDaylight;
      varying vec3 vWorld, vN, vTint; varying vec2 vUv; varying float vSort, vSun;
      ${look.SUN}
      ${look.FINISH}
      // Bildet lagt på fra den siden flaten vender mot.
      vec4 around(vec3 n, vec3 p) { vec3 a = abs(n); return a.y > a.x && a.y > a.z ? texture2D(uNoise, p.xz) : a.x > a.z ? texture2D(uNoise, p.zy) : texture2D(uNoise, p.xy); }
      // Ett lag med blader som ligger hulter til bulter. high er hvor lyst laget er.
      float leaf(vec2 p, float high) {
        vec2 id = floor(p), q = fract(p) - 0.5; float h = fract(sin(dot(id, vec2(12.9, 78.2))) * 43758.5);
        float a = h * 6.28; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
        float inside = 1.0 - (q.x * q.x * 14.0 + q.y * q.y * 4.6);
        return inside < 0.0 ? 0.0 : high * (0.75 + 0.5 * fract(h * 7.0)) * (0.8 + 0.3 * smoothstep(0.03, 0.0, abs(q.x)));
      }
      void main() {
        vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld), c = vTint;
        if (dot(n, view) < 0.0) n = -n;
        float d = distance(cameraPosition, vWorld), near = smoothstep(14.0, 3.0, d), through = 0.0, wet = 0.0;
        if (vSort < 0.5) {
          vec3 a = abs(n); vec2 q = a.y > a.x && a.y > a.z ? vWorld.xz : a.x > a.z ? vWorld.zy : vWorld.xy;
          float leaves = 0.0; for (int i = 0; i < 3; i++) leaves = max(leaves, leaf(q * 9.0 + float(i) * vec2(3.7, 1.9), 0.4 + 0.3 * float(i)));
          c *= mix(0.62, 0.3 + leaves, smoothstep(12.0, 4.0, d)) * (0.6 + 0.8 * around(n, vWorld * 0.9).g);
        }
        else if (vSort < 1.5) {
          // Fem blader på en kvist. Hvert har en lys nerve.
          vec2 q = vUv - vec2(0.5, 0.42);
          float leaf = 0.0, rib = 0.0;
          for (int i = 0; i < 5; i++) {
            float a = (float(i) - 2.0) * 1.05; vec2 r = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; r.y -= 0.25;
            float w = 0.115 * sqrt(max(0.0, 1.0 - r.y * r.y * 17.0));
            float on = step(abs(r.x), w); leaf = max(leaf, on); rib = max(rib, on * smoothstep(0.022, 0.0, abs(r.x)));
          }
          if (leaf < 0.5) discard;
          c *= 1.0 + 0.55 * rib * near + 0.35 * (vUv.y - 0.4);
          through = 0.75; n = normalize(n + vec3(0.0, 0.5, 0.0));
        } else if (vSort < 2.5) {
          vec4 t = around(n, vWorld * 1.1), f = around(n, vWorld * 4.3);
          c *= 0.62 + 0.55 * t.r + 0.35 * (f.g - 0.4) * near;
          float moss = smoothstep(0.52, 0.72, texture2D(uNoise, vWorld.xz * 0.33 + vWorld.y * 0.21).b + 0.28 * n.y - 0.1);
          c = mix(c, vec3(0.2, 0.31, 0.07) * (0.7 + 0.7 * f.r), 0.8 * moss);
          wet = 0.12 * (1.0 - moss);
        } else if (vSort < 3.9) {
          // Strå: på enden av en rund ball går de i spiral, ellers bortover.
          float side = abs(vSort - 3.25) < 0.1 ? 1.0 : 0.0; vec2 q = vUv - 0.5; float r = length(q) * 2.0, a = atan(q.y, q.x);
          vec2 s = side > 0.5 ? vec2(a * 0.35, r * 2.2 + a * 0.06) : vSort > 3.4 ? vec2((vWorld.x + vWorld.z) * 0.22, vWorld.y * 2.6 + (vWorld.x - vWorld.z) * 0.9) : vec2(vUv.x * 1.1, vUv.y * 2.1);
          float f = texture2D(uNoise, s).r * 0.6 + texture2D(uNoise, s * vec2(2.3, 2.9) + 0.4).g * 0.4;
          c *= 0.42 + 1.1 * f;
          if (side > 0.5) c *= 0.72 + 0.35 * smoothstep(0.0, 0.5, abs(fract(r * 5.0 + a * 0.159) - 0.5) * 2.0);
          c = mix(c, c * vec3(0.75, 0.86, 0.6), 0.6 * smoothstep(0.5, 0.75, texture2D(uNoise, vWorld.xz * 0.4).b)); // litt grønt er igjen
          through = 0.12;
        } else if (vSort < 4.5) { vec4 t = around(n.zyx, vWorld.zyx * vec3(3.1, 0.5, 3.1)); c *= 0.68 + 0.6 * t.g; }
        else if (vSort > 6.5) {
          // Mur av kløyvd stein i ujevne rader, med lys mørtel og mose nederst.
          float line = vUv.y / 0.27 + 0.18 * sin(vUv.x * 1.7), row = floor(line), size = 0.42 + 0.2 * fract(sin(row * 7.3) * 91.0), x = vUv.x / size + 0.37 * row + 0.12 * sin(vUv.y * 9.0);
          vec2 q = vec2(fract(x), fract(line)); float h = fract(sin(dot(vec2(floor(x), row), vec2(12.9, 78.2))) * 43758.5);
          vec4 t = around(n, vWorld * 1.3), f = around(n, vWorld * 5.0);
          float gap = min(min(q.x, 1.0 - q.x) * size, min(q.y, 1.0 - q.y) * 0.27) + 0.02 * (f.r - 0.5), stone = smoothstep(0.008, 0.03, gap);
          vec3 s = c * mix(vec3(0.78, 0.76, 0.76), vec3(1.12, 1.0, 0.82), h) * (0.72 + 0.5 * fract(h * 7.0)) * (0.72 + 0.5 * t.r + 0.3 * (f.g - 0.4) * near);
          c = mix(c * 1.35, s * 0.86, mix(0.75, stone, smoothstep(22.0, 7.0, d)));
          c = mix(c, vec3(0.2, 0.31, 0.07) * (0.6 + 0.7 * f.r), 0.7 * smoothstep(0.55, 0.8, t.b + 0.3 * smoothstep(0.9, -0.2, vUv.y)));
        } else if (vSort > 5.5) {
          // Spon i rader: hver har sin farge, skygge under raden over, og de ligger ikke helt på linje.
          float line = vUv.y / 0.19, row = floor(line), x = vUv.x / 0.17 + 0.5 * row + 0.35 * fract(sin(row * 3.7) * 57.0);
          float h = fract(sin(dot(vec2(floor(x), row), vec2(12.9, 78.2))) * 43758.5), y = fract(line + 0.16 * (h - 0.5));
          vec4 t = around(n, vWorld * 0.7);
          float seam = smoothstep(0.0, 0.07, min(fract(x), 1.0 - fract(x))), lap = smoothstep(0.0, 0.16, y) * (1.0 - 0.3 * smoothstep(0.55, 1.0, y));
          vec3 s = c * (0.7 + 0.62 * h) * (0.45 + 0.55 * seam) * (0.42 + 0.75 * lap) * (0.88 + 0.24 * sin(vUv.x * 130.0 + h * 30.0) * near);
          c = mix(c * 0.8, s, smoothstep(34.0, 12.0, d)) * (0.7 + 0.65 * t.r);
          c = mix(c, c * vec3(0.72, 0.95, 0.5), 0.5 * smoothstep(0.5, 0.75, t.b));
        }
        else { c *= (0.9 + 0.1 * sin(vUv.y * 90.0) * near) * (0.82 + 0.3 * texture2D(uNoise, vWorld.zy * 0.4).r); c *= 1.0 - 0.45 * smoothstep(0.42, 0.5, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5))); through = 0.55; }
        float front = max(dot(n, uSunWay), 0.0), back = max(dot(-n, uSunWay), 0.0) * through;
        vec3 sky = vec3(0.72, 0.86, 1.0) * (0.62 + 0.38 * n.y), warm = vec3(1.0, 0.92, 0.6) * max(-n.y, 0.0) * 0.25; // blått ovenfra, og gjenskinn fra gresset nedenfra
        vec3 light = uDaylight * 0.11 * mix(vec3(0.8 + 0.3 * n.y), sky + warm + vec3(1.9, 1.5, 1.0) * vSun * (front + back) + 0.12 * wet * vSun * pow(max(dot(reflect(-view, n), uSunWay), 0.0), 12.0), uDay);
        vec3 lit = c * light * 1.35;
        lit = mix(lit, uFogColour * light * 0.6, fogAmount(d));
        gl_FragColor = vec4(finish(lit, vWorld, uDaylight * 0.12), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
