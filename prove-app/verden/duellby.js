// Dekningen i RUINED CITY i Gun Ape PvP: veggstykker som står igjen etter husene. De deler den lange gata langs bymuren i rom man rekker å se over.
// De er laget av den samme betongen, grusen og rusten som resten av byen, se ruinby.js. Banen i historien har dem ikke.
import * as THREE from 'three';
import { drift, roll } from './ruinhus.js';
import { Pile } from './ruinlys.js';

const THICK = 0.42;
const STEP = 0.45;   // så brede er bitene toppen er brukket i
const [BLUE, ORANGE, BARE] = [[0.16, 0.48, 1.05], [1.15, 0.4, 0.1], null];
const MIDDLE = 31;

// Fra og til, i meter, og høyden. En ape er omtrent en meter høy: bak 1,5 er du helt skjult, og over 0,65 kan du skyte.
const WALLS = [
  // Gata langs bymuren, fra vest mot øst. De står annenhver gang mot muren og mot byen, så man må svinge seg fram.
  [11.4, 34.8, 11.4, 38.2, 1.7], [23.6, 38.6, 23.6, 43.4, 1.9], [28.4, 34.4, 28.4, 38, 1.6], [33.6, 39, 33.6, 43.4, 1.8], [38.6, 34.6, 38.6, 38, 1.7], [46.4, 38.8, 46.4, 42.6, 1.8], [51.2, 34.6, 51.2, 38.4, 1.6],
  // Krysset midt på.
  [27.4, 49.2, 31.4, 49.2, 1.6], [33.4, 53.6, 37.2, 53.6, 1.7], [27.2, 57, 30.4, 57, 1.6],
  // Leirene, en vegg foran hver.
  [4, 45.4, 8.4, 45.4, 1.7], [57.2, 40.6, 60.4, 40.6, 1.6], [51.4, 53, 55.4, 53, 1.7],
  // Lave stykker å skyte over.
  [15.4, 40, 18, 38.6, 0.68], [42, 36.6, 44.6, 37.4, 0.68], [30.2, 45.4, 33, 46.4, 0.68], [15, 53.4, 18.4, 53.4, 0.68], [20.6, 58.6, 20.6, 61.6, 1.5],
];
const parts = ([ax, az, bx, bz, high], n0) => {
  const long = Math.hypot(bx - ax, bz - az);
  const n = Math.max(3, Math.round(long / STEP));
  // Toppen er brukket på skrå, med et hakk her og der, men aldri så lav at noen bak den synes.
  const tooth = (i) => high * (0.93 + 0.14 * roll(n0 * 7 + i * 3.1)) + (high > 1 ? 0.75 * Math.max(0, roll(n0 * 3 + Math.floor(i / 3) * 5.3) - 0.4) : 0);
  const top = Array.from({ length: n }, (_, i) => [tooth(i), roll(n0 * 5 + i * 8.7) > 0.72 ? tooth(i + 40) : tooth(i + 1)]);
  return { long, n, top, at: (t, out = 0) => [ax + (bx - ax) * t - (bz - az) / long * out, az + (bz - az) * t + (bx - ax) / long * out] };
};

// Det som er i veien, i biter så korte at de følger bakken.
export function wallBoxes(ground) {
  return WALLS.flatMap(([ax, az, bx, bz, high]) => {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.1);
    return Array.from({ length: n }, (_, i) => {
      const [x, z] = [ax + (bx - ax) * (i + 0.5) / n, az + (bz - az) * (i + 0.5) / n];
      return { x, z, turn: Math.atan2(az - bz, bx - ax), wide: Math.hypot(bx - ax, bz - az) / n + 0.04, deep: THICK, high: ground(x, z) + high };
    });
  });
}

export function buildWalls(mats, ground) {
  const [stone, gravel, iron] = [new Pile(), new Pile(), new Pile()];
  for (const [w, wall] of WALLS.entries()) {
    const { n, top, at, long } = parts(wall, w);
    const paint = wall[4] < 1 ? BARE : (wall[0] + wall[2]) / 2 < MIDDLE - 3.5 ? BLUE : (wall[0] + wall[2]) / 2 > MIDDLE + 3.5 ? ORANGE : BARE;
    const hue = 0.86 + 0.22 * roll(w + 0.3);
    const tone = (much) => [much * hue, much * hue * 0.98, much * hue * 0.94].map((c) => c * 1.45);
    for (let i = 0; i < n; i++) {
      const [t0, t1] = [i / n, (i + 1) / n];
      const low = Math.min(...[t0, t1].map((t) => ground(...at(t)))) - 0.25;
      const base = ground(...at((t0 + t1) / 2));
      const [left, right] = top[i].map((v) => base + v);
      const next = base + (top[i + 1]?.[0] ?? top[i][1]);
      const high = Math.min(left, right);
      for (const s of [1, -1]) {
        const rows = [[low, 0.4], [base + 0.35, 0.74], [base + 0.82, 0.92], [base + 1.14, 0.96], [high, 1.05]].filter(([y], k) => k === 4 || y < high - 0.08);
        for (let k = 0; k + 1 < rows.length; k++) {
          const [[y0, c0], [y1, c1]] = [rows[k], rows[k + 1]];
          // Malingen er slitt bort i flekker.
          const worn = paint && k === 2 && roll(w * 5 + i * 2.7 + s) > 0.16;
          const [d, l] = [tone(c0), tone(c1)].map((c) => (worn ? c.map((v, j) => v * paint[j] * 1.7) : c));
          const [a, b] = s > 0 ? [t0, t1] : [t1, t0];
          const p = (t, y) => { const [x, z] = at(t, s * THICK / 2 * (1 - 0.12 * (y - base) / 2)); return [x, y, z]; };
          stone.quad(p(a, y0), p(b, y0), p(b, k === rows.length - 2 ? (s > 0 ? right : left) : y1), p(a, k === rows.length - 2 ? (s > 0 ? left : right) : y1), [d, d, l, l], null, 0.3);
        }
      }
      const lid = (t, s, y) => { const [x, z] = at(t, s * THICK * 0.44); return [x, y, z]; };
      const rough = 0.07 * (roll(w + i * 9.1) - 0.5);
      stone.quad(lid(t0, 1, left), lid(t1, 1, right + rough), lid(t1, -1, right - rough), lid(t0, -1, left), tone(1.22), null, 0.6);
      // Trinnet ned til den neste biten, og endene.
      const face = (t, y0, y1, way) => { const [a, b] = way > 0 ? [1, -1] : [-1, 1]; stone.quad(lid(t, a, y0), lid(t, b, y0), lid(t, b, y1), lid(t, a, y1), tone(1.12), null, 0.6); };
      if (i + 1 < n) { if (Math.abs(right - next) > 0.02) face(t1, Math.min(right, next) - 0.03, Math.max(right, next), right > next ? 1 : -1); } else face(1, low, right, 1);
      if (!i) face(0, low, left, -1);
      // Jernet som stikker opp der den er brukket.
      if (wall[4] > 1 && roll(w * 11 + i * 4.3) > 0.62) {
        const [x, z] = at((t0 + t1) / 2, 0.1 * (roll(i + w) - 0.5));
        const lean = [0, 1].map((k) => 0.34 * (roll(w * 2 + i * 7 + k) - 0.5));
        const knee = [x + lean[0] * 0.3, high + 0.2, z + lean[1] * 0.3];
        iron.rod([x, high - 0.1, z], knee, 0.014, [0.8, 0.46, 0.3], 4);
        iron.rod(knee, [x + lean[0], high + 0.32 + 0.14 * roll(i), z + lean[1]], 0.013, [0.8, 0.46, 0.3], 4);
      }
    }
    // Grus og brokker langs foten.
    const [ax, az, bx, bz] = wall;
    const [sx, sz] = [(bz - az) / long * THICK * 0.4, (bx - ax) / long * THICK * 0.4];
    drift(gravel, ax - sx, az + sz, bx - sx, bz + sz, ground, w * 13 + 2, 0.75, wall[4] > 1 ? 0.3 : 0.16);
    drift(gravel, bx + sx, bz - sz, ax + sx, az - sz, ground, w * 13 + 9, 0.75, wall[4] > 1 ? 0.3 : 0.16);
    for (let k = 0; k < 4; k++) {
      const [x, z] = at(roll(w * 3 + k), (roll(w + k * 5) > 0.5 ? 1 : -1) * (0.5 + 0.45 * roll(w * 7 + k)));
      const size = 0.12 + 0.2 * roll(w + k * 3.3);
      stone.box([x, ground(x, z) + size * 0.25, z], [size * 1.5, size, size * 1.1], { turn: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(roll(k + w), roll(k * 2 + w) * 6, 0.3)), tint: tone(0.95), skew: 0.4, seed: w * 4 + k, scale: 0.6 });
    }
  }
  return [stone.mesh(mats.concrete), gravel.mesh(mats.edge), iron.mesh(mats.iron)];
}
