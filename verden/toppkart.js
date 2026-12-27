// Toppen av den store jungelen: dekkene, bruene og trappa opp fra kjempetreet. Den ligger i det samme kartet som bakken, rett over lagunen og leiren.
// Bare kartet. Utseendet er i toppbygg.js, og det som skjer der oppe, i topp.js. Alt er i meter, som i villmark.js.
import { LIFTS, SLIDES } from './lekekart.js';
import { TOWER } from './villferd.js';

export const RISE = 29;      // her inne i løvet bytter bildet mellom jungelen under og toppen over
export const FOOT = TOWER.high; // høyden trappa begynner på
const HIGH = 33.5;           // midtdekket

// Dekkene: x0, x1, z0, z1 og høyden.
export const DECKS = [
  [51, 61, 79, 89, 32],          // sør
  [48, 64, 49, 65, HIGH],        // midten, rundt kjempetreet, med bålet og klokkespillet
  [20, 30, 52, 64, 35],          // vest
  [20, 30, 22, 34, 37.5],
  [48, 64, 19, 32, 40],          // paviljongen
  [82, 92, 22, 34, 37.5],
  [82, 92, 52, 64, 35],          // øst
  [83, 91, 9, 15, 42],           // reiret, øverst av alt. Det står til siden, så utsikten fra paviljongen er fri
  [37, 45, 74, 82, 32], [23, 31, 70, 78, 32],  // den lave veien i vest, med lianer
  [67, 75, 74, 82, 32], [81, 89, 70, 78, 32],  // og i øst
];
const bridge = (x0, x1, z0, z1, h0, h1, along, more = {}) => ({ x0, x1, z0, z1, h0, h1, along, solid: false, kind: 'bro', upper: true, ...more });
export const MAIN = bridge(55, 57, 31.7, 49.3, 40, HIGH, 'z', { main: true });
export const BRIDGES = [
  MAIN,
  bridge(55.2, 56.8, 64.7, 79.3, HIGH, 32, 'z'),
  bridge(29.7, 48.3, 57.2, 58.8, 35, HIGH, 'x'), bridge(63.7, 82.3, 57.2, 58.8, HIGH, 35, 'x'),
  bridge(24.2, 25.8, 33.7, 52.3, 37.5, 35, 'z'), bridge(86.2, 87.8, 33.7, 52.3, 37.5, 35, 'z'),
  bridge(29.7, 48.3, 25.2, 26.8, 37.5, 40, 'x'), bridge(63.7, 82.3, 22.2, 23.8, 40, 37.5, 'x'),
  bridge(86.2, 87.8, 14.7, 22.3, 42, 37.5, 'z'),
  bridge(26.2, 27.8, 63.7, 70.3, 35, 32, 'z'), bridge(84.2, 85.8, 63.7, 70.3, 35, 32, 'z'),
];
// Planken man stuper fra. Rett under enden er det et hull i løvet, og langt der nede er lagunen.
export const PLANK = { x0: 63.8, x1: 70, z0: 28.2, z1: 30, h0: 40, h1: 40, along: 'x', solid: false, kind: 'dekk', upper: true };
export const WELL = { x: 73.5, z: 29.6, r: 5.4 };

// Trappa går én gang rundt stammen, fra utkikken og opp gjennom løvet til midtdekket. Hjørnene er flate.
const [W, E, N, S, WIDE] = [52.2, 61.4, 53.2, 62.3, 1.6];
const LAP = (HIGH - FOOT) / 4;
const [A, B, C] = [FOOT + LAP, FOOT + 2 * LAP, FOOT + 3 * LAP];
const flat = (x0, x1, z0, z1, h) => ({ x0, x1, z0, z1, h0: h, h1: h, along: 'x', solid: false, kind: 'trapp', upper: true, landing: true });
const stair = (...a) => ({ ...bridge(...a), kind: 'trapp' });
export const STAIRS = [
  stair(W, W + WIDE, N + WIDE, S - WIDE, A, FOOT, 'z'), flat(W, W + WIDE, N, N + WIDE, A),
  stair(W + WIDE, E - WIDE, N, N + WIDE, A, B, 'x'), flat(E - WIDE, E, N, N + WIDE, B),
  stair(E - WIDE, E, N + WIDE, S - WIDE, B, C, 'z'), flat(E - WIDE, E, S - WIDE, S, C),
  stair(W + WIDE, E - WIDE, S - WIDE, S, HIGH, C, 'x'),
];
// Åpningen i midtdekket der trappa kommer opp.
export const HOLE = [W + WIDE, E + 0.05, S - WIDE - 0.05, S + 0.05];
const [[x0, x1, z0, z1]] = [DECKS[1]];
const floor = (a, b, c, d, h, deck) => ({ x0: a, x1: b, z0: c, z1: d, h0: h, h1: h, along: 'x', solid: false, kind: 'dekk', upper: true, deck });
export const FLOORS = DECKS.flatMap(([a, b, c, d, h], n) => (n === 1
  ? [floor(x0, x1, z0, HOLE[2], h, n), floor(x0, x1, HOLE[3], z1, h, n), floor(x0, HOLE[0], HOLE[2], HOLE[3], h, n), floor(HOLE[1], x1, HOLE[2], HOLE[3], h, n)]
  : [floor(a, b, c, d, h, n)]));
export const PIECES = [...FLOORS, ...BRIDGES, ...STAIRS, PLANK];

const vine = (x, z, h, phase) => ({ x, y: h + 6.6, z, long: 6.45, wide: 2.8, way: [1, 0], phase, upper: true });
export const ROPES = [
  vine(48, 80.4, 32, 0), vine(34, 76, 32, 1), vine(64, 80.4, 32, 2), vine(78, 76, 32, 3),
  // Taubanene: fra paviljongen ned til midten, fra reiret, over hullet i løvet og helt inn til bålet, og den lange fra reiret over skogen til dekket i øst.
  { x: 50.6, y: 43.4, z: 32.3, long: 2.5, rail: [50.6, 37.3, 50.6], upper: true },
  { x: 84.4, y: 45.4, z: 15.3, long: 2.5, rail: [62.4, 37.3, 54.2], upper: true },
  { x: 89.8, y: 45.4, z: 15.3, long: 2.5, rail: [90.4, 38.8, 53.8], upper: true },
];
export const CHIME = { x: 61.4, z: 51.6, high: 1.5 };
export const FIRE = { x: 51.6, z: 53.4 };

const overlaps = (p, x, z, far) => x > p.x0 - far && x < p.x1 + far && z > p.z0 - far && z < p.z1 + far;
const endOf = (b, x, z) => (b.along === 'x' ? (x < (b.x0 + b.x1) / 2 ? b.h0 : b.h1) : z < (b.z0 + b.z1) / 2 ? b.h0 : b.h1);
// Er dette stykket av kanten åpent, fordi det er en bru, en liane, en taubane, en rutsjebane eller planken der?
const [{ path: [CHUTE] }] = SLIDES; // toppen av rutsjebanen ned til leiren
export const opening = (x, z, h) => (Math.hypot(CHUTE.x - x, CHUTE.z - z) < 1.1 && Math.abs(CHUTE.y - h) < 0.5) || LIFTS.some((s) => s.land === h && Math.hypot(s.x - x, s.z - z) < 2) || [...BRIDGES, PLANK].some((b) => overlaps(b, x, z, 0.25) && Math.abs(endOf(b, x, z) - h) < 0.3)
  || ROPES.some((s) => Math.hypot(s.x - x, (s.z - z) * 1.2) < (s.rail ? 1.5 : 4) && Math.abs(s.z - z) < 1.7 && Math.abs(s.y - h - (s.rail ? 3.4 : 6.6)) < 1)
  || ROPES.some((s) => s.rail && Math.hypot(s.rail[0] - x, s.rail[2] - z) < 2.4 && Math.abs(s.rail[1] - h - 3.7) < 1);

// Kantene av dekket det er rekkverk på, som korte streker: [fra, til, dekket]. De åpne stykkene er tatt bort.
export function rails() {
  const out = [];
  for (const [n, [a, b, c, d, h]] of DECKS.entries()) {
    const [cx, cz] = [(a + b) / 2, (c + d) / 2];
    for (const [ax, az, bx, bz] of [[a, c, b, c], [b, c, b, d], [b, d, a, d], [a, d, a, c]]) {
      const many = Math.round(Math.hypot(bx - ax, bz - az) / 1.45);
      const at = (t) => { const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t]; return [x + Math.sign(cx - x) * 0.12, z + Math.sign(cz - z) * 0.12]; };
      for (let i = 0; i < many; i++) {
        const [p, q, m] = [at(i / many), at((i + 1) / many), at((i + 0.5) / many)];
        if (![p, q, m].some(([x, z]) => opening(x, z, h))) out.push({ p, q, m, h, n, i, many, at, side: [ax === bx ? Math.sign(m[0] - cx) : 0, az === bz ? Math.sign(m[1] - cz) : 0] });
      }
    }
  }
  return out;
}

// Rekkverkene som usynlige vegger, så man kan løpe over bruene uten å falle av. Hopper du, kommer du over.
export function guards() {
  const wall = (ax, az, bx, bz, h, up = 0) => ({ ax, az, bx, bz, lo: h - 0.4, hi: h + 0.75 + up, over: 0.3, leaf: true, guard: true });
  const out = rails().map(({ p, q, h }) => wall(...p, ...q, h));
  // Sidene av bruene og trappa stiger, så de er delt i korte biter.
  for (const b of [...BRIDGES, ...STAIRS.filter((s) => !s.landing)]) {
    const long = b.along === 'x' ? b.x1 - b.x0 : b.z1 - b.z0;
    const many = Math.max(2, Math.round(long / 1.6));
    const steep = Math.abs(b.h1 - b.h0) / many;
    for (let i = 0; i < many; i++) {
      const [s, t] = [i / many, (i + 1) / many];
      const low = b.h0 + (b.h1 - b.h0) * (b.h1 > b.h0 ? s : t);
      for (const k of [0.08, -0.08]) {
        if (b.along === 'x') { const z = k > 0 ? b.z0 + k : b.z1 + k; out.push(wall(b.x0 + long * s, z, b.x0 + long * t, z, low, steep)); }
        else { const x = k > 0 ? b.x0 + k : b.x1 + k; out.push(wall(x, b.z0 + long * s, x, b.z0 + long * t, low, steep)); }
      }
    }
  }
  const e = 0.08;
  // Hjørnene av trappa, på utsiden, og kantene av hullet den kommer opp gjennom.
  out.push(wall(W + e, N + e, W + WIDE, N + e, A), wall(W + e, N + e, W + e, N + WIDE, A), wall(E - WIDE, N + e, E - e, N + e, B), wall(E - e, N + e, E - e, N + WIDE, B), wall(E - WIDE, S - e, E - e, S - e, C), wall(E - e, S - WIDE, E - e, S - e, C));
  out.push(wall(HOLE[0] + 1.4, HOLE[2] - 0.1, HOLE[1] + 0.1, HOLE[2] - 0.1, HIGH), wall(HOLE[0] + 1.4, HOLE[3] + 0.1, HOLE[1] + 0.1, HOLE[3] + 0.1, HIGH), wall(HOLE[1] + 0.1, HOLE[2] - 0.1, HOLE[1] + 0.1, HOLE[3] + 0.1, HIGH));
  return out;
}

// Hvor høyt løvet når der oppe. Det ligger som en bakke av kroner rett under dekkene og bruene, og flater ut utover.
const POINTS = [...DECKS.map(([a, b, c, d, h]) => [(a + b) / 2, (c + d) / 2, h, Math.min(b - a, d - c) / 2]), ...BRIDGES.flatMap((b) => [0.2, 0.5, 0.8].map((t) => (b.along === 'x' ? [b.x0 + (b.x1 - b.x0) * t, (b.z0 + b.z1) / 2, b.h0 + (b.h1 - b.h0) * t, 1] : [(b.x0 + b.x1) / 2, b.z0 + (b.z1 - b.z0) * t, b.h0 + (b.h1 - b.h0) * t, 1])))];
export const MIDDLE = { x: 56, z: 50 };
export function sea(x, z) {
  const d = Math.hypot(x - MIDDLE.x, z - MIDDLE.z);
  let h = 27;
  for (const [a, b, top, r] of POINTS) h = Math.max(h, top - 1.5 - 0.3 * Math.max(0, Math.hypot(x - a, z - b) - r));
  // Mot nord ligger løvet like under blikket fra paviljongen, og skråner jevnt utover. Da når det helt opp til innsjøen, og fyller alt foran deg.
  const p = DECKS[4];
  const away = Math.hypot(Math.max(p[0] - x, 0, x - p[1]), Math.max(p[2] - z, 0, z - p[3]));
  const north = Math.min(1, Math.max(0, (24 - z) / 18));
  const far = h - 16 * Math.min(1, Math.max(0, (d - 90) / 190));
  return far + (Math.max(far, 39.3 - 0.138 * away) - far) * north;
}
