// Formene til samleboka: permer av bark, mose, røtter, sopper og blader. Alt i barken er én form, og alt med tegning på er en annen.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { paint } from './formfarge.js';
import { GLOW, H, LEAVES, SIDE, TAB, TALL, W, WHOLE, dice, tabAt } from './samlebok-tegn.js';

export const [WIDE, HIGH] = [1.28, 0.8];    // sidene, i meter
export const UP = 0.76;                     // midten av boka over gulvet, omtrent der øynene er
export const OUT = 0.38;                    // og ut fra veggen
export const LEAN = -0.3;                   // så mye den heller bakover
const LEAF = 0.175;                         // så stor er en fane
const V = (...a) => new THREE.Vector3(...a);

// Sidene bukter seg opp fra ryggen og ned mot kanten.
export const bulge = (x) => 0.02 + 0.045 * Math.sin(Math.PI * Math.min(1, Math.abs(x) / (WIDE / 2)) ** 0.55);
// Der fanen står, på boka. Den første halvdelen er til venstre.
export const tabSpot = (i) => V((i < SIDE ? -1 : 1) * (WIDE / 2 + LEAF * 0.42), 0.314 - (i % SIDE) * 0.157, 0.04);

// Setter en form til å vise en firkant av tegningen.
function show(g, [x, y, w, h]) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * w) / WHOLE, 1 - (y + (1 - uv.getY(i)) * h) / H);
  return g;
}
// Soppene lyser fordi de viser et felt med én farge.
function lit(g, [x, y]) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, x / WHOLE, 1 - y / H);
  return g;
}

const MUSHROOMS = [[-0.52, -0.475, 0.07, 0.042], [-0.45, -0.49, 0.095, 0.026], [-0.585, -0.49, 0.085, 0.02], [0.47, -0.48, 0.085, 0.034], [0.545, -0.49, 0.07, 0.024], [0.4, -0.495, 0.1, 0.018], [0.5, 0.43, 0.02, 0.026], [0.45, 0.425, 0.03, 0.016]];
export const LIGHTS = [[-0.52, -0.45, 0.12, 0.5], [0.48, -0.45, 0.12, 0.44], [0.48, 0.46, 0.06, 0.28]];

// Sidene, fanene, lianene som henger ned, og hattene på soppene.
export function pages() {
  const parts = [];
  const page = new THREE.PlaneGeometry(WIDE, HIGH, 48, 1);
  const at = page.attributes.position;
  for (let i = 0; i < at.count; i++) at.setZ(i, bulge(at.getX(i)));
  parts.push(show(page, [0, 0, W, H]));
  for (let i = 0; i < SIDE * 2; i++) {
    const side = i < SIDE ? -1 : 1;
    const g = new THREE.PlaneGeometry(LEAF, (LEAF * TALL) / TAB, 6, 1);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) p.setZ(k, 0.02 * Math.cos((p.getX(k) / LEAF) * 3)); // bladet krummer seg litt
    const [x, y] = tabAt(i);
    parts.push(show(g.rotateY(-side * 0.16).rotateZ(-side * (i % SIDE - 2) * 0.04).translate(...tabSpot(i).add(V(0, 0, -0.012))), [x, y, TAB, TALL]));
  }
  const card = (name, w, h, x, y, z, turn, lean = 0, flip = 1) => parts.push(show(new THREE.PlaneGeometry(w, h).translate(0, -h / 2, 0).scale(flip, 1, 1).rotateX(lean).rotateZ(turn).translate(x, y, z), LEAVES[name][1]));
  // Lianer over toppen og ned langs sidene, og bregner bak.
  card('vine', 0.17, 0.62, -0.05, 0.435, 0.0, 1.5);
  card('vine', 0.16, 0.56, 0.02, 0.43, -0.012, -1.62, 0, -1);
  card('vine', 0.15, 0.5, -0.6, -0.36, 0.035, -0.1);
  card('vine', 0.14, 0.42, 0.63, -0.38, 0.03, 0.12, 0, -1);
  card('vine', 0.12, 0.34, 0.3, -0.42, 0.075, 0.05);
  for (const [x, turn, h, y] of [[-0.6, 0.55, 0.4, 0.38], [-0.48, 0.18, 0.44, 0.4], [0.62, -0.62, 0.42, 0.36], [0.52, -0.22, 0.38, 0.4]]) card('fern', h * 0.42, h, x, y, -0.06, Math.PI + turn);
  card('bush', 0.3, 0.26, -0.55, -0.33, 0.05, 0.2);
  card('bush', 0.26, 0.23, 0.57, -0.36, 0.045, -0.3, 0, -1);
  for (const [x, y, z, r] of MUSHROOMS) parts.push(lit(new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.8, 1).translate(x, y + r * 1.5, z), GLOW.green));
  return mergeGeometries(parts);
}

// En rot eller en grein som blir tynnere mot enden.
function limb(spots, from, to, colour, uneven = 0.3) {
  const curve = new THREE.CatmullRomCurve3(spots.map((s) => V(...s)));
  const [long, round] = [18, 9];
  const g = new THREE.TubeGeometry(curve, long, 1, round);
  const at = g.attributes.position;
  const [p, mid] = [V(), V()];
  for (let i = 0; i < at.count; i++) {
    const [ring, k] = [Math.floor(i / (round + 1)), i % (round + 1) % round];
    curve.getPointAt(ring / long, mid);
    const bump = 1 + 0.16 * Math.sin(k * 2.8 + ring * 0.5) + 0.08 * Math.sin(k * 5 + ring * 1.3);
    p.fromBufferAttribute(at, i).sub(mid).multiplyScalar(THREE.MathUtils.lerp(from, to, ring / long) * bump).add(mid);
    at.setXYZ(i, p.x, p.y, p.z);
  }
  return paint(g, colour, uneven);
}

// En tue med mose.
function tuft(roll, x, y, z, wide, high, colours, deep = 0.018) {
  return Array.from({ length: 7 }, () => {
    const r = 0.007 + roll() * 0.011;
    return paint(new THREE.OctahedronGeometry(r, 1).scale(1.2, 0.9, 1).translate(x + (roll() - 0.5) * 2 * wide, y + (roll() - 0.5) * 2 * high, z + roll() * deep), colours[Math.floor(roll() * colours.length)], 0.3);
  });
}

// Alt av bark. Er alt samlet, er den av gull.
export function bark(gold) {
  const roll = dice(97);
  const [brown, deep, light, moss] = gold ? ['#e9a823', '#a96d10', '#ffe08a', ['#ffd566', '#d99a1c', '#fff0b0']] : ['#5d4029', '#33241a', '#8a6540', ['#6f8f35', '#4a6d28', '#33511f']];
  const wood = (x, y) => { const v = Math.sin(y * 70 + Math.sin(x * 19) * 2.4) + 0.6 * Math.sin(y * 170 + x * 31); return v > 0.75 ? light : v < -0.6 ? deep : brown; };
  const parts = [];
  // Permene er skiver av bark, ujevne i kanten.
  for (const s of [-1, 1]) {
    const [x0, x1, y] = [0.004, WIDE / 2 + 0.05, HIGH / 2 + 0.05];
    const edge = [];
    const rough = () => (roll() - 0.5) * 0.022;
    for (let i = 0; i <= 22; i++) edge.push([x0 + ((x1 - x0) * i) / 22, -y + rough()]);
    for (let i = 1; i < 26; i++) edge.push([x1 + rough(), -y + (2 * y * i) / 26]);
    for (let i = 22; i >= 0; i--) edge.push([x0 + ((x1 - x0) * i) / 22, y + rough()]);
    const shape = new THREE.Shape(edge.map(([a, b]) => new THREE.Vector2(a, b)));
    const slab = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
    parts.push(paint(slab.scale(s, 1, 1).translate(0, 0, -0.045), wood, 0.2));
    // Bunken av sider, i trapp ut mot kanten.
    for (const [k, z] of [[0.012, -0.004], [0.006, 0.006], [0, 0.015]]) parts.push(paint(new THREE.BoxGeometry(WIDE / 2 - 0.014, HIGH - 0.012, 0.009).translate(s * (WIDE / 4 + k - 0.006), 0, z), k ? '#4b4530' : '#5a5238', 0.1));
    // Barkbiter langs kanten.
    for (let i = 0; i < 26; i++) {
      const flat = i < 14;
      const [w, h] = flat ? [0.05 + roll() * 0.06, 0.028 + roll() * 0.022] : [0.028 + roll() * 0.022, 0.05 + roll() * 0.06];
      const [x, up] = flat ? [0.03 + (i % 7) * 0.1, (i < 7 ? 1 : -1) * (HIGH / 2 + 0.036)] : [WIDE / 2 + 0.036, -0.38 + (i - 14) * 0.068];
      parts.push(paint(new THREE.DodecahedronGeometry(0.5, 0).rotateZ(roll() * 3).scale(w, h, 0.034).translate(s * x, up, -0.012), roll() < 0.35 ? light : roll() < 0.5 ? deep : brown, 0.25));
    }
    // Mosen er mange små tuer tett i tett. Den holder seg oppe og nede, så fanene er fri.
    for (let i = 0; i < 11; i++) {
      const [x, up] = [0.05 + roll() * 0.6, i % 3 ? -HIGH / 2 - 0.034 : HIGH / 2 + 0.036];
      parts.push(...tuft(roll, s * x, up, 0.012, 0.05, 0.012, moss));
    }
  }
  parts.push(limb([[0, -HIGH / 2 - 0.05, -0.03], [0.006, 0, -0.034], [0, HIGH / 2 + 0.05, -0.03]], 0.036, 0.032, wood));
  // Stilkene til soppene.
  for (const [x, y, z, r] of MUSHROOMS) parts.push(paint(new THREE.CylinderGeometry(r * 0.26, r * 0.36, r * 1.7, 8).translate(x, y + r * 0.75, z), '#cfe6c4', 0.05));
  // To greiner boka hviler på.
  parts.push(limb([[-0.74, -0.4, 0.06], [-0.42, -0.475, 0.03], [0, -0.5, 0.0], [0.42, -0.475, 0.03], [0.75, -0.385, 0.07]], 0.03, 0.022, wood));
  parts.push(limb([[-0.36, 0.3, -0.07], [-0.2, -0.1, -0.09], [0, -0.55, -0.09]], 0.026, 0.05, wood), limb([[0.36, 0.34, -0.07], [0.22, -0.1, -0.09], [0, -0.55, -0.09]], 0.026, 0.05, wood));
  for (const g of parts) g.applyMatrix4(new THREE.Matrix4().makeRotationX(LEAN).setPosition(0, UP, OUT));
  // Stammen er røtter som snor seg om hverandre og brer seg utover gulvet.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [mx, mz] = [0, OUT - 0.09];
    const far = 0.3 + roll() * 0.13;
    const back = s < 0 ? 0.6 : 1; // de bak stopper før veggen
    parts.push(limb([[mx + 0.1 * Math.cos(a + 2), 0.42, mz + 0.05 * Math.sin(a + 2)], [mx + 0.06 * Math.cos(a + 1), 0.27, mz + 0.05 * Math.sin(a + 1)], [mx + 0.1 * c, 0.12, mz + 0.09 * s], [mx + far * 0.6 * c, 0.035, mz + far * 0.6 * s * back], [mx + far * c, 0.004, mz + far * s * back]], 0.055, 0.012, wood));
  }
  for (let i = 0; i < 12; i++) {
    const [a, r] = [roll() * 6.3, 0.1 + roll() * 0.2];
    parts.push(...tuft(roll, r * Math.cos(a), 0.012, OUT - 0.09 + r * 0.8 * Math.sin(a), 0.06, 0.012, moss, 0.05));
  }
  return mergeGeometries(parts);
}

// Skinnet: et stort og svakt bak boka, og et lite rundt hver soppklynge.
export function halo() {
  const parts = [new THREE.PlaneGeometry(2.5, 1.9).translate(0, 0.02, -0.16)];
  for (const [x, y, z, size] of LIGHTS) parts.push(new THREE.PlaneGeometry(size, size).translate(x, y, z));
  return mergeGeometries(parts);
}
