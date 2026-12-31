// Der man svinger seg fra liane til liane i den store jungelen: svingløypa i vest, og veiene høyt oppe mellom trehusene, ringen rundt leiren og kjempetrærne.
// Løypa er seks lianer etter hverandre, med to greiner man skrenser på. Den går fra klippen ved lagunen og ned til ruinene.
// Her står bare hvor alt er, i meter som i villmark.js. Det som skjer der er i svingtur.js og slenge.js, og utseendet i svingbygg.js.
const X = 29;       // alt står på én rett linje sørover
const HIGH = 4.6;   // dekket og greinene
const HANG = 6.6;   // så høyt over dem er lianene festet

const stand = (x0, z0, x1, z1, h0, h1, kind) => ({ x0, z0, x1, z1, h0, h1, along: 'z', solid: false, kind, course: true, toy: true });
export const DECK = stand(X - 1.7, 57, X + 1.7, 61, HIGH, HIGH, 'dekk');
export const RAMP = stand(X - 0.8, 49, X + 0.8, 57, 1.25, HIGH, 'bro');
export const BRANCHES = [stand(X - 0.75, 81.4, X + 0.75, 86.2, HIGH, HIGH, 'gren'), stand(X - 0.75, 99.8, X + 0.75, 104.6, HIGH, HIGH, 'gren')];

// Veiene høyt oppe. Hvert ledd er x, z og høyden der man hopper fra, det samme der man lander, og hvor mange lianer det er imellom.
// Har en vei to ledd, er det en grein å skrense på mellom dem. De kan brukes begge veier.
export const WAYS = [
  [[39.5, 59.6, 14.2, 48.8, 68.4, 14, 2]],                                            // fra huset ved lagunen til husene i vest
  [[49.6, 69.1, 14, 61.5, 74.3, 12, 2]], [[49.7, 79.6, 14.2, 60.4, 82.4, 12, 2]],      // fra husene i vest til ringen rundt leiren
  [[46, 83.3, 14.2, 49.9, 96, 12, 2]], [[49.8, 98, 12, 42.7, 101.3, 12, 1]],           // og sørover til ruinene
  [[70.9, 66.6, 12, 80.9, 74.6, 12.9, 2], [85.7, 74.6, 12.9, 90.9, 79, 13.4, 1]],      // over leiren til husene i øst
  [[61.2, 97.7, 12, 75.2, 94.2, 13.5, 2], [80, 94.2, 13.5, 87.3, 92.4, 14.3, 1]],      // og sør for leiren
  [[94.9, 57.5, 15.8, 80.7, 60.4, 13.3, 2], [75.9, 60.4, 13.3, 70.9, 65.1, 12, 1]],    // langs lagunen
  [[91.8, 84.4, 13.4, 100, 74.5, 13, 2]], [[93.1, 89.9, 14.3, 99.9, 89.7, 13, 1]],     // fra husene i øst til kjempetrærne
  [[90.4, 94.2, 14.3, 96, 98.2, 14.8, 1], [100.8, 98.2, 14.8, 106.8, 101.6, 15.2, 1]], // til huset ved soppskogen
  [[107.4, 101.6, 15.2, 116, 92, 16, 2]], [[100.2, 55.9, 15.8, 104.7, 68, 13, 2]],
  [[121.4, 76, 16, 123, 82.6, 16, 1], [123, 87.4, 16, 122.4, 94.2, 16, 1]],            // mellom kjempetrærne
  [[115.9, 53.1, 21, 109.5, 52.4, 18.4, 1], [104.7, 52.4, 18.4, 99.3, 56.8, 15.8, 1]],   // og fra det høyeste treet
  [[119.9, 60, 21, 125.6, 64, 20, 1], [130.4, 64, 20, 136.1, 68, 19, 1]],
];
// Greina mellom to ledd ligger rett langs x eller z.
export const SKIDS = WAYS.filter((way) => way.length > 1).map(([[, , , ax, az, h], [bx, bz]]) => {
  const across = Math.abs(bx - ax) > Math.abs(bz - az);
  const [wx, wz] = across ? [0, 0.7] : [0.7, 0];
  return { ...stand(Math.min(ax, bx) - wx, Math.min(az, bz) - wz, Math.max(ax, bx) + wx, Math.max(az, bz) + wz, h, h, 'gren'), along: across ? 'x' : 'z', high: true };
});
export const STANDS = [DECK, RAMP, ...BRANCHES];

// De lange når ned til bakken, så den som faller kan klatre opp igjen.
const vine = (line, z, long = 6.6) => ({ x: X, y: HIGH + HANG, z, long, wide: 0.9, way: [0, 1], phase: line * 1.3, line, course: true, toy: true });
export const VINES = [vine(0, 64.4), vine(1, 70.6, 8.8), vine(2, 76.8, 8.8), vine(4, 89.2), vine(5, 95.4, 8.8), vine(7, 107.6)];

// Lianene i veiene høyt oppe. Er det ulik høyde i de to endene, når de ned til den laveste.
const [NEXT, FIRST] = [[5.4, 6.5], 3.4]; // meter fra liane til liane, og helst så langt fra kanten til den første
const between = ([ax, az, ah, bx, bz, bh, many], n) => {
  const far = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / far, (bz - az) / far];
  const apart = many > 1 ? Math.min(NEXT[1], Math.max(NEXT[0], (far - 2 * FIRST) / (many - 1))) : 0;
  return Array.from({ length: many }, (_, i) => {
    const at = far / 2 + (i - (many - 1) / 2) * apart;
    return { x: ax + ux * at, y: Math.max(ah, bh) + HANG, z: az + uz * at, long: 6.6 + Math.min(2.2, Math.abs(ah - bh)), wide: 0.7, way: [ux, uz], phase: n * 2.1 + i * 1.3, course: true, toy: true };
  });
};
export const HIGHWAYS = WAYS.map((way, n) => way.map((leg, k) => between(leg, n + k * 0.4)));

// Trærne lianene henger i, annethvert på hver side: x, z, hvor bred stammen er og hvor høyt det går.
export const TREES = [[33.4, 64.8, 0.5, 18], [24.4, 71, 0.55, 19], [33.8, 77.2, 0.5, 18], [24.6, 84, 0.6, 20], [33.6, 89.6, 0.55, 19], [24.2, 95.8, 0.5, 18], [33.2, 102, 0.55, 19], [24.8, 107.2, 0.45, 17]];

export const inWay = (x, z) => (Math.abs(x - X) < 3.4 && z > 47 && z < 112) || TREES.some(([a, b]) => Math.hypot(a - x, b - z) < 4.5);

// Går en av veiene ut fra denne siden av et hus? (x, z) er midt på siden. Der er rekkverket åpent.
export const leaves = (x, z) => WAYS.some((way) => way.some(([ax, az, , bx, bz]) => Math.hypot(ax - x, az - z) < 1.5 || Math.hypot(bx - x, bz - z) < 1.5));
