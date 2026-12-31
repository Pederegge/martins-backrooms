// Klosseverdenen: den tredje hemmelige verdenen. Små øyer av malte treklosser, høyt over skyene i solskinn.
// Noen klosser kommer og går, noen smuldrer når du står på dem, og noen har noe inni seg hvis du dunker hodet eller hånden i dem.
import * as THREE from 'three';
import * as look from './flater.js';
import { blockLand } from './langtned.js';
import { Height, Secret, finish, fling } from './hemmelig.js';
import { sign } from './skilt.js';
import { MOODS, Pile, grit, gritMany, picture } from './ruinlys.js';
import { Shade, blocky } from './dagslys.js';
import { Bits, Steady, pour } from './dyr.js';
import { BlockKing, Hoppers } from './klossape.js';
import { Blocks, GRID, board, crownOf, lay, paintedMap, rounded, spotOn, tinted, trunkOf } from './treklosser.js';
import { rollB as roll } from './smaatt.js';

const [WIDE, LONG] = [60, 70];
const START = { x: 14, y: 29, turn: 0 };

MOODS.klosser = { low: [0.4, 0.62, 0.9], glow: [0.95, 0.88, 0.78], high: [0.07, 0.25, 0.68], sun: [1.75, 1.5, 1.12], soft: [0.52, 0.6, 0.72], way: [-0.5, 0.72, 0.48], thick: 0.0034 };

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
// Beina og føttene til klossapen, som du møter foran magen.
const LEGS = [45.8, 51.8].flatMap((x) => [[x, x + 2.4, 8, 9.8, 16, 18.4], [x, x + 2.4, 8, 10.4, 18.3, 18.9]]);
// Armene til den store apen når de henger: x0, x1, y0, y1, z0, z1. Først den med bananen, så den som vinker.
const ARMS = [[[44.2, 46.6, 9.2, 16.6, 17.6, 19.2], [43.8, 46.4, 10, 15.4, 11.6, 14.2], [44, 46.4, 9.6, 11.6, 14.2, 17.6]], [[53.6, 56.4, 10, 15.4, 11.6, 14.2], [53.6, 56, 9.6, 11.6, 14.2, 17.6]]];
// Lysene på kaken: midten, bunnen og toppen.
const CANDLES = [[5.6, 31.6, 10], [13.4, 31.6, 10], [5.6, 39.4, 10], [13.4, 39.4, 10], [7.5, 33.5, 12], [11.5, 33.5, 12], [7.5, 37.5, 12], [11.5, 37.5, 12]];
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
const BONKS = [{ at: [34.3, 59.2], what: 'nei' }, { at: [34.3, 61.2], what: 'ape' }, { at: [32, 57], what: 'nugget' }];
const UNDER = 1.5;        // så høyt over bakken er undersiden av dem
// Trampolinene: midten, høyden, farten oppover og farten bortover som [x, z].
const PADS = [[39.5, 33, 4, 10.6, [-2.4, 0]], [30, 29.2, 8, 9.6, [0, -3.3]], [30, 20.4, 11, 9.4, [0, -3.4]]];
// Platene med tegn på, i rekkefølgen de skal tråkkes på.
const PLATES = [[48.5, 32.5], [48.5, 39.5], [46.5, 36], [50.5, 36]];
const DOOR = [53, 54, 9, 12, 34, 35];

const NUGGETS = [
  { at: [32, 8.75, 58.4], shut: true, hint: 'Hit the block\nwith a hand on it!', via: (bane) => (bane.bonks.find((b) => b.what === 'nugget').used ? null : [32, 9.4, 57]) }, // kommer ut av klossen
  { at: [32.6, 4.8, 31], hint: 'Look down the hole!', via: (bane, { head }) => (head.y > 7.5 ? [26, 7.6, 32] : null) },    // i hulen
  { at: [9.5, 13.8, 35.5], hint: 'Climb the cake!' },  // på toppen av kaken
  { at: [53.5, 9.8, 31.4], hint: 'Open the door! Step on\nsun, moon, star, leaf.', via: (bane) => (bane.door.gone ? null : [PLATES[bane.pressed][0], 9.8, PLATES[bane.pressed][1]]) },  // i det låste rommet
  { at: [26.5, 21.8, 7.4], hint: 'Climb the tallest tree!' },  // i det høyeste treet
];
const VINES = [{ x: 19, y: 14.6, z: 36, long: 6.45, wide: 2.8, way: [1, 0], thick: 0.05 }];

const box = ([x0, x1, y0, y1, z0, z1]) => ({ x0, x1, z0, z1, h0: y1, h1: y1, along: 'x', solid: true, thick: y1 - y0 });

export function map() {
  const flat = ([x0, x1, h, z0, z1]) => ({ ...box([x0, x1, h - 1, h, z0, z1]), moves: true });
  const beats = BEATS.map((b) => ({ ...flat(b), off: b[5] }));
  const crumbles = CRUMBLES.map((b) => ({ ...flat(b), worn: 0, rest: 0 }));
  const bonks = BONKS.map(({ at: [x, z], what }) => ({ ...box([x - 0.5, x + 0.5, 8 + UNDER, 9 + UNDER, z - 0.5, z + 0.5]), what, hop: 9 }));
  const door = box(DOOR);
  // Den store apen: hodet som snur seg, og armene. De er borte mens den løfter dem.
  const head = [[47.4, 52.6, 15, 20.6, 11.6, 16.2], [48, 52, 15, 20.6, 16.2, 17], [48, 52, 15, 20.6, 10.8, 11.6], [48.2, 51.8, 20.6, 21.2, 12.3, 14.1], [48.2, 51.8, 20.6, 21.9, 14.1, 14.7], [48.2, 51.8, 20.6, 21.9, 11.7, 12.3]].map(box);
  const arms = ARMS.map((arm) => arm.map(box));
  const bane = new Height({
    name: 'Block world', key: 'klosser', wide: WIDE / 2, long: LONG / 2, kill: 0.5, roof: 26, open: [[0, 0, WIDE, LONG]], start: START,
    pieces: [...BLOCKS.map(box), box([46, 54, 8, 15, 11, 16]), ...LEGS.map(box), ...head, ...arms.flat(), ...beats, ...crumbles, ...bonks, door],
    trunks: CANDLES.map(([x, z, y]) => ({ x, z, r: 0.1, low: y, top: y + 1 })),
    things: [{ type: 'portal', x: 14, y: 31, turn: 0, colour: 'varm', to: 'martins-kart' }, { type: 'portal', x: 15, y: 3, turn: 2, colour: 'varm', to: 'martins-kart' }],
  });
  Object.assign(bane, { beats, crumbles, bonks, door, kingArms: arms, air: 'lek', pressed: 0 });
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new Secret(quest, { hello: 'Everything is blocks!', nuggets: NUGGETS, chest: { at: [26.9, 55.2], turn: 0.5 }, slings: { list: VINES, ...bane.vines }, tick, setup: (secret) => { bane.clock = () => secret.time; } });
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
    if (before && !p.gone && Math.hypot(head.x - 30, head.z - 49) < 9) game.sound.from('knapp', [p.x0 + 1.5, 8, p.z0 + 1.3], { level: 0.5, rate: p.off ? 1.2 : 0.9, reach: 5 });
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
    fling(game, [ax, up, az]);
    game.sound.from('spenn', [x, h, z], { level: 1, rate: 0.8, reach: 5 });
    game.shudder(0.9, 120);
  }
  // Platene. Feil plate, og du må begynne på nytt.
  let on = null;
  if (under && under.h0 === 9) for (const [i, [x, z]] of PLATES.entries()) if (Math.abs(head.x - x) < 0.75 && Math.abs(head.z - z) < 0.75) on = i;
  if (on !== null && on !== bane.on_ && !bane.door.gone) {
    bane.pressed = on === bane.pressed ? on + 1 : Number(on === 0);
    game.sound.from('knapp', [PLATES[on][0], 9, PLATES[on][1]], { level: 0.9, rate: 0.8 + 0.2 * bane.pressed, reach: 3 });
    game.shudder(0.4, 40);
    if (bane.pressed === PLATES.length) { bane.door.gone = true; game.sound.from('port', [53.5, 10, 34.5], { level: 1, rate: 1.4, reach: 8 }); game.sound.once('ping'); }
  }
  bane.on_ = on;
}

async function build(bane, renderer) {
  const bark = await picture('bark', { renderer });
  const group = new THREE.Group();
  const map = paintedMap();
  const mat = blocky(grit(map, { pale: 0, bright: 1.05, side: THREE.FrontSide }), GRID);
  const airy = (bright) => blocky(grit(map, { pale: 0, bright, side: THREE.FrontSide }), GRID, { shade: false });
  const all = new Blocks();
  all.fill(POOL);
  const round = new Pile(); // trær, blomster og alt annet som er rundt
  for (const [n, b] of BLOCKS.entries()) if (b[6] === 'stokk') trunkOf(round, b); else if (b[6] === 'lov') crownOf(round, b, n); else all.fill(b);
  // Undersiden av øyene, som smalner av nedover.
  for (const [n, [x0, x1, y0, z0, z1]] of [[24, 36, 6, 54, 66], [22, 38, 3, 28, 44], [45, 56, 7, 29, 43], [4, 16, 6, 28, 42], [27, 33, 10, 19, 25], [24, 36, 12, 5, 17], [42, 58, 6, 7, 24]].entries()) {
    for (let d = 1; d < 9; d++) for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
      const edge = Math.min(x - x0, x1 - 1 - x, z - z0, z1 - 1 - z);
      if (edge + 1.6 * roll(x * 3.1 + z * 7.7 + n) > d * 0.95) all.put(x, y0 - d, z, d + roll(x + z * 3) > 3 ? 'stein' : 'jord');
    }
  }
  // Små øyer langt unna.
  const far = new Blocks();
  const away = new Pile();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.28 + roll(i) * 0.3;
    const [cx, cz, cy, r] = [Math.round(30 + Math.sin(a) * (48 + 26 * roll(i * 3))), Math.round(36 + Math.cos(a) * (50 + 26 * roll(i * 3))), Math.round(-2 + 22 * roll(i * 7)), 3 + Math.floor(3 * roll(i * 5))];
    for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) {
      const d = Math.hypot(x, z) + 0.8 * roll(x * 5 + z * 3 + i);
      for (let y = 0; y < (r - d) * 1.3; y++) far.put(cx + x, cy - y, cz + z, y ? (y > 1 ? 'stein' : 'jord') : 'gress');
    }
    if (i % 2) {
      lay(away, new THREE.CylinderGeometry(0.45, 0.5, 3, 10), [cx + 0.5, cy + 2.5, cz + 0.5], '#a87446');
      ['#4f9a63', '#e9b444', '#e3764f'].forEach((colour, k) => lay(away, new THREE.ConeGeometry(2.6 - 0.6 * k, 2.4, 10), [cx + 0.5, cy + 4.6 + 1.5 * k, cz + 0.5], colour));
    }
  }
  const pile = all.into(new Pile());
  // Blomster av tre: en pinne, en skive og en knott.
  const flower = (x, y, z, seed) => {
    const high = 0.22 + 0.22 * roll(seed * 3);
    lay(round, new THREE.CylinderGeometry(0.022, 0.022, high, 4, 1, true), [x, y + high / 2, z], '#4f8a4a');
    lay(round, new THREE.CylinderGeometry(0.1, 0.1, 0.045, 7), [x, y + high, z], ['#e2607c', '#f0f0ea', '#5f8fd0', '#e8794a'][Math.floor(roll(seed * 7) * 4)], { turn: [0.3 * (roll(seed) - 0.5), 0, 0.3 * (roll(seed * 5) - 0.5)] });
    lay(round, new THREE.SphereGeometry(0.042, 5, 3), [x, y + high + 0.03, z], '#f2c13c');
  };
  for (const [n, [x0, x1, , y1, z0, z1, kind]] of BLOCKS.entries()) if (kind === 'gress') for (let i = 0; i < (x1 - x0) * (z1 - z0) * 0.17; i++) {
    const [x, z] = [x0 + (x1 - x0) * roll(i * 1.3 + n), z0 + (z1 - z0) * roll(i * 2.9 + n)];
    // Ikke der plater, trampoliner eller klossapen er.
    if ([...PLATES, ...PADS].some(([a, b]) => Math.abs(x - a) < 1 && Math.abs(z - b) < 1) || Math.hypot(x - KING.at[0], z - KING.at[2]) < 5) continue;
    if (!all.has(Math.floor(x), y1, Math.floor(z)) && all.has(Math.floor(x), y1 - 1, Math.floor(z))) flower(x, y1, z, i + n * 100);
  }
  const [cu, cv] = spotOn('hvit');
  // Skyene har flat bunn og hauger oppå, store i midten og små ytterst.
  const clouds = new Pile();
  for (let i = 0; i < 24; i++) {
    if (i > 3 && i < 15) continue; // bare noen få under deg, så du ser landet helt der nede
    const [cx, cy, cz] = [-50 + 160 * roll(i * 1.9), i < 15 ? -9 - 6 * roll(i) : 30 + 9 * roll(i), -50 + 170 * roll(i * 2.7)];
    const big = 0.85 + 0.6 * roll(i * 4.1);
    for (const [k, [x, z, r]] of [[0, 0, 4.4], [-4.3, 0.8, 3.1], [4.1, -0.6, 3.4], [-7.4, -0.3, 1.9], [7.3, 0.7, 2.1], [1.4, 3, 2.8], [-1.8, -2.9, 2.9]].entries()) {
      const size = r * big * (0.85 + 0.3 * roll(i * 7 + k));
      const g = new THREE.SphereGeometry(1, 8, 5);
      for (let n = 0, q = g.attributes.position; n < q.count; n++) if (q.getY(n) < 0) q.setY(n, q.getY(n) * 0.35);
      g.scale(size, size * 0.86, size).computeVertexNormals();
      const tint = Array.from(g.attributes.position.array).map((_, n, all) => { const up = all[n - (n % 3) + 1] / size; return [0.74, 0.8, 0.92][n % 3] + [0.3, 0.24, 0.12][n % 3] * Math.max(0, up + 0.15); }); // blå under, hvit oppå
      const from = clouds.tint.length;
      lay(clouds, g, [cx + x * big, cy, cz + z * big], '#ffffff');
      for (let n = 0; n < tint.length; n++) clouds.tint[from + n] *= tint[n];
    }
  }
  // Luftballonger av tre og tøy, med striper og en kurv.
  for (const [n, [bx, by, bz, size]] of [[8, 25, 74, 1], [57, 29, 60, 1.25], [-14, 20, 30, 1.5], [74, 22, 24, 1.4], [32, 34, -34, 1.7]].entries()) {
    const shape = [[0.35, -2.5], [0.95, -1.7], [1.75, -0.6], [2, 0.35], [1.8, 1.2], [1.1, 1.95], [0, 2.25]].map(([r, y]) => new THREE.Vector2(r * size, y * size));
    const hues = [['#e2607c', '#f6ead2'], ['#e9b444', '#4f9aa6'], ['#5b8fd6', '#f6ead2'], ['#4f9a63', '#e9b444'], ['#e8794a', '#f6ead2']][n];
    for (let k = 0; k < 10; k++) lay(clouds, new THREE.LatheGeometry(shape, 1, k * 0.6283, 0.6283), [bx, by, bz], hues[k % 2]);
    lay(clouds, new THREE.CylinderGeometry(0.42 * size, 0.34 * size, 0.55 * size, 10), [bx, by - 3.7 * size, bz], '#a87446');
    lay(clouds, new THREE.TorusGeometry(0.42 * size, 0.05 * size, 4, 10).rotateX(Math.PI / 2), [bx, by - 3.42 * size, bz], '#f3ead6');
    for (let k = 0; k < 4; k++) lay(clouds, new THREE.CylinderGeometry(0.025 * size, 0.025 * size, 1.1 * size, 4), [bx + 0.36 * size * Math.sin(k * 1.571), by - 2.93 * size, bz + 0.36 * size * Math.cos(k * 1.571)], '#7a5230');
  }
  // En regnbue av buede treklosser, langt bak øyene.
  for (const [k, hue] of ['#d9574a', '#e8944a', '#e9c044', '#58a366', '#4f8fc0', '#7a62b0'].entries()) lay(away, new THREE.RingGeometry(20 - k * 1.7, 21.55 - k * 1.7, 26, 1, 0, Math.PI), [30, -1, -17], hue);
  // Leker på kantene av øyene: buer, stabletårn, snurrebasser, dominorekker og små hus. Alle er lave nok til å gå over.
  const hue = (n) => ['#e2607c', '#e9b444', '#4f9aa6', '#58a366', '#e8794a', '#7a62b0'][Math.floor(roll(n) * 6)];
  const toy = (kind, x, y, z, n) => {
    const [c, s] = [Math.cos(n), Math.sin(n)], put = (g, a, up, b, colour, turn = [0, n, 0]) => lay(round, g, [x + a * c + b * s, y + up, z - a * s + b * c], colour, { turn });
    if (kind === 0) { for (const [k, r] of [0.3, 0.2].entries()) put(new THREE.TorusGeometry(r, 0.047, 4, 7, Math.PI), 0, 0.02, 0, hue(n + k)); }
    else if (kind === 1) { for (let k = 0; k < 4; k++) put(new THREE.CylinderGeometry(0.17 - 0.035 * k, 0.185 - 0.035 * k, 0.075, 8), 0, 0.04 + 0.08 * k, 0, hue(n * 3 + k)); put(new THREE.SphereGeometry(0.05, 7, 5), 0, 0.37, 0, '#f3ead6'); }
    else if (kind === 2) { put(new THREE.LatheGeometry([[0, 0], [0.16, 0.16], [0.17, 0.2], [0.03, 0.23], [0.025, 0.34], [0, 0.35]].map((q) => new THREE.Vector2(...q)), 12), 0, 0.03, 0, hue(n), [0.42, n, 0]); }
    else if (kind === 3) { for (let k = 0; k < 6; k++) put(new THREE.BoxGeometry(0.035, 0.22, 0.11), k * 0.13 - 0.33, 0.105 - (k > 3 ? 0.025 : 0), 0, k % 2 ? '#f3ead6' : hue(n), [0, n, k > 3 ? -0.55 : 0]); }
    else { put(new THREE.BoxGeometry(0.26, 0.22, 0.22), 0, 0.11, 0, '#f3ead6'); put(new THREE.CylinderGeometry(0.0, 0.22, 0.16, 4), 0, 0.3, 0, hue(n), [0, n + 0.785, 0]); put(new THREE.BoxGeometry(0.07, 0.12, 0.01), 0, 0.06, 0.113, '#7a5230'); }
  };
  for (const [n, [x0, x1, , y1, z0, z1, kind]] of BLOCKS.entries()) if (kind === 'gress' && x1 - x0 > 4) for (let i = 0; i < (x1 - x0 + z1 - z0) * 0.42; i++) {
    const [t, s] = [roll(i * 2.3 + n * 7), Math.floor(roll(i * 5.1 + n) * 4)];
    const [x, z] = s < 2 ? [x0 + 0.6 + (x1 - x0 - 1.2) * t, s ? z1 - 0.55 : z0 + 0.55] : [s === 2 ? x0 + 0.55 : x1 - 0.55, z0 + 0.6 + (z1 - z0 - 1.2) * t];
    if ([...PLATES, ...PADS].some(([a, b]) => Math.abs(x - a) < 1.4 && Math.abs(z - b) < 1.4) || Math.hypot(x - KING.at[0], z - KING.at[2]) < 5 || Math.hypot(x - 26.9, z - 55.2) < 2) continue;
    if (!all.has(Math.floor(x), y1, Math.floor(z)) && all.has(Math.floor(x), y1 - 1, Math.floor(z))) toy(Math.floor(roll(i * 3.7 + n * 3) * 5), x, y1, z, i * 1.7 + n * 3);
  }
  const ground = pile.mesh(mat);
  const sky = clouds.mesh(airy(1.15));
  group.add(ground, far.into(away, 0).mesh(airy(0.95)), sky, blockLand());
  const king = new BlockKing(KING, mat, Blocks);
  const hoppers = new Hoppers(MEADOWS, [cu, cv], map);
  const fallsAt = [9, 7.96, 42.02];
  const falls = new Steady('foss', [9, 6, 42.5], { level: 0.35, reach: 3 });
  group.add(king.group, hoppers.mesh, pour(fallsAt, { wide: 1.9, out: 1.1, fall: 45 }));

  // En løs kloss med midten i toppen.
  const loose = (wide, high, deep, more) => rounded(wide, high, deep, more).translate(0, -high / 2, 0);
  const add = (p, more) => { const m = new THREE.Mesh(loose(p.x1 - p.x0, p.thick, p.z1 - p.z0, { round: 0.12, ...more }), mat); m.position.set((p.x0 + p.x1) / 2, p.h0, (p.z0 + p.z1) / 2); group.add(m); return m; };
  const beats = bane.beats.map((p) => [p, add(p, { name: 'prikker', colour: '#5b8fd6' })]);
  const crumbles = bane.crumbles.map((p) => [p, add(p, { name: 'sprukket' })]);
  const used = {};
  const bonks = bane.bonks.map((p) => [p, add(p, { name: 'hånd' })]);
  const door = add(bane.door, { name: 'dør', round: 0.05 });
  const pads = PADS.map(([x, z, h], i) => {
    const drum = new Pile();
    lay(drum, new THREE.CylinderGeometry(0.78, 0.78, 0.08, 28), [0, -0.04, 0], ['#e2607c', '#e9b444', '#4f9aa6'][i]);
    lay(drum, new THREE.TorusGeometry(0.78, 0.055, 8, 32).rotateX(Math.PI / 2), [0, -0.045, 0], '#f3ead6');
    lay(drum, new THREE.CylinderGeometry(0.2, 0.2, 0.02, 16), [0, 0.005, 0], '#f3ead6');
    const m = drum.mesh(mat);
    m.position.set(x, h + 0.17, z);
    lay(round, new THREE.CylinderGeometry(0.62, 0.68, 0.1, 24), [x, h + 0.05, z], '#a87446');
    group.add(m);
    return [m, h];
  });
  const plates = PLATES.map(([x, z], i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.5), board([i]));
    m.position.set(x, 9.04, z);
    group.add(m);
    return m;
  });

  // Lysene på kaken, og sola.
  const flames = [];
  for (const [x, z, y] of CANDLES) {
    for (let k = 0; k < 5; k++) lay(round, new THREE.CylinderGeometry(0.1, 0.1, 0.2, 12), [x, y + 0.1 + k * 0.2, z], k % 2 ? '#fbf6ea' : '#4f9aa6');
    flames.push({ place: [x, y + 1.02, z, roll(x + z)], size: [0.4, 0.6] });
  }
  const fire = look.billboards(flames.map((f) => ({ ...f, place: [f.place[0], f.place[1] + 0.2, f.place[2], f.place[3]] })), look.flame());
  fire.renderOrder = 11;
  const sun = new THREE.Mesh(new THREE.CircleGeometry(13, 40), new THREE.MeshBasicMaterial({ color: '#fff3c4', depthWrite: false, fog: false }));
  sun.position.set(30 - 100, 8 + 144, 36 + 96);
  sun.lookAt(30, 8, 36);
  sun.renderOrder = 11;
  group.add(fire, sun);

  const font_ = "900 {}px ui-rounded, 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif";
  const order = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 0.06), board([0, 1, 2, 3]));
  const words = [
    [sign(['HANDS UP!'], { wide: 0.9, high: 0.4, board: '#f0dfb8', ink: '#23605d', font: font_ }), [34, 8.55, 63 - 0.02], Math.PI, null],
    [sign(['ONE SLICE', 'PER APE'], { wide: 1.7, high: 0.8, board: '#e2607c', ink: '#fff6e4', font: font_ }), [15.2, 8.95, 38.5], Math.PI / 2, 8],
    [sign(['NOTHING', 'DOWN HERE'], { wide: 1.3, high: 0.75, board: '#4d87b5', ink: '#fff6e4', font: font_, tilt: 0.05 }), [28, 8.95, 32.6], 0.4, 8],
    [order, [28, 5.6, 35.96], Math.PI, null],
    [sign(['APES ONLY'], { wide: 1.5, high: 0.5, board: '#f0dfb8', ink: '#5a3f8c', font: font_ }), [53.5, 12.45, 35.05], 0, null],
    [sign(['STILL NOT', 'THE TOP'], { wide: 1.4, high: 0.75, board: '#e9b444', ink: '#4a2f16', font: font_ }), [27.8, 14.95, 9.6], 0.3, 14],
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
  for (const [i, z] of [27, 42].entries()) { crownOf(round, [17, 21, 13, 16, z, z + 4], i * 2); crownOf(round, [18, 20, 16, 17, z + 1, z + 3], i * 2 + 1); }
  const crowns = round.mesh(mat);
  group.add(crowns);
  const shade = new Shade(renderer, [ground, crowns, ...king.still].map(({ geometry }) => ({ geometry })), new THREE.Vector3(30, 9, 36), MOODS.klosser.way, 46);

  const knot = tinted(new THREE.SphereGeometry(0.12, 14, 10), [0.9, 0.9, 0.9]);
  const bits = new Bits([[0.24, 0.48, 0.15], [0.76, 0.4, 0.06], [0.7, 0.15, 0.08]], { size: 0.06, fall: 2 });
  group.add(bits.mesh);
  bane.shed = (at, many, wide) => bits.burst(at, many, 0.9, wide);
  bane.vines = { grabbed: (at) => { bits.burst(at, 10, 0.9); bane.game.sound?.from('blader', at.toArray(), { level: 0.6, reach: 2 }); }, rope: grit(bark, { pale: 0.1, bright: 4.2 }), grip: { geometry: knot, material: gritMany(bark, { pale: 0.1, bright: 4.2 }) } };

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
      if (p.used && !used[p.what]) { used[p.what] = true; m.geometry.dispose(); m.geometry = loose(1, 1, 1, { name: 'tom', round: 0.12 }); }
    }
    door.position.y += ((bane.door.gone ? 8.99 : bane.door.h0) - door.position.y) * Math.min(1, delta * 2.4);
    pads.forEach(([m, h], i) => { const age = bane.sprung?.[0] === i ? time - bane.sprung[1] : 9; m.position.y = h + 0.17 + (age < 0.7 ? 0.4 * Math.exp(-age * 5) * Math.cos(age * 18) : 0); });
    plates.forEach((m, i) => { m.position.y = 9.04 - (i < bane.pressed ? 0.05 : 0); });
  } });
  const { use } = world;
  world.use = () => { use.call(world); shade.use(); };
  return world;
}
