// Veiene oppe i trærne i den store jungelen: små dekk rundt trær som står der fra før, med lianer, sopper og taubaner imellom.
// De går i ring rundt leiren, så man alltid kan hoppe eller slenge seg videre. På sørstranden av lagunen står kjempetreet med stupet.
// Bare kartet. Utseendet er i villferdbygg.js og stupet i villstup.js. Alt er i meter, som i villmark.js.
import * as leker from './lekekart.js';
import * as sving from './svingkart.js';

const deck = (x0, z0, x1, z1, h, more = {}) => ({ x0, z0, x1, z1, h0: h, h1: h, along: 'x', solid: false, kind: 'dekk', course: true, ...more });
const nest = (x, z, h) => deck(x - 1.5, z - 1.5, x + 1.5, z + 1.5, h, { nest: true });

// Kjempetreet med utkikken: x, z, bredden på stammen, dekket nede og dekket øverst.
export const TOWER = { x: 56, z: 57, r: 1.25, low: 4.6, high: 22, top: 29 };
const { low: L, high: H } = TOWER;
export const UP = 12; // ringen av små dekk rundt leiren, høyt over bakken
const LIFT = { x: 58.9, z: 60.9 }; // luka lianen drar deg opp gjennom
export const PLANK = deck(55.2, 44, 56.8, 53, H, { plank: true }); // slutter på en rutelinje, for det er rutene som sier hvor det er vann
const TOP = [
  deck(52, 53, 60, 59.8, H), deck(52, 59.8, 57.9, 62, H), deck(59.9, 59.8, 60.9, 62, H), PLANK,
];
export const ARRIVE = { x: 67.6, z: 57.2, turn: 0.12 }; // her på stranda begynner historien, med lagunen og fossen foran deg, se oase.js
export const DOOR = { x: 55, z: 60 }; // her holdes det fritt til døra opp til tretoppene

export const NESTS = {
  bekk: nest(98.2, 66, 2.3), sti: nest(84.4, 65.8, 2), strand: nest(69.3, 66.6, UP), bakke: nest(61.2, 67.7, UP), avsats: nest(69.3, 66.6, L),
  vest: nest(61.6, 75.8, UP), veikryss: nest(60.5, 83.9, UP), stokk: nest(59.6, 96.6, UP), ruin: nest(51.4, 97, UP), tempel: nest(41.1, 102.3, UP), sopp: nest(106, 102.9, 12.6),
  lagune: { ...nest(58, 36, 4.6), x0: 56, z0: 34, x1: 60, z1: 38, poles: true }, // på stolper ute i vannet, og langs rutelinjene som planken
};
// Trærne ringen henger i: x, z og hvor bred stammen er. De står tett inntil dekkene, klar av lianene, soppene og stiene.
export const HOLDS = [[67.4, 68.9, 0.5], [58.5, 68.6, 0.55], [58.9, 75.8, 0.6], [60.5, 86.7, 0.6], [62.2, 95.6, 0.55], [51.4, 99.6, 0.6], [41.1, 99.7, 0.65], [103.3, 102.3, 0.6]];
export const STANDS = [
  deck(54.3, 59, 61, 62.6, L, { tower: true }), { x0: 46, z0: 60.3, x1: 54.3, z1: 61.9, h0: 1.15, h1: L, along: 'x', solid: false, kind: 'bro', course: true },
  ...TOP, ...Object.values(NESTS), ...leker.STANDS, ...sving.STANDS,
];

// Sopper: x, z, bredden på hatten og hvor høyt toppen er.
export const CAPS = [
  [96.6, 70.6, 1.1, 2.6], [77, 66.2, 1.4, 3], [57.6, 65.6, 1.2, 3.4],     // kjempetrærne, stranden og utkikken
  [59, 89.6, 1.2, 3.4], [67.2, 99, 1.4, 2.2],                             // forbi leiren og til hinderløypa
  [46, 100, 1.3, 3.2], [42.2, 107, 1.2, 3.4],                             // til ruinene
  [51, 121.9, 1.5, 2.4], [55.8, 121.2, 1.2, 4.6],                         // fra ruinene til hinderløypa
  [101.5, 117.5, 1.4, 4.2], [107.6, 109.6, 1.3, 2.8],                     // soppskogen
  [51, 54.4, 1.3, 3.2], [46, 50.4, 1.3, 3],                               // til klippen i vest
  [104.2, 52.4, 1.4, 3.4], [110.8, 56, 1.4, 8],                           // opp i det høyeste treet
  [67.4, 51.6, 1.4, 1.7], [69.4, 45.2, 1.4, 2.7], [64.4, 39.6, 1.4, 3.7], [42.6, 44.6, 1.3, 5.9], // over lagunen, og oppå klippen i vest
  [49, 58.3, 1.3, 6.6], [49.2, 64.4, 1.3, 10], [55.2, 67, 1.3, 13.4], [62, 65.2, 1.3, 16.8], [65.2, 60.4, 1.3, 19.8], // rundt kjempetreet og opp til utkikken
  [57, 87.2, 1.3, 7.8], [63.6, 100.2, 1.3, 7], [47.4, 103.4, 1.3, 7.8], [102.2, 108.6, 1.3, 7.8],   // opp til ringen rundt leiren
  [112.6, 51, 1.4, 12.6], [113.4, 57.6, 1.4, 17],                         // og videre opp i det høyeste treet
  ...leker.CAPS,
];
const HIGHEST = 6; // hatter høyere enn dette er oppe mellom kronene, og trenger mer plass

const vine = (x, z, stand, way, more = {}) => ({ x, y: stand + 6.6, z, long: 6.45, wide: 2.4, way, course: true, ...more });
export const VINES = [
  vine(65.25, 67.15, UP, [1, 0]), vine(61.4, 71.75, UP, [0, 1], { phase: 1 }), vine(61, 79.85, UP, [0, 1], { phase: 2 }), vine(55.5, 97, UP, [1, 0], { phase: 3 }), vine(106, 98.7, 12.8, [0, 1], { phase: 4 }),
  vine(53.6, 38.5, 4.6, [-0.88, 0.47], { tour: true, root: [45.2, 8, 40.2] }), // fra lagunen og inn til klippen
  // Lianen som drar deg opp til utkikken, og to taubaner fra klippen med fossen.
  { x: LIFT.x, y: L + 5.4, z: LIFT.z, long: 5, rail: [LIFT.x, H + 6.2, LIFT.z - 0.5], toss: [0, -2.6], lift: true, course: true },
  { x: 57.4, y: 12.4, z: 13, long: 2.5, rail: [44, 11.7, 33], over: 1.4, course: true },
  { x: 88.4, y: 12.4, z: 14, long: 2.5, rail: [103.4, 4.8, 44], over: 1.4, course: true },
  ...leker.LIFTS, leker.SWING, ...leker.SPINNERS, ...sving.VINES, ...sving.HIGHWAYS.flat(2),
];

// Det man kan sikte på når man spretter fra en sopp.
export const LANDS = [
  ...Object.values(NESTS).map((p) => [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, p.h0]),
  [57.6, 60.8, L], [101.6, 73, 5], [102.2, 70.4, 13], [118, 55.4, 21], [75, 100, 2.9], [42.5, 113, 4], [44.6, 118.4, 4], [40, 45, 5.2], [61.5, 122, 4.6], [75.5, 54.6, 3.2],
].map(([x, z, top]) => ({ x, z, top }));

// Trær og busker som ville stått i veien. De tas bort etter at skogen er plantet, så resten av den står som før.
export const inWay = (x, z) => Math.hypot(TOWER.x - x, TOWER.z - z) < 6.2 || (x > 45 && x < 55 && z > 59 && z < 63.2)
  || leker.inWay(x, z) || sving.inWay(x, z) || CAPS.some(([a, b, r, h]) => Math.hypot(a - x, b - z) < r + (h > HIGHEST ? 3.2 : 0.9)) || VINES.some((s) => !s.rail && !s.toy && Math.abs(x - s.x) < (s.way[0] ? 4 : 1.1) && Math.abs(z - s.z) < (s.way[1] ? 4 : 1.1));
export const inNest = (x, z) => Object.values(NESTS).some((p) => x > p.x0 - 0.3 && x < p.x1 + 0.3 && z > p.z0 - 0.3 && z < p.z1 + 0.3);
