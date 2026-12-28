// Kjøkkenet: en hemmelig verden der du er bitte liten. Du står på et kjøkkenbord som er stort som et torg, og det er ti meter ned til gulvet.
// Portalen står i det minste av de skeive husene. Du slenger deg i teposer, brødristeren skyter deg opp til hylla, og eggeplommen er en trampolin.
import * as THREE from 'three';
import * as look from './flater.js';
import { Height, Secret, finish, fling, sign } from './hemmelig.js';
import { MOODS, Pile, falling, grit, gritMany, picture } from './ruinlys.js';
import { Shade, rich, shafts } from './dagslys.js';
import { Bits } from './dyr.js';
import { painted } from './maling.js';
import { rounded } from './treklosser.js';
import { rollB as roll } from './smaatt.js';

const [WIDE, LONG] = [60, 62];
const START = { x: 15, y: 24, turn: 0 };

// Morgensol inn gjennom det store vinduet i vest.
MOODS.kjokken = { low: [0.5, 0.42, 0.32], glow: [1, 0.86, 0.62], high: [0.4, 0.34, 0.27], sun: [2.1, 1.65, 1.05], soft: [0.5, 0.45, 0.4], way: [-0.74, 0.55, 0.38], thick: 0.0018 };

const [TABLE, BENCH, SHELF, WATER] = [10, 12.5, 21.5, 10.3]; // høyden på bordet, benken, hylla og vannet i vasken
// Alt du kan stå på: x0, x1, z0, z1, toppen, hvor tykt det er, og hva det er.
const PLACES = [
  [19, 43, 36, 56, TABLE, 0.9, 'bord'],
  [23.9, 29.1, 41.4, 46.6, TABLE + 0.3, 0.3, 'fat'],
  [25, 28, 42.4, 45.4, 11, 0.7, 'kjeks'], [25.3, 28.1, 42.7, 45.3, 11.7, 0.7, 'kjeks'], [24.8, 27.6, 42.3, 45, 12.4, 0.7, 'kjeks'],
  [36.6, 38.1, 44.6, 46.1, 11.5, 1.5, 'sukker'], [38.2, 39.7, 44.2, 45.7, 11.5, 1.5, 'sukker'], [38.1, 39.6, 42.5, 44, 11.5, 1.5, 'sukker'], [38.2, 39.7, 42.6, 44.1, 13, 1.5, 'sukker'],
  [38.4, 41.8, 38.2, 41.6, 14.6, 4.6, 'eske'],
  [27, 35, 22, 30, 9.4, 0.8, 'krakk'],
  [26, 36, 16, 20.6, 10.4, 0.5, 'skuff'], [32.6, 35, 16.2, 18.4, 11.7, 1.3, 'boks'],
  [5, 24, 4, 16, BENCH, 1, 'benk'], [33, 55, 4, 16, BENCH, 1, 'benk'], [24, 33, 14.4, 16, BENCH, 1, 'benk'], [24, 33, 4, 5.4, BENCH, 1, 'benk'],
  [18, 21.4, 9, 12.4, 13.7, 1.2, 'smor'], [14.4, 17.4, 7.4, 12, 15.1, 2.6, 'brod'],
  [6.6, 13.2, 7.2, 11.4, 16.6, 4.1, 'rister'],
  [8, 35, 4, 7.6, SHELF, 0.5, 'hylle'],
  [43.6, 52.6, 5, 14, BENCH + 0.35, 0.35, 'komfyr'], [44.6, 51.6, 6, 13, 13.6, 0.4, 'panne'],
  [43.4, 52.8, 4, 9, 19.4, 0.6, 'vifte'],
];
const MUG = { x: 22.6, z: 51.6, r: 2.5, rim: 14.2, cocoa: 12.5 };
// Salt og pepper.
const SHAKERS = [[33.6, 53.4], [35.3, 53.9]];
const SPOON = [24.6, 31.4, 51.1, 52.1]; // skjea er en rampe opp til kanten av koppen
// Marshmallowene i kakaoen: midten, bredden, og hvor fort de synker når du står på dem.
const MALLOWS = [[23.7, 51.7, 1.25, 0.35], [21.6, 50.5, 1.2, 0.5], [21.6, 52.9, 1.2, 0.5]];
// Svampen og badeanda i vasken: hvor de er, og hvor langt de driver.
const DUCK = { x: 28.5, z: 9.8, wide: 1.9, far: [2.6, 1.5], top: 11.9 };
// Det som slenger deg opp: midten, høyden og farten.
const TOAST = { x: 9.9, z: 9.3, h: 16.6, way: [0.9, 12.2, -2.3], wait: 1.1 };
const YOLK = { x: 47.6, z: 10.4, r: 1.35, h: 14.1, way: [0, 12, -1.5] };
const HOT = 0.35;        // så langt over kakaoen er øynene dine for nære

const NUGGETS = [
  { at: [21.6, 14.1, 52.9], hint: 'Climb into the mug.\nHop on a marshmallow!' },  // på en marshmallow i koppen
  { at: [26.2, 13.2, 43.6], hint: 'Climb the cookies!' },  // øverst på kjeksen
  { at: [33.6, 22.2, 5.6], hint: 'Use the toaster!\nIt pops us up.', via: (bane, { head }) => (head.y < SHELF ? [TOAST.x, TOAST.h + 0.9, TOAST.z] : null) },   // bak eska på hylla
  { at: [48, 20.1, 6.4], hint: 'Hop on the egg yolk!\nGet up on the hood.', via: (bane, { head }) => (head.y < 19.4 ? [YOLK.x, YOLK.h + 0.9, YOLK.z] : null) },     // oppå kjøkkenvifta
  { at: [28.5, 12.6, 9.8], duck: true, hint: 'Get on the rubber duck!' }, // på ryggen til badeanda
];
const BAGS = [
  { x: 29, y: 17.2, z: 33, long: 7.2, wide: 2.8, way: [0, 1], phase: 0, thick: 0.03 },
  { x: 33.4, y: 17.2, z: 33, long: 7.2, wide: 2.8, way: [0, 1], phase: 2, thick: 0.03 },
  { x: 34.4, y: 25, z: 7, long: 2.5, rail: [38.6, 14.6, 45], thick: 0.03 }, // tørkesnora ned til bordet
];

const flat = ([x0, x1, z0, z1, h, thick, kind]) => ({ x0, x1, z0, z1, h0: h, h1: h, along: 'x', solid: true, thick, kind });

export function map() {
  const { x, z, r, rim } = MUG;
  // Kanten av koppen er rund, så den er satt sammen av små stykker tett i tett.
  const [half, round] = [0.22, 36];
  const mug = Array.from({ length: round }, (_, i) => (i / round) * Math.PI * 2).map((a) => [x + Math.cos(a) * (r - half), z + Math.sin(a) * (r - half)]).map(([a, b]) => flat([a - half, a + half, b - half, b + half, rim, rim - TABLE, 'kopp']));
  const mallows = MALLOWS.map(([mx, mz, w, speed]) => ({ ...flat([mx - w / 2, mx + w / 2, mz - w / 2, mz + w / 2, 13.3, 1, 'myk']), moves: true, rest: 13.3, speed }));
  const duck = { ...flat([0, DUCK.wide, 0, DUCK.wide, DUCK.top, 1.6, 'and']), moves: true };
  const [sx0, sx1, sz0, sz1] = SPOON;
  const bane = new Height({
    name: 'The giant kitchen', key: 'kjokken', wide: WIDE / 2, long: LONG / 2, kill: 2, roof: 31, open: [[4, 4, 56, 60]], start: START,
    pieces: [...PLACES.map(flat), { x0: sx0, x1: sx1, z0: sz0, z1: sz1, h0: rim + 0.1, h1: TABLE + 0.25, along: 'x', solid: false, thick: 0.25 }, ...mug, ...mallows, duck],
    things: [{ type: 'portal', x: 15, y: 27, turn: 0, colour: 'varm', to: 'bum' }, { type: 'portal', x: 19, y: 4, turn: 2, colour: 'varm', to: 'bum' }],
  });
  bane.trunks.push(...SHAKERS.map(([a, b]) => ({ x: a, z: b, r: 0.76, top: TABLE + 3.2, stand: true })));
  Object.assign(bane, { mallows, duck, air: 'kjokken' });
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new Secret(quest, { hello: 'We are tiny!', nuggets: NUGGETS, chest: { at: [33.3, 44.4], turn: -0.45 }, slings: { list: BAGS, ...bane.bags }, tick, setup: (secret) => { bane.clock = () => secret.time; } });
  return bane;
}

function tick({ game, bane, secret, delta, under }) {
  const { head } = game;
  const { time } = secret;
  for (const p of bane.mallows) {
    if (under === p && !p.wet) game.sound.from('plaskstor', [p.x0 + 0.5, p.h0, p.z0 + 0.5], { level: 0.4, rate: 1.5, reach: 3 });
    p.wet = under === p;
    p.h0 = p.h1 = p.wet ? Math.max(MUG.cocoa - 0.3, p.h0 - p.speed * delta) : Math.min(p.rest + 0.05 * Math.sin(time * 1.3 + p.x0 * 3), p.h0 + 0.6 * delta);
  }
  if (Math.hypot(head.x - MUG.x, head.z - MUG.z) < MUG.r - 0.3 && head.y - 0.75 < MUG.cocoa - HOT + 0.1) secret.fall('Hot chocolate!');
  // Anda driver rundt i vasken, og tar deg og nuggeten med.
  const d = bane.duck;
  const [x, z] = [DUCK.x + DUCK.far[0] * Math.sin(time * 0.33), DUCK.z + DUCK.far[1] * Math.sin(time * 0.66)];
  const [dx, dz] = [x - DUCK.wide / 2 - d.x0, z - DUCK.wide / 2 - d.z0];
  if (d.here) { if (under === d) { game.body.position.x += dx; game.body.position.z += dz; } } else d.here = true;
  d.x0 += dx; d.x1 += dx; d.z0 += dz; d.z1 += dz;
  bane.swims = Math.atan2(DUCK.far[0] * 0.33 * Math.cos(time * 0.33), DUCK.far[1] * 0.66 * Math.cos(time * 0.66));
  const on = secret.quest.items.find((i) => i.kind === 'nugget' && i.id === `${bane.key}-4` && !i.taken);
  if (on) secret.quest.move(on, x, NUGGETS[4].at[1], z);
  if (head.x > 24 && head.x < 33 && head.z > 5.4 && head.z < 14.4 && head.y - 0.75 < WATER) { game.sound.from('plaskstor', [head.x, WATER, head.z], { level: 1, reach: 4 }); secret.fall('Splash!'); }
  // Brødristeren: stå på brødet, så spretter det opp.
  bane.boing = Math.max(0, (bane.boing ?? 0) - delta);
  const toasting = !bane.boing && under?.kind === 'rister';
  if (toasting && !bane.warms) game.sound.from('knapp', [TOAST.x, TOAST.h, TOAST.z], { level: 1, rate: 0.7, reach: 4 });
  bane.warms = toasting ? (bane.warms ?? 0) + delta : 0;
  if (bane.warms > TOAST.wait) {
    // Farten peker alltid mot det samme stedet på hylla.
    pop(game, bane, 'toast', [TOAST.x, TOAST.h, TOAST.z], [(TOAST.x + 1.2 - head.x) / 2, TOAST.way[1], (6.2 - head.z) / 2]);
    game.sound.once('ping');
  }
  if (!bane.boing && under?.kind === 'panne' && Math.hypot(head.x - YOLK.x, head.z - YOLK.z) < YOLK.r) pop(game, bane, 'yolk', [YOLK.x, YOLK.h, YOLK.z], [0, YOLK.way[1], (6.8 - head.z) / 2]);
}

function pop(game, bane, what, at, way) {
  bane.boing = 0.8;
  bane.warms = 0;
  bane.sprung = [what, bane.clock?.() ?? 0];
  fling(game, way);
  game.sound.from('spenn', at, { level: 1, rate: what === 'yolk' ? 0.6 : 0.85, reach: 6 });
  game.shudder(0.9, 140);
}

const M = () => new THREE.Matrix4();
const at = (x, y, z) => M().makeTranslation(x, y, z);
const lathe = (points, sides = 36) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);

// Himmel, åser og trær i morgensol, litt uklart.
function outdoors() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 256 });
  const pen = canvas.getContext('2d');
  const sky = pen.createLinearGradient(0, 0, 0, 170);
  for (const [k, c] of [[0, '#8fc4ea'], [0.6, '#d9ecf2'], [1, '#fff0c9']]) sky.addColorStop(k, c);
  pen.fillStyle = sky;
  pen.fillRect(0, 0, 512, 256);
  pen.filter = 'blur(3px)';
  for (let i = 0; i < 26; i++) { pen.fillStyle = 'rgba(255,255,255,.5)'; pen.beginPath(); pen.ellipse(512 * roll(Math.floor(i / 5)) + 26 * (i % 5), 40 + 50 * roll(Math.floor(i / 5) * 3) + 6 * roll(i), 24, 11, 0, 0, 7); pen.fill(); }
  for (const [y, c, k] of [[150, '#a9c79a', 1], [175, '#7fae66', 2], [205, '#5f9648', 3]]) { pen.fillStyle = c; pen.beginPath(); pen.moveTo(0, 256); for (let x = 0; x <= 512; x += 16) pen.lineTo(x, y + 12 * Math.sin(x * 0.012 * k + k) + 5 * Math.sin(x * 0.04 + k)); pen.lineTo(512, 256); pen.fill(); }
  for (let i = 0; i < 46; i++) { const x = 512 * roll(i * 1.7); const y = 168 + 40 * roll(i * 3.1); pen.fillStyle = i % 3 ? '#4d8440' : '#6a9a45'; for (let k = 0; k < 5; k++) { pen.beginPath(); pen.arc(x + 12 * (roll(i + k) - 0.5), y - 12 * roll(i * 5 + k), 8, 0, 7); pen.fill(); } }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

async function build(bane, renderer) {
  const [woodMap, paperMap, floorMap] = await Promise.all([picture('tinghus-tre', { renderer, along: 4 }), picture('tinghus-kjokken', { renderer, along: 4 }), picture('tinghus-fliser', { renderer, along: 4 })]);
  const group = new THREE.Group();
  const [wood, gloss, matt, wall, floor] = [new Pile(), new Pile(), new Pile(), new Pile(), new Pile()];
  const coat = painted();
  const mats = {
    wood: rich(grit(woodMap, { pale: 0, bright: 1.05, wet: 0.25 }), { relief: 0.03, worn: 0.12 }), gloss: rich(grit(coat, { pale: 0, bright: 1.2, wet: 0.7 }), { relief: 0, worn: 0.03 }), matt: rich(grit(coat, { pale: 0, bright: 1.3 }), { relief: 0.003, worn: 0.07 }),
    wall: rich(grit(paperMap, { pale: 0, bright: 1.0 }), { relief: 0.01, worn: 0.1 }), floor: rich(grit(floorMap, { pale: 0, bright: 0.9, wet: 0.5 }), { relief: 0.02, worn: 0.18 }),
  };
  const [cream, steel, red, mint, white] = [[1, 0.94, 0.8], [0.72, 0.75, 0.78], [0.86, 0.2, 0.14], [0.5, 0.78, 0.68], [1, 0.98, 0.94]];
  const oak = [0.95, 0.72, 0.5];

  // Rommet: rutete gulv, tapet med appelsiner, lister og et vindu mot vest.
  const [X0, X1, Z0, Z1, TOP] = [1.5, 58.5, 3.6, 62, 36];
  floor.quad([X0, 0, Z1], [X1, 0, Z1], [X1, 0, Z0], [X0, 0, Z0], [1, 1, 1], null, 1 / 14);
  const paper = (a, b) => wall.quad([...a.slice(0, 1), 0, a[1]], [b[0], 0, b[1]], [b[0], TOP, b[1]], [a[0], TOP, a[1]], [1, 1, 1], [[0, 0], [Math.hypot(b[0] - a[0], b[1] - a[1]) / 11, 0], [Math.hypot(b[0] - a[0], b[1] - a[1]) / 11, TOP / 11], [0, TOP / 11]]);
  paper([X0, Z0], [X1, Z0]); paper([X1, Z0], [X1, Z1]); paper([X1, Z1], [X0, Z1]);
  // Veggen med vinduet er delt i fire, så sola kommer gjennom hullet.
  const [wz0, wz1, wy0, wy1] = [22, 46, 14, 31];
  const west = (z0, z1, y0, y1) => wall.quad([X0, y0, z1], [X0, y0, z0], [X0, y1, z0], [X0, y1, z1], [1, 1, 1], [[z1 / 11, y0 / 11], [z0 / 11, y0 / 11], [z0 / 11, y1 / 11], [z1 / 11, y1 / 11]]);
  west(Z0, wz0, 0, TOP); west(wz1, Z1, 0, TOP); west(wz0, wz1, 0, wy0); west(wz0, wz1, wy1, TOP);
  for (const [y, z, h, d] of [[wy0, 34, 0.8, 26], [wy1, 34, 0.8, 26], [22.5, wz0, 17.8, 0.8], [22.5, wz1, 17.8, 0.8], [22.5, 34, 17, 0.45], [22.5, 34, 0.45, 24]]) matt.box([X0, y, z], [1.1, h, d], { tint: white });
  matt.box([X0 + 0.8, wy0 - 0.2, 34], [2.6, 0.5, 27], { tint: white });
  for (const [x, z, w, d] of [[30, Z0 + 0.15, 57, 0.4], [X1 - 0.15, 33, 0.4, 59], [X0 + 0.15, 33, 0.4, 59], [30, Z1 - 0.15, 57, 0.4]]) matt.box([x, 1.1, z], [w, 2.2, d], { tint: white });
  matt.quad([X0, TOP, Z0], [X1, TOP, Z0], [X1, TOP, Z1], [X0, TOP, Z1], [0.92, 0.88, 0.8]);
  // Gardinene henger i folder på hver side.
  for (const z of [wz0 - 1.2, wz1 + 1.2]) for (let i = 0; i < 7; i++) matt.add(new THREE.CylinderGeometry(0.42, 0.55, 19, 8), at(X0 + 1.5 + 0.25 * (i % 2), 21.8, z + (i - 3) * 0.62), i % 2 ? [0.95, 0.52, 0.3] : [1, 0.62, 0.36]);
  wood.tube([X0 + 1.6, 31.6, 18], [X0 + 1.6, 31.6, 50], 0.28, oak);

  const slab = (pile, [x0, x1, z0, z1, h, thick], tint, more) => pile.box([(x0 + x1) / 2, h - thick / 2, (z0 + z1) / 2], [x1 - x0, thick, z1 - z0], { tint, scale: 0.09, ...more });
  for (const p of PLACES) {
    const [x0, x1, z0, z1, h, thick, kind] = p;
    const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
    if (kind === 'bord' || kind === 'krakk') {
      slab(wood, p, kind === 'bord' ? [1.1, 0.86, 0.62] : [0.9, 0.5, 0.34]);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) wood.tube([cx + a * (w / 2 - 1), 0, cz + b * (d / 2 - 1)], [cx + a * (w / 2 - 1.2), h - thick, cz + b * (d / 2 - 1.2)], 0.5, kind === 'bord' ? oak : [0.8, 0.44, 0.3], 14, 0.72);
      if (kind === 'bord') for (const s of [-1, 1]) { wood.box([cx, h - 1.6, cz + s * (d / 2 - 1.1)], [w - 2, 1.5, 0.4], { tint: oak, scale: 0.09 }); wood.box([cx + s * (w / 2 - 1.1), h - 1.6, cz], [0.4, 1.5, d - 2], { tint: oak, scale: 0.09 }); }
    }
    if (kind === 'fat') gloss.add(lathe([[0, 0.02], [2.3, 0.02], [2.6, 0.1], [3.5, 0.42], [3.62, 0.36], [2.7, 0], [0, 0]], 48), at(cx, TABLE + 0.02, cz), white);
    if (kind === 'fat') gloss.add(new THREE.TorusGeometry(3.3, 0.07, 6, 48).rotateX(Math.PI / 2), at(cx, TABLE + 0.4, cz), [0.25, 0.42, 0.7]);
    if (kind === 'kjeks') {
      matt.add(lathe([[0, 0.36], [1.35, 0.34], [1.62, 0.12], [1.66, -0.1], [1.5, -0.34], [0, -0.36]], 26), at(cx, h - 0.36, cz), [0.86, 0.58, 0.3]);
      for (let i = 0; i < 11; i++) { const [a, r] = [i * 2.4, 0.3 + 1.1 * roll(i + h)]; gloss.add(new THREE.SphereGeometry(0.17, 8, 6).scale(1, 0.6, 1), at(cx + Math.sin(a) * r, h - 0.02, cz + Math.cos(a) * r), [0.2, 0.09, 0.05]); }
    }
    if (kind === 'sukker') matt.box([cx, h - thick / 2, cz], [w - 0.03, thick - 0.03, d - 0.03], { tint: [1, 1, 1], skew: 0.015, seed: cx });
    if (kind === 'benk') {
      slab(wood, p, [1.2, 1, 0.78]);
      if (d < 6) continue;
      matt.box([cx, (h - 1 + 1.4) / 2, cz - 0.4], [w - 0.4, h - 2.4, d - 0.8], { tint: mint });
      for (let k = 0; k < Math.round(w / 6); k++) { const x = x0 + (k + 0.5) * (w / Math.round(w / 6)); for (const [y, high] of [[9.9, 2.2], [5.1, 6.8]]) { matt.box([x, y, z1 - 0.7], [w / Math.round(w / 6) - 0.7, high, 0.3], { tint: [0.56, 0.84, 0.74] }); gloss.add(new THREE.SphereGeometry(0.3, 14, 10), at(x, y + (high > 3 ? 2.6 : 0), z1 - 0.3), [0.95, 0.75, 0.3]); } }
    }
    if (kind === 'skuff') {
      // Skuffen står åpen, med noe i.
      for (const [a, y, b, sw, sh, sd] of [[cx, h - 1.05, z1 - 0.15, w, 2.1, 0.3], [x0 + 0.15, h - 1.05, cz, 0.3, 2.1, d], [x1 - 0.15, h - 1.05, cz, 0.3, 2.1, d]]) matt.box([a, y, b], [sw, sh, sd], { tint: [0.56, 0.84, 0.74] });
      slab(matt, [x0 + 0.3, x1 - 0.3, z0 - 0.6, z1 - 0.3, h - 0.02, 0.3], [0.95, 0.4, 0.3]);
      for (const s of [-1, 0, 1]) matt.box([cx + s * 2.6, h, cz], [0.5, 0.02, d - 0.5], { tint: white });
      gloss.add(new THREE.SphereGeometry(0.34, 14, 10), at(cx, h - 1, z1 + 0.25), [0.95, 0.75, 0.3]);
    }
    if (kind === 'boks') { slab(gloss, p, [0.3, 0.5, 0.75]); slab(gloss, [x0 - 0.06, x1 + 0.06, z0 - 0.06, z1 + 0.06, h + 0.01, 0.3], [0.9, 0.85, 0.7]); }
    if (kind === 'smor') { slab(gloss, [x0 - 0.4, x1 + 0.4, z0 - 0.4, z1 + 0.4, BENCH + 0.16, 0.16], white); slab(gloss, [x0, x1, z0, z1, h, h - BENCH - 0.16], [1, 0.86, 0.42]); gloss.box([x1 - 0.1, h - 0.1, cz], [0.5, 0.3, d * 0.96], { tint: [1, 0.9, 0.55], turn: M().makeRotationZ(-0.6) }); }
    if (kind === 'brod') {
      for (const [y, k] of [[BENCH + 0.95, 1], [h - 1.02, 1.08]]) matt.add(rounded(w * k, y > 14 ? 2.04 : 1.9, d * k, { round: 0.8 }), at(cx, y, cz), [0.8, 0.5, 0.24]);
      for (let k = 0; k < 4; k++) matt.box([cx, h - 0.02, z0 + 0.9 + k * 0.95], [1.9, 0.06, 0.26], { tint: [1, 0.82, 0.52], turn: M().makeRotationY(0.35) });
    }
    if (kind === 'rister') {
      const body = lathe([[0, 0], [1.9, 0], [2.08, 0.25], [2.1, 3.3], [1.9, 3.9], [1.6, 4.05], [0, 4.05]], 28);
      for (const s of [-1, 1]) gloss.add(body, at(cx + s * 1.2, BENCH + 0.02, cz), red);
      slab(gloss, [cx - 1.2, cx + 1.2, z0, z1, h - 0.14, 3.7], red);
      slab(gloss, [cx - 1.2, cx + 1.2, z0 + 0.45, z1 - 0.45, h - 0.02, 0.2], steel);
      for (const s of [-1, 1]) gloss.box([cx, h - 0.01, cz + s * 0.85], [4.4, 0.03, 0.75], { tint: [0.05, 0.04, 0.04] });
      gloss.box([x1 + 0.05, BENCH + 2.7, cz], [0.5, 0.35, 0.9], { tint: [0.1, 0.1, 0.1] });
      for (let k = 0; k < 3; k++) gloss.add(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 14).rotateX(Math.PI / 2), at(cx - 1.4 + k * 1.4, BENCH + 1, z1 + 0.1), cream);
    }
    if (kind === 'hylle') { slab(wood, p, oak); for (const x of [x0 + 2, cx, x1 - 2]) wood.box([x, h - 1.6, z0 + 1.2], [0.5, 2.4, 1.6], { tint: oak, scale: 0.09 }); }
    if (kind === 'komfyr') { slab(gloss, p, [0.13, 0.13, 0.14]); gloss.box([cx, 6.5, 14.9], [w, 10.4, 1.7], { tint: white }); gloss.box([cx, 6, 15.8], [w - 2, 5, 0.2], { tint: [0.1, 0.09, 0.09] }); gloss.tube([cx - 3, 9.4, 16.2], [cx + 3, 9.4, 16.2], 0.24, steel); for (let k = 0; k < 5; k++) gloss.add(new THREE.CylinderGeometry(0.42, 0.46, 0.5, 16).rotateX(Math.PI / 2), at(x0 + 1.4 + k * 1.55, 11, 16), k === 2 ? red : [0.2, 0.2, 0.2]); }
    if (kind === 'panne') {
      gloss.add(lathe([[0, 0], [3.7, 0], [4.3, 1.1], [4.45, 1.1], [3.85, -0.15], [0, -0.15]], 44), at(cx, h - 0.4 + 0.16, cz), [0.16, 0.15, 0.16]);
      gloss.tube([cx - 4.1, h + 0.4, cz + 1.2], [cx - 9.6, h + 1.3, cz + 3], 0.36, [0.12, 0.1, 0.1], 14, 0.44);
      // Speilegget.
      const egg = new THREE.CylinderGeometry(1, 1.05, 0.12, 40);
      const p2 = egg.attributes.position;
      for (let i = 0; i < p2.count; i++) { const a = Math.atan2(p2.getX(i), p2.getZ(i)); const k = Math.hypot(p2.getX(i), p2.getZ(i)) * (2.7 + 0.35 * Math.sin(a * 3 + 1) + 0.2 * Math.sin(a * 5)); p2.setXYZ(i, Math.sin(a) * k, p2.getY(i), Math.cos(a) * k); }
      egg.computeVertexNormals();
      gloss.add(egg, at(YOLK.x, h - 0.02, YOLK.z), white);
    }
    if (kind === 'vifte') { slab(gloss, p, steel); gloss.add(new THREE.CylinderGeometry(1.6, 4.4, 5, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.7), at(cx, h - 3, cz - 0.3), steel); gloss.box([cx, h + 8, 5], [2.6, 17, 2.2], { tint: steel }); }
  }
  // Vasken, kranen og vannet.
  for (const [x, y, z, w, h, d] of [[24.15, 10.9, 9.9, 0.3, 3.2, 9], [32.85, 10.9, 9.9, 0.3, 3.2, 9], [28.5, 10.9, 5.5, 9, 3.2, 0.3], [28.5, 10.9, 14.3, 9, 3.2, 0.3], [28.5, 9.2, 9.9, 9, 0.3, 9]]) gloss.box([x, y, z], [w, h, d], { tint: steel });
  matt.box([28.5, 5.5, 15.2], [9, 11, 0.8], { tint: mint });
  gloss.tube([28.5, BENCH, 4.8], [28.5, 17.6, 4.8], 0.38, steel);
  gloss.add(new THREE.TorusGeometry(1.5, 0.36, 12, 24, Math.PI).rotateY(Math.PI / 2), at(28.5, 17.6, 6.3), steel);
  gloss.tube([28.5, 17.6, 7.8], [28.5, 16.4, 7.8], 0.38, steel, 18, 0.46);
  for (const s of [-1, 1]) { gloss.add(new THREE.SphereGeometry(0.62, 16, 10), at(28.5 + s * 2, 13.3, 4.8), s > 0 ? [0.3, 0.5, 0.85] : red); gloss.tube([28.5 + s * 2, BENCH, 4.8], [28.5 + s * 2, 13.2, 4.8], 0.3, steel); }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 8.8).rotateX(-Math.PI / 2).translate(28.5, WATER, 9.9), look.prop('#3f8fa8', { light: [0.6, 0.8, 0.85], shine: 0.9, glow: 0.1 }));

  // Koppen med kakao, og skjea opp til kanten.
  const { x: mx, z: mz, r, rim, cocoa } = MUG;
  const deep = rim - TABLE;
  gloss.add(lathe([[0, 0], [r - 0.3, 0], [r - 0.05, 0.3], [r, 1], [r, deep - 0.1], [r - 0.12, deep + 0.03], [r - 0.36, deep], [r - 0.4, 0.8], [0, 0.7]], 48), at(mx, TABLE + 0.01, mz), [0.3, 0.55, 0.72]);
  for (const y of [1, deep - 0.75]) gloss.add(new THREE.CylinderGeometry(r + 0.02, r + 0.02, 0.24, 48, 1, true), at(mx, TABLE + y, mz), white);
  gloss.add(new THREE.TorusGeometry(1.15, 0.3, 12, 26, Math.PI * 1.1).rotateZ(Math.PI / 2 - 0.15), at(mx - r + 0.1, TABLE + deep / 2, mz), [0.3, 0.55, 0.72]);
  gloss.add(new THREE.CylinderGeometry(r - 0.36, r - 0.36, 0.05, 40), at(mx, cocoa, mz), [0.34, 0.16, 0.08]);
  const [sx0, sx1, sz0, sz1] = SPOON;
  const steep = Math.atan2(rim + 0.1 - TABLE - 0.25, sx1 - sx0);
  gloss.box([(sx0 + sx1) / 2, (rim + TABLE + 0.35) / 2 - 0.12, (sz0 + sz1) / 2], [(sx1 - sx0) / Math.cos(steep) + 0.6, 0.18, sz1 - sz0], { tint: [0.86, 0.87, 0.9], turn: M().makeRotationZ(-steep) });
  gloss.add(new THREE.SphereGeometry(1, 22, 12).scale(1.5, 0.3, 1), at(sx1 + 1, TABLE + 0.22, (sz0 + sz1) / 2), [0.86, 0.87, 0.9]);

  // Melkekartongen, saltet, krydderet og alt det andre som står framme.
  slab(matt, [38.4, 41.8, 38.2, 41.6, 14.6, 4.58], white);
  for (const [z, turn] of [[41.62, 0], [38.18, Math.PI]]) { const m = sign(['BANANA', 'FLAKES'], { wide: 3.1, high: 3.2, board: '#e9a52f', ink: '#5a2f12', bright: 0.9 }); m.position.set(40.1, 12.7, z); m.rotation.y = turn; group.add(m); }
  const jar = (x, y, z, size, tint, lid = red) => { gloss.add(lathe([[0, 0], [0.9, 0], [1, 0.12], [1, 1.7], [0.72, 2], [0.72, 2.1], [0, 2.1]], 26), at(x, y, z).scale(new THREE.Vector3(size, size, size)), tint); gloss.add(new THREE.CylinderGeometry(0.8, 0.8, 0.34, 24), at(x, y + 2.25 * size, z).scale(new THREE.Vector3(size, size, size)), lid); };
  for (const [i, [x, size]] of [[15, 1.2], [18.2, 1], [20.8, 1.15], [24.4, 1.3]].entries()) jar(x, SHELF, 5.2, size, [[0.8, 0.16, 0.2], [0.95, 0.6, 0.12], [0.35, 0.5, 0.2], [0.5, 0.2, 0.45]][i], i % 2 ? [0.95, 0.75, 0.3] : white);
  for (const [x, z, tint] of [[...SHAKERS[0], white], [...SHAKERS[1], [0.25, 0.22, 0.22]]]) { gloss.add(lathe([[0, 0], [0.75, 0], [0.8, 0.2], [0.5, 2.3], [0.58, 2.7], [0.4, 3.1], [0, 3.2]], 22), at(x, TABLE, z), tint); }
  slab(matt, [29.6, 32.4, 4.6, 7, SHELF + 3.6, 3.6], [0.85, 0.35, 0.22]);
  for (let k = 0; k < 4; k++) gloss.add(lathe([[0, 0], [1.3, 0.05], [1.9, 0.5], [2, 0.5], [1.4, -0.03], [0, -0.05]], 32), at(11, SHELF + 0.05 + k * 0.16, 5.7), k % 2 ? white : [0.5, 0.7, 0.8]);
  // Et kakefat på benken i øst, og en bakt banankake.
  matt.add(lathe([[0, 0], [1.6, 0], [1.7, 0.3], [1.55, 1.1], [1.2, 1.45], [0, 1.5]], 30), at(36.4, BENCH, 6.4), [0.85, 0.55, 0.3]);
  gloss.add(lathe([[0, 1.62], [1.2, 1.56], [1.66, 1.2], [1.6, 0.95], [1.3, 1.25], [0, 1.3]], 30), at(36.4, BENCH, 6.4), [1, 0.62, 0.68]);
  // Gaffel og kniv ved fatet, og en serviett.
  gloss.box([21, TABLE + 0.05, 44], [0.55, 0.1, 5.4], { tint: [0.86, 0.87, 0.9] });
  for (let k = 0; k < 4; k++) gloss.box([20.62 + k * 0.25, TABLE + 0.05, 40.6], [0.1, 0.09, 1.7], { tint: [0.86, 0.87, 0.9] });
  slab(matt, [30.4, 34.6, 41, 47, TABLE + 0.05, 0.05], [0.95, 0.5, 0.36]);
  gloss.box([32.6, TABLE + 0.13, 44], [0.6, 0.12, 5.2], { tint: [0.86, 0.87, 0.9] });
  // Smuler på bordet.
  for (let i = 0; i < 46; i++) { const s = 0.05 + 0.12 * roll(i * 3); matt.box([20 + 22 * roll(i * 1.7), TABLE + s * 0.4, 37 + 18 * roll(i * 2.3)], [s, s * 0.8, s], { tint: [0.86, 0.6, 0.32], skew: 0.4, seed: i, turn: M().makeRotationY(i) }); }
  // Lampa over bordet, og stanga tepose-snorene henger i.
  gloss.add(lathe([[0.5, 3], [0.8, 2.9], [3.8, 0.3], [4, 0], [3.8, 0.05], [0.6, 2.7]], 40), at(31, 26, 46), red);
  matt.tube([31, 29, 46], [31, TOP, 46], 0.1, [0.1, 0.1, 0.1]);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14).translate(31, 26.6, 46), new THREE.MeshBasicMaterial({ color: '#fff0c8' }));
  for (const s of BAGS) {
    if (s.rail) { matt.rod([s.x, s.y + 0.1, s.z], [s.rail[0], s.rail[1] + 0.1, s.rail[2]], 0.05, white, 6); gloss.tube([s.rail[0], TABLE, s.rail[2]], [s.rail[0], s.rail[1] + 0.4, s.rail[2]], 0.18, [0.86, 0.87, 0.9]); continue; }
    wood.tube([s.x - 3, s.y + 0.15, s.z], [s.x + 3, s.y + 0.15, s.z], 0.2, oak);
    for (const k of [-1, 1]) matt.rod([s.x + k * 2.6, s.y + 0.2, s.z], [s.x + k * 2.6, TOP, s.z], 0.05, white, 5);
  }
  // Hagen utenfor vinduet.
  const garden = new THREE.Mesh(new THREE.PlaneGeometry(90, 45).rotateY(Math.PI / 2).translate(-14, 22, 34), new THREE.MeshBasicMaterial({ map: outdoors() }));
  // Kjøleskapet i øst, med magneter og en tegning.
  gloss.box([55.6, 14, 34], [5.4, 28, 15], { tint: [0.95, 0.9, 0.78] });
  gloss.box([52.86, 19.2, 34], [0.12, 0.25, 15], { tint: [0.4, 0.38, 0.34] });
  for (const y of [22, 15]) gloss.tube([52.4, y - 2, 39.6], [52.4, y + 2, 39.6], 0.3, steel);
  for (const [i, [y, z]] of [[24.6, 30], [23, 32.2], [24.2, 35.4], [14.8, 31.6]].entries()) gloss.add(new THREE.CylinderGeometry(0.5, 0.5, 0.25, 6 + i * 4).rotateZ(Math.PI / 2), at(52.8, y, z), [red, [0.95, 0.75, 0.2], [0.3, 0.6, 0.85], [0.45, 0.75, 0.35]][i]);

  const meshes = { wood: wood.mesh(mats.wood), gloss: gloss.mesh(mats.gloss), matt: matt.mesh(mats.matt), wall: wall.mesh(mats.wall), floor: floor.mesh(mats.floor) };
  group.add(...Object.values(meshes), water, bulb, garden);

  // Alt som rører på seg.
  const loose = (make) => { const p = new Pile(); make(p); const m = p.mesh(mats.gloss); group.add(m); return m; };
  const mallows = bane.mallows.map((p, i) => [p, loose((l) => l.add(lathe([[0, 0], [0.4, 0], [0.56, -0.1], [0.62, -0.4], [0.58, -0.85], [0.4, -1], [0, -1]], 20), at(0, 0, 0), i % 2 ? [1, 0.8, 0.84] : [1, 1, 1]))]);
  const duck = loose((l) => {
    const yellow = [1, 0.8, 0.16];
    l.add(new THREE.SphereGeometry(1, 26, 16).scale(1.2, 0.82, 1.55), at(0, -0.75, 0), yellow);
    l.add(new THREE.SphereGeometry(0.82, 24, 16), at(0, 0.62, 1.15), yellow);
    l.add(new THREE.ConeGeometry(0.42, 0.9, 16).rotateX(-1.2).scale(1, 0.7, 1), at(0, 0.2, -1.5), yellow);
    l.add(new THREE.SphereGeometry(0.34, 16, 8).scale(1.2, 0.4, 1.1), at(0, 0.5, 1.98), [1, 0.42, 0.1]);
    for (const s of [-1, 1]) { l.add(new THREE.SphereGeometry(0.13, 12, 8), at(s * 0.4, 0.86, 1.82), [0.03, 0.03, 0.03]); l.add(new THREE.SphereGeometry(0.6, 14, 8).scale(0.3, 0.6, 1.2), at(s * 1.12, -0.55, -0.2), [1, 0.72, 0.1]); }
  });
  const toast = loose((l) => { for (const s of [-1, 1]) { l.box([0, -0.7, s * 0.85], [3.9, 1.7, 0.55], { tint: [0.82, 0.52, 0.24] }); l.box([0, -0.7, s * 0.85], [3.5, 1.4, 0.58], { tint: [1, 0.8, 0.48] }); } });
  toast.position.set(TOAST.x, TOAST.h, TOAST.z);
  const yolk = loose((l) => l.add(new THREE.SphereGeometry(YOLK.r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1), at(0, 0, 0), [1, 0.62, 0.05]));
  yolk.position.set(YOLK.x, 13.62, YOLK.z);
  // Gassflammene under panna.
  const fires = look.billboards(Array.from({ length: 14 }, (_, i) => ({ place: [YOLK.x + 0.5 + Math.sin(i * 0.449) * 4.1, BENCH + 0.75, 9.5 + Math.cos(i * 0.449) * 4.1, roll(i)], size: [0.5, 0.8] })), look.flame());
  fires.renderOrder = 11;
  // Damp fra koppen og støv i sola.
  group.add(fires, falling(120, { speed: 0.05, wide: 18, size: 0.02, tint: [1, 0.88, 0.6], alpha: 0.6, wind: [0.08, 0.05] }));
  const { way } = MOODS.kjokken;
  group.add(shafts([[12, 28], [18, 36], [24, 42], [8, 40]].map(([x, z]) => ({ at: [x, 0, z], wide: 2.6, long: 34 })), way, [1, 0.8, 0.5], 0.12));

  for (const [lines, [x, y, z], turn, more] of [
    [['WHO ATE', 'MY COOKIE?'], [52.75, 22.6, 27.6], -Math.PI / 2, { wide: 3.4, high: 2.3, board: '#fbf3c8', ink: '#4a3a2a', tilt: 0.05 }],
    [['SMALL APE,', 'BIG SNACK'], [34.4, 11.2, 40], 0.2, { wide: 2, high: 1, board: '#7a5230' }],
    [['STAND HERE'], [9.9, 14.6, 11.52], 0, { wide: 2.4, high: 0.7, board: '#f3e4bd', ink: '#8a2418' }],
  ]) { const m = sign(lines, { bright: 0.9, ...more }); m.position.set(x, y, z); m.rotation.y = turn; group.add(m); if (y === 11.2) { const post = loose((l) => l.rod([x, TABLE, z - 0.06], [x, 11.4, z - 0.06], 0.06, oak, 6)); post.name = 'stolpe'; } }

  const bits = new Bits([[1, 0.8, 0.45], [0.8, 0.5, 0.25]], { size: 0.03, fall: 1.2 });
  group.add(bits.mesh);
  bane.shed = (p, many, wide) => bits.burst(p, many, 1.4, wide);
  // Teposen er det man holder i nederst.
  const bag = new Pile();
  bag.box([0, -0.28, 0], [0.42, 0.55, 0.16], { tint: [0.95, 0.85, 0.62] });
  bag.box([0, 0.02, 0], [0.2, 0.12, 0.05], { tint: red });
  bane.bags = { rope: grit(coat, { pale: 0, bright: 1.3 }), grip: { geometry: bag.geometry(), material: gritMany(coat, { pale: 0, bright: 1.1 }) }, grabbed: (p) => bits.burst(p, 8, 1.1, 0.05) };

  const shade = renderer ? new Shade(renderer, [meshes.wood, meshes.gloss, meshes.matt, meshes.wall].map((m) => ({ geometry: m.geometry })), new THREE.Vector3(30, 12, 30), way, 46) : null;
  const world = await finish(bane, renderer, group, { mood: 'kjokken', fog: [0.6, 0.5, 0.38], sky: false, dispose: () => shade?.dispose(), update: (delta) => {
    const time = bane.clock?.() ?? 0;
    for (const [p, m] of mallows) m.position.set((p.x0 + p.x1) / 2, p.h0, (p.z0 + p.z1) / 2);
    const d = bane.duck;
    duck.position.set((d.x0 + d.x1) / 2, DUCK.top + 0.04 * Math.sin(time * 1.8), (d.z0 + d.z1) / 2);
    duck.rotation.set(0.04 * Math.sin(time * 1.4), bane.swims ?? 0, 0.05 * Math.sin(time * 1.1));
    const since = (what) => (bane.sprung?.[0] === what ? time - bane.sprung[1] : 9);
    const up = since('toast');
    toast.position.y = TOAST.h + (up < 0.6 ? 2 * Math.sin((up / 0.6) * Math.PI) : -0.35 * Math.min(1, bane.warms ?? 0));
    const wob = since('yolk');
    yolk.scale.y = 1 + 0.5 * Math.exp(-wob * 3) * Math.sin(wob * 18);
    if (Math.random() < delta * 2.5) world.puffs.puff(MUG.x + (Math.random() - 0.5) * 2, MUG.cocoa + 0.5, MUG.z + (Math.random() - 0.5) * 2, 0.7, 2.4, 0.1, 0.9, 0);
  } });
  const { use } = world;
  world.use = () => { use.call(world); shade?.use(); };
  return world;
}
