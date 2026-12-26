// Over tretoppene: et eget sted høyt over jungelen, med taubruer fra krone til krone og utsikt over hele landet.
// Hit kommer man for å være. Sola går opp og ned, og om natten er det stjerner og nordlys. Slå på klokkespillet, så går tiden fortere.
// Himmelen og landskapet er i kronehimmel.js. Faller du ned i løvet, står du igjen der du var.
import * as THREE from 'three';
import { Fires } from './bakkelys.js';
import { SHAPES } from './byggedeler.js';
import { Shade, leafy, rich, trunk } from './dagslys.js';
import { Bits, Parrots, butterflies, loadBeasts } from './dyr.js';
import * as look from './flater.js';
import { shared } from './flater.js';
import { Height, Secret, finish } from './hemmelig.js';
import { MIDDLE, country, crowns, farFalls, flock, heaven, lake, sky } from './kronehimmel.js';
import { MOODS, Pile, air, falling, grit, gritMany, picture, setMood } from './ruinlys.js';
import { rollB as roll } from './smaatt.js';
import { leaf } from './tretopp.js';
import { ARRIVE, Lookout } from './utsikt.js';
import { bush, planks } from './villbygg.js';
import { fireflies, heavens, night } from './villstoff.js';

const [WIDE, LONG] = [120, 120];
const FAR = 3400;
const SEA = 6;           // så høyt når trekronene rundt dekkene
const DROP = -26;        // og så langt ned går stammene

// Sola kommer opp til høyre for fjellet, står høyest bak deg, og går ned over innsjøen til venstre.
const [RISE, NOON, SET, MOON] = [[0.86, 0.1, -0.5], [0.25, 0.86, 0.42], [-0.46, 0.075, -0.88], [0.42, 0.42, -0.8]];
const mood = (name, more) => { MOODS[`krone-${name}`] = { thick: 0.0022, ...more }; return `krone-${name}`; };
const DAWN = mood('gry', { low: [0.42, 0.36, 0.44], glow: [1.35, 0.68, 0.4], high: [0.16, 0.24, 0.5], sun: [2.3, 1.2, 0.66], soft: [0.25, 0.26, 0.35], way: RISE });
const MORNING = mood('morgen', { low: [0.46, 0.55, 0.6], glow: [1.1, 0.86, 0.6], high: [0.12, 0.33, 0.7], sun: [2.7, 2.0, 1.25], soft: [0.33, 0.38, 0.42], way: [0.8, 0.5, -0.1] });
const DAY = mood('dag', { low: [0.42, 0.58, 0.68], glow: [0.95, 0.9, 0.74], high: [0.07, 0.29, 0.72], sun: [2.8, 2.35, 1.6], soft: [0.36, 0.43, 0.46], way: NOON });
const GOLD = mood('gull', { low: [0.5, 0.42, 0.38], glow: [1.45, 0.82, 0.36], high: [0.12, 0.25, 0.54], sun: [2.8, 1.6, 0.7], soft: [0.31, 0.3, 0.34], way: [-0.6, 0.34, -0.6] });
const SUNSET = mood('kveld', { low: [0.44, 0.24, 0.3], glow: [1.75, 0.6, 0.2], high: [0.14, 0.12, 0.36], sun: [2.5, 0.92, 0.32], soft: [0.26, 0.2, 0.3], way: SET });
const DUSK = mood('skumring', { low: [0.17, 0.12, 0.24], glow: [0.62, 0.24, 0.26], high: [0.03, 0.04, 0.16], sun: [0, 0, 0], soft: [0.13, 0.14, 0.25], way: [-0.46, 0.02, -0.88] });
const DARK = mood('mork', { low: [0.05, 0.075, 0.14], glow: [0.09, 0.12, 0.2], high: [0.008, 0.014, 0.05], sun: [0, 0, 0], soft: [0.09, 0.12, 0.2], way: MOON });
const NIGHT = mood('natt', { low: [0.035, 0.065, 0.11], glow: [0.08, 0.14, 0.2], high: [0.005, 0.01, 0.038], sun: [0.34, 0.48, 0.7], soft: [0.085, 0.12, 0.185], way: MOON });
const EARLY = mood('for-gry', { low: [0.17, 0.16, 0.26], glow: [0.6, 0.3, 0.26], high: [0.03, 0.05, 0.18], sun: [0, 0, 0], soft: [0.13, 0.15, 0.24], way: [0.86, 0.02, -0.5] });

// [sekunder, fra, til, natt fra og til, dis fra og til, nordlys fra og til]
const HOURS = [
  [35, DAWN, MORNING, 0, 0, 1, 0.7, 0, 0],
  [50, MORNING, DAY, 0, 0, 0.7, 0.2, 0, 0],
  [80, DAY, DAY, 0, 0, 0.2, 0.2, 0, 0],
  [45, DAY, GOLD, 0, 0, 0.2, 0.4, 0, 0],
  [45, GOLD, SUNSET, 0, 0, 0.4, 0.75, 0, 0],
  [40, SUNSET, DUSK, 0, 0.35, 0.75, 0.6, 0, 0],
  [28, DUSK, DARK, 0.35, 0.9, 0.6, 0.5, 0, 0],
  [28, DARK, NIGHT, 0.9, 1, 0.5, 0.45, 0, 0.8],
  [130, NIGHT, NIGHT, 1, 1, 0.45, 0.45, 0.8, 1],
  [22, NIGHT, DARK, 1, 0.9, 0.45, 0.7, 1, 0.2],
  [24, DARK, EARLY, 0.9, 0.35, 0.7, 1, 0.2, 0],
  [30, EARLY, DAWN, 0.35, 0, 1, 1, 0, 0],
];
const STOPS = [0, 2, 4, 8];  // gry, dag, solnedgang og natt: dit går tiden når du slår på klokkespillet
const HASTE = 16;

// Dekkene: x0, x1, z0, z1 og høyden.
export const DECKS = [
  [55, 65, 87, 97, 12],      // der du kommer
  [52, 68, 57, 73, 13.5],    // midten, med bålet og klokkespillet
  [24, 34, 60, 72, 15],      // vest
  [24, 34, 30, 42, 17.5],
  [52, 68, 27, 40, 20],      // utkikken mot innsjøen
  [86, 96, 30, 42, 17.5],
  [86, 96, 60, 72, 15],      // øst
  [57, 63, 9, 16, 26],       // reiret, øverst av alt
  [41, 49, 82, 90, 12], [27, 35, 78, 86, 12],   // den lave veien i vest, med lianer
  [71, 79, 82, 90, 12], [85, 93, 78, 86, 12],   // og i øst
];
const bridge = (x0, x1, z0, z1, h0, h1, along) => ({ x0, x1, z0, z1, h0, h1, along, solid: false });
const BRIDGES = [
  bridge(59.2, 60.8, 72.7, 87.3, 13.5, 12, 'z'),
  bridge(33.7, 52.3, 65.2, 66.8, 15, 13.5, 'x'), bridge(67.7, 86.3, 65.2, 66.8, 13.5, 15, 'x'),
  bridge(28.2, 29.8, 41.7, 60.3, 17.5, 15, 'z'), bridge(90.2, 91.8, 41.7, 60.3, 17.5, 15, 'z'),
  bridge(33.7, 52.3, 34.2, 35.8, 17.5, 20, 'x'), bridge(67.7, 86.3, 34.2, 35.8, 20, 17.5, 'x'),
  bridge(59.2, 60.8, 15.7, 27.3, 26, 20, 'z'),
  bridge(30.2, 31.8, 71.7, 78.3, 15, 12, 'z'), bridge(88.2, 89.8, 71.7, 78.3, 15, 12, 'z'),
];
const vine = (x, z, h, phase) => ({ x, y: h + 6.6, z, long: 6.45, wide: 2.8, way: [1, 0], phase });
const ROPES = [
  vine(52, 88.4, 12, 0), vine(38, 84, 12, 1), vine(68, 88.4, 12, 2), vine(82, 84, 12, 3),
  // Taubanene: fra utkikken ned til bålet, og fra reiret til hver side.
  { x: 55.4, y: 23.4, z: 40.3, long: 2.5, rail: [55.4, 17.3, 58.6] },
  { x: 63.3, y: 29.4, z: 12.4, long: 2.5, rail: [87.6, 21.2, 31.6] },
  { x: 56.7, y: 29.4, z: 12.4, long: 2.5, rail: [32.4, 21.2, 31.6] },
];
const CHIME = { x: 64.6, z: 60.4, high: 1.5 };
const FIRE = { x: 60, z: 65 };
const HOME = { x: 29, y: 47, turn: 0 };

// Kommer du rett fra starten av spillet, er portal.first sant, og da går alt av seg selv, se utsikt.js.
export function map(portal) {
  const bane = new Height({
    name: 'Above the trees', key: 'krone', wide: WIDE / 2, long: LONG / 2, kill: 5, roof: 44, open: [[4, 4, WIDE - 4, LONG - 4]], start: portal?.first ? ARRIVE : { x: 29, y: 45, turn: 0 },
    pieces: [...DECKS.map(([x0, x1, z0, z1, h]) => ({ x0, x1, z0, z1, h0: h, h1: h, along: 'x', solid: false })), ...BRIDGES],
    trunks: [], things: [{ type: 'portal', ...HOME, colour: 'gronn', to: 'jungel' }],
  });
  bane.air = 'dag';
  bane.bare = true; // ingen armbånd her heller, som i jungelen
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new Crown(quest, Boolean(portal?.first));
  return bane;
}

// --- Det man ser ---

const line = (from, to, sag) => (t) => [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * t - (k === 1 ? sag * 4 * t * (1 - t) : 0));
function rope(pile, from, to, sag, r = 0.02, parts = 6, tint = [1.4, 1.12, 0.78]) {
  const at = line(from, to, sag);
  for (let i = 0; i < parts; i++) pile.rod(at(i / parts), at((i + 1) / parts), r, tint, 5);
}

const overlaps = (p, x, z, far) => x > p.x0 - far && x < p.x1 + far && z > p.z0 - far && z < p.z1 + far;
// Er dette stykket av kanten åpent, fordi det er en bru, en liane eller en taubane der?
const opening = (x, z, h) => BRIDGES.some((b) => overlaps(b, x, z, 0.25) && Math.abs((b.along === 'x' ? (x < (b.x0 + b.x1) / 2 ? b.h0 : b.h1) : z < (b.z0 + b.z1) / 2 ? b.h0 : b.h1) - h) < 0.3)
  || ROPES.some((s) => Math.hypot(s.x - x, (s.z - z) * 1.2) < (s.rail ? 1.5 : 4) && Math.abs(s.z - z) < 1.7 && Math.abs(s.y - h - (s.rail ? 3.4 : 6.6)) < 1)
  || ROPES.some((s) => s.rail && Math.hypot(s.rail[0] - x, s.rail[2] - z) < 2.4 && Math.abs(s.rail[1] - h - 3.7) < 1);

function deckOf(n, [x0, x1, z0, z1, h], wood, bark, green) {
  const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  planks(wood, { x0, x1, z0, z1, h0: h, h1: h }, n * 23 + 5, { board: 0.4, thick: 0.11 });
  for (const s of [0.16, 0.84]) wood.box([x0 + w * s, h - 0.26, cz], [0.28, 0.3, d - 0.2], { tint: [0.5, 0.4, 0.3] });
  // Stammen står litt til siden, så midten er fri, og armene bærer dekket.
  const r = Math.min(1.5, 0.5 + Math.min(w, d) * 0.07);
  trunk(bark, cx, cz, r, DROP, h - 0.2, n * 11 + 3, { sides: 14 });
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bark.rod([cx + a * r * 0.6, h - 1.4 - r, cz + b * r * 0.6], [cx + a * w * 0.43, h - 0.3, cz + b * d * 0.43], 0.1 + r * 0.08, [0.95, 0.88, 0.78], 7);
  // Rekkverk av tau mellom stolper, bortsett fra der man skal ut.
  const post = (x, z) => { bark.rod([x, h - 0.35, z], [x, h + 0.86, z], 0.055, [1, 0.86, 0.68], 7); bark.add(new THREE.SphereGeometry(0.075, 7, 5), new THREE.Matrix4().makeTranslation(x, h + 0.87, z), [1.3, 1.1, 0.82], 0.3); };
  for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) {
    const many = Math.round(Math.hypot(bx - ax, bz - az) / 1.45);
    const at = (t) => [ax + (bx - ax) * t + Math.sign(cx - ax - (bx - ax) * t) * 0.12, az + (bz - az) * t + Math.sign(cz - az - (bz - az) * t) * 0.12];
    for (let i = 0; i < many; i++) {
      const [p, q, m] = [at(i / many), at((i + 1) / many), at((i + 0.5) / many)];
      if ([p, q, m].some(([x, z]) => opening(x, z, h))) continue;
      post(...p);
      post(...q);
      for (const y of [0.42, 0.78]) rope(wood, [p[0], h + y, p[1]], [q[0], h + y, q[1]], 0.09, 0.02, 4);
      // Blomster og løv langs kanten, og ranker som henger ned utenfor.
      const out = [Math.sign(m[0] - cx) * (ax === bx ? 1 : 0), Math.sign(m[1] - cz) * (az === bz ? 1 : 0)];
      for (let k = 0; k < 3; k++) {
        const t = (i + roll(n * 9 + i * 3 + k)) / many;
        const [x, z] = at(t);
        const kind = roll(n + i * 5 + k * 7);
        leaf(green, kind > 0.6 ? 'flower' : 'fern', [x + out[0] * 0.16, h - 0.04, z + out[1] * 0.16], [out[0] * 0.5 + 0.7 * (roll(i + k) - 0.5), 1, out[1] * 0.5 + 0.7 * (roll(i * 3 + k) - 0.5)], 0.42 + 0.3 * roll(i * 7 + k), kind > 0.6 ? [1.25, 1.1, 1] : [0.95, 1.1, 0.6]);
      }
      if (i % 2) leaf(green, 'vine', [m[0] + out[0] * 0.2, h - 0.05, m[1] + out[1] * 0.2], [out[0] * 0.1, -1, out[1] * 0.1], 1.6 + 2 * roll(n * 3 + i), [0.85, 1, 0.5], out[0] ? Math.PI / 2 : 0);
    }
  }
  for (let i = 0; i < 9 + w * 0.6; i++) {
    const a = (i / (9 + w * 0.6)) * 6.28 + n;
    bush(green, [cx + Math.cos(a) * w * 0.5, h - 1.5 - 1.6 * roll(n * 3 + i), cz + Math.sin(a) * d * 0.5], 1.7, 9, n * 50 + i * 9, 0.9, [0.95, 1.08, 0.5]);
  }
}

// Bruene henger litt, med tau å holde i på hver side.
function bridges(wood) {
  for (const [n, b] of BRIDGES.entries()) {
    planks(wood, b, n * 17 + 80, { board: 0.36, thick: 0.07 });
    for (const s of [0, 1]) {
      const a = b.along === 'x' ? [b.x0, b.h0, s ? b.z1 : b.z0] : [s ? b.x1 : b.x0, b.h0, b.z0];
      const c = b.along === 'x' ? [b.x1, b.h1, s ? b.z1 : b.z0] : [s ? b.x1 : b.x0, b.h1, b.z1];
      const long = Math.hypot(c[0] - a[0], c[2] - a[2]);
      const lift = (y) => [[a[0], a[1] + y, a[2]], [c[0], c[1] + y, c[2]]];
      rope(wood, ...lift(0.84), 0.16, 0.026, 10);
      rope(wood, ...lift(0.44), 0.1, 0.017, 8);
      const many = Math.round(long / 1.3);
      for (let i = 0; i <= many; i++) { const t = i / many; const p = a.map((k, j) => k + (c[j] - k) * t); wood.rod([p[0], p[1] - 0.06, p[2]], [p[0], p[1] + 0.85 - 0.64 * t * (1 - t), p[2]], i % many ? 0.013 : 0.065, [1.15, 0.94, 0.68], 5); }
    }
  }
}

// Det lianene og taubanene henger i: et tre ved siden av med en grein ut over, og stolper med en kabel.
function hangers(bark, green) {
  for (const [n, s] of ROPES.entries()) {
    if (s.rail) {
      const [ex, ey, ez] = s.rail;
      const way = new THREE.Vector3(ex - s.x, 0, ez - s.z).normalize();
      const ends = [[s.x - way.x * 2.2, s.y + 0.45, s.z - way.z * 2.2], [ex + way.x * 1.6, ey - 0.15, ez + way.z * 1.6]];
      bark.rod(...ends, 0.034, [0.8, 0.75, 0.6], 5);
      for (const [x, y, z] of ends) for (const k of [-1, 1]) bark.rod([x + way.z * 0.9 * k, y - 3.9, z - way.x * 0.9 * k], [x - way.z * 0.1 * k, y + 0.35, z + way.x * 0.1 * k], 0.085, [1, 0.88, 0.7], 7);
      continue;
    }
    const z = s.z + 4.6;
    trunk(bark, s.x, z, 0.62, DROP, s.y + 1.6, 300 + n, { sides: 11 });
    const at = [[s.x, s.y - 1.4, z], [s.x, s.y + 0.4, z - 2], [s.x, s.y + 0.55, z - 3.8], [s.x, s.y + 0.1, z - 5.6]];
    for (let i = 0; i < 3; i++) bark.rod(at[i], at[i + 1], 0.24 - i * 0.05, [0.98, 0.9, 0.78], 8);
    for (let i = 0; i < 6; i++) bush(green, [s.x + 2.2 * (roll(n + i) - 0.5), s.y + 1.1 + roll(n * 3 + i), z - i * 1.05], 1.9, 11, n * 70 + i * 13, 1, [0.95, 1.1, 0.5]);
  }
}

// Kronene rundt: tett i tett under dekkene, og videre utover til landskapet tar over.
function forest() {
  const near = [];
  const far = [];
  const hues = [[0.13, 0.22, 0.05], [0.18, 0.25, 0.05], [0.09, 0.2, 0.07], [0.22, 0.24, 0.05], [0.1, 0.18, 0.04]];
  const [gold, bloom] = [[0.42, 0.27, 0.05], [0.5, 0.2, 0.22]];
  for (let i = 0; i < 1250; i++) {
    const r = 6 + 205 * Math.sqrt((i + 0.5) / 1250);
    const a = i * 2.39996;
    const [x, z] = [MIDDLE.x + Math.sin(a) * r + 2 * (roll(i) - 0.5), MIDDLE.z - Math.cos(a) * r + 2 * (roll(i * 3) - 0.5)];
    const out = Math.max(0, r - 60);
    const size = 4.4 + 2.6 * roll(i * 5 + 1) + out * 0.012;
    // Kronene følger bakken nedover fra høyden vi står på.
    const y = SEA - 5.2 + 2.6 * roll(i * 7 + 2) - 21 * THREE.MathUtils.smoothstep(r, 78, 225) + 1.5 * Math.sin(x * 0.07) * Math.cos(z * 0.06);
    const pick = roll(i * 11 + 4);
    const tint = pick > 0.965 ? bloom : pick > 0.93 ? gold : hues[Math.floor(pick * 5.3) % 5];
    (r < 78 ? near : far).push({ x, y, z, r: size, tint, seed: roll(i * 13) });
  }
  // Noen få høye trær stikker opp over de andre.
  for (const [x, z, y, r] of [[12, 50, 10, 6], [44, 48, 8, 4.5], [76, 50, 8.5, 5], [108, 54, 10, 6], [44, 14, 13, 5.5], [78, 12, 12, 5.5], [10, 88, 8, 6], [110, 92, 8, 6], [60, 111, 7, 6], [44, 104, 6.5, 5], [77, 104, 6.5, 5]]) near.push({ x, y, z, r, tint: hues[Math.floor(x + z) % 5], seed: roll(x + z) });
  return { near, far };
}

async function build(bane, renderer) {
  const [leaves, barkMap, plank, beasts] = await Promise.all([picture('jungel-blader', { repeat: false, renderer }), picture('bark', { renderer, along: 4 }), picture('hus-gulv', { renderer, along: 4 }), loadBeasts()]);
  const group = new THREE.Group();
  const mats = { bark: rich(grit(barkMap, { pale: 0.25, bright: 3.4, side: THREE.FrontSide }), { relief: 0.05, moss: 0.4, worn: 0.35 }), wood: rich(grit(plank, { pale: 0.5, bright: 2.5 }), { relief: 0.022, moss: 0.12, worn: 0.3 }), leaf: leafy(leaves, { bright: 1.7 }) };
  const [bark, wood, green] = [new Pile(), new Pile(), new Pile()];
  for (const [n, d] of DECKS.entries()) deckOf(n, d, wood, bark, green);
  bridges(wood);
  hangers(bark, green);
  const { near, far } = forest();
  // De nærmeste kronene har ekte løv ytterst, så kanten ikke er glatt.
  for (const [i, c] of near.entries()) {
    const c0 = c.tint.map((v, k) => v * [5.2, 4.6, 7][k]);
    for (let k = 0; k < 9; k++) {
      const [a, up] = [k * 2.4 + i, 0.25 + 0.7 * roll(i * 3 + k)];
      const out = c.r * Math.sqrt(1 - up * up) * 0.95;
      bush(green, [c.x + Math.cos(a) * out, c.y + c.r * 0.74 * up, c.z + Math.sin(a) * out], 1.9, 4, i * 31 + k * 7, 0.95, c0);
    }
  }
  camp(wood, bark, green);
  // Lykter på dekkene. De lyser når det mørkner.
  const lamps = DECKS.flatMap(([x0, x1, z0, z1, h], n) => (n === 0 || n === 7 ? [[x0 + 0.5, h, z0 + 0.6, 0]] : [[x0 + 0.5, h, z1 - 0.6, 0], [x1 - 0.5, h, z0 + 0.6, 2]]));
  const lit = lamps.map(([x, y, z, d]) => {
    const p = new Pile();
    SHAPES.lykt(p);
    const a = (d * Math.PI) / 2;
    wood.add(p.geometry(), new THREE.Matrix4().makeRotationY(a).scale(new THREE.Vector3(1.25, 1.25, 1.25)).setPosition(x, y, z), [1, 1, 1]);
    return [x + Math.cos(a) * 0.375, y + 1.225, z - Math.sin(a) * 0.375];
  });
  const meshes = [bark.mesh(mats.bark), wood.mesh(mats.wood), green.mesh(mats.leaf)];
  const flies = fireflies(110, 30);
  flies.material.vertexShader = flies.material.vertexShader.replace('0.3 + 3.2 * seed.y * seed.y', '-3.0 + 7.5 * seed.y');
  const stars = heavens(MOON, 1300);
  const pollen = falling(140, { speed: 0.1, wide: 18, size: 0.022, tint: [1, 0.92, 0.7], alpha: 0.75, wind: [1.1, 0.3] });
  const flutter = butterflies(DECKS.filter((_, i) => i !== 7).map(([x0, , z0, z1, h], n) => [x0 + 0.8, h, z0 + (z1 - z0) * roll(n + 3)]), 3);
  const birds = new Parrots(beasts, DECKS.flatMap(([x0, x1, z0, z1, h]) => [[x0 + 0.12, h + 0.93, z0 + 0.12], [x1 - 0.12, h + 0.93, z1 - 0.12]]), 8);
  group.add(country(), lake(), farFalls(), crowns(near, 3), crowns(far, 1), ...meshes, birds.group, flutter, flock(), flies, pollen, heaven(), stars);
  const shade = new Shade(renderer, [{ geometry: meshes[0].geometry }, { geometry: meshes[1].geometry }, { geometry: meshes[2].geometry, map: leaves }], new THREE.Vector3(60, 14, 54), NOON, 62);

  const knot = new THREE.IcosahedronGeometry(0.085, 1);
  knot.setAttribute('tint', new THREE.Float32BufferAttribute(new Float32Array(knot.attributes.position.count * 3).fill(0.9), 3));
  const bits = new Bits([[0.14, 0.3, 0.05], [0.24, 0.36, 0.06], [0.8, 0.4, 0.5]], { size: 0.055 });
  group.add(bits.mesh);
  bane.shed = (at, many, wide) => bits.burst(at, many, 0.7, wide);
  const grabbed = (at, sling, hard) => {
    bits.burst(at, 7, 0.8);
    bits.burst({ x: bane.game.head.x, y: Math.min(sling.top.y, bane.game.head.y + 2.2), z: bane.game.head.z }, 9 + Math.round(6 * hard), 0.7, 1);
    bane.game.sound?.from('blader', at.toArray(), { level: 0.7, rate: 0.9 + 0.2 * Math.random(), reach: 2 });
  };
  bane.vines = { grabbed, rope: grit(barkMap, { pale: 0.1, bright: 4.6 }), grip: { geometry: knot, material: gritMany(barkMap, { pale: 0.1, bright: 4.6 }) } };
  Object.assign(bane, { scenery: { mats, lit, flies, stars, pollen, flutter, birds, shade } });
  const world = await finish(bane, renderer, group, { mood: MORNING, fog: [0.45, 0.5, 0.52], sky: false, dispose: () => shade.dispose(), update: (delta) => { if (bane.game && !night.value) birds.update(delta, bane.game); } });
  const { use } = world;
  world.use = () => { use.call(world); shade.use(); bane.relight?.(); };
  return world;
}

// Det som gjør det til et sted å være: bålet med stokker rundt, hengekøyer, flagg, og en kikkert øverst.
function camp(wood, bark, green) {
  const h = DECKS[1][4];
  for (let i = 0; i < 13; i++) { const a = (i / 13) * 6.28; bark.add(new THREE.DodecahedronGeometry(0.17 + 0.05 * roll(i), 0), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i, i * 2, i)).setPosition(FIRE.x + Math.cos(a) * 0.72, h + 0.08, FIRE.z + Math.sin(a) * 0.72), [0.7, 0.7, 0.72], 0.5); }
  for (let i = 0; i < 5; i++) { const a = i * 1.26; bark.rod([FIRE.x + Math.cos(a) * 0.46, h + 0.04, FIRE.z + Math.sin(a) * 0.46], [FIRE.x - Math.cos(a) * 0.06, h + 0.36, FIRE.z - Math.sin(a) * 0.06], 0.055, [0.45, 0.36, 0.28], 7); }
  for (const a of [0.5, 2.1, 3.7, 5.2]) {
    const [x, z] = [FIRE.x + Math.cos(a) * 2.5, FIRE.z + Math.sin(a) * 2.5];
    const [dx, dz] = [-Math.sin(a) * 0.75, Math.cos(a) * 0.75];
    bark.tube([x - dx, h + 0.2, z - dz], [x + dx, h + 0.2, z + dz], 0.21, [1.1, 0.98, 0.8], 12);
  }
  // Hengekøyer mellom to stolper.
  for (const [x, z, y, turn] of [[54, 69.6, h, 0], [27.4, 38, 17.5, 1], [92.8, 38, 17.5, 1], [65.4, 30, 20, 1]]) {
    const [ux, uz] = turn ? [0, 1] : [1, 0];
    const long = 1.6;
    for (const s of [-1, 1]) bark.rod([x + ux * long * s * 1.1, y - 0.1, z + uz * long * s * 1.1], [x + ux * long * s * 1.2, y + 1.7, z + uz * long * s * 1.2], 0.075, [1, 0.88, 0.7], 8);
    const at = (t, s) => [x + ux * long * (t * 2 - 1) * 1.1 + uz * s * 0.42 * Math.sin(Math.PI * t), y + 1.4 - 0.95 * Math.sin(Math.PI * t) ** 0.8 + 0.17 * s * s, z + uz * long * (t * 2 - 1) * 1.1 + ux * s * 0.42 * Math.sin(Math.PI * t)];
    for (let i = 0; i < 12; i++) for (let k = -2; k < 2; k++) {
      const c = i % 4 < 2 ? [2.1, 0.75, 0.35] : [2.3, 1.75, 0.95];
      wood.quad(at(i / 12, k / 2), at((i + 1) / 12, k / 2), at((i + 1) / 12, (k + 1) / 2), at(i / 12, (k + 1) / 2), c);
    }
  }
  // Flagg i tau over dekkene.
  const flags = (from, to, sag, seed) => {
    const at = line(from, to, sag);
    rope(wood, from, to, sag, 0.013, 12);
    const many = Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / 0.6);
    for (let i = 1; i < many; i++) {
      const [p, q, m] = [at((i - 0.32) / many), at((i + 0.32) / many), at(i / many)];
      const c = [[2.4, 0.6, 0.35], [2.5, 1.7, 0.4], [0.5, 1.3, 1.6], [2.2, 2, 1.7], [0.8, 1.6, 0.6]][Math.floor(roll(seed + i) * 5)];
      const low = [m[0], m[1] - 0.34, m[2]];
      wood.quad(p, q, low, low, c, null, 0.02);
      wood.quad(q, p, low, low, c, null, 0.02);
    }
  };
  for (const [x, z, y] of [[52.3, 57.3, h], [67.7, 57.3, h], [52.3, 72.7, h], [67.7, 72.7, h], [52.3, 27.3, 20], [67.7, 27.3, 20], [52.3, 39.7, 20], [67.7, 39.7, 20]]) bark.rod([x, y - 0.3, z], [x, y + 3.7, z], 0.07, [1, 0.88, 0.7], 8);
  flags([52.3, h + 3.6, 57.3], [67.7, h + 3.6, 57.3], 0.9, 1);
  flags([52.3, h + 3.6, 72.7], [67.7, h + 3.6, 72.7], 0.9, 30);
  flags([52.3, 23.6, 39.7], [67.7, 23.6, 39.7], 0.9, 60);
  // Kikkerten i reiret, og en krans av greiner rundt det.
  const [nx, nz, ny] = [60, 10.6, 26];
  for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.5; bark.rod([nx + Math.cos(a) * 0.36, ny, nz + Math.sin(a) * 0.36], [nx, ny + 0.72, nz], 0.028, [1.1, 0.95, 0.7], 6); }
  wood.tube([nx + 0.04, ny + 0.74, nz + 0.4], [nx - 0.03, ny + 0.86, nz - 0.4], 0.062, [2.2, 1.5, 0.5], 12, 0.088);
  for (let i = 0; i < 70; i++) { const a = roll(i) * 6.28; const e = 3.5 + 0.35 * roll(i * 3); const p = (b, y) => [60 + Math.cos(b) * e * 0.95, y, 12.5 + Math.sin(b) * e * 1.05]; if (Math.sin(a) > 0.72 || Math.abs(Math.cos(a)) > 0.93) continue; bark.rod(p(a, ny - 0.42 + 0.4 * roll(i * 5)), p(a + 0.45, ny - 0.4 + 0.45 * roll(i * 7)), 0.03, [1.05, 0.9, 0.68], 4); }
  for (const [n, [x, y, z]] of [[62, 26, 14.6], [54.6, 20, 29], [66, h, 70.6], [26, 15, 62]].entries()) for (let i = 0; i < 26; i++) { const a = roll(i * 1.7 + n) * 6.28; const e = 0.4 + 0.3 * roll(i * 3 + n); leaf(green, i % 5 ? 'fern' : 'flower', [x + Math.cos(a) * e, y + 0.04 + 0.1 * roll(i), z + Math.sin(a) * e], [-Math.sin(a) + 0.4 * (roll(i * 5) - 0.5), 0.3 * roll(i * 7), Math.cos(a)], 0.6, [1.05, 1, 0.55], Math.PI / 2 + roll(i) * 0.8); }
}

// --- Det som skjer der ---

let clock = { step: 0, time: 12 }; // du kommer mens sola er på vei opp, og tiden huskes når du går ut og inn

class Crown extends Secret {
  constructor(quest, first = false) {
    const { bane } = quest;
    super(quest, { hello: '', nuggets: [], slings: { list: ROPES, ...bane.vines } });
    this.hello = 'Above the trees!\nHit the chimes to change the sky.';
    const { game } = this;
    game.camera.far = FAR;
    game.camera.updateProjectionMatrix();
    this.ring = 0;
    this.chime = this.chimes();
    this.group.add(this.chime);
    this.fires = new Fires(this.group, [{ at: [FIRE.x, DECKS[1][4] + 0.1, FIRE.z], flame: 0.85, reach: 11, tint: [3, 1.3, 0.4] }, ...bane.scenery.lit.map((at) => ({ at, tint: [2.2, 1.2, 0.48], reach: 8 }))]);
    bane.relight = () => { this.shaded = null; this.light(); };
    this.light();
    if (first) { this.hello = ''; this.first = new Lookout(this); }
  }

  get mood() { return this.first?.mood ?? { tension: 0.1, heat: 0.6, hunted: false }; }

  get lines() { return ['Above', 'the trees']; }

  // Klokkespillet: rør av bambus som henger i en ring, og en stein som slår mot dem.
  chimes() {
    const group = new THREE.Group();
    const y = DECKS[1][4];
    const { mats } = this.bane.scenery;
    const p = new Pile();
    for (const s of [-1, 1]) p.tube([s * 0.8, -0.2, 0], [s * 0.7, 2.35, 0], 0.06, [1, 0.88, 0.7], 10);
    p.tube([-1, 2.28, 0], [1, 2.28, 0], 0.065, [1.05, 0.9, 0.7], 10);
    group.add(p.mesh(mats.bark));
    this.pipes = [];
    for (let i = 0; i < 6; i++) {
      const q = new Pile();
      const long = 1.12 - i * 0.12;
      q.rod([0, 0, 0], [0, -0.26, 0], 0.007, [1.6, 1.4, 1], 4);
      q.tube([0, -0.26 - long, 0], [0, -0.26, 0], 0.042, [2.4, 1.75, 0.75], 12);
      for (const k of [0.1, 0.9]) q.rod([0, -0.26 - long * k, 0], [0, -0.29 - long * k, 0], 0.046, [1.2, 0.8, 0.35], 10);
      const mesh = q.mesh(look.prop('#e0a347', { glow: 0.12, light: [0.8, 0.66, 0.4], shine: 1.6 }));
      mesh.position.set((i - 2.5) * 0.2, 2.24, 0);
      group.add(mesh);
      this.pipes.push(mesh);
    }
    group.position.set(CHIME.x, y, CHIME.z);
    group.rotation.y = -0.75;
    return group;
  }

  get near() { const { head } = this.game; return Math.hypot(head.x - CHIME.x, head.z - CHIME.z) < 2.2 && Math.abs(head.y - DECKS[1][4] - 1) < 1.6; }

  pressSwing() { return Boolean(this.first?.press()); }

  pressUse() { if (this.first) this.first.press(); else if (this.near) this.strike(); }

  // Tiden løper til neste vakre stund på dagen.
  strike(hard = 0.7) {
    if (this.ring > 1.6) return;
    this.ring = 3;
    const { game } = this;
    this.tones = [1.5, 1.88, 2.24, 2.98].map((rate, i) => ({ rate, at: this.time + i * 0.13, level: 0.28 + 0.2 * hard }));
    game.shudder?.(0.5, 200);
    this.goal = STOPS[(STOPS.findIndex((s) => s > clock.step) + STOPS.length) % STOPS.length];
    if (!STOPS.some((s) => s > clock.step)) this.goal = STOPS[0];
  }

  // Rett til en tid på døgnet, som i villnatt.js.
  jump(step, time = 0) { clock = { step, time }; this.goal = undefined; this.shaded = null; this.light(); }

  light() {
    const [seconds, a, b, n0, n1, m0, m1, a0, a1] = HOURS[clock.step];
    const t = clock.time / seconds;
    const part = t * t * (3 - 2 * t);
    setMood(a, b, part);
    night.value = n0 + (n1 - n0) * part;
    sky.uMist.value = m0 + (m1 - m0) * part;
    sky.uAurora.value = a0 + (a1 - a0) * part;
    const { uLow, uGlowing, uWay, uSunny } = air;
    shared.uFogColour.value.setRGB(...uLow.value.clone().lerp(uGlowing.value, 0.25).toArray(), THREE.LinearSRGBColorSpace);
    // Skyggene følger sola, i små hopp.
    const { shade, pollen, flutter, birds, flies, stars } = this.bane.scenery;
    if (uSunny.value.x > 0.05 && (!this.shaded || this.shaded.dot(uWay.value) < 0.9995)) {
      this.shaded = uWay.value.clone();
      shade.camera.position.set(60, 14, 54).addScaledVector(this.shaded, 95);
      shade.camera.lookAt(60, 14, 54);
      shade.camera.updateMatrixWorld(true);
      shade.drawn = false;
      shade.use();
    }
    for (const m of [pollen, flutter, birds.group]) m.visible = night.value < 0.6;
    for (const m of [flies, stars]) m.visible = night.value > 0.01;
    this.bane.air = night.value > 0.5 ? 'jungelnatt' : 'dag';
  }

  update(delta) {
    super.update(delta);
    const { game } = this;
    this.first?.update(delta);
    const before = clock.step;
    clock.time += delta * (this.goal === undefined ? 1 : HASTE);
    while (clock.time >= HOURS[clock.step][0]) {
      clock.time -= HOURS[clock.step][0];
      clock.step = (clock.step + 1) % HOURS.length;
      if (clock.step === this.goal) { this.goal = undefined; clock.time = 0; }
    }
    // Er det dag eller natt, står lyset stille.
    const still = HOURS[clock.step][1] === HOURS[clock.step][2] && before === clock.step && HOURS[clock.step][7] === HOURS[clock.step][8];
    if (!still) this.light();
    this.wait = (this.wait ?? 0) - delta;
    if (this.wait < 0 && !still) { this.wait = 0.5; if (game.me) game.me.figure.samples = null; }
    const { flies } = this.bane.scenery;
    flies.material.uniforms.uLow.value = this.stood ?? flies.material.uniforms.uLow.value;
    for (const f of this.fires.fires) f.level = f.flame ? 0.7 + 0.3 * night.value : 0.15 + 0.85 * night.value;
    this.fires.update(this.time, game.head);
    this.fires.listen(game.sound, game.head);
    this.sway(delta);
  }

  sway(delta) {
    const { game } = this;
    this.ring = Math.max(0, this.ring - delta);
    while (this.tones?.length && this.tones[0].at <= this.time) { const { rate, level } = this.tones.shift(); game.sound?.from('metall', [CHIME.x, DECKS[1][4] + CHIME.high, CHIME.z], { level, rate, reach: 9 }); }
    this.pipes.forEach((m, i) => { m.rotation.x = 0.02 * Math.sin(this.time * 0.9 + i) + 0.3 * (this.ring / 3) ** 1.6 * Math.sin(this.ring * 9 + i * 1.3); m.rotation.z = 0.02 * Math.sin(this.time * 0.7 + i * 2); });
    if (!game.inVR || !this.near || this.first) { this.last = null; return; }
    const at = new THREE.Vector3(CHIME.x, DECKS[1][4] + CHIME.high, CHIME.z);
    this.last ??= {};
    for (const [side, hand] of Object.entries(game.hands())) {
      if (!hand) continue;
      const was = this.last[side];
      const speed = was ? hand.position.distanceTo(was) / Math.max(delta, 0.001) : 0;
      this.last[side] = hand.position.clone();
      if (hand.position.distanceTo(at) < 0.62 && speed > 0.8) this.strike(Math.min(1, speed / 4));
    }
  }

  // Løvet tar imot deg.
  fall() {
    const { game } = this;
    if (game.trip) return;
    this.bane.shed?.({ x: game.head.x, y: game.head.y, z: game.head.z }, 26, 1.2);
    game.sound?.from('blader', game.head.toArray(), { level: 1.2, rate: 0.7, reach: 4 });
    super.fall();
  }

  leave() {
    if (this.first) { this.first.leave(); clock = { step: 0, time: 12 }; }
    this.bane.relight = null;
    night.value = 0;
    sky.uAurora.value = 0;
    this.fires.dispose();
    super.leave();
  }
}
