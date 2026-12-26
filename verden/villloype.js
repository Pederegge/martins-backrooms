// Hinderløypa i skogen sør for leiren: en lett runde lavt nede og en vanskelig høyt oppe. Her står bare hvor ting er.
// Utseendet er i villloypebygg.js, og tiden, sjekkpunktene og gjenferdet i villlop.js.
// Alt er i meter, og høydene er målt fra null og ikke fra bakken. Bakken der er mellom 0,5 og 4.
const deck = (x0, z0, x1, z1, h, more = {}) => ({ x0, z0, x1, z1, h0: h, h1: h, along: 'x', solid: false, kind: 'dekk', course: true, ...more });
const log = (x0, z0, x1, z1, h0, h1) => ({ x0, z0, x1, z1, h0, h1, along: 'x', solid: false, kind: 'gren', course: true });

// Plassen der begge rundene begynner og slutter.
export const PAD = deck(73, 97.6, 79, 102, 2.9, { pad: true });
const STEP = { x0: 79, z0: 98.8, x1: 84.2, z1: 100.8, h0: 2.9, h1: 1.42, along: 'x', solid: false, kind: 'bro', course: true };

// Dekkene og grenene, først den lette runden og så den vanskelige.
const [E1, E2, E3] = [log(60, 113.1, 66.6, 114.9, 4.6, 4.6), deck(59, 120, 64, 124, 4.6), deck(77, 119, 81, 123, 5.6)];
const [H1, H2, H3, H4, H5, H6] = [deck(92.6, 111, 97.4, 115, 7.4), deck(92.6, 126, 97.4, 131, 7.4), deck(87.5, 129.5, 93.3, 133.5, 11), deck(74, 129, 79.4, 133, 9.4), deck(50.6, 126.5, 55.6, 130.5, 9.6), deck(50.6, 105.6, 55.6, 110, 9.6)];
const BEAM = log(83.4, 130.9, 87.5, 131.9, 10.4, 11);
export const STANDS = [PAD, STEP, E1, E2, E3, H1, H2, H3, H4, H5, H6, BEAM];

// Soppene: x, z, bredden på hatten og hvor høyt toppen er.
export const CAPS = [
  [74.8, 103, 1.4, 2.2], [72.8, 108.6, 1.4, 3.3], [70, 113.2, 1.6, 4.3],                     // opp til grenen
  [65.1, 123.2, 1.5, 3.7], [70.4, 125, 1.5, 4.1], [75.2, 124.4, 1.2, 4.6],                      // fra dekket og bort til taubanen
  [78.6, 103, 1.4, 2.2], [83.4, 106.8, 1.4, 4], [88.6, 110.2, 1.35, 6],                     // opp i høyden
  [91.7, 127.4, 1.25, 6.5],                                                                      // spretten opp på det høyeste dekket, for den som ikke vil klatre
  [82.7, 131.4, 1, 9.3],                                                                     // mellom stokken og dekket
  [72.2, 128.4, 2.3, 5.4], [66, 129.4, 1.4, 7.2], [60.4, 130.4, 1.3, 8.3],                      // stupet, og så opp igjen
];

// Trærne løypa henger i: x, z, hvor bred stammen er og hvor høyt det går. Man kan klatre i dem også.
export const TREES = [
  [61.6, 111.9, 0.6, 19], [58.2, 124.6, 0.65, 19], [81.9, 122, 0.7, 20], [66.2, 118, 0.6, 19],
  [98.3, 112.4, 0.95, 24], [100.4, 120.6, 0.9, 25], [94.6, 131.7, 0.8, 24], [76.4, 134, 0.8, 24], [57.2, 118.2, 0.85, 25], [56.6, 128.4, 0.7, 24], [56.6, 109.6, 0.75, 24], [90, 134.5, 0.7, 24],
];

// Tauene, som i slenge.js. tree er treet greina kommer fra.
const vine = (x, z, stand, tree, more = {}) => ({ x, y: stand + 6.6, z, long: 6.45, wide: 2.6, way: [0, 1], tree, course: true, ...more });
export const VINES = [
  vine(61.8, 117.45, 4.6, 3, { wide: 2.4 }),
  vine(95, 117.8, 7.4, 5), vine(95, 123.2, 7.4, 5, { phase: Math.PI }),
  vine(53, 123.7, 9.6, 8), vine(53, 118.25, 9.6, 8, { phase: Math.PI }), vine(53, 112.8, 9.6, 8),
  { x: 79, y: 9, z: 118.7, long: 2.5, rail: [77.4, 6.5, 101.2], over: 4.2, course: true },
  { x: 55.8, y: 13, z: 107.4, long: 2.5, rail: [74.4, 6.5, 101.6], over: 5.2, course: true },
];

// De to rundene. gates er dekkene man må innom, i rekkefølge, og line er veien prikkene viser. Et punkt med over går i bue dit, og med rope henger det i et tau.
const on = (p, x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2) => [x, p.h0, z];
const cap = (i) => [CAPS[i][0], CAPS[i][3], CAPS[i][1]];
export const RUNS = [
  { key: 'loype', name: 'VINE DASH', colour: '#ffcf4a', gong: { x: 73.5, z: 98.5, turn: Math.PI / 2 }, gates: [E1, E2, E3],
    line: [on(PAD, 74.8, 101.6), cap(0), cap(1), cap(2), on(E1, 65.8), on(E1, 61.8), on(E2, 61.8, 121), on(E2, 63.4, 122.8), cap(3), cap(4), cap(5), on(E3, 78, 121.6), on(E3, 79, 119.4), on(PAD, 77, 100.8)] },
  { key: 'loype2', name: 'SKY DASH', colour: '#53e6d8', gong: { x: 78.5, z: 98.5, turn: -Math.PI / 2 }, gates: [H1, H2, H3, H4, H5, H6],
    line: [on(PAD, 78.4, 101.6), cap(6), cap(7), cap(8), on(H1, 93.6, 112.4), on(H1, 95, 114.6), on(H2, 95, 126.6), on(H2, 93.2, 127.4), cap(9), on(H3, 90.2, 130.8), on(H3, 88, 131.4), on(BEAM, 83.8, 131.4), cap(10), on(H4, 78.4, 131), on(H4, 74.6, 129.6), cap(11), cap(12), cap(13), on(H5, 54.6, 129), on(H5, 53, 127), on(H6, 53, 109.4), on(H6, 55, 107.6), on(PAD, 75, 101)] },
];
// Dekkene man kan sikte på når man spretter fra en sopp.
export const LANDS = [[65.4, 114, 4.6], [78.6, 121.4, 5.6], [94, 112.6, 7.4], [90, 131, 11], [77.8, 131, 9.4], [54, 128.8, 9.6]].map(([x, z, top]) => ({ x, z, top }));

// Så langt fra veien må andre trær stå, i meter. Høyt oppe er det kroner i veien også.
const gap = ([ax, az], [bx, bz], x, z) => { const [lx, lz] = [bx - ax, bz - az]; const t = Math.min(1, Math.max(0, ((x - ax) * lx + (z - az) * lz) / (lx * lx + lz * lz || 1))); return Math.hypot(x - ax - lx * t, z - az - lz * t); };
export const inWay = (x, z) => gap([79, 99.8], [86, 99.8], x, z) < 2.6 || RUNS.some(({ line }, n) => line.some((p, i) => i && gap([line[i - 1][0], line[i - 1][2]], [p[0], p[2]], x, z) < (n ? 5.4 : 4))) || TREES.some(([a, b]) => Math.hypot(a - x, b - z) < 5.5);
