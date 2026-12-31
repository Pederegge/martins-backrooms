// Det festningen i Build to survive er laget av: grå og barkete stokker, spisse påler, rustent jern, sandsekker, presenning og tau.
// Alt er ting noen har funnet og surret sammen i en fart. Formene er de samme å gå på og treffe som før, bare utseendet er her.
import * as THREE from 'three';
import { rich } from './dagslys.js';
import { gritMany } from './ruinlys.js';
import { roll } from './smaatt.js';
import { LIGHT } from './svake.js';

// Treet tegnes med bildet av planken. Resten har sitt eget stoff, se STUFF i dagslys.js.
export const BARK = [0.6, 0.45, 0.33];
export const GREY = [1.0, 0.82, 0.63];
export const DARK = [0.44, 0.34, 0.26];
export const RAW = [1.75, 1.32, 0.86];   // der treet er hogd til
export const CORD = [1.35, 1.08, 0.74];
export const BONE = [2.1, 1.9, 1.5];
export const BLOOD = [2.3, 0.3, 0.2];    // malingen på det man må se
export const [CLOTH, STRAW, IRON, CLAY, SYRUP, STONE] = [1, 2, 3, 4, 5, 6];
export const SACK = [1.45, 1.16, 0.78];
export const TARP = [0.62, 0.72, 0.42];
export const RUST = [0.82, 0.42, 0.25];
export const STEEL = [0.75, 0.75, 0.78];
export const ROCK = [2.0, 1.85, 1.7];
export const shade = (c, k) => c.map((v) => v * k);

const V = (a) => new THREE.Vector3(...a);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// En påle med bark, hogd spiss i toppen.
export function stake(p, a, b, r, seed = 0, tint = BARK, sides = 7) {
  const long = V(a).distanceTo(V(b));
  const neck = mix(a, b, Math.max(0.3, 1 - (r * 3.4) / long));
  p.tube(a, neck, r, shade(tint, 0.8 + 0.45 * roll(seed)), sides, r * 0.94);
  p.tube(neck, b, r * 0.92, shade(RAW, 0.7 + 0.35 * roll(seed + 3)), sides, r * 0.07);
}

// En stokk med rå ender.
export function beam(p, a, b, r, seed = 0, tint = BARK, sides = 8) {
  p.tube(a, b, r, shade(tint, 0.8 + 0.4 * roll(seed)), sides, r * 0.92);
  p.tube(mix(a, b, -0.004), mix(a, b, 0.002), r * 0.88, shade(RAW, 0.75), sides);
  p.tube(mix(a, b, 0.998), mix(a, b, 1.004), r * 0.82, shade(RAW, 0.75), sides);
}

// Tau surret rundt et kryss, tre runder som ikke er helt like, og en ende som henger.
export function bind(p, [x, y, z], r, along = 'y', seed = 0) {
  const way = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[along];
  if (LIGHT) p.tube([x, y, z].map((v, k) => v - way[k] * 0.05), [x, y, z].map((v, k) => v + way[k] * 0.05), r * 1.1, shade(CORD, 0.85), 8);
  else for (let i = 0; i < 3; i++) {
    const s = (i - 1) * 0.034;
    const at = [x, y, z].map((v, k) => v + way[k] * s);
    p.tube(at.map((v, k) => v - way[k] * 0.017), at.map((v, k) => v + way[k] * 0.017), r * (1.04 + 0.1 * roll(seed + i)), shade(CORD, 0.75 + 0.3 * roll(seed + i * 5)), 8);
  }
  p.tube([x + r, y, z + r * 0.4], [x + r * 1.3, y - 0.1 - 0.12 * roll(seed + 9), z + r * 0.6], 0.011, shade(CORD, 0.8), 4, 0.005);
}

// Et bånd av rustent jern med nagler. Det ligger rundt en stokk mellom a og b.
export function hoop(p, a, b, r, seed = 0) {
  const q = p.as(IRON);
  q.tube(a, b, r, shade(RUST, 0.8 + 0.5 * roll(seed)), 10);
  const way = V(b).sub(V(a)).normalize();
  const side = new THREE.Vector3(Math.abs(way.y) > 0.9 ? 1 : 0, Math.abs(way.y) > 0.9 ? 0 : 1, 0).cross(way).normalize();
  const mid = V(a).lerp(V(b), 0.5);
  for (let i = 0; i < 4; i++) { const s = side.clone().applyAxisAngle(way, i * 1.571 + 0.4).multiplyScalar(r); q.add(new THREE.IcosahedronGeometry(0.02, 0), new THREE.Matrix4().makeTranslation(...mid.clone().add(s).toArray()), STEEL, 0.4); }
}

// En sandsekk som siger litt. turn er retningen den ligger.
const FLAT = new THREE.SphereGeometry(1, ...(LIGHT ? [8, 5] : [12, 8]));
{
  // Fra kule til sekk: firkantet sett ovenfra, og flat over og under.
  const a = FLAT.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const soft = (v, k) => Math.sign(v) * Math.abs(v) ** k;
    a.setXYZ(i, soft(a.getX(i), 0.55), soft(a.getY(i), 0.7), soft(a.getZ(i), 0.62));
  }
  FLAT.computeVertexNormals();
}
export function sack(p, [x, y, z], turn, seed = 0, size = 1) {
  const [w, h, d] = [0.3 + 0.03 * roll(seed), 0.105 + 0.015 * roll(seed + 1), 0.18 + 0.02 * roll(seed + 2)].map((v) => v * size);
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.12 * (roll(seed + 3) - 0.5), turn + 0.25 * (roll(seed + 4) - 0.5), 0.14 * (roll(seed + 5) - 0.5), 'YXZ')).scale(new THREE.Vector3(w, h, d)).setPosition(x, y + h * 0.9, z);
  const pale = 0.68 + 0.5 * roll(seed + 6);
  p.as(CLOTH).add(FLAT, m, SACK.map((c, i) => c * pale * (i === 1 ? 0.96 + 0.08 * roll(seed + 7) : 1)), 0.45);
}

// En mur av sekker fra a til b, i lag. ground sier hvor høyt den står der.
export function sacks(p, a, b, rows, ground, seed = 0) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const turn = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (let k = 0; k < rows; k++) {
    const n = Math.max(1, Math.round(long / 0.54) - (k % 2));
    for (let i = 0; i < n; i++) {
      if (k === rows - 1 && rows > 1 && roll(seed + i * 7) < 0.22) continue; // noen mangler på toppen
      const t = (i + 0.5 + (k % 2 ? 0.02 : 0)) / n;
      const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      sack(p, [x, ground(x, z) + k * 0.185 - 0.03, z], turn, seed + k * 31 + i * 9);
    }
  }
}

// Ståltråd med pigger, i en slapp bue.
export function barbs(p, a, b, low = 0.1, seed = 0) {
  const q = p.as(IRON);
  const long = V(a).distanceTo(V(b));
  const at = (t) => { const o = mix(a, b, t); o[1] -= low * 4 * t * (1 - t); return o; };
  const n = Math.max(3, Math.round(long / 0.5));
  for (let i = 0; i < n; i++) q.rod(at(i / n), at((i + 1) / n), 0.009, RUST, 3);
  for (let i = 1; i < long / 0.24; i++) {
    const [x, y, z] = at((i * 0.24) / long);
    const s = 0.055;
    const c = roll(seed + i) * 3;
    q.rod([x - s * Math.cos(c), y - s, z - s * Math.sin(c)], [x + s * Math.cos(c), y + s, z + s * Math.sin(c)], 0.007, STEEL, 3);
  }
}

// Et stykke tøy som er revet i kanten. at(u, v) gir stedet, u langs festet og v nedover.
export function rag(p, at, tint, { wide = 6, tall = 4, torn = 0.3, seed = 0, kind = CLOTH } = {}) {
  const q = p.as(kind);
  const end = (i) => 1 - torn * roll(seed + i * 3);
  for (let i = 0; i < wide; i++) for (let j = 0; j < tall; j++) {
    const c = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
    q.quad(...c.map(([a, b]) => at(a / wide, (b / tall) * end(a))), shade(tint, 0.8 + 0.4 * roll(seed + i * 5 + j)), c.map(([a, b]) => [(a / wide) * 0.4, (b / tall) * 0.4]));
  }
}

// En plate av bølgeblikk mellom fire hjørner, rusten nederst.
export function sheet(p, a, b, c, d, seed = 0, tint = STEEL) {
  const q = p.as(IRON);
  const n = 9;
  const [A, B, C, D] = [a, b, c, d].map(V);
  const up = B.clone().sub(A).cross(D.clone().sub(A)).normalize().multiplyScalar(0.022);
  const at = (t, low) => (low ? D.clone().lerp(C, t) : A.clone().lerp(B, t)).addScaledVector(up, Math.round(t * n) % 2 ? 1 : -1).toArray();
  for (let i = 0; i < n; i++) { const rust = shade(RUST, 0.7 + 0.5 * roll(seed + i)); const [t, u] = [i / n, (i + 1) / n]; q.quad(at(t, true), at(u, true), at(u), at(t), [rust, rust, mix(rust, tint, 0.65), mix(rust, tint, 0.65)]); }
}

// Hodeskallen til et stort, hornet dyr, som en advarsel. face er veien den ser.
export function skull(p, [x, y, z], face, size = 1) {
  const m = new THREE.Matrix4().makeRotationY(face).scale(new THREE.Vector3(size, size, size)).setPosition(x, y, z);
  const put = (r, [a, b, c], [u, v, w], tint = BONE) => p.as(CLAY).add(new THREE.SphereGeometry(r, 10, 7), m.clone().multiply(new THREE.Matrix4().makeScale(u, v, w).setPosition(a, b, c)), tint, 0.4);
  const to = (list) => new THREE.Vector3(...list).applyMatrix4(m).toArray();
  put(0.2, [0, 0.06, 0], [1, 0.85, 0.75]);
  put(0.13, [0, -0.17, 0.05], [0.85, 1.55, 0.7]);
  put(0.075, [0, -0.36, 0.08], [1.1, 0.7, 0.8], shade(BONE, 0.85));
  for (const s of [-1, 1]) {
    put(0.058, [s * 0.09, 0.02, 0.125], [1, 0.9, 0.6], [0.06, 0.04, 0.03]);
    put(0.02, [s * 0.035, -0.33, 0.135], [1, 1.6, 0.6], [0.08, 0.05, 0.04]);
    const horn = [[0.16, 0.12, 0], [0.34, 0.16, 0], [0.5, 0.28, 0.03], [0.55, 0.46, 0.08], [0.5, 0.6, 0.12]];
    for (let i = 0; i < 4; i++) p.as(CLAY).tube(to([s * horn[i][0], horn[i][1], horn[i][2]]), to([s * horn[i + 1][0], horn[i + 1][1], horn[i + 1][2]]), size * (0.058 - i * 0.012), shade(i < 2 ? BONE : [0.8, 0.68, 0.5], 0.8), 7, size * (0.046 - i * 0.0125));
  }
}

// Delene i tårnet og på dekkene. De andre delene er som i jungelen.
export const ROUGH = {
  gulv(p) { // ujevne bord, lagt i en fart. Ingen av dem stikker opp over der føttene er
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.286;
      const [w, long, off] = [0.262 + 0.03 * roll(i + 2), 1.9 + 0.12 * roll(i * 3), 0.05 * (roll(i * 7) - 0.5)];
      p.box([x, -0.045 - 0.012 * roll(i * 5), off], [w, 0.075, long], { tint: shade(i === 2 || i === 5 ? DARK : GREY, 0.72 + 0.4 * roll(i * 11)), skew: 0.05, seed: i + 1, turn: new THREE.Matrix4().makeRotationY(0.018 * (roll(i * 13) - 0.5)) });
      for (const z of [-0.78, 0.78]) p.as(IRON).add(new THREE.IcosahedronGeometry(0.016, 0), new THREE.Matrix4().makeTranslation(x + 0.05 * (roll(i + z) - 0.5), -0.004, z), RUST, 0.4);
    }
    // En plate av jern over et hull.
    p.as(IRON).box([0.55, -0.004, 0.35], [0.5, 0.012, 0.42], { tint: RUST, turn: new THREE.Matrix4().makeRotationY(0.14) });
    for (const z of [-0.78, 0.78]) beam(p, [-1.04, -0.17, z], [1.04, -0.17, z], 0.09, z, BARK, 7);
  },
  stige(p) {
    for (const s of [-1, 1]) beam(p, [s * 0.36, -0.02, 0], [s * 0.36, 2.3, 0], 0.056, s + 4, BARK, 7);
    for (let i = 0; i < 8; i++) {
      const y = 0.2 + i * 0.27;
      const tip = 0.05 * (roll(i * 3) - 0.5);
      p.tube([-0.45, y - tip, 0.01], [0.47, y + tip, 0.01], 0.04, shade(i === 4 ? RAW : GREY, 0.7 + 0.4 * roll(i)), 6);
      for (const s of [-1, 1]) p.tube([s * 0.36 - 0.045, y + s * tip * 0.8, 0], [s * 0.36 + 0.045, y + s * tip * 0.8, 0], 0.064, shade(CORD, 0.7 + 0.3 * roll(i + s)), 7);
    }
  },
  lykt(p) { // en oljelampe av jern på en krokete påle
    stake(p, [0, 0, 0], [0.02, 1.4, 0], 0.05, 2);
    p.as(IRON).tube([-0.03, 1.2, 0], [0.32, 1.27, 0], 0.018, RUST, 6);
    p.as(IRON).tube([0.3, 1.25, 0], [0.3, 1.1, 0], 0.008, STEEL, 4);
    p.add(new THREE.SphereGeometry(0.075, 10, 7), new THREE.Matrix4().makeScale(1, 1.25, 1).setPosition(0.3, 0.97, 0), [9, 4.4, 1.2], 0.05);
    for (const [y, r, t] of [[1.09, 0.03, 0.09], [0.85, 0.095, 0.08]]) p.as(IRON).tube([0.3, y - 0.025, 0], [0.3, y + 0.025, 0], r + 0.05, RUST, 9, t);
    for (let i = 0; i < 5; i++) { const a = i * 1.257; p.as(IRON).rod([0.3 + 0.092 * Math.cos(a), 0.86, 0.092 * Math.sin(a)], [0.3 + 0.078 * Math.cos(a), 1.09, 0.078 * Math.sin(a)], 0.007, STEEL, 3); }
    bind(p, [0, 1.2, 0], 0.056, 'y', 4);
  },
  sprett(p) { // en duk spent i en ring av jern, med lapper
    p.as(CLOTH).add(new THREE.CylinderGeometry(0.86, 0.86, 0.04, 26), new THREE.Matrix4().makeTranslation(0, 0.26, 0), [0.75, 0.9, 0.55], 0.4);
    p.as(CLOTH).add(new THREE.CylinderGeometry(0.4, 0.4, 0.045, 18), new THREE.Matrix4().makeTranslation(0, 0.262, 0), [2.6, 1.0, 0.3], 0.4);
    p.as(IRON).add(new THREE.TorusGeometry(0.9, 0.045, 7, 26).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 0.25, 0), RUST, 0.3);
    for (let i = 0; i < 18; i++) { const a = i * 0.349; p.rod([Math.cos(a) * 0.83, 0.285, Math.sin(a) * 0.83], [Math.cos(a + 0.09) * 0.95, 0.25, Math.sin(a + 0.09) * 0.95], 0.013, CORD, 4); }
    for (let i = 0; i < 6; i++) { const a = i * 1.047; stake(p, [Math.cos(a) * 0.9, 0.3, Math.sin(a) * 0.9], [Math.cos(a) * 1.02, -0.2, Math.sin(a) * 1.02], 0.05, i); }
  },
};

// Samme materiale som den frie byggingen, men hver del kan være laget av sitt.
export function rough(plank, more = { relief: 0.024, moss: 0.05, worn: 0.4 }) {
  const m = gritMany(plank, { pale: 0.84, bright: 3 });
  m.vertexShader = m.vertexShader.replace('vTint = tint * tone;', 'vTint = tint;');
  rich(m, { ...more, kinds: true });
  m.vertexShader = m.vertexShader.replace(/vTint = (tint - vec3\([^;]*\));/, 'vTint = ($1) * tone;');
  return m;
}
