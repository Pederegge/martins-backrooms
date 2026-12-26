// Det folk etterlot i ruinbyen: biler under presenning, sperringer, fat, søppel, senger og bord. Bål og lykter brenner der du er trygg for titanen, så du ser hvor du kan løpe.
import { roll } from './ruinhus.js';

// Fat det brenner i: x, z. De fleste står under tak.
export const FIRES = [[30.3, 128.4], [36.7, 118.1], [8, 105.4], [29.7, 96.4], [30.3, 83.4], [29.7, 66.4], [36.9, 58.9], [30.3, 46.9], [15.6, 57.4], [22.4, 74.4], [26.4, 34.8], [41.4, 35.2], [48.6, 135], [55, 47.6]];
// Lykter: x, z og høyden over bakken.
export const LANTERNS = [[40.2, 88.2, 2.35], [45.2, 92.2, 2.35], [15.2, 103, 0.02], [30.15, 9.4, 1.15], [33.9, 1.2, 1.15], [23, 119, 0.02], [9.2, 21.8, 0.05], [52.6, 22.8, 0.05]];
// Biler under presenning: x, z og retning. Du kan stå på dem.
const COVERED = [[29.4, 121.4, 0.12], [6.4, 98.4, 3.05], [16.4, 51.6, 1.62], [22.3, 68.6, 1.5], [35.9, 74.6, 0.08], [10, 116.4, 0.25], [45, 131.2, 1.3], [53.6, 96.6, 0.4]];
// Sperringer av betong: x, z, retning og høyden på bakken der de står.
const BLOCKED = [[27.4, 137.6, 0.3], [29.2, 137.2, 0.05], [38.8, 136.8, -0.2], [48.6, 128.2, 1.4], [27.6, 87.2, 1.3], [39.2, 100.2, 1.5], [12.4, 88.4, 0.2], [30.8, 40.2, 0.15], [33, 39.8, -0.1], [35.2, 40.3, 0.2], [50.7, 103, 1.57, 4.4], [50.7, 105, 1.6, 4.4], [57.4, 90, 1.5, 4.4], [50.6, 80, 1.6, 4.4], [57.5, 74.5, 1.57, 4.4]];
// Rommene folk gjemte seg i: navn, x, z, retning og høyde.
const ROOMS = [
  ['seng', 15.6, 109.4, 0.05], ['seng', 15.4, 112.2, -0.1], ['bord', 22.2, 121.2, 0.1], ['radio', 22.2, 121.2, 0.4, 0.8], ['krakk', 21.2, 120.6, 0.7], ['krakk', 22.9, 119.9, 2], ['kasse', 16, 121.9, 0.3], ['kasse', 16.05, 121.9, 0.35, 0.43], ['botte', 20.6, 98.3, 1], ['vaapenkasse', 22.4, 101.2, 1.5], ['soppel', 15.4, 100.6, 1], ['soppel', 15.9, 100.2, 2.4], ['tretonne', 21.8, 109.9, 0], ['benk', 18.8, 116.4, 0.3],
  ['dekk', 17.2, 63.4, 0], ['dekk', 17.25, 63.4, 1, 0.17], ['dekk', 17.2, 63.45, 2, 0.34], ['rusttonne', 24, 64.2, 0], ['rusttonne', 24.7, 64.6, 1], ['sement', 18.2, 73.6, 0.5], ['sement', 18.3, 73.7, 0.8, 0.17], ['sement', 18.1, 74.4, 1.8], ['tralle', 17.2, 74.2, 0.4], ['aggregat', 41.6, 91.7, 0.2],
  ['skap', 45.1, 91.9, 3.14], ['kasse', 8.9, 21.9, 0.3], ['tretonne', 11.2, 21.9, 0], ['krakk', 10.2, 23.4, 1], ['kasse', 51, 22.9, 1.2], ['rusttonne', 53.3, 22.6, 0], ['botte', 51.6, 24, 1],
];
const FLAT = new Set(['dekk', 'felg']);
const TALL = { tonne: 0.32, rusttonne: 0.36, tretonne: 0.42, skap: 0.48, benk: 0.9, bord: 0.5, vaapenkasse: 0.45, aggregat: 0.45, seng: 0.6 };

// Løst rot langs husveggene, likt hver gang. free svarer på om det er plass.
function along(houses, free) {
  const out = [];
  const kinds = ['soppel', 'soppel', 'dekk', 'rusttonne', 'sement', 'felg', 'kasse', 'botte', 'soppel', 'tralle', 'skap', 'dekk', 'stol'];
  for (const [n, [x0, z0, x1, z1, floors]] of houses.entries()) {
    if (!floors) continue;
    for (const [side, [ax, az, bx, bz, ox, oz, turn]] of [[x1, z0, x1, z1, 1, 0, 1.57], [x0, z0, x0, z1, -1, 0, -1.57], [x0, z1, x1, z1, 0, 1, 0], [x0, z0, x1, z0, 0, -1, 3.14]].entries()) {
      const long = Math.hypot(bx - ax, bz - az);
      for (let k = 0; k < long / 4.2; k++) {
        const s = n * 71 + side * 17 + k * 3;
        if (roll(s) > 0.72) continue;
        const t = (k + 0.2 + 0.6 * roll(s + 1)) / (long / 4.2);
        if (t > 0.97) continue;
        const kind = kinds[Math.floor(roll(s + 2) * kinds.length)];
        const away = kind === 'skap' ? 0.42 : 0.55 + 0.5 * roll(s + 3);
        const [x, z] = [ax + (bx - ax) * t + ox * away, az + (bz - az) * t + oz * away];
        if (kind === 'stol' || !free(x, z)) continue;
        out.push([kind, x, z, kind === 'skap' ? turn : roll(s + 4) * 6]);
        if (kind === 'soppel' && roll(s + 5) > 0.4 && free(x + 0.4, z + 0.35)) out.push(['soppel', x + 0.4 * Math.sin(s), z + 0.42 * Math.cos(s), roll(s + 6) * 6]);
      }
    }
  }
  return out;
}

let made;
// Alt som skal stå der, og det du ikke kan gå gjennom. ground er høyden på bakken.
export function litter(houses, ground, free) {
  if (made) return made;
  const list = [];
  const trunks = [];
  const put = (name, x, z, turn = 0, up = 0, more = {}) => list.push({ name, x, z, turn, y: ground(x, z) + up, ...more });
  const block = (x, z, r, high, more = {}) => trunks.push({ x, z, r, top: ground(x, z) + high, ...more });
  for (const [x, z, turn] of COVERED) {
    put('bil', x, z, turn, -0.05, { size: 1.04, tint: [2.7, 2.5, 2.2] });
    for (const t of [-1.35, 0, 1.35]) block(x + Math.sin(turn) * t, z + Math.cos(turn) * t, 0.82, t ? 0.95 : 1.36, { stand: true });
  }
  for (const [n, [x, z, turn, up = 0]] of BLOCKED.entries()) {
    put(n % 3 === 1 ? 'sperre2' : 'sperre', x, z, turn, up - 0.03, { floor: !up });
    if (!up) for (const t of [-0.45, 0.45]) block(x + Math.cos(turn) * t, z - Math.sin(turn) * t, 0.32, n % 3 === 1 ? 1.08 : 0.82, { stand: true });
  }
  for (const [name, x, z, turn, up = 0] of [...ROOMS, ...along(houses, free)]) {
    put(name, x, z, turn, up - 0.02 + (FLAT.has(name) ? 0.1 : 0), { floor: !up, ...(name === 'sement' ? { tint: [0.62, 0.85, 0.85] } : {}), ...(FLAT.has(name) ? { tilt: Math.PI / 2 } : {}) });
    if (TALL[name] && !up) block(x, z, TALL[name], name === 'skap' ? 1.12 : 0.9, { stand: true });
  }
  for (const [x, z] of FIRES) { put('ovn', x, z, x, 0, { size: 1.05, tint: 1.25 }); block(x, z, 0.33, 0.95); }
  for (const [x, z, up] of LANTERNS) put('lykt', x, z, x, up, { floor: false });
  made = { list, trunks };
  return made;
}

// Drivved og steiner på stranden: navn, x, z, retning og størrelse.
export const SHORELINE = [
  ['stokk', 24.4, 12.6, 0.4, 1], ['rot', 39.8, 13.2, 2.4, 0.9], ['gren', 36.6, 17.4, 1.1, 0.9], ['stokk', 53.2, 11.4, 2.7, 0.9], ['gren', 20.6, 19.6, 2.3, 1], ['rot', 6.6, 12.2, 0.6, 0.8],
  ['strandstein', 26, 8.6, 1, 0.8], ['strandstein', 38.6, 8.2, 2.6, 0.9], ['strandstein', 46, 8.8, 4, 0.7], ['strandstein', 12.6, 8.6, 5.1, 1], ['strandstein', 5, 9.4, 0.4, 1.1], ['strandstein', 59, 9.6, 3.3, 1.1],
  ['smaastein', 20.4, 10.4, 1, 0.9], ['smaastein', 43, 10.6, 2, 0.9], ['smaastein', 29, 15.4, 3, 0.6], ['smaastein', 50, 18.4, 4, 0.7], ['smaastein', 16, 22.6, 5, 0.7], ['smaastein', 34, 24.4, 0.5, 0.7], ['smaastein', 58, 13.4, 2.2, 0.9], ['smaastein', 8.6, 16.4, 1.7, 0.9],
];
