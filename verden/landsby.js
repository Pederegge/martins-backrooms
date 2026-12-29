// Landsbyen til apene, midt i den store jungelen: butikk, kjøkken, scene, lege, et hjem med senger, en fiskedam og en trone under det store treet.
// Alt er ment til å leke at man bor der. Ting ligger framme, og man tar dem med hånden, bruker dem og gir dem til hverandre. Det vennene holder, ser du også.
// Alt som står der, tegnes i tre hauger, og hviler når du er langt unna. Den er ikke der på turen i starten av historien, for da bygger vennene her.
import * as THREE from 'three';
import { Pile } from './ruinlys.js';
import { Lamps, both, curve, line } from './lyktebyen.js';
import { Throng, loadThrong } from './mylder.js';
import { Antics, ring } from './skogfolk.js';
import { sign } from './skilt.js';
import { gap } from './smaatt.js';
import { leaf } from './tretopp.js';
import { TopPlay } from './toppleker.js';
import { cup, drum, jar } from './toppkrok.js';
import { bent, bush } from './villbygg.js';
import { GLADE, HOMES, HUTS as PLACES, ground, roll, toPath } from './villmark.js';

const { cos, sin, hypot, PI, atan2 } = Math;
const V = (...a) => new THREE.Vector3(...a);
const [WOOD, PALE, DARK, THATCH] = [[1.3, 0.95, 0.6], [2.1, 1.5, 0.88], [0.8, 0.6, 0.42], [1.5, 1.2, 0.5]];
const [CREAM, RED, GOLD, TEAL, BLUE, PINK, LIME] = [[3.1, 2.6, 1.9], [3, 0.75, 0.42], [3.1, 1.75, 0.35], [0.4, 1.7, 1.75], [0.5, 1.4, 3.1], [3.1, 1, 1.6], [1.3, 2.3, 0.5]];
const VINE = [0.8, 1, 0.5];

export const MIDDLE = { x: 32, z: 72 };  // det store treet midt på plassen
const [NEAR, SEEN] = [17.5, 31];         // så nær må du være for å bruke noe, og så langt unna synes landsbyen
const y0 = (x, z) => ground.at(x, z);
const at = (x, z, up = 0) => ({ x, z, y: y0(x, z) + up });

// --- Stedene ---

const STAGE = { x0: 20.8, x1: 24.6, z0: 68.2, z1: 73.6, high: 0.45 };
const SHOP = { x: 39.2, z0: 66.4, z1: 70, top: 0.62 };          // disken går langs z, og kundene kommer fra vest
const POT = { x: 38.9, z: 80.3, r: 0.36 };
const HEARTH = { x: 35.2, z: 80.4 };
const POND = { x: 26.6, z: 82.6, r: 1.9, up: 0.34 };
const HUTS = [{ ...PLACES[0], door: PI / 2, tint: [2.9, 0.9, 0.5] }, { ...PLACES[1], door: 0.75, tint: [0.6, 1.8, 1.9] }];
const [HOME, CLINIC] = HUTS;
const THRONE = { x: 32, z: 73.75 };
const BELL = { x: SHOP.x - 0.05, z: SHOP.z1 - 0.3 };
BELL.y = y0(BELL.x, BELL.z) + SHOP.top + 0.05;
const spot = (h, a, far) => [h.x + cos(h.door + PI + a) * far, h.z + sin(h.door + PI + a) * far]; // inne i hytta, regnet fra veggen innerst

const DRUMS = [[21.6, 69.4, 0.5, 0.26, 0.55], [21.35, 70.15, 0.43, 0.21, 0.74], [21.6, 70.85, 0.36, 0.17, 1]].map(([x, z, high, r, rate]) => ({ ...at(x, z, STAGE.high + high), high, r, rate }));
const RING = [0.2, 0.95, 2.35, 3.1, 3.85, 4.6, 5.35].map((a) => ({ x: MIDDLE.x + cos(a) * 1.55, z: MIDDLE.z + sin(a) * 1.55, a }));
const LOGS = [[27.4, 69.2, PI / 2], [27.4, 72.6, PI / 2], [36.4, 82.2, -0.5], [33.4, 81.4, 0.9]];
const CHAIRS = [0.4, 1.9, 3.4, 4.9].map((a, i) => ({ x: 35.6 + cos(a) * 1.02, z: 75.9 + sin(a) * 1.02, tint: [RED, TEAL, GOLD, PINK][i] }));
const BEDS = [[HOME, -0.62], [HOME, 0.62], [CLINIC, 0]].map(([h, a]) => { const [x, z] = spot(h, a, h.r - 0.85); return { x, z, turn: -(h.door + PI + a), h }; });
const SITS = [
  { ...at(THRONE.x, THRONE.z, 0.5), to: { x: THRONE.x, z: THRONE.z + 6 } },
  ...RING.map(({ x, z, a }) => ({ ...at(x, z, 0.4), to: { x: MIDDLE.x + cos(a) * 9, z: MIDDLE.z + sin(a) * 9 } })),
  ...LOGS.flatMap(([x, z, a], i) => [-0.45, 0.45].map((k) => ({ ...at(x + cos(a) * k, z - sin(a) * k, 0.42), to: i < 2 ? { x: STAGE.x0, z } : HEARTH }))),
  ...CHAIRS.map(({ x, z }) => ({ ...at(x, z, 0.4), to: { x: 35.6, z: 75.9 } })),
  ...BEDS.map((b) => ({ ...at(b.x, b.z, 0.34), to: { x: b.h.x, z: b.h.z }, bed: true })),
];
const JARS = [[36.2, 79.6]].map(([x, z]) => ({ x, z, h: y0(x, z) }));
const BAR = { x: 33.6, z: 78.9, high: 0.5 };
const CUPS = [...[0, 1, 2].map((i) => ({ ...at(BAR.x + 0.2 * cos(i * 2.1), BAR.z + 0.2 * sin(i * 2.1), BAR.high + 0.05), taste: i })), ...[0, 1].map((i) => { const [x, z] = spot(CLINIC, 1.15 + i * 0.16, CLINIC.r - 0.45); return { ...at(x, z, 0.62), taste: 2 - i }; })];

// --- Tingene ---

// Hva man kan ta, og hva man gjør med det. long er hvor langt foran hånden enden er. Tingene med points holdes som en pinne.
const [BANANA, MELON, FISH, LADLE, TORCH, ROD, FLUTE, BROOM, BANDAGE, SHELL, CROWN] = [...Array(11).keys()];
const KINDS = {
  [BANANA]: { name: 'banana', eats: true }, [MELON]: { name: 'melon', eats: true }, [FISH]: { name: 'fish' }, [SHELL]: { name: 'shell' }, [CROWN]: { name: 'crown' },
  [LADLE]: { name: 'ladle', points: true, long: 0.5, tip: 'Stir the soup!' }, [TORCH]: { name: 'torch', points: true, long: 0.5 }, [ROD]: { name: 'rod', points: true, long: 1.35, tip: 'Hold it over the pond!' },
  [FLUTE]: { name: 'flute', tip: 'Lift it to your mouth!' }, [BROOM]: { name: 'broom', points: true, long: 0.95, tip: 'Sweep the floor!' }, [BANDAGE]: { name: 'bandage', tip: 'Fix a friend!' },
};
// Hvor de ligger.
const counter = (k, off = 0) => at(SHOP.x + off, SHOP.z0 + k, SHOP.top + 0.08);
const LIES = [
  { form: BANANA, ...counter(0.5) }, { form: BANANA, ...counter(0.8, 0.1) }, { form: MELON, ...counter(1.35) }, { form: MELON, ...counter(1.7, 0.08) },
  { form: SHELL, ...at(35.4, 72.6, 0.64) }, { form: LADLE, ...at(POT.x - 0.75, POT.z + 0.1, 0.62) }, { form: ROD, ...at(28.9, 81.2, 0.75) }, { form: ROD, ...at(28.6, 83.9, 0.75) },
  { form: FLUTE, ...at(22.2, 72.6, STAGE.high + 0.72) }, { form: TORCH, ...at(25.2, 67.6, 0.95) }, { form: TORCH, ...at(25.2, 74.2, 0.95) }, { form: BROOM, ...at(HOME.x + 1.55, HOME.z + 2.5, 0.75) },
  (() => { const [x, z] = spot(CLINIC, -1.2, CLINIC.r - 0.45); return { form: BANDAGE, ...at(x, z, 0.66) }; })(), { form: CROWN, ...at(THRONE.x + 0.95, THRONE.z + 0.1, 0.72) },
];

const flame = (p, [x, y, z], k = 1) => { for (const [r, h, tint] of [[0.075, 0.2, [7, 2.2, 0.3]], [0.05, 0.27, [9, 5, 0.9]]]) p.add(new THREE.ConeGeometry(r * k, h * k, 7), new THREE.Matrix4().makeRotationX(-PI / 2).setPosition(x, y, z - h * k * 0.4), tint, 0.3); };
function shape(form) {
  const p = new Pile();
  const ball = (r, [x, y, z], tint, [sx, sy, sz] = [1, 1, 1], d = 1) => p.add(new THREE.IcosahedronGeometry(r, d), new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z), tint, 0.3);
  if (form === BANANA) { const c = curve([[-0.1, 0.05, 0], [-0.04, 0, 0], [0.04, 0, 0], [0.1, 0.05, 0]], 7); for (let i = 1; i < c.length; i++) { const k = 1 - Math.abs(i - 4) / 5; p.rod(c[i - 1], c[i], 0.012 + 0.016 * k, GOLD, 7); } p.rod(c.at(-1), [0.125, 0.085, 0], 0.009, DARK, 5); }
  if (form === MELON) { for (const [r, tint, w] of [[0.13, [0.35, 1.3, 0.35], 0.05], [0.118, CREAM, 0.053], [0.108, [3.2, 0.6, 0.55], 0.056]]) p.add(new THREE.CylinderGeometry(r, r, w, 12, 1, false, 0, PI), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(PI / 2, 0, PI / 2, 'ZXY')), tint, 0.3); }
  if (form === FISH) { ball(0.1, [0, 0, 0], [0.7, 1.7, 2.6], [0.42, 0.8, 1.5], 2); p.add(new THREE.ConeGeometry(0.085, 0.12, 4), new THREE.Matrix4().makeRotationX(PI / 2).multiply(new THREE.Matrix4().makeScale(0.25, 1, 1)).setPosition(0, 0, 0.18), [2.8, 1.5, 0.4], 0.3); for (const s of [-1, 1]) ball(0.016, [0.036 * s, 0.022, -0.1], CREAM); }
  if (form === LADLE) { p.rod([0, 0, 0.12], [0, 0, -0.44], 0.014, PALE, 6); p.add(new THREE.SphereGeometry(0.075, 12, 7, 0, 6.2832, 1.4, 1.75), new THREE.Matrix4().makeTranslation(0, 0.03, -0.5), WOOD, 0.3); }
  if (form === TORCH) { p.rod([0, 0, 0.16], [0, 0, -0.4], 0.02, WOOD, 7); p.rod([0, 0, -0.33], [0, 0, -0.46], 0.042, DARK, 8); flame(p, [0, 0, -0.46]); }
  if (form === ROD) { const c = curve([[0, 0, 0.2], [0, 0.02, -0.5], [0, 0.1, -1], [0, 0.12, -1.35]], 7); for (let i = 1; i < c.length; i++) p.rod(c[i - 1], c[i], 0.016 - 0.0017 * i, PALE, 5); p.rod([0, 0.12, -1.35], [0, -0.42, -1.37], 0.003, CREAM, 3); ball(0.03, [0, -0.42, -1.37], RED); }
  if (form === FLUTE) { p.rod([0, 0, 0.13], [0, 0, -0.2], 0.017, PALE, 8); for (const k of [0.1, -0.16]) p.rod([0, 0, k], [0, 0, k - 0.02], 0.021, RED, 8); for (let i = 0; i < 4; i++) ball(0.005, [0, 0.016, 0.02 - i * 0.035], DARK); }
  if (form === BROOM) { p.rod([0, 0, 0.35], [0, 0, -0.7], 0.016, PALE, 6); for (let i = 0; i < 9; i++) p.rod([0, 0, -0.66], [0.09 * cos(i * 2.4), 0.045 * sin(i * 2.4), -0.95], 0.013, THATCH.map((c) => c * 1.6), 4); p.rod([0, 0, -0.68], [0, 0, -0.73], 0.035, RED, 8); }
  if (form === BANDAGE) { p.rod([-0.045, 0, 0], [0.045, 0, 0], 0.045, CREAM, 14); p.rod([-0.047, 0, 0], [0.047, 0, 0], 0.016, [1.6, 1.3, 1], 10); p.quad([-0.04, 0.045, 0], [0.04, 0.045, 0], [0.04, 0.02, -0.11], [-0.04, 0.02, -0.11], CREAM); p.box([0, 0.047, 0.004], [0.05, 0.004, 0.016], { tint: RED }); p.box([0, 0.047, 0.004], [0.016, 0.004, 0.05], { tint: RED }); }
  if (form === SHELL) for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2; p.add(new THREE.ConeGeometry(0.021, 0.11, 6), new THREE.Matrix4().makeRotationZ(PI - a).setPosition(0.055 * sin(a), 0.05 * cos(a), 0), i % 2 ? CREAM : PINK, 0.3); }
  if (form === CROWN) { p.tube([0, 0, 0], [0, 0.05, 0], 0.115, GOLD, 14, 0.12); for (let i = 0; i < 7; i++) { const a = (i / 7) * 2 * PI; p.add(new THREE.ConeGeometry(0.034, 0.09, 5), new THREE.Matrix4().makeTranslation(0.112 * cos(a), 0.09, 0.112 * sin(a)), GOLD, 0.3); ball(0.015, [0.125 * cos(a), 0.03, 0.125 * sin(a)], i % 2 ? RED : TEAL); } }
  return p;
}

// Bålene lyser og spraker sammen med de andre i jungelen, se relamp() i villnatt.js.
export const FIRES = [
  { at: [HEARTH.x, y0(HEARTH.x, HEARTH.z) + 0.12, HEARTH.z], flame: 0.7, reach: 9, tint: [3, 1.3, 0.4] },
  { at: [POT.x, y0(POT.x, POT.z) + 0.08, POT.z], flame: 0.4, reach: 6, tint: [3, 1.3, 0.4] },
  { at: [STAGE.x1, y0(STAGE.x1, 71) + 2.6, 70.9], flame: 0, always: true, reach: 8, tint: [1.35, 0.72, 0.24] },
];

// --- Slik det ser ut ---

const board = (pile, a, b, c, d, tint) => both(pile, a, b, c, d, tint);
// En trekant av tøy eller strå, med spissen i c. Spissen er litt bred, ellers får den ingen retning og blir svart.
const flag = (pile, a, b, c, tint) => { const e = [0, 1, 2].map((i) => (b[i] - a[i]) * 0.04); board(pile, a, b, [c[0] + e[0], c[1] + e[1], c[2] + e[2]], [c[0] - e[0], c[1] - e[1], c[2] - e[2]], tint); };

// En rund hytte med stråtak, malt kant og døråpning. walls er det man ikke går gjennom.
function hut(piles, lamps, walls, { x, z, r, door, tint }, seed) {
  const { wood, bark, green } = piles;
  const low = y0(x, z);
  const sides = 12;
  const step = (2 * PI) / sides;
  const p = (far, a, up) => [x + cos(a) * far, low + up, z + sin(a) * far];
  const tall = 2.15;
  wood.tube(p(0, 0, -0.05), p(0, 0, 0.05), r - 0.05, PALE.map((c) => c * 0.55), 24);
  for (let i = 0; i < sides; i++) {
    const [a, b] = [door + (i - 0.5) * step, door + (i + 0.5) * step];
    bark.rod(p(r, a, -0.1), p(r, a, tall), 0.075, WOOD, 6);
    bark.rod(p(r, a, tall), p(r, b, tall), 0.06, WOOD, 5);
    if (!i) continue; // døra
    const window_ = i === 3 || i === 9;
    // Veggen er stokker som ligger, og en malt stripe nede.
    for (let k = 0; k < 7; k++) { if (window_ && k > 2 && k < 6) continue; (k % 3 === 2 ? bark : wood).rod(p(r, a, 0.14 + 0.3 * k), p(r, b, 0.14 + 0.3 * k), 0.165, k === 1 || k === 6 ? tint : PALE.map((c) => c * (0.72 + 0.3 * roll(seed + i * 7 + k))), 8); }
    walls.push({ ax: x + cos(a) * r, az: z + sin(a) * r, bx: x + cos(b) * r, bz: z + sin(b) * r, lo: low - 0.5, hi: low + tall });
    if (window_) { const m = (a + b) / 2; lamps.add(p(r - 0.12, m, 1.72), 0.085); leaf(green, 'vine', p(r + 0.16, m - 0.2, 1.9), [0.02, -1, 0.02], 0.7, VINE, m); }
  }
  // Taket: to lag med strå, frynset i kanten.
  for (const [far, up, near, top, dim] of [[r + 0.75, tall - 0.3, 0.9, tall + 1.25, 1], [1.25, tall + 1.0, 0.05, tall + 2, 1.2]]) for (let i = 0; i < 20; i++) {
    const [a, b] = [(i / 20) * 2 * PI, ((i + 1) / 20) * 2 * PI];
    const c = THATCH.map((k) => k * dim * (0.78 + 0.42 * roll(seed + i * 3 + far)));
    board(wood, p(far, b, up), p(far, a, up), p(near, a, top), p(near, b, top), c);
    flag(wood, p(far, a, up + 0.02), p(far, b, up + 0.02), p(far + 0.04, (a + b) / 2, up - 0.26), c.map((k) => k * 0.9));
  }
  wood.add(new THREE.SphereGeometry(0.13, 10, 7), new THREE.Matrix4().makeTranslation(x, low + tall + 2.05, z), tint, 0.3);
  // Et rundt teppe, og en lykt i taket.
  wood.tube(p(0, 0, 0.05), p(0, 0, 0.07), 0.5, CREAM, 16);
  for (const [r0, r1, t] of [[0.5, 0.78, tint], [0.78, 1, CREAM]]) for (let i = 0; i < 16; i++) { const [a, b] = [(i / 16) * 2 * PI, ((i + 1) / 16) * 2 * PI]; wood.quad(p(r0, a, 0.07), p(r0, b, 0.07), p(r1, b, 0.07), p(r1, a, 0.07), t, null, 0.004); }
  bark.rod(p(0, 0, tall + 0.9), p(0, 0, tall - 0.25), 0.015, WOOD, 4);
  lamps.add(p(0, 0, tall - 0.38), 0.13, 6);
  for (let i = 0; i < 9; i++) { const a = door + 0.7 + i * 0.6; if (Math.abs(((a - door + PI) % (2 * PI)) - PI) < 0.55) continue; bush(green, p(r + 0.55, a, 0.25), 0.75, 5, seed + i * 7, 0.9, VINE); if (i % 3 === 0) for (let k = 0; k < 4; k++) leaf(green, 'flower', p(r + 0.75, a + 0.14 * k, 0), [0.2 * cos(k * 2), 1, 0.2 * sin(k * 2)], 0.75, [1.1, 1.05, 1], k); }
}

function bed({ wood, bark }, { x, z, turn }, tint) {
  const m = new THREE.Matrix4().makeRotationY(turn);
  const low = y0(x, z);
  const q = (a, up, b) => { const v = V(a, up, b).applyMatrix4(m); return [x + v.x, low + v.y, z + v.z]; };
  for (const [a, b] of [[-0.6, -0.42], [0.6, -0.42], [-0.6, 0.42], [0.6, 0.42]]) bark.rod(q(a, 0, b), q(a, a > 0 ? 0.72 : 0.45, b), 0.05, WOOD, 6);
  wood.box(q(0, 0.2, 0), [1.24, 0.12, 0.84], { turn: m, tint: WOOD });
  wood.box(q(0, 0.29, 0), [1.18, 0.12, 0.78], { turn: m, tint: CREAM });
  wood.box(q(-0.22, 0.325, 0), [0.76, 0.09, 0.82], { turn: m, tint });
  wood.box(q(0.12, 0.33, 0), [0.1, 0.095, 0.824], { turn: m, tint: CREAM });
  wood.add(new THREE.SphereGeometry(0.17, 12, 8), m.clone().multiply(new THREE.Matrix4().makeScale(0.8, 0.45, 1.6)).setPosition(...q(0.42, 0.39, 0)), CREAM, 0.3);
}

// En benk, en krukke, en kurv med frukt.
export const bench = ({ bark }, [x, z, a]) => { const y = y0(x, z) + 0.2; bark.tube([x - cos(a) * 0.95, y, z + sin(a) * 0.95], [x + cos(a) * 0.95, y, z - sin(a) * 0.95], 0.22, [1, 0.95, 0.85], 12); };
export function basket({ wood, bark }, x, y, z, tint, seed, r = 0.24) {
  bark.tube([x, y, z], [x, y + 0.24, z], r * 0.78, [1.5, 1.1, 0.6], 12, r);
  for (let i = 0; i < 8; i++) { const a = i * 2.4; const e = i < 6 ? r * 0.62 : r * 0.2; wood.add(new THREE.IcosahedronGeometry(0.085 + 0.02 * roll(seed + i), 1), new THREE.Matrix4().makeTranslation(x + cos(a) * e, y + (i < 6 ? 0.26 : 0.37), z + sin(a) * e), tint.map((c) => c * (0.8 + 0.4 * roll(seed + i * 3))), 0.3); }
}

// Et skilt med planker bak, så det ikke er speilvendt fra den andre siden. both er samme skilt på begge sider.
const signs = [];
const READ = 17; // skiltene leses ikke lenger unna enn dette
function put(group, wood, words, { x, y, z, turn, wide, high, ink, twice = false }) {
  for (const k of twice ? [0, PI] : [0]) {
    const s = sign([words], { wide, high, ink });
    s.position.set(x + (twice ? sin(turn + k) * 0.06 : 0), y, z + (twice ? cos(turn + k) * 0.06 : 0));
    s.rotation.y = turn + k;
    group.add(s);
    signs.push(s);
  }
  if (!twice) wood.box([x - sin(turn) * 0.035, y, z - cos(turn) * 0.035], [wide * 0.97, high * 0.92, 0.05], { turn: new THREE.Matrix4().makeRotationY(turn), tint: DARK });
}

function build(mats, group, walls, trunks, floors) {
  const piles = { wood: new Pile(), bark: new Pile(), green: new Pile() };
  const { wood, bark, green } = piles;
  const lamps = new Lamps();
  const post = (x, z, tall, r = 0.07, tint = WOOD) => { const y = y0(x, z); bark.rod([x, y - 0.2, z], [x, y + tall, z], r, tint, 7); trunks.push({ x, z, r, top: y + tall, low: y, post: true }); return [x, y + tall, z]; };
  HUTS.forEach((h, i) => hut(piles, lamps, walls, h, 40 + i * 31));
  BEDS.forEach((b, i) => bed(piles, b, [RED, BLUE, TEAL][i]));

  // Butikken: disk med stripete tak, kurver med frukt, hyller bak og en bjelle.
  {
    const { x, z0, z1, top } = SHOP;
    const y = y0(x, (z0 + z1) / 2);
    const long = z1 - z0;
    wood.box([x, y + top, (z0 + z1) / 2], [0.7, 0.08, long + 0.2], { tint: PALE });
    for (let i = 0; i < 14; i++) bark.tube([x - 0.24, y, z0 + ((i + 0.5) * long) / 14], [x - 0.24, y + top - 0.04, z0 + ((i + 0.5) * long) / 14], 0.125, i % 2 ? [1.6, 1.5, 0.6] : [1.3, 1.3, 0.5], 8);
    walls.push({ ax: x - 0.3, az: z0, bx: x - 0.3, bz: z1, lo: y - 0.5, hi: y + top }, { ax: x + 0.3, az: z0, bx: x + 0.3, bz: z1, lo: y - 0.5, hi: y + top });
    for (const z of [z0 - 0.05, z1 + 0.05]) { post(x - 0.3, z, 2.45, 0.06); post(x + 1.7, z, 2.15, 0.06); }
    for (let i = 0; i < 12; i++) {
      const [p, q] = [z0 - 0.35 + (i * (long + 0.7)) / 12, z0 - 0.35 + ((i + 1) * (long + 0.7)) / 12];
      const c = i % 2 ? CREAM : RED;
      board(wood, [x - 0.85, y + 2.3, q], [x + 2, y + 2.1, q], [x + 2, y + 2.1, p], [x - 0.85, y + 2.3, p], c);
      flag(wood, [x - 0.85, y + 2.3, p], [x - 0.85, y + 2.3, q], [x - 0.88, y + 2.06, (p + q) / 2], c);
    }
    for (const up of [0.5, 1.05]) wood.box([x + 1.62, y + up, (z0 + z1) / 2], [0.34, 0.05, long], { tint: WOOD });
    for (let i = 0; i < 5; i++) basket(piles, x + 1.62, y + 0.53, z0 + 0.4 + i * 0.7, [GOLD, RED, LIME, PINK, [2.6, 1.1, 0.3]][i], i * 9, 0.19);
    for (let i = 0; i < 6; i++) { const z = z0 + 0.3 + i * 0.58; wood.tube([x + 1.62, y + 1.08, z], [x + 1.62, y + 1.26, z], 0.09, [TEAL, CREAM, PINK, LIME, BLUE, GOLD][i], 10, 0.07); wood.tube([x + 1.62, y + 1.26, z], [x + 1.62, y + 1.31, z], 0.05, WOOD, 8); }
    basket(piles, x - 0.75, y, z0 + 0.2, [0.45, 1.5, 0.45], 3, 0.3); basket(piles, x - 0.75, y, z0 + 0.95, GOLD, 8, 0.3);
    wood.tube([BELL.x, BELL.y - 0.02, BELL.z], [BELL.x, BELL.y, BELL.z], 0.075, [0.8, 0.5, 0.3], 14);
    wood.add(new THREE.SphereGeometry(0.06, 14, 8, 0, 6.2832, 0, 1.5708), new THREE.Matrix4().makeTranslation(BELL.x, BELL.y, BELL.z), [3.4, 2.2, 0.6], 0.3);
    // Fatet der man legger det man betaler med.
    wood.tube([x, y + top + 0.04, z0 + 2.5], [x, y + top + 0.07, z0 + 2.5], 0.16, TEAL, 16, 0.2);
    lamps.add([x + 0.4, y + 1.95, (z0 + z1) / 2], 0.12, 6);
    put(group, wood, 'FRUIT SHOP', { x: x - 0.95, y: y + 2.62, z: (z0 + z1) / 2, turn: -PI / 2, wide: 2.1, high: 0.5, ink: '#ffe08a' });
  }

  // Kjøkkenet: bål med stokker rundt, en stor gryte på tre bein, og en stubbe med drikke.
  {
    for (const [f, n, r] of [[HEARTH, 11, 0.62], [POT, 8, 0.42]]) {
      const y = y0(f.x, f.z);
      for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI; bark.add(new THREE.DodecahedronGeometry(0.15, 0), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i, i * 2, i)).setPosition(f.x + cos(a) * r, y + 0.06, f.z + sin(a) * r), [0.75, 0.74, 0.76], 0.3); }
      for (let i = 0; i < 5; i++) { const a = i * 1.26; bark.rod([f.x + cos(a) * r * 0.7, y + 0.03, f.z + sin(a) * r * 0.7], [f.x - cos(a) * 0.06, y + 0.3, f.z - sin(a) * 0.06], 0.05, [0.5, 0.4, 0.3], 6); }
    }
    const y = y0(POT.x, POT.z);
    const top = [POT.x, y + 1.75, POT.z];
    for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.5; bark.rod([POT.x + cos(a) * 0.75, y - 0.05, POT.z + sin(a) * 0.75], [POT.x - cos(a) * 0.06, y + 1.85, POT.z - sin(a) * 0.06], 0.04, WOOD, 6); }
    bark.rod(top, [POT.x, y + 0.95, POT.z], 0.012, DARK, 4);
    wood.add(new THREE.SphereGeometry(POT.r, 18, 9, 0, 6.2832, 1.25, 1.9), new THREE.Matrix4().makeTranslation(POT.x, y + 0.62, POT.z), [0.32, 0.3, 0.34], 0.3);
    wood.tube([POT.x, y + 0.7, POT.z], [POT.x, y + 0.75, POT.z], POT.r * 0.98, [0.42, 0.4, 0.45], 18, POT.r);
    wood.tube([POT.x, y + 0.72, POT.z], [POT.x, y + 0.735, POT.z], POT.r * 0.9, [2.6, 1.0, 0.25], 18);
    for (let i = 0; i < 5; i++) wood.add(new THREE.IcosahedronGeometry(0.05, 1), new THREE.Matrix4().makeTranslation(POT.x + 0.2 * cos(i * 2.2), y + 0.735, POT.z + 0.2 * sin(i * 2.2)), [LIME, RED, GOLD, CREAM, LIME][i], 0.3);
    trunks.push({ x: POT.x, z: POT.z, r: 0.5, top: y + 0.8, low: y, post: true });
    wood.box([POT.x - 0.75, y + 0.52, POT.z + 0.1], [0.42, 0.06, 0.5], { tint: PALE }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bark.rod([POT.x - 0.75 + a * 0.16, y, POT.z + 0.1 + b * 0.2], [POT.x - 0.75 + a * 0.16, y + 0.5, POT.z + 0.1 + b * 0.2], 0.03, WOOD, 5);
    LOGS.forEach((l) => bench(piles, l));
    JARS.forEach((j) => jar(wood, bark, j));
    const b = y0(BAR.x, BAR.z);
    bark.tube([BAR.x, b - 0.1, BAR.z], [BAR.x, b + BAR.high - 0.02, BAR.z], 0.36, [1, 0.92, 0.8], 14, 0.32);
    wood.tube([BAR.x, b + BAR.high - 0.03, BAR.z], [BAR.x, b + BAR.high, BAR.z], 0.31, [1.9, 1.5, 1], 14);
    trunks.push({ x: BAR.x, z: BAR.z, r: 0.33, top: b + BAR.high, low: b, post: true });
    basket(piles, 37.4, y, 81.8, [2.6, 1.1, 0.3], 17, 0.28); basket(piles, 37.9, y, 82.3, LIME, 23, 0.25);
    post(37.4, 78.7, 1.5); put(group, wood, 'KITCHEN', { x: 37.36, y: y + 1.3, z: 78.58, turn: PI + 0.5, wide: 1.4, high: 0.42, ink: '#ffb070' });
  }

  // Scenen: gulv av planker, bakteppe i striper, trommer og en fløyte på et stativ.
  {
    const { x0, x1, z0, z1, high } = STAGE;
    const y = y0((x0 + x1) / 2, (z0 + z1) / 2);
    const n = 15;
    for (let i = 0; i < n; i++) wood.box([(x0 + x1) / 2, y + high - 0.05, z0 + ((i + 0.5) * (z1 - z0)) / n], [x1 - x0, 0.1, (z1 - z0) / n - 0.02], { tint: PALE.map((c) => c * (0.7 + 0.25 * roll(i * 3))) });
    for (let i = 0; i < 12; i++) bark.tube([x1 - 0.06, y - 0.1, z0 + ((i + 0.5) * (z1 - z0)) / 12], [x1 - 0.06, y + high - 0.08, z0 + ((i + 0.5) * (z1 - z0)) / 12], 0.2, WOOD.map((c) => c * (0.8 + 0.3 * roll(i))), 7);
    floors.push({ x0, x1, z0, z1, h0: y + high, h1: y + high, along: 'x', solid: false, kind: 'dekk', thick: 0.5 });
    const tops = [[x0 + 0.1, z0 + 0.1], [x0 + 0.1, z1 - 0.1], [x1 - 0.1, z1 - 0.1], [x1 - 0.1, z0 + 0.1]].map(([a, b], i) => post(a, b, i < 2 ? 3.3 : 2.9, 0.08));
    for (let i = 0; i < 4; i++) { const [a, b] = [tops[i], tops[(i + 1) % 4]]; bark.rod(a, b, 0.05, WOOD, 6); lamps.string(a, b, 7, 0.22); }
    for (let i = 0; i < 12; i++) { const [p, q] = [z0 + 0.15 + (i * (z1 - z0 - 0.3)) / 12, z0 + 0.15 + ((i + 1) * (z1 - z0 - 0.3)) / 12]; board(wood, [x0 + 0.1 + 0.07 * (i % 2), y + 3.2, p], [x0 + 0.1 + 0.07 * ((i + 1) % 2), y + 3.2, q], [x0 + 0.16 + 0.1 * ((i + 1) % 2), y + high, q], [x0 + 0.16 + 0.1 * (i % 2), y + high, p], i % 2 ? [2.4, 0.5, 0.45] : [2.9, 1.5, 0.35]); }
    walls.push({ ax: x0 + 0.15, az: z0, bx: x0 + 0.15, bz: z1, lo: y, hi: y + 3.2 });
    DRUMS.forEach((d) => drum(wood, bark, d));
    bark.rod([22.2, y + high, 72.6], [22.2, y + high + 0.68, 72.6], 0.025, WOOD, 6); wood.tube([22.2, y + high + 0.66, 72.6], [22.2, y + high + 0.69, 72.6], 0.1, RED, 10);
    for (const z of [67.6, 74.2]) { bark.rod([25.2, y - 0.1, z], [25.2, y + 0.9, z], 0.05, WOOD, 6); wood.tube([25.2, y + 0.82, z], [25.2, y + 0.92, z], 0.07, DARK, 8, 0.1); }
    put(group, wood, 'STAGE', { x: x1 + 0.04, y: y + 3.05, z: (z0 + z1) / 2, turn: PI / 2, wide: 1.7, high: 0.5, ink: '#ffb0d0' });
  }

  // Dammen: en ring av stein med vann i, sivet rundt, og et stativ med fiskestenger.
  {
    const { x, z, r, up } = POND;
    const y = y0(x, z);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * PI; bark.add(new THREE.DodecahedronGeometry(0.34, 0), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i, i * 2, i)).scale(V(1, 0.8 + 0.3 * roll(i), 1)).setPosition(x + cos(a) * (r + 0.12), y + 0.14, z + sin(a) * (r + 0.12)), [0.72, 0.74, 0.7].map((c) => c * (0.8 + 0.4 * roll(i * 3))), 0.3); trunks.push({ x: x + cos(a) * (r + 0.12), z: z + sin(a) * (r + 0.12), r: 0.3, top: y + 0.4, low: y, post: true }); }
    for (let i = 0; i < 14; i++) { const a = roll(i * 3) * 2 * PI; bent(green, i % 3 ? 'fern' : 'banana', [x + cos(a) * (r + 0.55), y, z + sin(a) * (r + 0.55)], [cos(a) * 0.5, 1.4, sin(a) * 0.5], 0.9 + 0.4 * roll(i), [0.85, 1.02, 0.55], { parts: 2, droop: 1 }); }
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; const f = 0.6 + 0.9 * roll(i * 5); const c = [x + cos(a) * f, y + up + 0.012, z + sin(a) * f]; wood.tube([c[0], c[1] - 0.01, c[2]], c, 0.2, [0.5, 1.5, 0.45], 11); if (i % 2) for (let k = 0; k < 5; k++) wood.add(new THREE.ConeGeometry(0.03, 0.1, 5), new THREE.Matrix4().makeRotationZ(0.6 * cos(k * 1.26)).setPosition(c[0] + 0.04 * cos(k * 1.26), c[1] + 0.04, c[2] + 0.04 * sin(k * 1.26)), PINK, 0.3); }
    for (const [a, b] of [[28.9, 81.2], [28.6, 83.9]]) { bark.rod([a, y - 0.1, b], [a, y + 0.72, b], 0.04, WOOD, 6); wood.rod([a - 0.12, y + 0.72, b], [a + 0.12, y + 0.72, b], 0.03, PALE, 5); }
    post(28.2, 80.2, 1.5); put(group, wood, 'FISHING', { x: 28.24, y: y + 1.3, z: 80.08, turn: PI - 0.4, wide: 1.35, high: 0.42, ink: '#9fe8ff' });
  }

  // Det store treet: en benk rundt stammen, og en trone foran.
  {
    const y = y0(MIDDLE.x, MIDDLE.z);
    for (let i = 0; i < 18; i++) {
      const [a, b] = [(i / 18) * 2 * PI, ((i + 1) / 18) * 2 * PI];
      if (sin((a + b) / 2) > 0.9) continue; // der står tronen
      const q = (r, c, up = 0.4) => [MIDDLE.x + cos(c) * r, y + up, MIDDLE.z + sin(c) * r];
      wood.quad(q(1.25, b), q(1.25, a), q(1.85, a), q(1.85, b), PALE.map((c) => c * (0.7 + 0.25 * roll(i))));
      board(wood, q(1.85, b), q(1.85, a), q(1.85, a, 0.31), q(1.85, b, 0.31), WOOD);
      if (i % 2) bark.rod(q(1.7, a, -0.1), q(1.7, a, 0.36), 0.07, WOOD, 6);
    }
    for (let k = 0; k < 10; k++) { const a = k * 0.63; const up = 1.3 + 2.4 * roll(k * 3); bent(green, k % 2 ? 'fern' : 'monstera', [MIDDLE.x + cos(a) * 0.95, y + up, MIDDLE.z + sin(a) * 0.95], [cos(a), 0.7, sin(a)], 0.8, [0.85, 1.05, 0.6], { parts: 2, droop: 1.6 }); }
    const { x, z } = THRONE;
    wood.box([x, y + 0.24, z], [1.0, 0.48, 0.72], { tint: WOOD }); wood.box([x, y + 0.5, z + 0.02], [0.86, 0.08, 0.66], { tint: [2.6, 0.5, 0.45] });
    wood.box([x, y + 1.15, z - 0.32], [1.0, 1.5, 0.12], { tint: PALE }); wood.box([x, y + 1.15, z - 0.24], [0.7, 1.05, 0.06], { tint: [2.6, 0.5, 0.45] });
    for (const s of [-1, 1]) { wood.box([x + s * 0.52, y + 0.72, z], [0.14, 0.1, 0.72], { tint: PALE }); bark.rod([x + s * 0.52, y, z + 0.28], [x + s * 0.52, y + 0.7, z + 0.28], 0.06, WOOD, 6); wood.add(new THREE.SphereGeometry(0.1, 10, 7), new THREE.Matrix4().makeTranslation(x + s * 0.5, y + 1.98, z - 0.32), GOLD, 0.3); }
    for (let i = 0; i < 5; i++) wood.add(new THREE.ConeGeometry(0.1, i === 2 ? 0.42 : 0.28, 5), new THREE.Matrix4().makeTranslation(x + (i - 2) * 0.2, y + 2 + (i === 2 ? 0.07 : 0), z - 0.32), GOLD, 0.3);
    for (const [dx, dz] of [[0.95, 0.1]]) { bark.tube([x + dx, y, z + dz], [x + dx, y + 0.64, z + dz], 0.17, WOOD, 10, 0.2); wood.tube([x + dx, y + 0.64, z + dz], [x + dx, y + 0.69, z + dz], 0.21, [2.6, 0.5, 0.45], 14); }
    walls.push({ ax: x - 0.5, az: z - 0.34, bx: x + 0.5, bz: z - 0.34, lo: y, hi: y + 2 });
    // Bordet med skjell å betale med.
    bark.tube([35.4, y - 0.05, 72.6], [35.4, y + 0.52, 72.6], 0.26, WOOD, 12, 0.3); wood.tube([35.4, y + 0.52, 72.6], [35.4, y + 0.58, 72.6], 0.34, PALE, 14);
    for (let i = 0; i < 6; i++) { const a = i * 1.05; const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-1.2, a, 0)).setPosition(35.4 + 0.2 * cos(a), y + 0.61, 72.6 + 0.2 * sin(a)); for (let k = 0; k < 5; k++) { const b = (k / 4 - 0.5) * 2; wood.add(new THREE.ConeGeometry(0.02, 0.09, 5), m.clone().multiply(new THREE.Matrix4().makeRotationZ(PI - b).setPosition(0.045 * sin(b), 0.04 * cos(b), 0)), k % 2 ? CREAM : PINK, 0.3); } }
    trunks.push({ x: 35.4, z: 72.6, r: 0.3, top: y + 0.58, low: y, post: true });
  }

  // Legen: en stripete kasse med drikke som gjør deg frisk, og et bord med bandasje.
  {
    for (const [a, tint] of [[1.23, TEAL], [-1.2, CREAM]]) { const [x, z] = spot(CLINIC, a, CLINIC.r - 0.45); const y = y0(x, z); wood.box([x, y + 0.29, z], [0.5, 0.52, 0.5], { tint: PALE, turn: new THREE.Matrix4().makeRotationY(-(CLINIC.door + a)) }); wood.box([x, y + 0.565, z], [0.56, 0.04, 0.56], { tint, turn: new THREE.Matrix4().makeRotationY(-(CLINIC.door + a)) }); }
    for (const [h, words, ink] of [[CLINIC, 'DOCTOR', '#9ff0e8'], [HOME, 'HOME', '#ffd0a0']]) {
      const far = h.r + 0.46;
      put(group, wood, words, { x: h.x + cos(h.door) * far, y: y0(h.x, h.z) + 2.42, z: h.z + sin(h.door) * far, turn: PI / 2 - h.door, wide: 1.35, high: 0.44, ink });
    }
    const [bx, bz] = [HOME.x + 1.55, HOME.z + 2.5];
    const y = y0(bx, bz); bark.rod([bx, y - 0.1, bz], [bx, y + 0.7, bz], 0.03, WOOD, 5); wood.tube([bx, y + 0.68, bz], [bx, y + 0.72, bz], 0.06, PALE, 8);
  }

  for (const c of CUPS) cup(wood, [c.x, c.y - 0.035, c.z], c.taste);

  // Lykter og vimpler mellom trærne, et gjerde der stien kommer inn, og planter rundt det hele.
  const trees = HOMES.map(([i, j, r]) => ({ x: GLADE.x + i * GLADE.tile, z: GLADE.z + j * GLADE.tile, r }));
  const hook = (t, up) => [t.x, y0(t.x, t.z) + up, t.z];
  for (const [n, [a, b, flags]] of [[2, 0], [2, 1, true], [2, 3, true], [2, 4], [2, 5, true], [4, 5], [0, 3], [1, 4, true]].entries()) {
    const [p, q] = [hook(trees[a], 4.6), hook(trees[b], 4.9)];
    const far = hypot(p[0] - q[0], p[2] - q[2]);
    const sag = 0.09 * far;
    const w = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t];
    for (let i = 0; i < 9; i++) wood.rod(w(i / 9), w((i + 1) / 9), 0.013, [0.9, 0.75, 0.5], 3);
    if (!flags) { lamps.string(p, q, Math.round(far / 0.8), sag); continue; }
    for (let i = 1; i < far / 0.42; i++) { const t = (i * 0.42) / far; const [m, l, e] = [w(t), w(t - 0.13 / far), w(t + 0.13 / far)]; const c = [RED, GOLD, TEAL, CREAM, LIME][(i + n) % 5]; flag(wood, l, e, [m[0], m[1] - 0.36, m[2]], c); }
  }
  for (const [x, z, turn] of [[43.9, 71.2, 0], [43.9, 75, 0]]) { const p = post(x, z, 2.6, 0.1); lamps.add([p[0], p[1] + 0.14, p[2]], 0.15, x > 0 && !turn ? 6 : 0); }
  line(bark, curve([[43.9, y0(43.9, 71.2) + 2.5, 71.2], [43.9, y0(43.9, 73) + 3.3, 73], [43.9, y0(43.9, 75) + 2.5, 75]], 8), 0.08, WOOD, 6);
  {
    put(group, wood, 'APE VILLAGE', { x: 43.9, y: y0(43.9, 73) + 2.75, z: 73, turn: PI / 2, wide: 2.3, high: 0.55, ink: '#ffe08a', twice: true });
  }
  // Steiner å gå på fra porten og ut til hvert sted.
  const slabs = [];
  const walk = (points) => { const c = curve(points.map(([x, z]) => [x, 0, z]), points.length * 9); let was = null; for (const [x, , z] of c) if (!was || hypot(x - was[0], z - was[1]) > 0.78) { was = [x, z]; slabs.push([x + 0.24 * (roll(x * 3 + z) - 0.5), z + 0.24 * (roll(z * 5 + x) - 0.5)]); } };
  walk([[45, 73], [41, 73.4], [37.4, 73.8], [34.4, 74.8], [32, 75.4], [29.6, 74.6], [27.6, 71.2], [25.6, 71]]);
  walk([[37.4, 73.8], [37.6, 71.4], [37.6, 68.4]]); walk([[34.4, 74.8], [35, 77.4], [36.8, 79.2]]); walk([[29.6, 74.6], [29.4, 77.6], [28, 79.8]]); walk([[28.4, 72.4], [28.8, 69], [30.6, 67.4], [31, 65.4]]); walk([[28.8, 69], [26.6, 67.8], [24.7, 65.2]]);
  slabs.forEach(([x, z], i) => { const y = y0(x, z); const k = 0.75 + 0.35 * roll(i * 3); wood.tube([x, y - 0.08, z], [x + 0.02, y + 0.035, z], 0.33 + 0.1 * roll(i), [1.75 * k, 1.65 * k, 1.45 * k], 8, 0.3 + 0.09 * roll(i)); });
  // En grønnsakhage med gjerde, klessnor ved huset, og et bord i sola.
  {
    const [x0, x1, z0, z1] = [40.2, 43.2, 61.4, 64.4];
    const y = y0(41.7, 62.9);
    const rail = (a, b, gate) => { const n = 5; for (let i = 0; i <= n; i++) { const t = i / n; bark.rod([a[0] + (b[0] - a[0]) * t, y - 0.1, a[1] + (b[1] - a[1]) * t], [a[0] + (b[0] - a[0]) * t, y + 0.55, a[1] + (b[1] - a[1]) * t], 0.045, PALE, 5); } if (!gate) for (const up of [0.2, 0.42]) bark.rod([a[0], y + up, a[1]], [b[0], y + up, b[1]], 0.03, WOOD, 5); };
    rail([x0, z0], [x1, z0]); rail([x1, z0], [x1, z1]); rail([x0, z0], [x0, z1]); rail([x0, z1], [x0 + 1, z1]); rail([x1, z1], [x1 - 1, z1]);
    for (let j = 0; j < 3; j++) { const x = x0 + 0.55 + j * 0.95; wood.box([x, y + 0.03, (z0 + z1) / 2], [0.55, 0.14, 2.5], { tint: [0.55, 0.36, 0.24] }); for (let i = 0; i < 6; i++) { const z = z0 + 0.45 + i * 0.42; if (j === 1) { wood.add(new THREE.IcosahedronGeometry(0.13, 1), new THREE.Matrix4().makeTranslation(x, y + 0.2, z), [2.9, 1.15, 0.25], 0.3); leaf(green, 'fern', [x, y + 0.26, z], [0.5, 1, 0.2], 0.3, [0.8, 1.1, 0.5], i); } else for (let k = 0; k < 5; k++) { const a = k * 1.26 + i; bent(green, j ? 'fern' : 'monstera', [x, y + 0.1, z], [cos(a), 1.1, sin(a)], j ? 0.42 : 0.32, [0.9, 1.15, 0.55], { parts: 2, droop: 1.3 }); } } }
    const [a, b] = [post(34.6, 60.6, 1.75, 0.05), post(37.8, 60.4, 1.75, 0.05)];
    const w = (t) => [a[0] + (b[0] - a[0]) * t, a[1] - 0.08 - 0.5 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i < 8; i++) wood.rod(w(i / 8), w((i + 1) / 8), 0.01, CREAM, 3);
    for (const [i, t] of [0.14, 0.34, 0.54, 0.76].entries()) { const [p, q] = [w(t), w(t + 0.15)]; const down = 0.5 + 0.2 * (i % 2); board(wood, p, q, [q[0], q[1] - down, q[2] + 0.06], [p[0], p[1] - down, p[2] + 0.06], [RED, CREAM, TEAL, GOLD][i]); }
    const [tx, tz] = [35.6, 75.9];
    const ty = y0(tx, tz);
    bark.tube([tx, ty - 0.1, tz], [tx, ty + 0.62, tz], 0.16, WOOD, 9, 0.2); wood.tube([tx, ty + 0.6, tz], [tx, ty + 0.67, tz], 0.62, PALE, 18);
    trunks.push({ x: tx, z: tz, r: 0.6, top: ty + 0.67, low: ty, post: true });
    wood.tube([tx + 0.1, ty + 0.67, tz], [tx + 0.1, ty + 0.69, tz], 0.24, CREAM, 14); for (let i = 0; i < 5; i++) wood.add(new THREE.IcosahedronGeometry(0.075, 1), new THREE.Matrix4().makeTranslation(tx + 0.1 + 0.11 * cos(i * 1.4), ty + 0.75, tz + 0.11 * sin(i * 1.4)), [GOLD, RED, LIME, PINK, GOLD][i], 0.3);
    wood.tube([tx - 0.3, ty + 0.67, tz + 0.1], [tx - 0.3, ty + 0.84, tz + 0.1], 0.06, TEAL, 10, 0.045); for (let k = 0; k < 4; k++) leaf(green, 'flower', [tx - 0.3, ty + 0.82, tz + 0.1], [0.4 * cos(k * 1.6), 1, 0.4 * sin(k * 1.6)], 0.34, [1.2, 1.1, 1], k);
    for (const c of CHAIRS) { const u = y0(c.x, c.z); bark.tube([c.x, u - 0.05, c.z], [c.x, u + 0.34, c.z], 0.18, WOOD, 10, 0.21); wood.tube([c.x, u + 0.34, c.z], [c.x, u + 0.4, c.z], 0.22, c.tint, 14); }
  }
  const free = (x, z, far) => HUTS.every((h) => hypot(h.x - x, h.z - z) > h.r + far) && trees.every((t) => hypot(t.x - x, t.z - z) > t.r + 0.3) && toPath(x, z) > 1.7 && hypot(POND.x - x, POND.z - z) > POND.r + far && !(x > STAGE.x0 - far && x < STAGE.x1 + far && z > STAGE.z0 - far && z < STAGE.z1 + far) && slabs.every(([a, b]) => hypot(a - x, b - z) > 0.75) && !(x > 39.8 && x < 43.7 && z > 61 && z < 65.2) && hypot(x - 41.6, z - 76.4) > 1.2 && !(x > SHOP.x - 1.4 && x < SHOP.x + 2.4 && z > SHOP.z0 - 0.8 && z < SHOP.z1 + 0.8);
  let last = [];
  for (let i = 0; i < 1300; i++) {
    const [u, v] = [roll(i * 1.9 + 4), roll(i * 3.7 + 1)];
    const [x, z] = [GLADE.x - 1.5 + 27 * u, GLADE.z - 1.5 + 27 * v];
    const edge = Math.min(x - GLADE.x, z - GLADE.z, GLADE.x + 24 - x, GLADE.z + 24 - z);
    if (edge > (i % 5 ? 2.4 : 12) || !free(x, z, 0.4) || last.some(([a, b]) => hypot(a - x, b - z) < 1.35)) continue;
    const inner = edge > 2.4;
    if ((x > 42 && Math.abs(z - 73) < 2.2) || (inner && [...SITS, ...LIES, ...CUPS, ...DRUMS, HEARTH, POT].some((q) => hypot(q.x - x, q.z - z) < 1.5))) continue;
    last.push([x, z]);
    const y = y0(x, z);
    const pick = inner ? 0.63 + 0.37 * roll(i * 7.3) : roll(i * 7.3);
    if (pick < 0.3) bush(green, [x, y + 0.45, z], 1.05 + 0.5 * roll(i), 8, i * 5, 0.9, VINE);
    else if (pick < 0.62) for (let k = 0; k < 7; k++) { const a = k * 0.9 + i; bent(green, k % 3 ? 'monstera' : 'banana', [x, y, z], [cos(a) * 0.8, 1.2, sin(a) * 0.8], 1.2 + 0.5 * roll(i), [0.82, 1, 0.6], { parts: 2, droop: 1.5 }); }
    else if (pick < 0.84) for (let k = 0; k < 7; k++) { const a = k * 0.9 + i; bent(green, 'fern', [x, y, z], [cos(a), 1.1, sin(a)], inner ? 0.6 : 1, [0.8, 1.05, 0.55], { parts: 2, droop: 1.4 }); }
    else for (let k = 0; k < 6; k++) { const a = k * 1.05 + i; leaf(green, k < 4 ? 'flower' : 'fern', [x + 0.2 * cos(a), y, z + 0.2 * sin(a)], [cos(a) * 0.35, 1, sin(a) * 0.35], k < 4 ? 0.95 : 0.6, k < 4 ? [1.1, 1.05, 1] : [0.8, 1, 0.55], a); }
  }
  const meshes = [wood.mesh(mats.wood), bark.mesh(mats.bark), green.mesh(mats.leaf), ...lamps.meshes()];
  group.add(...meshes);
  return { lamps, casters: meshes.slice(0, 3) };
}

// Vannet i dammen: mørkt på midten, med ringer som brer seg.
export function water(uTime, { x, y, z, r } = { ...POND, y: y0(POND.x, POND.z) + POND.up }) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(r + 0.05, 28).rotateX(-PI / 2), new THREE.ShaderMaterial({
    uniforms: { uTime },
    vertexShader: 'varying vec2 vAt; varying vec3 vP; void main() { vAt = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      uniform float uTime; varying vec2 vAt; varying vec3 vP;
      void main() {
        float r = length(vAt), up = 1.0 - abs(normalize(cameraPosition - vP).y);
        float a = length(vAt - vec2(0.5, -0.3)), b = length(vAt + vec2(0.7, -0.5));
        float ring = sin(a * 17.0 - uTime * 2.1) * exp(-a * 1.7) + sin(b * 15.0 - uTime * 1.7 + 2.0) * exp(-b * 1.9);
        vec3 c = mix(vec3(0.03, 0.17, 0.17), vec3(0.09, 0.32, 0.25), smoothstep(0.4, 1.9, r));
        c = mix(c, vec3(0.3, 0.42, 0.34), 0.06 + 0.4 * up * up * up) + vec3(0.16, 0.2, 0.15) * smoothstep(0.35, 0.8, ring);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.position.set(x, y, z);
  return mesh;
}

// --- De som bor her ---

const face = (x, z, tx, tz) => atan2(tx - x, tz - z);
const lives = (clip, kind, x, z, tx, tz, up = 0, more = {}) => ({ clip, kind, at: [x, y0(x, z) + up, z], face: face(x, z, tx, tz), ...more });
const FOLK = [
  lives('vink', 'orang', SHOP.x + 0.85, SHOP.z0 + 1.6, SHOP.x - 3, SHOP.z0 + 1.6, 0, { size: 1.12, greets: 7, stays: true }),
  lives('rore', 'orang', POT.x + 0.35, POT.z + 0.95, POT.x, POT.z, 0, { size: 1.12, greets: 4 }),
  lives('dans', 'loeve', 23.4, 72.9, 29, 71, STAGE.high, { greets: 3 }),
  lives('fiske', 'loeve', POND.x - 2.7, POND.z + 0.6, POND.x, POND.z, 0, { greets: 4 }),
  lives('feie', 'saki', HOME.x - 1.9, HOME.z + 3.4, HOME.x, HOME.z + 4, 0, { size: 0.96, greets: 4 }),
  lives('hamre', 'saki', 41.2, 76.4, 42.4, 76.4, 0, { size: 0.96, greets: 4 }),
  // De som bare har det gøy.
  lives('vink', 'saki', 41.6, 71.2, 50, 72, 0, { size: 0.9, copies: true }),           // møter deg ved porten og aper etter deg
  lives('sjonglere', 'orang', 29.2, 76.4, 34, 79, 0, { size: 1.12, greets: 4.5, tricks: ['hjul', 'klapp', 'snurr'] }),
  lives('klapp', 'loeve', 26.6, 70.9, STAGE.x0, 70.9, 0, { greets: 2.5, tricks: ['dans', 'rop'] }),   // publikum
  lives('haandstaa', 'saki', 29.6, 66.4, 33, 70, 0, { size: 0.9, greets: 4, tricks: ['hopp', 'hjul', 'klapp'] }),
  lives('bryte', 'orang', 35.4, 71.1, 35.4, 72.3, 0, { size: 1.05 }), lives('bryte', 'loeve', 35.4, 72.3, 35.4, 71.1, 0, { phase: 0.5 }),
  lives('sove', 'loeve', 24.4, 77.2, 28, 77, 0, { greets: 2.6, tricks: ['rop', 'hopp'] }),
  lives('sitte', 'saki', 38.6, 77.6, 35, 76, 0, { size: 0.9, copies: true }),
  ...[0, 1, 2].map((i) => ({ kind: ['saki', 'saki', 'orang'][i], clip: 'lope', path: ring(MIDDLE.x, MIDDLE.z, 2.75), speed: 1.5, loop: true, start: i * 0.12, chases: 1.7, size: [0.7, 0.75, 0.9][i] })), // leker sisten rundt treet
];

// --- Det man gjør ---

class VillagePlay extends TopPlay {
  constructor(chapter, group) {
    super(chapter, {
      topic: 'landsby', parent: group, wood: chapter.bane.scenery.mats.wood, fire: { x: STAGE.x1, z: 71 }, drumming: 'Nice beat!', points: (form) => Boolean(KINDS[form]?.points),
      SITS, JARS, CUPS, DRUMS, RACKS: [], BELL, HEARTHS: [{ ...at(HEARTH.x, HEARTH.z, 0.14), flame: 0.7 }],
    });
    this.forms.ting = Object.keys(KINDS).map((form) => shape(+form).geometry());
    // Det som ligger framme, er de samme formene i én haug. Det blir liggende, så det er alltid nok til alle.
    const pile = new Pile();
    for (const l of LIES) {
      const from = pile.position.length / 3;
      const p = shape(l.form);
      const m = new THREE.Matrix4().makeRotationFromEuler(KINDS[l.form].points ? new THREE.Euler(l.form === ROD || l.form === BROOM ? 1.45 : l.form === TORCH ? PI / 2 : 0, roll(l.x) * 6, 0, 'YXZ') : new THREE.Euler(l.form === MELON ? 0 : 0.1, roll(l.x + l.z) * 6, 0)).setPosition(l.x, l.y, l.z);
      const n = new THREE.Matrix3().getNormalMatrix(m);
      for (let i = 0; i < p.position.length; i += 3) { pile.position.push(...V(p.position[i], p.position[i + 1], p.position[i + 2]).applyMatrix4(m)); pile.normal.push(...V(p.normal[i], p.normal[i + 1], p.normal[i + 2]).applyMatrix3(n).normalize()); }
      pile.uv.push(...p.uv); pile.tint.push(...p.tint); pile.index.push(...p.index.map((i) => i + from));
    }
    group.add(pile.mesh(this.kit.wood));
    this.stirred = this.waits = 0;
  }

  get on() {
    const { chapter, game } = this;
    return !this.top.open && !chapter.story && !game.trip && !chapter.tag.on && !chapter.race.on && gap(game.head, MIDDLE) < NEAR && game.head.y < 5;
  }

  get day() { return null; }

  taken(s) { return super.taken(s) || this.chapter.tag.bots.some((b) => gap(b, s) < 0.55); }

  agree() {} // døgnet bestemmes av gongen

  *things() {
    for (const t of super.things()) yield t.what === 'sit' && t.s.bed ? { ...t, name: 'rest' } : t;
    for (const l of LIES) yield { what: 'thing', name: KINDS[l.form].name, hand: true, at: V(l.x, l.y, l.z), form: l.form, wide: 0.1 };
  }

  picked(t) { const { tip, name } = KINDS[t.form] ?? {}; if (tip) this.once(`ting ${name}`, t.form === FLUTE && !this.game.inVR ? 'F: play' : tip); }

  act(t) { if (t.what === 'thing') this.take('R', t); else super.act(t); }

  beat() { if (this.heat > 0.3) this.cheer(2.5); }

  // De som bor her, danser litt.
  cheer(seconds) { this.party = this.time + seconds; }

  // Alle hører det.
  noise(name, p, more) { this.sound(name, p, more); this.tell('lyd', { n: name, p: p.toArray().map((k) => Math.round(k * 10) / 10), r: more.rate ?? 1 }); }

  heard(d, seat) {
    if (d?.d === 'lyd') { if (this.on && ['ping', 'bobler', 'blader'].includes(d.n) && Array.isArray(d.p) && d.p.length === 3 && d.p.every((k) => Number.isFinite(k) && Math.abs(k) < 500)) this.sound(d.n, V(...d.p), { level: 0.6, rate: THREE.MathUtils.clamp(Number(d.r) || 1, 0.5, 3), reach: 8 }); return; }
    super.heard(d, seat);
  }

  tune(t, high) {
    if (this.time < (t.next ?? 0)) return;
    t.next = this.time + 0.32;
    const note = [0, 2, 4, 7, 9, 12, 14][THREE.MathUtils.clamp(Math.round(high * 6), 0, 6)];
    this.noise('ping', this.game.head, { level: 0.6, rate: 0.9 * 2 ** (note / 12), reach: 8 });
    this.game.shudder?.(0.15, 60);
    this.cheer(1.5);
  }

  handle(side, t, delta, p, mouth) {
    const { game } = this;
    const about = KINDS[t.form];
    const end = p.at.clone().addScaledVector(p.way, about.long ?? 0);
    const close = game.inVR && p.at.distanceTo(mouth) < 0.2;
    if (about.eats && close) this.bite(side, t);
    else if (t.form === FLUTE && close) this.tune(t, 0.5 + p.way.y * 0.9);
    else if (t.form === LADLE && Math.hypot(end.x - POT.x, end.z - POT.z) < POT.r + 0.12 && Math.abs(end.y - y0(POT.x, POT.z) - 0.75) < 0.4) this.stir(delta, end, side);
    else if (t.form === BROOM && end.y - y0(end.x, end.z) < 0.35 && t.was && t.was.distanceTo(end) > delta * 0.8) this.sweep(t, end, side);
    else if (t.form === ROD) this.fish(side, t, end, delta);
    else if (t.form === BANDAGE && game.inVR) this.heal(p.at);
    t.was = end;
  }

  bite(side, t) {
    if (this.time - t.since < 0.4) return;
    const { game } = this;
    this.held[side] = null;
    t.mesh.removeFromParent();
    this.noise('blader', game.head, { level: 0.5, rate: 1.9, reach: 2 });
    game.shudder?.(0.3, 60, side);
    game.say('Yum!', 1.5);
    this.show();
  }

  stir(delta, end, side) {
    this.stirred += delta;
    this.bubbled = (this.bubbled ?? 0) - delta;
    if (this.bubbled < 0) { this.bubbled = 0.5; this.noise('bobler', end, { level: 0.5, rate: 0.8 + 0.3 * Math.random(), reach: 4 }); this.game.world.puffs?.ring(POT.x, end.y + 0.1, POT.z, 0.15, { many: 3, size: 0.16, seconds: 0.9, up: 0.6 }); this.game.shudder?.(0.15, 60, side); }
    if (this.stirred > 4) { this.stirred = -20; this.game.say('Soup is ready!', 2.5); this.game.sound?.once('sjimp-glad'); this.cheer(3); }
  }

  sweep(t, end, side) {
    if (this.time < (t.next ?? 0)) return;
    t.next = this.time + 0.35;
    this.noise('blader', end, { level: 0.4, rate: 1.3, reach: 4 });
    this.game.world.puffs?.ring(end.x, y0(end.x, end.z) + 0.05, end.z, 0.2, { many: 4, size: 0.12, seconds: 0.5, up: 0.25 });
    this.game.shudder?.(0.15, 40, side);
  }

  // Duppen må henge over dammen litt før det napper. Da løfter du, eller trykker F på skjerm.
  fish(side, t, end, delta) {
    const { game } = this;
    const over = Math.hypot(end.x - POND.x, end.z - POND.z) < POND.r + 0.25;
    if (!over && !t.bites) { t.waits = null; return; }
    if (t.bites) {
      if (this.time - t.bites > 1.7) { t.bites = 0; t.waits = null; game.say('It got away!', 1.6); return; }
      if (game.inVR && end.y - t.from > 0.28) this.caught(side, t);
      return;
    }
    t.waits = (t.waits ?? 2.2 + 3 * Math.random()) - delta;
    if (t.waits > 0) return;
    Object.assign(t, { bites: this.time, from: end.y });
    this.noise('bobler', V(POND.x, end.y, POND.z), { level: 0.9, rate: 1.4, reach: 6 });
    game.world.puffs?.ring(POND.x, y0(POND.x, POND.z) + 0.45, POND.z, 0.25, { many: 6, size: 0.12, seconds: 0.5, up: 0.6 });
    game.shudder?.(0.9, 220, side);
    game.say(game.inVR ? 'Pull!' : 'F: pull!', 1.5);
  }

  caught(side, t) {
    Object.assign(t, { form: FISH, bites: 0, waits: null });
    this.game.say('You got a fish!', 2.2);
    this.game.sound?.once('sjimp-glad');
    this.cheer(3);
    this.show();
  }

  // Bandasjen inntil en venn, eller en av dem som bor her.
  heal(p) {
    if (this.time < this.waits) return;
    const patient = [...this.guests()].some((g) => g.head.distanceTo(p) < 0.65) || [...this.chapter.tag.bots, ...FOLK].some((b) => Math.hypot((b.at?.[0] ?? b.x) - p.x, (b.at?.[2] ?? b.z) - p.z) < 0.6);
    if (!patient) return;
    this.waits = this.time + 4;
    this.noise('ping', p, { level: 0.6, rate: 1.5, reach: 4 });
    this.game.spark?.(p, 8);
    this.game.say('All better!', 2);
  }

  work(side, t) {
    const { game } = this;
    if (KINDS[t.form].eats) { this.bite(side, t); return true; }
    if (t.form === FLUTE && !this.sells()) { if (this.time - t.since > 6) return false; this.tune(t, Math.random()); return true; }
    if (t.form === ROD && t.bites) { this.caught(side, t); return true; }
    if (t.form === BANDAGE && this.time > this.waits) { const was = this.waits; this.heal(game.head.clone().addScaledVector(game.forward, 0.9)); return this.waits !== was; }
    return false;
  }

  sells(p = this.game.head) { return Math.abs(p.x - SHOP.x) < (this.game.inVR ? 0.6 : 1.7) && p.z > SHOP.z0 - 0.3 && p.z < SHOP.z1 + 0.3; }

  // Slipper du et skjell eller en fisk over disken, har du betalt.
  drop(side) {
    const t = this.held[side];
    super.drop(side);
    if (t?.kind !== 'ting' || ![SHELL, FISH].includes(t.form) || !this.sells(this.game.inVR ? t.at : undefined)) return;
    this.noise('ping', V(SHOP.x, BELL.y, SHOP.z0 + 2.5), { level: 0.7, rate: 1.8, reach: 8 });
    this.game.say(t.form === FISH ? 'Sold! Pick a fruit.' : 'Thank you! Pick a fruit.', 2.4);
    this.cheer(2);
  }
}

export class Village {
  constructor(chapter) {
    const { bane, group } = chapter;
    this.game = chapter.game;
    this.group = new THREE.Group();
    this.group.name = 'landsby';
    const [walls, trunks, floors] = [[], [], []];
    signs.length = 0;
    build(bane.scenery.mats, this.group, walls, trunks, floors);
    this.uTime = { value: 0 };
    this.group.add(water(this.uTime));
    for (const w of walls) bane.raise(w);
    for (const { at: [x, h, z] } of FOLK.filter((p) => p.at)) trunks.push({ x, z, r: 0.27, top: h + 1, low: h, post: true });
    for (const t of trunks) bane.plant(t);
    for (const p of floors) bane.lay(p);
    this.solid = { walls, trunks, floors };
    this.bane = bane;
    group.add(this.group);
    this.play = new VillagePlay(chapter, this.group);
    bane.rests.add(this.group, MIDDLE.x, MIDDLE.z, SEEN);
    loadThrong().then((data) => {
      if (this.gone) return;
      this.throng = new Throng(data, FOLK, this.game.figureLight, { near: 4.5, most: 2, reach: 24 });
      this.group.add(this.throng.group);
      bane.rests.at = null; // de nye skal hvile når resten gjør det
      for (const s of bane.rests.list) if (s.object === this.group) s.near = !s.near;
      this.game.cold = true;
    }).catch((error) => console.warn('landsbyen', error)); // da står stedet der uten dem
  }

  update(delta) {
    const { game, throng, play } = this;
    play.update(delta);
    const far = gap(game.head, MIDDLE);
    if (far > SEEN) return;
    this.uTime.value += delta;
    for (const s of signs) s.visible = gap(s.position, game.head) < READ;
    if (!throng) return;
    const party = play.party > play.time;
    for (const [i, p] of throng.people.entries()) if (!p.legs) p.clip = party && i !== 3 ? ['dans', 'klapp', 'hopp'][i % 3] : FOLK[i].clip;
    throng.update(delta, game.head, game.forward);
    throng.ran = true;
    (this.antics ??= new Antics(game, throng)).update(delta);
  }

  leave() {
    this.gone = true;
    this.play.leave();
    this.throng?.dispose();
    for (const w of this.solid.walls) this.bane.raise(w, true);
    for (const t of this.solid.trunks) this.bane.plant(t, true);
    for (const p of this.solid.floors) this.bane.lay(p, true);
  }
}
