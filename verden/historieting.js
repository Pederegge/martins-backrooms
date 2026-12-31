// Tingene man bare får i historien, én for hver bane, se STORY i varer.js. Den niende er en pels, og den er i monstre/drakt.js.
// Hattene har null midt oppå hodet, dyrene mellom føttene, og øynene er målt ut fra e som resten av SHAPES i pynt-paa.js. Alt er i meter, y er opp og z er fram.
import * as THREE from 'three';
import { paint } from './formfarge.js';
import { rollB as roll } from './smaatt.js';

const V = (p) => new THREE.Vector3(...p);
export const ball = (r, [x, y, z], [a, b, c] = [1, 1, 1], n = 18) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(a, b, c).translate(x, y, z);
export const tube = (points, r, n = 10, around = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(V)), n, r, around);
const [low, high] = [new THREE.Color(), new THREE.Color()];
export const mix = (a, b, t) => `#${low.set(a).lerp(high.set(b), Math.min(1, Math.max(0, t))).getHexString()}`;
const step = (t, n = 6) => Math.round(Math.min(1, Math.max(0, t)) * n) / n; // få farger, så det går fort å lese dem
export const lathe = (points, n = 40) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);

// Som paint, men fargen går jevnt over i den neste i stedet for å bytte ved kanten av hver trekant. tone svarer med 0 til 1 mellom de to fargene.
export function soft(g, from, to, tone) {
  const out = paint(g, '#ffffff', 0);
  const { position: at, color } = out.attributes;
  low.set(from); high.set(to);
  const c = new THREE.Color();
  for (let i = 0; i < at.count; i++) { c.lerpColors(low, high, Math.min(1, Math.max(0, tone(at.getX(i), at.getY(i), at.getZ(i))))); color.setXYZ(i, c.r, c.g, c.b); }
  return out;
}

// Et rør som smalner av. r(t) er tykkelsen fra 0 til 1.
export function taper(points, r, n = 18, around = 8) {
  const line = new THREE.CatmullRomCurve3(points.map(V));
  const g = new THREE.TubeGeometry(line, n, 1, around);
  const at = g.attributes.position;
  for (let k = 0; k < at.count; k++) {
    const t = Math.floor(k / (around + 1)) / n;
    const p = line.getPointAt(t);
    const wide = r(t);
    at.setXYZ(k, p.x + (at.getX(k) - p.x) * wide, p.y + (at.getY(k) - p.y) * wide, p.z + (at.getZ(k) - p.z) * wide);
  }
  g.computeVertexNormals();
  return g;
}

// En plate med runde hjørner og en skrå kant som fanger lyset.
function slab(w, h, d, round = 0.012, edge = 0.004) {
  const [a, b] = [w / 2 - edge, h / 2 - edge];
  const s = new THREE.Shape();
  s.moveTo(-a + round, -b);
  s.lineTo(a - round, -b); s.quadraticCurveTo(a, -b, a, -b + round);
  s.lineTo(a, b - round); s.quadraticCurveTo(a, b, a - round, b);
  s.lineTo(-a + round, b); s.quadraticCurveTo(-a, b, -a, b - round);
  s.lineTo(-a, -b + round); s.quadraticCurveTo(-a, -b, -a + round, -b);
  return new THREE.ExtrudeGeometry(s, { depth: d - 2 * edge, bevelEnabled: true, bevelSize: edge, bevelThickness: edge, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -d / 2 + edge);
}
export const flat = (points, depth, edge = 0.002) => {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y));
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: edge, bevelThickness: edge, bevelSegments: 1 });
};
export const look = (x, y, z, r, white = '#ffffff') => [paint(ball(r, [x, y, z], [1, 1, 1], 14), '#14101c', 0), paint(ball(r * 0.36, [x + r * 0.25, y + r * 0.42, z + r * 0.78], [1, 1, 1], 8), white, 0)];

const HATS = {
  // Labyrinten: en lue av den gule tapeten, med det grønne skiltet alle leter etter.
  exithatt: () => {
    const parts = [];
    const paper = (x, y, z) => { const a = Math.atan2(x, z) * 9.55; const s = Math.abs(Math.sin(a)); const stain = Math.sin(x * 31 + 2) * Math.sin(z * 27 + y * 40) > 0.62; return mix(s > 0.86 ? '#a98f2e' : s < 0.22 ? '#f0dc7c' : '#dcc04c', '#6e5a1c', stain ? 0.42 : y < 0.02 ? 0.3 : 0); };
    parts.push(paint(new THREE.SphereGeometry(0.15, 60, 16, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.72, 1), paper, 0.05));
    parts.push(soft(new THREE.TorusGeometry(0.15, 0.013, 10, 48).rotateX(Math.PI / 2).translate(0, 0.008, 0), '#4e3818', '#a07c40', (x, y) => (y + 0.005) / 0.026));
    for (const s of [-1, 1]) parts.push(paint(new THREE.CylinderGeometry(0.0085, 0.0085, 0.06, 10).translate(s * 0.075, 0.108, 0), '#8f979c', 0), paint(new THREE.CylinderGeometry(0.018, 0.021, 0.012, 14).translate(s * 0.075, 0.091, 0), '#5c646a', 0));
    const y = 0.2;
    parts.push(paint(slab(0.3, 0.135, 0.044, 0.016, 0.007).translate(0, y, 0), (px, py) => (py > y + 0.05 ? '#cfd6d4' : py < y - 0.055 ? '#6b7472' : '#9aa3a1'), 0.04));
    for (const s of [-1, 1]) {
      const side = (g) => { if (s < 0) g.rotateY(Math.PI); return g.translate(0, y, 0); };
      parts.push(paint(side(slab(0.272, 0.107, 0.006, 0.009, 0.002).translate(0, 0, 0.022)), (px, py) => (Math.abs(py - y) < 0.036 ? '#12a852' : '#0b7f3e'), 0));
      const bar = (w, h, x, v, turn = 0) => parts.push(paint(side(slab(w, h, 0.006, 0.002, 0.0012).rotateZ(turn).translate(x, v, 0.0275)), '#f2fff4', 0));
      const x = [-0.095, -0.033, 0.021, 0.076];
      bar(0.013, 0.07, x[0] - 0.015, 0); for (const v of [-0.0285, 0, 0.0285]) bar(v ? 0.043 : 0.036, 0.013, x[0], v);
      bar(0.0135, 0.082, x[1], 0, 0.56); bar(0.0135, 0.082, x[1], 0, -0.56);
      bar(0.014, 0.07, x[2], 0); bar(0.014, 0.07, x[3], 0); bar(0.05, 0.013, x[3], 0.0285);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(paint(side(ball(0.0042, [a * 0.142, b * 0.06, 0.02], [1, 1, 0.6], 8)), '#e9eeee', 0));
    }
    return parts;
  },
  // Den ruinerte byen: en skitten veikjegle som en slyngplante har tatt.
  kjegle: () => {
    const parts = [];
    const wear = (x, y, z) => { const a = Math.atan2(x, z); const band = (y > 0.115 && y < 0.17) || (y > 0.215 && y < 0.252); const dirt = 0.6 * step((0.1 - y) / 0.1) + (Math.sin(a * 5 + y * 70) * Math.sin(a * 3 - y * 41 + 1) > 0.5 ? 0.35 : 0); return mix(band ? '#f1f0e6' : y > 0.318 ? '#ff8a3a' : '#ff5a12', '#4a3324', dirt); };
    parts.push(paint(lathe([[0.128, 0.022], [0.126, 0.03], [0.11, 0.075], [0.096, 0.115], [0.0945, 0.117], [0.076, 0.168], [0.0745, 0.17], [0.06, 0.213], [0.059, 0.217], [0.047, 0.25], [0.046, 0.254], [0.03, 0.3], [0.024, 0.318], [0.027, 0.323], [0.026, 0.332], [0.017, 0.334], [0.015, 0.322], [0.012, 0.3]], 44), wear, 0.04));
    parts.push(paint(slab(0.33, 0.33, 0.03, 0.045, 0.009).rotateX(Math.PI / 2).translate(0, 0.012, 0), (x, y, z) => mix(y > 0.018 ? '#e24a10' : '#8e2f10', '#3c2a20', Math.sin(x * 38 + 1) * Math.sin(z * 33) > 0.35 ? 0.45 : 0), 0.05));
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(paint(ball(0.013, [x * 0.128, 0.026, z * 0.128], [1, 0.5, 1], 10), '#7a2a10', 0));
    const vine = Array.from({ length: 22 }, (_, i) => { const t = i / 21; const a = 0.4 + t * 9.5; const y = 0.034 + 0.225 * t; const r = 0.128 - 0.36 * (y - 0.03) + 0.008; return [Math.sin(a) * r, y, Math.cos(a) * r]; });
    parts.push(paint(taper(vine, (t) => 0.0068 - 0.0035 * t, 90, 6), (x, y) => (Math.sin(y * 300) > 0 ? '#4c7a34' : '#3c6428'), 0));
    for (let i = 1; i < 21; i += 1) {
      const [x, y, z] = vine[i];
      const a = Math.atan2(x, z);
      const size = 0.75 + 0.5 * roll(i * 2.3);
      const leaf = new THREE.SphereGeometry(0.021 * size, 10, 7).scale(0.72, 0.16, 1.2).translate(0, 0, 0.018).rotateX(-0.7 + 0.9 * roll(i)).rotateY(a + (i % 2 ? 0.7 : -0.7)).translate(x, y, z);
      parts.push(paint(leaf, (px, py) => ['#5fa53e', '#7cc04c', '#4a8a34'][(i + (py > y ? 1 : 0)) % 3], 0));
    }
    return parts;
  },
  // Øya: bananeskene man gjemmer seg i. Noen kikker ut av hullet.
  banankasse: () => {
    const parts = [];
    const [w, h, d, mid] = [0.31, 0.19, 0.26, 0.092];
    const card = (x, y, z) => { const edge = Math.min(w / 2 - Math.abs(x), Math.min(d / 2 - Math.abs(z)) + 0.02, y - mid + h / 2, mid + h / 2 - y); return mix(mix('#c98f52', '#8b5a2c', step(1 - (y - mid + h / 2) / 0.09, 4) * 0.55), '#e7b981', edge < 0.006 ? 0.55 : 0); };
    // Fire vegger og en bunn, så man kan se ned i den.
    const wall = (g, at) => parts.push(paint(g.translate(...at), card, 0.06));
    for (const s of [-1, 1]) { wall(slab(w, h, 0.012, 0.004, 0.003), [0, mid, s * (d / 2 - 0.006)]); wall(slab(d, h, 0.012, 0.004, 0.003).rotateY(Math.PI / 2), [s * (w / 2 - 0.006), mid, 0]); }
    parts.push(paint(slab(w - 0.02, d - 0.02, 0.012, 0.004, 0.003).rotateX(Math.PI / 2).translate(0, 0.004, 0), '#6d4522', 0.05), paint(slab(w - 0.026, d - 0.026, 0.004, 0.004, 0.001).rotateX(Math.PI / 2).translate(0, 0.135, 0), '#3a2413', 0));
    // Klaffene, med bølgepapp i kanten.
    const flap = (long, deep, turn, out, at, way) => {
      const g = slab(long, deep, 0.008, 0.005, 0.002).translate(0, deep / 2, 0).rotateX(out).rotateY(way);
      parts.push(paint(g.translate(...at), (x, y) => mix('#d39a5c', '#8b5a2c', turn), 0.07));
    };
    flap(w - 0.012, 0.1, 0.05, 1.25, [0, mid + h / 2 - 0.004, d / 2 - 0.006], 0);
    flap(w - 0.012, 0.1, 0.25, 0.75, [0, mid + h / 2 - 0.004, -d / 2 + 0.006], Math.PI);
    flap(d - 0.012, 0.08, 0.15, 1.75, [w / 2 - 0.006, mid + h / 2 - 0.004, 0], Math.PI / 2);
    flap(d - 0.012, 0.08, 0.1, 1.05, [-w / 2 + 0.006, mid + h / 2 - 0.004, 0], -Math.PI / 2);
    // Hullet å bære i, med to øyne, og et stempel under.
    const front = d / 2;
    parts.push(paint(slab(0.15, 0.052, 0.004, 0.024, 0.001).translate(0, mid + 0.045, front + 0.001), '#8b5a2c', 0), paint(slab(0.138, 0.041, 0.004, 0.019, 0.001).translate(0, mid + 0.044, front + 0.0025), '#150d08', 0));
    for (const s of [-1, 1]) parts.push(paint(ball(0.0175, [s * 0.028, mid + 0.044, front + 0.001], [1, 1, 0.6], 14), '#fffbe8', 0), paint(ball(0.0088, [s * 0.028 + 0.004, mid + 0.044, front + 0.0105], [1, 1.15, 0.5], 10), '#1a1210', 0));
    const fruit = (at, turn, size, tilt = 0, thin = 1) => {
      const g = taper([[-0.062, 0.022, 0], [-0.036, -0.004, 0], [0, -0.014, 0], [0.036, -0.004, 0], [0.066, 0.028, 0]], (t) => 0.0165 * Math.sin(Math.PI * (0.13 + 0.77 * t)) ** 0.7, 16, 6);
      return paint(g.scale(size, size, size * thin).rotateZ(tilt).rotateY(turn).translate(...at), (x, y, z) => (Math.sin((x - at[0]) * 120) * Math.sin(y * 190) > 0.86 ? '#7a4a12' : '#ffd23a'), 0.04);
    };
    const stamp = (g) => paint(g, '#5d3414', 0);
    for (const s of [-1, 1]) parts.push(stamp(slab(0.17, 0.004, 0.003, 0.001, 0.0008).translate(0, mid - 0.034 + s * 0.037, front + 0.0012)));
    parts.push(paint(taper([[-0.05, 0.016, 0], [-0.028, -0.008, 0], [0, -0.015, 0], [0.028, -0.008, 0], [0.054, 0.02, 0]], (t) => 0.014 * Math.sin(Math.PI * (0.13 + 0.77 * t)) ** 0.7, 16, 6).scale(1.15, 1.15, 0.25).translate(0, mid - 0.034, front + 0.002), '#5d3414', 0));
    // Teipen over fronten, og bananene.
    parts.push(paint(slab(0.034, 0.075, 0.003, 0.002, 0.0008).rotateZ(0.06).translate(0.122, mid - 0.055, front + 0.0014), '#e5d3a0', 0.05));
    parts.push(fruit([-0.052, 0.212, 0.02], 0.5, 1.6, 0.35), fruit([0.01, 0.228, -0.03], -0.4, 1.7, -0.25), fruit([0.062, 0.21, 0.03], 0.2, 1.6, 0.5), fruit([0.0, 0.196, 0.064], 0.1, 1.5, 0));
    return parts;
  },
  // Arenaen: hjelmen til en som vant. Hamret bronse, med kinnplater og en kam av rød hestetagl.
  gladiatorhjelm: () => {
    const parts = [];
    // Hamret: små bulker, mørkest nederst og langs kammen, og et lyst drag på skrå.
    const metal = (x, y, z) => { const a = Math.atan2(x, z); return 0.46 + 0.17 * Math.sin(a * 9 + y * 30) * Math.sin(y * 75 + a * 3) + 0.5 * Math.max(0, 1 - Math.abs(y - 0.105 + 0.12 * x) / 0.03) - 0.45 * Math.max(0, 1 - Math.abs(x) / 0.035) - 0.4 * Math.max(0, 1 - y / 0.05); };
    parts.push(soft(new THREE.SphereGeometry(0.17, 54, 20, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.98, 1.03), '#6e3d12', '#ffd678', metal));
    // Bremmen er bredest foran og bak.
    const brim = lathe([[0.166, 0.012], [0.19, 0.008], [0.206, 0.001], [0.208, -0.005], [0.2, -0.007], [0.166, 0.0]], 56);
    const at = brim.attributes.position;
    for (let i = 0; i < at.count; i++) { const z = at.getZ(i); at.setZ(i, z * 1.06); at.setY(i, at.getY(i) - 0.35 * Math.max(0, -z - 0.08) ** 1.2); }
    brim.computeVertexNormals();
    parts.push(soft(brim, '#7e4a16', '#f6c65c', (x, y, z) => (y + 0.35 * Math.max(0, -z - 0.08) ** 1.2 + 0.006) / 0.016));
    parts.push(paint(new THREE.TorusGeometry(0.172, 0.008, 8, 56).rotateX(Math.PI / 2).scale(1, 1, 1.03).translate(0, 0.02, 0), '#7a4a1a', 0));
    for (let i = 0; i < 18; i++) { const a = ((i + 0.5) / 18) * 2 * Math.PI; parts.push(paint(ball(0.0082, [0.176 * Math.sin(a), 0.041, 0.181 * Math.cos(a)], [1, 1, 1], 9), i % 3 ? '#ffe39a' : '#d9a03c', 0)); }
    // Platen i panna, med en liten sol.
    const brow = (g) => g.rotateX(-0.56).translate(0, 0.086, 0.147);
    parts.push(paint(brow(flat([[-0.055, -0.034], [0.055, -0.034], [0.046, 0.02], [0, 0.05], [-0.046, 0.02]], 0.007, 0.004)), (x, y) => (y > 0.1 ? '#ffe08a' : '#dba03a'), 0));
    const sun = Array.from({ length: 24 }, (_, i) => { const r = i % 2 ? 0.013 : 0.026; return [r * Math.sin((i * Math.PI) / 12), r * Math.cos((i * Math.PI) / 12)]; });
    parts.push(paint(brow(flat(sun, 0.004, 0.0015).translate(0, 0, 0.012)), '#8a1420', 0), paint(brow(ball(0.0095, [0, 0, 0.02], [1, 1, 0.6], 12)), '#ffe9a8', 0));
    // Kinnplatene er korte, så ansiktet synes.
    for (const s of [-1, 1]) {
      const plate = flat([[-0.036, 0.01], [0.038, 0.01], [0.034, -0.05], [0.008, -0.092], [-0.022, -0.075]], 0.007, 0.004);
      parts.push(paint(plate.rotateY(s * Math.PI / 2).translate(s * 0.186 - (s < 0 ? 0.0 : 0.007), -0.004, 0.028), (x, y) => (y < -0.066 ? '#8a5a20' : '#d69a38'), 0.05), paint(ball(0.011, [s * 0.192, -0.008, 0.028], [0.7, 1, 1], 10), '#ffe39a', 0), paint(ball(0.0065, [s * 0.194, -0.052, 0.03], [0.7, 1, 1], 8), '#ffe39a', 0));
    }
    // Kammen: en skinne, og bust som blir lengst midt oppe.
    const arc = (a, r) => [0, r * Math.sin(a), 1.03 * r * Math.cos(a)];
    const from = 0.62; const to = 3.0;
    parts.push(paint(tube(Array.from({ length: 12 }, (_, i) => arc(from + ((to - from) * i) / 11, 0.176)), 0.014, 30, 8), (x, y, z) => (y > 0.175 ? '#f0c258' : '#a56a24'), 0.03));
    for (let i = 0; i < 46; i++) {
      const t = i / 45;
      const a = from + (to - from) * t;
      const long = 0.055 + 0.055 * Math.sin(Math.PI * (0.18 + 0.62 * t)) + 0.012 * roll(i * 3.7);
      for (const s of [-1, 0, 1]) {
        const tone = ['#c8141f', '#e83a30', '#9c0f1c'][(i + s + 1) % 3];
        const tuft = new THREE.ConeGeometry(0.0105, long, 5).translate(0, long / 2, 0).rotateX(Math.PI / 2 - a + 0.16 * (roll(i * 1.9 + s) - 0.5)).rotateZ(-s * 0.16);
        const [x, y, z] = arc(a, 0.182);
        parts.push(paint(tuft.translate(x + s * 0.009, y, z), (px, py, pz) => mix('#4a0610', tone, step(Math.hypot(py - y, pz - z) / (0.55 * long), 3)), 0));
      }
    }
    return parts;
  },
};

// Så mye høyere sitter de, så de ikke synker ned i pelsen.
const LIFTS = { exithatt: 0.02, kjegle: 0.03, banankasse: 0.03, gladiatorhjelm: 0.02 };

const THINGS = {
  // Kopiene: øynene som ikke skulle vært der. De ser hver sin vei.
  ekstraoyne: (e) => {
    const parts = [];
    const lid = new THREE.Color();
    for (const [x, y, z, r, dx, dy, iris] of [[0.004, 0.118, -0.016, 0.046, 0.1, 0.12, '#e8a01c'], [-0.105, 0.128, -0.052, 0.031, -0.45, -0.1, '#8fd43a'], [0.1, 0.138, -0.054, 0.026, 0.35, 0.3, '#8fd43a']]) {
      const at = [x, e.y + y, e.z + z];
      const turn = (g) => g.rotateX(-dy * 0.6).rotateY(dx * 0.6 + Math.atan2(x, 0.24)).translate(...at);
      const veins = (px, py, pz) => { const a = Math.atan2(py - at[1], px - at[0]); return Math.abs(Math.sin(a * 3.5 + 9 * Math.hypot(px - at[0], py - at[1]) / r)) < 0.09 ? '#d8655a' : '#fbf6e6'; };
      parts.push(paint(turn(new THREE.SphereGeometry(r, 24, 14)), veins, 0));
      const cap = (deep, k, colour) => parts.push(paint(turn(new THREE.SphereGeometry(r * k, 22, 6, 0, 2 * Math.PI, 0, deep).rotateX(Math.PI / 2)), colour, 0));
      cap(0.62, 1.012, '#3a2a10'); cap(0.55, 1.022, (px, py) => mix(iris, '#5a3208', py > at[1] ? 0.35 : 0)); cap(0.29, 1.035, '#0c0810');
      parts.push(paint(turn(ball(r * 0.15, [r * 0.24, r * 0.32, r * 0.95], [1, 1, 0.6], 8)), '#ffffff', 0));
      // Lokkene, i mørk hud, øverst og nederst.
      for (const [open, up] of [[0.95, 1], [2.45, -1]]) {
        const g = new THREE.SphereGeometry(r * 1.12, 20, 6, 0, 2 * Math.PI, up > 0 ? 0 : open, up > 0 ? open : Math.PI - open).rotateX(-0.28);
        parts.push(paint(turn(g), `#${lid.set(up > 0 ? '#5b3a3f' : '#6e494c').getHexString()}`, 0.12));
      }
      parts.push(paint(turn(new THREE.TorusGeometry(r * 1.06, r * 0.13, 7, 26).rotateX(0.1).translate(0, 0, -r * 0.25)), '#43282e', 0.1));
    }
    return parts;
  },
  // Havet: en liten blekksprut som holder seg fast i skulderen.
  blekksprut: () => {
    const skin = (x, y) => (y - 0.02) / 0.19;
    const parts = [soft(ball(0.066, [0, 0.138, -0.012], [1, 1.12, 1.05], 30).rotateX(-0.12), '#c8345c', '#ff8a6a', skin), soft(ball(0.05, [0, 0.07, 0.006], [1.08, 0.86, 1], 22), '#c8345c', '#ff8a6a', skin)];
    // Flekkene ligger som små skiver på hodet.
    for (const [a, v, r] of [[0.5, 1.02, 0.013], [-0.42, 1.12, 0.01], [0.05, 1.3, 0.0085], [1.25, 0.6, 0.014], [-1.3, 0.62, 0.012], [1.9, 0.95, 0.013], [-2.1, 0.9, 0.015], [2.9, 0.65, 0.014], [-1.1, 1.05, 0.0085], [3.0, 1.15, 0.01], [2.4, 0.3, 0.01], [-2.7, 0.3, 0.01]]) parts.push(paint(ball(1, [0, 0, 0], [r, r, 0.004], 12).rotateX(-v).rotateY(a).translate(0.0645 * Math.cos(v) * Math.sin(a), 0.136 + 0.073 * Math.sin(v), -0.029 + 0.0685 * Math.cos(v) * Math.cos(a)), '#ffc2a2', 0));
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * 2 * Math.PI;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const bend = i % 2 ? 1 : -1;
      const out = (r, y, t = 0) => [s * r + bend * t * c, y, c * r - bend * t * s];
      const arm = [out(0.026, 0.055), out(0.056, 0.026), out(0.08, 0.012, 0.006), out(0.1, 0.018, 0.022), out(0.098, 0.036, 0.036), out(0.084, 0.034, 0.034)];
      parts.push(soft(taper(arm, (t) => 0.0165 * (1 - t) ** 0.75 + 0.0035, 20, 10), '#a82450', '#f2646c', (x, y) => y / 0.045));
      const line = new THREE.CatmullRomCurve3(arm.map(V));
      for (const t of [0.72, 0.82, 0.92]) { const p = line.getPoint(t); parts.push(paint(ball(0.0052 * (1.25 - t * 0.5), [p.x + s * 0.007, p.y + 0.004, p.z + c * 0.007], [1, 1, 1], 7), '#ffe2d6', 0)); }
    }
    for (const s of [-1, 1]) {
      parts.push(paint(ball(0.026, [s * 0.031, 0.098, 0.036], [1, 1.08, 0.9], 20), '#fffaf0', 0), paint(ball(0.0175, [s * 0.03, 0.097, 0.0475], [1, 1.12, 0.75], 16), '#2a1230', 0), paint(ball(0.0062, [s * 0.03 + 0.006, 0.106, 0.0595], [1, 1, 0.7], 8), '#ffffff', 0), paint(ball(0.003, [s * 0.03 - 0.006, 0.09, 0.0605], [1, 1, 0.7], 6), '#ffd9e6', 0));
      parts.push(paint(ball(0.0085, [s * 0.05, 0.072, 0.045], [1.2, 0.7, 0.5], 8), '#ff9d9d', 0));
    }
    parts.push(paint(tube([[-0.009, 0.07, 0.054], [0, 0.0655, 0.0565], [0.009, 0.07, 0.054]], 0.0022, 8, 5), '#5a1430', 0));
    return parts;
  },
  // De skjeve husene: en bamse noen har lappet sammen. Det ene øyet er en knapp.
  lappebamse: () => {
    const plush = (g, dark = 0) => soft(g, '#7a4c24', '#c9925a', (x, y, z) => 0.68 - 2.2 * dark + 0.22 * Math.sin(x * 95 + z * 40) * Math.sin(y * 88 + z * 60) + 1.1 * (z - 0.01) + (y < 0.1 ? 1.6 : 0.6) * (y - 0.07));
    const parts = [plush(ball(0.052, [0, 0.062, -0.004], [1, 1.12, 0.92], 26)), plush(ball(0.054, [0, 0.152, 0.006], [1.08, 0.96, 0.96], 28))];
    parts.push(paint(ball(0.034, [0, 0.058, 0.022], [0.95, 1.12, 0.75], 20), '#dcb27a', 0.05), paint(ball(0.0265, [0, 0.139, 0.046], [1.15, 0.86, 0.85], 18), '#e6c48e', 0.04));
    parts.push(paint(ball(0.0095, [0, 0.149, 0.0685], [1.3, 0.85, 0.7], 12), '#2b1a18', 0), paint(ball(0.0026, [0.003, 0.152, 0.075], [1.4, 0.8, 0.5], 6), '#ffffff', 0));
    parts.push(paint(tube([[0, 0.143, 0.0705], [0, 0.133, 0.07]], 0.0016, 3, 5), '#2b1a18', 0), paint(tube([[-0.012, 0.13, 0.0665], [-0.004, 0.1275, 0.069], [0, 0.133, 0.07], [0.004, 0.1275, 0.069], [0.012, 0.13, 0.0665]], 0.0016, 12, 5), '#2b1a18', 0));
    for (const s of [-1, 1]) {
      parts.push(plush(ball(0.0215, [s * 0.043, 0.193, -0.002], [1, 1, 0.55], 16), 0.1), paint(ball(0.0135, [s * 0.043, 0.192, 0.0075], [1, 1, 0.4], 12), s < 0 ? '#e6c48e' : '#7fa8c8', 0.05));
      parts.push(plush(taper([[s * 0.042, 0.092, 0.004], [s * 0.066, 0.07, 0.016], [s * 0.066, 0.046, 0.034]], (t) => 0.0165 + 0.002 * Math.sin(Math.PI * t), 12, 10), 0.06), plush(ball(0.0175, [s * 0.066, 0.045, 0.035], [1, 1, 1], 12), 0.06));
      parts.push(plush(taper([[s * 0.026, 0.026, 0.012], [s * 0.036, 0.018, 0.04], [s * 0.039, 0.02, 0.058]], () => 0.0195, 10, 10), 0.02), paint(ball(0.021, [s * 0.039, 0.022, 0.06], [1, 1.12, 0.6], 16), '#dcb27a', 0.04));
    }
    // Det vanlige øyet, og knappen med kryss.
    parts.push(...look(-0.0215, 0.165, 0.05, 0.0092));
    const button = (g) => g.rotateX(-0.12).rotateY(0.3).translate(0.0235, 0.166, 0.054);
    parts.push(paint(button(new THREE.CylinderGeometry(0.0135, 0.0135, 0.005, 20).rotateX(Math.PI / 2)), '#2f6f9c', 0), paint(button(new THREE.TorusGeometry(0.0122, 0.0024, 6, 20).translate(0, 0, 0.0025)), '#56a0cc', 0));
    for (const t of [0.785, -0.785]) parts.push(paint(button(new THREE.CapsuleGeometry(0.0013, 0.011, 3, 6).rotateZ(t).translate(0, 0, 0.0038)), '#f3e7cc', 0));
    // Lappen på magen, og stingene.
    const patch = (g) => g.rotateX(0.1).rotateY(0.42).translate(0.024, 0.062, 0.0465);
    parts.push(paint(patch(slab(0.033, 0.036, 0.004, 0.004, 0.0015)), (x, y) => ((Math.floor(x * 130) + Math.floor(y * 130)) % 2 ? '#c8413c' : '#e8d8b8'), 0));
    const sting = (g, tone = '#2b1a18') => parts.push(paint(g, tone, 0));
    for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { sting(patch(new THREE.CapsuleGeometry(0.0011, 0.007, 2, 5).rotateZ(Math.PI / 2).translate(s * 0.0165, k * 0.011, 0.003))); sting(patch(new THREE.CapsuleGeometry(0.0011, 0.007, 2, 5).translate(k * 0.01, s * 0.018, 0.003))); }
    const seam = (a) => { const [y, z] = [0.152 + 0.0525 * Math.sin(a), 0.006 + 0.0525 * Math.cos(a)]; return [y, z]; };
    for (let i = 0; i < 7; i++) { const a = 0.62 + i * 0.17; const [y, z] = seam(a); sting(new THREE.CapsuleGeometry(0.0011, 0.009, 2, 5).rotateZ(Math.PI / 2 + (i % 2 ? 0.25 : -0.25)).translate(0, y, z)); }
    // Litt fyll som stikker ut av det ene øret.
    for (const [x, y, z, r] of [[0.058, 0.207, 0.002, 0.0085], [0.066, 0.201, -0.001, 0.0065], [0.055, 0.214, -0.002, 0.006]]) parts.push(paint(ball(r, [x, y, z], [1, 1, 1], 8), '#f6f0e2', 0.05));
    return parts;
  },
  // Stormen: en sur, liten tordensky som henger over skulderen.
  tordensky: () => {
    const parts = [];
    const grey = (x, y, z) => (y - 0.1) / 0.11 + 6 * (z - 0.03) * (y - 0.12);
    for (const [x, y, z, r, k] of [[0, 0.158, 0, 0.056, 28], [-0.058, 0.142, 0.002, 0.04, 22], [0.06, 0.145, -0.002, 0.043, 22], [-0.03, 0.188, -0.012, 0.039, 20], [0.032, 0.192, -0.006, 0.044, 22], [-0.09, 0.132, -0.004, 0.024, 16], [0.094, 0.134, 0.002, 0.026, 16], [0.012, 0.135, -0.034, 0.038, 18], [-0.02, 0.128, 0.026, 0.034, 18], [0.03, 0.127, 0.022, 0.034, 18]]) parts.push(soft(ball(r, [x, y, z], [1, 0.92, 1], k), '#343e58', '#b9c4d8', grey));
    const bolt = flat([[0.012, 0.052], [-0.019, 0.002], [-0.003, 0.002], [-0.016, -0.05], [0.021, 0.013], [0.004, 0.013], [0.024, 0.052]], 0.008, 0.0025);
    parts.push(paint(bolt.translate(0.006, 0.062, -0.002), (x, y) => (y > 0.07 ? '#ffb81c' : '#ffe24a'), 0));
    parts.push(paint(flat([[0.012, 0.052], [-0.019, 0.002], [-0.003, 0.002], [-0.016, -0.05], [0.021, 0.013], [0.004, 0.013], [0.024, 0.052]], 0.006, 0.002).scale(0.55, 0.55, 1).rotateY(0.5).translate(-0.062, 0.084, 0.006), '#ffe24a', 0));
    for (const [x, y, z, s] of [[-0.036, 0.058, 0.016, 1], [0.05, 0.078, 0.018, 0.9], [0.08, 0.055, -0.004, 1], [-0.085, 0.07, -0.01, 0.8], [0.045, 0.03, -0.012, 0.85], [-0.03, 0.022, -0.012, 0.75]]) parts.push(paint(ball(0.0078 * s, [x, y, z], [1, 1, 1], 9), '#3fa4e8', 0), paint(new THREE.ConeGeometry(0.0072 * s, 0.017 * s, 9).translate(x, y + 0.0115 * s, z), '#7cc8f4', 0));
    for (const s of [-1, 1]) {
      parts.push(paint(ball(0.0145, [s * 0.026, 0.155, 0.0525], [1, 1.1, 0.65], 16), '#fbfcff', 0), paint(ball(0.0082, [s * 0.0235, 0.152, 0.0605], [1, 1.1, 0.6], 12), '#141526', 0), paint(ball(0.003, [s * 0.0235 + 0.003, 0.156, 0.0655], [1, 1, 0.6], 6), '#ffffff', 0));
      parts.push(paint(new THREE.CapsuleGeometry(0.0042, 0.022, 4, 8).rotateZ(Math.PI / 2 + s * 0.42).translate(s * 0.026, 0.174, 0.0575), '#232a42', 0));
    }
    parts.push(paint(tube([[-0.012, 0.131, 0.0605], [0, 0.1365, 0.0615], [0.012, 0.131, 0.0605]], 0.0024, 8, 6), '#1c2238', 0));
    return parts;
  },
};

export const FIXED = ['blekksprut', 'lappebamse', 'tordensky']; // de på skulderen er like på alle apene
const bare = (g) => { g.deleteAttribute('uv'); return g; };
export const STORY_SHAPES = {
  ...Object.fromEntries(Object.entries(HATS).map(([name, make]) => [name, (e) => make().map((g) => bare(g).rotateX(-0.08).translate(0, e.y + 0.185 + LIFTS[name], e.z - 0.19))])),
  ...Object.fromEntries(Object.entries(THINGS).map(([name, make]) => [name, (e) => make(e).map(bare)])),
};
