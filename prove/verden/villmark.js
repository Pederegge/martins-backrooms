// Den store jungelen: et eget sted man går til fra lobbyen for å leke, klatre, bygge og utforske. Historien har sin egen jungel, i jungel.js.
// Her står kartet og det man kan gå på. Utseendet er i villbygg.js, dagen og natten i villdag.js, og byggingen i hytte.js.
//
// Alt er i meter. x går mot øst og z mot sør. Leiren er i midten, lagunen i nord, byggeplassen i vest, kjempetrærne i øst,
// soppskogen i sørøst og ruinene i sørvest.
import { town, mountainside } from './lyktekart.js';
import { CELL } from './bane.js';
import { addSecrets } from './skjult.js';
import { Height } from './hemmelig.js';
import { Terrain, bumps } from './terreng.js';
import { RICH } from './svake.js';
import * as course from './villloype.js';
import * as ferd from './villferd.js';
import { SKIDS, TREES as SWINGERS } from './svingkart.js';
import * as leker from './lekekart.js';
import * as topp from './toppkart.js';

export const [WIDE, LONG] = [152, 152];
export const CAMP = { x: 76, z: 84 };
export const LAGOON = { x: 72, z: 36, rx: 32, rz: 17 };
export const FALLS = { x: 73, z: 14.4, top: 8.7 };
export const GLADE = { x: 20, z: 60, n: 12, tile: 2, base: 1 };   // byggeplassen: hjørnet, og hvor mange fliser den er hver vei
export const HUTS = [{ x: 31, z: 62.4, r: 2.5 }, { x: 22.6, z: 63.2, r: 2.3 }]; // hyttene i landsbyen: hjemmet og legen, se landsby.js
export const SITES = { hut: [49.3, 61.4, 2.6], film: [46.4, 61.9, 2], stall: [59.2, 85.3, 2], tower: [61.6, 77.4, 1.7] }; // det apene bygger på turen i starten, og hvor mye plass det trenger, se apebykart.js
// Små steder å oppdage ute i skogen, på sidene og rundt tempelet: hva, x, z og hvor det vender. De er lagt der det er åpent mellom trærne, se skogrom.js.
export const NOOKS = [
  ['stokk', 56, 135, 0], ['dam', 49.5, 92, 2.2], ['rot', 16, 111.5, 0.4], ['dam', 14, 129, 1], ['eng', 31, 141, 2], ['leir', 9.5, 95, 0.2], ['steiner', 12, 141, 1],
  ['stokk', 11, 120, 1], ['eng', 20, 121, 0], ['rot', 80, 139, 3], ['leir', 95, 138, 3.4], ['steiner', 86, 126, 2], ['dam', 111.5, 125, 0], ['rot', 118, 114, 1.2], ['eng', 110, 134.5, 1],
  ['stokk', 127, 130, 0], ['leir', 139, 129, 4.2], ['dam', 137, 109, 3], ['eng', 134, 118, 2], ['steiner', 130, 99, 1.5], ['rot', 141, 99.5, 1.8], ['stokk', 142.5, 88, 1], ['leir', 130, 88, 4.4],
  ['eng', 121, 105, 0.6], ['eng', 39, 90, 1.2], ['rot', 18, 94, 0.9], ['eng', 63, 140.5, 0.3],
];
export const crafts = (x, z) => Math.hypot(x - STORE.x, z - STORE.z) < STORE.r + 0.4 || (Math.abs(x - 36) < 2.7 && z > 98 && z < 107) || Object.values(SITES).some(([a, b, r]) => Math.hypot(a - x, b - z) < r) || NOOKS.some(([, a, b], i) => {
  if (Math.hypot(a - x, b - z) > 7) return false;
  const [c, s] = opening(i);
  const along = Math.min(6, Math.max(0, (x - a) * c + (z - b) * s)); // og en åpen gang inn dit, der det vender
  return Math.hypot(a + c * along - x, b + s * along - z) < (along > 1.5 ? 1.25 : 2.7);
});
// Stedene vender mot den nærmeste stien, så du ser inn i dem når du kommer.
const openings = [];
export const opening = (i) => openings[i] ??= (() => { const [, x, z] = NOOKS[i]; const [a, b] = [toPath(x - 1, z) - toPath(x + 1, z), toPath(x, z - 1) - toPath(x, z + 1)]; const l = Math.hypot(a, b) || 1; return [a / l, b / l]; })();
export const STORE = { x: 80.8, z: 76, r: 2.5, turn: Math.atan2(76 - 80.8, 79.4 - 76) }; // inngangen til den store butikken, rett ved leirbålet og vendt mot det, se villbutikk.js
export const RUIN = { x: 36, z: 122, base: 1.2 };
export const FORT = { x: 55.4, z: 74.9, turn: 0.95, room: 4.6 };         // skiltet til Build to survive ved stien til byggeplassen, og hvor mye plass det har for planter
export const GROVE = { x: 118, z: 122 };                            // soppskogen
export const FIRE = { x: 76, z: 79.4 };
export const ROOF = 34;
const UPPER = 80;    // det samme når du er på toppen
const UNDER = ferd.TOWER.high - 0.1; // er øynene lavere enn dette, ser og hører spillet ingenting til toppen

export const roll = (n) => { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
export const lagoonAt = (x, z) => Math.hypot((x - LAGOON.x) / LAGOON.rx, (z - LAGOON.z) / LAGOON.rz);

// Stiene fra leiren og ut. De er lyse og åpne, så man finner fram uten piler.
export const PATHS = [
  [[76, 84], [75, 72], [70, 62], [68, 55]],                  // til stranden
  [[76, 84], [62, 82], [50, 76], [44, 73]],                  // til byggeplassen
  [[76, 84], [84, 80], [90, 77]],                            // til kjempetrærne
  [[76, 84], [86, 96], [98, 108], [108, 116]],               // til soppskogen
  [[76, 84], [66, 96], [52, 104], [38, 107]],                // til ruinene
  [[44, 62], [44, 55], [42, 52]],                            // fra byggeplassen og opp på klippen
  [[96, 60], [106, 64], [108, 80], [110, 100], [112, 110]],  // under kjempetrærne
  [[30, 84], [27, 96], [30, 107]],                           // bak byggeplassen
];
export function toPath(x, z) {
  let near = Infinity;
  for (const p of PATHS) for (let i = 1; i < p.length; i++) near = Math.min(near, Terrain.gap([...p[i - 1], ...p[i]], x, z));
  return near;
}

// Steder der bakken er jevn: x, z, så langt den er helt flat, der den er vanlig igjen, og høyden.
const FLAT = [[CAMP.x, CAMP.z, 8, 15, 1.1], [32, 72, 17, 24, GLADE.base], [RUIN.x, RUIN.z, 18, 25, RUIN.base]];

const height = (x, z) => {
  let h = 1.1 + 0.45 * Math.sin(x * 0.11 + 1) * Math.cos(z * 0.09) + 0.35 * Math.sin(x * 0.21 + z * 0.17) + 0.14 * Math.sin(x * 0.6) * Math.sin(z * 0.53 + 2);
  h += 1.5 * smooth(20, 6, Math.hypot(x - 58, z - 104)) + 1.3 * smooth(17, 4, Math.hypot(x - 94, z - 128)) + 1.1 * smooth(16, 4, Math.hypot(x - 100, z - 90));
  h -= 0.6 * smooth(22, 10, Math.hypot(x - GROVE.x, z - GROVE.z)); // soppskogen ligger i en grop
  for (const [a, b, r0, r1, to] of FLAT) h = mix(h, to, smooth(r1, r0, Math.hypot(x - a, z - b)));
  // Stranden og bunnen av lagunen.
  const r = lagoonAt(x, z);
  h = mix(0.1 + 1.5 * (r - 1), h, smooth(1.0, 1.55, r));
  if (r < 1.08) h = Math.min(h, 0.12 - 4.3 * smooth(1.04, 0.5, r));
  h -= 2.6 * smooth(7, 2, Math.hypot(x - 51.5, z - 35)) * smooth(1.05, 0.9, r); // dypt der man hopper fra klippen
  h = Math.min(h, mix(h, -0.42, smooth(4.6, 2.2, Math.hypot((x - FALLS.x) * 0.9, z - 19.4)))); // kulpen under fossen er så grunn at man vasser i den
  // Ytterst stiger det, så skogen lukker seg rundt.
  const rim = Math.min(x, z, WIDE - x, LONG - z);
  return h + 5.5 * smooth(12, 0, rim);
};
export const ground = bumps(WIDE, LONG, 2, height);

// --- Det man kan stå på ---

const block = (x0, z0, x1, z1, h, more = {}) => ({ x0, z0, x1, z1, h0: h, h1: h, along: 'x', solid: true, kind: 'klippe', ...more });
const deck = (x0, z0, x1, z1, h, more = {}) => ({ x0, z0, x1, z1, h0: h, h1: h, along: 'x', solid: false, kind: 'dekk', ...more });
const ramp = (x0, z0, x1, z1, h0, h1, along, more = {}) => ({ x0, z0, x1, z1, h0, h1, along, solid: false, kind: 'bro', ...more });

// Klippen med fossen, med en hule bak vannet, og klippen man hopper fra i vest. Hver hylle er lav nok til å klatre opp på.
export const CLIFFS = [
  block(56, 6, 70, 18, 9), block(76, 6, 90, 18, 9), block(70, 6, 76, 11.5, 8.6), block(70, 11.5, 76, 17.6, 0.45),
  block(69.9, 11.5, 76.1, 15.2, 8.6, { thick: 5.2 }),
  block(51, 8, 56, 19, 3), block(52.5, 6, 56, 13, 6), block(90, 8, 96, 20, 4.4), block(90, 6, 94, 14, 6.8), block(96, 12, 101, 21, 2.2),
  block(36, 30, 46, 41, 8), block(34, 41, 44, 47, 5.2), block(32, 47, 41, 52, 2.6), block(35.5, 29.5, 40.5, 35, 11), block(31, 34, 36, 41, 5.6),
];

// Ruinen: en trappepyramide med en gang tvers gjennom. Der inne lyser det av krystaller.
const STEPS_ = [13, 10.4, 7.8, 5.4, 3.2];
export const STORY = 1.4;
const HALL = 1.5; // halve bredden på gangen
export const TEMPLE = STEPS_.flatMap((r, i) => {
  const h = RUIN.base + STORY * (i + 1);
  const { x, z } = RUIN;
  const more = { kind: 'ruin', step: i };
  if (i > 1) return [block(x - r, z - r, x + r, z + r, h, { ...more, thick: STORY + (i === 2 ? 0.02 : 1) })];
  return [block(x - r, z - r, x + r, z - HALL, h, more), block(x - r, z + HALL, x + r, z + r, h, more)];
});
TEMPLE.push(ramp(RUIN.x - 1.7, RUIN.z - 15.6, RUIN.x + 1.7, RUIN.z - 3, RUIN.base, RUIN.base + STORY * 5, 'z', { solid: true, kind: 'trapp' }));

// Kjempetrærne: x, z, høyden på dekket og hvor bred stammen er. Broene går i ring, med lianer tvers over.
export const GIANTS = [[104, 72, 13, 1.2], [104, 92, 13, 1.1], [120, 72, 16, 1.4], [120, 92, 16, 1.3], [136, 72, 19, 1.4], [136, 92, 19, 1.3], [120, 56, 21, 1.5]];
export const GIANT = 34; // toppen av stammene
const HALF = 4;
export const DECKS = GIANTS.flatMap(([x, z, h], n) => {
  // En luke i det ene hjørnet, så man kan klatre rett opp langs stammen.
  const [sx, sz] = [[1, 1], [1, -1], [-1, 1], [1, 1], [-1, -1], [-1, 1], [1, 1]][n];
  const [a, b] = sx > 0 ? [x - HALF, x + 0.3] : [x - 0.3, x + HALF];
  const [c, d] = sx > 0 ? [x + 0.3, x + HALF] : [x - HALF, x - 0.3];
  const [e, f] = sz > 0 ? [z - HALF, z + 0.4] : [z - 0.4, z + HALF];
  return [deck(a, z - HALF, b, z + HALF, h, { giant: n }), deck(c, e, d, f, h, { giant: n }), deck(c, sz > 0 ? z + 2.3 : z - HALF, d, sz > 0 ? z + HALF : z - 2.3, h, { giant: n })];
});
export const BRIDGES = [
  ramp(107.8, 70, 116.2, 71.6, 13, 16, 'x'), ramp(123.8, 72.6, 132.2, 74.2, 16, 19, 'x'), ramp(135, 75.8, 136.6, 88.2, 19, 19, 'z'),
  ramp(123.8, 90, 132.2, 91.6, 16, 19, 'x'), ramp(107.8, 92.6, 116.2, 94.2, 13, 16, 'x'), ramp(102, 75.8, 103.6, 88.2, 13, 13, 'z'),
];
// Hylla rundt stammen der den veltede stokken ender. Derfra klatrer man videre opp til dekket.
export const LEDGE = deck(100.2, 71.2, 103, 74.8, 5, { ledge: true });
// Den veltede stammen fra bakken og opp i det første treet, og en til over stien ved ruinene.
export const LOGS = [
  ramp(87.6, 72.2, 100.4, 73.8, ground.at(87.6, 73) + 0.1, 5, 'x', { kind: 'stokk' }),
  ramp(54, 98.4, 64, 99.8, ground.at(54, 99) + 0.2, ground.at(64, 99) + 1.7, 'x', { kind: 'stokk' }),
];
// Brygga i lagunen, og en flåte ute på vannet.
// De følger rutene, for det er rutene som sier hvor det er vann.
// Kantene er faste, så den som svømmer, må dykke under eller klatre opp, og ikke får bordene gjennom hodet.
const quay = { kind: 'brygge', solid: true, thick: 0.35 };
export const PIER = [deck(80, 44, 82, 58, 0.5, quay), deck(78, 40, 84, 44, 0.5, quay), deck(60, 30, 64, 34, 0.18, { ...quay, raft: true })];

export const PIECES = [...CLIFFS, ...TEMPLE, ...DECKS, LEDGE, ...BRIDGES, ...LOGS, ...PIER, ...course.STANDS, ...ferd.STANDS];

// Soppen man spretter på: x, z, bredden på hatten og hvor høyt den står.
export const MUSHROOMS = [
  [108, 114, 1.0, 0.7], [111, 117, 1.2, 1.3], [114.5, 115, 1.5, 2.2], [118, 117.5, 1.9, 3.6], [121.6, 113.6, 1.5, 2.0], [125.6, 116.6, 1.8, 3.2],
  [112, 122, 1.4, 1.7], [115.4, 125, 1.1, 0.9], [119.4, 124, 2.7, 6.2], [124.6, 122.6, 1.6, 2.6], [128.6, 121, 1.3, 1.5], [109.4, 127.4, 1.6, 2.4],
  [113.6, 130, 2.0, 3.9], [118.6, 130.4, 1.4, 1.8], [123.4, 128.6, 2.1, 4.4], [128.4, 127, 1.7, 2.9], [126, 132.6, 1.2, 1.1], [105.4, 121.4, 1.2, 1.2], [131.6, 115.6, 1.1, 0.8], [121.6, 134, 1.5, 2.2],
];

// Tauene, som i slenge.js. Lengst øst går de tvers over gapet mellom de to midterste kjempene.
export const ROPES = [
  { x: 120, y: 22.6, z: 79.2, long: 6.45, wide: 2.8, way: [0, 1] },
  { x: 120, y: 22.6, z: 84.8, long: 6.45, wide: 2.8, way: [0, 1], phase: Math.PI },
  { x: 120, y: 26.4, z: 64.2, long: 9.6, wide: 3, way: [0, 1], phase: 1 },
  { x: 88.6, y: ground.at(88.6, 66) + 7.6, z: 66, long: 6.3, wide: 2.4, way: [1, 0], phase: 0.5 },
  { x: 94.4, y: ground.at(94.4, 66) + 8.2, z: 66, long: 6.4, wide: 2.6, way: [1, 0], phase: 2.5 },
  { x: 64, y: 7.8, z: 52.4, long: 5.9, wide: 2.2, way: [0, 1], phase: 1.5 },     // ut over lagunen
  { x: 91, y: 7.8, z: 49.6, long: 5.9, wide: 2.2, way: [0, 1], phase: 3 },
  { x: 49, y: 14.8, z: 37, long: 6.2, wide: 2.2, way: [1, 0], phase: 0.8 },      // fra toppen av klippen
  { x: 60, y: 9.6, z: 92, long: 7.2, wide: 2.6, way: [1, 0], phase: 2 },
  // Taubanene: fra toppen til stranden, fra kjempene til soppskogen, og fra klippen til byggeplassen.
  { x: 116.3, y: 24.4, z: 55, long: 2.5, rail: [101, 4.7, 50.4] },
  { x: 136, y: 22.4, z: 95.7, long: 2.5, rail: [129.6, 5, 113] },
  { x: 37.4, y: 14.4, z: 34.7, long: 2.5, rail: [33.4, 5, 57.4] },
];

// De gylne bananene som er gjemt rundt omkring: x, z, hvor høyt over det øverste der, eller en bestemt høyde.
export const BANANAS = [
  { x: 72, z: 13.4, y: 1.5 },           // bak fossen
  { x: 38, z: 31.6 },                   // øverst på klippen
  { x: 62, z: 32 },                     // på flåten
  { x: 64, z: 48.6, y: 2.8 },           // ute over lagunen, der lianen fra stranden når
  { x: 121.6, z: 54.4 },                // øverst i det høyeste treet
  { x: 120, z: 82, y: 17.4 },            // midt mellom lianene
  { x: 134.2, z: 94.6 },                // i det ytterste treet
  { x: 119.4, z: 124, up: 2.6 },        // over den største soppen
  { x: 113.6, z: 130, up: 1.4 },
  { x: 36, z: 122, y: 2.1 },            // midt i gangen under ruinen
  { x: 37.6, z: 123.6 },                // på toppen av ruinen
  { x: 24, z: 132 },
];

// Trærne på byggeplassen står i hjørnene av flisene, så gulvene går rundt dem. Tallene er fliser.
export const HOMES = [[3, 3, 0.62], [8, 2, 0.55], [6, 6, 0.75], [2, 9, 0.55], [9, 8, 0.65], [5, 11, 0.5]];

// --- Trærne ---

const open = (x, z) => x > 10 && z > 8 && x < WIDE - 10 && z < LONG - 10;
let planted = false; // er skogen på plass?
export const taken = (x, z, far) => PIECES.some((p) => !p.high && (planted || !ferd.STANDS.includes(p)) && x > p.x0 - far && x < p.x1 + far && z > p.z0 - far && z < p.z1 + far)
  || MUSHROOMS.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + far) || ROPES.some((s) => Terrain.gap([s.x, s.z, s.rail?.[0] ?? s.x + 0.01, s.rail?.[2] ?? s.z], x, z) < 4.4) || course.inWay(x, z) || (planted && ferd.inWay(x, z));

// Vanlige trær: { x, z, r, tall, seed, ring }. De i ringen står utenfor det man kan gå på.
export const TREES = [];
export const PALMS = [];
for (let i = 0; i < 2600 && TREES.length < 262; i++) {
  const [x, z] = [1 + (WIDE - 2) * roll(i * 1.31 + 2), 1 + (LONG - 2) * roll(i * 2.17 + 7)];
  const ring = !open(x, z);
  const r = lagoonAt(x, z);
  if (r < 1.34 || Math.hypot(x - CAMP.x, z - CAMP.z) < 11 || Math.hypot(x - RUIN.x, z - RUIN.z) < 19) continue;
  if (x > GLADE.x - 2.5 && x < GLADE.x + 26.5 && z > GLADE.z - 2.5 && z < GLADE.z + 26.5) continue;
  if (toPath(x, z) < 2.6 || taken(x, z, 2)) continue;
  const apart = ring ? 4.6 : x > 98 && z < 100 ? 8 : 6.6;
  if (TREES.some((t) => Math.hypot(t.x - x, t.z - z) < apart)) continue;
  TREES.push({ x, z, r: ring ? 0.5 + 0.5 * roll(i + 5) : 0.36 + 0.5 * roll(i + 5) ** 1.5, tall: 14 + 9 * roll(i + 3), seed: i, ring });
}
for (let i = 0; i < 700 && PALMS.length < 26; i++) {
  const a = roll(i * 1.7) * 6.28;
  const far = 1.12 + 0.26 * roll(i * 3.1);
  const [x, z] = [LAGOON.x + Math.cos(a) * LAGOON.rx * far, LAGOON.z + Math.sin(a) * LAGOON.rz * far];
  if (!open(x, z) || ground.at(x, z) < 0.25 || toPath(x, z) < 2 || taken(x, z, 1.4) || PALMS.some((p) => Math.hypot(p.x - x, p.z - z) < 4)) continue;
  PALMS.push({ x, z, tall: 4 + 2.6 * roll(i + 8), seed: i });
}

// Trærne som står i veien for dekkene og lianene i villferd.js, tas bort igjen, så resten av skogen står der den sto.
for (const list of [TREES, PALMS]) list.splice(0, list.length, ...list.filter((t) => t.ring || !(ferd.inWay(t.x, t.z) || ferd.inNest(t.x, t.z))));
ferd.HOLDS.forEach(([x, z, r], i) => TREES.push({ x, z, r, tall: 15 + 2.5 * roll(i + 71), seed: 3100 + i * 7, ring: false }));
planted = true;

// Så strekker skogen seg. Stammene blir lengre, og kronene er like store som før, så det er langt ned fra dekkene og husene.
// Under rutsjebanene får trærne stå som de er.
export const GROWN = 8;
for (const t of TREES) {
  if (leker.SLIDES.some((s) => s.path.some((p) => Math.hypot(p.x - t.x, p.z - t.z) < 5 && p.y < t.tall + GROWN + 5))) continue;
  t.up = GROWN;
  t.tall += GROWN;
  if (!t.ring) t.r = Math.min(0.95, t.r * 1.2);
}

// Trehusene, portene og bruene i lyktebyen. De er bare med i den store jungelen.
export const TOWN = town(TREES, ground);
PIECES.push(...TOWN.pieces, ...SKIDS);

// --- Banen ---

const NONE = [];
const NEAR = 9; // de stammene som er nærmere deg enn dette, er de resten av spillet regner med

export class Wild extends Height {
  constructor(more) {
    super({ kill: -40, roof: ROOF, ground: ground.at, wide: WIDE / CELL, long: LONG / CELL, open: [], ...more });
    this.marks = 0; // vennene viser vei her, ikke håndavtrykk
    for (let y = 0; y < this.long; y++) for (let x = 0; x < this.wide; x++) if (open(x * CELL + 1, y * CELL + 1)) this.cells[y * this.wide + x] = 3;
    this.deep = new Uint8Array(this.wide * this.long); // rutene der man svømmer
    this.nest = Array.from({ length: this.wide * this.long }, () => ({ pieces: [], trunks: [], panels: [], uppers: [], rails: [] }));
    this.all = new Set();   // alle stammene. trunks er bare de som er nær deg
    for (let y = 0; y < this.long; y++) for (let x = 0; x < this.wide; x++) if (ground.at(x * CELL + 1, y * CELL + 1) < -0.5 && !CLIFFS.some((p) => p.x0 < x * CELL + 1 && p.x1 > x * CELL + 1 && p.z0 < y * CELL + 1 && p.z1 > y * CELL + 1)) this.deep[y * this.wide + x] = 1;
    this.decked = new Float32Array(this.wide * this.long);
    for (const p of [...PIER, ferd.PLANK, ferd.NESTS.lagune].filter((p) => this.pieces.includes(p))) for (let y = Math.floor(p.z0 / CELL); y < p.z1 / CELL; y++) for (let x = Math.floor(p.x0 / CELL); x < p.x1 / CELL; x++) this.decked[y * this.wide + x] = p.h0;
    if (this.trunks.some((t) => t.x === ferd.CAPS[0][0] && t.z === ferd.CAPS[0][1])) for (const [x, z, r, h] of ferd.CAPS) for (let j = Math.floor((z - r) / CELL); j <= (z + r) / CELL; j++) for (let i = Math.floor((x - r) / CELL); i <= (x + r) / CELL; i++) this.decked[j * this.wide + i] ||= h; // soppene i vannet står man på
    for (const p of this.pieces) this.put('pieces', p, p.x0, p.z0, p.x1, p.z1);
    for (const t of this.trunks) this.plant(t);
    this.trunks = [];
    this.gathered = null;
  }

  // Legger toppen oppå jungelen. Den er bare med for den som er høyt nok oppe, så apene og monstrene på bakken går som før.
  crown() {
    this.crowned = true;
    for (const p of topp.PIECES) this.put('uppers', p, p.x0, p.z0, p.x1, p.z1);
    for (const w of topp.guards()) this.put('rails', w, Math.min(w.ax, w.bx), Math.min(w.az, w.bz), Math.max(w.ax, w.bx), Math.max(w.az, w.bz));
  }

  up(eyes) { return this.crowned && eyes > UNDER && (eyes < 900 || this.landing); } // landing: du skal komme rett opp på toppen

  headroomAt(x, z) { return Math.min(this.ceilingAt(x, z), this.up(this.eyes()) ? UPPER : this.roof); }

  topAt(x, z) { return this.up(this.eyes()) ? this.floorFor(x, z, 899) : super.topAt(x, z); }

  // Her har man ingen armbånd på. Det man må vite, står på et treskilt, se villskilt.js.
  get bare() { return true; }

  // Legger noe i rutene det rører ved, og litt utenfor. Slik finner man alt i nærheten uten å lete gjennom hele jungelen.
  put(kind, thing, x0, z0, x1, z1, gone = false) {
    for (let y = Math.max(0, Math.floor((z0 - 1) / CELL)); y <= Math.min(this.long - 1, Math.floor((z1 + 1) / CELL)); y++) {
      for (let x = Math.max(0, Math.floor((x0 - 1) / CELL)); x <= Math.min(this.wide - 1, Math.floor((x1 + 1) / CELL)); x++) {
        const list = this.nest[y * this.wide + x][kind];
        if (gone) { const i = list.indexOf(thing); if (i >= 0) list.splice(i, 1); } else list.push(thing);
      }
    }
  }

  plant(t, gone = false) {
    const far = t.r + (t.wide ?? 0.1);
    this.put('trunks', t, t.x - far, t.z - far, t.x + far, t.z + far, gone);
    if (gone) this.all.delete(t); else this.all.add(t);
    this.gathered = null;
  }

  // Et stykke man kan stå på, og en vegg: { ax, az, bx, bz, lo, hi, over, ladder }. Hytta bruker disse når noe settes opp eller tas ned.
  lay(p, gone = false) { this.put('pieces', p, p.x0, p.z0, p.x1, p.z1, gone); }

  raise(w, gone = false) { this.put('panels', w, Math.min(w.ax, w.bx), Math.min(w.az, w.bz), Math.max(w.ax, w.bx), Math.max(w.az, w.bz), gone); }

  close(x, z) {
    const [i, j] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    return i < 0 || j < 0 || i >= this.wide || j >= this.long ? null : this.nest[j * this.wide + i];
  }

  // Det man kan stå på i denne ruta, sett fra der øynene er.
  around(x, z, eyes) { const near = this.close(x, z); return !near ? NONE : this.up(eyes) ? near.pieces.concat(near.uppers) : near.pieces; }

  trunksNear(x, z, far) { return [...this.all].filter((t) => Math.hypot(t.x - x, t.z - z) < far + t.r); }

  // Kalles hvert bilde. Resten av spillet ser bare på stammene som er i nærheten.
  // over er høyden på øynene når du spiller på skjerm. Da er ikke soppen du står på, noe å klatre i.
  gather(x, z, over = -Infinity) {
    if (!this.gathered || Math.hypot(this.gathered.x - x, this.gathered.z - z) > 2) this.gathered = { x, z, list: this.trunksNear(x, z, NEAR) };
    const { list } = this.gathered;
    this.trunks = over > -Infinity ? list.filter((t) => !t.shroom || over < t.shroom + 0.4) : list;
  }

  get lagoon() { return LAGOON; } // lyden av vannet, se jungellyd.js

  // På brygga og flåten er det ikke vann, så lenge du er oppe på dem.
  waterAt(x, y) {
    if (x < 0 || y < 0 || x >= this.wide || y >= this.long) return 0;
    if (this.up(this.eyes()) && this.floorOf((x + 0.5) * CELL, (y + 0.5) * CELL, this.eyes() + 1) > UNDER) return 0; // litt ekstra, for bruene stiger
    const i = y * this.wide + x;
    return this.deep[i] && !(this.decked[i] && this.eyes() > this.decked[i] + 0.3) ? 2 : 0;
  }

  depthAt(x, y) { return this.waterAt(x, y) ? Math.max(0.3, -ground.at((x + 0.5) * CELL, (y + 0.5) * CELL)) : 0; }

  // Det høyeste man kan stå på her, uten bakken.
  floorOf(x, z, eyes) {
    const near = this.close(x, z);
    let high = -Infinity;
    if (!near) return high;
    for (const p of this.up(eyes) ? near.pieces.concat(near.uppers) : near.pieces) {
      if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
      const h = Terrain.heightOf(p, x, z);
      if (h > high && eyes > h + (p.solid ? 0.1 : 0.3)) high = h;
    }
    for (const k of near.trunks) if (k.stand && k.top > high && eyes - k.top > (k === this.on ? 0.25 : 0.5) && Math.hypot(x - k.x, z - k.z) < k.r + (k.wide ?? 0.1)) high = k.top;
    return high;
  }

  floorFor(x, z, eyes) {
    const land = this.earth(x, z);
    const [i, j] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    const wet = i >= 0 && j >= 0 && i < this.wide && j < this.long && this.deep[j * this.wide + i];
    return Math.max(wet ? 0 : land, this.floorOf(x, z, eyes));
  }

  ceilingAt(x, z, eyes = this.eyes()) {
    let low = Infinity;
    for (const p of this.around(x, z, eyes)) {
      if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
      const h = Terrain.heightOf(p, x, z) - (p.thick ?? (p.solid ? 50 : 0.35));
      if (h > eyes - 0.3 && h < low) low = h;
    }
    return low;
  }

  wallsAt(x, z, eyes) {
    const near = this.close(x, z);
    if (!near) return NONE;
    const out = [];
    for (const p of near.pieces) {
      if (!p.solid || x < p.x0 - 1 || x > p.x1 + 1 || z < p.z0 - 1 || z > p.z1 + 1) continue;
      const h = Terrain.heightOf(p, x, z);
      if (h - (eyes - 0.75) < 0.45 || eyes < h - (p.thick ?? 50)) continue;
      // Fjellet buler ut nedenfor kanten.
      const o = p.kind === 'klippe' && eyes < h - 0.9 ? 0.2 : 0;
      const [x0, z0, x1, z1] = [p.x0 - o, p.z0 - o, p.x1 + o, p.z1 + o];
      out.push([x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]);
    }
    for (const w of near.panels) if (eyes > w.lo && eyes < w.hi + (w.over ?? 0.35)) out.push([w.ax, w.az, w.bx, w.bz]);
    if (this.up(eyes)) for (const w of near.rails) if (eyes > w.lo && eyes < w.hi + w.over) out.push([w.ax, w.az, w.bx, w.bz]);
    return out;
  }

  solidAt(x, y, z) {
    const near = this.close(x, z);
    if (!near) return false;
    for (const p of near.pieces) {
      if (!p.solid || x <= p.x0 || x >= p.x1 || z <= p.z0 || z >= p.z1) continue;
      const h = Terrain.heightOf(p, x, z);
      if (y < h - 0.02 && y > h - (p.thick ?? 50)) return true;
    }
    for (const w of near.panels) if (!w.ladder && !w.leaf && y > w.lo && y < w.hi && Terrain.gap([w.ax, w.az, w.bx, w.bz], x, z) < 0.07) return true;
    return false;
  }

  holdAt(x, y, z, hung = false) {
    const near = this.close(x, z);
    if (!near) return null;
    const reach = hung ? 0.36 : 0.19;
    for (const w of near.panels) if (!w.leaf && y > w.lo - 0.1 && y < w.hi + reach + (w.more ?? 0) && Terrain.gap([w.ax, w.az, w.bx, w.bz], x, z) < 0.08 + reach) return w;
    for (const p of this.around(x, z, y)) {
      if (x < p.x0 - reach || x > p.x1 + reach || z < p.z0 - reach || z > p.z1 + reach) continue;
      if (Math.min(x - p.x0, p.x1 - x, z - p.z0, p.z1 - z) > 0.3) continue;
      const h = Terrain.heightOf(p, x, z);
      if (y < h + reach && y > h - Math.min(p.thick ?? (p.solid ? 14 : 0.35), 14) - reach && h > this.earth(x, z) + 0.5) return p;
    }
    return null;
  }

  // Bare ytterkanten er en vegg her. Alt annet står i nest.
  edge(vertical, x, y) {
    const a = vertical ? this.floorAt(x - 1, y) : this.floorAt(x, y - 1);
    return Boolean(a) === Boolean(this.floorAt(x, y)) ? 0 : 3;
  }

  under(x, z, feet) {
    for (const p of this.around(x, z, feet + 0.6)) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && Math.abs(Terrain.heightOf(p, x, z) - feet) < 0.2) return p;
    return null;
  }

  // Soppen eller trampolinen du står på, hvis den spretter.
  springAt(x, z, feet) {
    const near = this.close(x, z);
    if (!near) return null;
    for (const k of near.trunks) if (k.bounce && Math.abs(k.top - feet) < 0.12 && Math.hypot(x - k.x, z - k.z) < k.r + (k.wide ?? 0.1)) return k;
    for (const p of near.pieces) if (p.bounce && x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && Math.abs(p.h0 - feet) < 0.12) return p;
    return null;
  }
}

// En sopp man spretter på: stilken, og hatten du lander på.
const shroom = (x, z, r, top) => [{ x, z, r: 0.12 + 0.13 * r, top: top - 0.35 * r, shroom: top }, { x, z, r: r * 0.9, top, low: top - 0.42 * r - 0.1, stand: true, bounce: true, shroom: top }];

// Stammene er bredere nede enn oppe, se trunk() i dagslys.js. Dette er ringer rundt dem, så bredden der du er, er den du ser.
// from og to er bunnen og toppen av det som tegnes, og r er bredden øverst. De har ikke tree, for hytta bygges tett inntil selve stammen.
const FLARE = 0.55;
export function skirt(x, z, r, from, to) {
  const wide = (t) => r * 1.04 * (1 + FLARE * (1 - t) ** 3);
  const list = [];
  for (let low = 0; low < 1;) {
    let top = low;
    while (top < 1 && wide(low) - wide(top) < 0.12) top += 0.01;
    if (wide(low) < r * 1.06) break;
    list.push({ x, z, r: (wide(low) + wide(top)) / 2, top: from + (to - from) * top, ...(low && { low: from + (to - from) * low }) });
    low = top;
  }
  return list;
}

// Røttene til kjempene, så høye at de ser ut som vegger nær stammen. Hver av dem er [fra, til, tykkelsen].
const rootsOf = (x, z, r, turn, far) => Array.from({ length: 6 }, (_, i) => {
  const a = turn(i);
  const [ex, ez] = [x + Math.cos(a) * far(i), z + Math.sin(a) * far(i)];
  return [[x + Math.cos(a) * r * 0.7, ground.at(x, z) + r * 1.1, z + Math.sin(a) * r * 0.7], [ex, ground.at(ex, ez) - 0.1, ez], r * 0.32];
});
export const giantRoots = ([x, z, , r], n) => rootsOf(x, z, r, (i) => (i / 6) * 6.28 + roll(n + i), (i) => r * (1.9 + 0.9 * roll(n * 3 + i)));
export const towerRoots = () => rootsOf(ferd.TOWER.x, ferd.TOWER.z, ferd.TOWER.r, (i) => i * 1.047 + 0.3, (i) => ferd.TOWER.r * (1.9 + 0.8 * roll(i + 5)));

// En rot som runde stubber etter hverandre, fra barken og ut til den er så lav at du skritter over den. Du kan stå på dem.
function stubs([a, b, r]) {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const lift = r * Math.hypot(1, (a[1] - b[1]) / long);
  const list = [];
  for (let k = Math.ceil(long / 0.3), i = 0; i <= k; i++) {
    const [x, y, z] = a.map((v, n) => v + (b[n] - v) * (i / k));
    const top = y + lift * (1 - 0.15 * (i / k));
    if (top - ground.at(x, z) > 0.36) list.push({ x, z, r: r * 0.9, top, stand: true, wide: 0, shroom: top });
  }
  return list;
}

// Stokker og greiner som ligger på skrå. De har et dekk oppå, og her er det under det, så hodet ikke går inn i siden.
// thick er hvor tykk den er. Toppen er litt lavere enn dekket, så du kan gå oppover.
function under(p, thick) {
  const [long, wide] = p.along === 'x' ? [p.x1 - p.x0, p.z1 - p.z0] : [p.z1 - p.z0, p.x1 - p.x0];
  const n = Math.ceil(long / 0.5);
  return Array.from({ length: n + 1 }, (_, i) => {
    const [x, z] = p.along === 'x' ? [p.x0 + (long * i) / n, (p.z0 + p.z1) / 2] : [(p.x0 + p.x1) / 2, p.z0 + (long * i) / n];
    const h = Terrain.heightOf(p, x, z);
    return { x, z, r: wide / 2, top: h - 0.2, low: h - thick, shroom: h - 0.2, toy: p.toy };
  }).filter((t) => t.low < ground.at(t.x, t.z) + 1.2);
}

// Apehodet av stein på toppen av ruinen. Du kan stå i munnen på det.
const KING = [[0, 2.3, 0.9, 11.9], [-1.05, 0.8, 0.55, 11], [1.05, 0.8, 0.55, 11], [-1.05, 1.7, 0.5, 11.9], [1.05, 1.7, 0.5, 11.9]].map(([x, z, r, top]) => ({ x: RUIN.x + x, z: RUIN.z + z, r, top, stand: true }));

// Steinene langs trappa er høyere enn trinnene, så de er en lav mur på hver side.
function curbs() {
  const s = TEMPLE.find((p) => p.kind === 'trapp');
  const at = (t) => s.z0 + (s.z1 - s.z0) * t;
  return [-1.95, 1.95].flatMap((dx) => Array.from({ length: 6 }, (_, i) => {
    const h = s.h0 + ((s.h1 - s.h0) * (i + 0.5)) / 6;
    return { ax: RUIN.x + dx, az: at(i / 6), bx: RUIN.x + dx, bz: at((i + 1) / 6), lo: h - 1.25, hi: h + 0.45, over: 0 };
  }));
}

// Stokkene og halmfiguren ved skiltet til Build to survive, så man ikke går gjennom dem.
const stakes = (land) => [[-1.5, -0.1, 0.28], [-1.95, -0.35, 0.28], [-2.4, -0.6, 0.28], [1.5, -0.1, 0.28], [1.95, -0.35, 0.28], [2.4, -0.6, 0.28], [-3.3, 0.9, 0.24]].map(([u, w, r]) => {
  const [c, s] = [Math.cos(FORT.turn), Math.sin(FORT.turn)];
  const [x, z] = [FORT.x + u * c + w * s, FORT.z - u * s + w * c];
  return { x, z, r, top: land(x, z) + 1.5, tree: true };
});

// race er sant når hinderløypa er med.
// Steinene rundt foten av klippene og langs vannet: x, z, størrelsen og nummeret.
export const PEBBLES = Array.from({ length: 150 }, (_, i) => {
  const near = CLIFFS[i % CLIFFS.length], t = roll(i * 7);
  const [x, z] = [[near.x0 + (near.x1 - near.x0) * t, near.z1 + 0.5], [near.x1 + 0.5, near.z0 + (near.z1 - near.z0) * t], [near.x0 - 0.5, near.z0 + (near.z1 - near.z0) * t], [near.x0 + (near.x1 - near.x0) * t, near.z0 - 0.5]][Math.floor(roll(i * 3) * 4)];
  return [x, z, 0.25 + 0.5 * roll(i * 5), i];
}).filter(([x, z]) => !CLIFFS.some((q) => x > q.x0 - 0.2 && x < q.x1 + 0.2 && z > q.z0 - 0.2 && z < q.z1 + 0.2) && !(Math.abs(x - 73) < 4 && z > 14 && z < 22));
// Steinene som er falt ned rundt ruinen. a er hvilken vei de ligger fra midten.
export const FALLEN = Array.from({ length: 26 }, (_, i) => {
  const a = roll(i * 3) * 6.28, r = 15 + 5 * roll(i * 7);
  return { x: RUIN.x + Math.cos(a) * r, z: RUIN.z + Math.sin(a) * r, size: 0.6 + 0.5 * roll(i), a, i };
}).filter(({ x, z }) => toPath(x, z) >= 2 && Math.abs(z - RUIN.z) >= 2.4);

export function trunksOf(race = true) {
  const land = (x, z) => ground.at(x, z);
  const tower = ferd.TOWER;
  return [
    ...PEBBLES.filter(([, , size]) => size > 0.4).map(([x, z, size]) => ({ x, z, r: size * 0.85, top: land(x, z) + size * 0.55, stand: true })),
    ...FALLEN.map(({ x, z, size }) => ({ x, z, r: size * 0.85, top: land(x, z) + 0.12 + size * 0.62, stand: true })),
    ...TREES.filter((t) => !t.ring).map((t) => ({ x: t.x, z: t.z, r: t.r, top: land(t.x, t.z) + t.tall, tree: true })),
    ...PALMS.map((t) => ({ x: t.x, z: t.z, r: 0.24, top: land(t.x, t.z) + t.tall, stand: true, wide: 0.45 })),
    ...GIANTS.map(([x, z, , r]) => ({ x, z, r, top: GIANT, tree: true })),
    ...HOMES.map(([i, j, r]) => ({ x: GLADE.x + i * GLADE.tile, z: GLADE.z + j * GLADE.tile, r, top: 20, tree: true })),
    ...MUSHROOMS.flatMap(([x, z, r, h]) => shroom(x, z, r, land(x, z) + h)),
    ...(race ? [...course.CAPS.flatMap((c) => shroom(...c)), ...course.TREES.map(([x, z, r, top]) => ({ x, z, r, top, tree: true })), ...SWINGERS.map(([x, z, r, top]) => ({ x, z, r, top, tree: true, toy: true })), ...ferd.CAPS.flatMap((c) => shroom(...c)), { x: tower.x, z: tower.z, r: tower.r, top: tower.top, tree: true }, ...stakes(land), ...TOWN.stems] : []),
    ...TREES.filter((t) => !t.ring).flatMap((t) => skirt(t.x, t.z, t.r, land(t.x, t.z) - 0.4, land(t.x, t.z) + t.tall)),
    ...GIANTS.flatMap(([x, z, , r]) => skirt(x, z, r, land(x, z) - 0.5, GIANT)), ...GIANTS.flatMap((g, n) => giantRoots(g, n).flatMap(stubs)),
    // Foten av trærne utenfor kanten, der den stikker inn til deg.
    ...TREES.filter((t) => t.ring && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => open(t.x + a * t.r * 1.8, t.z + b * t.r * 1.8))).flatMap((t) => skirt(t.x, t.z, t.r, land(t.x, t.z) - 0.4, land(t.x, t.z) + t.tall)),
    ...LOGS.flatMap((p) => under(p, 1.6)), ...KING,
    ...HOMES.flatMap(([i, j, r]) => skirt(GLADE.x + i * GLADE.tile, GLADE.z + j * GLADE.tile, r, GLADE.base - 0.5, 20)),
    ...(race ? [...course.TREES.flatMap(([x, z, r, top]) => skirt(x, z, r, land(x, z) - 0.5, top)), ...skirt(tower.x, tower.z, tower.r, land(tower.x, tower.z) - 0.5, tower.top), ...towerRoots().flatMap(stubs), ...ferd.STANDS.filter((p) => p.kind === 'gren').flatMap((p) => under(p, 0.75))] : []),
  ];
}

// I Build to survive på Quest 3 er det hogd en åpning fra reiret og bort til kjempetreet, så du ser det, se kjempetre.js.
const OPENING = { from: [60, 115], to: [112, 108.6], tree: [119, 108], room: 13 };
export function felled(key) {
  if (!RICH || key !== 'overlev') return () => false;
  const { from: [ax, az], to: [bx, bz], tree: [x, z], room } = OPENING, long = Math.hypot(bx - ax, bz - az), [dx, dz] = [(bx - ax) / long, (bz - az) / long];
  return (t) => { const s = (t.x - ax) * dx + (t.z - az) * dz; return Math.hypot(t.x - x, t.z - z) < room || (s > 5 && s < long + 4 && Math.abs((t.x - ax) * -dz + (t.z - az) * dx) < 3.5 + 0.2 * s); };
}

// Jungelen som et kart. start og gate er rutene du begynner i og går hjem fra, og chapter lager det som skjer der.
export async function wildMap({ name, key, start, gate, chapter }) {
  const { build } = await import('./villbygg.js');
  const race = key === 'jungel'; // i de andre modusene her er løypa borte, så de har plass til sitt
  const gone = new Set(TREES.filter(felled(key)).map((t) => `${t.x},${t.z}`));
  const bane = new Wild({ name, key, start, pieces: race ? PIECES : PIECES.filter((p) => !p.course), trunks: trunksOf(race).filter((t) => !gone.has(`${t.x},${t.z}`)), things: [{ type: 'portal', ...gate, colour: 'varm', to: 'martins-kart' }] });
  bane.race = race;
  if (race) { bane.crown(); for (const w of TOWN.walls) bane.raise(w); }
  for (const w of mountainside()) bane.raise(w);
  for (const w of curbs()) bane.raise(w);
  addSecrets(bane);
  bane.air = 'dag';
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = chapter;
  return bane;
}

export async function map(portal) {
  const { Wilderness } = await import('./villdag.js');
  return wildMap({ name: 'The jungle', key: 'jungel', start: portal?.first ? { x: ferd.ARRIVE.x / CELL - 0.5, y: ferd.ARRIVE.z / CELL - 0.5, turn: ferd.ARRIVE.turn } : { x: 38, y: 42, turn: 0 }, gate: { x: 38, y: 46, turn: 0 }, chapter: (quest) => new Wilderness(quest) });
}
