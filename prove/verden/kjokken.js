// Kjøkkenet: en hemmelig verden der du er bitte liten. Alt du ser, bygges i kjokkenbygg.js. Du står på et kjøkkenbord som er stort som et torg, og det er ti meter ned til gulvet.
// Portalen står i det minste av de skeive husene. Du slenger deg i teposer, brødristeren skyter deg opp til hylla, og eggeplommen er en trampolin.
import { Height, Secret, disc, fling, plate, rim as edge, slant } from './hemmelig.js';
import { build } from './kjokkenbygg.js';
import { MOODS } from './ruinlys.js';
import { RICH } from './svake.js';

const [WIDE, LONG] = [60, 62];
const START = { x: 15, y: 24, turn: 0 };

// Morgensol inn gjennom det store vinduet i vest.
MOODS.kjokken = { low: [0.5, 0.42, 0.32], glow: [1, 0.86, 0.62], high: [0.4, 0.34, 0.27], sun: RICH ? [3.1, 2.4, 1.5] : [2.1, 1.65, 1.05], soft: RICH ? [0.44, 0.41, 0.39] : [0.5, 0.45, 0.4], way: RICH ? [-0.83, 0.53, 0.17] : [-0.74, 0.55, 0.38] /* gjennom det store vinduet og rett inn på bordet */, thick: 0.0018 };

export const [TABLE, BENCH, SHELF, WATER] = [10, 12.5, 21.5, 10.3]; // høyden på bordet, benken, hylla og vannet i vasken
// Alt du kan stå på: x0, x1, z0, z1, toppen, hvor tykt det er, og hva det er.
export const PLACES = [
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
export const MUG = { x: 22.6, z: 51.6, r: 2.5, rim: 14.2, cocoa: 12.5 };
// Salt og pepper.
export const SHAKERS = [[33.6, 53.4], [35.3, 53.9]];
// Kaka og fruktfatet på benken: midten, bredden og høyden.
export const CAKE = { x: 36.4, z: 6.4, r: 1.7, high: 1.5 };
export const BOWL = { x: 40.2, z: 6.5, r: 1.9, high: 1.65 };
export const SPOON = [24.6, 31.4, 51.1, 52.1]; // skjea er en rampe opp til kanten av koppen
// Marshmallowene i kakaoen: midten, bredden, og hvor fort de synker når du står på dem.
const MALLOWS = [[23.7, 51.7, 1.25, 0.35], [21.6, 50.5, 1.2, 0.5], [21.6, 52.9, 1.2, 0.5]];
// Det som står på hylla: glassene (midten og størrelsen), teen, og stabelen med tallerkener på benken.
export const JARS = [[15, 1.2], [18.2, 1], [20.8, 1.15], [24.4, 1.3]];
export const JAR = 5.2;
export const TEA = [29.6, 32.4, 4.6, 7, SHELF + 3.6, 3.6];
export const PLATES = { x: 35.7, z: 12.4, r: 2 };
// Kranen står inntil veggen, så det er plass til å gå forbi. Kappa over komfyren er skrå: bredden, dybden og hvor midten er nede ved kanten.
export const TAP = { x: 28.5, z: 4.35 };
export const HOOD = { x: 48.1, z: 4.7, wide: 3.2, deep: 1.6 };
// Svampen og badeanda i vasken: hvor de er, og hvor langt de driver.
export const DUCK = { x: 28.5, z: 9.8, wide: 1.9, far: [2.6, 1.5], top: 11.9 };
// Det som slenger deg opp: midten, høyden og farten.
export const TOAST = { x: 9.9, z: 9.3, h: 16.6, way: [0.9, 12.2, -2.3], wait: 1.1 };
export const YOLK = { x: 47.6, z: 10.4, r: 1.35, h: 14.1, way: [0, 12, -1.5] };
const HOT = 0.35;        // så langt over kakaoen er øynene dine for nære

const NUGGETS = [
  { at: [21.6, 14.1, 52.9], hint: 'Climb into the mug.\nHop on a marshmallow!' },  // på en marshmallow i koppen
  { at: [26.2, 13.2, 43.6], hint: 'Climb the cookies!' },  // øverst på kjeksen
  { at: [33.6, 22.2, 5.6], hint: 'Use the toaster!\nIt pops us up.', via: (bane, { head }) => (head.y < SHELF ? [TOAST.x, TOAST.h + 0.9, TOAST.z] : null) },   // bak eska på hylla
  { at: [48, 20.1, 7.7], hint: 'Hop on the egg yolk!\nGet up on the hood.', via: (bane, { head }) => (head.y < 19.4 ? [YOLK.x, YOLK.h + 0.9, YOLK.z] : null) },     // oppå kjøkkenvifta
  { at: [28.5, 12.6, 9.8], duck: true, hint: 'Get on the rubber duck!' }, // på ryggen til badeanda
];
export const BAGS = [
  { x: 29, y: 17.2, z: 33, long: 7.2, wide: 2.8, way: [0, 1], phase: 0, thick: 0.03 },
  { x: 33.4, y: 17.2, z: 33, long: 7.2, wide: 2.8, way: [0, 1], phase: 2, thick: 0.03 },
  { x: 34.4, y: 25, z: 7, long: 2.5, rail: [38.6, 14.6, 45], thick: 0.03 }, // tørkesnora ned til bordet
];

const flat = ([x0, x1, z0, z1, h, thick, kind]) => ({ x0, x1, z0, z1, h0: h, h1: h, along: 'x', solid: true, thick, kind });

// Det runde er rundt å gå i også, og ikke firkantet slik det står i lista.
function shaped(p) {
  const [x0, x1, z0, z1, h, thick, kind] = p, [x, z, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2];
  if (kind === 'kjeks') return disc(x, z, 1.58, h, thick, kind);
  if (kind === 'panne') return [...disc(x, z, 4.1, h, thick, kind), ...edge(x, z, 4.45, h + 0.86, 1.2, 'pannekant')];
  if (kind === 'rister') return [[x0 + 2.1, x1 - 2.1, z0, z1, h, thick, kind], ...disc(x0 + 2.1, z, 2.1, h, thick, kind), ...disc(x1 - 2.1, z, 2.1, h, thick, kind)];
  if (kind === 'brod') return [[x - w, x + w, z - d + 0.4, z + d - 0.4, h, thick, kind], [x - w + 0.4, x + w - 0.4, z - d, z + d, h, thick, kind]];
  return [p];
}

export function map() {
  const { x, z, r, rim } = MUG;
  const mug = edge(x, z, r, rim, rim - TABLE, 'kopp').concat(disc(x, z, r - 0.3, MUG.cocoa - 1.2, 1.3, 'bunn')).map(flat);
  const mallows = MALLOWS.map(([mx, mz, w, speed]) => ({ ...flat([mx - w / 2, mx + w / 2, mz - w / 2, mz + w / 2, 13.3, 1, 'myk']), moves: true, rest: 13.3, speed }));
  const duck = { ...flat([0, DUCK.wide, 0, DUCK.wide, DUCK.top, 1.6, 'and']), moves: true };
  const [sx0, sx1, sz0, sz1] = SPOON;
  const bane = new Height({
    name: 'The giant kitchen', key: 'kjokken', wide: WIDE / 2, long: LONG / 2, kill: 2, roof: 31, open: [[4, 4, 56, 60]], start: START,
    pieces: [...PLACES.flatMap(shaped).map(flat), flat(TEA), { x0: sx0, x1: sx1, z0: sz0, z1: sz1, h0: rim + 0.1, h1: TABLE + 0.25, along: 'x', solid: false, thick: 0.25 }, ...mug, ...mallows, duck],
    things: [{ type: 'portal', x: 15, y: 27, turn: 0, colour: 'varm', to: 'bum' }, { type: 'portal', x: 19, y: 4, turn: 2, colour: 'varm', to: 'bum' }],
  });
  bane.trunks.push(...SHAKERS.map(([a, b]) => ({ x: a, z: b, r: 0.76, top: TABLE + 3.2, stand: true })), ...[CAKE, BOWL].map(({ x: a, z: b, r: wide, high }) => ({ x: a, z: b, r: wide - 0.1, low: BENCH, top: BENCH + high, stand: true })),
    ...JARS.map(([a, size]) => ({ x: a, z: JAR, r: size, low: SHELF, top: SHELF + 2.44 * size, stand: true })), { ...PLATES, low: BENCH, top: BENCH + 1.12, stand: true },
    { ...TAP, r: 0.42, low: BENCH, top: 17.6 }, ...[-2, 2].map((s) => ({ x: TAP.x + s, z: TAP.z, r: 0.5, low: BENCH, top: BENCH + 1.1 })));
  bane.trunks.push(...slant([44, 14, 10.7], [38.5, 14.9, 12.5], 0.36, 6)); // skaftet på panna
  bane.trunks.push(duck.head = { x: 0, z: 0, r: 0.55, low: DUCK.top - 1, top: DUCK.top + 1.4 });
  const { x: hx, z: hz, wide, deep } = HOOD, corner = [[hx - wide, hz - deep], [hx - wide, hz + deep], [hx + wide, hz + deep], [hx + wide, hz - deep]];
  bane.plates.push(...corner.map((c, i) => plate(c, corner[(i + 1) % 4], 19.4, 24.4)));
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
  d.head.x = x + 1.12 * Math.sin(bane.swims); d.head.z = z + 1.12 * Math.cos(bane.swims);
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
  if (!bane.boing && under?.kind === 'panne' && Math.hypot(head.x - YOLK.x, head.z - YOLK.z) < YOLK.r) pop(game, bane, 'yolk', [YOLK.x, YOLK.h, YOLK.z], [0, YOLK.way[1], (7.7 - head.z) / 2]);
}

function pop(game, bane, what, at, way) {
  bane.boing = 0.8;
  bane.warms = 0;
  bane.sprung = [what, bane.clock?.() ?? 0];
  fling(game, way);
  game.sound.from('spenn', at, { level: 1, rate: what === 'yolk' ? 0.6 : 0.85, reach: 6 });
  game.shudder(0.9, 140);
}
