// Hvem som gjør hva i byen til apene, og hvor. Bevegelsene står i verktoy/mylder-klipp.js, apene i mylder.js, og bodene og tauene i apeby.js.
// Alt står langs veien på turen i starten, se turvei.js, men klar av selve sprangene. Høyden er over bakken når ikke noe annet er sagt.
import { FIRE, SITES as PLACES, TOWN, ground } from './villmark.js';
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
// Det de holder på å bygge: hva, stedet og veien det vender. Tegnes i apeby.js. Svarer med steder ved siden av.
export const SITES = [];
const site = (what, x, z, face) => { SITES.push({ what, x, z, y: ground.at(x, z), face }); const [s, c] = [sin(face), cos(face)]; return (right, ahead, up = 0) => g(x + right * c + ahead * s, z - right * s + ahead * c, up); };
// En ape ved siden av det som bygges, vendt mot (tx, tz) der, eller mot midten.
const works = (at, clip, right, ahead, more = {}) => { const p = at(right, ahead, more.up); const [tx, , tz] = at(...(more.to ?? [0, 0])); add(clip, p, towards(p, tx, tz), more); };

// Peder 29.12.2026: 60 % færre enn de 142 som var her først, og de skal ikke bare danse og leke, men bygge hus og andre ting.

// --- Lagunen: de bygger en båt på stranda ---
const HERE = (x, z) => towards([x, 0, z], ARRIVE.x, ARRIVE.z); // mot deg når historien begynner
add('rop', g(63.6, 53.4), HERE(63.6, 53.4), { kind: 'saki' });
{
  const boat = site('boat', 72.9, 53.5, 1.9);
  works(boat, 'hamre', 1.05, 0.7, { kind: 'orang', to: [0.4, 0.7] });
  works(boat, 'male', -1.0, -0.5, { kind: 'tamarin', to: [-0.3, -0.5] });
  works(boat, 'sag', 1.7, -1.5, { kind: 'saki', to: [3, -1.5] });
}
walks('baere', [[45.6, 48.4], [47.6, 49.6], [50.4, 51.2], [54, 52], [58, 53.4]], 0.9, { kind: 'mandrill' });
add('bade', [60.8, -0.32, 44.6], 1.2, { kind: 'orang' }); // karet flyter
add('bade', [72.6, -0.32, 40.4], -1.2, { kind: 'loeve' });
walks('ball', ring(76.6, 46.4, 2.2).map(([x, z]) => [x, z, -0.42]), 0.8, { loop: true, kind: 'baby' });
add('dans', [61, 0.2, 31.6], 0.3, { kind: 'orang', big: 1.15 }); // på flåten
add('fiske', [59.6, 4.6, 34.6], 2.4, { kind: 'mandrill' });
{ // Tau mellom stolpene i vannet. Du spretter under dem.
  const south = line([62, 10.4, 47.5], [71.8, 10.6, 46.6], 0.5);
  add('oppned', south(0.34), 0, { kind: 'gibbon' });
  const north = line([62, 9.6, 47.5], [69.1, 9.8, 39.9], 0.1);
  walks('line', [north(0.1), north(0.5), north(0.9)].map(([x, h, z]) => [x, z, h]), 0.5, { kind: 'tamarin' });
}
// Oppe på klippen, der alle ser dem fra vannet, og på avsatsen der lianen ender.
add('vink', [45.6, 8, 37.4], PI / 2, { kind: 'gibbon', big: 1.15 });
add('tromme', [44.6, 8, 38.9], PI / 2, { kind: 'mandrill', big: 1.15 });
add('vink', [38.6, 5.2, 44.6], 1.5, { kind: 'loeve' });
{ // De henger over vannet, på hver sin side av veien din.
  const west = line([46.4, 10.4, 39.8], [57.4, 7.4, 48.6], 0.5);
  add('henge', west(0.34), PI / 2 + 0.3, { kind: 'orang' });
  add('oppned', west(0.6), PI / 2 + 0.3, { phase: 0.4, kind: 'gibbon' });
}

// --- Fra klippen og inn i skogen: de tar imot deg ---
add('vink', g(46.8, 54.2), N - 0.2, { kind: 'orang' });
add('sjonglere', g(46.8, 57.2), N, { kind: 'saki' });
add('henge', line([40.2, 7.2, 55.4], [48.4, 7.2, 56.4], 0.4)(0.3), N, { kind: 'loeve' });

// --- Byggeplassen: et trehus på den ene siden av veien, og en hytte på den andre ---
add('sag', g(39.6, 62), 1.7, { kind: 'gibbon' });
add('sag', g(40.4, 69.4), 1.2, { kind: 'orang' });
add('male', g(42.1, 75.4), 4.4, { kind: 'tamarin' });
add('dra', g(41.6, 71.6), 1.3, { kind: 'brole' });
add('hamre', g(40.8, 77.6), 1.9, { kind: 'saki' });
walks('baere', [[41.7, 60.4], [41.3, 64.4], [41.6, 68], [42.2, 73.4], [43.4, 77.6]], 0.9, { kind: 'brole' });
walks('baere', [[41.7, 60.4], [41.3, 64.4], [41.6, 68], [42.2, 73.4], [43.4, 77.6]], 0.9, { kind: 'mandrill', start: 0.3 });
{
  const hut = site('hut', PLACES.hut[0], PLACES.hut[1], W);
  works(hut, 'hamre', -1.55, 0.9, { kind: 'orang', to: [-1, 0.9] });
  works(hut, 'hamre', 0.3, -0.2, { kind: 'baby', up: 2.06, to: [1, 0.4] }); // oppe på bjelkene
  works(hut, 'male', 1.55, 0.2, { kind: 'loeve', to: [1, 0.2] });
  works(hut, 'feie', 0.4, 2.3, { kind: 'saki', up: 0.55, to: [0.4, 0.5] }); // på rampen opp til hytta
  walks('baere', [[47.6, 68], [48.3, 65.6], [48.6, 63.9]], 0.8, { kind: 'orang' });
}
add('rore', g(47.4, 69.2), 5, { kind: 'orang' });
{ // Høyt over byggeplassen går en på line.
  const at = line([40.0, 7.6, 58.3], [38.2, 7.4, 74.6], 0.1);
  walks('line', [at(0.12), at(0.5), at(0.88)].map(([x, h, z]) => [x, z, h]), 0.55, { kind: 'gibbon' });
}

// --- Gata med bodene, der en ny er på vei opp ---
{
  const fruit = stall(51.6, 83.6, 2.9, [2.5, 0.7, 0.4]);
  add('vink', fruit(0, -0.75), 2.9, { kind: 'orang' });
  const nuts = stall(55.3, 84.4, 3.0, [0.5, 1.7, 2.3]);
  add('sjonglere', nuts(0, -0.8), 3.0, { kind: 'mandrill' });
  add('rop', nuts(-0.7, 1.1), 0, { kind: 'baby' });
  const soup = stall(63.2, 85.1, 3.3, [2.5, 1.9, 0.5]);
  add('rore', soup(0.2, -1.0), 3.3, { kind: 'brole' });
  add('spise', soup(-0.9, 0.9), 3.6, { kind: 'saki' });
  const fresh = site('stall', PLACES.stall[0], PLACES.stall[1], 3.1);
  works(fresh, 'hamre', 1.5, 0.5, { kind: 'loeve', to: [0.9, 0.5] });
  works(fresh, 'dra', -0.3, 1.7, { kind: 'orang' });
  add('bade', g(52, 80.9), 0.6, { kind: 'saki' });
  TABLES.push([46.6, 80.4]);
  add('bryte', g(46.6, 81), N, { kind: 'orang' });
  add('bryte', g(46.6, 79.8), S, { kind: 'mandrill', phase: 0.5 });
}

// --- Bålet og lekene, og et tårn de bygger ---
{
  const round = ring(FIRE.x, FIRE.z, 3.7, 20);
  for (let i = 0; i < 4; i++) walks('konga', round, 0.75, { loop: true, start: i / 13, phase: 0.08 * i, kind: KINDS[(i * 5) % 8] });
  add('tromme', g(71.2, 75.4), towards(g(71.2, 75.4), 69, 81), { kind: 'mandrill' });
  HOPS.push([62.2, 71.8]);
  add('sprett', g(62.2, 71.8, 0.42), 1.2, { kind: 'baby' });
  const tower = site('tower', PLACES.tower[0], PLACES.tower[1], 0.6);
  works(tower, 'hamre', 0, -0.1, { kind: 'tamarin', up: 2.36, to: [0.7, 0.5] });
  works(tower, 'dra', 0.2, 2.0, { kind: 'orang' });
}

// --- Oppover trærne ---
for (const [name, clip] of [['bakke', 'hamre'], ['veikryss', 'feie']]) {
  const n = NESTS[name];
  const [x, z] = [(n.x0 + n.x1) / 2, (n.z0 + n.z1) / 2];
  add(clip, [x, n.h0, z], atan2(57 - x, 65 - z));
}
for (const [i, clip] of [[0, 'hamre'], [1, 'vink']]) { // utenfor to av trehusene
  const t = TOWN.houses[i];
  if (!t) continue;
  const face = atan2(56 - t.x, 66 - t.z);
  add(clip, [t.x + 2.6 * sin(face), t.h, t.z + 2.6 * cos(face)], face);
}
{ // Fram og tilbake over brua mellom trehusene.
  const [b] = TOWN.bridges;
  if (b) walks('baere', [[b.x, b.z0 + 0.2, b.h0], [b.x, b.z1 - 0.2, b.h1]], 1, { kind: 'orang' });
}

export const PEOPLE = people;
