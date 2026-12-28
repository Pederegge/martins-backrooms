// Svingløypa vest i den store jungelen: seks lianer etter hverandre, med to greiner man skrenser på. Den går fra klippen ved lagunen og ned til ruinene.
// Her står bare hvor alt er, i meter som i villmark.js. Det som skjer der er i svingtur.js og slenge.js, og utseendet i svingbygg.js.
const X = 29;       // alt står på én rett linje sørover
const HIGH = 4.6;   // dekket og greinene
const HANG = 6.6;   // så høyt over dem er lianene festet
const MEET = 2.8;   // så langt ut svinger den neste lianen for å møte deg, målt der hånden er

const stand = (x0, z0, x1, z1, h0, h1, kind) => ({ x0, z0, x1, z1, h0, h1, along: 'z', solid: false, kind, course: true, toy: true });
export const DECK = stand(X - 1.7, 57, X + 1.7, 61, HIGH, HIGH, 'dekk');
export const RAMP = stand(X - 0.8, 49, X + 0.8, 57, 1.25, HIGH, 'bro');
export const BRANCHES = [stand(X - 0.75, 81.4, X + 0.75, 86.2, HIGH, HIGH, 'gren'), stand(X - 0.75, 99.8, X + 0.75, 104.6, HIGH, HIGH, 'gren')];
export const STANDS = [DECK, RAMP, ...BRANCHES];

// line er nummeret i rekka, og land er stedet du kommer til når du slipper den siste før en grein.
// De lange når ned til bakken, så den som faller kan klatre opp igjen.
const vine = (line, z, more = {}) => ({ x: X, y: HIGH + HANG, z, long: 6.6, wide: 0.9, way: [0, 1], phase: line * 1.3, line, meet: MEET, course: true, toy: true, ...more });
const on = ({ z0, h0 }) => ({ x: X, z: z0 + 1, top: h0 });
export const VINES = [
  vine(0, 64.4), vine(1, 70.6, { long: 8.8 }), vine(2, 76.8, { long: 8.8, land: on(BRANCHES[0]) }),
  vine(4, 89.2), vine(5, 95.4, { long: 8.8, land: on(BRANCHES[1]) }),
  vine(7, 107.6, { land: { x: X, z: 112.7, top: 4 } }), // trinnet på ruinen
];

// Trærne lianene henger i, annethvert på hver side: x, z, hvor bred stammen er og hvor høyt det går.
export const TREES = [[33.4, 64.8, 0.5, 18], [24.4, 71, 0.55, 19], [33.8, 77.2, 0.5, 18], [24.6, 84, 0.6, 20], [33.6, 89.6, 0.55, 19], [24.2, 95.8, 0.5, 18], [33.2, 102, 0.55, 19], [24.8, 107.2, 0.45, 17]];

export const inWay = (x, z) => (Math.abs(x - X) < 3.4 && z > 47 && z < 112) || TREES.some(([a, b]) => Math.hypot(a - x, b - z) < 4.5);
