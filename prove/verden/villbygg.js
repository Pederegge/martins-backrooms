// Det man ser i den store jungelen. Kartet står i villmark.js, og stoffene i villstoff.js.
// Alt som står stille, ligger i store biter på 38 meter, så det som er bak deg ikke tegnes. Småplantene følger med deg rundt.
import * as THREE from 'three';
import { trodden } from './skogfolk.js';
import { loadFoam, FOAM } from './bolger.js';
import { Shade, leafy, rich, shafts, trunk } from './dagslys.js';
import { Bits, Parrots, butterflies, idol, loadBeasts } from './dyr.js';
import { finish } from './hemmelig.js';
import { sign } from './skilt.js';
import { CLOTH, MOODS, Pile, ROCK, falling, grit, gritMany, picture, skyDome, tuftsOfPalm, cards, air } from './ruinlys.js';
import { curl } from './slenge.js';
import { BUILDING } from './bygging.js';
import { breathe } from './smaatt.js';
import { Terrain } from './terreng.js';
import { Reflection, cascade, field, jungly, leafier, spray, survey } from './villglans.js';
import { fireflies, fungus, gem, heavens, lagoon, soil, sprouts, watchers } from './villstoff.js';
import { felled, BRIDGES, CAMP, CLIFFS, DECKS, FALLEN, FALLS, FIRE, FORT, GIANT, GIANTS, GLADE, GROVE, HOMES, HUTS, LAGOON, LEDGE, LOGS, LONG, MUSHROOMS, PALMS, PEBBLES, PIECES, PIER, ROPES, RUIN, STORY, TEMPLE, TREES, WIDE, giantRoots, ground, lagoonAt, roll, skirt, smooth, taken, toPath, crafts } from './villmark.js';
import { LEAF, leaf } from './tretopp.js';
import { buildCourse } from './villloypebygg.js';
import { buildToys } from './lekebygg.js';
import { chuteAt } from './lekekart.js';
import { buildSwing } from './svingbygg.js';
import { buildFerd } from './villferdbygg.js';
import { buildTop } from './toppbygg.js';
import { shared } from './flater.js';
import { RICH } from './svake.js';
import { jungleGrass } from './jungelgress.js';
import { footing } from './jungelbunn.js';
import { beams, garlands } from './jungelheng.js';
import { Thicket, buildTown, crown } from './lyktebyen.js';
import { Around, Rests, parted } from './naert.js';
import { LOGS as SEATS, cosyCamp } from './leirkos.js';
import { fort } from './villborg.js';

// Sola står fast mens den er oppe, og månen står et annet sted. Skyggene tegnes på nytt når de bytter, midt i skumringen.
export const SUN = [-0.55, 0.62, -0.42];
export const MOON = [0.5, 0.6, -0.55];
MOODS.jungeldag = { low: [0.42, 0.3, 0.25], glow: [1.35, 0.68, 0.3], high: [0.16, 0.2, 0.42], sun: [2.5, 1.35, 0.6], soft: [0.3, 0.27, 0.32], way: SUN, thick: 0.0102 };
MOODS.jungelkveld = { low: [0.3, 0.2, 0.24], glow: [1.3, 0.5, 0.2], high: [0.12, 0.13, 0.3], sun: [2.1, 0.9, 0.36], soft: [0.22, 0.2, 0.27], way: SUN, thick: 0.0095 };
MOODS.jungelskumring = { low: [0.07, 0.085, 0.15], glow: [0.2, 0.13, 0.2], high: [0.025, 0.035, 0.1], sun: [0, 0, 0], soft: [0.11, 0.135, 0.22], way: SUN, thick: 0.011 };
MOODS.jungelmorke = { ...MOODS.jungelskumring, way: MOON };
MOODS.jungelnatt = { low: [0.03, 0.055, 0.085], glow: [0.075, 0.125, 0.18], high: [0.008, 0.016, 0.045], sun: [0.32, 0.46, 0.68], soft: [0.07, 0.1, 0.155], way: MOON, thick: 0.0145 };

const CHUNK = RICH ? 19 : 38;
const SMALL = RICH ? 0 : 2600; // hjørner. Med det ekstra tegnes alle bitene i ett kall, se sammekall.js, og da sparer det trekanter å ha dem hver for seg
const STRANGLERS = [[RUIN.x + 9.1, RUIN.z + 6.4, 0.62, 13], [RUIN.x - 6.6, RUIN.z + 6.6, 0.5, 11], [RUIN.x - 11.7, RUIN.z - 8.5, 0.45, 12]]; // trærne på tempelet: sted, tykkelse og høyde

// En klynge med løv, mørk innerst og nederst. many er antall greiner.
export function bush(pile, [x, y, z], wide, many, seed, tone = 1, tint = [0.9, 1.05, 0.55]) {
  for (let i = 0; i < many; i++) {
    const a = (i / many) * 6.28 * 2.4 + roll(seed + i * 1.7) * 1.2;
    const up = roll(seed + i * 2.9) * 1.5 - 0.5;
    const k = tone * (0.75 + 0.5 * roll(seed + i * 5.3)) * (0.72 + 0.3 * up);
    const from = 0.35 * wide * roll(seed + i * 7.1);
    const at = pile.position.length / 3;
    leaf(pile, 'branch', [x + Math.cos(a) * from, y + up * from, z + Math.sin(a) * from], [Math.cos(a), up, Math.sin(a)], wide * (0.62 + 0.45 * roll(seed + i * 3.7)), tint.map((c) => c * k), (roll(seed + i) - 0.5) * 2.4);
    for (let v = at; v < pile.position.length / 3; v++) {
      const d = [pile.position[v * 3] - x, (pile.position[v * 3 + 1] - y) * 1.2 + wide * 0.25, pile.position[v * 3 + 2] - z];
      const l = Math.hypot(...d) || 1;
      for (let c = 0; c < 3; c++) pile.normal[v * 3 + c] = d[c] / l;
    }
  }
}

// Samler det som bygges, i biter etter hvor det står. of('bark', x, z) er haugen der.
export class Chunks {
  constructor() { this.piles = new Map(); }

  of(kind, x, z) {
    const key = `${kind} ${Math.floor(x / CHUNK)} ${Math.floor(z / CHUNK)}`;
    if (!this.piles.has(key)) this.piles.set(key, new Pile());
    return this.piles.get(key);
  }

  // Små biter blir med i én felles, for hver bit er en tegning til.
  gather() {
    for (const [key, pile] of [...this.piles]) {
      if (pile.position.length > SMALL * 3) continue;
      this.piles.delete(key);
      const all = `${key.split(' ')[0]} rest`;
      const into = this.piles.get(all) ?? new Pile();
      const from = into.position.length / 3;
      for (const k of ['position', 'normal', 'uv', 'tint']) for (const v of pile[k]) into[k].push(v);
      for (const i of pile.index) into.index.push(i + from);
      this.piles.set(all, into);
    }
  }

  meshes(mats) {
    this.gather();
    return [...this.piles].map(([key, pile]) => {
      const kind = key.split(' ')[0];
      const mesh = pile.mesh(mats[kind]);
      mesh.name = key;
      mesh.geometry.computeBoundingSphere();
      if (kind === 'leaf') mesh.geometry.boundingSphere.radius += 0.5;
      return mesh;
    });
  }
}

// Stolpene som tegnes. Når alt er bygd, blir de faste, se build(). more er det de skal ha i tillegg, som toy.
const posts = [];
const boards = []; // skiltene i leiren
export function pole(pile, from, to, r, tint, sides, more = {}) {
  pile.rod(from, to, r, tint, sides);
  posts.push({ x: from[0], z: from[2], r, top: to[1], low: from[1], post: true, ...more });
}

// En kampestein som fyller en firkant. Sidene er ujevne, men toppen er flat, for der skal du gå.
export function boulder(pile, { x0, z0, x1, z1 }, top, low, seed, { tint = [0.8, 0.8, 0.74], step = 0.9, rough = 0.5, flat = true, round_ = false, near = 0 } = {}) {
  const [w, h, d] = [x1 - x0, top - low, z1 - z0];
  const [nx, ny, nz] = [w, h, d].map((k) => Math.max(2, Math.round(k / step)));
  const g = new THREE.BoxGeometry(w, h, d, nx, ny, nz);
  const p = g.attributes.position;
  const wave = (a, b, c) => Math.sin(a * 1.3 + seed) * Math.cos(b * 1.1 + seed * 2) + 0.6 * Math.sin(c * 1.9 + a * 0.7 + seed * 3) + 0.5 * Math.sin(b * 2.7 + c * 2.1);
  const shade = [], bend = Math.min(1.7, w * 0.3, d * 0.3);
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i) + (x0 + x1) / 2, p.getY(i) + (top + low) / 2, p.getZ(i) + (z0 + z1) / 2];
    const high = (y - low) / h;
    // Hylle etter hylle, som lag i fjellet. Øverst er kanten rett, så foten din aldri står i løse lufta.
    const layer = Math.sin(y * 2.4 + 0.5 * wave(x, 0, z)) * 0.12;
    // Store blokker som er skjøvet ut og inn, med bratte kanter mellom seg.
    const chunk = roll(Math.floor((x + z) / 1.9 + 0.3 * Math.sin(y)) * 3.3 + Math.floor(y / 2.3 + seed) * 7.7 + seed) - 0.4;
    const bulge = (rough * (0.3 + 0.3 * wave(x, y, z) + (round_ ? 1.35 : 1.0) * chunk) + layer * (round_ ? 1.8 : 1) + 0.26 * (1 - high)) * smooth(1.02, 0.86, high) + 0.04;
    const out = near && bulge > 0 ? near * (1 - Math.exp(-bulge / near)) : bulge; // der du kan gå inntil, stikker den aldri lenger ut enn near
    const [dx, dz] = [p.getX(i) / (w / 2), p.getZ(i) / (d / 2)];
    const m = Math.max(Math.abs(dx), Math.abs(dz));
    const corner = Math.abs(dx) > 0.99 && Math.abs(dz) > 0.99 ? -0.3 * smooth(1, 0.9, high) : 1; // hjørnene er brukket av
    // mørkt i sprekkene og nederst, lyst på hyllene
    shade.push(m > 0.99 && round_ ? Math.max(0.3, Math.min(1.75, 0.92 + 1.5 * chunk + 2 * layer)) * (0.55 + 0.45 * smooth(0, 0.4, high)) + 0.25 * smooth(0.8, 1, high) : 1);
    if (round_ && m > 0.99) {
      // Hjørnene er runde under den øverste hylla, så fjellet ikke står som en kasse.
      const [px, pz] = [p.getX(i), p.getZ(i)], under = smooth(1, 0.84, high);
      const [ex, ez] = [Math.abs(px) - (w / 2 - bend), Math.abs(pz) - (d / 2 - bend)];
      const [sx, sz] = [Math.sign(px), Math.sign(pz)];
      let [qx, qz, nx_, nz_] = [Math.abs(px), Math.abs(pz), Math.abs(dx) > 0.99 ? 1 : 0, Math.abs(dz) > 0.99 ? 1 : 0];
      if (ex > 0 && ez > 0) { const l = Math.hypot(ex, ez); [nx_, nz_] = [ex / l, ez / l]; qx += (w / 2 - bend + nx_ * bend - qx) * under; qz += (d / 2 - bend + nz_ * bend - qz) * under; }
      p.setXYZ(i, (x0 + x1) / 2 + sx * (qx + nx_ * out), flat && high > 0.99 ? y - 0.02 : y, (z0 + z1) / 2 + sz * (qz + nz_ * out));
    } else if (m > 0.99) p.setXYZ(i, x + (Math.abs(dx) > 0.99 ? Math.sign(dx) * out * corner : 0), flat && high > 0.99 ? y - 0.02 : y, z + (Math.abs(dz) > 0.99 ? Math.sign(dz) * out * corner : 0));
    else p.setXYZ(i, x, high > 0.99 ? y + 0.03 * wave(x * 2, 1, z * 2) : y, z);
  }
  const loose = g.toNonIndexed();
  loose.computeVertexNormals();
  // Myke normaler nesten overalt, litt kantete der flatene møtes.
  g.computeVertexNormals();
  const [n, s] = [loose.attributes.normal, g.attributes.normal];
  for (let i = 0; i < n.count; i++) { const k = g.index.getX(i); n.setXYZ(i, n.getX(i) + s.getX(k), n.getY(i) + s.getY(k), n.getZ(i) + s.getZ(k)); }
  loose.normalizeNormals();
  const from = pile.tint.length;
  pile.add(loose, new THREE.Matrix4(), tint, 0.22);
  if (round_) for (let i = 0; i < n.count; i++) for (let k = 0; k < 3; k++) pile.tint[from + i * 3 + k] *= shade[g.index.getX(i)];
}

export function stone(pile, [x, y, z], size, seed, tint = [0.6, 0.58, 0.52]) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.82 + 0.3 * Math.sin(p.getX(i) * 2.6 + seed) * Math.cos(p.getZ(i) * 2.2 + seed * 2) + 0.12 * Math.sin(p.getY(i) * 5 + seed);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  pile.add(g, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4 * roll(seed), seed * 2, 0.4 * roll(seed + 3))), new THREE.Vector3(size, size * 0.72, size * (0.8 + 0.4 * roll(seed + 1)))), tint, 0.3);
}

// Planker på tvers, litt ulikt lange, med mørke sprekker imellom.
export function planks(wood, { x0, x1, z0, z1, h0, h1, along = 'x' }, seed, { board = 0.42, thick = 0.1, tone = 1 } = {}) {
  const sloped = Math.abs(h1 - h0) > 0.01;
  const way = sloped ? along : x1 - x0 > z1 - z0 ? 'x' : 'z';
  const [long, wide] = way === 'x' ? [x1 - x0, z1 - z0] : [z1 - z0, x1 - x0];
  const count = Math.max(1, Math.round(long / board));
  const tilt = sloped ? Math.atan2(h1 - h0, long) : 0;
  const turn = new THREE.Matrix4();
  if (way === 'x') turn.makeRotationZ(tilt); else turn.makeRotationX(-tilt);
  const deep = long / count / Math.cos(tilt);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const k = tone * (0.72 + 0.4 * roll(seed * 31 + i));
    const off = (roll(seed + i * 3) - 0.5) * 0.12;
    const y = h0 + (h1 - h0) * t - thick / 2;
    const w = wide + 0.12 * roll(i + seed * 7);
    const from = wood.uv.length / 2;
    if (way === 'x') wood.box([x0 + long * t, y, (z0 + z1) / 2 + off], [deep - 0.025, thick, w], { turn, tint: [k, k * 0.9, k * 0.76] });
    else wood.box([(x0 + x1) / 2 + off, y, z0 + long * t], [w, thick, deep - 0.025], { turn, tint: [k, k * 0.9, k * 0.76] });
    const pick = Math.floor(8 * roll(seed * 5 + i * 1.9));
    for (let c = from; c < wood.uv.length / 2; c++) {
      const [px, py, pz] = wood.position.slice(c * 3, c * 3 + 3);
      const [across, down] = way === 'x' ? [px - (x0 + long * t), pz] : [pz - (z0 + long * t), px];
      wood.uv[c * 2] = (pick + 0.5 + (across / deep) * 0.9 + (py - y) * 0.8) / 8;
      wood.uv[c * 2 + 1] = down * 0.3 + pick * 0.37 + i * 0.13;
      if (Math.abs(wood.normal[c * 3 + 1]) < 0.5) for (let e = 0; e < 3; e++) wood.tint[c * 3 + e] *= 0.42;
    }
  }
}

const rope = (pile, from, to, sag, r = 0.02, parts = 7, tint = [1.3, 1.08, 0.76]) => {
  const at = (t) => [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * t - (k === 1 ? sag * 4 * t * (1 - t) : 0));
  for (let i = 0; i < parts; i++) pile.rod(at(i / parts), at((i + 1) / parts), r, tint, 5);
};

function cliffs(chunks) {
  for (const [n, p] of CLIFFS.entries()) {
    const [cx, cz] = [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2];
    const low = p.thick ? p.h0 - p.thick : Math.min(ground.at(p.x0, p.z0), ground.at(p.x1, p.z0), ground.at(p.x1, p.z1), ground.at(p.x0, p.z1), ground.at(cx, cz)) - 0.6;
    boulder(chunks.of('stone', cx, cz), p, p.h0, low, n * 3.1 + 1, p.h0 < 1 ? { rough: 0.12 } : p.thick ? {} : { rough: 0.62, step: 1, round_: true, near: 0.42 });
    const green = chunks.of('leaf', cx, cz);
    // Løse steiner langs kanten av de høye klippene, så toppen ikke er en rett strek. De er lave nok til å gå over.
    if (p.h0 > 4 && !p.thick) for (const [s, [ax, az, bx, bz]] of [[p.x0, p.z0, p.x1, p.z0], [p.x1, p.z0, p.x1, p.z1], [p.x1, p.z1, p.x0, p.z1], [p.x0, p.z1, p.x0, p.z0]].entries()) for (let i = 0; i < Math.hypot(bx - ax, bz - az) / 1.7; i++) {
      const k = n * 17 + s * 5 + i * 1.3, t = roll(k), [ox, oz] = [[0, 1], [-1, 0], [0, -1], [1, 0]][s], big = 0.35 + 0.6 * roll(k + 2);
      const [x, z] = [ax + (bx - ax) * t + ox * 0.18, az + (bz - az) * t + oz * 0.18];
      if (CLIFFS.some((q) => q !== p && q.h0 > p.h0 - 0.5 && x > q.x0 - 0.4 && x < q.x1 + 0.4 && z > q.z0 - 0.4 && z < q.z1 + 0.4)) continue;
      chunks.of('stone', cx, cz).add(new THREE.IcosahedronGeometry(1, 0), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(roll(k + 4), k, roll(k + 5))).premultiply(new THREE.Matrix4().makeScale(big * 1.2, 0.34 * big + 0.1, big)).setPosition(x, p.h0 - 0.02, z), [0.8, 0.8, 0.74].map((c) => c * (0.75 + 0.5 * roll(k + 6))), 0.3);
    }
    // Løv og ranker langs kanten. De henger ned, og er lave nok til å gå gjennom.
    const round = [[p.x0, p.z0, p.x1, p.z0], [p.x1, p.z0, p.x1, p.z1], [p.x1, p.z1, p.x0, p.z1], [p.x0, p.z1, p.x0, p.z0]];
    if (p.h0 > 1.5) for (const [s, [ax, az, bx, bz]] of round.entries()) for (let i = 0; i < Math.hypot(bx - ax, bz - az) / 1.7; i++) {
      const t = roll(n * 7 + s * 3 + i * 1.7);
      const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
      if (ground.at(x, z) > p.h0 || CLIFFS.some((q) => q !== p && q.h0 > p.h0 && x > q.x0 - 0.1 && x < q.x1 + 0.1 && z > q.z0 - 0.1 && z < q.z1 + 0.1)) continue;
      const out = [[0, -1], [1, 0], [0, 1], [-1, 0]][s];
      const long = Math.min(p.h0 - 0.6, 1.4 + 2.2 * roll(i * 5 + n));
      if (i % 3) leaf(green, 'vine', [x + out[0] * 0.3, p.h0 + 0.05, z + out[1] * 0.3], [out[0] * 0.12, -1, out[1] * 0.12], long, [0.8, 0.95, 0.5], s % 2 ? Math.PI / 2 : 0);
      else bush(green, [x, p.h0 + 0.05, z], 0.75, 5, n * 40 + i * 9 + s);
    }
  }
  // Steiner rundt foten av klippene og langs vannet.
  for (const [x, z, size, i] of PEBBLES) stone(chunks.of('stone', x, z), [x, ground.at(x, z) - 0.05, z], size, i);
}

// Skogen har tatt tempelet tilbake: et tre med røtter som renner nedover trinnene, ranker langs kantene og busker på avsatsene.
function overgrown(chunks) {
  const { x: cx, z: cz } = RUIN;
  const [bark, green] = [chunks.of('bark', cx, cz), chunks.of('leaf', cx, cz)];
  const tiers = TEMPLE.filter((p) => p.kind === 'ruin');
  const high = (x, z) => Math.max(ground.at(x, z), ...tiers.filter((p) => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1).map((p) => p.h0));
  for (const [n, [x, z, r, tall]] of STRANGLERS.entries()) {
    const base = high(x, z);
    trunk(bark, x, z, r, base - 0.3, base + tall, n * 13 + 71, { sides: 11 });
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9 + n;
      const [far, up] = [2.2 + 1.6 * roll(n * 5 + k), base + tall * (0.62 + 0.36 * roll(k * 3 + n))];
      bark.rod([x, up - 1.6, z], [x + Math.cos(a) * far, up, z + Math.sin(a) * far], 0.13, [0.9, 0.86, 0.78], 6);
      bush(green, [x + Math.cos(a) * far, up, z + Math.sin(a) * far], 3.2, 12, n * 70 + k * 11 + 5, 0.95);
    }
    bush(green, [x, base + tall, z], 3.4, 14, n * 70 + 3, 1);
    // Røttene følger steinen: bortover avsatsen, over kanten og ned, trinn for trinn, til de når bakken.
    for (let k = 0; k < 9; k++) {
      const lean = Math.atan2(z - cz, x - cx) + (k / 8 - 0.5) * 3.3;
      let [px, pz, was] = [x, z, [x, base + 0.5, z]];
      let thick = 0.17 + 0.1 * roll(n * 9 + k);
      for (let i = 0; i < 26; i++) {
        const a = lean + 0.55 * Math.sin(i * 0.7 + k * 2.1 + n);
        const [nx, nz] = [px + Math.cos(a) * 0.55, pz + Math.sin(a) * 0.55];
        const [from, to] = [high(px, pz), high(nx, nz)];
        if (to > from + 0.1 || Math.abs(nx - cx) < 2.3 && nz < cz || Math.abs(nz - cz) < 2.2) break; // ikke opp igjen, og ikke over trappen og gangen
        const over = [nx, from - to > 0.5 ? from + 0.02 : to + thick * 0.4, nz];
        bark.rod(was, over, thick, [0.95, 0.88, 0.76], 6);
        was = over;
        if (from - to > 0.5) { const foot = [nx + 0.05 * Math.cos(a), to + thick * 0.3, nz + 0.05 * Math.sin(a)]; bark.rod(was, foot, thick * 0.94, [0.95, 0.88, 0.76], 6); was = foot; }
        [px, pz] = [nx, nz];
        thick *= 0.955;
        if (to < RUIN.base + 0.5 && Math.max(Math.abs(nx - cx), Math.abs(nz - cz)) > 14) { bark.rod(was, [nx + Math.cos(a) * 0.7, to - 0.25, nz + Math.sin(a) * 0.7], thick * 0.9, [0.95, 0.88, 0.76], 6); break; } // ned i jorda
      }
    }
    posts.push({ x, z, r, top: base + tall, low: base, post: true });
  }
  for (const [n, p] of tiers.entries()) {
    const wide = p.x1 - p.x0;
    const long = p.z1 - p.z0;
    for (let i = 0; i < (wide + long) * 1.5; i++) {
      const s = n * 31 + i * 1.7;
      const t = roll(s) * 2 * (wide + long);
      const [x, z, ox, oz] = t < wide ? [p.x0 + t, p.z0, 0, -1] : t < 2 * wide ? [p.x0 + t - wide, p.z1, 0, 1] : t < 2 * wide + long ? [p.x0, p.z0 + t - 2 * wide, -1, 0] : [p.x1, p.z0 + t - 2 * wide - long, 1, 0];
      if ((Math.abs(x - cx) < 2.5 && z < cz) || (Math.abs(z - cz) < 2.3) || high(x + ox * 0.4, z + oz * 0.4) > p.h0 - 0.5) continue;
      const kind = roll(s * 3.1);
      if (kind < 0.62) leaf(green, 'vine', [x + ox * 0.09, p.h0 + 0.05, z + oz * 0.09], [ox * 0.05, -1, oz * 0.05], 0.8 + 1.5 * roll(s * 5), [0.8, 0.98, 0.5], ox ? Math.PI / 2 : 0);
      else if (kind < 0.8) bush(green, [x - ox * 0.25, p.h0 + 0.1, z - oz * 0.25], 0.7 + 0.5 * roll(s * 2), 5, s, 0.95);
      else for (let k = 0; k < 4; k++) { const a = Math.atan2(oz, ox) + (k - 1.5) * 0.6; bent(green, kind < 0.92 ? 'fern' : 'monstera', [x - ox * 0.1, p.h0, z - oz * 0.1], [Math.cos(a), 0.8, Math.sin(a)], 0.8, [0.85, 1.02, 0.58], { parts: 2, droop: 1.5 }); }
    }
  }
}

function temple(chunks) {
  const { x: cx, z: cz } = RUIN;
  const pile = chunks.of('stone', cx, cz);
  const green = chunks.of('leaf', cx, cz);
  const block = (at, size, seed) => {
    const k = 0.62 + 0.3 * roll(seed);
    pile.box(at, size, { tint: [k * 1.02, k, k * 0.88], skew: 0.035, seed, under: false, scale: 0.3 });
  };
  let seed = 1;
  for (const p of TEMPLE) {
    if (p.kind === 'trapp') continue;
    const low = p.h0 - (p.thick ? Math.min(p.thick, STORY + 0.02) : STORY * (p.step + 1) + (p.step ? 0 : 0.4));
    const from = Math.max(low, p.h0 - STORY - (p.step ? 0.02 : 0.4));
    const courses = 2;
    for (let c = 0; c < courses; c++) {
      const [y0, y1] = [from + ((p.h0 - from) * c) / courses, from + ((p.h0 - from) * (c + 1)) / courses];
      const inset = c ? 0 : 0.05;
      for (const [ax, az, bx, bz] of [[p.x0, p.z0, p.x1, p.z0], [p.x0, p.z1, p.x1, p.z1], [p.x0, p.z0, p.x0, p.z1], [p.x1, p.z0, p.x1, p.z1]]) {
        const long = Math.hypot(bx - ax, bz - az);
        const n = Math.max(1, Math.round(long / 1.5));
        for (let i = 0; i < n; i++) {
          seed++;
          const t = (i + 0.5 + (c ? 0 : 0.18 * Math.sin(seed))) / n;
          const [w, d] = ax === bx ? [0.7, long / n - 0.03] : [long / n - 0.03, 0.7];
          const [ox, oz] = ax === bx ? [(ax === p.x0 ? 1 : -1) * (0.33 + inset), 0] : [0, (az === p.z0 ? 1 : -1) * (0.33 + inset)];
          block([ax + (bx - ax) * t + ox, (y0 + y1) / 2, az + (bz - az) * t + oz], [w, y1 - y0 - 0.015, d], seed);
        }
      }
    }
    // Hellene på toppen.
    const [w, d] = [p.x1 - p.x0, p.z1 - p.z0];
    const [nx, nz] = [Math.max(1, Math.round(w / 1.9)), Math.max(1, Math.round(d / 1.9))];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      seed++;
      const [x, z] = [p.x0 + ((i + 0.5) * w) / nx, p.z0 + ((j + 0.5) * d) / nz];
      const inside = TEMPLE.some((q) => q.kind === 'ruin' && q.step === p.step + 1 && x - w / nx / 2 > q.x0 + 0.2 && x + w / nx / 2 < q.x1 - 0.2 && z - d / nz / 2 > q.z0 + 0.2 && z + d / nz / 2 < q.z1 - 0.2);
      if (inside) continue;
      const k = 0.66 + 0.26 * roll(seed);
      pile.box([x, p.h0 - 0.06, z], [w / nx - 0.02, 0.12, d / nz - 0.02], { tint: [k, k, k * 0.86], under: false, scale: 0.3 });
    }
    for (let i = 0; i < 7; i++) {
      const [x, z] = roll(seed + i) < 0.5 ? [p.x0 + w * roll(i * 3 + seed), roll(i + seed * 2) < 0.5 ? p.z0 : p.z1] : [roll(i + seed * 2) < 0.5 ? p.x0 : p.x1, p.z0 + d * roll(i * 5 + seed)];
      if (Math.abs(x - cx) < 2.4 && z < cz) continue;
      const out = [Math.sign(x - cx) * (Math.abs(x - p.x0) < 0.01 || Math.abs(x - p.x1) < 0.01), Math.sign(z - cz) * (Math.abs(z - p.z0) < 0.01 || Math.abs(z - p.z1) < 0.01)];
      if (Math.abs(z - cz) < 2 && out[0]) continue; // gangen skal være åpen
      if (i % 2) leaf(green, 'vine', [x + out[0] * 0.08, p.h0 + 0.06, z + out[1] * 0.08], [out[0] * 0.06, -1, out[1] * 0.06], 1 + 1.6 * roll(i + seed), [0.8, 0.95, 0.5], out[0] ? Math.PI / 2 : 0);
      else bush(green, [x, p.h0, z], 0.6, 4, seed + i * 9);
    }
  }
  overgrown(chunks);
  // Trappen opp på nordsiden.
  const s = TEMPLE.find((p) => p.kind === 'trapp');
  const steps = 26;
  for (let i = 0; i < steps; i++) {
    const [t, u] = [i / steps, (i + 1) / steps];
    const [z, y] = [s.z0 + (s.z1 - s.z0) * (t + u) / 2, s.h0 + (s.h1 - s.h0) * u];
    pile.box([cx, y - 0.32, z], [3.4, 0.6, (s.z1 - s.z0) / steps + 0.02], { tint: [0.78, 0.77, 0.68].map((c) => c * (0.85 + 0.25 * roll(i))), under: false, scale: 0.3 });
  }
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) / 6;
    block([cx + side * 1.95, s.h0 + (s.h1 - s.h0) * t - 0.4, s.z0 + (s.z1 - s.z0) * t], [0.5, 1.7, (s.z1 - s.z0) / 6], 300 + i + side);
  }
  // Inngangene til gangen: to stolper og en stor stein over.
  for (const side of [-1, 1]) {
    const x = cx + side * 13.1;
    for (const k of [-1, 1]) pile.box([x, RUIN.base + 1.2, cz + k * 1.75], [0.7, 2.5, 0.6], { tint: [0.8, 0.78, 0.68], skew: 0.05, seed: side + k, scale: 0.3 });
    pile.box([x, RUIN.base + 2.75, cz], [0.8, 0.62, 4.6], { tint: [0.86, 0.84, 0.72], skew: 0.05, seed: 9 + side, scale: 0.3 });
    for (let i = 0; i < 8; i++) leaf(green, 'vine', [x + side * 0.42, RUIN.base + 3, cz - 1.4 + i * 0.4], [side * 0.05, -1, 0], 0.9 + 0.8 * roll(i * 3 + side), [0.8, 0.95, 0.5], Math.PI / 2);
  }
  // Taket over gangen, og steinene som er falt ned rundt ruinen.
  for (let i = 0; i < 13; i++) pile.box([cx - 12.2 + i * 2.03, RUIN.base + STORY * 2 - 0.12 - 0.05 * roll(i), cz], [1.98, 0.26, 3.4], { tint: [0.55, 0.54, 0.48], skew: 0.03, seed: i, scale: 0.3 });
  for (const { x, z, size, a, i } of FALLEN) {
    stone(pile, [x, ground.at(x, z) + 0.12, z], size, i * 3.3, [0.8, 0.79, 0.68]);
    for (let k = 0; k < 3; k++) { const b = a + 2 * k; bent(green, k % 2 ? 'monstera' : 'fern', [x + Math.cos(b) * size * 0.9, ground.at(x, z), z + Math.sin(b) * size * 0.8], [Math.cos(b), 1, Math.sin(b)], 0.8, [0.8, 1.02, 0.55], { parts: 2, droop: 1.4 }); }
  }
}

function canopyTown(chunks) {
  for (const [n, d] of DECKS.entries()) planks(chunks.of('wood', d.x0, d.z0), d, n * 3 + 5);
  for (const [n, [x, z, h, r]] of GIANTS.entries()) {
    const [bark, green, wood] = [chunks.of('bark', x, z), chunks.of('leaf', x, z), chunks.of('wood', x, z)];
    trunk(bark, x, z, r, ground.at(x, z) - 0.5, GIANT, n * 11 + 3, { sides: 14 });
    // Røttene, så høye at de ser ut som vegger nær stammen.
    for (const [a, b, thick] of giantRoots(GIANTS[n], n)) bark.rod(a, b, thick, [0.92, 0.88, 0.8], 7);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bark.rod([x + a * r * 0.6, h - 1.4 - r, z + b * r * 0.6], [x + a * 3.5, h - 0.2, z + b * 3.5], 0.16, [0.9, 0.85, 0.76], 7);
    for (const s of [-3.9, 3.9]) { wood.box([x + s, h - 0.22, z], [0.2, 0.24, 8], { tint: [0.45, 0.36, 0.28] }); wood.box([x, h - 0.22, z + s], [8, 0.24, 0.2], { tint: [0.45, 0.36, 0.28] }); }
    // Greiner og løv over dekket, og et tykt tak øverst.
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * 6.28 + n;
      const y = Math.max(h + 6.5, 22) + 7 * roll(n * 5 + k);
      const far = 3 + 2.6 * roll(k + n * 3);
      bark.rod([x, y - 2, z], [x + Math.cos(a) * far, y, z + Math.sin(a) * far], 0.2, [0.9, 0.86, 0.78], 6);
      bush(green, [x + Math.cos(a) * far, y, z + Math.sin(a) * far], 3.8, 15, n * 60 + k * 11, 0.95);
    }
    for (let k = 0; k < 10; k++) { // løv under kanten, så du ser hvor høyt det er
      const a = (k / 10) * 6.28;
      bush(green, [x + Math.cos(a) * 3.7, h - 0.8 - roll(n + k), z + Math.sin(a) * 3.7], 1.1, 5, n * 90 + k * 7, 0.8);
    }
    // Rekkverk i hjørnene. Midt på sidene er det åpent, der broene og lianene er.
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [px, pz] = [x + a * 3.85, z + b * 3.85];
      const near = [[px - a * 1.6, pz], [px, pz - b * 1.6]];
      if (!DECKS.some((q) => px - a * 0.3 > q.x0 && px - a * 0.3 < q.x1 && pz - b * 0.3 > q.z0 && pz - b * 0.3 < q.z1 && q.giant === n)) continue;
      bark.rod([px, h - 0.3, pz], [px, h + 0.95, pz], 0.07, [0.85, 0.75, 0.6], 7);
      for (const [qx, qz] of near) {
        if (BRIDGES.some((q) => qx > q.x0 - 0.5 && qx < q.x1 + 0.5 && qz > q.z0 - 0.5 && qz < q.z1 + 0.5)) continue;
        bark.rod([qx, h - 0.3, qz], [qx, h + 0.8, qz], 0.055, [0.85, 0.75, 0.6], 6);
        for (const y of [0.4, 0.75]) rope(wood, [px, h + y, pz], [qx, h + y - 0.05, qz], 0.08, 0.02, 4);
      }
    }
  }
  // Hylla der stokken ender, med to stag inn til stammen.
  const { x0, z0, z1, h0 } = LEDGE;
  planks(chunks.of('wood', 104, 72), LEDGE, 77);
  for (const z of [z0 + 0.3, z1 - 0.3]) chunks.of('bark', 104, 72).rod([103.4, h0 - 2, 72], [x0 + 0.3, h0 - 0.2, z], 0.13, [0.9, 0.85, 0.76], 6);
  for (const [n, b] of BRIDGES.entries()) {
    const [cx, cz] = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
    const wood = chunks.of('wood', cx, cz);
    planks(wood, b, n * 17 + 80, { board: 0.36, thick: 0.07 });
    for (const s of [0, 1]) {
      const a = b.along === 'x' ? [b.x0, b.h0, s ? b.z1 : b.z0] : [s ? b.x1 : b.x0, b.h0, b.z0];
      const c = b.along === 'x' ? [b.x1, b.h1, s ? b.z1 : b.z0] : [s ? b.x1 : b.x0, b.h1, b.z1];
      for (const y of [0.42, 0.82]) rope(wood, [a[0], a[1] + y, a[2]], [c[0], c[1] + y, c[2]], 0.12, 0.022, 9);
      for (let i = 0; i <= 5; i++) { const t = i / 5; const p = a.map((k, j) => k + (c[j] - k) * t); wood.rod([p[0], p[1] - 0.05, p[2]], [p[0], p[1] + 0.84 - 0.45 * t * (1 - t), p[2]], i % 5 ? 0.014 : 0.06, [1.1, 0.9, 0.65], 5); }
      // Tauet er surret rundt stolpene, og endene er frynset.
      for (const p of [a, c]) for (const y of [0.42, 0.82]) {
        for (let k = 0; k < 3; k++) wood.rod([p[0], p[1] + y - 0.05 + k * 0.034, p[2]], [p[0], p[1] + y - 0.02 + k * 0.034, p[2]], 0.076 + 0.006 * (k % 2), [1.5, 1.2, 0.8], 7);
        for (let k = 0; k < 4; k++) wood.rod([p[0] + 0.07 * (s ? 1 : -1), p[1] + y - 0.03, p[2]], [p[0] + (0.1 + 0.04 * k) * (s ? 1 : -1), p[1] + y - 0.17 - 0.05 * roll(k + n), p[2] + 0.035 * (k - 1.5)], 0.007, [1.7, 1.4, 0.95], 3);
      }
    }
  }
  for (const [n, p] of LOGS.entries()) {
    const long = Math.hypot(p.x1 - p.x0, p.h1 - p.h0);
    const [cx, cz] = [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2];
    const r = (p.z1 - p.z0) / 2 + 0.12;
    const g = new THREE.CylinderGeometry(r, r * 1.12, long + 0.6, 14, 7).rotateZ(-Math.PI / 2);
    const at = g.attributes.position;
    for (let i = 0; i < at.count; i++) { const a = Math.atan2(at.getY(i), at.getZ(i)); const k = 1 + 0.05 * Math.sin(a * 5 + at.getX(i)); at.setXYZ(i, at.getX(i), Math.min(at.getY(i) * k, r * 0.9), at.getZ(i) * k); }
    g.computeVertexNormals();
    chunks.of('bark', cx, cz).add(g, new THREE.Matrix4().makeRotationZ(Math.atan2(p.h1 - p.h0, p.x1 - p.x0)).setPosition(cx, (p.h0 + p.h1) / 2 - r * 0.9, cz), [1.05, 1, 0.9], 0.3);
    for (let i = 0; i < 9; i++) bush(chunks.of('leaf', cx, cz), [p.x0 + ((p.x1 - p.x0) * (i + 0.6)) / 9.4, p.h0 + ((p.h1 - p.h0) * (i + 0.6)) / 9.4 - 0.45, i % 2 ? p.z1 + 0.15 : p.z0 - 0.15], 0.55, 5, n * 90 + i * 13);
  }
}

function forest(chunks, palmBark, fronds, gone) {
  for (const t of TREES) {
    if (gone(t)) continue;
    const y = ground.at(t.x, t.z);
    const [bark, green] = [chunks.of('bark', t.x, t.z), chunks.of('leaf', t.x, t.z)];
    trunk(bark, t.x, t.z, t.r, y - 0.4, y + t.tall - 0.9, t.seed, { sides: t.ring ? 6 : 9 });
    const crowns = t.ring ? 4 : 5;
    const tone = t.ring ? 0.7 : 0.95;
    const hue = roll(t.seed + 31);
    const tint = crown(t.seed, [0.78 + 0.35 * hue, 1.05, 0.5 + 0.15 * (1 - hue)]);
    for (let k = 0; k < crowns; k++) {
      const a = (k / crowns) * 6.28 + t.seed;
      const old = t.tall - (t.up ?? 0);
      const h = y + (t.ring ? t.tall * (0.35 + 0.6 * (k / crowns)) : (t.up ?? 0) + old * (0.62 + 0.36 * roll(t.seed + k * 3)));
      const far = t.r + 0.8 + 2.2 * roll(t.seed * 3 + k);
      if (!t.ring) bark.rod([t.x, h - 1.8, t.z], [t.x + Math.cos(a) * far, h, t.z + Math.sin(a) * far], 0.05 + t.r * 0.16, [0.9, 0.86, 0.78], 5);
      bush(green, [t.x + Math.cos(a) * far, h, t.z + Math.sin(a) * far], t.ring ? 4.2 : 3.3, t.ring ? 10 : 13, t.seed * 40 + k * 11, tone, tint);
    }
    bush(green, [t.x, y + t.tall - 0.4, t.z], t.ring ? 4 : 3.4, t.ring ? 13 : 15, t.seed * 40 + 99, tone * 1.05, tint);
    if (t.ring) bush(green, [t.x, y + 0.7, t.z], 2.4, 7, t.seed * 7 + 3, 0.55);
    else if (roll(t.seed + 8) > 0.55) for (let i = 0; i < 3; i++) { const a = roll(t.seed + i) * 6.28; leaf(green, 'vine', [t.x + Math.cos(a) * (t.r + 0.1), y + 5 + 3 * roll(i + t.seed), t.z + Math.sin(a) * (t.r + 0.1)], [0.03, -1, 0.02], 3.4, [0.8, 0.95, 0.5], a); }
  }
  // Planter som har slått rot oppe på stammene, og lianer som henger ned fra kronene.
  for (const [n, t] of [...TREES.filter((q) => !q.ring), ...GIANTS.map(([x, z, h, r], i) => ({ x, z, r: r * 1.05, tall: 31, seed: i * 17 + 900, over: h }))].entries()) {
    if (gone(t)) continue;
    const y = ground.at(t.x, t.z);
    const green = chunks.of('leaf', t.x, t.z);
    if (roll(t.seed * 1.9) < 0.6) for (let c = 0; c < (t.over ? 3 : 1); c++) {
      const [a, up] = [roll(t.seed * 3.7 + c * 5) * 6.28, 2.6 + 5 * roll(t.seed * 2.3 + c * 3)];
      if (t.over && Math.abs(up - t.over) < 1.8) continue;
      for (let i = 0; i < 6; i++) {
        const b = a + (i / 5 - 0.5) * 2.4;
        const out = t.r * (1 + 0.5 * Math.max(0, 1 - up / 9) ** 3);
        bent(green, n % 3 ? 'fern' : 'monstera', [t.x + Math.cos(a) * out * 0.95, y + up, t.z + Math.sin(a) * out * 0.95], [Math.cos(b), 0.5 + 0.5 * (i % 2), Math.sin(b)], 0.75 + 0.5 * roll(i + t.seed), [0.9, 1.05, 0.65], { parts: 2, droop: 1.6 });
      }
    }
    for (let i = 0; i < (t.over ? 7 : 3); i++) {
      const a = roll(t.seed * 5.1 + i * 2.7) * 6.28;
      const far = t.r + 1 + 2.2 * roll(t.seed + i * 4.1);
      const [x, z] = [t.x + Math.cos(a) * far, t.z + Math.sin(a) * far];
      if (toPath(x, z) < 1.6) continue;
      const [top, long] = [y + (t.over ? 22 : (t.up ?? 0) + (t.tall - (t.up ?? 0)) * 0.62), 1.3 + 0.6 * roll(t.seed + i * 8.3)];
      for (let k = 0; k < 2 + 4 * roll(t.seed * 2 + i * 6.1); k++) leaf(green, 'vine', [x, top - k * long * 0.95, z], [0.02, -1, 0.02], long, [0.8, 0.95, 0.5], a + k * 0.7);
    }
  }
  // En tett hekk der åsen begynner, så du ikke ser bar jord mellom stammene ytterst.
  const round = 2 * (WIDE + LONG);
  for (let i = 0; i < round / 3.4; i++) {
    const t = (i + 0.7 * roll(i)) * 3.4;
    const off = 5.5 + 3.5 * roll(i * 2.7);
    const [x, z] = t < WIDE ? [t, off] : t < WIDE + LONG ? [WIDE - off, t - WIDE] : t < 2 * WIDE + LONG ? [t - WIDE - LONG, LONG - off] : [off, t - 2 * WIDE - LONG];
    if (z < 14 || toPath(x, z) < 3 || taken(x, z, 1.5)) continue;
    const tall = 1.6 + 1.6 * roll(i * 5.9);
    bush(chunks.of('leaf', x, z), [x, ground.at(x, z) + tall * 0.45, z], tall * 1.25, 9, i * 13 + 7, 0.72 + 0.2 * roll(i * 3), [0.8, 1.02, 0.52]);
  }
  for (const p of PALMS) tuftsOfPalm(palmBark, new THREE.Vector3(p.x, ground.at(p.x, p.z) - 0.15, p.z), p.tall, p.seed, { lean: 0.55, sides: 7, bark: [1.0, 0.86, 0.66], fronds });
  // Trærne på byggeplassen har høye, rette stammer og kroner langt oppe, så det er plass til hytta.
  for (const [n, [i, j, r]] of HOMES.entries()) {
    const [x, z] = [GLADE.x + i * GLADE.tile, GLADE.z + j * GLADE.tile];
    trunk(chunks.of('bark', x, z), x, z, r, GLADE.base - 0.5, 20, n * 7 + 500, { sides: 14 });
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + n; const far = 2.4 + 1.5 * roll(n * 3 + k); chunks.of('bark', x, z).rod([x, 13.5 + k * 0.7, z], [x + Math.cos(a) * far, 15.5 + k * 0.7, z + Math.sin(a) * far], 0.13, [0.9, 0.86, 0.78], 6); bush(chunks.of('leaf', x, z), [x + Math.cos(a) * far, 15.6 + k * 0.7, z + Math.sin(a) * far], 3.3, 13, n * 70 + k * 13 + 700); }
  }
}

// Bål, stokker å sitte på, skilt og flagg i leiren, brygga og flåten.
function camp(chunks, group, race) {
  const wood = chunks.of('wood', CAMP.x, CAMP.z);
  const bark = chunks.of('bark', CAMP.x, CAMP.z);
  const rock = chunks.of('stone', CAMP.x, CAMP.z);
  const base = ground.at(FIRE.x, FIRE.z);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.28; stone(wood.as(ROCK), [FIRE.x + Math.cos(a) * 0.78, base + 0.06, FIRE.z + Math.sin(a) * 0.78], 0.2 + 0.06 * roll(i), i, [1.2, 1.16, 1.08]); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; bark.rod([FIRE.x + Math.cos(a) * 0.52, base + 0.03, FIRE.z + Math.sin(a) * 0.52], [FIRE.x - Math.cos(a) * 0.08, base + 0.52, FIRE.z - Math.sin(a) * 0.08], 0.065, [0.3, 0.26, 0.22], 7); }
  for (const [x, z, a] of SEATS) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const y = ground.at(x, z) + 0.2;
    bark.tube([x - c * 0.95, y, z + s * 0.95], [x + c * 0.95, y, z - s * 0.95], 0.22, [1, 0.95, 0.85], 12);
  }
  const post = (x, z, turn, lines, colour) => {
    const y = ground.at(x, z);
    wood.rod([x, y - 0.2, z], [x, y + 1.32, z], 0.055, [0.6, 0.48, 0.36], 8);
    const board = sign(lines, { wide: 1.15, high: 0.36, tilt: 0.05 * (roll(x + z) - 0.5), ...(colour && { ink: colour }) });
    board.position.set(x + Math.sin(turn) * 0.07, y + 1.12, z + Math.cos(turn) * 0.07);
    board.rotation.y = turn;
    group.add(board);
    boards.push(board);
  };
  // Skiltene står der stiene begynner, vendt mot midten.
  for (const [x, z, name, ink] of [[73.3, 75.4, 'LAGOON', '#9fe8ff'], ...(race ? [[67.4, 86.4, 'TREETOPS', '#d3b8ff']] : []), [68.6, 81, BUILDING ? 'BUILD HERE' : 'VILLAGE', '#ffe08a'], [82.4, 78.8, 'BIG TREES', '#b9f08a'], [81.4, 90, 'MUSHROOMS', '#ffb09a'], [70.4, 90.6, 'RUINS', '#e6dcc0'], [78.6, 90.4, 'TREE RACE', '#ffd257']]) post(x, z, Math.atan2(CAMP.x - x, CAMP.z + 0.6 - z), [name], ink);
  // Flagg mellom stolper rundt plassen.
  const spots = [[69.5, 86.6], [70.8, 77.6], [79.2, 76.6], [83.6, 83.4]]; // på denne siden av rutsjebanen, så snora ikke går gjennom den
  for (const [x, z] of spots) pole(bark, [x, ground.at(x, z) - 0.2, z], [x, ground.at(x, z) + 3.3, z], 0.07, [0.85, 0.75, 0.6], 8);
  for (let k = 0; k + 1 < spots.length; k++) {
    const [[ax, az], [bx, bz]] = [spots[k], spots[k + 1]];
    const at = (t) => [ax + (bx - ax) * t, ground.at(ax, az) + 3.2 - 2.4 * t * (1 - t), az + (bz - az) * t];
    for (let i = 0; i < 12; i++) wood.rod(at(i / 12), at((i + 1) / 12), 0.014, [0.7, 0.6, 0.45], 4);
    for (let i = 1; i < 16; i++) {
      const [p, q, m] = [at((i - 0.3) / 16), at((i + 0.3) / 16), at(i / 16)];
      const c = [[2.2, 0.5, 0.3], [2.3, 1.6, 0.4], [0.5, 1.1, 1.5], [1.9, 1.8, 1.6], [0.7, 1.4, 0.5]][i % 5];
      wood.as(CLOTH).quad(p, q, [m[0], m[1] - 0.34, m[2]], [m[0], m[1] - 0.34, m[2]], c.map((e) => e * 1.35));
    }
  }
  for (const [n, p] of PIER.entries()) {
    const pile = chunks.of('wood', p.x0, p.z0);
    if (p.raft) { for (let i = 0; i < 9; i++) chunks.of('bark', p.x0, p.z0).tube([p.x0, p.h0 - 0.2, p.z0 + 0.24 + i * 0.44], [p.x1, p.h0 - 0.2, p.z0 + 0.24 + i * 0.44], 0.21, [1.1, 1, 0.85], 9); for (const x of [p.x0 + 0.5, p.x1 - 0.5]) pile.box([x, p.h0 + 0.02, (p.z0 + p.z1) / 2], [0.16, 0.06, 4], { tint: [0.8, 0.66, 0.5] }); continue; }
    planks(pile, p, n * 23 + 40);
    for (let z = p.z0 + 0.3; z < p.z1; z += 3) for (const x of [p.x0 + 0.12, p.x1 - 0.12]) pole(pile, [x, ground.at(x, z) - 0.4, z], [x, p.h0 + 0.32, z], 0.1, [0.75, 0.62, 0.48], 8, { top: p.h0 - 0.1 });
  }
  if (race) {
    cosyCamp(wood, bark);
    fort(chunks.of('wood', FORT.x, FORT.z), chunks.of('bark', FORT.x, FORT.z));
  }
  // Hjørnene av byggeplassen er merket med pæler.
  if (!BUILDING) return; // hjørnene på byggeplassen
  const g = GLADE;
  for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5]]) {
    const [x, z] = [g.x + i * g.n * g.tile, g.z + j * g.n * g.tile];
    chunks.of('wood', x, z).rod([x, g.base - 0.2, z], [x, g.base + 0.6, z], 0.06, [1.1, 0.9, 0.66], 8);
    chunks.of('wood', x, z).add(new THREE.SphereGeometry(0.1, 10, 7), new THREE.Matrix4().makeTranslation(x, g.base + 0.64, z), [2.2, 1.5, 0.4], 0.02);
  }
}

// Bakken, med hva som ligger øverst hvert sted.
function floor(material) {
  const { n, rows, step, h } = ground;
  const g = new THREE.BufferGeometry();
  const [position, normal, mixed, index] = [new Float32Array(n * rows * 3), new Float32Array(n * rows * 3), new Float32Array(n * rows * 3), []];
  const high = (i, j) => h[Math.min(rows - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i;
    const [x, z] = [i * step, j * step];
    position.set([x, h[k], z], k * 3);
    const v = new THREE.Vector3(high(i - 1, j) - high(i + 1, j), step * 2, high(i, j - 1) - high(i, j + 1)).normalize();
    normal.set(v.toArray(), k * 3);
    const r = lagoonAt(x, z);
    const shroom = smooth(20, 8, Math.hypot(x - GROVE.x, z - GROVE.z));
    const rim = Math.min(x, z, WIDE - x, LONG - z);
    mixed.set([smooth(1.42, 1.18, r), Math.max(smooth(2.6, 0.7, toPath(x, z)), smooth(6.5, 3.5, Math.hypot(x - CAMP.x, z - CAMP.z + 1)), 0.75 * smooth(17, 14, Math.hypot(x - RUIN.x, z - RUIN.z))), Math.max(0.15, smooth(14, 6, rim), 0.9 * shroom, 0.8 * smooth(96, 104, x) * smooth(104, 96, z))], k * 3);
    if (i && j) index.push(k - n - 1, k - 1, k - n, k - n, k - 1, k);
  }
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('mixed', new THREE.BufferAttribute(mixed, 3));
  g.setIndex(index);
  return new THREE.Mesh(g, material);
}

function water(material) {
  const [nx, nz] = [72, 40];
  const g = new THREE.PlaneGeometry(LAGOON.rx * 2.3, LAGOON.rz * 2.4, nx, nz).rotateX(-Math.PI / 2).translate(LAGOON.x, 0, LAGOON.z);
  const p = g.attributes.position;
  const deep = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { p.setY(i, -0.07); deep[i] = -0.07 - ground.at(p.getX(i), p.getZ(i)); }
  g.setAttribute('deep', new THREE.BufferAttribute(deep, 1));
  // Bort med det som uansett er under land.
  const keep = [];
  for (let i = 0; i < g.index.count; i += 3) { const t = [0, 1, 2].map((k) => g.index.getX(i + k)); if (t.some((k) => deep[k] > -0.3)) keep.push(...t); }
  g.setIndex(keep);
  const mesh = new THREE.Mesh(g, material);
  mesh.renderOrder = 3;
  return mesh;
}

// --- Plantene rundt deg ---

// Et blad som bøyer seg av sin egen vekt. parts er hvor mange ledd det har, og droop hvor mye det henger.
export function bent(pile, kind, from, out, size, tint, { parts = 3, droop = 0.9, twist = 0 } = {}) {
  const [u, v, w, h] = LEAF[kind];
  const e = 0.004;
  const way = new THREE.Vector3(...out).normalize();
  const at = new THREE.Vector3(...from);
  const flat = new THREE.Vector3(way.x, 0, way.z).normalize();
  const side = new THREE.Vector3(0, 1, 0).cross(flat).applyAxisAngle(flat, twist).multiplyScalar((size * w) / h / 2);
  let row = null;
  for (let i = 0; i <= parts; i++) {
    const now = [at.clone().sub(side).toArray(), at.clone().add(side).toArray()];
    const t = v + e + (h - 2 * e) * (i / parts);
    if (row) pile.quad(row[0], row[1], now[1], now[0], tint, [[u + e, row[2]], [u + w - e, row[2]], [u + w - e, t], [u + e, t]]);
    row = [...now, t];
    at.addScaledVector(way, size / parts);
    way.y -= droop / parts;
    way.normalize();
  }
}

// Formene: en bregne med blader i ring, en gresstust, og store blader med en blomst iblant. De er én høye.
function shapesOf() {
  const fern = new Pile();
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; bent(fern, 'fern', [0, 0, 0], [Math.cos(a), 1.15 + 0.6 * (i % 2), Math.sin(a)], 1.05, [0.85, 1, 0.55], { parts: 2, droop: 1.3, twist: 0.3 * (i % 3 - 1) }); }
  const broad = new Pile();
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28 * 2 + 0.4; const big = i % 3 === 2; bent(broad, big ? 'banana' : 'monstera', [Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05], [Math.cos(a) * 0.7, big ? 1.7 : 1.05 + 0.2 * (i % 2), Math.sin(a) * 0.7], big ? 1.25 : 0.8 + 0.12 * (i % 3), [1, 1.05, 0.85], { parts: 3, droop: big ? 1.3 : 1.7, twist: 0.25 * (i % 2) }); }
  const flower = new Pile();
  for (let i = 0; i < 5; i++) { const a = i * 1.26; leaf(flower, i < 2 ? 'flower' : 'fern', [0, 0, 0], [Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35], i < 2 ? 1 : 0.6, i < 2 ? [1.1, 1.05, 1] : [0.8, 1, 0.55], a); }
  const low = new Pile();
  for (let i = 0; i < 4; i++) bush(low, [0, 0.32, 0], 0.62, 3, i * 7, 1);
  return [fern, broad, flower, low].map((p) => { for (let i = 0; i < p.normal.length; i += 3) { const n = new THREE.Vector3(p.normal[i] * 0.4, 1, p.normal[i + 2] * 0.4).normalize(); n.toArray(p.normal, i); } return p.geometry(); });
}

export class Meadow {
  constructor(materials, reach) {
    this.reach = reach;
    this.cells = new Map();
    this.kinds = [];
    this.group = new THREE.Group();
    const most = [620, 260, 90, 260];
    const geometries = shapesOf();
    for (const [k, base] of geometries.entries()) {
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index;
      for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
      for (const name of ['place', 'other']) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(most[k] * 4), 4).setUsage(THREE.DynamicDrawUsage));
      g.instanceCount = 0;
      const mesh = new THREE.Mesh(g, materials[k]);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.kinds.push({ mesh, most: most[k] });
    }
    const hard = (x, z) => PIECES.some((p) => p.solid && x > p.x0 - 0.3 && x < p.x1 + 0.3 && z > p.z0 - 0.3 && z < p.z1 + 0.3);
    // Hver plante holder avstand til de andre etter hvor stor den er, og de som liker seg sammen, står i flokker: bregner ved røttene,
    // store blader der det er skygge, og blomster i lysningene. Da ser ingen steder ut som en kopi av et annet.
    const nest = new Map();
    const crowded = (x, z, far) => {
      const [a, b] = [Math.floor(x / 2), Math.floor(z / 2)];
      for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) for (const p of nest.get(j * 100 + i) ?? []) if (Math.hypot(p.x - x, p.z - z) < (far + p.far) / 2) return true;
      const key = b * 100 + a;
      if (!nest.has(key)) nest.set(key, []);
      nest.get(key).push({ x, z, far });
      return false;
    };
    const stems = new Map();
    for (const t of TREES) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const key = (Math.floor(t.z / 4) + j) * 100 + Math.floor(t.x / 4) + i; stems.set(key, [...stems.get(key) ?? [], t]); }
    const flock = (x, z, n) => 0.5 + 0.25 * Math.sin(x * 0.31 + n * 2.1 + 1.4 * Math.sin(z * 0.17 + n)) + 0.25 * Math.sin(z * 0.37 - n * 1.3 + 1.2 * Math.sin(x * 0.21));
    for (let i = 0; i < 15000; i++) {
      const [x, z] = [3 + (WIDE - 6) * roll(i * 1.37 + 9), 3 + (LONG - 6) * roll(i * 2.23 + 5)];
      const y = ground.at(x, z);
      const path = toPath(x, z);
      if (y < 0.35 || path < 1.3 || crafts(x, z) || hard(x, z) || lagoonAt(x, z) < 1.3 || Math.hypot(x - CAMP.x, z - CAMP.z) < 6.5 || Math.hypot(x - FORT.x - 1, z - FORT.z - 0.7) < FORT.room - 1) continue;
      const glade = x > GLADE.x - 1 && x < GLADE.x + 25 && z > GLADE.z - 1 && z < GLADE.z + 25;
      if (glade && (roll(i + 77) > 0.25 || HUTS.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.2))) continue;
      const root = Math.min(4, ...(stems.get(Math.floor(z / 4) * 100 + Math.floor(x / 4)) ?? []).map((t) => Math.hypot(t.x - x, t.z - z) - t.r));
      if (root < 0.1) continue;
      const lush = 1 - root / 4;
      const likes = [0.5 + 0.5 * lush, 0.75 * flock(x, z, 2) ** 2 + 0.2 * lush, path < 5 ? 0.5 * flock(x, z, 5) ** 3 : 0.1 * flock(x, z, 5) ** 3, 0.7 * flock(x, z, 8) ** 1.5];
      let pick = roll(i * 3.3) * likes.reduce((a, b) => a + b);
      const kind = glade ? 0 : Math.max(0, likes.findIndex((k) => (pick -= k) < 0));
      if (!glade && flock(x, z, 11) + 0.5 * lush < 0.3 * roll(i * 4.7)) continue; // her og der er det åpent
      const size = (glade ? 0.28 : [0.6, 0.95, 0.85, 0.95][kind]) * (0.6 + 0.65 * roll(i * 5.1) + 0.55 * roll(i * 6.7) ** 5) * (path < 3 ? 0.62 : 1 + 0.3 * lush);
      if (!glade && crowded(x, z, size * [1.0, 1.35, 0.8, 1.1][kind])) continue;
      if (chuteAt(x, z, 0.75 + 0.6 * size) < y + 1.1 * size + 0.1) continue; // ingen blader opp gjennom rutsjebanen
      if (trodden(x, z, 0.55 * size)) continue; // ikke der noen bor eller går
      const key = `${Math.floor(x / 8)} ${Math.floor(z / 8)}`;
      if (!this.cells.has(key)) this.cells.set(key, []);
      this.cells.get(key).push({ kind, x, y: y - 0.04, z, size, turn: roll(i) * 6.28, hue: 0.5 * flock(x, z, 3) + 0.5 * roll(i * 2.9), tone: 0.7 + 0.5 * roll(i * 7.7), tall: 0.8 + 0.4 * roll(i * 9.1) });
    }
  }

  // Bytter ut plantene når du har gått et stykke eller snudd deg.
  update(head, eye) {
    this.around ??= new Around(this.kinds.map((k) => k.mesh), (at) => this.pick(at), (kind, i, p) => {
      const { place, other } = this.kinds[kind].mesh.geometry.attributes;
      place.setXYZW(i, p.x, p.y, p.z, p.size);
      other.setXYZW(i, p.turn, p.tone, p.tall, p.hue);
    });
    this.around.update(head, eye);
  }

  // De nærmeste, og aldri flere enn det er plass til.
  pick(head) {
    const { reach } = this;
    const near = [];
    for (let j = Math.floor((head.z - reach) / 8); j <= Math.floor((head.z + reach) / 8); j++) for (let i = Math.floor((head.x - reach) / 8); i <= Math.floor((head.x + reach) / 8); i++) for (const p of this.cells.get(`${i} ${j}`) ?? []) {
      const far = Math.hypot(p.x - head.x, p.z - head.z);
      if (far < reach + 3) near.push([far, p]);
    }
    const count = [0, 0, 0, 0];
    return near.sort((a, b) => a[0] - b[0]).map(([, p]) => p).filter((p) => count[p.kind]++ < this.kinds[p.kind].most);
  }
}

// --- Soppene ---

// Formen på en sopp: hatten først og så stilken. caps er hvor mange av hjørnene som hører til hatten, og sides hvor rund den er.
function mushroom(sides) {
  const fine = sides > 20;
  const few = (points, keep) => (fine ? points : points.filter((_, i) => keep.includes(i))).map(([x, y]) => new THREE.Vector2(x, y));
  const cap = new THREE.LatheGeometry(few([[0.001, 0.0], [0.3, -0.018], [0.58, -0.07], [0.82, -0.17], [0.96, -0.3], [1.0, -0.4], [0.95, -0.44], [0.7, -0.33], [0.4, -0.24], [0.16, -0.22], [0.001, -0.21]], [0, 2, 3, 5, 6, 8, 10]), sides);
  const stem = new THREE.LatheGeometry(few([[0.34, 0], [0.25, 0.12], [0.19, 0.4], [0.17, 0.75], [0.2, 1]], [0, 2, 4]), fine ? 12 : Math.min(8, sides));
  const both = new Pile();
  both.add(cap, new THREE.Matrix4(), [1, 1, 1]);
  const caps = both.position.length / 3;
  both.add(stem, new THREE.Matrix4(), [1, 1, 1]);
  const base = both.geometry();
  // LatheGeometry går fra midten og ut, så framsiden er på innsiden. Den snus.
  for (let i = 0; i < base.index.count; i += 3) { const a = base.index.getX(i); base.index.setX(i, base.index.getX(i + 1)); base.index.setX(i + 1, a); }
  base.computeVertexNormals();
  return { base, caps };
}

export class Mushrooms {
  // list er soppene: x, z, bredden på hatten og hvor høyt over bakken den er. tiny er hvor mange små det står rundt dem, around kula de er inni, og sides hvor runde de er.
  constructor(list = MUSHROOMS, tiny = 90, around = new THREE.Sphere(new THREE.Vector3(GROVE.x, 3, GROVE.z), 24), sides = 24) {
    const { base, caps } = mushroom(sides);
    // Små sopper i klynger rundt de store. De er bare til å se på, og så små at en enklere form holder.
    const small = [];
    for (let i = 0; i < tiny; i++) {
      const [bx, bz, br] = list[i % list.length];
      const a = roll(i * 3.1) * 6.28;
      const r = br * 0.5 + 1.6 * roll(i * 5.7) + 0.35;
      const [x, z] = [bx + Math.cos(a) * r, bz + Math.sin(a) * r];
      small.push([x, z, 0.09 + 0.16 * roll(i * 7), 0.16 + 0.3 * roll(i * 9)]);
    }
    const material = fungus();
    // first er hvor i rekka de begynner, så hver sopp får sin egen farge.
    const crowd = (some, first, shape) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = shape.base.index;
      g.setAttribute('position', shape.base.attributes.position);
      g.setAttribute('normal', shape.base.attributes.normal);
      g.setAttribute('cap', new THREE.Float32BufferAttribute(Array.from({ length: shape.base.attributes.position.count }, (_, i) => (i < shape.caps ? 1 : 0)), 1));
      g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(some.flatMap(([x, z, r]) => [x, ground.at(x, z) - 0.04, z, r])), 4));
      g.setAttribute('shape', new THREE.InstancedBufferAttribute(new Float32Array(some.flatMap(([, , , h], n) => { const i = first + n; return [h + 0.04, roll(i * 3 + 1), [0.1, 0.5, 0.9][Math.floor(3 * roll(i * 7 + 2))], -99]; })), 4));
      g.instanceCount = some.length;
      g.boundingSphere = around;
      return new THREE.Mesh(g, material);
    };
    this.mesh = crowd(list, 0, { base, caps });
    this.shape = this.mesh.geometry.attributes.shape;
    if (tiny) this.mesh.add(crowd(small, list.length, mushroom(10)));
    this.shade = new THREE.InstancedMesh(base, new THREE.MeshBasicMaterial(), list.length);
    list.forEach(([x, z, r, h], i) => this.shade.setMatrixAt(i, new THREE.Matrix4().makeScale(r, r, r).setPosition(x, ground.at(x, z) + h, z)));
  }

  hit(i, time) { this.shape.setW(i, time); this.shape.needsUpdate = true; }
}

// --- Alt sammen ---

export async function build(bane, renderer) {
  survey();
  field.mow(); // stiene er som i jungelen igjen
  const [leaves, bark, plank, brick, grass, litter, sand, palm, cliff, beasts] = await Promise.all([
    picture('jungel-blader-2', { repeat: false, renderer }), picture('bark', { renderer, along: 4 }), picture('hus-gulv', { renderer, along: 4 }), picture('stein-vegg', { renderer, along: 4 }),
    picture('eng-gress', { renderer, along: 4 }), picture('jungel-bunn', { renderer, along: 4 }), picture('sand', { renderer, along: 4 }), picture('palme', { repeat: false, renderer }), picture('fjell', { renderer, along: 4 }), loadBeasts(), loadFoam(renderer),
  ]);
  // Alt på bakken ligger i group, så det kan skjules når du er oppe på toppen. all er begge deler.
  const all = new THREE.Group();
  const group = new THREE.Group();
  const mats = {
    bark: rich(grit(bark, { pale: 0.25, bright: 3.2, side: THREE.FrontSide }), { relief: 0.05, worn: 0.4, more: jungly({ creep: 0.2, cap: 0.6 }) }),
    wood: rich(grit(plank, { pale: 0.5, bright: 2.3 }), { relief: 0.022, worn: 0.35, more: jungly({ creep: 0.05, sparse: 0.09, boards: true }), kinds: true }),
    stone: rich(grit(brick, { pale: 0.75, bright: 1.25, side: THREE.FrontSide }), { relief: 0.02, worn: 0.45, more: jungly({ creep: 0.16, cap: 0.8, sparse: 0.03 }) }),
    leaf: leafy(leaves, { bright: 1.6, more: leafier }),
  };
  mats.rock = rich(grit(cliff, { pale: 0.25, bright: 1.35, side: THREE.FrontSide }), { relief: 0.12, worn: 0.35, more: jungly({ creep: 0.12, cap: 0.9, wet: true }) });
  if (RICH) mats.root = rich(grit(bark, { pale: 0.25, bright: 3.6, side: THREE.FrontSide }), { relief: 0.05, worn: 0.6, more: jungly({ creep: 0.02, sparse: 0.07 }) });
  const chunks = new Chunks();
  posts.length = boards.length = 0;
  const { of } = chunks;
  chunks.of = function put(kind, x, z) { return of.call(this, kind === 'stone' && !(Math.abs(x - RUIN.x) < 21 && Math.abs(z - RUIN.z) < 21) ? 'rock' : kind, x, z); };
  const [palmBark, fronds] = [new Pile(), new Pile()];
  cliffs(chunks);
  await breathe();
  temple(chunks);
  await breathe();
  canopyTown(chunks);
  await breathe();
  const gone = felled(bane.key);
  forest(chunks, palmBark, fronds, gone);
  await breathe();
  camp(chunks, group, bane.race);
  await breathe();
  for (const [n, s] of ROPES.entries()) {
    const [pile, green] = [chunks.of('bark', s.x, s.z), chunks.of('leaf', s.x, s.z)];
    if (s.rail) {
      const [x, y, z] = s.rail;
      const way = new THREE.Vector3(x - s.x, y - s.y, z - s.z).normalize();
      const [a, b] = [new THREE.Vector3(s.x, s.y + 0.25, s.z).addScaledVector(way, -2), new THREE.Vector3(x, y + 0.2, z).addScaledVector(way, 1.4)];
      pile.rod(a.toArray(), b.toArray(), 0.03, [0.8, 0.75, 0.6], 6);
      for (const p of [a, b]) { const low = Math.max(ground.at(p.x, p.z), ...PIECES.filter((q) => p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1).map((q) => Terrain.heightOf(q, p.x, p.z)).filter((h) => h < p.y)); pole(pile, [p.x, low - 0.3, p.z], [p.x, p.y + 0.25, p.z], 0.13, [0.9, 0.86, 0.78], 8); }
      continue;
    }
    // Greina den henger i, og en stamme i hver ende der det ikke er noe tre fra før.
    const across = s.way[0] ? [0, 1] : [1, 0];
    const e = 5;
    pile.rod([s.x - across[0] * e, s.y + 0.4, s.z - across[1] * e], [s.x + across[0] * e, s.y + 0.1, s.z + across[1] * e], 0.2, [0.95, 0.9, 0.8], 8);
    for (let i = 0; i < 5; i++) { const t = (i / 4 - 0.5) * 2 * e; bush(green, [s.x + across[0] * t, s.y + 0.7 + 0.6 * roll(i + n), s.z + across[1] * t], 1.9, 8, n * 60 + i * 19 + 900); }
    const [x, z] = [s.x - across[0] * e, s.z - across[1] * e];
    if (s.y < 13 && ground.at(x, z) > -0.4) trunk(pile, x, z, 0.3, ground.at(x, z) - 0.4, s.y + 1.6, n + 40, { sides: 8 }), posts.push({ x, z, r: 0.3, top: s.y + 1.6, post: true }, ...skirt(x, z, 0.3, ground.at(x, z) - 0.4, s.y + 1.6).map((t) => ({ ...t, post: true })));
  }
  const ferd = bane.race ? buildFerd(chunks) : null; // soppene langs veiene i trærne
  const town = buildTown(chunks, bane.race);
  await breathe();
  if (RICH) { garlands(chunks, gone); footing(chunks); }
  const meshes = chunks.meshes(mats);
  await breathe();
  const palms = [palmBark.mesh(mats.bark), fronds.mesh(cards(palm, { sway: 1, pale: 0.05, bright: 2.1 }))];
  const mushrooms = new Mushrooms();
  await breathe();
  const course = bane.race ? buildCourse(mats, leaves) : null;
  await breathe();
  const toys = bane.race ? buildToys(mats) : null; // rutsjebanene, husken og alt det andre i lekekart.js
  const swing = bane.race ? buildSwing(mats) : null; // lianene og greinene vest i jungelen
  for (const t of [...bane.all]) if (t.post) bane.plant(t, true); // fra sist det ble bygd
  for (const t of posts) bane.plant(t);
  await breathe();
  // Krystallene i gangen under ruinen og i hulen bak fossen.
  const crystal = new Pile();
  const spike = (x, y, z, tall, lean, turn, tint) => crystal.add(new THREE.CylinderGeometry(0.001, tall * 0.2, tall, 6, 1).toNonIndexed(), new THREE.Matrix4().compose(new THREE.Vector3(x, y + tall * 0.4, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, turn, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)), tint);
  const glows = [...town.glows];
  const cluster = (x, y, z, tint, seed, many = 6) => { for (let i = 0; i < many; i++) spike(x + 0.35 * (roll(seed + i) - 0.5), y - 0.08, z + 0.35 * (roll(seed + i * 3) - 0.5), 0.35 + 0.65 * roll(seed + i * 5), 0.5 * roll(seed + i * 7), i * 1.3 + seed, tint); glows.push({ at: [x, y + 0.6, z], tint: tint.map((c) => c * 0.8), reach: 6, flame: 0, always: true }); };
  for (const [x, s, tint] of [[29, 1, [0.25, 1.5, 1.7]], [36, -1, [1.4, 0.4, 1.7]], [43, 1, [0.25, 1.5, 1.7]]]) cluster(x, RUIN.base, RUIN.z + s * 1.2, tint, x);
  for (const s of [-1, 1]) glows.push({ at: [RUIN.x + s * 0.8, RUIN.base + STORY * 5 + 1.6, RUIN.z - 0.6], tint: [1.5, 0.95, 0.3], reach: 7, flame: 0, always: true }); // lyset fra øynene
  cluster(70.7, 0.42, 12.2, [0.3, 1.7, 1.1], 3);
  cluster(75.4, 0.42, 12.4, [0.3, 1.2, 1.9], 8);
  const gems = crystal.mesh(gem());
  await breathe();
  // Fossen kommer ut over kanten og lander i lagunen.
  const [falls, haze] = [cascade(), spray()];
  const sea = water(lagoon(FOAM.uFoam.value));
  const king = idol(beasts, { at: [RUIN.x, RUIN.base + STORY * 5 + 1.5, RUIN.z + 1.7], size: 1.9, kind: 'stein', turn: Math.PI, bright: 1.7 });
  bane.plant({ x: RUIN.x, z: RUIN.z + 1.55, r: 1.75, top: RUIN.base + STORY * 5 + 3.4, low: RUIN.base + STORY * 5, post: true }); // hodet er massivt
  const reach = 23;
  const meadow = new Meadow([sprouts(leaves, { reach }), sprouts(leaves, { reach, bright: 1.5 }), sprouts(leaves, { reach, bright: 1.7 }), sprouts(leaves, { reach })], reach);
  const rests = new Rests(); // det som ikke tegnes når du er langt unna
  rests.add(king, RUIN.x, RUIN.z, 48);
  for (const m of meshes) if (/ \d+ \d+$/.test(m.name)) rests.ball(m, m.name.startsWith('rock') ? 44 : 52, 7); // skogen helt i den andre enden er bak alle de andre trærne når du står på bakken
  for (const b of boards) rests.add(b, b.position.x, b.position.z, 30);
  for (const m of [falls, haze]) rests.add(m, FALLS.x, FALLS.z, 66, 7);
  rests.add(mushrooms.mesh, GROVE.x, GROVE.z, 52);
  if (course) for (const m of course.group.children) if (m.geometry && m.frustumCulled) rests.ball(m, 40);
  const thicket = new Thicket(leaves);
  const blades = RICH ? jungleGrass(grass) : null; // ekte gress rundt deg
  const soils = floor(soil({ grass, litter, sand }));
  group.add(...town.meshes, thicket.group, ...(RICH ? parted(soils, 11) : [soils]), ...meshes, ...palms, mushrooms.mesh, ...(course ? [course.group, ferd.mesh] : []), gems, falls, haze, king, meadow.group, sea);
  // Papegøyer på kanter og stolper, og sommerfugler der det er blomster.
  const perches = [...GIANTS.flatMap(([x, z, h]) => [[x - 3.8, h + 0.02, z - 1.2], [x + 3.8, h + 0.02, z + 1.4]]), [80.1, 0.82, 44.3], [82.3, 0.82, 56.3], [40, 11, 30], [57, 9, 17.5], [88, 9, 17], [RUIN.x - 3, RUIN.base + STORY * 5, RUIN.z - 3], [RUIN.x + 7.6, RUIN.base + STORY * 3, RUIN.z + 7.4], [73.4, 1.55, 80], [44, 5.2, 46.6]];
  const parrots = new Parrots(beasts, perches, 9, { seen: 30 });
  await breathe();
  const flutter = butterflies([[72, 70], [64, 76], [46, 80], [40, 58], [86, 78], [90, 98], [60, 100], [100, 62], [66, 62], [84, 92], [30, 92], [104, 106]].map(([x, z]) => [x, ground.at(x, z), z]), 3);
  const flies = fireflies();
  const eyes = watchers(TREES.filter((t) => !t.ring).slice(0, 70).map((t, i) => { const a = roll(i * 3) * 6.28; const [x, z] = [t.x + Math.cos(a) * (t.r + 0.5), t.z + Math.sin(a) * (t.r + 0.5)]; return [x, ground.at(x, z) + (i % 4 ? 0.35 + 0.4 * roll(i) : 3 + 3 * roll(i)), z, roll(i * 5 + 1)]; }));
  const rays = shafts([[66, 20.5], [79, 21.5], [72, 58], [76, 84], [66, 74], [50, 78], [90, 84], [62, 100], [44, 100], [108, 100], [112, 82], [128, 84], [98, 66], [34, 90], [88, 110]].map(([x, z], i) => ({ at: [x, ground.at(x, z), z], wide: 1.6 + 2.2 * roll(i * 3), long: 26 })), SUN, [1, 0.86, 0.56], 0.13);
  const pollen = falling(160, { speed: 0.1, wide: 16, size: 0.02, tint: [1, 0.9, 0.6], alpha: 0.7, wind: [0.9, 0.3] });
  const sky = heavens(MOON);
  await breathe();
  const extra = RICH ? [blades.mesh, shafts(beams(), SUN, [1, 0.8, 0.44], 0.16, 4)] : []; // det ekstra til Quest 3
  if (extra.length) group.add(...extra);
  group.add(parrots.group, flutter, flies, eyes, rays, pollen, sky);

  const casters = meshes.map((m) => ({ geometry: m.geometry, ...(m.name.startsWith('leaf') && { map: leaves }) }));
  if (course) casters.push(...course.casters, ...toys.casters, ...swing.casters.slice(0, 2), { geometry: swing.casters[2].geometry, map: leaves });
  casters.push({ geometry: palms[0].geometry }, { geometry: palms[1].geometry, map: palm });
  const middle = new THREE.Vector3(WIDE / 2, 4, LONG / 2);
  const shades = { sun: new Shade(renderer, casters, middle, SUN, 92), moon: null };
  shades.sun.scene.add(mushrooms.shade);
  if (course) shades.sun.scene.add(course.caps.shade, ferd.shade);
  const bits = new Bits([[0.14, 0.3, 0.05], [0.24, 0.36, 0.06], [0.5, 0.34, 0.07]], { size: 0.055 });
  all.add(group, bits.mesh);
  const reflection = new Reflection(renderer, group, [...extra, sea, haze, meadow.group, thicket.group, flutter, flies, eyes, rays, pollen, parrots.group]);
  const top = bane.race ? await buildTop(renderer, { mats, leaves, beasts }) : null;
  if (top) { group.add(top.below); all.add(top.group, top.always, toys.group, swing.group); }
  bane.shed = (at, many, wide) => bits.burst(at, many, 0.7, wide);
  const grabbed = (at, sling, hard) => {
    const { game } = bane;
    bits.burst(at, 7, 0.8);
    bits.burst({ x: game.head.x, y: Math.min(sling.top.y, game.head.y + 2.2), z: game.head.z }, 9 + Math.round(6 * hard), 0.7, 1);
    game.sound?.from('blader', at.toArray(), { level: 0.35, rate: 0.9 + 0.2 * Math.random(), reach: 2 });
  };
  bane.vines = { grabbed, leafy: 1, lands: bane.race ? PIECES.filter((p) => p.h0 === p.h1 && p.h0 > 2 && ['dekk', 'gren', 'ruin', 'klippe'].includes(p.kind)) : null, rope: grit(bark, { pale: 0.1, bright: 4.6 }), grip: { geometry: curl(), material: gritMany(bark, { pale: 0.1, bright: 4.6 }) } };
  // Det villdag.js trenger for å bytte lys, og hytte.js for å bygge i de samme stoffene.
  Object.assign(bane, { rests, scenery: { blades, extra, top, reflection, below: group, course, ferd, toys, swing, mats, leaves, plank, bark, meadow, thicket, mushrooms, parrots, flies, eyes, sky, rays, pollen, flutter, king, glows, shades, casters, middle, renderer } });
  let shade = shades.sun;
  bane.shine = (which) => { // bytter mellom sola og månen
    if (which === 'moon' && !shades.moon) { shades.moon = new Shade(renderer, [], middle, MOON, 92); shades.moon.scene = shades.sun.scene; }
    shade = shades[which];
    shade.use();
    reflection.again();
  };
  bane.reshade = () => { for (const s of [shades.sun, shades.moon]) if (s) s.drawn = false; shade.use(); };
  bane.castToo = (object) => { shades.sun.scene.add(object); }; // månen bruker de samme tingene
  group.add(skyDome(shared.uNoise)); // toppen har sin egen himmel
  const world = await finish(bane, renderer, all, { sky: false, mood: 'jungeldag', fog: [0.4, 0.42, 0.34], dispose: () => { shades.sun.dispose(); shades.moon?.dispose(); top?.dispose(); reflection.dispose(); }, update: (delta, head) => {
    if (bane.aloft) return;
    for (const m of extra) m.visible = shared.uRich.value > 0;
    if (extra.length) { // strålene svinner når sola går ned, og når brillene får det for tungt
      const [beam, strong] = [extra.at(-1), shared.uRich.value * Math.min(1, air.uSunny.value.x / 2.5)];
      if (shared.uRich.value) blades.update(head, bane.game?.camera);
      beam.visible &&= rays.visible && strong > 0.05;
      beam.material.uniforms.uTint.value.set(1, 0.8, 0.44).multiplyScalar(strong);
    }
    meadow.update(head, bane.game?.camera);
    thicket.update(head, bane.game?.camera);
    rests.update(head);
    // Steinhodet på tempelet våkner når du kommer, og puster rolig i lyset.
    const wakes = smooth(19, 7, Math.hypot(head.x - RUIN.x, head.z - RUIN.z + 2));
    king.material.uniforms.uAwake.value = 0.35 + wakes * (0.75 + 0.25 * Math.sin(air.uTime.value * 1.1));
    if (Math.hypot(head.x - LAGOON.x, head.z - LAGOON.z) < 75) reflection.update(delta);
    if (bane.game) parrots.update(delta, bane.game);
    bane.tick?.(delta, head);
  } });
  const { use } = world;
  world.use = () => { use.call(world); shade.use(); bane.relight?.(); };
  return world;
}
