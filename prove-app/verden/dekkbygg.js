// Slik soldekket ser ut: en vinterhage i hvitt og messing med glass mot verdensrommet, dekk av tre, solstoler, juicebar, planter, kikkert og ratt.
// Alt er målt i verden. Glasset er mot minus z, baugen mot x, og døra er i enden der x er 30. Apene har øynene 75 cm over gulvet, så møblene er lave.
// Hele rommet er ett tegnekall. Sola står utenfor og flytter seg når dere svinger, og stripene fra ribbene regnes ut på gulvet, se deckFloor.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { figureUniforms, litMaterial } from '../monstre/figur.js';
import { shared } from './flater.js';
import { paint } from './formfarge.js';
import { DECK } from './plantegning.js';
import { roll } from './smaatt.js';
import { CHROME, CLOTH, EMBER, FOOD, LACQUER, PILE, PLASTIC, VINYL, WOOD, WOOD_X, WOOD_Y, WOOD_Z, block, stuffed } from './stoffer.js';
import { streaks } from './striper.js';

const { sin, cos, PI, max, min, hypot } = Math;
const V = (...a) => new THREE.Vector3(...a);
const [X0, X1] = DECK.x;
const CREAM = '#ece6d8', BRASS = '#e2b43a', TEAK = '#a8703c', DARK = '#33424e';

// Hvor alt står.
export const LOUNGERS = [[34.4, '#e4573d'], [35.9, '#2f9e94'], [38.3, '#f0b429'], [39.8, '#d9608c']].map(([x, colour]) => ({ x, z: 1.6, colour }));
export const BAR = { x: 36.3, z: 4.75, wide: 2.2, deep: 0.46, high: 0.52 };
export const STOOLS = [35.75, 36.85].map((x) => ({ x, z: 4.12, high: 0.28 }));
export const POTS = [38.85, 39.8, 40.75, 41.7, 42.65].map((x) => ({ x, z: 5.42, high: 0.3 }));
export const CANS = { x: 38.05, z: 5.45, high: 0.26 };
export const SCOPE = { x: 31.9, z: 1.75, y: 0.86, r: 0.25 };
export const WHEEL = { x: 43.15, y: 0.76, z: 2.7, r: 0.3 };
export const LEVER = { x: 43.12, z: 3.55, y: 0.56 };
export const CHAIR = { x: 42.2, z: 2.7, high: 0.26 };
export const CUPS = [35.75, 36.15, 36.55].map((x, i) => ({ x, y: BAR.high + 0.05, z: BAR.z - 0.04, taste: i }));
export const BELL = { x: 37.15, y: BAR.high + 0.02, z: BAR.z - 0.06 };
// Lampene inne: varme, mot det kalde utenfor.
const LAMPS = [[32, 3.2, 7, 1.3], [35.8, 1.62, 4.85, 1], [36.8, 1.62, 4.85, 1], [39.3, 2.5, 5.3, 1.3], [42.2, 2.5, 5.3, 1.3], [31.2, 1.7, 4.6, 0.9], [43.2, 1.1, 4.7, 0.6], [34.3, 2.5, 5.4, 0.7]];

// Buen glasset følger, fra gulvet ute til veggen bak: z og høyde.
const BOW = new THREE.CatmullRomCurve3([[0.04, 0], [-0.2, 0.32], [-0.5, 1.2], [-0.42, 2.3], [0.4, 3.3], [1.9, 4.0], [3.9, 4.22], [6.02, 3.8]].map(([z, y]) => V(0, y, z)), false, 'centripetal');
const LINE = BOW.getSpacedPoints(120);
const roofAt = (z) => LINE.reduce((best, p) => (p.y > 2 && Math.abs(p.z - z) < Math.abs(best.z - z) ? p : best), LINE[80]).y;

// Det som skal stoppe deg.
export const BLOCKS = [
  ...LOUNGERS.map(({ x }) => ({ x, z: 1.72, wide: 0.6, deep: 1.7, high: 0.3, open: true })),
  { x: BAR.x, z: BAR.z, wide: BAR.wide, deep: BAR.deep, high: BAR.high },
  { x: BAR.x, z: 5.85, wide: 2.3, deep: 0.3, high: 1.6 },
  ...STOOLS.map(({ x, z }) => ({ x, z, wide: 0.34, deep: 0.34, high: 0.28, open: true })),
  { x: 40.75, z: 5.5, wide: 4.6, deep: 0.62, high: 0.32 },
  { x: CANS.x, z: CANS.z, wide: 0.72, deep: 0.5, high: CANS.high },
  { x: SCOPE.x, z: 1.2, wide: 0.5, deep: 0.9, high: 1.3 },
  { x: WHEEL.x + 0.22, z: WHEEL.z, wide: 0.4, deep: 0.5, high: 0.8 },
  { x: LEVER.x + 0.15, z: LEVER.z, wide: 0.4, deep: 0.4, high: LEVER.y },
  { x: 37.1, z: 1.75, wide: 0.44, deep: 0.44, high: 0.32, open: true }, { x: 33.55, z: 1.75, wide: 0.44, deep: 0.44, high: 0.32, open: true },
  { x: 30.62, z: 5.4, wide: 0.7, deep: 0.7, high: 0.4 }, { x: 43.5, z: 5.45, wide: 0.6, deep: 0.6, high: 0.4 }, { x: 33.55, z: 7.55, wide: 0.6, deep: 0.6, high: 0.4 },
].map((b) => ({ turn: 0, ...b }));

// Så mye varmt lys som treffer et punkt.
function glow(x, y, z, nx, ny, nz) {
  let sum = 0;
  for (const [lx, ly, lz, power] of LAMPS) {
    const [dx, dy, dz] = [lx - x, ly - y, lz - z];
    const far = hypot(dx, dy, dz) + 1e-3;
    sum += (power * (0.3 + 0.7 * max(0, (dx * nx + dy * ny + dz * nz) / far))) / (0.35 + far * far * 0.9);
  }
  return sum;
}

// Legger varmt lys og mørke kroker i fargene. Stoffet ligger i den røde fargen og skal ikke røres, se stoffer.js.
function bake(g) {
  const { position: p, normal: n, color: c } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const kind = Math.floor(c.getX(i) / 4);
    if (kind === EMBER) continue;
    const warm = min(1.5, glow(x, y, z, n.getX(i), n.getY(i), n.getZ(i)) * 1.5);
    const deep = (0.6 + 0.4 * min(1, max(0, y) / 0.3)) * (z > 5.3 && y < 1.4 ? 0.82 : 1);
    const r = (c.getX(i) - (kind ? kind * 4 + 1 : 0)) * deep * (0.6 + warm * 0.92);
    c.setXYZ(i, min(r, 2.7) + (kind ? kind * 4 + 1 : 0), c.getY(i) * deep * (0.6 + warm * 0.52), c.getZ(i) * deep * (0.64 + warm * 0.2));
  }
  return g;
}

// En haug med former i samme tegnekall.
export class Heap {
  constructor() { this.parts = []; this.at = []; this.normal = []; this.colour = []; }

  put(g, colour, stuff, uneven = 0.06) { this.parts.push(paint(g, colour, uneven, stuff)); return this; }

  box(size, at, colour, stuff, r = 0.012, turn = [0, 0, 0]) { return this.put(block(...size, r).rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(...at), colour, stuff); }

  // En boks uten skrå kanter, til det som er langt borte.
  plain(size, at, colour, stuff, tilt = 0) { return this.put(new THREE.BoxGeometry(...size).rotateX(tilt).translate(...at), colour, stuff); }

  tube(points, r, colour, stuff, sides = 8, steps = points.length * 5) { return this.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((q) => (q.isVector3 ? q : V(...q))), false, 'centripetal'), steps, r, sides), colour, stuff, 0.03); }

  post(a, b, r0, colour, stuff, r1 = r0, sides = 12) {
    const [p, q] = [V(...a), V(...b)];
    const g = new THREE.CylinderGeometry(r1, r0, p.distanceTo(q), sides).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize())).translate(...p.add(q).multiplyScalar(0.5).toArray());
    return this.put(g, colour, stuff, 0.03);
  }

  turned(profile, at, colour, stuff, sides = 20) { return this.put(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides).translate(...at), colour, stuff, 0.05); }

  // Et blad som bøyer seg. way er hvilken vei det går, up hvor bratt det starter, og droop hvor mye det henger.
  leaf([x, y, z], way, up, long, wide, droop, colour, { steps = 7, fold = 0.28, tip = 1.4 } = {}) {
    const c = new THREE.Color(colour);
    const [dx, dz] = [sin(way), cos(way)];
    const rows = [];
    let [out, high, a] = [0, 0, up];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const w = wide * sin(PI * min(1, 0.08 + 0.92 * t) ** (1 / tip)) ** 0.8 * 0.5 + 0.002;
      const mid = V(x + dx * out, y + high, z + dz * out);
      const lift = w * fold;
      rows.push([mid.clone().add(V(-dz * w, lift, dx * w)), mid, mid.clone().add(V(dz * w, lift, -dx * w)), t]);
      out += (cos(a) * long) / steps;
      high += (sin(a) * long) / steps;
      a -= droop / steps;
    }
    const kind = FOOD * 4 + 1;
    const point = (p, n, light) => { this.at.push(p.x, p.y, p.z); this.normal.push(n.x, n.y, n.z); this.colour.push(c.r * light + kind, c.g * light, c.b * light * 0.9); };
    const [u, v, n] = [V(), V(), V()];
    for (let i = 0; i < steps; i++) for (const s of [0, 1]) {
      const [a0, a1, b0, b1] = [rows[i][s], rows[i][s + 1], rows[i + 1][s], rows[i + 1][s + 1]];
      n.crossVectors(u.subVectors(a1, a0), v.subVectors(b1, a0)).normalize();
      if (n.y < 0) n.negate();
      const light = (r, k) => (0.62 + 0.5 * rows[r][3]) * (k === 1 ? 1.3 : 0.92); // lysere midt i og ytterst
      for (const [p, r, k] of [[a0, i, s], [a1, i, s + 1], [b1, i + 1, s + 1], [a0, i, s], [b1, i + 1, s + 1], [b0, i + 1, s]]) point(p, n, light(r, k));
    }
    return this;
  }

  geometry(lit = true) {
    const parts = [...this.parts];
    if (this.at.length) {
      const g = new THREE.BufferGeometry();
      for (const [name, list] of [['position', this.at], ['normal', this.normal], ['color', this.colour]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
      parts.push(g);
    }
    const g = mergeGeometries(parts);
    return lit ? bake(g) : g;
  }
}

// --- Rommet ---

const at = (x, p) => V(x, p.y, p.z);

// Ribber, lister og veggene.
function shell(h) {
  for (let x = X0 + 0.12; x <= X1 + 0.13; x += 2) {
    h.tube(LINE.filter((_, i) => i % 6 === 0).map((p) => at(x, p)), 0.055, CREAM, PLASTIC, 7, 30);
    h.tube(LINE.filter((_, i) => i % 6 === 0).map((p) => V(x, p.y - (p.y > 3 ? 0.062 : 0), p.z + (p.y > 3 ? 0 : 0.062))), 0.014, BRASS, CHROME, 4, 30);
    for (const i of [14, 40, 66, 92]) { const p = LINE[i]; h.put(new THREE.SphereGeometry(0.075, 10, 6).translate(x, p.y, p.z), BRASS, CHROME, 0); }
  }
  for (const i of [14, 40, 66, 92]) h.post([X0, LINE[i].y, LINE[i].z], [X1 + 0.15, LINE[i].y, LINE[i].z], i === 14 ? 0.045 : 0.026, i === 14 ? BRASS : CREAM, i === 14 ? CHROME : LACQUER, undefined, 8);
  // Benken langs glasset, der gulvet slutter.
  h.box([X1 - X0 + 0.4, 0.2, 0.2], [(X0 + X1) / 2 + 0.1, 0.1, -0.12], CREAM, PLASTIC, 0.03);
  h.box([X1 - X0 + 0.4, 0.035, 0.26], [(X0 + X1) / 2 + 0.1, 0.215, -0.1], TEAK, WOOD_X, 0.012);
  h.box([X1 - X0, 0.018, 0.02], [(X0 + X1) / 2, 0.035, 0.0], '#ffb45c', EMBER, 0.004);
  // Baugen: glass i vifte.
  const bow = X1 + 0.12;
  for (const z of [0.75, 2.05, 3.35, 4.65]) { h.post([bow, 0, z], [bow, roofAt(z), z], 0.034, CREAM, PLASTIC, 0.03, 8); h.post([bow - 0.036, 0.3, z], [bow - 0.036, roofAt(z) - 0.1, z], 0.01, BRASS, CHROME, undefined, 6); }
  h.post([bow, 0.72, -0.3], [bow, 0.72, 6], 0.022, BRASS, CHROME, undefined, 8);
  h.post([bow, 2.35, -0.4], [bow, 2.35, 6], 0.024, CREAM, PLASTIC, undefined, 8);
  h.box([0.2, 0.22, 6.2], [bow + 0.02, 0.11, 2.95], CREAM, PLASTIC, 0.03);
  h.box([0.27, 0.035, 6.2], [bow - 0.01, 0.235, 2.95], TEAK, WOOD_Z, 0.012);

  // Veggen bak: tre nederst, lyse plater over, og et trau med planter på toppen.
  const back = (x0, x1, z) => {
    for (let x = x0 + 0.06; x < x1; x += 0.12) h.box([0.112, 0.94, 0.05], [x, 0.49, z - 0.02], ['#8a5c34', '#7a4a24', '#8f6238', '#6f4622'][Math.floor(x * 25) % 4], WOOD_Y, 0.01);
    h.box([x1 - x0, 0.05, 0.1], [(x0 + x1) / 2, 0.98, z - 0.04], BRASS, CHROME, 0.012);
    h.box([x1 - x0, 0.09, 0.07], [(x0 + x1) / 2, 0.045, z - 0.03], DARK, LACQUER, 0.012);
    const many = Math.round((x1 - x0) / 1.25);
    for (let i = 0; i < many; i++) {
      const w = (x1 - x0) / many;
      h.box([w - 0.03, 1.32, 0.06], [x0 + w * (i + 0.5), 1.68, z - 0.01], CREAM, PLASTIC, 0.05);
      for (const s of [-1, 1]) for (const y of [1.12, 2.24]) h.put(new THREE.SphereGeometry(0.012, 6, 4).translate(x0 + w * (i + 0.5) + s * (w / 2 - 0.09), y, z - 0.042), BRASS, CHROME, 0);
    }
    h.box([x1 - x0, 1.6, 0.05], [(x0 + x1) / 2, 3.12, z], '#dcd6c8', PLASTIC, 0.02);
    h.box([x1 - x0 + 0.1, 2.5, 0.02], [(x0 + x1) / 2, 1.25, z + 0.03], '#4a3a2c', LACQUER, 0);
    h.box([x1 - x0, 0.022, 0.03], [(x0 + x1) / 2, 2.36, z - 0.045], '#ffc27a', EMBER, 0.006);
  };
  back(34, X1 + 0.1, 6);
  back(X0 + 0.15, 34, 8);
  // Det lille rommet innenfor døra: vegg mot minus x, tak og en bjelke inn mot dekket.
  h.box([0.08, 3.8, 2], [34.02, 1.9, 7], CREAM, PLASTIC, 0.03);
  h.box([0.1, 0.12, 2], [33.97, 0.06, 7], DARK, LACQUER, 0.012);
  h.box([0.11, 0.05, 2], [33.965, 0.98, 7], BRASS, CHROME, 0.012);
  for (let z = 6.06; z < 8; z += 0.12) h.box([0.05, 0.94, 0.112], [33.975, 0.49, z], ['#8a5c34', '#7a4a24', '#8f6238'][Math.floor(z * 25) % 3], WOOD_Y, 0.01);
  h.box([4, 0.1, 2.1], [32, 3.78, 7], '#dcd6c8', PLASTIC, 0.03);
  h.box([4.1, 0.34, 0.2], [32, 3.78, 6.02], CREAM, PLASTIC, 0.05);
  h.box([4, 0.03, 0.21], [32, 3.6, 6.02], BRASS, CHROME, 0.01);
  h.post([34, 0, 6], [34, 3.7, 6], 0.09, CREAM, PLASTIC, undefined, 16);
  for (const y of [0.05, 1, 3.55]) h.post([34, y, 6], [34, y + 0.07, 6], 0.105, BRASS, CHROME, undefined, 18);
  // Endeveggen mot hallen følger buen.
  const shape = new THREE.Shape(LINE.map((p) => new THREE.Vector2(p.z, p.y)).concat(new THREE.Vector2(6.02, 0)));
  h.put(new THREE.ShapeGeometry(shape, 1).rotateY(-PI / 2).translate(X0 + 0.05, 0, 0), '#d8d2c4', PLASTIC);
  for (let z = 0.06; z < 6; z += 0.12) h.box([0.05, 0.94, 0.112], [X0 + 0.08, 0.49, z], ['#8a5c34', '#7a4a24', '#8f6238', '#6f4622'][Math.floor(z * 25) % 4], WOOD_Y, 0.01);
  h.box([0.1, 0.05, 6.1], [X0 + 0.1, 0.98, 2.97], BRASS, CHROME, 0.012);
  // Et rundt kart over reisen på endeveggen: ringer, banen og de tre stedene.
  const map = V(X0 + 0.09, 1.86, 3.2);
  h.put(new THREE.CylinderGeometry(0.72, 0.72, 0.05, 48).rotateZ(PI / 2).translate(...map), '#101d3a', LACQUER, 0);
  h.put(new THREE.TorusGeometry(0.73, 0.035, 8, 44).rotateY(PI / 2).translate(...map), BRASS, CHROME, 0);
  for (const r of [0.22, 0.4, 0.58]) h.put(new THREE.TorusGeometry(r, 0.005, 4, 40).rotateY(PI / 2).translate(map.x + 0.03, map.y, map.z), '#7fa8d8', EMBER, 0);
  for (const [r, a, size, c] of [[0, 0, 0.06, '#ffd27a'], [0.22, 0.6, 0.035, '#e8a15a'], [0.4, 2.5, 0.045, '#4a90e2'], [0.58, 4.4, 0.05, '#c98bff']]) h.put(new THREE.SphereGeometry(size, 16, 10).translate(map.x + 0.035, map.y + r * sin(a), map.z + r * cos(a)), c, EMBER, 0);
  for (let i = 0; i < 40; i++) { const [r, a] = [0.68 * Math.sqrt(roll(i)), roll(i + 0.5) * 6.28]; h.put(new THREE.OctahedronGeometry(0.004 + 0.004 * roll(i + 0.3)).translate(map.x + 0.028, map.y + r * sin(a), map.z + r * cos(a)), '#ffffff', EMBER, 0); }
}

// Skroget under glasset, og en vinge med solceller. Det er det nærmeste der ute, og gjør at resten blir langt borte.
function outside(h) {
  const hull = [[-0.2, 0.05], [-0.75, -0.2], [-1.5, -0.8], [-1.9, -2]];
  for (let i = 0; i < 3; i++) {
    const [[z0, y0], [z1, y1]] = [hull[i], hull[i + 1]];
    for (let x = X0 - 2; x < X1 + 1; x += 1) h.plain([0.97, 0.06, hypot(z1 - z0, y1 - y0)], [x + 0.5, (y0 + y1) / 2, (z0 + z1) / 2], ['#8b98a3', '#7d8b97', '#97a3ad'][(Math.floor(x) + i) % 3], LACQUER, Math.atan2(y1 - y0, z0 - z1));
  }
  for (let x = X0; x < X1; x += 2) h.put(new THREE.SphereGeometry(0.035, 6, 4).translate(x + 1, -0.02, -0.55), '#ffcf8a', EMBER, 0);
  // Nesen foran baugen.
  h.put(new THREE.ConeGeometry(1.7, 5, 20, 1).rotateZ(-PI / 2).scale(1, 0.5, 1.5).translate(X1 + 2.6, -0.75, 2.9), '#97a3ad', LACQUER);
  h.post([X1 + 4.6, -0.75, 2.9], [X1 + 6.4, -0.7, 2.9], 0.03, BRASS, CHROME, 0.008);
  h.put(new THREE.SphereGeometry(0.06, 12, 8).translate(X1 + 6.4, -0.7, 2.9), '#ff7a5c', EMBER, 0);
  // Vingen.
  const [wx, wy] = [32.6, -0.9];
  h.post([wx, wy, -1.5], [wx, wy, -13], 0.09, '#c9ced2', CHROME);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const z = -4 - i * 2.4;
    h.box([2.5, 0.05, 2.2], [wx + s * 1.42, wy, z], '#c9ced2', CHROME, 0.02, [0.12, 0, 0]);
    for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) h.plain([0.46, 0.02, 0.49], [wx + s * 1.42 - 0.97 + a * 0.485, wy + 0.035 - (b - 1.5) * 0.52 * 0.12, z - 0.78 + b * 0.52], (a + b) % 2 ? '#16306e' : '#1c3d86', PLASTIC, 0.12);
  }
}

// --- Tingene ---

function loungers(h) {
  for (const { x, z, colour } of LOUNGERS) {
    for (const s of [-1, 1]) {
      h.box([0.045, 0.06, 1.3], [x + s * 0.27, 0.17, z - 0.2], TEAK, WOOD_Z);
      for (const d of [-0.76, 0.36]) h.box([0.05, 0.17, 0.05], [x + s * 0.27, 0.085, z + d], TEAK, WOOD_Y);
      h.box([0.045, 0.6, 0.045], [x + s * 0.27, 0.41, z + 0.68], TEAK, WOOD_Y, 0.01, [0.72, 0, 0]);
      h.box([0.06, 0.03, 0.5], [x + s * 0.3, 0.36, z + 0.18], TEAK, WOOD_Z, 0.012); // armlenet
      h.box([0.035, 0.19, 0.035], [x + s * 0.3, 0.26, z + 0.0], TEAK, WOOD_Y);
    }
    // Puta er i striper, og den er bøyd der ryggen begynner.
    for (let i = 0; i < 11; i++) h.box([0.5, 0.06, 0.112], [x, 0.225 + (i === 10 ? 0.008 : 0), z - 0.79 + i * 0.111], i % 2 ? CREAM : colour, CLOTH, 0.022);
    for (let i = 0; i < 6; i++) h.box([0.5, 0.112, 0.06], [x, 0.285 + i * 0.083, z + 0.475 + i * 0.073], i % 2 ? colour : CREAM, CLOTH, 0.022, [0.72, 0, 0]);
    h.put(new THREE.CapsuleGeometry(0.055, 0.32, 6, 14).rotateZ(PI / 2).translate(x, 0.72, z + 0.79), colour, CLOTH);
    // Håndkleet henger over fotenden på annenhver.
    if (x > 35.5 && x < 39) h.box([0.4, 0.02, 0.34], [x + 0.03, 0.268, z - 0.62], '#f7f1e3', PILE, 0.008, [0, 0.12, 0]).box([0.4, 0.17, 0.02], [x + 0.05, 0.19, z - 0.8], '#f7f1e3', PILE, 0.008, [0, 0.12, 0]);
  }
  // Små bord med noe på.
  for (const x of [33.55, 37.1]) {
    h.turned([[0.001, 0.3], [0.2, 0.3], [0.215, 0.315], [0.2, 0.33], [0.001, 0.33]], [x, 0, 1.75], TEAK, WOOD, 28);
    h.turned([[0.13, 0], [0.12, 0.015], [0.025, 0.03], [0.02, 0.3]], [x, 0, 1.75], BRASS, CHROME);
  }
  h.box([0.16, 0.03, 0.22], [33.5, 0.347, 1.72], '#2f6fb0', CLOTH, 0.006, [0, 0.4, 0]).box([0.15, 0.022, 0.21], [33.505, 0.35, 1.725], '#f2ead6', PLASTIC, 0.002, [0, 0.4, 0]); // en bok
  for (const s of [-1, 1]) h.put(new THREE.TorusGeometry(0.028, 0.007, 8, 18).rotateX(PI / 2 - 0.1).translate(33.66 + s * 0.034, 0.345, 1.84), '#22292c', PLASTIC, 0); // solbriller
  h.turned([[0.001, 0], [0.032, 0], [0.034, 0.1], [0.014, 0.125], [0.014, 0.15], [0.001, 0.15]], [37.2, 0.33, 1.84], '#ff9d2e', PLASTIC, 14);
  coconut(h, [37.05, 0.36, 1.7], 1);
  // Parasollen er til pynt. Det er ingen som vet hvorfor den er her.
  const [px, pz] = [37.1, 1.75];
  h.post([px, 0.33, pz], [px + 0.1, 1.72, pz + 0.02], 0.018, TEAK, WOOD_Y);
  const top = V(px + 0.1, 1.74, pz + 0.02);
  for (let i = 0; i < 10; i++) for (let k = 0; k < 4; k++) {
    const on = (a, t) => V(top.x + sin(a) * 0.86 * t, top.y - 0.3 * t * t - 0.015 * (Math.abs(((a / 0.6283) % 1) - 0.5) < 0.1 ? t : 0), top.z + cos(a) * 0.86 * t);
    const [a0, a1, t0, t1] = [i * 0.62832, (i + 1) * 0.62832, k / 4, (k + 1) / 4];
    const g = new THREE.BufferGeometry().setFromPoints([on(a0, t0), on(a0, t1), on(a1, t1), on(a0, t0), on(a1, t1), on(a1, t0)]);
    g.computeVertexNormals();
    if (k === 0) g.computeVertexNormals();
    h.put(clean(g), i % 2 ? '#f7f1e3' : '#e4573d', CLOTH, 0.02);
  }
  h.put(new THREE.SphereGeometry(0.03, 12, 8).translate(top.x, top.y + 0.02, top.z), BRASS, CHROME, 0);
}

// Tomme trekanter gir normaler som ikke er tall.
function clean(g) {
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) if (!(hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5)) n.setXYZ(i, 0, 1, 0);
  return g;
}

export const TASTE = ['#ff9a1f', '#e8285f', '#8fdc3a'];
export function coconut(h, [x, y, z], taste) {
  h.put(new THREE.SphereGeometry(0.075, 20, 10, 0, PI * 2, 1.35, 1.8).translate(x, y + 0.03, z), '#7a4a26', FOOD, 0.2);
  h.put(new THREE.TorusGeometry(0.071, 0.007, 8, 24).rotateX(PI / 2).translate(x, y + 0.044, z), '#fbf4e2', FOOD, 0);
  h.put(new THREE.CylinderGeometry(0.067, 0.067, 0.004, 20).translate(x, y + 0.04, z), TASTE[taste] ?? '#4a2d18', taste === undefined || taste < 0 ? FOOD : PLASTIC, 0);
  h.post([x - 0.02, y + 0.03, z + 0.02], [x - 0.055, y + 0.17, z + 0.03], 0.006, '#fff4e8', PLASTIC, undefined, 8);
  if (!(taste >= 0)) return h;
  h.put(new THREE.CylinderGeometry(0.036, 0.036, 0.008, 18).rotateX(1.4).translate(x + 0.055, y + 0.075, z), ['#ff6b4a', '#ffd23a', '#ff9a1f'][taste], FOOD, 0.1);
  // En liten papirparasoll.
  h.post([x + 0.01, y + 0.04, z - 0.03], [x + 0.03, y + 0.13, z - 0.045], 0.0025, TEAK, WOOD_Y, undefined, 6);
  h.put(new THREE.ConeGeometry(0.042, 0.022, 10, 1, true).translate(x + 0.031, y + 0.13, z - 0.046), (px, py, pz) => (Math.floor(Math.atan2(px - x - 0.031, pz - z + 0.046) / 0.6283 + 10) % 2 ? '#fff4e8' : ['#e8285f', '#2f9e94', '#ff9a1f'][taste]), CLOTH, 0);
  return h;
}

function bar(h) {
  const { x, z, wide, deep, high } = BAR;
  h.box([wide + 0.1, 0.045, deep + 0.08], [x, high - 0.022, z], '#7a4a22', WOOD_X, 0.018);
  h.box([wide, high - 0.05, deep - 0.08], [x, (high - 0.05) / 2, z + 0.02], '#2c6f6a', LACQUER, 0.02);
  // Fronten er små, buede fliser i to farger.
  for (let i = 0; i < 18; i++) for (let k = 0; k < 4; k++) h.put(new THREE.CapsuleGeometry(0.052, 0.012, 2, 8).scale(1, 0.92, 0.28).translate(x - wide / 2 + 0.062 + i * 0.122, 0.085 + k * 0.11 + (i % 2) * 0.012, z - deep / 2 + 0.055), ['#2f9e94', '#3fb8a8', '#279086', '#56c9b6'][(i * 3 + k * 5) % 4], PLASTIC, 0.05);
  h.post([x - wide / 2, 0.1, z - deep / 2 - 0.05], [x + wide / 2, 0.1, z - deep / 2 - 0.05], 0.014, BRASS, CHROME);
  for (const s of [-1, 0, 1]) h.post([x + s * (wide / 2 - 0.1), 0.1, z - deep / 2 - 0.05], [x + s * (wide / 2 - 0.1), 0.1, z - deep / 2 + 0.06], 0.01, BRASS, CHROME);
  for (const [i, s] of STOOLS.entries()) {
    h.turned([[0.12, 0], [0.12, 0.012], [0.03, 0.03], [0.026, 0.23]], [s.x, 0, s.z], BRASS, CHROME);
    h.turned([[0.001, 0.2], [0.15, 0.21], [0.17, 0.245], [0.15, 0.285], [0.001, 0.295]], [s.x, 0, s.z], i ? '#f0b429' : '#e4573d', VINYL, 26);
    h.put(new THREE.TorusGeometry(0.166, 0.01, 8, 30).rotateX(PI / 2).translate(s.x, 0.235, s.z), BRASS, CHROME, 0);
  }
  for (const c of CUPS) coconut(h, [c.x, c.y - 0.045, c.z], c.taste);
  h.turned([[0.07, 0], [0.07, 0.014], [0.001, 0.016]], [BELL.x, high, BELL.z], '#4a2d18', WOOD);
  h.put(new THREE.SphereGeometry(0.055, 18, 9, 0, PI * 2, 0, PI / 2).translate(BELL.x, high + 0.016, BELL.z), BRASS, CHROME, 0);
  h.put(new THREE.SphereGeometry(0.011, 8, 6).translate(BELL.x, high + 0.076, BELL.z), BRASS, CHROME, 0);
  // Kjøler med is, og en skål med frukt på benken.
  h.turned([[0.07, 0], [0.095, 0.14], [0.1, 0.145], [0.09, 0.145], [0.07, 0.03], [0.001, 0.03]], [x - 0.93, high, z + 0.02], '#d9dde2', CHROME, 24);
  for (let i = 0; i < 9; i++) h.box([0.04, 0.04, 0.04], [x - 0.93 + 0.05 * cos(i * 2.4), high + 0.12 + 0.015 * (i % 3), z + 0.02 + 0.05 * sin(i * 2.4)], '#cfe9f7', PLASTIC, 0.008, [i, i * 2, i]);
  // Hylla på veggen: flasker, glass og frukt.
  for (const [k, y] of [0.62, 1.0, 1.36].entries()) {
    h.box([2.2, 0.03, 0.22], [x, y, 5.84], '#7a4a22', WOOD_X, 0.008);
    h.post([x - 1.08, y + 0.05, 5.735], [x + 1.08, y + 0.05, 5.735], 0.006, BRASS, CHROME, undefined, 6);
    for (let i = 0; i < 11; i++) {
      const [bx, bz, r] = [x - 1 + i * 0.2 + 0.03 * roll(i + k * 9), 5.84, roll(i * 3 + k)];
      if ((i + k) % 4 === 3) { // frukt
        for (let q = 0; q < 3; q++) h.put(new THREE.SphereGeometry(0.036, 9, 6).translate(bx + 0.045 * (q - 1), y + 0.05 + (q === 1 ? 0.05 : 0), bz), ['#ff9a1f', '#8fcf3a', '#e8453a', '#ffd23a'][(i + k + q) % 4], FOOD, 0.1);
        continue;
      }
      const tall = 0.13 + 0.1 * r;
      h.turned([[0.001, 0], [0.036, 0], [0.038, tall * 0.6], [0.014, tall * 0.78], [0.013, tall], [0.001, tall]], [bx, y + 0.015, bz], ['#1f8a5a', '#d98a1f', '#b8325a', '#3a7fd0', '#e9e2cf', '#7a3fb0'][(i * 5 + k * 2) % 6], PLASTIC, 10);
      h.put(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 10).translate(bx, y + 0.02 + tall, bz), BRASS, CHROME, 0);
      h.put(new THREE.CylinderGeometry(0.0385, 0.0385, tall * 0.26, 14, 1, true).translate(bx, y + 0.015 + tall * 0.34, bz), '#f7f1e3', PLASTIC, 0);
    }
  }
  h.box([0.05, 1.5, 0.24], [x - 1.12, 0.75, 5.84], '#5a3a1e', WOOD_Y).box([0.05, 1.5, 0.24], [x + 1.12, 0.75, 5.84], '#5a3a1e', WOOD_Y).box([2.3, 0.5, 0.24], [x, 0.3, 5.84], '#5a3a1e', WOOD_X);
  // Lampene over benken: flettede kurver.
  for (const lx of [35.8, 36.8]) {
    h.post([lx, 1.8, 4.85], [lx, 4.0, 4.85], 0.006, '#22292c', PLASTIC, undefined, 6);
    h.turned([[0.03, 0.22], [0.09, 0.19], [0.16, 0.08], [0.18, 0]], [lx, 1.58, 4.85], '#d9a765', CLOTH, 22);
    h.put(new THREE.TorusGeometry(0.18, 0.009, 6, 28).rotateX(PI / 2).translate(lx, 1.58, 4.85), '#a8703c', CLOTH, 0);
    h.put(new THREE.SphereGeometry(0.055, 14, 10).translate(lx, 1.63, 4.85), '#ffdca0', EMBER, 0);
  }
}

// En stor plante i krukke.
function palm(h, [x, z], size, leaves, colours, pot) {
  h.turned([[0.001, 0], [0.17, 0], [0.24, 0.32], [0.255, 0.33], [0.255, 0.38], [0.225, 0.38], [0.215, 0.33], [0.001, 0.33]].map(([r, y]) => [r * size, y * size]), [x, 0, z], pot, VINYL, 26);
  h.put(new THREE.CylinderGeometry(0.21 * size, 0.21 * size, 0.02, 18).translate(x, 0.335 * size, z), '#3a2414', PILE);
  for (let i = 0; i < leaves; i++) {
    const [a, r] = [i * 2.4 + x, roll(i + x)];
    const inner = i / leaves;
    const stem = V(x + 0.05 * sin(a), 0.33 * size, z + 0.05 * cos(a));
    const high = (0.35 + 0.75 * inner) * size;
    const out = (0.24 - 0.14 * inner) * size;
    const tip = V(x + out * sin(a), 0.33 * size + high, z + out * cos(a));
    h.tube([stem, stem.clone().lerp(tip, 0.5).add(V(0, 0.05, 0)), tip], 0.011 * size, '#5c8a34', FOOD, 5, 6);
    h.leaf(tip.toArray(), a, 0.75 - 0.5 * r + 0.3 * inner, (0.5 + 0.2 * r) * size, (0.27 + 0.08 * r) * size, 1.5, colours[i % colours.length]);
  }
}

// Ranker som henger ned fra et sted.
function vines(h, [x, y, z], many, long, spread, colours) {
  for (let i = 0; i < many; i++) {
    const [r, a] = [roll(i + x * 3), i * 2.4];
    const [vx, vz, l] = [x + spread * (many > 1 ? i / (many - 1) - 0.5 : 0) + 0.04 * cos(a), z - 0.05 * r, long * (0.45 + 0.55 * r)];
    h.post([vx, y, vz], [vx, y - l, vz], 0.004, '#4c7a30', FOOD, undefined, 5);
    for (let k = 0; k < l * 11; k++) h.leaf([vx, y - k * 0.09, vz], k * 2.2 + i, 0.2, 0.1, 0.07, 1.3, colours[(i + k) % colours.length], { steps: 3 });
  }
}

const GREENS = ['#3f8a35', '#56a03c', '#2f7a3c', '#6cb043', '#3b9150'];
function garden(h) {
  palm(h, [30.62, 5.4], 1.25, 13, GREENS, '#c8643a');
  palm(h, [43.5, 5.45], 1.15, 12, ['#2f7a3c', '#7a3f6a', '#3f8a35', '#93507e'], '#2f6f8a');
  palm(h, [33.55, 7.55], 1.2, 11, GREENS, '#e0b04a');
  // Trauet langs veggen, over lyset.
  h.box([10, 0.14, 0.2], [39, 2.5, 5.9], '#7a4a22', WOOD_X, 0.02);
  h.box([3.7, 0.14, 0.2], [32.1, 2.5, 7.9], '#7a4a22', WOOD_X, 0.02);
  for (let i = 0; i < 13; i++) vines(h, [34.4 + i * 0.78, 2.56, 5.79], 3, 0.32 + 0.5 * roll(i + 5) * (i > 4 ? 1.5 : 0.55), 0.6, GREENS);
  for (let i = 0; i < 5; i++) vines(h, [30.7 + i * 0.72, 2.56, 7.8], 3, 0.4 + 0.5 * roll(i + 2), 0.55, GREENS);
  for (let i = 0; i < 60; i++) { const x = 34.3 + roll(i) * 9.4; h.leaf([x, 2.56, 5.88], PI + (roll(i + 0.3) - 0.5) * 2.4, 0.9, 0.24 + 0.14 * roll(i + 0.7), 0.1, 1.9, GREENS[i % 5], { steps: 5 }); }
  // Hengende kurver fra ribbene.
  for (const [x, z, y] of [[34.12, 3.3, 2.35], [38.12, 3.3, 2.15], [42.12, 3.9, 2.3]]) {
    for (let k = 0; k < 3; k++) h.post([x + 0.17 * cos(k * 2.09), y, z + 0.17 * sin(k * 2.09)], [x, y + 0.6, z], 0.004, BRASS, CHROME, undefined, 5);
    h.post([x, y + 0.6, z], [x, 4.15, z], 0.004, BRASS, CHROME, undefined, 5);
    h.turned([[0.001, -0.17], [0.1, -0.14], [0.17, -0.03], [0.18, 0.01], [0.16, 0.01]], [x, y, z], '#b98a4e', CLOTH, 20);
    for (let i = 0; i < 16; i++) h.leaf([x + 0.08 * sin(i * 2.4), y, z + 0.08 * cos(i * 2.4)], i * 2.4, 0.9 - 0.5 * roll(i), 0.3 + 0.14 * roll(i + 2), 0.1, 2.4, GREENS[i % 5], { steps: 5 });
    for (let i = 0; i < 6; i++) { const a = i * 1.05; const l = 0.3 + 0.5 * roll(i + x); const [vx, vz] = [x + 0.18 * sin(a), z + 0.18 * cos(a)]; h.post([vx, y, vz], [vx, y - l, vz], 0.0035, '#4c7a30', FOOD, undefined, 4); for (let k = 0; k < l * 12; k++) h.leaf([vx, y - k * 0.085, vz], a + (k % 2 ? 1 : -1), 0.1, 0.09, 0.065, 1.2, GREENS[(i + k) % 5], { steps: 3 }); }
    for (let i = 0; i < 7; i++) flower(h, [x + 0.16 * sin(i * 0.9), y + 0.13 + 0.05 * (i % 2), z + 0.16 * cos(i * 0.9)], 0.045, ['#ff8fb1', '#ffd23a', '#ffffff'][i % 3], '#ffb02e');
  }
  // Krukkene med det som skal vannes, står i en kasse av tre.
  h.box([4.7, 0.05, 0.62], [40.75, 0.045, 5.48], '#7a4a22', WOOD_X, 0.012);
  for (const [i, p] of POTS.entries()) {
    h.turned([[0.001, 0.02], [0.15, 0.02], [0.2, 0.26], [0.215, 0.265], [0.215, 0.31], [0.19, 0.31], [0.18, 0.27], [0.001, 0.27]], [p.x, 0.03, p.z], ['#e4573d', '#f0b429', '#2f9e94', '#d9608c', '#4a7fd0'][i], VINYL, 26);
    h.put(new THREE.TorusGeometry(0.187, 0.012, 6, 28).rotateX(PI / 2).translate(p.x, 0.2, p.z), '#fbf4e2', VINYL, 0);
    h.put(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 18).translate(p.x, 0.305, p.z), '#3a2414', PILE);
  }
  // Benken kannene står på.
  h.box([0.72, 0.04, 0.5], [CANS.x, CANS.high - 0.02, CANS.z], TEAK, WOOD_X, 0.012);
  for (const a of [-1, 1]) for (const b of [-1, 1]) h.box([0.05, CANS.high - 0.04, 0.05], [CANS.x + a * 0.31, (CANS.high - 0.04) / 2, CANS.z + b * 0.2], TEAK, WOOD_Y);
}

export function flower(h, [x, y, z], size, petals, heart, many = 6, lean = 0.35) {
  for (let i = 0; i < many; i++) h.leaf([x, y, z], (i / many) * PI * 2, lean, size, size * 0.72, 0.9, petals, { steps: 3, fold: 0.1, tip: 0.8 });
  h.put(new THREE.SphereGeometry(size * 0.3, 7, 4).scale(1, 0.7, 1).translate(x, y + size * 0.12, z), heart, FOOD, 0);
}

function scope(h) {
  const { x, z, y, r } = SCOPE;
  const hub = V(x, 0.92, 1.25);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + PI; h.post([hub.x, 0.72, hub.z], [hub.x + 0.42 * sin(a), 0.01, hub.z + 0.42 * cos(a)], 0.022, TEAK, WOOD_Y, 0.028); h.put(new THREE.SphereGeometry(0.03, 10, 7).translate(hub.x + 0.42 * sin(a), 0.02, hub.z + 0.42 * cos(a)), BRASS, CHROME, 0); }
  h.post([hub.x, 0.66, hub.z], [hub.x, 0.84, hub.z], 0.05, BRASS, CHROME);
  // Røret ser opp og ut gjennom glasset.
  const way = V(0, 0.42, -1).normalize();
  const on = (d, up = 0) => hub.clone().addScaledVector(way, d).add(V(0, up, 0)).toArray();
  h.post(on(-0.34), on(0.62), 0.115, CREAM, PLASTIC, 0.135, 28);
  h.post(on(0.6), on(0.95), 0.16, CREAM, PLASTIC, 0.17, 28);
  for (const [d, w] of [[-0.35, 0.124], [0.1, 0.133], [0.59, 0.168], [0.94, 0.178]]) h.post(on(d), on(d + 0.05), w, BRASS, CHROME, w, 30);
  h.post(on(0.985), on(0.99), 0.155, '#1a3a78', PLASTIC, undefined, 28);
  h.post(on(-0.2, 0.19), on(0.3, 0.19), 0.03, DARK, LACQUER, undefined, 16); // siktekikkerten
  for (const d of [-0.1, 0.2]) h.post(on(d, 0.1), on(d, 0.18), 0.012, BRASS, CHROME);
  // Skjermen du ser i, med ring og en bryter på siden.
  h.put(new THREE.CylinderGeometry(r + 0.05, r + 0.03, 0.12, 40).rotateX(PI / 2).translate(x, y, z - 0.075), CREAM, PLASTIC, 0.02);
  h.put(new THREE.TorusGeometry(r + 0.022, 0.024, 12, 48).translate(x, y, z), BRASS, CHROME, 0);
  h.post(on(-0.36), [x, y, z - 0.12], 0.07, DARK, LACQUER, 0.09, 18);
  h.box([0.34, 0.09, 0.03], [x, y - r - 0.13, z - 0.03], '#141b22', LACQUER, 0.012);
  h.post([x, y - r - 0.03, z - 0.04], [x, y - r - 0.1, z - 0.04], 0.012, BRASS, CHROME);
  h.post([x + r + 0.02, y, z - 0.05], [x + r + 0.1, y, z - 0.05], 0.018, BRASS, CHROME);
  h.put(new THREE.SphereGeometry(0.045, 16, 10).translate(x + r + 0.12, y, z - 0.05), '#e4573d', PLASTIC, 0);
}

function helm(h) {
  const { x, y, z } = WHEEL;
  h.turned([[0.2, 0], [0.2, 0.03], [0.14, 0.05], [0.12, 0.5], [0.15, 0.56], [0.17, 0.6], [0.17, 0.66], [0.001, 0.66]], [x + 0.22, 0, z], '#7a4a22', WOOD_Y, 28);
  for (const [r, up] of [[0.205, 0.02], [0.15, 0.55], [0.175, 0.64]]) h.put(new THREE.TorusGeometry(r, 0.012, 8, 36).rotateX(PI / 2).translate(x + 0.22, up, z), BRASS, CHROME, 0);
  h.put(new THREE.SphereGeometry(0.13, 22, 10, 0, PI * 2, 0, PI / 2).translate(x + 0.22, 0.66, z), '#1d4c7a', PLASTIC, 0); // kompasset
  h.put(new THREE.ConeGeometry(0.02, 0.1, 8).rotateZ(-PI / 2).translate(x + 0.24, 0.795, z), '#ff6b4a', EMBER, 0);
  h.post([x, y, z], [x + 0.2, y, z], 0.03, BRASS, CHROME);
  h.box([0.1, y - 0.62, 0.1], [x + 0.17, (y + 0.62) / 2, z], '#7a4a22', WOOD_Y);
  // Stolen til den som styrer.
  const c = CHAIR;
  h.turned([[0.2, 0], [0.19, 0.02], [0.04, 0.05], [0.035, 0.2]], [c.x, 0, c.z], BRASS, CHROME);
  h.box([0.46, 0.09, 0.48], [c.x, 0.22, c.z], '#8e2f2a', VINYL, 0.035);
  h.box([0.1, 0.5, 0.48], [c.x - 0.24, 0.48, c.z], '#8e2f2a', VINYL, 0.04, [0, 0, 0.14]);
  for (const s of [-1, 1]) { h.box([0.38, 0.05, 0.07], [c.x + 0.01, 0.42, c.z + s * 0.25], '#7a4a22', WOOD_X, 0.02).box([0.04, 0.18, 0.04], [c.x + 0.14, 0.32, c.z + s * 0.25], BRASS, CHROME); }
  for (const a of [-0.13, 0, 0.13]) for (const b of [0.38, 0.54]) h.put(new THREE.SphereGeometry(0.014, 8, 6).translate(c.x - 0.2 - (b - 0.4) * 0.14, b, c.z + a), BRASS, CHROME, 0);
  // Pulten med spaken.
  const l = LEVER;
  h.box([0.36, l.y, 0.36], [l.x + 0.15, l.y / 2, l.z], CREAM, PLASTIC, 0.04).box([0.38, 0.05, 0.38], [l.x + 0.15, l.y, l.z], DARK, LACQUER, 0.02);
  h.box([0.24, 0.02, 0.05], [l.x + 0.13, l.y + 0.03, l.z], '#0c1114', PLASTIC, 0.004);
  for (let i = 0; i < 5; i++) h.box([0.012, 0.012, 0.05], [l.x + 0.03 + i * 0.05, l.y + 0.028, l.z + 0.07], ['#5fe08a', '#b8e05f', '#ffd257', '#ff9a3a', '#ff5a3a'][i], EMBER, 0.003);
  for (let i = 0; i < 3; i++) h.put(new THREE.CylinderGeometry(0.018, 0.02, 0.016, 12).translate(l.x + 0.05 + i * 0.08, l.y + 0.032, l.z - 0.11), ['#54e4ff', '#ffd257', '#ff7ab8'][i], EMBER, 0);
}

function carpet(h) {
  // Matta innenfor døra, og en rund matte ved baugen.
  h.box([2.4, 0.014, 1.2], [31.7, 0.008, 7], '#b5462f', PILE, 0.004).box([2.1, 0.016, 0.9], [31.7, 0.009, 7], '#e6b04a', PILE, 0.004).box([2.02, 0.018, 0.82], [31.7, 0.01, 7], '#7d2f2a', PILE, 0.004);
  for (const [r, c, y] of [[1.02, '#1f4f63', 0.006], [0.92, '#e6d3a0', 0.008], [0.86, '#24647a', 0.01], [0.3, '#e6d3a0', 0.012]]) h.put(new THREE.CylinderGeometry(r, r, 0.006, 48).translate(42.5, y, 2.7), c, PILE, 0.05);
  for (let i = 0; i < 8; i++) h.put(new THREE.ConeGeometry(0.09, i % 2 ? 0.36 : 0.52, 3, 1).scale(1, 1, 0.02).rotateX(PI / 2).rotateY((i * PI) / 4).translate(42.5 + sin((i * PI) / 4) * 0.5, 0.013, 2.7 + cos((i * PI) / 4) * 0.5), '#e6b04a', PILE, 0);
}

// Lyspærer på snor mellom ribbene.
function bulbs(h) {
  const spots = [];
  const string = (a, b, sag, many) => {
    const on = (t) => V(...a).lerp(V(...b), t).add(V(0, -4 * sag * t * (1 - t), 0));
    h.tube(Array.from({ length: 9 }, (_, i) => on(i / 8)), 0.005, '#22292c', PLASTIC, 3, 14);
    for (let i = 1; i < many; i++) { const p = on(i / many); h.put(new THREE.SphereGeometry(0.026, 7, 5).scale(1, 1.25, 1).translate(p.x, p.y - 0.045, p.z), '#ffd28a', EMBER, 0); h.put(new THREE.CylinderGeometry(0.012, 0.012, 0.025, 5).translate(p.x, p.y - 0.012, p.z), BRASS, CHROME, 0); spots.push(p.setY(p.y - 0.045)); }
  };
  for (let i = 0; i < 6; i++) { const [x0, x1] = [X0 + 0.12 + i * 2 + (i ? 0 : 0.1), X0 + 2.12 + i * 2]; string([x0, 3.95, 5.1 - 1.6 * (i % 2)], [x1, 3.95, 3.5 + 1.6 * (i % 2)], 0.32, 7); }
  string([42.12, 3.95, 3.5], [44, 3.95, 5.1], 0.3, 7);
  return spots;
}

export function room() {
  const h = new Heap();
  shell(h);
  outside(h);
  loungers(h);
  bar(h);
  garden(h);
  scope(h);
  helm(h);
  carpet(h);
  const spots = bulbs(h);
  const lamp = ([x, y, z], size, much) => ({ at: [x, y, z], size: [size, size], tint: [much, much * 0.62, much * 0.3], round: true, pull: 0.1 });
  const shine = streaks([...spots.map((p) => lamp(p.toArray(), 0.16, 0.34)), ...[35.8, 36.8].map((x) => lamp([x, 1.6, 4.85], 0.5, 0.36))]);
  return { geometry: h.geometry(), shine };
}

// --- Stoffene ---

// Lyset inne: kaldt fra himmelen, varmt fra lampene bak, og sola fra den kanten den står nå.
const SKY = [[0.4, 0.46, 0.6], [0.36, 0.33, 0.34], [0.5, 0.52, 0.62], [0.2, 0.17, 0.17], [0.4, 0.35, 0.33], [0.46, 0.53, 0.72]];
const SUNNY = [1.0, 0.84, 0.62];
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export function deckLight() {
  const uniforms = figureUniforms();
  const sunny = { value: 1 };
  const shine = (sun, power, warp) => {
    uniforms.uSix.value.forEach((v, i) => {
      const facing = max(0, sun.x * SIDES[i][0] + sun.y * SIDES[i][1] + sun.z * SIDES[i][2]) * power;
      v.set(...SKY[i].map((k, n) => k * (1 - 0.35 * warp) + SUNNY[n] * facing + [0.02, 0.12, 0.34][n] * warp));
    });
    sunny.value = power;
  };
  return { uniforms, shine };
}
export const deckPaint = (light, extra = stuffed) => litMaterial(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), light.uniforms, extra);

// Det som vokser: grow er hvor stor planten er nå, og root og bud sier hvor den står og hvor blomsten sitter.
export const growing = (uGrow) => function planted(shader) {
  stuffed(shader);
  shader.uniforms.uGrow = uGrow;
  shader.uniforms.uTime = shared.uTime;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\nuniform float uGrow[${POTS.length}]; uniform float uTime; attribute vec4 root, bud;`)
    .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
      float g_ = uGrow[int(root.w + 0.5)];
      if (bud.w > 0.5) transformed = bud.xyz + (transformed - bud.xyz) * (0.16 + 0.84 * smoothstep(0.55, 0.98, g_ - 0.06 * fract(bud.x * 7.3 + bud.y * 3.1)));
      transformed = root.xyz + (transformed - root.xyz) * vec3(0.6 + 0.4 * g_, 0.4 + 0.6 * g_, 0.6 + 0.4 * g_);
      float up_ = max(transformed.y - root.y, 0.0);
      transformed.x += up_ * up_ * 0.045 * sin(uTime * 0.9 + root.x * 3.0 + transformed.y * 1.5);
      transformed.z += up_ * up_ * 0.035 * sin(uTime * 0.7 + root.x * 2.0);`);
};

// Fem planter som ikke finnes andre steder. Hver er tegnet utvokst.
export function plants() {
  const all = [];
  const add = (i, h, bud) => {
    const g = h.geometry(false);
    const n = g.attributes.position.count;
    const [root, tip] = [new Float32Array(n * 4), new Float32Array(n * 4)];
    for (let k = 0; k < n; k++) { root.set([POTS[i].x, 0.33, POTS[i].z, i], k * 4); if (bud) tip.set([...bud, 1], k * 4); }
    g.setAttribute('root', new THREE.BufferAttribute(root, 4));
    g.setAttribute('bud', new THREE.BufferAttribute(tip, 4));
    all.push(g);
  };
  POTS.forEach(({ x, z }, i) => {
    const green = new Heap();
    const buds = [];
    const y = 0.33;
    const stems = [1, 5, 3, 7, 4][i];
    for (let s = 0; s < stems; s++) {
      const a = s * 2.4 + i;
      const out = stems === 1 ? 0.02 : 0.05 + 0.15 * roll(s + i * 4);
      const high = [0.98, 0.5, 0.78, 0.42, 0.72][i] * (0.74 + 0.36 * roll(s * 3 + i));
      const tip = [x + out * 1.5 * sin(a), y + high, z + out * 1.2 * cos(a)];
      green.tube([[x + 0.3 * out * sin(a), y - 0.02, z + 0.3 * out * cos(a)], [x + out * sin(a), y + high * 0.5, z + out * cos(a)], tip], [0.02, 0.009, 0.011, 0.007, 0.01][i], ['#5c9a34', '#4f8f4a', '#3f7f5a', '#6aa03c', '#7a4f8a'][i], FOOD, 7, 14);
      for (let k = 0; k < [7, 3, 5, 2, 4][i]; k++) green.leaf([x + out * (0.4 + 0.12 * k) * sin(a), y + high * (0.08 + 0.11 * k), z + out * (0.4 + 0.12 * k) * cos(a)], a + k * 2.1, 0.7, [0.34, 0.2, 0.3, 0.17, 0.22][i] * (1 - 0.06 * k), [0.2, 0.09, 0.1, 0.09, 0.13][i], 1.7, [GREENS, ['#3b9150', '#5cb06a'], ['#2f7a6a', '#3f9a7a'], GREENS, ['#6a4a8a', '#4f7a5a']][i][k % 2]);
      buds.push(tip);
    }
    add(i, green, null);
    for (const [s, tip] of buds.entries()) {
      const h = new Heap();
      if (i === 0) { // solblomsten: to kranser og et mørkt hjerte
        flower(h, tip, 0.27, '#ffb31f', '#5a2f14', 14, 0.12);
        flower(h, [tip[0], tip[1] + 0.012, tip[2]], 0.2, '#ffd23a', '#5a2f14', 12, 0.5);
        h.put(new THREE.SphereGeometry(0.1, 20, 10).scale(1, 0.45, 1).translate(tip[0], tip[1] + 0.03, tip[2]), '#4a2510', PILE);
      } else if (i === 1) { flower(h, tip, 0.1, ['#ff6fa3', '#ff9ac0', '#ff4f8a'][s % 3], '#ffe27a', 5, 0.7); flower(h, [tip[0], tip[1] + 0.01, tip[2]], 0.06, '#ffd0e0', '#ffe27a', 5, 1.1); }
      else if (i === 2) { // stjerneblomster som lyser
        flower(h, tip, 0.16, '#7fe0ff', '#ffffff', 5, 0.35);
        flower(h, [tip[0], tip[1] + 0.01, tip[2]], 0.09, '#e6fbff', '#ffffff', 5, 0.9);
        h.put(new THREE.SphereGeometry(0.03, 12, 8).translate(tip[0], tip[1] + 0.05, tip[2]), '#bff4ff', EMBER, 0);
      } else if (i === 3) for (let k = 0; k < 3; k++) flower(h, [tip[0] + 0.04 * sin(k * 2.1), tip[1] + 0.02 * k, tip[2] + 0.04 * cos(k * 2.1)], 0.065, ['#ff7a2e', '#ffb02e', '#ff5a3a'][(s + k) % 3], '#ffe27a', 6, 0.5);
      else { // måneklokker som henger
        for (let k = 0; k < 4; k++) { const a = k * 1.57 + s; const p = [tip[0] + 0.07 * sin(a), tip[1] - 0.02 - 0.03 * k, tip[2] + 0.07 * cos(a)]; h.turned([[0.004, 0.05], [0.02, 0.045], [0.032, 0.015], [0.048, -0.012], [0.044, -0.012]], p, ['#c98bff', '#a86bf0', '#e0b0ff'][(k + s) % 3], FOOD, 12); h.put(new THREE.SphereGeometry(0.012, 8, 6).translate(p[0], p[1] - 0.012, p[2]), '#fff0a8', EMBER, 0); }
      }
      add(i, h, tip);
    }
  });
  return mergeGeometries(all);
}

// Vannkanna, med tuten fram mot minus z og hanken bak. Hånden holder i hanken, som er i null.
export function can() {
  const h = new Heap();
  h.turned([[0.001, 0], [0.078, 0], [0.084, 0.012], [0.078, 0.13], [0.07, 0.15], [0.062, 0.152], [0.06, 0.13], [0.001, 0.13]], [0, -0.09, -0.13], '#2f9e94', LACQUER, 24);
  h.put(new THREE.TorusGeometry(0.082, 0.007, 8, 28).rotateX(PI / 2).translate(0, -0.07, -0.13), BRASS, CHROME, 0);
  h.put(new THREE.CylinderGeometry(0.06, 0.06, 0.004, 20).translate(0, 0.036, -0.13), '#5fc0ea', PLASTIC, 0);
  h.tube([[0, -0.05, -0.2], [0, 0.0, -0.27], [0, 0.07, -0.35]], 0.015, '#2f9e94', LACQUER, 10, 14);
  h.post([0, 0.066, -0.345], [0, 0.092, -0.375], 0.018, BRASS, CHROME, 0.036, 18);
  h.tube([[0, 0.05, -0.07], [0, 0.05, -0.01], [0, -0.01, 0.015], [0, -0.07, -0.05]], 0.012, BRASS, CHROME, 10, 18);
  h.tube([[0, 0.05, -0.19], [0, 0.11, -0.13], [0, 0.05, -0.07]], 0.009, BRASS, CHROME, 8, 14);
  return h.geometry(false);
}

// Rattet, med akselen i null. Det snurrer om x.
export function wheel() {
  const h = new Heap();
  const r = WHEEL.r;
  h.put(new THREE.TorusGeometry(r, 0.024, 12, 56).rotateY(PI / 2), '#8a4f24', WOOD_Y);
  for (const s of [-1, 1]) h.put(new THREE.TorusGeometry(r, 0.008, 8, 56).rotateY(PI / 2).translate(s * 0.022, 0, 0), BRASS, CHROME, 0);
  for (let i = 0; i < 8; i++) { const a = (i * PI) / 4; const on = (d) => [0, d * cos(a), d * sin(a)]; h.post(on(0.05), on(r), 0.012, '#8a4f24', WOOD, 0.016, 10); h.post(on(r), on(r + 0.12), 0.013, i ? '#8a4f24' : BRASS, i ? WOOD : CHROME, 0.021, 10); h.put(new THREE.SphereGeometry(0.022, 10, 8).translate(...on(r + 0.12)), i ? '#8a4f24' : '#e4573d', i ? WOOD : PLASTIC, 0); }
  h.put(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 24).rotateZ(PI / 2), '#8a4f24', WOOD_X);
  h.put(new THREE.SphereGeometry(0.038, 14, 9).translate(-0.02, 0, 0), BRASS, CHROME, 0);
  return h.geometry(false);
}

// Spaken, med leddet i null.
export function lever() {
  const h = new Heap();
  h.post([0, 0, 0], [0, 0.24, 0], 0.013, '#d9dde2', CHROME);
  h.put(new THREE.SphereGeometry(0.045, 18, 12).translate(0, 0.27, 0), '#e4573d', PLASTIC, 0);
  h.put(new THREE.TorusGeometry(0.02, 0.007, 8, 18).rotateX(PI / 2).translate(0, 0.225, 0), BRASS, CHROME, 0);
  h.put(new THREE.SphereGeometry(0.028, 12, 8), DARK, LACQUER, 0);
  return h.geometry(false);
}

// Dekket: planker med svarte fuger, varmt skinn fra lampene, og sola gjennom ribbene.
// For hvert punkt regnes det ut hvor strålen fra sola går gjennom glasset. Er det en ribbe eller en list der, er det skygge.
export function deckFloor() {
  const uniforms = { uNoise: shared.uNoise, uTime: shared.uTime, uSun: { value: V(0, 1, 0) }, uSunny: { value: 1 }, uWarp: { value: 0 }, uLamps: { value: LAMPS.map((l) => new THREE.Vector4(...l)) } };
  const shape = new THREE.Shape([[X0, -0.1], [X1 + 0.2, -0.1], [X1 + 0.2, 6.02], [34, 6.02], [34, 8.02], [X0, 8.02]].map(([x, z]) => new THREE.Vector2(x, -z)));
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-PI / 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uSun; uniform vec4 uLamps[${LAMPS.length}]; uniform float uSunny, uWarp, uTime; varying vec3 vW;
      float gone(float d, float half_, float soft) { return smoothstep(half_, half_ + soft, abs(d)); }
      float sunAt(vec3 p) {
        vec3 s = normalize(uSun);
        if (s.y < 0.03) return 0.0;
        float side = s.z < -0.02 ? (-0.35 - p.z) / s.z : 1e3, bow = s.x > 0.02 ? (${(X1 + 0.12).toFixed(2)} - p.x) / s.x : 1e3, top = 4.0 / s.y;
        float t = min(side, min(bow, top));
        vec3 h = p + s * t;
        float soft = 0.02 + 0.018 * t;
        if (h.x < ${X0.toFixed(1)} || h.z > 5.95) return 0.0;
        float on = 1.0;
        if (t == bow) on *= gone(mod(h.z - 0.75 + 0.65, 1.3) - 0.65, 0.035, soft) * gone(h.y - 0.72, 0.02, soft) * gone(h.y - 2.35, 0.024, soft);
        else on *= gone(mod(h.x - 0.12 + 1.0, 2.0) - 1.0, 0.055, soft);
        if (t == side) on *= smoothstep(0.24, 0.24 + soft, h.y) * gone(h.y - 1.9, 0.026, soft);
        if (t == top) on *= gone(h.z - 1.5, 0.03, soft) * gone(h.z - 4.0, 0.03, soft);
        return on * smoothstep(0.03, 0.2, s.y);
      }
      void main() {
        vec2 p = vW.xz;
        float row = floor(p.y / 0.145), v = fract(p.y / 0.145), shift = fract(sin(row * 71.3) * 43.7) * 2.6;
        float board = floor((p.x + shift) / 2.6), u = fract((p.x + shift) / 2.6), id = fract(sin(dot(vec2(row, board), vec2(12.9, 78.2))) * 437.5);
        float far = distance(vW, cameraPosition), wide = clamp(fwidth(p.y) / 0.145, 0.0, 1.0);
        float seam = (1.0 - smoothstep(0.03, 0.05 + wide, min(v, 1.0 - v))) * (1.0 - 0.55 * wide);
        seam = max(seam, 1.0 - smoothstep(0.0012, 0.003 + wide * 0.03, min(u, 1.0 - u)));
        float grain = texture2D(uNoise, vec2(p.x * 0.55 + id * 7.0, p.y * 9.0)).g, wave = texture2D(uNoise, vec2(p.x * 0.23 + id * 3.0, p.y * 2.3)).r;
        float ring = 0.5 + 0.5 * sin((p.y * 150.0 + wave * 34.0) + id * 40.0);
        vec3 wood = mix(vec3(0.24, 0.1, 0.038), vec3(0.52, 0.26, 0.11), 0.35 * grain + 0.35 * id + 0.3 * wave);
        wood *= 0.86 + 0.26 * mix(ring, 0.5, smoothstep(1.0, 5.0, far));
        float worn = smoothstep(0.45, 0.75, texture2D(uNoise, p * 0.17).b);
        wood = mix(wood, wood * 1.18 + 0.02, worn * 0.5);
        wood = mix(wood, vec3(0.018, 0.015, 0.014), seam * 0.92);
        // Mørkere inn mot veggene og glasset.
        float wall = min(min(p.x - ${X0.toFixed(1)}, ${X1.toFixed(1)} - p.x + 0.12), min(p.y + 0.05, p.x < 34.0 ? 8.0 - p.y : 6.0 - p.y));
        float close_ = 0.45 + 0.55 * smoothstep(-0.02, 0.55, wall);
        vec3 light = mix(vec3(0.4, 0.46, 0.62), vec3(0.26, 0.24, 0.27), smoothstep(0.0, 6.0, p.y)) + vec3(0.03, 0.16, 0.42) * uWarp * (0.8 + 0.2 * sin(p.x * 1.3 - uTime * 2.2));
        vec3 eye = normalize(cameraPosition - vW), warm = vec3(0.0);
        float shine_ = 0.0;
        for (int i = 0; i < ${LAMPS.length}; i++) {
          vec3 to = uLamps[i].xyz - vW; float d = length(to); to /= d;
          warm += uLamps[i].w * (0.25 + 0.75 * to.y) / (0.35 + d * d * 0.9);
          shine_ += uLamps[i].w * pow(max(dot(normalize(to + eye), vec3(0.0, 1.0, 0.0)), 0.0), 90.0) / (0.6 + 0.25 * d);
        }
        float sun = sunAt(vW) * uSunny;
        vec3 c = wood * (light * 0.72 * close_ + vec3(1.0, 0.56, 0.24) * warm * 0.72 + vec3(1.35, 1.02, 0.64) * sun * (0.6 + 0.4 * close_));
        // Lakken speiler himmelen når du ser langs gulvet, og sola når du ser mot den.
        float flat_ = (1.0 - seam) * (0.55 + 0.6 * grain);
        float edge = pow(1.0 - max(eye.y, 0.0), 5.0);
        c += flat_ * (edge * (vec3(0.09, 0.13, 0.24) + vec3(0.05, 0.3, 0.7) * uWarp) + vec3(1.0, 0.62, 0.3) * shine_ * 0.32);
        c += flat_ * sun * vec3(1.0, 0.82, 0.55) * pow(max(dot(normalize(normalize(uSun) + eye), vec3(0.0, 1.0, 0.0)), 0.0), 40.0) * 0.9;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  return { mesh, uniforms };
}

// Glasset er bare noen smale, skrå gjenskinn i hvert felt. Et helt lag over utsikten ville vært dyrt, og gjort den gråere.
export function glints() {
  const [at_, uv, index] = [[], [], []];
  for (let x = X0 + 0.12, k = 0; x < X1; x += 2, k++) for (const [from, wide, lean, much] of [[0.35 + 0.3 * roll(k), 0.2, 0.42, 1], [0.68 + 0.3 * roll(k), 0.05, 0.42, 0.8]]) {
    const n = at_.length / 3;
    for (let i = 0; i <= 12; i++) {
      const q = LINE[Math.round(16 + i * 5.6)];
      const sx = x + from + lean * (i / 12);
      for (const s of [0, 1]) { at_.push(min(x + 1.93, sx + s * wide), q.y, q.z - 0.01); uv.push(s, i / 12, much); }
      if (i) index.push(n + i * 2 - 2, n + i * 2 - 1, n + i * 2, n + i * 2, n + i * 2 - 1, n + i * 2 + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at_, 3));
  g.setAttribute('at', new THREE.Float32BufferAttribute(uv, 3));
  g.setIndex(index);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 at; varying vec3 vAt; varying float vNear; void main() { vAt = at; vec4 w = modelMatrix * vec4(position, 1.0); vNear = smoothstep(0.5, 2.0, distance(w.xyz, cameraPosition)); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vAt; varying float vNear; void main() { float a = smoothstep(0.0, 0.12, vAt.x) * smoothstep(1.0, 0.88, vAt.x) * smoothstep(0.0, 0.25, vAt.y) * smoothstep(1.0, 0.6, vAt.y); gl_FragColor = vec4(vec3(0.5, 0.68, 1.0) * a * vAt.z * vNear * 0.02, 1.0);
      #include <colorspace_fragment>
    }`,
  }));
}
