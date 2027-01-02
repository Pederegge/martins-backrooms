// Det dyret ditt kan ha på seg: noe rundt halsen og noe på hodet. Kjøpes for poeng, se dyrevarer.js. Dyret selv kan ikke kjøpes.
// Halsen måles på hvert dyr når tingen tas på, så det samme halsbåndet passer både katten og blekkspruten. Alt på ett dyr er høyst to tegnekall.
//
// dressPet(dyr, { neck, hat }) tar på, bytter eller tar av (null). petThing(id) gir formen alene, til bilder og hyller.
import * as THREE from 'three';
import { litMaterial } from '../monstre/figur.js';
import { paint } from './formfarge.js';

const V = (...a) => new THREE.Vector3(...a);
const { sin, cos, abs, max, PI } = Math;
const AROUND = 48;

// neck er midten av halsen (opp og fram), hvor mye ringen heller framover, og hvor langt ut den høyst går. hat er stedet på hodet (opp og fram), hellingen og halve bredden. back er midten av kroppen (opp) og hvor langt ut den høyst går, for dem som kan ha plater på ryggen.
const FIT = {
  max: { back: [0.345, 0.17], neck: [0.398, 0.200, 0.62, 0.165], hat: [0.655, 0.262, -0.02, 0.085] },
  katt: { back: [0.195, 0.120], neck: [0.262, 0.098, 0.62, 0.105], hat: [0.436, 0.176, 0.06, 0.066] },
  katt2: { back: [0.232, 0.120], neck: [0.292, 0.142, 0.75, 0.115], hat: [0.430, 0.192, 0.06, 0.062] },
  katt3: { back: [0.240, 0.130], neck: [0.305, 0.205, 1.000, 0.130], hat: [0.394, 0.285, 0.100, 0.060] },
  katt4: { back: [0.268, 0.150], neck: [0.303, 0.250, 1.050, 0.150], hat: [0.377, 0.335, 0.100, 0.063] },
  jaguar2: { back: [0.222, 0.125], neck: [0.285, 0.160, 0.750, 0.120], hat: [0.408, 0.203, 0.060, 0.066] },
  jaguar3: { back: [0.246, 0.145], neck: [0.285, 0.215, 1.000, 0.135], hat: [0.371, 0.277, 0.100, 0.065] },
  jaguar4: { back: [0.254, 0.165], neck: [0.286, 0.245, 1.050, 0.160], hat: [0.364, 0.323, 0.100, 0.070] },
  panda2: { back: [0.214, 0.135], neck: [0.275, 0.152, 0.750, 0.120], hat: [0.400, 0.193, 0.060, 0.068] },
  panda3: { back: [0.240, 0.150], neck: [0.272, 0.200, 1.000, 0.140], hat: [0.361, 0.260, 0.100, 0.068] },
  panda4: { back: [0.252, 0.170], neck: [0.283, 0.230, 1.050, 0.170], hat: [0.365, 0.303, 0.100, 0.074] },
  tapir2: { back: [0.226, 0.140], neck: [0.280, 0.150, 0.750, 0.125], hat: [0.394, 0.193, 0.060, 0.066] },
  tapir3: { back: [0.240, 0.155], neck: [0.272, 0.195, 1.000, 0.150], hat: [0.351, 0.247, 0.100, 0.068] },
  tapir4: { back: [0.258, 0.180], neck: [0.281, 0.220, 1.050, 0.180], hat: [0.350, 0.287, 0.100, 0.075] },
  oegle2: { back: [0.226, 0.120], neck: [0.285, 0.152, 0.75, 0.110], hat: [0.408, 0.212, 0.06, 0.062] },
  oegle3: { neck: [0.300, 0.212, 1.000, 0.130], hat: [0.398, 0.296, 0.100, 0.062] },
  oegle4: { neck: [0.302, 0.248, 1.050, 0.150], hat: [0.394, 0.334, 0.100, 0.068] },
  frosk2: { neck: [0.108, 0.058, 1.05, 0.150], hat: [0.262, 0.070, -0.12, 0.066] },
  frosk3: { neck: [0.108, 0.058, 1.05, 0.155], hat: [0.262, 0.070, -0.12, 0.066] },
  frosk4: { neck: [0.108, 0.058, 1.05, 0.160], hat: [0.262, 0.070, -0.12, 0.066] },
  blekk2: { neck: [0.104, 0.006, 0.10, 0.150], hat: [0.388, -0.050, -0.30, 0.066] },
  blekk3: { neck: [0.104, 0.006, 0.10, 0.150], hat: [0.390, -0.050, -0.30, 0.066] },
  blekk4: { neck: [0.104, 0.006, 0.10, 0.150], hat: [0.392, -0.050, -0.30, 0.066] },
  jaguar: { back: [0.195, 0.120], neck: [0.268, 0.100, 0.62, 0.110], hat: [0.446, 0.182, 0.06, 0.066] },
  panda: { back: [0.195, 0.120], neck: [0.246, 0.102, 0.62, 0.115], hat: [0.420, 0.184, 0.06, 0.070] },
  tapir: { back: [0.195, 0.120], neck: [0.278, 0.100, 0.62, 0.115], hat: [0.448, 0.168, 0.06, 0.066] },
  oegle: { neck: [0.186, 0.108, 0.75, 0.085], hat: [0.338, 0.176, 0.04, 0.050] },
  frosk: { neck: [0.108, 0.058, 1.05, 0.140], hat: [0.262, 0.070, -0.12, 0.066] },
  blekk: { neck: [0.118, 0.010, 0.10, 0.150], hat: [0.384, -0.045, -0.30, 0.066] },
};

const ball = (r, [x, y, z], [a, b, c] = [1, 1, 1], n = 14) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(a, b, c).translate(x, y, z);
const lathe = (points, n = 28) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
function join(parts) {
  const lists = { position: [], normal: [], color: [] };
  for (const g of parts) for (const [name, list] of Object.entries(lists)) for (const v of g.attributes[name].array) list.push(v);
  const out = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries(lists)) out.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  for (const g of parts) g.dispose();
  return out;
}

// --- Rundt halsen ---

// Halsen sett ovenfra: hvor langt det er fra midten og ut til pelsen, hele veien rundt. Svarer med et sted på halsen: vinkel fra nesa, hvor langt utenfor pelsen, og hvor langt opp.
function measure(meshes, [up, ahead, lean, most]) {
  const [n, f, c] = [V(0, cos(lean), sin(lean)), V(0, -sin(lean), cos(lean)), V(0, up, ahead)];
  const reach = new Float32Array(AROUND);
  const [p, cut] = [[V(), V(), V()], [V(), V(), V()]];
  for (const { geometry: { index, userData, attributes: { position: at } } } of meshes) {
    for (let i = 0; i < (userData.base ?? (index ?? at).count); i += 3) { // uten pelsdottene
      for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(at, index ? index.getX(i + k) : i + k).sub(c);
      const d = p.map((v) => v.dot(n));
      let hits = 0;
      for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; if (d[k] * d[m] < 0) cut[hits++].lerpVectors(p[k], p[m], d[k] / (d[k] - d[m])); }
      if (hits < 2) continue;
      for (let s = 0; s <= 6; s++) { // små steg langs snittet, så ingen retning blir hoppet over
        const v = cut[2].lerpVectors(cut[0], cut[1], s / 6);
        const long = v.length();
        if (long > most) continue;
        const k = Math.round((Math.atan2(v.x, v.dot(f)) / (2 * PI)) * AROUND + AROUND) % AROUND;
        reach[k] = max(reach[k], long);
      }
    }
  }
  // Et halsbånd går rett over groper, så det måles bredt og jevnes ut.
  const wide = [...reach.keys()].map((k) => max(...[-2, -1, 0, 1, 2].map((o) => reach[(k + o + AROUND) % AROUND])));
  const even = wide.map((_, k) => [-2, -1, 0, 1, 2].reduce((sum, o) => sum + wide[(k + o + AROUND) % AROUND], 0) / 5);
  return (w, out = 0, high = 0) => {
    const k = (((w / (2 * PI)) * AROUND) % AROUND + AROUND) % AROUND;
    const a = Math.floor(k);
    const r = even[a] + (even[(a + 1) % AROUND] - even[a]) * (k - a) + out;
    return c.clone().addScaledVector(n, high).addScaledVector(f, r * cos(w)).add(V(r * sin(w), 0, 0));
  };
}
const standing = (() => { const r = 0.07; return (w, out = 0, high = 0) => V((r + out) * sin(w), high, (r + out) * cos(w)); })(); // en tenkt hals, til bilder

// Kroppen på tvers, z meter foran midten. Vinkelen går fra 0 under magen til PI over ryggen.
const girth = (meshes, [up, most]) => (z) => measure(meshes, [up, z, PI / 2, most]);
const barrel = (z) => (w, out = 0, high = 0) => V((0.072 + out) * sin(w), -0.045 - (0.072 + out) * cos(w), z + high); // en tenkt kropp, til bilder

// Et bånd rundt halsen. edge er tverrsnittet: hvor langt ut og hvor høyt.
function strap(neck, edge, colour, uneven = 0.06) {
  const g = new THREE.BufferGeometry();
  const [at, ix, m] = [[], [], edge.length];
  for (let i = 0; i <= AROUND; i++) for (const [out, high] of edge) at.push(...neck((i / AROUND) * 2 * PI, out, high));
  for (let i = 0; i < AROUND; i++) for (let k = 0; k < m; k++) { const [a, b] = [i * m + k, i * m + ((k + 1) % m)]; ix.push(a, a + m, b, b, a + m, b + m); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setIndex(ix);
  g.computeVertexNormals();
  return paint(g, colour, uneven);
}
const BAND = [[-0.004, -0.010], [0.004, -0.0095], [0.007, -0.005], [0.007, 0.005], [0.004, 0.0095], [-0.004, 0.010]];
const ROPE = [...Array(8).keys()].map((i) => [0.002 + 0.0065 * cos(-i * PI / 4), 0.0065 * sin(-i * PI / 4) * -1]).reverse();

const front = (neck, out, high) => neck(0, out, high);
const NECKS = {
  'pet-bell': (neck) => {
    const at = front(neck, 0.016, -0.020);
    const parts = [strap(neck, BAND, '#d8262c')];
    parts.push(paint(ball(0.0165, at.toArray(), [1, 0.95, 1], 16), (x, y) => (abs(y - at.y) < 0.0022 ? '#a86a10' : y > at.y ? '#ffd75a' : '#f0ae22'), 0));
    parts.push(paint(new THREE.TorusGeometry(0.0055, 0.0018, 6, 12).translate(at.x, at.y + 0.0175, at.z), '#ffe08a', 0));
    parts.push(paint(ball(0.0036, [at.x, at.y - 0.008, at.z + 0.0135], [1, 1, 0.6], 8), '#3a2208', 0));
    parts.push(paint(ball(0.0042, [at.x - 0.006, at.y + 0.008, at.z + 0.0115], [1, 1, 0.5], 8), '#fff6d0', 0));
    return parts;
  },
  'pet-bandana': (neck) => {
    const parts = [strap(neck, ROPE.map(([o, h]) => [o * 1.15, h * 1.35]), '#2a7de6', 0.14)];
    // Snippen ligger ned over brystet.
    const [w, n] = [0.95, 18];
    const [at, ix] = [[], []];
    const drop = 0.068;
    const cloth = (i, k, out = 0) => { // i går fra -1 til 1 bortover, og k fra 0 øverst til 1 i spissen
      const p = neck(i * w * (1 - 0.96 * k), 0.009 + out + 0.006 * sin(k * PI) + 0.003 * sin((i + 1) * 12) * (1 - k), 0);
      return p.set(p.x, p.y - drop * k, p.z + 0.006 * k);
    };
    for (let r = 0; r <= n; r++) for (let i = 0; i <= n; i++) at.push(...cloth(i / n * 2 - 1, r / n));
    for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setIndex(ix);
    g.computeVertexNormals();
    parts.push(paint(g, '#1f6fd6', 0.05));
    // Hvite, runde prikker i rader, annenhver rad forskjøvet. De ligger rett utenpå stoffet.
    for (let row = 0; row < 5; row++) {
      const k = 0.13 + row * 0.165;
      const many = 6 - row;
      for (let m = 0; m < many; m++) {
        const i = ((m + 0.5) / many * 2 - 1) * 0.93;
        const c = cloth(i, k, 0.0011);
        const right = cloth(i + 0.05, k, 0.0011).sub(cloth(i - 0.05, k, 0.0011)).normalize();
        const down = cloth(i, k + 0.03, 0.0011).sub(cloth(i, k - 0.03, 0.0011)).normalize();
        const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, down.clone().negate(), right.clone().cross(down.negate()).normalize()));
        parts.push(paint(new THREE.CircleGeometry(0.0042, 12).applyQuaternion(q).translate(c.x, c.y, c.z), '#fff3d8', 0));
      }
    }
    const back = neck(PI, 0.010, 0);
    parts.push(paint(ball(0.010, back.toArray()), '#2a7de6', 0.1));
    for (const s of [-1, 1]) parts.push(paint(ball(0.016, [back.x + s * 0.016, back.y - 0.008, back.z - 0.006], [1, 0.45, 0.35], 10), '#1f6fd6', 0.1));
    return parts;
  },
  'pet-bow': (neck) => {
    const at = front(neck, 0.012, -0.002);
    const parts = [strap(neck, BAND.map(([o, h]) => [o * 0.8, h * 0.6]), '#6a2bb8')];
    for (const s of [-1, 1]) {
      const g = new THREE.SphereGeometry(1, 16, 12);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { // en vinge: smal inne ved knuten og bred ytterst, med folder
        const [x, y, z] = [p.getX(i) * 0.5 + 0.5, p.getY(i), p.getZ(i)];
        const wide = 0.25 + 0.75 * x;
        p.setXYZ(i, at.x + s * (0.004 + 0.036 * x), at.y + 0.021 * y * wide, at.z - 0.004 * x + 0.0085 * z * wide * (1 + 0.25 * cos(y * 9)));
      }
      g.computeVertexNormals();
      if (s < 0) { const { array } = g.index; for (let i = 0; i < array.length; i += 3) [array[i], array[i + 1]] = [array[i + 1], array[i]]; g.computeVertexNormals(); }
      parts.push(paint(g, (x) => (abs(((abs(x - at.x) * 90) % 1) - 0.5) < 0.16 ? '#ffd75a' : '#8a3fe0'), 0.06));
    }
    parts.push(paint(ball(0.0095, at.toArray(), [0.9, 1.1, 0.95], 12), '#ffcf48', 0.05));
    return parts;
  },
  'pet-flowers': (neck) => {
    const parts = [strap(neck, ROPE.map(([o, h]) => [o * 0.6, h * 0.6]), '#3f8a2c', 0.2)];
    const tones = [['#ff5f86', '#ffe27a'], ['#ffffff', '#ffc02e'], ['#ffa22e', '#8a3a10'], ['#b86bff', '#fff2a8']];
    const n = 13;
    for (let i = 0; i < n; i++) parts.push(...flower(neck((i / n) * 2 * PI, 0.008, 0.001 * (i % 2 ? 1 : -1)), neck((i / n) * 2 * PI, 0.05, 0), 0.0165, tones[i % 4], i));
    return parts;
  },
  // Fra lagunen: et tau med perler og små skjell, og et stort kamskjell midt foran.
  'pet-shells': (neck) => {
    const parts = [strap(neck, ROPE.map(([o, h]) => [o * 0.55, h * 0.55]), '#b98f58', 0.2)];
    const shell = (at, out, r, [light, dark]) => {
      const g = new THREE.SphereGeometry(1, 30, 12, 0, 2 * PI, 0, PI / 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { // vifta: riller fra hengselet øverst og ut til den bølgete kanten
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
        const a = Math.atan2(x, z + 0.9), far = Math.hypot(x, z + 0.9) / 1.9;
        const rib = cos(a * 17);
        p.setXYZ(i, x * (1 + 0.03 * rib) * (0.62 + 0.38 * far), z * -1 * (1 + 0.05 * rib * far), y * 0.42 + 0.07 * rib * far * y);
      }
      const { array } = g.index;
      for (let i = 0; i < array.length; i += 3) [array[i], array[i + 1]] = [array[i + 1], array[i]];
      g.computeVertexNormals();
      const tone = (x, y) => (cos(Math.atan2(x, 0.9 - y) * 17) > 0.1 ? light : dark);
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), out.clone().sub(at).normalize());
      return paint(g, tone, 0.05).scale(r, r, r).applyQuaternion(q).translate(at.x, at.y, at.z);
    };
    const n = 18;
    for (let i = 1; i < n; i++) {
      const w = (i / n) * 2 * PI;
      if (i % 3) parts.push(paint(ball(0.0082 + 0.001 * (i % 2), neck(w, 0.008, 0).toArray(), [1, 1, 1], 10), i % 3 === 1 ? '#fff4ea' : '#ffd9dc', 0));
      else parts.push(shell(neck(w, 0.006, -0.006), neck(w, 0.06, -0.012), 0.0155, [['#ffe9c8', '#f2a86a'], ['#e6f4ff', '#7fb8d8']][(i / 3) % 2]));
    }
    parts.push(shell(neck(0, 0.014, -0.020), neck(0, 0.07, -0.030), 0.034, ['#ffe0d8', '#ff6f86']));
    parts.push(paint(ball(0.0085, neck(0, 0.022, 0.008).toArray(), [1, 1, 1], 10), '#fffaf2', 0));
    return parts;
  },
  // Plater av mørkt stål med gullkant: en krage, tre plater nedover brystet og fire over ryggen, med pigger langs ryggraden.
  'pet-armor': (neck, body) => {
    const parts = [strap(neck, BAND.map(([o, h]) => [o * 1.5 + 0.001, h * 1.25]), '#2a3038', 0.05)];
    for (const s of [-1, 1]) parts.push(strap(neck, ROPE.map(([o, h]) => [o * 0.45 + 0.008, h * 0.45 + s * 0.0115]), GOLD, 0.05));
    for (let i = 0; i < 3; i++) {
      const [w, top] = [0.98 - 0.24 * i, -0.004 - 0.022 * i];
      parts.push(...plate((a, k, out) => { const p = neck(a * w, 0.012 - 0.0025 * i + 0.007 * k + out, 0); const drop = (0.034 - 0.012 * a * a) * k - top; return p.set(p.x, p.y - drop, p.z + 0.10 * drop); }));
    }
    const gem = neck(0, 0.021, -0.004);
    parts.push(paint(new THREE.OctahedronGeometry(0.0115, 1).scale(1, 1.25, 0.6).translate(gem.x, gem.y, gem.z), (x, y) => (y > gem.y + 0.003 ? '#ff7a5a' : '#c81428'), 0));
    if (!body) return parts;
    for (let i = 0; i < 4; i++) {
      const round = body(0.062 - 0.040 * i);
      const wide = 1.20 - 0.08 * i;
      parts.push(...plate((a, k, out) => round(PI + a * wide, 0.007 + 0.006 * k + out, 0.010 - 0.050 * k * (1 - 0.25 * a * a))));
      const tip = round(PI, 0.016, -0.022);
      parts.push(paint(new THREE.ConeGeometry(0.0085, 0.030 - 0.003 * i, 10).rotateX(-0.45).translate(tip.x, tip.y + 0.010, tip.z), (x, y) => (y > tip.y + 0.014 ? '#fff0b8' : '#d89a26'), 0));
    }
    return parts;
  },
};
const GOLD = '#d8982a';
// En buet plate med tykkelse og gullkant. at(a, k, ut) er stedet: a fra -1 til 1 på tvers, og k fra 0 øverst til 1 nederst.
function plate(at) {
  const [n, m] = [16, 6];
  const [spots, ix] = [[], []];
  for (let r = 0; r <= m; r++) for (let i = 0; i <= n; i++) spots.push(...at((i / n) * 2 - 1, r / m, 0.0025 * sin((r / m) * PI)));
  for (let r = 0; r < m; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)).setIndex(ix);
  g.computeVertexNormals();
  // Stål er lyst der det buer mot deg og mørkt ved kantene.
  const tones = ['#3a424c', '#56616e', '#8b98a6', '#6a7684', '#4a545f', '#39414a', '#2c333b'];
  const colours = [];
  const c = new THREE.Color();
  for (let r = 0; r <= m; r++) for (let i = 0; i <= n; i++) { c.set(tones[r]).multiplyScalar(1.12 - 0.35 * abs((i / n) * 2 - 1) ** 2 + 0.05 * sin(i * 7 + r * 3)); colours.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const rim = [];
  for (let k = 0; k <= 4; k++) rim.push(at(-1, k / 4, 0.001));
  for (let i = 1; i < 16; i++) rim.push(at(i / 8 - 1, 1, 0.001));
  for (let k = 4; k >= 0; k--) rim.push(at(1, k / 4, 0.001));
  const out = [g.toNonIndexed(), paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim), 26, 0.0022, 4), GOLD, 0.08)];
  for (const a of [-0.78, 0.78]) { const p = at(a, 0.62, 0.003); out.push(paint(ball(0.0034, p.toArray(), [1, 1, 1], 8), '#ffe08a', 0)); }
  g.dispose();
  return out;
}
// En blomst som vender utover. to er et sted den ser mot.
function flower(at, to, r, [petal, middle], turn = 0) {
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), to.clone().sub(at).normalize());
  const set = (g) => g.applyQuaternion(q).translate(at.x, at.y, at.z);
  const out = [];
  for (let i = 0; i < 5; i++) out.push(paint(set(new THREE.SphereGeometry(r * 0.5, 8, 6).scale(1, 1.15, 0.32).translate(0, r * 0.62, 0).rotateX(0.35).rotateZ(turn + (i / 5) * 2 * PI)), petal, 0.1));
  out.push(paint(set(ball(r * 0.34, [0, 0, r * 0.16], [1, 1, 0.7], 8)), middle, 0));
  return out;
}

// --- På hodet ---
// Halve bredden er 1, bunnen er i null og fram er z.

const HATS = {
  'pet-crown': () => {
    const g = lathe([[0.80, -0.06], [0.90, -0.06], [0.93, 0.02], [0.88, 0.08], [0.94, 0.62], [0.88, 0.62], [0.80, 0.06], [0.80, -0.06]], 40);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.5) p.setY(i, 0.36 + 0.36 * abs(cos((Math.atan2(p.getX(i), p.getZ(i)) * 5) / 2)) ** 1.5);
    g.computeVertexNormals();
    const parts = [paint(g, (x, y) => (y < 0.06 ? '#e8a01c' : y > 0.5 ? '#ffe27a' : '#f7bf38'), 0.05)];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 2 * PI;
      parts.push(paint(ball(0.095, [0.93 * sin(a), 0.76, 0.93 * cos(a)], [1, 1, 1], 10), '#fff0a8', 0));
      const b = a + PI / 5;
      for (const [w, tone] of [[a, '#e0243c'], [b, '#2a7de6']]) parts.push(paint(ball(0.085, [0.92 * sin(w), 0.17, 0.92 * cos(w)], [1, 1.2, 1], 10), tone, 0), paint(ball(0.028, [0.99 * sin(w) - 0.02, 0.22, 0.99 * cos(w)], [1, 1, 1], 6), '#ffffff', 0));
    }
    parts.push(paint(ball(0.78, [0, 0.02, 0], [1, 0.5, 1], 20), '#b01832', 0.12));
    return parts;
  },
  'pet-acorn': () => {
    const cap = (x, y, z) => { const a = Math.atan2(x, z); const k = Math.round(y * 9); return ((Math.floor((a / PI) * 11 + (k % 2) * 0.5) + k) % 2 ? '#8a5426' : '#a86a30'); };
    const parts = [paint(new THREE.SphereGeometry(1, 44, 18, 0, 2 * PI, 0, PI / 2).scale(1, 0.72, 1), cap, 0.12)];
    parts.push(paint(new THREE.TorusGeometry(0.98, 0.10, 10, 36).rotateX(PI / 2), '#6e3f1a', 0.15));
    parts.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.68, 0), V(0.02, 0.92, 0), V(0.14, 1.10, 0.04)]), 8, 0.075, 8), '#5a3414', 0.1));
    for (const [turn, tone] of [[0.6, '#57a02e'], [-1.0, '#3f8a2c']]) parts.push(paint(new THREE.SphereGeometry(0.34, 12, 8).scale(0.5, 0.10, 1).translate(0, 0, 0.34).rotateX(-0.35).rotateY(turn).translate(0.02, 0.78, 0), tone, 0.15));
    return parts;
  },
  'pet-straw': () => {
    const weave = (x, y, z) => { const r = Math.hypot(x, z); return (Math.floor(r * 13) + Math.floor((Math.atan2(x, z) / PI) * 26)) % 2 ? '#e8c468' : '#d3a848'; };
    const g = lathe([[0, 0.80], [0.42, 0.78], [0.68, 0.66], [0.76, 0.40], [0.80, 0.06], [1.15, 0.00], [1.55, -0.03], [1.60, -0.07], [1.52, -0.08], [1.10, -0.05], [0.74, -0.01]].reverse(), 44);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); if (r > 0.9) p.setY(i, p.getY(i) + 0.20 * (r - 0.8) * (p.getX(i) / r) ** 2); }
    g.computeVertexNormals();
    const parts = [paint(g, weave, 0.06)];
    parts.push(paint(lathe([[0.80, 0.04], [0.835, 0.05], [0.815, 0.24], [0.77, 0.25]], 36), '#d8262c', 0.05));
    for (const g2 of flower(V(0.52, 0.18, 0.66), V(1.3, 0.3, 1.65), 0.30, ['#ffffff', '#ffc02e'])) parts.push(g2);
    return parts;
  },
  // Gaven i oppdraget der dyret snuser seg fram: en detektivlue i rutete ull, med en brem foran og en bak, og klaffene knyttet på toppen.
  'pet-detective': () => {
    const check = (x, y, z) => { const a = Math.floor((Math.atan2(x, z) / PI) * 9 + 40), b = Math.floor(y * 9 + 40); return a % 2 && b % 2 ? '#5e3d20' : a % 2 || b % 2 ? '#8c6236' : '#b98b52'; };
    const parts = [paint(new THREE.SphereGeometry(1, 54, 20, 0, 2 * PI, 0, PI / 2).scale(0.98, 0.86, 1.04), check, 0.08)];
    parts.push(paint(new THREE.TorusGeometry(1.0, 0.055, 8, 40).scale(0.98, 1.04, 1).rotateX(PI / 2), '#4a2e16', 0.05));
    for (const s of [1, -1]) {
      const g = new THREE.SphereGeometry(1, 26, 10).scale(0.80, 0.07, 0.62);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), p.getY(i) - 0.30 * p.getX(i) ** 2 - 0.10 * max(0, p.getZ(i)), p.getZ(i) + 0.92);
      g.rotateX(-0.16).translate(0, 0.14, 0);
      if (s < 0) g.rotateY(PI);
      g.computeVertexNormals();
      parts.push(paint(g, (x, y, z) => ((Math.floor(x * 7 + 40) + Math.floor(z * 7 + 40)) % 2 ? '#8c6236' : '#a87a44'), 0.08));
      parts.push(paint(ball(1, [0, 0, 0], [0.13, 0.62, 0.50], 16).rotateZ(s * 0.62).translate(s * 0.80, 0.46, 0), check, 0.08));
      parts.push(paint(new THREE.SphereGeometry(0.2, 12, 8).scale(1, 0.55, 0.45).rotateZ(s * 0.35).translate(s * 0.2, 0.95, 0), '#d8262c', 0.05));
    }
    parts.push(paint(ball(0.085, [0, 0.93, 0]), '#b01822', 0));
    return parts;
  },
  // Hjelm av det samme stålet, med gullkant, en kam på toppen og et spisst panneskjold.
  'pet-helmet': () => {
    const steel = (x, y, z) => { const a = Math.atan2(x, z); return y < 0.12 ? '#3a424c' : abs(((a / PI) * 4 + 8) % 1 - 0.5) > 0.44 ? '#2c333b' : y > 0.62 ? '#a3b0bd' : y > 0.40 ? '#7a8794' : '#56616e'; };
    const parts = [paint(new THREE.SphereGeometry(1, 48, 11, 0, 2 * PI, 0, PI / 2).scale(1, 0.90, 1.05), steel, 0.05)];
    parts.push(paint(new THREE.TorusGeometry(1.0, 0.075, 6, 30).scale(1, 1.05, 1).rotateX(PI / 2), GOLD, 0.08));
    const ridge = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.10, 1.06), V(0, 0.66, 0.78), V(0, 0.92, 0), V(0, 0.66, -0.78), V(0, 0.10, -1.06)]), 18, 0.085, 6);
    parts.push(paint(ridge, GOLD, 0.08));
    // Kammen er en rad med røde fjær, høyest midt på.
    for (let i = 0; i < 9; i++) {
      const a = -0.95 + (i / 8) * 2.1;
      const long = 0.62 - 0.22 * abs(i / 4 - 0.8);
      parts.push(paint(new THREE.SphereGeometry(0.5, 7, 6).scale(0.16, long * 1.25, 0.30).translate(0, 0.90 + long * 0.45, 0).rotateX(-a), (x, y, z) => (Math.hypot(y, z) > 1.35 ? '#ff5a3a' : i % 2 ? '#c81428' : '#a80e20'), 0.12));
    }
    const shield = new THREE.SphereGeometry(1, 16, 8).scale(0.30, 0.44, 0.10).rotateX(-0.32).translate(0, 0.30, 1.03);
    parts.push(paint(shield, (x, y, z) => (Math.hypot(x / 0.30, (y - 0.30) / 0.44) > 0.72 ? GOLD : '#8b98a6'), 0.05));
    parts.push(paint(new THREE.OctahedronGeometry(0.12, 1).scale(1, 1.4, 0.6).translate(0, 0.32, 1.13), '#e0243c', 0));
    for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * 2 * PI; parts.push(paint(ball(0.045, [1.0 * sin(a), 0.16, 1.05 * cos(a)], [1, 1, 1], 6), '#ffe08a', 0)); }
    return parts;
  },
  // Fra soppskogen: en myk, blå hatt med lyse prikker, skiver under og en liten snegle på toppen.
  'pet-mushroom': () => {
    const g = lathe([[0.60, 0.10], [1.05, -0.04], [1.36, -0.10], [1.46, -0.02], [1.40, 0.16], [1.16, 0.50], [0.76, 0.78], [0.34, 0.92], [0.001, 0.95]], 48);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), r = Math.hypot(p.getX(i), p.getZ(i)); if (r > 0.9) p.setY(i, p.getY(i) + 0.05 * sin(a * 5) * (r - 0.9)); }
    g.computeVertexNormals();
    const parts = [paint(g, (x, y, z) => { const r = Math.hypot(x, z); if (y < 0.08 && r < 1.38) return Math.floor((Math.atan2(x, z) / PI) * 24 + 48) % 2 ? '#fff0d6' : '#d9b98c'; return y > 0.75 ? '#6f8dff' : y > 0.47 ? '#566fee' : y > 0.2 ? '#4158d2' : '#8fb0ff'; }, 0.06)];
    for (const [a, r, y, big] of [[0.1, 1.17, 0.47, 0.21], [1.2, 1.25, 0.36, 0.15], [2.1, 1.1, 0.55, 0.19], [3.3, 1.2, 0.43, 0.2], [4.3, 1.15, 0.5, 0.14], [5.2, 1.22, 0.4, 0.2], [0.8, 0.66, 0.82, 0.15], [2.9, 0.6, 0.85, 0.17], [4.9, 0.7, 0.8, 0.13]]) parts.push(paint(new THREE.SphereGeometry(big, 14, 8).scale(1, 0.3, 1).rotateX(r > 1 ? 0.8 : 0.45).rotateY(a).translate(sin(a) * r, y, cos(a) * r), '#d8f6ff', 0.04));
    parts.push(paint(ball(0.15, [0.05, 1.10, -0.04], [0.62, 1, 1], 16), (x, y, z) => (Math.floor(Math.hypot(y - 1.10, z + 0.04) * 28) % 2 ? '#ffb347' : '#d87a26'), 0.05));
    parts.push(paint(ball(0.06, [0.05, 0.98, 0.10], [0.9, 0.7, 3], 12), '#ffe6b8', 0.05));
    for (const s of [-1, 1]) parts.push(paint(new THREE.CylinderGeometry(0.012, 0.016, 0.13, 6).rotateZ(-s * 0.3).translate(0.05 + s * 0.035, 1.07, 0.24), '#ffe6b8', 0), paint(ball(0.024, [0.05 + s * 0.055, 1.14, 0.24], [1, 1, 1], 8), '#3a2208', 0));
    return parts;
  },
  // Fra tempelet: en krans av gullblader med små, røde bær.
  'pet-leaves': () => {
    const parts = [paint(new THREE.TorusGeometry(0.98, 0.05, 8, 40).rotateX(PI / 2).translate(0, 0.08, 0), '#a8701a', 0.1)];
    for (let i = 0; i < 26; i++) {
      const s = i % 2 ? 1 : -1, k = Math.floor(i / 2) / 12;
      const a = s * (0.16 + k * 2.75), row = i % 4 < 2 ? 0 : 1; // to rader som møtes over panna
      const leaf = new THREE.SphereGeometry(1, 12, 10).scale(0.15, 0.40, 0.05);
      const p = leaf.attributes.position;
      for (let n = 0; n < p.count; n++) { const y = p.getY(n) / 0.40; p.setX(n, p.getX(n) * (1 - 0.45 * max(0, y))); p.setZ(n, p.getZ(n) + 0.10 * y * y - 0.03 * (1 - abs(p.getX(n)) / 0.15)); }
      leaf.computeVertexNormals();
      parts.push(paint(leaf.translate(0, 0.30, 0).rotateZ(-s * (0.72 - 0.2 * row)).rotateX(0.18 + 0.22 * row).translate(0, 0.02 + 0.08 * row, 1.0).rotateY(a), (x, y) => (y > 0.42 ? '#fff0a8' : y > 0.2 ? '#f7c23c' : '#c98a1e'), 0.1));
      if (i % 5 === 2) parts.push(paint(ball(0.075, [1.08 * sin(a + 0.1), 0.12, 1.08 * cos(a + 0.1)], [1, 1, 1], 10), '#d81f3a', 0));
    }
    return parts;
  },
  // Fra landsbyen: et halvt kokosnøttskall med hyssing under, to blader og en blomst bak det ene øret.
  'pet-coconut': () => {
    const g = new THREE.SphereGeometry(1, 48, 20, 0, 2 * PI, 0, PI / 2).scale(1.02, 0.92, 1.06);
    const parts = [paint(g, (x, y, z) => { const a = Math.atan2(x, z) + 0.5 * y; return ['#5a3517', '#6f4420', '#4a2a11', '#7d5028'][Math.floor((a / PI) * 34 + 68 + 2 * sin(y * 11)) % 4]; }, 0.12)];
    parts.push(paint(new THREE.TorusGeometry(1.0, 0.065, 8, 44).scale(1, 1.04, 1).rotateX(PI / 2), '#fff4dc', 0.04));
    for (const [x, z] of [[-0.17, 0.42], [0.17, 0.42], [0, 0.16]]) parts.push(paint(new THREE.SphereGeometry(0.085, 10, 8).scale(1, 0.4, 1).rotateX(0.35).translate(x, 0.92 * Math.sqrt(1 - x * x - z * z * 0.89) + 0.01, z), '#24130a', 0));
    for (let i = 0; i < 26; i++) { const a = i * 2.4, u = 0.25 + 0.6 * ((i * 0.37) % 1); parts.push(paint(new THREE.ConeGeometry(0.018, 0.20, 4).rotateX(1.1).rotateY(a).translate(sin(a) * 1.02 * sin(u * 1.5), 0.92 * cos(u * 1.5) + 0.02, cos(a) * 1.05 * sin(u * 1.5)), '#a87a44', 0.2)); }
    for (const [turn, tone] of [[0.5, '#4fa52e'], [1.5, '#2f7d28']]) parts.push(paint(new THREE.SphereGeometry(0.42, 12, 8).scale(0.42, 0.09, 1).translate(0, 0, 0.38).rotateX(-0.25).rotateY(turn).translate(0.66, 0.42, 0.42), tone, 0.12));
    parts.push(...flower(V(0.72, 0.46, 0.52), V(1.7, 1.0, 1.35), 0.36, ['#ff7fb0', '#ffe27a']));
    return parts;
  },
  'pet-propeller': () => {
    const tones = ['#e0243c', '#ffcf30', '#2a7de6', '#38b048'];
    const parts = [paint(new THREE.SphereGeometry(1, 40, 14, 0, 2 * PI, 0, PI / 2).scale(1, 0.74, 1), (x, y, z) => tones[Math.floor((Math.atan2(x, z) / (2 * PI) + 0.5) * 8) % 4], 0.05)];
    parts.push(paint(new THREE.TorusGeometry(0.99, 0.07, 8, 36).rotateX(PI / 2), '#2a7de6', 0.05));
    parts.push(paint(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8).translate(0, 0.86, 0), '#dfe6ea', 0));
    parts.push(paint(ball(0.10, [0, 1.02, 0], [1, 1, 1], 10), '#e0243c', 0));
    for (const s of [0, PI]) parts.push(paint(new THREE.SphereGeometry(0.36, 12, 8).scale(1, 0.10, 0.36).translate(0.40, 0, 0).rotateX(0.35).rotateY(s + 0.5).translate(0, 1.0, 0), s ? '#ffcf30' : '#38b048', 0));
    return parts;
  },
};

const hats = new Map(); // hattene er like på alle, så formen lages én gang
const hatShape = (id) => { if (!hats.has(id)) hats.set(id, join(HATS[id]())); return hats.get(id); };

// Formen alene, midt på og i omtrent samme størrelse som på dyret.
export function petThing(id) { return HATS[id] ? hatShape(id).clone().scale(0.066, 0.066, 0.066) : NECKS[id] ? join(NECKS[id](standing, barrel)) : null; }

function hang(pet, geometry, bone) {
  const { figure } = pet;
  const mesh = new THREE.Mesh(geometry, litMaterial(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), figure.uniforms));
  mesh.name = 'Dyrepynt';
  mesh.frustumCulled = false;
  bone.add(mesh);
  return mesh;
}
const off = (thing) => { if (!thing) return; thing.mesh.removeFromParent(); thing.mesh.material.dispose(); if (thing.own) thing.mesh.geometry.dispose(); };

// Tar på det dyret skal ha, og av det det ikke skal ha. Koster ingenting når det alt har det på.
export function dressPet(pet, { neck = null, hat = null } = {}) {
  const fit = FIT[pet?.shape ?? pet?.kind];
  if (!fit) return; // den lille klonen har dine egne klær
  const on = (pet.dressed ??= { neck: null, hat: null });
  const want = { neck: NECKS[neck] ? neck : null, hat: HATS[hat] ? hat : null };
  for (const slot of ['neck', 'hat']) {
    if ((on[slot]?.id ?? null) === want[slot]) continue;
    off(on[slot]);
    on[slot] = null;
    const id = want[slot];
    if (!id) continue;
    const { figure } = pet;
    const bone = figure.bones[slot === 'hat' ? 'Hode' : 'Bryst'] ?? figure.bones.Kropp;
    // Tingen lages i figurens mål i ro, og flyttes så over på knokkelen.
    const rest = figure.meshes.find((m) => m.isSkinnedMesh)?.skeleton;
    const inverse = rest.boneInverses[rest.bones.indexOf(bone)];
    let mesh;
    if (slot === 'neck') {
      const body = figure.meshes.filter((m) => m.isSkinnedMesh && !m.name.endsWith('strek'));
      mesh = hang(pet, join(NECKS[id](measure(body, fit.neck), fit.back && girth(body, fit.back))), bone);
      inverse.decompose(mesh.position, mesh.quaternion, mesh.scale);
    } else {
      mesh = hang(pet, hatShape(id), bone);
      const [up, ahead, lean, wide] = fit.hat;
      new THREE.Matrix4().compose(V(0, up, ahead), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), lean), V(wide, wide, wide)).premultiply(inverse).decompose(mesh.position, mesh.quaternion, mesh.scale);
    }
    on[slot] = { id, mesh, own: slot === 'neck' };
  }
}
export function undressPet(pet) { for (const thing of Object.values(pet?.dressed ?? {})) off(thing); if (pet) pet.dressed = null; }
