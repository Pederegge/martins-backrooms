// Veiene vennene går på toppen av jungelen: paviljongen, brua, bålet, og brua ned til kafeen. Kartet står i toppkart.js.
// Alt ligger på én lang linje, så de trenger bare å vite hvilken vei på linja det er.
import { GONG } from './storgong.js';
import { gap } from './smaatt.js';
import { seat, spot } from './sitteplass.js';
import { BELL, CAFE, DRUMS, JARS, NOOKS, RACKS } from './toppkrok.js';
import { CHIME, FIRE } from './toppkart.js';

const LINE = [[56, 30.6], [56, 50.3], [58.7, 53.4], [62.6, 59.4], [62.6, 63.5], [56, 63.8], [56, 80.4]].map(([x, z]) => ({ x, z }));
const [HALL, MID, SOUTH] = [32, 48.6, 65];
// Det man ikke går gjennom: midten og hvor bredt det er.
const THINGS = [
  { x: 56, z: 57, r: 1.55 }, { ...FIRE, r: 0.8 }, { x: GONG.x, z: GONG.z, r: 1.35 }, { ...CHIME, r: 0.3 },
  ...DRUMS.map((d) => ({ x: d.x, z: d.z, r: d.r + 0.12 })),
  ...RACKS.flatMap((r) => [-0.55, 0, 0.55].map((k) => ({ x: r.x + k, z: r.z, r: 0.22 }))),
  ...[-1.1, -0.55, 0, 0.55, 1.1].map((k) => ({ x: CAFE.x - 0.05, z: CAFE.z + k, r: 0.42 })), { x: CAFE.x + 0.6, z: CAFE.z - 0.9, r: 0.3 },
  ...JARS.map((j) => ({ x: j.x, z: j.z, r: 0.16 })), ...NOOKS.map((n) => ({ x: n.x, z: n.z, r: 0.5 })),
  ...['kiki', 'bo', 'pip', 'me'].map((n) => ({ ...seat(n), r: 0.42 })), { ...spot(0.55, 0.82), r: 0.3 },
  ...Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * 2 * Math.PI; return { x: 56 + Math.sin(a) * 6.3, z: 25.4 - Math.cos(a) * 4.98, r: 0.32 }; }), // søylene i paviljongen
  ...[3, 5, 7].flatMap((q) => [-2, 0, 2].map((k) => { const a = q * Math.PI / 4 + k * 0.09; return { x: 56 + Math.sin(a) * 5.65, z: 25.4 - Math.cos(a) * 4.45, r: 0.5 }; })), // og benkene
  ...[[49.7, 52.2], [51.5, 52.2], [62.4, 56], [60.8, 55.15]].map(([x, z]) => ({ x, z, r: 0.25 })), // stolpene til taubanene
];
export const LANDMARKS = { pav: { x: 56, z: 25.4 }, fire: FIRE, cafe: BELL };

export const zoneOf = ({ z }) => (z < HALL ? 'pav' : z > MID && z < SOUTH ? 'fire' : z > 79 ? 'cafe' : null);

// Hvor på linja et sted er, som et tall: 2.5 er midt mellom det tredje og det fjerde punktet.
function along({ x, z }) {
  let best = { far: Infinity, t: 0 };
  for (let i = 0; i + 1 < LINE.length; i++) {
    const [a, b] = [LINE[i], LINE[i + 1]];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const far = Math.hypot(a.x + dx * t - x, a.z + dz * t - z);
    if (far < best.far - 0.01) best = { far, t: i + t };
  }
  return best;
}

// Er kjempetreet eller åpningen til trappa mellom dem?
function clear(a, b) {
  for (let i = 1; i < 12; i++) {
    const [x, z] = [a.x + (b.x - a.x) * i / 12, a.z + (b.z - a.z) * i / 12];
    if (Math.hypot(x - 56, z - 57) < 1.8 || Math.hypot(x - FIRE.x, z - FIRE.z) < 1 || (x > 53.2 && x < 62 && z > 60.1 && z < 62.9)) return false;
  }
  return true;
}

// Det neste stedet å gå mot.
export function route(m, goal) {
  const to = next(m, goal);
  const { eye } = m;
  if (!m.rude || !eye || gap(eye, m) > 1.8) return to;
  // Forbi deg, på den siden den alt er nærmest.
  const [dx, dz] = [to.x - m.x, to.z - m.z];
  const far = Math.hypot(dx, dz) || 1;
  if ((eye.x - m.x) * dx + (eye.z - m.z) * dz < 0) return to;
  const side = (m.x - eye.x) * -dz + (m.z - eye.z) * dx >= 0 ? 1 : -1;
  return { x: eye.x + (0.85 * side * -dz + 0.5 * dx) / far, z: eye.z + (0.85 * side * dx + 0.5 * dz) / far };
}

// Bak disken på kafeen. Hjørnet mellom disken og kassen er en krok man ikke kommer rett ut av.
const behind = ({ x, z }) => x > CAFE.x + 0.1 && x < CAFE.x + 1.5 && z > CAFE.z - 1.5 && z < CAFE.z + 1.9;
const OUT = { x: CAFE.x + 1.55, z: CAFE.z - 1.95 };
// Innerst i kroken står kassen i veien for veien ut, så den går et skritt tilbake først.
const nook = ({ x, z }) => x < CAFE.x + 0.75 && z < CAFE.z - 0.4;
const BACK = { x: CAFE.x + 1.05, z: CAFE.z - 0.05 };
// Skal den til forsiden, rundes enden av disken først. Går den rett mot deg, havner den bak disken igjen og snur i ring.
const ROUND = { x: CAFE.x - 0.7, z: CAFE.z - 1.85 };
const beside = ({ x, z }) => x > CAFE.x - 0.5 && x < CAFE.x + 2.2 && z > CAFE.z - 2.6 && z <= CAFE.z - 1.5;

function next(m, goal) {
  if (behind(m) && !behind(goal)) return nook(m) ? BACK : OUT;
  if (beside(m) && goal.x < CAFE.x && goal.z > CAFE.z - 1.6) return ROUND;
  const zone = zoneOf(m);
  if (zone && zone === zoneOf(goal) && (zone !== 'fire' || clear(m, goal))) return goal;
  const [from, to] = [along(m), along(goal)];
  const way = Math.sign(to.t - from.t);
  if (!way) return goal;
  if (from.far > 0.7 && zone && Math.abs(to.t - from.t) > 0.2) return LINE[way > 0 ? Math.ceil(from.t) : Math.floor(from.t)]; // inn på linja
  let i = way > 0 ? Math.floor(from.t + 0.03) + 1 : Math.ceil(from.t - 0.03) - 1;
  i = Math.min(LINE.length - 1, Math.max(0, i));
  return way > 0 ? (i > to.t ? goal : LINE[i]) : i < to.t ? goal : LINE[i];
}

// Kan den stå her? Det den selv står i, eller skal til, er ikke i veien.
export function open(x, z, from, goal = null) {
  if (x > 53.5 && x < 61.7 && z > 60.4 && z < 62.6) return false; // trappa ned
  for (const t of THINGS) if (gap(t, { x, z }) < t.r && !(from && gap(t, from) < t.r) && !(goal && gap(t, goal) < t.r)) return false;
  return true;
}
