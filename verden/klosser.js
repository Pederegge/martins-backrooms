// Klosseverdenen: den tredje hemmelige verdenen. Små øyer av klosser på én meter, høyt over skyene i solskinn.
// Noen klosser kommer og går, noen smuldrer når du står på dem, og noen har noe inni seg hvis du dunker hodet eller hånden i dem.
import * as THREE from 'three';
import * as look from './flater.js';
import { Height, Secret, finish, sign } from './hemmelig.js';
import { MOODS, Pile, grit, gritMany, picture } from './ruinlys.js';
import { Shade, blocky } from './dagslys.js';
import { Bits, Steady, pour, sounding } from './dyr.js';
import { BlockKing, Hoppers } from './klossape.js';

const [WIDE, LONG] = [60, 70];
const START = { x: 14, y: 29, turn: 0 };

MOODS.klosser = { low: [0.4, 0.62, 0.9], glow: [0.95, 0.88, 0.78], high: [0.07, 0.25, 0.68], sun: [1.75, 1.5, 1.12], soft: [0.52, 0.6, 0.72], way: [-0.5, 0.72, 0.48], thick: 0.0055 };

// Klossene: x0, x1, y0, y1, z0, z1 og hva de er laget av. Alt er i hele meter, og du kan stå på alt.
const BLOCKS = [
  // Der du kommer
  [24, 36, 6, 8, 54, 66, 'gress'], [33, 35, 8, 9, 63, 65, 'stein'], [34, 35, 9, 10, 64, 65, 'stein'],
  // Midten, med en hule inni. Hullet i bakken er ved x 25 til 27 og z 31 til 33.
  [22, 38, 7, 8, 36, 44, 'gress'], [22, 25, 7, 8, 28, 36, 'gress'], [27, 38, 7, 8, 28, 36, 'gress'], [25, 27, 7, 8, 28, 31, 'gress'], [25, 27, 7, 8, 33, 36, 'gress'],
  [22, 38, 3, 4, 28, 38, 'stein'], [22, 38, 4, 7, 36, 44, 'jord'], [22, 24, 4, 7, 28, 36, 'jord'], [24, 38, 4, 7, 28, 30, 'jord'], [34, 38, 4, 7, 30, 32, 'jord'], [34, 38, 4, 7, 34, 36, 'jord'],
  [38, 41, 3, 4, 31, 35, 'stein'],
  // Haugen og treet på midten
  [30, 36, 8, 9, 37, 42, 'gress'], [31, 35, 9, 10, 38, 42, 'gress'],
  [32, 33, 10, 14, 39, 40, 'stokk'], [30, 35, 14, 15, 37, 42, 'lov'], [31, 34, 15, 16, 38, 41, 'lov'],
  // Øst, med koden og det låste rommet
  [45, 56, 7, 9, 29, 43, 'gress'], [51, 56, 9, 13, 29, 30, 'mur'], [55, 56, 9, 13, 30, 34, 'mur'], [51, 52, 9, 13, 30, 34, 'mur'], [51, 53, 9, 13, 34, 35, 'mur'], [54, 56, 9, 13, 34, 35, 'mur'], [53, 54, 12, 13, 34, 35, 'mur'], [51, 56, 13, 14, 29, 35, 'mur'],
  // Vest, med kaken
  [4, 16, 6, 8, 28, 42, 'gress'], [5, 14, 8, 10, 31, 40, 'kake'], [7, 12, 10, 12, 33, 38, 'kake'], [9, 10, 12, 13, 35, 36, 'krem'], [14, 15, 8, 9, 33, 35, 'planke'], [12, 13, 10, 11, 35, 37, 'planke'],
  // Trinnet opp mot nord, og øya på toppen
  [27, 33, 10, 11, 19, 25, 'gress'], [24, 36, 12, 14, 5, 17, 'gress'],
  [26, 27, 14, 19, 8, 9, 'stokk'], [24, 29, 19, 20, 5, 9, 'lov'], [25, 28, 20, 21, 6, 9, 'lov'],
  [33, 35, 14, 15, 6, 9, 'stein'], [34, 35, 15, 16, 6, 8, 'stein'],
  // Øya der den store klossapen sitter
  [42, 58, 6, 8, 7, 24, 'gress'],
];
// Klossapen: der den sitter, og hvor store klosser den er laget av.
const KING = { at: [50, 8, 13.5], size: 0.6 };
const POOL = [8, 10, 7, 8, 40, 42, 'vann']; // dammen i vest, som renner utfor kanten
// Der de små klossdyrene hopper: x0, x1, høyden, z0, z1.
const MEADOWS = [[25, 32, 8, 58, 65], [23, 29, 8, 38, 43], [46, 50, 9, 40.5, 42.5], [5, 13, 8, 28.6, 30.4], [25, 35, 14, 11, 16.4], [43, 57, 8, 20.6, 23.4], [27, 37, 8, 33.5, 36]];
// Klossene som kommer og går: x0, x1, topp, z0, z1 og hvilket slag de er borte på.
const BEATS = [[28.5, 31.5, 8, 50.6, 53.2, 0], [28.5, 31.5, 8, 47.6, 50.2, 1], [28.5, 31.5, 8, 44.6, 47.2, 0]];
const [BEAT, STAYS] = [1.9, 2.7]; // sekunder mellom hvert slag, og hvor lenge en kloss blir stående
// Klossene som smuldrer.
const CRUMBLES = [[38.6, 40.8, 8, 38, 40.4], [41.6, 43.8, 8, 38.6, 41], [17.2, 19, 8, 29, 31], [19.8, 21.4, 8, 30, 32]];
const [HOLDS, AWAY] = [0.9, 3]; // sekunder de tåler deg, og hvor lenge de er borte
// Klossene med noe inni: midten og undersiden.
const BONKS = [{ at: [26, 57], what: 'nei' }, { at: [28, 57], what: 'ape' }, { at: [32, 57], what: 'nugget' }];
const UNDER = 1.5;        // så høyt over bakken er undersiden av dem
// Trampolinene: midten, høyden, farten oppover og farten bortover som [x, z].
const PADS = [[39.5, 33, 4, 10.6, [-2.4, 0]], [30, 29.2, 8, 9.6, [0, -3.3]], [30, 20.4, 11, 9.4, [0, -3.4]]];
// Platene med piler på, i rekkefølgen de skal tråkkes på.
const ARROWS = [[48.5, 32.5, 0], [48.5, 39.5, 2], [46.5, 36, 3], [50.5, 36, 1]];
const DOOR = [53, 54, 9, 12, 34, 35];

const NUGGETS = [
  { at: [32, 8.75, 58.4], shut: true }, // kommer ut av klossen
  { at: [32.6, 4.8, 31] },    // i hulen
  { at: [9.5, 13.8, 35.5] },  // på toppen av kaken
  { at: [53.5, 9.8, 31.4] },  // i det låste rommet
  { at: [26.5, 21.8, 7.4] },  // i det høyeste treet
];
const VINES = [{ x: 19, y: 14.6, z: 36, long: 6.45, wide: 2.8, way: [1, 0], thick: 0.05 }];

const roll = (n) => { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
const TILES = ['gress', 'gresskant', 'jord', 'stein', 'planke', 'stokk', 'stokktopp', 'lov', 'kake', 'krem', 'mur', 'sprukket', 'utrop', 'tom', 'sky', 'slag', 'pels', 'hud', 'oye', 'mork', 'gull', 'banan', 'vann', 'blad'];
const ROWS = Math.ceil(TILES.length / 4);
// Toppen og siden av hvert slag kloss.
const FACES = { gress: ['gress', 'gresskant', 'jord'], stokk: ['stokktopp', 'stokk', 'stokktopp'], kake: ['krem', 'kake', 'kake'] };

const box = ([x0, x1, y0, y1, z0, z1]) => ({ x0, x1, z0, z1, h0: y1, h1: y1, along: 'x', solid: true, thick: y1 - y0 });

export function map() {
  const flat = ([x0, x1, h, z0, z1]) => ({ ...box([x0, x1, h - 1, h, z0, z1]), moves: true });
  const beats = BEATS.map((b) => ({ ...flat(b), off: b[5] }));
  const crumbles = CRUMBLES.map((b) => ({ ...flat(b), worn: 0, rest: 0 }));
  const bonks = BONKS.map(({ at: [x, z], what }) => ({ ...box([x - 0.5, x + 0.5, 8 + UNDER, 9 + UNDER, z - 0.5, z + 0.5]), what, hop: 9 }));
  const door = box(DOOR);
  const bane = new Height({
    name: 'Block world', key: 'klosser', wide: WIDE / 2, long: LONG / 2, kill: 0.5, roof: 26, open: [[2, 2, WIDE - 2, LONG - 2]], start: START,
    pieces: [...BLOCKS.map(box), box([46, 54, 8, 15, 11, 16]), ...beats, ...crumbles, ...bonks, door],
    things: [{ type: 'portal', x: 14, y: 31, turn: 0, colour: 'varm', to: 'martins-kart' }, { type: 'portal', x: 15, y: 3, turn: 2, colour: 'varm', to: 'martins-kart' }],
  });
  Object.assign(bane, { beats, crumbles, bonks, door, air: 'lek', pressed: 0 });
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new Secret(quest, { hello: 'Everything is blocks!', nuggets: NUGGETS, slings: { list: VINES, ...bane.vines }, tick, setup: (secret) => { bane.clock = () => secret.time; } });
  return bane;
}

// Er klossen på vei bort, og hvor mye er igjen av den? Fra 0 til 1.
function present(time, off) {
  const into = (time + off * BEAT) % (BEAT * 2);
  return THREE.MathUtils.clamp((STAYS - into) / 0.35, 0, 1);
}

function tick({ game, bane, secret, delta, under }) {
  const { head } = game;
  const { time } = secret;
  for (const p of bane.beats) {
    const before = p.gone;
    p.gone = present(time, p.off) === 0;
    if (before && !p.gone && Math.hypot(head.x - 30, head.z - 49) < 14) game.sound.from('knapp', [p.x0 + 1.5, 8, p.z0 + 1.3], { level: 0.5, rate: p.off ? 1.2 : 0.9, reach: 5 });
  }
  for (const p of bane.crumbles) {
    if (p.gone) { p.rest -= delta; if (p.rest <= 0) { p.gone = false; p.worn = 0; } continue; }
    if (under === p) { if (!p.worn) game.sound.from('ras', [p.x0 + 1, 8, p.z0 + 1], { level: 0.5, rate: 1.7, reach: 3 }); p.worn += delta; } else if (p.worn) p.worn += delta;
    if (p.worn > HOLDS) { p.gone = true; p.rest = AWAY; }
  }
  // Dunk i klossen med hodet eller en hånd.
  const hands = Object.values(game.hands());
  for (const p of bane.bonks) {
    p.hop += delta;
    const [x, z, y] = [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, p.h0 - 1];
    const by = (Math.abs(head.x - x) < 0.62 && Math.abs(head.z - z) < 0.62 && head.y > y - 0.36 && head.y < y + 0.3) || hands.some((h) => Math.abs(h.position.x - x) < 0.62 && Math.abs(h.position.z - z) < 0.62 && Math.abs(h.position.y - y) < 0.14);
    if (!by || p.used) continue;
    p.used = true;
    p.hop = 0;
    game.shudder(0.7, 70);
    game.sound.from('stot', [x, y, z], { level: 0.8, rate: 1.4, reach: 4 });
    if (p.what === 'nugget') { if (!secret.reveal(0)?.taken) game.sound.once('ping'); } else if (p.what === 'ape') game.sound.from('sjimp-glad', [x, y, z], { level: 0.9, reach: 4 });
    else game.say('Nope.', 2);
  }
  // Trampolinene.
  bane.boing = Math.max(0, (bane.boing ?? 0) - delta);
  for (const [i, [x, z, h, up, [ax, az]]] of PADS.entries()) {
    if (bane.boing || !under || Math.abs(under.h0 - h) > 0.05 || Math.abs(head.x - x) > 0.8 || Math.abs(head.z - z) > 0.8) continue;
    bane.boing = 0.6;
    bane.sprung = [i, time];
    game.arms.velocity.set(ax, up, az);
    game.arms.flung = Math.hypot(ax, az);
    if (!game.inVR) { game.fallSpeed = -up; game.gliding = { x: ax, z: az }; } else game.low += 0.06;
    game.sound.from('spenn', [x, h, z], { level: 1, rate: 0.8, reach: 5 });
    game.shudder(0.9, 120);
  }
  // Pilene. Feil plate, og du må begynne på nytt.
  let on = null;
  if (under && under.h0 === 9) for (const [i, [x, z]] of ARROWS.entries()) if (Math.abs(head.x - x) < 0.75 && Math.abs(head.z - z) < 0.75) on = i;
  if (on !== null && on !== bane.on_ && !bane.door.gone) {
    bane.pressed = on === bane.pressed ? on + 1 : Number(on === 0);
    game.sound.from('knapp', [ARROWS[on][0], 9, ARROWS[on][1]], { level: 0.9, rate: 0.8 + 0.2 * bane.pressed, reach: 3 });
    game.shudder(0.4, 40);
    if (bane.pressed === ARROWS.length) { bane.door.gone = true; game.sound.from('port', [53.5, 10, 34.5], { level: 1, rate: 1.4, reach: 8 }); game.sound.once('ping'); }
  }
  bane.on_ = on;
}

// Bildene på klossene, tegnet med 16 ganger 16 prikker hver.
function atlas() {
  const [N, S] = [16, 4]; // prikker på en side, og hvor store de er i bildet
  const canvas = Object.assign(document.createElement('canvas'), { width: N * S * 4, height: N * S * ROWS });
  const pen = canvas.getContext('2d');
  const mix = (a, k) => `rgb(${a.map((c) => Math.round(Math.min(255, c * k))).join(',')})`;
  const paint = {
    gress: (x, y, r) => mix(r > 0.86 ? [150, 200, 74] : [104, 168, 58], 0.82 + 0.34 * r),
    gresskant: (x, y, r) => (y < 3 + Math.floor(roll(x * 3.3) * 3.4) ? mix([104, 168, 58], 0.8 + 0.35 * r) : paint.jord(x, y, r)),
    jord: (x, y, r) => mix(r > 0.9 ? [150, 128, 104] : [134, 92, 58], 0.78 + 0.36 * r),
    stein: (x, y, r) => mix([132, 134, 142], (0.78 + 0.26 * r) * (roll(Math.floor(x / 4) + Math.floor(y / 3) * 9) > 0.7 ? 0.84 : 1)),
    planke: (x, y, r) => mix([186, 140, 84], y % 4 === 3 || (x === (y < 8 ? 5 : 11) && y % 8 < 4) ? 0.6 : 0.86 + 0.2 * roll(y * 7 + Math.floor(x / 3)) + 0.05 * r),
    stokk: (x, y, r) => mix([112, 82, 54], (x % 4 === 0 ? 0.66 : 0.9) + 0.22 * roll(x * 5 + Math.floor(y / 3))),
    stokktopp: (x, y) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); return mix(d > 6.6 ? [112, 82, 54] : [190, 150, 98], Math.floor(d) % 2 ? 0.84 : 1.02); },
    lov: (x, y, r) => mix(r > 0.93 ? [240, 150, 180] : [66, 136, 52], r < 0.2 ? 0.5 : 0.74 + 0.5 * r),
    kake: (x, y, r) => (y < 3 + (x % 5 < 2 ? 4 : 1) ? mix([252, 226, 232], 0.95 + 0.06 * r) : y === 10 || y === 11 ? mix([222, 70, 92], 0.92 + 0.14 * r) : mix([232, 184, 110], 0.86 + 0.18 * r)),
    krem: (x, y, r) => (r > 0.95 ? ['#ff6f91', '#58c4dd', '#ffd34e'][(x + y) % 3] : mix([252, 226, 232], 0.95 + 0.06 * r)),
    mur: (x, y, r) => mix([176, 92, 74], y % 4 === 3 || (x + (Math.floor(y / 4) % 2) * 4) % 8 === 7 ? 1.25 : 0.82 + 0.16 * roll(Math.floor((x + (Math.floor(y / 4) % 2) * 4) / 8) + Math.floor(y / 4) * 7) + 0.1 * r),
    sprukket: (x, y, r) => mix([206, 182, 132], Math.abs(((x * 3 + y * 5 + Math.floor(roll(y) * 4)) % 13) - 6) < 1 ? 0.56 : 0.84 + 0.2 * r),
    utrop: (x, y, r) => { const rim = x === 0 || y === 0 || x === 15 || y === 15; const mark = (x === 7 || x === 8) && ((y > 2 && y < 9) || y === 11 || y === 12); return rim ? '#6b4a1e' : mark ? '#5a3a12' : (x === 2 || x === 13) && (y === 2 || y === 13) ? '#7d5822' : mix([226, 172, 66], 0.92 + 0.12 * r); },
    tom: (x, y, r) => (x === 0 || y === 0 || x === 15 || y === 15 ? '#4a3a2a' : mix([142, 112, 78], 0.88 + 0.14 * r)),
    sky: (x, y, r) => mix([246, 248, 252], 0.97 + 0.04 * r),
    pels: (x, y, r) => mix([172, 92, 42], (y % 5 === Math.floor(roll(x * 2.7) * 5) ? 0.68 : 0.88) + 0.26 * r),
    hud: (x, y, r) => mix([232, 178, 132], 0.93 + 0.1 * r),
    oye: (x, y, r) => mix([250, 248, 240], 0.98 + 0.02 * r),
    mork: (x, y, r) => mix([38, 26, 28], 0.8 + 0.4 * r),
    gull: (x, y, r) => (x === 0 || y === 0 ? '#ffe88a' : x === 15 || y === 15 ? '#a8741c' : mix([240, 184, 52], 0.92 + 0.14 * r)),
    banan: (x, y, r) => mix(r > 0.95 ? [150, 104, 40] : [250, 214, 62], 0.88 + 0.14 * r),
    vann: (x, y, r) => mix([72, 160, 214], (y + Math.floor(roll(Math.floor(x / 3)) * 5)) % 7 === 0 ? 1.4 : 0.9 + 0.14 * r),
    blad: (x, y, r) => mix([84, 158, 60], 0.8 + 0.4 * r),
    slag: (x, y, r) => (x < 2 || y < 2 || x > 13 || y > 13 ? '#3d5f86' : mix([122, 176, 214], 0.94 + 0.1 * r)),
  };
  TILES.forEach((name, n) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      pen.fillStyle = paint[name](x, y, roll(n * 517 + y * 16 + x * 1.37));
      pen.fillRect(((n % 4) * N + x) * S, (Math.floor(n / 4) * N + y) * S, S, S);
    }
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.anisotropy = 4;
  return map;
}

// Hjørnene på bildet av en kloss.
function corners(name) {
  const n = TILES.indexOf(name);
  const e = 0.0025;
  const [u, v] = [(n % 4) / 4, 1 - (Math.floor(n / 4) + 1) / ROWS];
  return [[u + e, v + e], [u + 0.25 - e, v + e], [u + 0.25 - e, v + 1 / ROWS - e], [u + e, v + 1 / ROWS - e]];
}

// Sidene på en kloss: veien ut, og de to veiene langs siden. De to siste ganget med hverandre peker ut.
const SIDES = [[[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]]];

// Bygger alle klossene, uten sidene ingen ser. Der klosser møtes, er det litt mørkere i hjørnet.
export class Blocks {
  constructor() { this.all = new Map(); }

  put(x, y, z, kind) { const key = `${x},${y},${z}`; if (!this.all.has(key)) this.all.set(key, [x, y, z, kind]); }

  fill([x0, x1, y0, y1, z0, z1, kind]) { for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) this.put(x, y, z, kind === 'gress' && y < y1 - 1 ? 'jord' : kind); }

  has(x, y, z) { return this.all.has(`${x},${y},${z}`); }

  into(pile) {
    for (const [x, y, z, kind] of this.all.values()) for (const [s, [n, u, v]] of SIDES.entries()) {
      if (this.has(x + n[0], y + n[1], z + n[2])) continue;
      const faces = FACES[kind];
      const uv = corners(faces ? faces[s === 0 ? 0 : s === 1 ? 2 : 1] : kind);
      const mid = [x + 0.5 + n[0] * 0.5, y + 0.5 + n[1] * 0.5, z + 0.5 + n[2] * 0.5];
      const list = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b], i) => {
        const at = (p, q) => this.has(...[0, 1, 2].map((k) => [x, y, z][k] + n[k] + u[k] * p + v[k] * q));
        const [one, two] = [at(a, 0), at(0, b)];
        const near = one && two ? 3 : one + two + at(a, b);
        const k = 1 - 0.17 * near;
        return { p: mid.map((m, c) => m + (u[c] * a + v[c] * b) * 0.5), k, uv: uv[i] };
      });
      // Delingen av firkanten følger skyggen, ellers blir den skjev.
      if (list[0].k + list[2].k < list[1].k + list[3].k) list.push(list.shift());
      pile.quad(...list.map((c) => c.p), list.map((c) => [c.k, c.k, c.k]), list.map((c) => c.uv));
    }
    return pile;
  }
}

// En løs kloss i valgfri størrelse, med midten i toppen.
function loose(wide, high, deep, name, step = 1) {
  const pile = new Pile();
  const uv = corners(name);
  const size = [wide, high, deep];
  for (const [n, u, v] of SIDES) {
    const [nu, nv] = [u, v].map((w) => Math.max(1, Math.round(Math.abs(w[0] * wide + w[1] * high + w[2] * deep) / step)));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const p = (a, b) => [0, 1, 2].map((c) => (n[c] * 0.5 + u[c] * ((i + a) / nu - 0.5) + v[c] * ((j + b) / nv - 0.5)) * size[c] - (c === 1 ? high / 2 : 0));
      pile.quad(p(0, 0), p(1, 0), p(1, 1), p(0, 1), [1, 1, 1], uv);
    }
  }
  return pile.geometry();
}

function arrow(turn) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#6d5a44';
  pen.fillRect(0, 0, 64, 64);
  pen.fillStyle = '#8a7356';
  pen.fillRect(4, 4, 56, 56);
  pen.translate(32, 32);
  pen.rotate((turn * Math.PI) / 2);
  pen.fillStyle = '#ffe2a0';
  for (const [x, y, w, h] of [[-4, -8, 8, 28], [-12, -12, 24, 4], [-8, -16, 16, 4], [-4, -20, 8, 4], [-16, -8, 32, 4]]) pen.fillRect(x, y, w, h);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  return new THREE.MeshBasicMaterial({ map });
}

async function build(bane, renderer) {
  const bark = await picture('bark', { renderer });
  const group = new THREE.Group();
  const map = atlas();
  const mat = blocky(grit(map, { pale: 0, bright: 1.05, side: THREE.FrontSide }), [4, ROWS]);
  const airy = (bright) => blocky(grit(map, { pale: 0, bright, side: THREE.FrontSide }), [4, ROWS], { shade: false });
  const all = new Blocks();
  all.fill(POOL);
  for (const b of BLOCKS) all.fill(b);
  // Undersiden av øyene, som smalner av nedover.
  for (const [n, [x0, x1, y0, z0, z1]] of [[24, 36, 6, 54, 66], [22, 38, 3, 28, 44], [45, 56, 7, 29, 43], [4, 16, 6, 28, 42], [27, 33, 10, 19, 25], [24, 36, 12, 5, 17], [42, 58, 6, 7, 24]].entries()) {
    for (let d = 1; d < 9; d++) for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
      const edge = Math.min(x - x0, x1 - 1 - x, z - z0, z1 - 1 - z);
      if (edge + 1.6 * roll(x * 3.1 + z * 7.7 + n) > d * 0.95) all.put(x, y0 - d, z, d + roll(x + z * 3) > 3 ? 'stein' : 'jord');
    }
  }
  // Gress og blomster på toppen, og små øyer langt unna.
  const far = new Blocks();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.28 + roll(i) * 0.3;
    const [cx, cz, cy, r] = [Math.round(30 + Math.sin(a) * (48 + 26 * roll(i * 3))), Math.round(36 + Math.cos(a) * (50 + 26 * roll(i * 3))), Math.round(-2 + 22 * roll(i * 7)), 3 + Math.floor(3 * roll(i * 5))];
    for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) {
      const d = Math.hypot(x, z) + 0.8 * roll(x * 5 + z * 3 + i);
      for (let y = 0; y < (r - d) * 1.3; y++) far.put(cx + x, cy - y, cz + z, y ? (y > 1 ? 'stein' : 'jord') : 'gress');
    }
    if (i % 2) { far.fill([cx, cx + 1, cy + 1, cy + 5, cz, cz + 1, 'stokk']); far.fill([cx - 2, cx + 3, cy + 5, cy + 7, cz - 2, cz + 3, 'lov']); far.fill([cx - 1, cx + 2, cy + 7, cy + 8, cz - 1, cz + 2, 'lov']); }
  }
  const pile = all.into(new Pile());
  const tuft = (x, y, z, seed) => {
    const kind = roll(seed) > 0.6;
    const [w, h] = [0.05, kind ? 0.42 : 0.26 + 0.2 * roll(seed * 3)];
    pile.box([x, y + h / 2, z], [w, h, w], { tint: [0.17, 0.4, 0.07], under: false });
    if (kind) pile.box([x, y + h, z], [0.17, 0.12, 0.17], { tint: [[1.6, 0.3, 0.5], [1.7, 1.1, 0.15], [0.5, 0.7, 1.9]][Math.floor(roll(seed * 7) * 3)] });
  };
  const first = pile.uv.length;
  for (const [n, [x0, x1, , y1, z0, z1, kind]] of BLOCKS.entries()) if (kind === 'gress') for (let i = 0; i < (x1 - x0) * (z1 - z0) * 0.35; i++) {
    const [x, z] = [x0 + (x1 - x0) * roll(i * 1.3 + n), z0 + (z1 - z0) * roll(i * 2.9 + n)];
    if (!all.has(Math.floor(x), y1, Math.floor(z)) && all.has(Math.floor(x), y1 - 1, Math.floor(z))) tuft(x, y1, z, i + n * 100);
  }
  // Dottene er ensfargede: alle hjørnene får den samme lyse prikken i bildet.
  const [cu, cv] = [(TILES.indexOf('sky') % 4 + 0.5) / 4, 1 - (Math.floor(TILES.indexOf('sky') / 4) + 0.5) / ROWS];
  for (let i = first; i < pile.uv.length; i += 2) { pile.uv[i] = cu; pile.uv[i + 1] = cv; }
  const clouds = new Blocks();
  for (let i = 0; i < 22; i++) {
    const [cx, cy, cz] = [Math.round(-50 + 160 * roll(i * 1.9)), i < 14 ? -9 - Math.round(6 * roll(i)) : 30 + Math.round(9 * roll(i)), Math.round(-50 + 170 * roll(i * 2.7))];
    for (const [k, [w, d]] of [[14, 9], [8, 5]].entries()) for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) clouds.put(cx + x + k * 3, cy + k, cz + z + k * 2, 'sky');
  }
  const ground = pile.mesh(mat);
  const sky = clouds.into(new Pile()).mesh(airy(1.15));
  group.add(ground, far.into(new Pile()).mesh(airy(0.95)), sky);
  const king = new BlockKing(KING, mat, Blocks);
  const hoppers = new Hoppers(MEADOWS, [cu, cv], map);
  const fallsAt = [9, 7.96, 42.02];
  const falls = new Steady('foss', [9, 6, 42.5], { level: 0.35, reach: 3 });
  group.add(king.group, hoppers.mesh, pour(fallsAt, { wide: 1.9, out: 1.1, fall: 45 }));

  const add = (p, name, step) => { const m = new THREE.Mesh(loose(p.x1 - p.x0, p.thick, p.z1 - p.z0, name, step), mat); m.position.set((p.x0 + p.x1) / 2, p.h0, (p.z0 + p.z1) / 2); group.add(m); return m; };
  const beats = bane.beats.map((p) => [p, add(p, 'slag')]);
  const crumbles = bane.crumbles.map((p) => [p, add(p, 'sprukket')]);
  const used = {};
  const bonks = bane.bonks.map((p) => [p, add(p, 'utrop')]);
  const door = add(bane.door, 'planke');
  const pads = PADS.map(([x, z, h]) => {
    const m = new THREE.Mesh(loose(1.6, 0.16, 1.6, 'krem', 2), mat);
    m.position.set(x, h + 0.17, z);
    const foot = new THREE.Mesh(loose(1.1, 0.1, 1.1, 'stein', 2), mat);
    foot.position.set(x, h + 0.07, z);
    group.add(m, foot);
    return [m, h];
  });
  const plates = ARROWS.map(([x, z, turn]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.5), arrow(turn));
    m.position.set(x, 9.04, z);
    group.add(m);
    return m;
  });

  // Lysene på kaken, og sola, som selvsagt er firkantet.
  const candles = new Pile();
  const flames = [];
  for (const [x, z, y] of [[5.6, 31.6, 10], [13.4, 31.6, 10], [5.6, 39.4, 10], [13.4, 39.4, 10], [7.5, 33.5, 12], [11.5, 33.5, 12], [7.5, 37.5, 12], [11.5, 37.5, 12]]) {
    for (let k = 0; k < 5; k++) candles.box([x, y + 0.1 + k * 0.2, z], [0.2, 0.2, 0.2], { tint: k % 2 ? [1, 1, 1] : [0.95, 0.35, 0.45] });
    flames.push({ place: [x, y + 1.02, z, roll(x + z)], size: [0.4, 0.6] });
  }
  for (let i = 0; i < candles.uv.length; i += 2) { candles.uv[i] = cu; candles.uv[i + 1] = cv; }
  const fire = look.billboards(flames.map((f) => ({ ...f, place: [f.place[0], f.place[1] + 0.2, f.place[2], f.place[3]] })), look.flame());
  fire.renderOrder = 11;
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ color: '#fff3c4', depthWrite: false, fog: false }));
  sun.position.set(30 - 100, 8 + 144, 36 + 96);
  sun.lookAt(30, 8, 36);
  sun.renderOrder = 11;
  group.add(candles.mesh(mat), fire, sun);

  const pixel = '900 {}px ui-monospace, Menlo, Consolas, monospace';
  const words = [
    [sign(['PRESS F'], { wide: 0.9, high: 0.4, board: '#7d8088', ink: '#26282e', font: pixel }), [34, 8.55, 63 - 0.02], Math.PI, null],
    [sign(['THE CAKE IS', 'A BANANA'], { wide: 1.7, high: 0.8, font: pixel }), [15.2, 8.95, 38.5], Math.PI / 2, 8],
    [sign(["DON'T", 'DIG DOWN'], { wide: 1.3, high: 0.75, font: pixel, tilt: 0.05 }), [28, 8.95, 32.6], 0.4, 8],
    [sign(['↑ ↓ ← →'], { wide: 2.2, high: 0.7, board: '#5d6068', ink: '#ffe2a0', font: pixel }), [28, 5.6, 35.96], Math.PI, null],
    [sign(['PASSWORD?'], { wide: 1.5, high: 0.5, font: pixel }), [53.5, 12.45, 35.05], 0, null],
    [sign(['STILL NOT', 'THE TOP'], { wide: 1.4, high: 0.75, font: pixel }), [27.8, 14.95, 9.6], 0.3, 14],
  ];
  const posts = new Pile();
  for (const [m, [x, y, z], turn, low] of words) {
    m.position.set(x, y, z);
    m.rotation.y = turn;
    group.add(m);
    if (low !== null) posts.box([x - Math.sin(turn) * 0.08, (y + low) / 2, z - Math.cos(turn) * 0.08], [0.12, y - low + 0.4, 0.12], { tint: [0.62, 0.46, 0.3] });
  }
  for (let i = 0; i < posts.uv.length; i += 2) { posts.uv[i] = cu; posts.uv[i + 1] = cv; }
  // Bjelken lianen henger i, med klosser i hver ende.
  posts.box([19, 14.75, 36], [0.5, 0.5, 14], { tint: [0.62, 0.46, 0.3] });
  for (let i = posts.uv.length - 48; i < posts.uv.length; i += 2) { posts.uv[i] = cu; posts.uv[i + 1] = cv; }
  group.add(posts.mesh(mat));
  const ends = new Blocks();
  for (const z of [27, 42]) { ends.fill([17, 21, 13, 16, z, z + 4, 'lov']); ends.fill([18, 20, 16, 17, z + 1, z + 3, 'lov']); }
  const crowns = ends.into(new Pile()).mesh(mat);
  group.add(crowns);
  const shade = new Shade(renderer, [ground, crowns, ...king.still].map(({ geometry }) => ({ geometry })), new THREE.Vector3(30, 9, 36), MOODS.klosser.way, 46);

  const knot = new THREE.BoxGeometry(0.2, 0.2, 0.2);
  knot.setAttribute('tint', new THREE.Float32BufferAttribute(new Float32Array(knot.attributes.position.count * 3).fill(0.9), 3));
  const bits = new Bits([[0.2, 0.5, 0.07], [0.3, 0.6, 0.1], [0.38, 0.2, 0.09]], { size: 0.06, fall: 2 });
  group.add(bits.mesh);
  bane.shed = (at, many, wide) => bits.burst(at, many, 0.9, wide);
  bane.vines = { grabbed: (at) => { bits.burst(at, 10, 0.9); sounding(bane.game.sound, 'blader', at.toArray(), { level: 0.6, reach: 2 }); }, rope: grit(bark, { pale: 0.1, bright: 4.2 }), grip: { geometry: knot, material: gritMany(bark, { pale: 0.1, bright: 4.2 }) } };

  const world = await finish(bane, renderer, group, { mood: 'klosser', fog: [0.6, 0.72, 0.84], dispose: () => { shade.dispose(); falls.dispose(); }, update: (delta) => {
    const time = bane.clock?.() ?? 0;
    sky.position.x = 14 * Math.sin(time * 0.012);
    if (bane.game) { king.update(delta, time, bane); hoppers.update(delta, bane.game); falls.update(bane.game); }
    for (const [p, m] of beats) { const k = present(time, p.off); m.visible = k > 0; m.scale.setScalar(0.4 + 0.6 * k); }
    for (const [p, m] of crumbles) {
      const t = p.gone ? 1 : 0;
      m.visible = !p.gone || AWAY - p.rest < 0.6;
      m.position.y = p.h0 - (p.gone ? 9.8 * 0.5 * (AWAY - p.rest) ** 2 * 3 : 0);
      m.position.x = (p.x0 + p.x1) / 2 + (p.worn && !t ? 0.03 * Math.sin(time * 34) : 0);
    }
    for (const [p, m] of bonks) {
      m.position.y = p.h0 + (p.hop < 0.3 ? 0.28 * Math.sin((p.hop / 0.3) * Math.PI) : 0);
      if (p.used && !used[p.what]) { used[p.what] = true; m.geometry.dispose(); m.geometry = loose(1, 1, 1, 'tom'); }
    }
    door.position.y += ((bane.door.gone ? 8.99 : bane.door.h0) - door.position.y) * Math.min(1, delta * 2.4);
    pads.forEach(([m, h], i) => { const age = bane.sprung?.[0] === i ? time - bane.sprung[1] : 9; m.position.y = h + 0.17 + (age < 0.7 ? 0.4 * Math.exp(-age * 5) * Math.cos(age * 18) : 0); });
    plates.forEach((m, i) => { m.position.y = 9.04 - (i < bane.pressed ? 0.05 : 0); });
  } });
  const { use } = world;
  world.use = () => { use.call(world); shade.use(); };
  return world;
}
