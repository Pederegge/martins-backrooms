// Kokosnøttkastingen: ett minutt på et dekk i tretoppene, og så mange blinker som mulig. Alle kaster samtidig, og den med flest poeng vinner.
// Tallene står som COCONUTS i lett.js, og apene som kaster sammen med deg i kastere.js. Rundene er like vanskelige hver gang, så poengene kan sammenlignes.
import * as THREE from 'three';
import * as look from './flater.js';
import { Shade, leafy, mist, rich, shafts, trunk } from './dagslys.js';
import { Bits, Parrots, Steady, butterflies, idol, loadBeasts, pour } from './dyr.js';
import { Height, finish } from './hemmelig.js';
import { Throwing } from './kast.js';
import { Throwers } from './kastere.js';
import { COCONUTS as C } from './lett.js';
import { rules } from './nivaa.js';
import { NutSight, landing } from './nottesikte.js';
import { beat, giveBack, recordOf, setAside } from './moduser.js';
import { DUSTY, MOODS, Pile, air, falling, grit, picture } from './ruinlys.js';
import { RICH } from './svake.js';
import * as style from './tavlestil.js';
import { enter, leaderOf, openList } from './toppliste.js';
import { pick as choice } from './valg.js';
import { bush, leaf, planks } from './tretopp.js';
import { CoconutNet } from './kokosnett.js';
import { outside } from './vakter.js';
import { between, pick, rollB as roll } from './smaatt.js';

const [WIDE, LONG] = [66, 64];
const FAR = 260;
const DOWN = -64;          // så langt ned går stammene
const FALL = 9;            // slik kokosnøttene faller, det samme som i kast.js
const START = { x: 16, y: 23, turn: 0 };
const DECK = [28, 38, 42, 57, 10]; // dekket du står på: x0, x1, z0, z1 og høyden
const MIDDLE = 33;
const COUNTS = 3.2;
const [SETTLES, LATE, FIRST] = [0.8, 6, 6.5]; // sekunder før nedtellingen når du kommer, det samme når apene ikke er hentet, og så lang er den første, så du rekker å kaste litt
const BOARD = [MIDDLE, 15.5, 36.4];
const DOTS = [1152, 453]; // punkter på tavla
const GONG = [MIDDLE, 11.7, 34.5];
const KING = { at: [MIDDLE, 14.3, 12], size: 8.4, turn: 0 };

MOODS.kokos = { low: [0.26, 0.2, 0.15], glow: [1.15, 0.62, 0.3], high: [0.16, 0.24, 0.36], sun: [2.7, 1.6, 0.8], soft: [0.26, 0.27, 0.27], way: [0.55, 0.42, -0.6], thick: 0.0085 };

const POST = 0.98;         // så høyt over dekket sitt er midten av de som står

// Plassene blinkene kan komme fram. De som står, vipper opp fra et lite dekk. De som henger, slippes ned fra løvet.
const STANDS = [[28.6, 10.1, 36.4], [37.4, 10.1, 36.4], [24.6, 11.4, 31], [33, 10.5, 30.6], [41.4, 11.4, 31], [20.8, 13, 24.6], [29.4, 12.9, 23], [36.6, 12.9, 23], [45.2, 13, 24.6]];
const HANGS = [[30.6, 13.1, 34.8], [35.4, 13.1, 34.8], [26.4, 14.3, 29], [39.6, 14.3, 29], [31.2, 15.4, 25], [34.8, 15.4, 25], [23.4, 16.2, 23.4], [42.6, 16.2, 23.4]];
const SPOTS = [...STANDS.map((at) => ({ at: [at[0], at[1] + POST, at[2]], stand: true })), ...HANGS.map((at) => ({ at }))]
  .map((s) => ({ ...s, far: Math.hypot(s.at[0] - MIDDLE, s.at[2] - 46) })).sort((a, b) => a.far - b.far);
const ABOVE = 7;           // så høyt over blinken går tauet

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;

// Skytebanen og mesterskapet er valg ved siden av kastingen, se skytebane.js og mesterskap.js.
export async function map() {
  const play = choice('kokos', 'play');
  if (play === 'throw') return deck();
  return (play === 'cup' ? await import('./mesterskap.js') : await import('./skytebane.js')).map();
}

function deck() {
  const [x0, x1, z0, z1, h] = DECK;
  const bane = new Height({
    name: 'Coconut throw', key: 'kokos', wide: WIDE / 2, long: LONG / 2, kill: 1, roof: 27, open: [[2, 4, WIDE - 2, LONG - 2]], start: START,
    pieces: [{ x0, x1, z0, z1, h0: h, h1: h, along: 'x', solid: false }],
    walls: [[x0, z0, x1, z0, h + 1.5], [x0, z0, x0, z1, h + 1.5], [x1, z0, x1, z1, h + 1.5], [x0, z1, x1, z1, h + 1.5]],
    things: [{ type: 'portal', x: 16, y: 27, turn: 0, colour: 'varm', to: 'martins-kart' }],
  });
  bane.air = 'tre';
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new Coconuts(quest);
  return bane;
}

// --- Slik det ser ut ---

async function build(bane, renderer) {
  const [leaves, bark, plank, beasts] = await Promise.all([picture('jungel-blader', { repeat: false, renderer }), picture('bark', { renderer, along: 4 }), picture('hus-gulv', { renderer, along: 4 }), loadBeasts()]);
  const group = new THREE.Group();
  const mats = { bark: rich(grit(bark, { pale: 0.25, bright: 3.4, side: THREE.FrontSide }), { relief: 0.05, moss: 0.6, worn: 0.4 }), wood: rich(grit(plank, { pale: 0.55, bright: 2.3 }), { relief: 0.022, moss: 0.24, worn: 0.35 }), leaf: leafy(leaves, { bright: 1.6 }),
    // Det du skal treffe og kaste, er malt og står i motlys, så det får mer lys enn treverket rundt.
    paint: grit(plank, { pale: 0.8, bright: 5.4 }), nut: grit(bark, { pale: 0.12, bright: 5 }) };
  const [trunks, wood, green, nuts] = [new Pile(), new Pile(), new Pile(), new Pile()];
  const decks = [DECK, ...STANDS.map(([x, y, z], i) => [x - 0.95 - 0.2 * roll(i), x + 0.95 + 0.2 * roll(i + 4), z - 0.8, z + 0.7, y])];
  decks.forEach((d, n) => {
    const [cx, cz, w, deep] = planks(wood, trunks, d, n + 40);
    for (let i = 0; i < 3 + w * 0.5; i++) {
      const a = roll(n * 7 + i * 2.3) * 6.28;
      bush(green, [cx + Math.cos(a) * w * 0.42, d[4] - (n ? 1.1 : 1.7) - 2 * roll(n + i), cz + Math.sin(a) * deep * 0.42], n ? 1.2 : 1.9, 6, n * 50 + i * 9, 0.75);
    }
  });
  rails(wood, trunks, green, nuts);
  // Greinene blinkene henger i, og løvtaket som skjuler dem.
  for (const [n, [x0, x1, y, z]] of [[27, 39, 0, 34.8], [22, 44, 1, 29], [20, 46, 1.4, 24.3]].entries()) {
    const high = 13.1 + ABOVE - 0.6 + y;
    trunks.rod([x0 - 6, high + 0.6, z], [x1 + 6, high, z], 0.32, [0.95, 0.9, 0.8], 8);
    const many = Math.round((x1 - x0) / 1.3);
    for (let i = 0; i <= many; i++) bush(green, [x0 + ((x1 - x0) * i) / many, high + 0.1 + 0.8 * roll(i + n), z + 0.5 * (roll(i * 3) - 0.5)], 2.5, 7, n * 60 + i * 19 + 900);
  }
  // Stolpene og tauene tavla henger i.
  const [bx, by, bz] = BOARD;
  for (const s of [-1, 1]) trunks.rod([bx + s * 2.7, by + 1, bz], [bx + s * 2.6, 20.6, bz - 1.4], 0.03, [1.4, 1.15, 0.8], 5);
  // Skogen rundt, med åpent rom foran deg.
  const around = [];
  for (let i = 0; i < 230 && around.length < 54; i++) {
    const [x, z] = [-22 + 110 * roll(i * 1.31), -22 + 100 * roll(i * 2.17 + 3)];
    const lane = 7 + Math.max(0, 46 - z) * 0.46; // blinkene skal synes
    if ((Math.abs(x - MIDDLE) < lane && z > 16) || (Math.abs(x - MIDDLE) < 13 && z <= 20) || (z > 40 && Math.abs(x - MIDDLE) < 8.5 && z < 60) || around.some(([a, b]) => Math.hypot(a - x, b - z) < 5.6)) continue;
    const r = 0.8 + 1.1 * roll(i + 9);
    around.push([x, z, r]);
    trunk(trunks, x, z, r, DOWN, 62, i, { sides: 13 });
    for (let k = 0; k < 6; k++) {
      const a = roll(i * 3 + k) * 6.28;
      const y = k < 2 ? 3 + 7 * roll(i + k * 3) : 17 + 12 * roll(i * 2 + k);
      const out = r + 1.5 + 2.5 * roll(i + k * 7);
      trunks.rod([x, y - 1.2, z], [x + Math.cos(a) * out, y, z + Math.sin(a) * out], 0.16, [0.9, 0.86, 0.78], 5);
      bush(green, [x + Math.cos(a) * out, y, z + Math.sin(a) * out], 3.4, 8, i * 40 + k * 11, 0.85);
    }
  }
  for (let i = 0; i < 80; i++) bush(green, [-6 + 78 * roll(i * 1.9), -5 - 7 * roll(i * 3.1), -6 + 76 * roll(i * 2.3)], 5.5, 5, i * 31 + 4000, 0.55);

  bane.stops = stopper(decks.slice(1), around);

  // Apekongen ser på. Øynene lyser når du har mange treff på rad.
  const [kx, ky, kz] = KING.at;
  const rock = new Pile();
  trunk(rock, kx, kz - 2.6, 7.4, DOWN, ky - 4.4, 77, { sides: 22, flare: 0.3, tint: [0.5, 0.47, 0.4] });
  for (let i = 0; i < 9; i++) rock.add(new THREE.DodecahedronGeometry(1, 1), new THREE.Matrix4().compose(V(kx + (i - 4) * 2, ky - 7.8 - 1.6 * roll(i) - 0.16 * (i - 4) ** 2, kz + 0.8 + 1.3 * roll(i * 3)), new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 2, i * 3)), V(2.2, 1.6 + roll(i * 5), 1.8)), [0.5, 0.47, 0.4], 0.3);
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1;
    leaf(green, i % 4 ? 'vine' : 'fern', [kx + s * (4.6 + 3.8 * roll(i)), ky + 8 - 4 * roll(i * 3), kz + 2 + 1.6 * roll(i * 5)], [0.1 * s, -1, 0.1], 6 + 4 * roll(i * 7), [0.7, 0.85, 0.45], (roll(i * 5) - 0.5) + Math.PI / 2);
  }
  for (let i = 0; i < 15; i++) bush(green, [kx + (i - 7) * 1.5, ky + 9.4 - 0.09 * (i - 7) ** 2, kz - 3 - roll(i)], 2.9, 7, i * 19 + 5200);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) bush(green, [kx + s * (9 + roll(i) * 2.4), ky - 9 + i * 2.8, kz - 1.5 + roll(i * 3)], 3.4, 7, i * 23 + 5600 + s * 40);
  const king = idol(beasts, { ...KING, kind: 'stein' });
  const meshes = [trunks.mesh(mats.bark), wood.mesh(mats.wood), green.mesh(mats.leaf), rock.mesh(mats.bark)];
  group.add(...meshes, king, nuts.mesh(mats.nut));
  group.add(pour([kx, ky - KING.size * 0.66, kz + KING.size * 0.72], { wide: 5.4, out: 3, fall: 60 }), mist(-1.5, [33, 32], 90, [0.72, 0.58, 0.46], 0.75), mist(-9, [33, 32], 90, [0.56, 0.5, 0.42], 0.9));
  const parrots = new Parrots(beasts, [[28.1, 11.05, 43], [37.9, 11.05, 43.4], [28.1, 11.05, 52], [37.9, 11.05, 51], [30.6, 16.79, 36.4], [35.4, 16.79, 36.4], [23.7, 11.4, 30.4], [42.3, 11.4, 30.4]], 6);
  group.add(parrots.group, butterflies([[28.6, 10, 44], [37.4, 10, 46], [28.6, 10, 50]], 2));
  group.add(shafts([[33, 10, 47], [29, 10, 38], [38, 10, 36], [25, 11, 30], [42, 11, 29], [31, 10, 26], [36, 12, 20], [22, 12, 22]].map((at, i) => ({ at, wide: 0.8 + 1.3 * roll(i * 3), long: 34 })), MOODS.kokos.way, [1, 0.66, 0.34], 0.11));
  if (RICH) { const { lanterns } = await import('./tivoli.js'); group.add(...lanterns({ ...air, uNoise: look.shared.uNoise }, DUSTY)); } // lyskjedene over dekket og blinkene
  const pollen = falling(180, { speed: 0.12, wide: 15, size: 0.022, tint: [1, 0.8, 0.45], alpha: 0.8, wind: [0.9, 0.3] });
  const bits = new Bits([[0.85, 0.12, 0.06], [0.9, 0.82, 0.66], [0.5, 0.3, 0.14]], { count: 70, size: 0.1, fall: 2.4 });
  group.add(pollen, bits.mesh);
  bane.bits = bits;
  bane.mats = mats;
  const falls = new Steady('foss', [kx, ky - 8, kz + 8], { level: 0.7, reach: 7 });
  const shade = new Shade(renderer, [{ geometry: meshes[0].geometry }, { geometry: meshes[1].geometry }, { geometry: meshes[2].geometry, map: leaves }, { geometry: meshes[3].geometry }], V(33, 12, 38), MOODS.kokos.way);
  const world = await finish(bane, renderer, group, { mood: 'kokos', fog: [0.46, 0.33, 0.2], dispose: () => { shade.dispose(); falls.dispose(); }, update: (delta) => {
    const { game } = bane;
    if (!game) return;
    parrots.update(delta, game);
    falls.update(game);
    const eyes = king.material.uniforms.uAwake;
    eyes.value += ((bane.wake ?? 0.06) - eyes.value) * Math.min(1, delta * 1.6);
  } });
  const { use } = world;
  world.use = () => { use.call(world); shade.use(); };
  return world;
}

// Hva en nøtt treffer når den bommer: småplassene blinkene står på, stammene, kongen, tavla og skogen bakerst. Svarer med stedet, eller null.
const EDGE = 9; // bak denne linja er det bare tett skog
function stopper(decks, trunks) {
  const [kx, ky, kz] = KING.at;
  const wall = kz + KING.size * 0.42;
  const cut = (a, b, k) => a.clone().lerp(b, k);
  return (a, b) => {
    for (const [x0, x1, z0, z1, h] of decks) {
      if (a.y < h || b.y > h) continue;
      const p = cut(a, b, (a.y - h) / Math.max(1e-4, a.y - b.y));
      if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) return p.setY(h + 0.06);
    }
    for (const [z, x, y, wide, high] of [[BOARD[2] + 0.12, BOARD[0], BOARD[1], 3, 1.3], [wall, kx, ky, KING.size * 0.55, KING.size * 0.6], [EDGE, kx, ky, 99, 99]]) {
      if (a.z < z || b.z > z) continue;
      const p = cut(a, b, (a.z - z) / Math.max(1e-4, a.z - b.z));
      if (Math.abs(p.x - x) < wide && Math.abs(p.y - y) < high) return p;
    }
    for (const [x, z, r] of trunks) if (Math.hypot(b.x - x, b.z - z) < r) return a.clone();
    return b.y < 7 ? b.clone() : null;
  };
}

// Rekkverket, kurvene med kokosnøtter og disken du kaster over.
function rails(wood, trunks, green, nuts) {
  const [x0, x1, z0, z1, h] = DECK;
  const rope = (ax, az, bx, bz) => {
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 2.4);
    for (let i = 0; i <= n; i++) {
      const [x, z] = [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n];
      trunks.rod([x, h - 0.2, z], [x, h + 0.85, z], 0.05, [0.85, 0.75, 0.6], 6);
      if (i === n) continue;
      for (const y of [0.42, 0.78]) for (let k = 0; k < 5; k++) {
        const at = (t) => [x + ((bx - ax) / n) * t, h + y - 0.32 * t * (1 - t), z + ((bz - az) / n) * t];
        trunks.rod(at(k / 5), at((k + 1) / 5), 0.018, [1.4, 1.15, 0.8], 5);
      }
    }
  };
  rope(x0 + 0.12, z0 + 0.4, x0 + 0.12, z1 - 0.1);
  rope(x1 - 0.12, z0 + 0.4, x1 - 0.12, z1 - 0.1);
  rope(x0 + 0.12, z1 - 0.1, x1 - 0.12, z1 - 0.1);
  // Disken foran, lav nok til at du ser over den når du sitter på gulvet.
  wood.box([MIDDLE, h + 0.43, z0 + 0.25], [x1 - x0, 0.07, 0.42], { tint: [1, 0.82, 0.6], scale: 0.5 });
  for (let i = 0; i < 17; i++) wood.box([x0 + 0.3 + i * 0.588, h + 0.2, z0 + 0.14], [0.5, 0.4, 0.05], { tint: i % 2 ? [2.1, 0.42, 0.24] : [2, 1.8, 1.5], scale: 0.5, skew: 0.04, seed: i });
  for (let i = 0; i < 12; i++) leaf(green, i % 3 ? 'fern' : 'flower', [x0 + 0.4 + i * 0.86, h + 0.02, z0 + 0.02], [0.5 * (roll(i) - 0.5), 1, -0.7], 0.6 + 0.3 * roll(i * 3), [0.9, 1, 0.75]);
  // Kurvene. Nøttene ligger i en haug, og det blir aldri tomt.
  for (const [n, [x, z]] of PILES.entries()) {
    trunks.add(new THREE.CylinderGeometry(0.4, 0.31, 0.34, 14, 1, true), new THREE.Matrix4().makeTranslation(x, h + 0.17, z), [1.5, 1.1, 0.66], 0.6);
    trunks.add(new THREE.TorusGeometry(0.4, 0.035, 6, 16).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(x, h + 0.34, z), [1.8, 1.35, 0.8], 0.6);
    for (let i = 0; i < 9; i++) {
      const [a, r] = [i * 2.4 + n, i ? 0.12 + 0.13 * Math.min(1, i / 6) : 0];
      nuts.add(nut(), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i, n + i, i * 2)).setPosition(x + Math.cos(a) * r, h + 0.36 + (i < 3 ? 0.11 : 0.02), z + Math.sin(a) * r), [0.8, 0.62, 0.46]);
    }
  }
}

const PILES = [[MIDDLE - 0.85, 43.1], [MIDDLE + 0.85, 43.1], [29.1, 43.2], [36.9, 43.2]];

// En kokosnøtt med de tre øynene.
let shell = null;
export function nut() {
  if (!shell) {
    const pile = new Pile();
    pile.add(new THREE.SphereGeometry(0.105, 14, 10).scale(1, 1.12, 1), new THREE.Matrix4(), [0.8, 0.62, 0.46]);
    for (const a of [0, 2.1, 4.2]) pile.add(new THREE.SphereGeometry(0.02, 7, 5), new THREE.Matrix4().makeTranslation(0.036 * Math.cos(a), 0.107, 0.036 * Math.sin(a)), [0.12, 0.09, 0.07]);
    shell = pile.geometry();
  }
  return shell.clone();
}

// Gullkokosnøtten legges i en Pile og er omtrent 0,4 meter høy. Den har krone på, så den kjennes igjen på formen også for den som ikke ser fargene så godt.
export function goldNut(pile, matrix = new THREE.Matrix4(), tint = [2.6, 1.45, 0.16]) {
  const put = (geometry, local, colour, scale) => pile.add(geometry, matrix.clone().multiply(local), colour, scale);
  const move = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  const ball = new THREE.SphereGeometry(0.135, 36, 14);
  const at = ball.attributes.position;
  for (let i = 0; i < at.count; i++) { // furer på langs, som på et skall
    const k = 1 - 0.05 * Math.abs(Math.cos(4.5 * Math.atan2(at.getX(i), at.getZ(i)))) ** 6;
    at.setXYZ(i, at.getX(i) * k, at.getY(i) * 1.12, at.getZ(i) * k);
  }
  ball.computeVertexNormals();
  put(ball, move(0, 0, 0), tint, 0.3);
  for (const [x, y] of [[-0.045, 0.035], [0.045, 0.035], [0, -0.04]]) put(new THREE.SphereGeometry(0.023, 8, 6), move(x, y, 0.12), [0.16, 0.08, 0.03]);
  // Kronen: et bånd, fem tagger med kule på, og røde steiner.
  const pale = tint.map((c) => c * 1.25);
  put(new THREE.CylinderGeometry(0.098, 0.09, 0.05, 20, 1, false), move(0, 0.135, 0), pale, 0.3);
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    put(new THREE.ConeGeometry(0.042, 0.1, 4), move(0.088 * x, 0.205, 0.088 * z), pale, 0.3);
    put(new THREE.SphereGeometry(0.018, 8, 6), move(0.09 * x, 0.26, 0.09 * z), [3, 2.6, 1.6]);
    put(new THREE.SphereGeometry(0.017, 8, 6), move(0.095 * x, 0.136, 0.095 * z), [2.4, 0.12, 0.1]);
  }
}

// Blinkene lages av ringer med hver sin farge, så de får det samme lyset som resten av treverket.
const RED = [2.4, 0.3, 0.16];
const CREAM = [2.1, 1.85, 1.45];
const BLUE = [0.3, 0.8, 1.9];
const GOLD = [2.6, 1.7, 0.3];
// Tallet på skiva er det den er verdt, malt med pensel. Et siffer er streker i et felt som er 3 bredt og 5 høyt. true er en myk strek og false er en rett.
const DIGITS = {
  0: [[true, [1.5, 4.6], [0.6, 4], [0.35, 2.5], [0.6, 1], [1.5, 0.4], [2.4, 1], [2.65, 2.5], [2.4, 4], [1.5, 4.6]]],
  1: [[false, [0.6, 3.8], [1.6, 4.6], [1.6, 0.4]], [false, [0.7, 0.4], [2.5, 0.4]]],
  2: [[true, [0.4, 3.6], [0.75, 4.4], [1.5, 4.65], [2.3, 4.3], [2.5, 3.5], [2, 2.5], [1.1, 1.4], [0.45, 0.45]], [false, [0.45, 0.45], [2.6, 0.45]]],
  3: [[true, [0.4, 4.1], [1.2, 4.65], [2.2, 4.35], [2.4, 3.5], [1.9, 2.8], [1.2, 2.6]], [true, [1.2, 2.6], [2.1, 2.4], [2.6, 1.6], [2.2, 0.7], [1.2, 0.35], [0.35, 0.95]]],
  5: [[false, [2.4, 4.6], [0.65, 4.6], [0.55, 2.75]], [true, [0.55, 2.75], [1.5, 3.05], [2.4, 2.6], [2.6, 1.6], [2.1, 0.7], [1.2, 0.35], [0.35, 0.9]]],
};
// En strek med bredde og runde ender, flatt på skiva.
function stroke([bent, ...points], half) {
  const line = points.map(([x, y]) => new THREE.Vector2(x, y));
  const path = bent ? new THREE.SplineCurve(line).getPoints(points.length * 2) : line;
  const flat = [];
  const way = (i, k) => path[Math.min(k, path.length - 1)].clone().sub(path[Math.max(0, i)]).normalize().multiplyScalar(half);
  for (let i = 1; i < path.length; i++) {
    const [p, q] = [path[i - 1], path[i]];
    const [s, t] = bent ? [way(i - 2, i), way(i - 1, i + 1)] : [way(i - 1, i), way(i - 1, i)]; // i en myk strek deler to biter den samme kanten
    const [a, b, c, d] = [[p.x + s.y, p.y - s.x], [q.x + t.y, q.y - t.x], [q.x - t.y, q.y + t.x], [p.x - s.y, p.y + s.x]];
    flat.push(a, b, c, a, c, d);
  }
  const ends = bent ? [path[0], path.at(-1)] : path; // i en myk strek ligger bitene sammen, så bare endene trenger å rundes
  for (const p of ends) for (let k = 0; k < 7; k++) flat.push([p.x, p.y], ...[k, k + 1].map((n) => [p.x + half * Math.cos((n / 7) * 6.2832), p.y + half * Math.sin((n / 7) * 6.2832)]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(flat.flatMap(([x, y]) => [x, y, 0]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(flat.flatMap(() => [0, 0, 1]), 3));
  return g;
}
export function number(pile, value, cell, z) {
  const text = String(value);
  const left = -(text.length * 3.6 - 0.6) / 2;
  for (const [half, tint, out] of [[0.82, [0.05, 0.03, 0.02], 0], [0.44, [3, 2.9, 2.6], 0.006]]) [...text].forEach((n, i) => {
    for (const s of DIGITS[n]) pile.add(stroke(s, half), new THREE.Matrix4().makeScale(cell, cell, 1).setPosition((left + i * 3.6) * cell, -2.5 * cell, z + out), tint, 0.5);
  });
}

// Skiva: ringer malt på planker, litt ujevnt, med en ramme av bøyd tre som er surret fast med tau, og merker etter alle som har kastet før. z er forsiden, og rings er [hvor stor del av skiva, farge].
export function face(pile, r, rings, z, seed = 0) {
  const put = (x, y, out) => new THREE.Matrix4().makeTranslation(x, y, z + out);
  rings.forEach(([part, tint], i) => {
    const wide = part * r;
    for (const [grow, colour, out] of i ? [[0.012, [0.22, 0.12, 0.07], -0.003], [0, tint, 0]] : [[0, tint, 0]]) {
      const g = new THREE.CircleGeometry(wide + grow, 32);
      const p = g.attributes.position;
      if (i) for (let k = 1; k < p.count; k++) { const a = ((k - 1) % 32) / 32 * 6.2832; const s = 1 + 0.012 * Math.sin(a * 3 + i * 2 + seed) + 0.009 * Math.sin(a * 7 + i); p.setXY(k, p.getX(k) * s, p.getY(k) * s); }
      pile.add(g, put(0, 0, i * 0.006 + out), colour, 0.5);
    }
  });
  for (const x of [-0.5, 0.02, 0.5]) { const h = r * Math.sqrt(1 - x * x) * 0.97; pile.quad([x * r - 0.006, -h, z + 0.0265], [x * r + 0.006, -h, z + 0.0265], [x * r + 0.006, h, z + 0.0265], [x * r - 0.006, h, z + 0.0265], [0.12, 0.07, 0.04]); } // sprekkene mellom plankene
  pile.add(new THREE.TorusGeometry(r + 0.012, 0.046, 6, 32), put(0, 0, -0.01), rings[0][1].map((c) => 0.8 * c + 0.06), 0.8); // rammen har samme farge som kanten, så verdien synes på avstand
  for (let k = 0; k < 6; k++) { // tauet rundt rammen
    const a = (k / 6) * 6.2832 + 0.5;
    for (const s of [-0.7, 0.7]) pile.add(new THREE.TorusGeometry(0.056, 0.016, 4, 8).rotateX(Math.PI / 2), new THREE.Matrix4().makeRotationZ(a + s * 0.045).setPosition(Math.cos(a + s * 0.045) * (r + 0.012), Math.sin(a + s * 0.045) * (r + 0.012), z - 0.01), [1.7, 1.35, 0.85]);
  }
  for (let k = 0; k < 6; k++) { // bulkene
    const [a, far, size] = [k * 2.4 + seed * 1.7, r * (0.55 + 0.33 * roll(k + seed * 3)), 0.018 + 0.024 * roll(k * 3 + seed)];
    for (const [grow, tint, out] of [[1.5, [1.25, 0.9, 0.55], 0.027], [1, [0.14, 0.08, 0.05], 0.029]]) pile.add(new THREE.CircleGeometry(size * grow, 7).rotateZ(k), put(Math.cos(a) * far, Math.sin(a) * far, out), tint, 0.5);
  }
}

function disc(colour, value, stand) {
  const pile = new Pile();
  const back = new THREE.Matrix4();
  pile.add(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 0.07, 26).rotateX(Math.PI / 2), back.makeTranslation(0, 0, -0.02), [0.7, 0.5, 0.34], 0.5);
  face(pile, R, [[1, colour], [0.92, CREAM], [0.8, colour], [C.middle, GOLD]], 0.02, value);
  number(pile, value, 0.115, 0.056);
  if (stand) pile.rod([0, -POST, -0.06], [0, -0.3, -0.06], 0.05, [0.8, 0.66, 0.5], 6);
  else for (const s of [-1, 1]) pile.rod([s * 0.3, R * 0.85, -0.02], [s * 0.3, ABOVE, -0.02], 0.017, [1.4, 1.15, 0.8], 4);
  return pile.geometry();
}
const R = 0.74;

function goldTarget() {
  const pile = new Pile();
  goldNut(pile, new THREE.Matrix4().makeScale(2.7, 2.7, 2.7), [3.6, 2.3, 0.2]);
  pile.rod([0, 0.4, 0], [0, ABOVE, 0], 0.014, [1.4, 1.15, 0.8], 4);
  return pile.geometry();
}

function barrel(stand) {
  const pile = new Pile();
  pile.add(new THREE.LatheGeometry([[0.34, -0.45], [0.42, -0.2], [0.44, 0], [0.42, 0.2], [0.34, 0.45], [0, 0.45]].map((p) => new THREE.Vector2(...p)), 16), new THREE.Matrix4(), [1.9, 0.3, 0.18], 0.5);
  for (const y of [-0.27, 0.27]) pile.add(new THREE.TorusGeometry(0.41, 0.03, 5, 18).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, y, 0), [0.3, 0.28, 0.26], 0.5);
  pile.rod([0, 0.45, 0], [0.06, 0.66, 0], 0.025, [2, 1.7, 1], 5);
  if (stand) pile.rod([0, -POST, 0], [0, -0.4, 0], 0.05, [0.8, 0.66, 0.5], 6);
  else for (const s of [-1, 1]) pile.rod([s * 0.3, 0.35, 0], [s * 0.3, ABOVE, 0], 0.017, [1.4, 1.15, 0.8], 4);
  return pile.geometry();
}

// --- Blinkene ---

// Hvor mange poeng de gir, og hvor stor den er å treffe. Tønna tar med seg alt i nærheten.
const KINDS = {
  red: { points: C.points.red, radius: R, shape: (stand) => disc(RED, C.points.red, stand) },
  blue: { points: C.points.blue, radius: R, shape: (stand) => disc(BLUE, C.points.blue, stand) },
  gold: { points: C.points.gold, radius: 0.52, shape: goldTarget },
  barrel: { points: C.points.barrel, radius: 0.55, shape: barrel },
};

class Target {
  constructor(range, kind, spot, { swing = 0, life }) {
    Object.assign(this, { range, kind, spot, swing, left: life, age: 0, state: 'inn', out: 0, tip: 0, phase: Math.random() * 6.28, speed: V(0, 0, 0) });
    const { points, radius } = KINDS[kind];
    Object.assign(this, { points, radius });
    this.stand = Boolean(spot.stand);
    this.mesh = new THREE.Mesh(range.shape(kind, this.stand), range.bane.mats.paint);
    this.mesh.frustumCulled = false; // tauet går langt over den
    this.position = V(...spot.at);
    range.group.add(this.mesh);
    this.place(0);
  }

  get open() { return this.state === 'inn' && this.out > 0.55; }

  // Slik sendes den til vennene, se kokosnett.js.
  get row() { return [this.id, this.kind, SPOTS.indexOf(this.spot), this.swing, this.left, this.age, this.phase].map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)); }

  // Hvor den er. De som står, vipper opp. De som henger, kommer ned fra løvet, og svinger i tauet.
  place(delta) {
    const { mesh, spot, stand, out } = this;
    const before = this.position.clone();
    const sway = this.swing * Math.sin(this.age * (stand ? 1.5 : 1.35) + this.phase);
    const [x, y, z] = spot.at;
    if (stand) {
      const lean = (1 - smooth(out, 0, 1)) * 1.62 + this.tip;
      mesh.rotation.set(-lean, 0, 0);
      mesh.position.set(x + sway * 0.55, y - POST + POST * Math.cos(lean), z - POST * Math.sin(lean));
      mesh.visible = out > 0.03;
    } else {
      mesh.position.set(x + sway, y + (1 - smooth(out, 0, 1)) * 6.4 + 0.12 * sway * sway, z);
      mesh.rotation.set(this.tip, this.kind === 'gold' ? this.age * 2.4 : 0, -sway * 0.12);
      mesh.visible = out > 0.03;
    }
    this.position.copy(mesh.position);
    if (delta) this.speed.copy(this.position).sub(before).divideScalar(delta);
  }

  // Svarer ja når den er borte.
  update(delta) {
    this.age += delta;
    if (this.state === 'inn') {
      this.out = Math.min(1, this.out + delta * 3.2);
      this.left -= delta;
      if (this.left < 0) this.state = 'ut';
    } else {
      this.fell = (this.fell ?? 0) + delta;
      if (this.state === 'truffet') this.tip = -Math.sin(Math.min(1, this.fell * 4) * Math.PI) * (this.stand ? 0 : 0.9) + (this.stand ? Math.min(1.2, this.fell * 9) : 0);
      if (this.state === 'ut' || this.fell > 0.16) this.out -= delta * (this.state === 'ut' ? 1.8 : 3.4);
    }
    this.place(delta);
    return this.out <= 0 && this.state !== 'inn';
  }

  remove() { this.mesh.removeFromParent(); }
}

// Tallene som flyr opp der du treffer.
export class Marks {
  constructor(group) {
    this.list = Array.from({ length: 6 }, () => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 96 });
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false }));
      mesh.visible = false;
      mesh.renderOrder = 20;
      group.add(mesh);
      return { mesh, map, pen: canvas.getContext('2d'), age: 9 };
    });
    this.next = 0;
  }

  show(at, words, colour, eye) {
    const m = this.list[this.next++ % this.list.length];
    const { pen } = m;
    pen.clearRect(0, 0, 256, 96);
    pen.font = `900 ${words.length > 6 ? 46 : 72}px ui-rounded, system-ui, sans-serif`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineWidth = 12;
    pen.lineJoin = 'round';
    pen.strokeStyle = 'rgba(20, 10, 5, .85)';
    pen.strokeText(words, 128, 50);
    pen.fillStyle = colour;
    pen.fillText(words, 128, 50);
    m.map.needsUpdate = true;
    m.age = 0;
    m.at = V(at.x, at.y + 0.5, at.z);
    m.big = 0.11 * Math.max(4, at.distanceTo(eye));
  }

  update(delta) {
    for (const m of this.list) {
      m.age += delta;
      m.mesh.visible = m.age < 1;
      if (m.age >= 1) continue;
      m.mesh.position.copy(m.at).y += 0.9 * Math.sqrt(m.age);
      const s = m.big * smooth(m.age, 0, 0.12) * (1.15 - 0.15 * smooth(m.age, 0.1, 0.25));
      m.mesh.scale.set(s, s * 0.375, 1);
      m.mesh.material.opacity = 1 - smooth(m.age, 0.65, 1);
    }
  }

  dispose() { for (const m of this.list) { m.map.dispose(); m.mesh.material.dispose(); } }
}

// Merkene etter nøttene som bommet: en hvit skvett i et brunt skall, stor nok til å ses på avstand.
class Splats {
  constructor(group) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
    const pen = canvas.getContext('2d');
    const star = (r, spikes, colour) => {
      pen.fillStyle = colour;
      pen.beginPath();
      for (let i = 0; i < spikes * 2; i++) { const a = (i * Math.PI) / spikes; const k = r * (i % 2 ? 0.52 : 0.8 + 0.2 * roll(i * 3)); pen.lineTo(64 + Math.cos(a) * k, 64 + Math.sin(a) * k); }
      pen.fill();
    };
    star(63, 11, 'rgba(58, 30, 14, .92)');
    star(53, 11, '#fff6e2');
    pen.fillStyle = '#8a4f26';
    pen.beginPath(); pen.arc(64, 64, 13, 0, 6.3); pen.fill();
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.list = Array.from({ length: 3 }, (_, i) => {
      const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, transparent: true, depthWrite: false, depthTest: false, rotation: i * 1.3 }));
      mesh.visible = false;
      mesh.renderOrder = 19;
      group.add(mesh);
      return { mesh, age: 9 };
    });
    this.next = 0;
  }

  show(at, eye) {
    const s = this.list[this.next++ % this.list.length];
    s.mesh.position.copy(at);
    s.age = 0;
    s.big = 0.075 * Math.max(6, at.distanceTo(eye));
  }

  update(delta) {
    for (const s of this.list) {
      s.age += delta;
      s.mesh.visible = s.age < 1.7;
      s.mesh.scale.setScalar(s.big * (0.4 + 0.6 * smooth(s.age, 0, 0.1)) || 0.01);
      s.mesh.material.opacity = 1 - smooth(s.age, 1.1, 1.7);
    }
  }

  dispose() { this.map.dispose(); for (const { mesh } of this.list) mesh.material.dispose(); }
}

// --- Kastet ---

const HAND = [0.34, -0.3, -0.8]; // nøtta på skjermen, sett fra øyet
const AHEAD = 40;                // så langt ser siktet etter noe å treffe
const flight = V(0, 0, 0);
// Farten et kast må ha for å treffe at etter seconds sekunder.
export const reach = (from, at, seconds) => flight.copy(at).sub(from).divideScalar(seconds).setY((at.y - from.y) / seconds + 0.5 * FALL * seconds).clone();

class Coconut extends Throwing {
  constructor(range) {
    super(range.game, range.group, { make: () => new THREE.Mesh(nut(), range.bane.mats.nut), spots: [], floor: () => -40, sound: 'nottdunk', spin: 7 });
    this.range = range;
    this.wait = 0;
    this.sight = new NutSight(range.group);
  }

  dispose() { super.dispose(); this.sight.dispose(); }

  // Et dunk i tre, litt lysere for hvert treff på rad. Her er ingen toner, for det høres femti ganger i minuttet.
  lands(at, f) {
    const mine = f.who === 'you';
    const up = mine ? 0.04 * Math.min(10, this.range.you.streak) : -0.1;
    this.game.sound?.from(this.sound, at.toArray(), { level: mine ? 1.5 : 0.7, rate: 0.95 + up + 0.1 * Math.random(), reach: 12 });
  }

  // Det er nok å lukke hånden, uansett hvor den er. På skjermen har du alltid en klar.
  within() { return true; }

  get reachable() { return true; }

  update(delta, hands) {
    this.wait -= delta;
    if (!this.game.inVR && !this.game.entering && !this.held.mus && this.wait <= 0) this.take('mus', true);
    super.update(delta, hands);
    this.held.mus?.position.set(...HAND).applyMatrix4(this.game.camera.matrixWorld);
    this.aim(delta);
  }

  // Retter kastet inn. Kaster du omtrent riktig, treffer du. Jo mer nøyaktig du kaster, jo nærmere midten.
  // Bommer du på skjermen, lander nøtta der du ser. Svarer med hvor den stopper, og om det er på en blink.
  plan(from, speed) {
    const { game, range } = this;
    const mouse = !game.inVR;
    const quick = speed.length();
    const eye = mouse ? game.head : from;
    let best = null;
    for (const t of range.aims) {
      const far = t.position.distanceTo(from);
      const time = far / quick;
      const at = t.position.clone();
      if (t.speed) at.set(at.x + t.speed.x * time, t.out < 1 ? t.spot.at[1] : at.y, at.z + t.speed.z * time); // er den på vei ned fra løvet, siktes det dit den stopper
      const help = (mouse ? 0.03 + (0.9 * t.radius) / far : C.help[0] + C.help[1] / far) * rules().help;
      // På skjermen kan du sikte på blinken der den er, eller dit den er på vei.
      for (const line of mouse ? [at.clone().sub(eye), t.position.clone().sub(eye)] : [reach(from, at, time)]) {
        const yaw = Math.atan2(speed.x, -speed.z) - Math.atan2(line.x, -line.z);
        const pitch = Math.atan2(speed.y, Math.hypot(speed.x, speed.z)) - Math.atan2(line.y, Math.hypot(line.x, line.z));
        const off = [Math.atan2(Math.sin(yaw), Math.cos(yaw)), pitch * (mouse ? 1 : C.loft)];
        const wrong = Math.hypot(...off) / help;
        if (wrong < (mouse ? 1 : 1.6) && (!best || wrong < best.wrong)) best = { wrong, off: off.map((o) => o / help), at, time, radius: t.radius };
      }
    }
    const at = best ? best.at.add(flight.set(best.off[0], best.off[1], 0).multiplyScalar(best.radius * 0.95)) : mouse && landing(eye, speed, range.bane.stops, AHEAD / quick, 0).at;
    if (!at) return null;
    let time = best?.time ?? at.distanceTo(from) / quick;
    let end = null;
    // Er tavla eller en stamme i veien for buen, kaster du flatere på skjermen.
    for (let i = 0; i < (mouse ? 5 : 1); i++, time *= 0.82) {
      speed.copy(reach(from, at, time));
      if (!mouse) break;
      end = landing(from, speed, range.bane.stops, time);
      if (end.free || end.at.distanceTo(at) < 1.2) break;
    }
    return { end, sure: Boolean(best && end?.free) };
  }

  // Siktet på skjermen viser det samme kastet som klikket gir.
  aim(delta) {
    const { game, range } = this;
    const on = !game.inVR && !game.entering && !game.trip && !game.light && range.state !== 'slutt';
    if (!on) { this.sight.update(delta, false); return; }
    const from = V(...HAND).applyMatrix4(game.camera.matrixWorld);
    const speed = game.forward.clone().multiplyScalar(C.mouse);
    const { end, sure } = this.plan(from, speed);
    this.sight.update(delta, true, from, speed, end, sure, game.camera);
  }

  launch(mesh, speed) {
    const { game, range } = this;
    const mouse = !game.inVR;
    if (mouse) {
      this.wait = 0.22;
      speed.copy(game.forward).multiplyScalar(C.mouse);
    } else {
      if (speed.length() < 1.6) { range.quiet(mesh); return; } // du bare slapp den
      speed.setLength(THREE.MathUtils.clamp(speed.length() * C.power, C.slowest, C.fastest));
    }
    this.thrown++;
    game.sound?.once('nottsus');
    const from = mesh.position;
    this.plan(from, speed);
    this.flying.push({ mesh, speed, left: 4, before: from.clone(), who: 'you' });
    range.net.threw(from, speed);
  }

  // Et kast fra en av de andre.
  send(from, speed, who) {
    const mesh = this.make();
    mesh.position.copy(from);
    this.group.add(mesh);
    this.flying.push({ mesh, speed, left: 4, before: from.clone(), who });
    this.game.sound?.from('nottsus', from.toArray(), { level: 0.5, rate: 0.85 + 0.2 * Math.random(), reach: 3 });
  }

  missed(f) { this.range.miss(f.who); }

  // Traff den noe annet enn en blink, stopper den der og setter et merke, så du ser om du kastet for høyt eller for lavt.
  fly(delta) {
    super.fly(delta);
    const { range } = this;
    for (const f of [...this.flying]) {
      const { head } = this.game;
      const p = f.mesh.position;
      // Forsvinner den ned bak disken, settes merket der du så den sist.
      const over = p.z < DECK[2] && head.z > DECK[2] ? head.y + ((p.y - head.y) * (head.z - DECK[2])) / (head.z - p.z) : Infinity;
      const at = range.bane.stops(f.before, p) ?? (f.who === 'you' && over < DECK[4] + 0.6 ? f.before.clone() : null);
      if (!at) continue;
      if (f.who === 'you') range.splat(at);
      this.missed(f);
      f.mesh.removeFromParent();
      this.flying.splice(this.flying.indexOf(f), 1);
    }
  }
}

// --- Runden ---

export class Coconuts {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, state: 'klar', time: C.time, clock: 0, targets: [], shapes: new Map(), last: null, form: [], stood: null });
    this.best = recordOf('kokos').score ?? 0;
    openList('kokos');
    setAside(quest);
    this.far = game.camera.far;
    game.camera.far = FAR;
    game.camera.updateProjectionMatrix();
    bane.game = game;
    bane.eyes = () => (this.safe ? Math.max(game.aloft, (this.stood ?? -Infinity) + 0.45) : Infinity);
    this.usual = game.me?.figure.light;
    if (game.me) { game.me.figure.light = outside; game.me.figure.samples = null; }
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.board = this.sign();
    this.gong = this.drum();
    this.marks = new Marks(this.group);
    this.splats = new Splats(this.group);
    this.throwing = new Coconut(this);
    this.throwing.targets = this.hits();
    this.apes = new Throwers(this);
    this.you = this.fresh('You');
    this.net = new CoconutNet(this);
    game.sound.prepare?.('nottsus', 'nottsus-2', 'nottsus-3', 'nottdunk', 'nottdunk-2', 'nottdunk-3', 'nottstokk', 'nottgrep', 'sjimp-glad', 'horn', 'jubel', 'eksplosjon', 'metall', 'skrogslag', 'publikum-gisp', 'publikum-bra');
  }

  get hello() { return ''; } // teach sier det når vi vet om du har briller på

  // Hvordan man kaster. Starter du fra forsiden, er kapittelet laget før brillene er i gang.
  teach() {
    const { game } = this;
    if (game.entering || this.told === game.inVR) return;
    this.told = game.inVR;
    game.say(game.inVR ? 'Squeeze to grab a coconut.\nThrow it at the targets!' : 'Click to throw.\nHit the targets!', 5);
  }

  // Den første runden begynner av seg selv. Alt du kan velge, valgte du ved portalen.
  arrive(delta) {
    const { game, net } = this;
    if (this.arrived || game.entering || game.trip || net.asking) return;
    if (this.state !== 'klar') { this.arrived = true; return; } // en venn var alt i gang
    this.here = (this.here ?? 0) + delta;
    if (this.here < (this.apes.fetched ? SETTLES : LATE) || net.follows) return; // så lenge venter vi på apene
    this.arrived = true;
    this.start(FIRST);
  }

  fresh(name) { return { name, score: 0, streak: 0, hits: 0, thrown: 0 }; }

  shape(kind, stand) {
    const key = `${kind} ${stand}`;
    if (!this.shapes.has(key)) this.shapes.set(key, KINDS[kind].shape(stand));
    return this.shapes.get(key);
  }

  // Gongen midt foran deg. Med den spiller du en runde til.
  drum() {
    const pile = new Pile();
    const m = new THREE.Matrix4();
    pile.add(new THREE.CylinderGeometry(0.95, 0.95, 0.09, 34).rotateX(Math.PI / 2), m.makeTranslation(0, 0, 0), [1.5, 0.95, 0.24], 0.4);
    pile.add(new THREE.TorusGeometry(0.93, 0.07, 8, 34), m.makeTranslation(0, 0, 0.03), [2.1, 1.35, 0.34], 0.4);
    pile.add(new THREE.SphereGeometry(0.3, 18, 10, 0, 6.29, 0, 1.4).rotateX(Math.PI / 2).scale(1, 1, 0.45), m.makeTranslation(0, 0, 0.04), [2.4, 1.6, 0.4], 0.4);
    for (const s of [-1, 1]) pile.rod([s * 0.55, 0.78, 0], [s * 0.55, ABOVE + 1.6, 0], 0.025, [1.4, 1.15, 0.8], 5);
    const mesh = new THREE.Mesh(pile.geometry(), look.prop('#d09a34', { light: [1, 0.86, 0.62], shine: 1, glow: 0.12 }));
    mesh.frustumCulled = false;
    this.group.add(mesh);
    const halo = look.billboards([{ place: [...GONG, 0], size: [4.2, 4.2], tint: [0.7, 0.42, 0.12, 0] }], look.halo());
    this.group.add(halo);
    return { mesh, halo, out: 0, ring: 0, position: V(...GONG), radius: 0.95, gong: true, get open() { return this.out > 0.8; }, hit: () => this.strike() };
  }

  sign() {
    const board = style.mounted([2.9, 1.14], DOTS);
    board.root.scale.setScalar(2); // den er stor, og da skal rammen også være det
    board.root.position.set(BOARD[0], BOARD[1], BOARD[2] + 0.09);
    this.group.add(board.root);
    return Object.assign(board, { wait: 0 });
  }

  // Det kastene dine hjelpes mot, og alt som kan treffes. Apene kan også få en i hodet, men ikke med hjelp.
  get aims() { return [...this.targets, this.gong].filter((t) => t.open); }

  hits() { return { [Symbol.iterator]: () => [...this.aims, ...(this.apes?.heads ?? [])][Symbol.iterator]() }; }

  // Du åpnet hånden uten å kaste.
  quiet(mesh) { this.throwing.flying.push({ mesh, speed: V(0, 0, 0), left: 1.2, before: mesh.position.clone(), who: null }); }

  strike() {
    const { game, gong } = this;
    gong.ring = 1;
    game.sound.from('metall', GONG, { level: 1.6, rate: 0.5, reach: 14 });
    game.sound.from('horn', GONG, { level: 0.6, rate: 1.2, reach: 14 });
    game.shudder?.(0.8, 160);
    if (this.state !== 'klar') return;
    if (this.net.follows) { this.net.tell('gong'); return; } // lederen setter i gang for alle
    this.start();
  }

  start(wait = COUNTS) {
    for (const t of this.targets) if (t.state === 'inn') t.state = 'ut';
    Object.assign(this, { state: 'teller', wait, said: 4, time: C.time, clock: 0, next: 0, treat: between(7, 11), boom: between(12, 18), last: null });
    this.you = this.fresh('You');
    this.apes.begin();
    this.net.begins();
  }

  // Et treff. who er 'you' eller en av apene.
  score(t, who, at, speed) {
    if (t.state !== 'inn' || who?.friend) return; // vennen sier selv hva den traff
    const { game } = this;
    const mine = who === 'you';
    const player = mine ? this.you : who?.card;
    // Hvor langt fra midten kastet ville gått gjennom skiva.
    const way = speed.clone().normalize();
    const to = t.position.clone().sub(at);
    const aside = to.sub(way.multiplyScalar(to.dot(way))).length();
    const middle = ['red', 'blue'].includes(t.kind) && aside < R * C.middle;
    const where = t.position;
    this.struck(t, middle);
    this.net.hit(t);
    if (t.kind === 'barrel') for (const o of this.targets) if (o !== t && o.open && o.position.distanceTo(where) < C.blast) this.score(o, who, o.position, V(0, 0, -1));
    if (!player) return;
    player.hits++;
    player.streak++;
    const times = this.times(player);
    const points = (t.points + (middle ? C.points.middle : 0)) * times;
    player.score += points;
    if (!mine) { who.scored?.(t); return; }
    game.shudder?.(middle ? 0.9 : 0.5, middle ? 90 : 55);
    if (t.kind === 'gold') game.sound.from('sjimp-glad', where.toArray(), { level: 1.1, reach: 12 });
    this.marks.show(where, `+${points}`, middle || t.kind === 'gold' ? '#ffd257' : '#fff3dc', game.head);
    if (player.streak % C.streak === 0 && times <= C.most && player.streak / C.streak < C.most) {
      this.marks.show(V(where.x, where.y + 0.9, where.z), `COMBO x${times}`, '#ff9a4a', game.head);
      game.sound.once('publikum-bra');
    }
  }

  times(player) { return Math.min(C.most, 1 + Math.floor(player.streak / C.streak)); }

  // Blinken går i stykker.
  struck(t, middle = false) {
    const { game, bane } = this;
    const where = t.position;
    t.state = 'truffet';
    t.mesh.rotation.x = 0;
    bane.bits.burst(where, t.kind === 'barrel' ? 26 : 12, t.kind === 'barrel' ? 2.6 : 1.5, 0.3);
    game.spark?.(where, middle ? 22 : 10);
    game.world.puffs?.puff(where.x, where.y, where.z, 0.9, 0.7, 0, 0.4, 0);
    if (t.kind === 'barrel') this.blow(t);
  }

  // Tønna tar alle blinkene rundt seg, og den som traff den, får poengene.
  blow(t) {
    const { game } = this;
    const [x, y, z] = t.position.toArray();
    game.sound.from('eksplosjon', [x, y, z], { level: 0.9, rate: 1.25, reach: 14 });
    game.world.puffs?.ring(x, y, z, 1.2, { many: 9, size: 1.6, seconds: 1.3, up: 0.8 });
    game.shudder?.(1, 200);
  }

  // Nøtta di bommet og traff noe annet.
  splat(at) {
    const { game } = this;
    this.splats.show(at, game.head);
    this.bane.bits.burst(at, 7, 1.4, 0.2);
    game.sound.from('nottdunk', at.toArray(), { level: 0.7, rate: 0.66 + 0.12 * Math.random(), reach: 12 });
  }

  miss(who) {
    if (this.state !== 'runde' || !who || who.friend) return;
    const player = who === 'you' ? this.you : who.card;
    if (!player) return;
    if (who === 'you' && this.times(player) > 1) this.game.sound.once('publikum-gisp');
    player.streak = Math.max(0, C.streak * (this.times(player) - 2)); // ett trinn ned, ikke helt til bunns
  }

  // Setter ut en ny blink. De første er nær og står stille.
  put(kind) {
    const part = 1 - this.time / C.time;
    const near = Math.ceil(SPOTS.length * (0.45 + 0.75 * part));
    const free = SPOTS.slice(0, near).filter((s) => !this.targets.some((t) => t.spot === s) && !(kind === 'gold' && s.stand));
    if (!free.length) return;
    const spot = pick(free);
    const moves = kind !== 'barrel' && Math.random() < C.moving[0] + (C.moving[1] - C.moving[0]) * part;
    const t = new Target(this, kind ?? (moves || spot.far > 19 ? 'blue' : 'red'), spot, { swing: moves ? between(0.6, 1.1) : 0, life: C.life[0] + (C.life[1] - C.life[0]) * part * (kind === 'gold' ? 1.2 : 1) / rules().aim });
    this.hang(t, this.net.number());
  }

  // En blink lederen har satt ut.
  set([id, kind, nth, swing, left, age, phase]) {
    if (!Object.hasOwn(KINDS, kind) || !SPOTS[nth] || ![swing, left, age, phase].every(Number.isFinite)) return;
    const t = new Target(this, kind, SPOTS[nth], { swing, life: left });
    Object.assign(t, { age, phase });
    this.hang(t, id);
  }

  hang(t, id) {
    const { spot } = t;
    t.id = id;
    t.hit = (speed, at, f) => this.score(t, f.who, at, speed);
    this.targets.push(t);
    this.game.sound.from('knirk', spot.at, { level: 0.35, rate: 1.6, reach: 6 });
  }

  update(delta) {
    const { game, bane } = this;
    const { head } = game;
    this.clock += delta;
    this.safe ??= V(head.x, 0, head.z);
    this.stood = bane.under(head.x, head.z, DECK[4]) ? DECK[4] : null;
    if (head.y < bane.kill) this.fall();
    this.group.visible = true;
    this.throwing.update(game.trip ? 0 : delta);
    this.net.update(delta);
    this.apes.apart(this.net.company);
    this.apes.update(delta);
    for (const t of [...this.targets]) if (t.update(delta)) { t.remove(); this.targets.splice(this.targets.indexOf(t), 1); }
    this.marks.update(delta);
    this.splats.update(delta);
    this.swingGong(delta);
    this.teach();
    this.arrive(delta);
    if (this.state === 'teller') this.count(delta);
    else if (this.state === 'runde') this.play(delta);
    else if (this.state === 'slutt' && (this.wait -= delta) <= 0) this.state = 'klar';
    bane.wake = this.state === 'runde' ? Math.min(1, 0.06 + 0.12 * this.you.streak) : 0.06;
    this.draw(delta);
  }

  swingGong(delta) {
    const { gong } = this;
    const want = (this.state === 'klar' && this.last) || (this.state === 'teller' && this.wait > 2.4 && this.gong.ring > 0) ? 1 : 0;
    gong.out += THREE.MathUtils.clamp(want - gong.out, -delta * 1.6, delta * 1.6);
    gong.ring = Math.max(0, gong.ring - delta * 0.7);
    gong.mesh.visible = gong.out > 0.02;
    gong.mesh.position.set(GONG[0], GONG[1] + (1 - smooth(gong.out, 0, 1)) * 7.5, GONG[2]);
    gong.mesh.rotation.x = -0.35 * gong.ring * Math.cos(this.clock * 13);
    gong.halo.visible = gong.open && this.state === 'klar';
  }

  count(delta) {
    this.wait -= delta;
    const n = Math.ceil(this.wait);
    if (n < this.said && n > 0 && n < 4) { this.said = n; this.game.sound.once('nottstokk'); this.game.say(String(n), 0.9); }
    if (this.wait > 0) return;
    this.state = 'runde';
    this.game.sound.once('horn');
    this.game.shudder?.(0.6, 120);
    this.game.say('Go!', 1);
  }

  play(delta) {
    const { game } = this;
    const before = Math.ceil(this.time);
    this.time = Math.max(0, this.time - delta);
    const now = Math.ceil(this.time);
    if (now < before && now <= 5 && now > 0) game.sound.once('nottstokk');
    if (now < before && now === 10) game.say('10 seconds!', 1.5);
    const part = 1 - this.time / C.time;
    if (this.net.follows) return;
    this.next -= delta;
    this.treat -= delta;
    this.boom -= delta;
    const many = Math.round(C.up[0] + (C.up[1] - C.up[0]) * part) + this.apes.bots.length + this.net.pals.length;
    if (this.next <= 0 && this.targets.filter((t) => t.state === 'inn').length < many) { this.next = between(0.12, 0.35); this.put(); }
    if (this.treat <= 0) { this.treat = between(10, 14); this.put('gold'); }
    if (this.boom <= 0) { this.boom = between(13, 18); this.put('barrel'); }
    if (this.time <= 0) this.finish();
  }

  finish() {
    const { game, you } = this;
    this.net.ends();
    this.state = 'slutt';
    this.wait = 3.5;
    for (const t of this.targets) if (t.state === 'inn') t.state = 'ut';
    const record = beat('kokos', { score: you.score });
    const place = enter('kokos', { score: you.score, hits: you.hits });
    this.best = Math.max(this.best, you.score);
    const table = this.table;
    const top = table[0].score;
    const best = table.filter((p) => p.score === top);
    const won = top > 0 && best.includes(you);
    this.form = [...this.form, you.score].slice(-3); // de andre retter seg etter hvordan det går med deg
    this.last = { record, place, won, rank: table.indexOf(you) + 1, table };
    this.apes.end(table);
    game.sound.once('horn');
    if (won || record) game.sound.once('jubel');
    const words = !top ? 'Nobody scored!' : best.length > 1 ? 'It is a tie!' : won ? 'You win!' : `${best[0].name} wins!`;
    game.say(`${words}\n${record ? 'New record: ' : 'You got '}${you.score} points`, 2.6);
  }

  // Alle etter poeng, med den beste først. Er det likt, er du foran.
  get table() { return [this.you, ...this.apes.bots.map((b) => b.card), ...(this.net?.pals ?? []).map((p) => p.card)].sort((a, b) => b.score - a.score); }

  draw(delta) {
    const { board, state, you } = this;
    board.wait -= delta;
    const table = this.table;
    this.first = leaderOf('kokos');
    const seen = [state, this.gong.open, this.first?.who, this.first?.text, Math.ceil(this.time), you.streak, ...table.map((p) => p.name + p.score)].join();
    if (seen === board.seen || board.wait > 0) return;
    board.seen = seen;
    board.wait = 0.2;
    const { pen, map } = board;
    style.backdrop(pen, ...DOTS);
    if (state === 'teller') this.prices(pen);
    else this.yours(pen);
    // Alle som er med, med den beste øverst.
    const step = Math.min(102, 418 / table.length);
    table.forEach((p, i) => {
      const [y, high, mine] = [18 + i * step, step - 12, p === you];
      const middle = y + high / 2 + 2;
      style.panel(pen, 584, y, 548, high, { tone: mine ? style.LEAF : style.ICE, lit: mine, edge: mine ? 4 : 2 });
      style.write(pen, String(i + 1), 622, middle, 44, i ? style.SOFT : style.SUN, { align: 'center', weight: 900 });
      const wide = style.write(pen, String(p.score), 1108, middle, 56, i ? style.PALE : style.SUN, { align: 'right', weight: 900 });
      style.write(pen, p.name.toUpperCase(), 660, middle, 46, mine ? style.LEAF : style.PALE, { room: 430 - wide });
    });
    map.needsUpdate = true;
  }

  // Venstre side av tavla: klokka og komboen i runden, og poengene dine etterpå.
  yours(pen) {
    const { state, you, last, first, gong } = this;
    const x = 290;
    const mid = { align: 'center', room: 520 };
    if (state === 'runde') {
      const times = this.times(you);
      style.write(pen, 'TIME', x, 50, 44, style.ICE, mid);
      style.headline(pen, String(Math.ceil(this.time)), x, 168, 190, this.time <= 10 ? style.RED : style.SUN, mid);
      if (times > 1) style.headline(pen, `COMBO x${times}`, x, 308, 74, '#ff9a4a', mid);
      else style.write(pen, 'HIT 3 IN A ROW', x, 308, 50, style.PALE, mid);
    } else {
      style.headline(pen, last ? (last.record ? 'NEW RECORD!' : 'YOUR SCORE') : 'COCONUT THROW', x, 56, 62, style.SUN, mid);
      style.headline(pen, String(last ? you.score : C.time), x, 180, 160, last ? style.LEAF : style.ICE, mid);
      if (gong.open) style.button(pen, 'HIT THE GONG', 60, 272, 460, 80);
      else if (!last) style.write(pen, 'SECONDS', x, 304, 50, style.PALE, mid);
    }
    style.chip(pen, first ? `LEADER ${first.who.toUpperCase()} ${first.text}` : 'NO LEADER YET', x, 402, 34, first ? style.SUN : style.ICE, { room: 540 });
  }

  // Hva alt er verdt, mens det telles ned.
  prices(pen) {
    const { red, blue, gold, barrel, middle } = C.points;
    [['RED', red, '#ff6a4d'], ['BLUE', blue, '#6fc3ff'], ['GOLD NUT', gold, '#ffc94d'], ['BARREL', `${barrel} BOOM`, '#ff9a4a'], ['MIDDLE', `+${middle}`, style.LEAF]].forEach(([name, value, colour], i) => {
      const y = 18 + i * 84;
      style.panel(pen, 20, y, 540, 72, { tone: colour });
      style.write(pen, name, 46, y + 38, 46, colour, { room: 260 });
      style.write(pen, String(value), 536, y + 38, 52, style.PALE, { align: 'right', weight: 900, room: 230 });
    });
  }

  // Du klatret over rekkverket. Du kommer rett tilbake til plassen din.
  fall() {
    const { game } = this;
    if (game.trip) return;
    game.fallSpeed = 0;
    game.trip = { kind: 'portal', target: { ...START }, time: 0, moved: false, speed: 0, plain: true };
    this.safe = null;
    game.sound?.once('fall');
  }

  get lines() {
    const { state } = this;
    if (state === 'runde' || state === 'teller') return [`Score ${this.you.score}`, `0:${String(Math.ceil(this.time)).padStart(2, '0')}`.replace('0:60', '1:00')];
    return ['Hit', 'the gong'];
  }

  get below() { return this.state === 'runde' && this.times(this.you) > 1 ? `Combo x${this.times(this.you)}` : this.best ? `Best ${this.best}` : 'Coconuts'; }

  get mood() {
    const part = 1 - this.time / C.time;
    const on = this.state === 'runde';
    return { tension: on ? 0.55 + 0.4 * part : 0.15, hunted: on && this.time < 15, heat: on ? Math.min(1, 0.3 + 0.7 * part) : 0.1 };
  }

  lose() { return false; }

  reset() {}

  leave() {
    const { game, you } = this;
    // Går du midt i runden, teller det du rakk.
    if (this.state === 'runde' && you.score > 0) { beat('kokos', { score: you.score }); enter('kokos', { score: you.score, hits: you.hits }); }
    this.net.dispose();
    this.gone = true;
    this.range?.dispose();
    this.throwing.dispose();
    this.apes.dispose();
    this.marks.dispose();
    this.splats.dispose();
    this.board.map.dispose();
    if (this.usual && game.me) { game.me.figure.light = this.usual; game.me.figure.samples = null; }
    game.camera.far = this.far;
    game.camera.updateProjectionMatrix();
    giveBack(this.quest);
  }
}
