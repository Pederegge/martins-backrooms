// Hvem som gjør hva i byen til apene, og hvor. Bevegelsene står i verktoy/mylder-klipp.js, apene i mylder.js, og bodene og tauene i apeby.js.
// Alt står langs veien på turen i starten, se turvei.js, men klar av selve sprangene. Høyden er over bakken når ikke noe annet er sagt.
import { FIRE, TOWN, ground } from './villmark.js';
import { ARRIVE, NESTS } from './villferd.js';

const { sin, cos, PI, atan2 } = Math;
const KINDS = ['saki', 'brole', 'orang', 'gibbon', 'loeve', 'tamarin', 'baby', 'mandrill'];
const SIZES = { saki: 0.96, brole: 0.98, orang: 1.12, gibbon: 0.96, loeve: 1, tamarin: 0.78, baby: 0.66, mandrill: 1.08 };
const [N, S, W] = [PI, 0, -PI / 2]; // sør er mot større z
const g = (x, z, up = 0) => [x, ground.at(x, z) + up, z];
const towards = ([x, , z], tx, tz) => atan2(tx - x, tz - z);

const people = [];
const add = (clip, at, face = 0, more = {}) => { const kind = more.kind ?? KINDS[people.length % KINDS.length]; people.push({ clip, at, face, kind, size: SIZES[kind] * (more.big ?? 1), ...more }); };
const walks = (clip, points, speed, more = {}) => { const kind = more.kind ?? KINDS[people.length % KINDS.length]; people.push({ clip, path: points.map(([x, z, h]) => (h === undefined ? g(x, z) : [x, h, z])), speed, kind, size: SIZES[kind], ...more }); };
const ring = (x, z, r, many = 14) => Array.from({ length: many }, (_, i) => [x + r * sin((i / many) * 2 * PI), z + r * cos((i / many) * 2 * PI)]);

// Tau: fra, til, og hvor mye det henger. Apene henger i dem eller går på dem.
export const LINES = [];
const line = (a, b, sag = 0.35) => { LINES.push([a, b, sag]); return (k) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k - (i === 1 ? 4 * sag * k * (1 - k) : 0)); };
// Boder: stedet, veien de vender og fargene på taket.
export const STALLS = [];
const stall = (x, z, face, tint) => { STALLS.push({ x, z, y: ground.at(x, z), face, tint }); const [s, c] = [sin(face), cos(face)]; return (right, ahead) => g(x + right * c + ahead * s, z - right * s + ahead * c); };
// Tønner, badebaljer og trampoliner.
export const TABLES = [];
export const HOPS = [];

// --- Lagunen ---
const HERE = (x, z) => towards([x, 0, z], ARRIVE.x, ARRIVE.z); // mot deg når historien begynner
add('rop', g(63.6, 53.4), HERE(63.6, 53.4), { kind: 'saki' });
add('dans', g(71.4, 53.9), HERE(71.4, 53.9), { kind: 'orang' });
add('klapp', g(74.4, 53.6), HERE(74.4, 53.6));
add('hopp', g(61.4, 53.2), HERE(61.4, 53.2));
add('bade', [60.8, -0.32, 44.6], 1.2, { kind: 'orang' }); // karet flyter
add('bade', [72.6, -0.32, 40.4], -1.2, { kind: 'loeve' });
walks('ball', ring(52.8, 42.2, 2.6).map(([x, z]) => [x, z, -0.42]), 0.9, { loop: true, kind: 'gibbon' });
walks('ball', ring(76.6, 46.4, 2.2).map(([x, z]) => [x, z, -0.42]), 0.8, { loop: true, kind: 'baby' });
{ // De danser i kø langs stranden.
  const beach = [[45.2, 47], [47.6, 49.4], [50.4, 50.9], [54, 51.6], [56.6, 52.2], [55.2, 53.1], [52.6, 52.7], [49.4, 52.2], [47.4, 51.8], [46.9, 49.9], [45.6, 48.4]];
  for (let i = 0; i < 7; i++) walks('konga', beach, 0.75, { loop: true, start: (i * 0.72) / 24, rate: 1, phase: 0.08 * i, kind: KINDS[(i * 3) % 8] });
}
add('dans', [61, 0.2, 31.6], 0.3, { kind: 'orang', big: 1.15 }); // tre på flåten
add('hopp', [62.4, 0.2, 31.2], 0.3, { kind: 'loeve', big: 1.15 });
add('rop', [63.4, 0.2, 32], 0.3, { kind: 'gibbon', big: 1.15 });
add('bade', [65.2, -0.32, 46.8], 0.4, { kind: 'orang' });
add('bade', [72.4, -0.32, 49.6], -0.6, { kind: 'gibbon' });
{ // Tau mellom stolpene i vannet. Du spretter under dem.
  const south = line([62, 10.4, 47.5], [71.8, 10.6, 46.6], 0.5);
  for (const [i, k] of [0.16, 0.34, 0.72, 0.88].entries()) add(i % 2 ? 'oppned' : 'henge', south(k), 0, { phase: 0.3 * i, kind: ['loeve', 'gibbon', 'orang', 'baby'][i] });
  const north = line([62, 9.6, 47.5], [69.1, 9.8, 39.9], 0.1);
  walks('line', [north(0.1), north(0.5), north(0.9)].map(([x, h, z]) => [x, z, h]), 0.5, { kind: 'tamarin' });
}
// Oppe på klippen, der alle ser dem fra vannet, og på avsatsen der lianen ender.
[['dans', 32.6], ['klapp', 34.2], ['hopp', 35.8], ['vink', 37.4], ['dans', 39], ['rop', 40.6]].forEach(([clip, z], i) => add(clip, [45.6, 8, z], PI / 2, { phase: 0.21 * i, kind: ['orang', 'gibbon', 'loeve', 'tamarin', 'saki', 'orang'][i], big: 1.15 }));
add('tromme', [44.6, 8, 38.2], PI / 2, { kind: 'mandrill', big: 1.15 });
add('sjonglere', [43.6, 8, 40.6], 0.6, { kind: 'loeve' });
add('hopp', [39.2, 5.2, 46.6], 1.6, { kind: 'orang' });
add('vink', [38.6, 5.2, 44.6], 1.5, { kind: 'gibbon' });
add('klapp', [39.6, 5.2, 43], 1.4, { kind: 'baby' });
{ // De henger over vannet, på hver sin side av veien din.
  const west = line([46.4, 10.4, 39.8], [57.4, 7.4, 48.6], 0.5);
  for (const [i, k] of [0.3, 0.46, 0.62].entries()) add(i % 2 ? 'oppned' : 'henge', west(k), PI / 2 + 0.3, { phase: 0.3 * i, kind: ['orang', 'loeve', 'gibbon'][i] });
}
add('klapp', g(64.4, 54.6), HERE(64.4, 54.6), { kind: 'orang' });
add('hjul', g(72.8, 52.6), HERE(72.8, 52.6), { kind: 'loeve' });
add('fiske', [59.6, 4.6, 34.6], 2.4, { kind: 'mandrill' });
add('sitte', [56.4, 4.6, 34.5], -2.4);

// --- Fra klippen og inn i skogen: de tar imot deg ---
add('vink', g(46.8, 54.2), N - 0.2, { kind: 'orang' });
add('hopp', g(47.8, 55.4), N - 0.2, { kind: 'loeve' });
add('haandstaa', g(41.2, 54.4), 2.6, { kind: 'gibbon' });
add('sjonglere', g(46.8, 57.6), N, { kind: 'saki' });
add('hjul', g(47.6, 52.8), 3.0, { kind: 'tamarin' });
add('dans', g(46.2, 60.2), N, { kind: 'orang', phase: 0.4 });
{
  const gate = line([40.2, 7.2, 55.4], [48.4, 7.2, 56.4], 0.4);
  for (const [i, k] of [0.2, 0.36, 0.7, 0.85].entries()) add(i % 2 ? 'oppned' : 'henge', gate(k), N, { phase: 0.24 * i, kind: ['loeve', 'gibbon', 'orang', 'baby'][i] });
}

// --- Byggeplassen ---
add('sag', g(39.6, 62), 1.7);
add('sag', g(40.4, 69.4), 1.2, { kind: 'orang' });
add('male', g(42.1, 75.4), 4.4, { kind: 'tamarin' });
add('dra', g(41.6, 71.6), 1.3);
add('hamre', g(40.8, 77.6), 1.9);
add('feie', g(40.4, 65.4), 1.4);
walks('baere', [[41.7, 60.4], [41.3, 64.4], [41.6, 68], [42.2, 73.4], [43.4, 77.6]], 0.9, { kind: 'brole' });
walks('baere', [[41.7, 60.4], [41.3, 64.4], [41.6, 68], [42.2, 73.4], [43.4, 77.6]], 0.9, { kind: 'mandrill', start: 0.22 });
// Matstedet på den andre siden av veien.
add('rore', g(47.6, 62.6), 5, { kind: 'orang' });
add('spise', g(47.4, 60.2), 4.6);
add('spise', g(48.9, 61.2), 4.9, { kind: 'baby' });
add('sjonglere', g(46.9, 66.2), 4.8, { kind: 'saki' });
add('klapp', g(47.6, 67.9), 3.8);
add('sove', g(51.2, 60.2), 4.4, { kind: 'loeve' });
{ // Høyt over byggeplassen går en på line.
  const at = line([40.0, 7.6, 58.3], [38.2, 7.4, 74.6], 0.1);
  walks('line', [at(0.12), at(0.5), at(0.88)].map(([x, h, z]) => [x, z, h]), 0.55, { kind: 'gibbon' });
  const low = line([47.6, 7.6, 58.9], [47.9, 7.4, 70.4], 0.5);
  for (const [i, k] of [0.3, 0.52, 0.74].entries()) add(i % 2 ? 'oppned' : 'henge', low(k), W, { phase: 0.3 * i });
}

// --- Gata med bodene ---
{
  const fruit = stall(51.6, 83.6, 2.9, [2.5, 0.7, 0.4]);
  add('vink', fruit(0, -0.75), 2.9, { kind: 'orang' });
  add('baere', fruit(-1.2, 1.1), 0.4);
  const nuts = stall(55.3, 84.4, 3.0, [0.5, 1.7, 2.3]);
  add('sjonglere', nuts(0, -0.8), 3.0, { kind: 'mandrill' });
  add('hopp', nuts(0.9, 1.0), 0.1, { kind: 'baby' });
  add('rop', nuts(-0.7, 1.1), 0, { kind: 'baby' });
  const soup = stall(63.2, 85.1, 3.3, [2.5, 1.9, 0.5]);
  add('rore', soup(0.2, -1.0), 3.3, { kind: 'brole' });
  add('spise', soup(-0.9, 0.9), 3.6);
  add('bade', g(52, 80.9), 0.6, { kind: 'saki' });
  add('hjul', g(54.8, 74.2), 0.2, { kind: 'gibbon' });
  add('haandstaa', g(57.2, 77.6), 0.2);
  add('balanse', g(62.4, 76.2), -0.5, { kind: 'tamarin' });
  add('bryst', g(51.3, 75.6), -0.2, { kind: 'mandrill' });
  TABLES.push([46.6, 80.4]);
  add('bryte', g(46.6, 81), N, { kind: 'orang' });
  add('bryte', g(46.6, 79.8), S, { kind: 'mandrill', phase: 0.5 });
  add('klapp', g(45.2, 80.6), 1.6);
  const over = line([48.9, 9.4, 81.6], [59.6, 9.2, 85.6], 0.6);
  for (const [i, k] of [0.24, 0.45, 0.66, 0.84].entries()) add(i % 2 ? 'henge' : 'oppned', over(k), 2.8, { phase: 0.27 * i });
}

// --- Bålet og lekene ---
{
  const round = ring(FIRE.x, FIRE.z, 3.7, 20);
  for (let i = 0; i < 9; i++) walks('konga', round, 0.75, { loop: true, start: i / 13, phase: 0.08 * i, kind: KINDS[(i * 5) % 8] });
  add('tromme', g(71.2, 75.4), towards(g(71.2, 75.4), 69, 81), { kind: 'mandrill' });
  add('tromme', g(69.6, 74.6), towards(g(69.6, 74.6), 67, 79), { kind: 'orang', phase: 0.5 });
  add('snurr', g(74.6, 86.2), N, { kind: 'saki' });
  add('snurr', g(69.3, 87.6), 0.3, { kind: 'tamarin' });
  for (const [i, [x, z]] of [[62.2, 71.8], [61.4, 73.4], [69.9, 71.9]].entries()) { HOPS.push([x, z]); add('sprett', g(x, z, 0.42), i ? 2.2 : 1.2, { phase: 0.31 * i, kind: ['baby', 'saki', 'loeve'][i] }); }
  walks('lope', [[62.6, 80.2], [65.3, 78.6], [64.9, 75.6], [63.2, 75], [60.0, 78], [60.2, 80]], 2.5, { loop: true, kind: 'baby' });
  walks('lope', [[62.6, 80.2], [65.3, 78.6], [64.9, 75.6], [63.2, 75], [60.0, 78], [60.2, 80]], 2.5, { loop: true, kind: 'tamarin', start: 0.88 });
  walks('ball', ring(54.9, 70.9, 1.15), 0.8, { loop: true, kind: 'loeve' });
}

// --- Oppover trærne ---
for (const [name, clips] of [['bakke', ['vink', 'hopp']], ['strand', ['rop', 'dans']], ['vest', ['klapp', 'sitte']], ['veikryss', ['rop', 'feie']]]) {
  const n = NESTS[name];
  const [x, z] = [(n.x0 + n.x1) / 2, (n.z0 + n.z1) / 2];
  const face = atan2(57 - x, 65 - z);
  clips.forEach((clip, i) => add(clip, [x + (i ? 0.75 : -0.75) * cos(face), n.h0, z - (i ? 0.75 : -0.75) * sin(face)], face));
  for (const s of [-1, 1]) add(s > 0 ? 'henge' : 'oppned', [x + s * 1.1, n.h0 - 0.12, n.z0 - 0.02], face, { phase: s > 0 ? 0.2 : 0.7 });
}
for (const [i, house] of [0, 1, 6].entries()) { // utenfor tre av trehusene
  const t = TOWN.houses[house];
  if (!t) continue;
  const face = atan2(56 - t.x, 66 - t.z);
  for (const [k, clip] of [['vink', 'dans'], ['feie', 'rop'], ['sjonglere', 'klapp']][i].entries()) { const a = face + (k ? 0.24 : -0.24); add(clip, [t.x + 2.6 * sin(a), t.h, t.z + 2.6 * cos(a)], face); }
}
{ // Fram og tilbake over brua mellom trehusene, og på line mellom ringen og trehuset.
  const [b] = TOWN.bridges;
  if (b) walks('lope', [[b.x + 0.2, b.z0 + 0.2, b.h0], [b.x + 0.2, b.z1 - 0.2, b.h1]], 2, { kind: 'baby' });
  if (b) walks('ga', [[b.x - 0.3, b.z0 + 0.2, b.h0], [b.x - 0.3, b.z1 - 0.2, b.h1]], 1.2, { kind: 'orang', start: 0.4 });
  const at = line([51.4, 14, 71.6], [60, 12.4, 74.6], 0.15);
  walks('line', [at(0.1), at(0.5), at(0.9)].map(([x, h, z]) => [x, z, h]), 0.5, { kind: 'saki' });
  const high = line([57.2, 18.6, 67.6], [66.9, 18.2, 67.4], 0.7);
  for (const [i, k] of [0.2, 0.36, 0.64, 0.82].entries()) add(i % 2 ? 'oppned' : 'henge', high(k), PI + 0.2, { phase: 0.23 * i });
}
// Oppe ved utkikken heier de siste på deg.
{
  const at = line([51, 27, 57.2], [62.6, 27.2, 58.6], 0.5);
  for (const [i, k] of [0.12, 0.26, 0.76, 0.9].entries()) add(i % 2 ? 'oppned' : 'henge', at(k), PI, { phase: 0.23 * i, kind: ['orang', 'saki', 'loeve', 'gibbon'][i] });
}

export const PEOPLE = people;
