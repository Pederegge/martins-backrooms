// Lekene i den store jungelen: rutsjebanene, løftelianene, husken og tauet som snurrer. Her står bare hvor alt er, i meter som i villmark.js.
// Hvordan de virker står i rutsje.js og slenge.js, og hvordan de ser ut i lekebygg.js. De er bare med i den vanlige jungelen,
// og er borte mens historien begynner, se spare() i villdag.js.
import { CatmullRomCurve3, Vector3 } from 'three';

const deck = (x0, z0, x1, z1, h, more = {}) => ({ x0, z0, x1, z1, h0: h, h1: h, along: 'x', solid: false, kind: 'dekk', course: true, toy: true, ...more });
const LOOKOUT = 22; // det samme som TOWER.high i villferd.js

// Rutsjebanene: punktene midt i bunnen av renna, fra toppen og ned. pace er farten den går mot, i meter i sekundet.
export const SLIDES = [
  { name: 'skog', pace: 10.5, points: [ // fra det midterste dekket over trærne og ned i leiren
    [64.5, 33.3, 62], [70.5, 31, 63.2], [77.5, 27.6, 66.8], [82.8, 24.2, 73.4], [83.4, 20.9, 81.4], [79.4, 17.6, 88.4], [72.2, 14.4, 90.4], [66.4, 11.3, 86.6],
    [66.2, 8.4, 80.4], [70.6, 5.6, 75.7], [77, 3.2, 74], [83.4, 1.6, 74], [86, 1.3, 74.4]] },
  { name: 'lagune', pace: 9.5, points: [ // fra utkikken, i en sving over vannet og ned i lagunen
    [59.2, 21.8, 52.5], [61.2, 20.6, 48.4], [66, 18.2, 43.6], [70.2, 15.4, 37.6], [68.6, 12.4, 31], [62.6, 9.6, 27], [60.8, 7.4, 23.6], [65, 5.2, 21.2], [72, 3.2, 23], [77.6, 1.7, 26.6], [81.6, 1.3, 30.4]] },
];
const STEP = 0.5; // så tett ligger punktene, i meter

for (const s of SLIDES) {
  const curve = new CatmullRomCurve3(s.points.map((p) => new Vector3(...p)), false, 'centripetal');
  curve.arcLengthDivisions = 600;
  s.long = curve.getLength();
  s.count = Math.round(s.long / STEP);
  s.path = curve.getSpacedPoints(s.count);
}
// Hvor lavt undersiden av en rutsjebane er rett over dette stedet, eller Infinity. Den som er høyere enn det, ville stått inni renna.
const LOW = SLIDES.flatMap((s) => s.path.filter((p) => p.y < 4.5));
export const chuteAt = (x, z, far = 0.95) => LOW.reduce((low, p) => (p.y < low && Math.abs(p.x - x) < far && Math.hypot(p.x - x, p.z - z) < far ? p.y : low), Infinity) - 0.12;

// Stedet på banen etter så mange meter.
export function along(slide, far, into) {
  const t = Math.min(slide.count - 0.001, Math.max(0, (far / slide.long) * slide.count));
  const i = Math.floor(t);
  return into.copy(slide.path[i]).lerp(slide.path[i + 1], t - i);
}

// Løftelianene: tar du tak nede, drar de deg rett opp og setter deg av på dekket. at er bakken de henger over.
// Med hung henger den fra det nærmeste treet, og ikke fra en egen stamme.
const lift = (x, z, ground, high, toss, more = {}) => ({ x, y: ground + 5.75, z, long: 5, rail: [x, high + 7.6, z], toss, lift: true, carry: 7.5, land: high, course: true, toy: true, ...more });
const hung = (...a) => lift(...a, { hung: true });
export const LIFTS = [
  lift(61.3, 54.8, 0.45, LOOKOUT, [-3.8, 0]),   // fra stranda ved lagunen og opp til utkikken med stupebrettet
  lift(56, 90.5, 1.9, 32, [0, -3.2]),           // fra skogen ved leiren og helt opp til dekkene over trærne
  // Opp til ringen av små dekk, til kjempetrærne og til trehusene, så det er lett å komme opp igjen når man faller.
  hung(70.9, 69.3, 1.2, 12, [-1.2, -2.8]), hung(58.1, 84.2, 1.2, 12, [3, 0]), hung(51.4, 94.7, 1.6, 12, [0, 3]),
  hung(99, 71, 1.4, 13, [3.2, 0]), hung(99, 92, 2, 13, [3.2, 0]),
  hung(50.4, 76.7, 1, 14.1, [-2.5, 0]), hung(92.6, 86.6, 1.6, 13.9, [-2.5, 0]),
  hung(104, 105.1, 1.1, 15.2, [3, 0]), hung(93.1, 55.4, 0.7, 15.8, [3.2, 0]), hung(36, 56.6, 1, 14.2, [3, 0]),
];

// Husken: et dekk på stranda, og et langt tau som henger klart ved kanten. Den går ut over lagunen.
export const PERCH = deck(74, 53, 77, 56.6, 3.2);
const RAMP = { x0: 74.7, z0: 56.6, x1: 76.3, z1: 64.4, h0: 3.2, h1: 1.42, along: 'z', solid: false, kind: 'bro', course: true, toy: true };
export const SWING = { x: 75.5, y: 11.4, z: 46.6, long: 9.7, lean: [0, 6.3], thick: 0.045, course: true, toy: true };

// Tauene som snurrer rundt masta ute i vannet ved enden av brygga. arm er hvor langt ut de er festet.
export const WHEEL = { x: 86.7, z: 41.6, high: 6.9, arm: 2.4, long: 5.5, many: 3 };
export const SPINNERS = Array.from({ length: WHEEL.many }, (_, i) => [
  { x: WHEEL.x, y: WHEEL.high, z: WHEEL.z, long: WHEEL.long, wheel: WHEEL, turn: (i / WHEEL.many) * Math.PI * 2, thick: 0.045, course: true, toy: true },
  { x: WHEEL.x, y: WHEEL.high, z: WHEEL.z, long: WHEEL.arm, wheel: WHEEL, turn: (i / WHEEL.many) * Math.PI * 2, thick: 0.11, arm: true, course: true, toy: true },
]).flat();

// En stor grein man går opp fra leiren til dekket ved stranda.
export const BRANCH = { x0: 68.5, z0: 68, x1: 69.8, z1: 78, h0: 4.6, h1: 1.1, along: 'z', solid: false, kind: 'gren', course: true, toy: true };
export const STANDS = [PERCH, RAMP, BRANCH];

// Soppene fra leiren og opp til dem som går rundt kjempetreet: x, z, bredden på hatten og hvor høyt den er.
export const CAPS = [[63.6, 77.8, 1.4, 2.4], [65.6, 73.4, 1.3, 4.6], [72.6, 71, 1.3, 7.6], [73, 65.4, 1.3, 11], [67.2, 63, 1.3, 14.2]];

// Skiltene: det som står på dem, og hvor. turn er veien de ser, der 0 er mot sør, og big er størrelsen.
export const SIGNS = [
  { words: 'DIVE!', arrow: 'up', at: [63.6, 0.35, 54.6], turn: 0.55, big: 1.7 }, // ved løftelianen på stranda
  { words: 'TREETOPS', arrow: 'up', at: [58, 1.9, 91.4], turn: 0.9, big: 1.4 },
  { words: 'DIVE!', arrow: 'on', at: [54.7, LOOKOUT, 53.5], turn: 0.25 },
  { words: 'SLIDE', arrow: 'on', at: [60.1, LOOKOUT, 53.6], turn: -0.25 },
  { words: 'SLIDE', arrow: 'on', at: [63.3, 33.5, 60.4], turn: -1.57 },
  { words: 'SWING', arrow: 'on', at: [73.7, 1.3, 65], turn: 0.1 },
  { words: 'SPIN', arrow: 'on', at: [83.6, 0.5, 43.6], turn: -1.1 },
];

// Stammer må stå unna dette: banene der de går lavere enn kronene, lianene og soppene.
export const inWay = (x, z) => SLIDES.some((s) => s.path.some((p) => p.y < 24 && Math.hypot(p.x - x, p.z - z) < 4))
  || LIFTS.some((s) => Math.hypot(s.x - x, s.z - z) < 3) || CAPS.some(([a, b, r, h]) => Math.hypot(a - x, b - z) < r + (h > 6 ? 3 : 0.9))
  || STANDS.some((p) => x > p.x0 - 0.8 && x < p.x1 + 0.8 && z > p.z0 - 0.8 && z < p.z1 + 0.8) || (Math.abs(x - SWING.x) < 5 && z > 44 && z < 57);
