// Dyrene man kan ha med seg: rød panda, jaguarunge, tapirkalv, flygeøgle, trefrosk og blekksprutunge. Formene er laget med verktoy/lag_dyr.py.
// De har ingen bevegelser i seg, alt regnes ut her, på samme måte som for Max i hund.js. Hvert slag går på sin måte: noen lunter, frosken hopper, øgla flyr når det går fort, og blekkspruten svever på armene.
//
// Alle mål er i meter i figurens eget rom, før den er gjort større eller mindre med size. Hva dyret finner på, står i verden/dyrevenn.js.
import * as THREE from 'three';
import { wrap } from '../verden/smaatt.js';
import { coarse } from '../verden/grovt.js';
import { GroundShadow } from './bakkeskygge.js';
import { Figure, litMaterial, loadFigure } from './figur.js';
import { Rigged } from './hund.js';

const V = (...a) => new THREE.Vector3(...a);
const { clamp, lerp, smoothstep: smooth } = THREE.MathUtils;
const SHUT = 0.17;           // sekunder et blunk tar
const LINED = 5;             // lenger unna enn dette tegnes ikke streken, i meter

// lid er fargen på øyelokkene, fur hvor mye pels som synes på nært hold, wide hvor bred skyggen er, og crown toppen av hodet: opp og fram.
// drowsy er hvor langt ned det øvre lokket henger i ro, så blikket blir mykt.
// whole er sekunder for et helt skritt, sit hvor mye det synker og heller når det sitter, og look hvor langt det kan snu hodet.
export const SPECIES = {
  panda: { lid: [0.30, 0.08, 0.025], fur: 0.9, wide: 0.2, crown: [0.424, 0.185], gait: 'walk', whole: 0.46, sit: [0.050, -0.50], look: 1 },
  katt: { lid: [0.34, 0.205, 0.095], fur: 0.8, wide: 0.18, crown: [0.438, 0.175], whiskers: [0.022, 0.308, 0.282], drowsy: 0.27, gait: 'walk', whole: 0.42, sit: [0.052, -0.54], look: 1.15 },
  jaguar: { lid: [0.55, 0.24, 0.05], fur: 0.6, wide: 0.2, crown: [0.450, 0.185], gait: 'walk', whole: 0.42, sit: [0.058, -0.52], look: 1.1 },
  tapir: { lid: [0.13, 0.055, 0.028], fur: 0.5, wide: 0.21, crown: [0.452, 0.170], gait: 'walk', whole: 0.44, sit: [0.055, -0.46], look: 0.9 },
  oegle: { lid: [0.02, 0.24, 0.24], fur: 0, wide: 0.2, crown: [0.345, 0.190], gait: 'glide', whole: 0.36, sit: [0.040, -0.22], look: 1 },
  frosk: { lid: [0.16, 0.42, 0.02], fur: 0, wide: 0.22, crown: [0.268, 0.090], gait: 'hop', whole: 0.52, sit: [0, 0], look: 0.45 },
  blekk: { lid: [0.36, 0.045, 0.20], fur: 0, wide: 0.25, crown: [0.392, -0.040], gait: 'float', whole: 0.9, sit: [0.018, 0], look: 1.4 },
};
// Trinnene et dyr vokser gjennom når det har spist nok, se FORMS i verden/dyret.js. Det første er dyret selv. Laget med verktoy/lag_rovdyr.py og lag_rovdyr2.py.
// jaw er hvor langt kjeven er åpen i figuren, stern er hvor strengt det ser ut, og prowl hvor lavt det sniker seg når det ikke blir klappet.
Object.assign(SPECIES, {
  katt2: { chin: [0.155, -0.02], lid: [0.30, 0.165, 0.070], fur: 0.8, wide: 0.20, crown: [0.420, 0.200], whiskers: [0.022, 0.324, 0.300], drowsy: 0.05, gait: 'walk', whole: 0.46, sit: [0.050, -0.50], look: 1.1, jaw: 0.42, stern: 0.30 },
  katt3: { chin: [0.215, -0.02], lid: [0.050, 0.028, 0.018], fur: 0.5, wide: 0.22, crown: [0.392, 0.300], whiskers: [0.020, 0.312, 0.402], gait: 'walk', whole: 0.56, sit: [0.052, -0.44], look: 1.0, jaw: 0.42, stern: 0.30, prowl: 0.13 },
  katt4: { chin: [0.255, -0.03], lid: [0.034, 0.020, 0.014], fur: 0.5, wide: 0.25, crown: [0.378, 0.342], whiskers: [0.021, 0.290, 0.462], gait: 'walk', whole: 0.64, sit: [0.054, -0.40], look: 0.95, jaw: 0.42, stern: 0.28, prowl: 0.17 },
  jaguar2: { chin: [0.140, -0.02], lid: [0.36, 0.150, 0.030], fur: 0.6, wide: 0.22, crown: [0.396, 0.205], drowsy: 0.05, gait: 'walk', whole: 0.46, sit: [0.054, -0.50], look: 1.1, jaw: 0.42, stern: 0.35 },
  jaguar3: { chin: [0.190, -0.02], lid: [0.060, 0.034, 0.020], fur: 0.4, wide: 0.25, crown: [0.366, 0.288], gait: 'walk', whole: 0.58, sit: [0.052, -0.44], look: 1.0, jaw: 0.42, stern: 0.30, prowl: 0.12 },
  jaguar4: { chin: [0.230, -0.03], lid: [0.012, 0.011, 0.014], fur: 0.35, wide: 0.28, crown: [0.360, 0.330], gait: 'walk', whole: 0.66, sit: [0.054, -0.40], look: 0.95, jaw: 0.42, stern: 0.28, prowl: 0.16 },
  panda2: { chin: [0.140, -0.01], lid: [0.30, 0.070, 0.022], fur: 0.8, wide: 0.22, crown: [0.396, 0.195], drowsy: 0.05, gait: 'walk', whole: 0.48, sit: [0.052, -0.50], look: 1.1, jaw: 0.42, stern: 0.35 },
  panda3: { chin: [0.180, -0.02], lid: [0.050, 0.018, 0.012], fur: 0.7, wide: 0.26, crown: [0.366, 0.270], gait: 'walk', whole: 0.58, sit: [0.052, -0.44], look: 1.0, jaw: 0.42, stern: 0.30, prowl: 0.10 },
  panda4: { chin: [0.215, -0.03], lid: [0.020, 0.010, 0.009], fur: 0.7, wide: 0.29, crown: [0.364, 0.310], gait: 'walk', whole: 0.68, sit: [0.054, -0.40], look: 0.95, jaw: 0.42, stern: 0.28, prowl: 0.12 },
  tapir2: { chin: [0.140, -0.01], lid: [0.13, 0.055, 0.028], fur: 0.4, wide: 0.22, crown: [0.386, 0.195], drowsy: 0.05, gait: 'walk', whole: 0.48, sit: [0.052, -0.46], look: 0.95, jaw: 0.42, stern: 0.35 },
  tapir3: { chin: [0.180, -0.02], lid: [0.060, 0.030, 0.020], fur: 0.2, wide: 0.26, crown: [0.356, 0.255], gait: 'walk', whole: 0.60, sit: [0.052, -0.42], look: 0.9, jaw: 0.42, stern: 0.30, prowl: 0.05 },
  tapir4: { chin: [0.215, -0.03], lid: [0.024, 0.017, 0.014], fur: 0.1, wide: 0.30, crown: [0.354, 0.295], gait: 'walk', whole: 0.72, sit: [0.054, -0.38], look: 0.85, jaw: 0.42, stern: 0.28, prowl: 0.05 },
  oegle2: { chin: [0.150, -0.02], lid: [0.02, 0.24, 0.24], fur: 0, wide: 0.24, crown: [0.400, 0.215], drowsy: 0.05, gait: 'glide', whole: 0.46, sit: [0.050, -0.46], look: 1.1, jaw: 0.42, stern: 0.35 },
  oegle3: { chin: [0.200, -0.02], lid: [0.022, 0.110, 0.120], fur: 0, wide: 0.28, crown: [0.396, 0.310], gait: 'glide', whole: 0.58, sit: [0.052, -0.42], look: 1.0, jaw: 0.42, stern: 0.30, prowl: 0.10 },
  oegle4: { chin: [0.235, -0.03], lid: [0.020, 0.030, 0.038], fur: 0, wide: 0.33, crown: [0.392, 0.345], gait: 'glide', whole: 0.68, sit: [0.054, -0.38], look: 0.95, jaw: 0.42, stern: 0.28, prowl: 0.10 },
  frosk2: { chin: [0.110, -0.01], lid: [0.12, 0.38, 0.03], fur: 0, wide: 0.23, crown: [0.290, 0.090], gait: 'hop', whole: 0.52, sit: [0, 0], look: 0.45, stern: 0.35 },
  frosk3: { chin: [0.110, -0.01], lid: [0.030, 0.090, 0.030], fur: 0, wide: 0.24, crown: [0.295, 0.090], gait: 'hop', whole: 0.52, sit: [0, 0], look: 0.45, stern: 0.30 },
  frosk4: { chin: [0.110, -0.01], lid: [0.024, 0.026, 0.032], fur: 0, wide: 0.25, crown: [0.300, 0.090], gait: 'hop', whole: 0.52, sit: [0, 0], look: 0.45, stern: 0.28 },
  blekk2: { chin: [0.110, 0], lid: [0.50, 0.070, 0.22], fur: 0, wide: 0.25, crown: [0.400, -0.040], gait: 'float', whole: 0.9, sit: [0.018, 0], look: 1.4, stern: 0.35 },
  blekk3: { chin: [0.110, 0], lid: [0.170, 0.030, 0.160], fur: 0, wide: 0.26, crown: [0.410, -0.045], gait: 'float', whole: 0.9, sit: [0.018, 0], look: 1.3, stern: 0.30 },
  blekk4: { chin: [0.110, 0], lid: [0.034, 0.020, 0.060], fur: 0, wide: 0.27, crown: [0.420, -0.050], gait: 'float', whole: 0.9, sit: [0.018, 0], look: 1.2, stern: 0.28 },
});
const NEWER = { katt: 'katt-2', ...Object.fromEntries(['katt', 'jaguar', 'panda', 'tapir', 'oegle', 'frosk', 'blekk'].flatMap((k) => [2, 3, 4].map((n) => [k + n, `${k}-trinn${n}`]))), jaguar4: 'jaguar-trinn4-2' }; // en figur som er endret etter at den ble lagt ut, får nytt navn på filen
const shapeOf = (kind, form) => (form > 1 && SPECIES[kind + form] ? kind + form : kind);
export const loadPet = (kind, form = 1) => { const shape = shapeOf(kind, form); return loadFigure(`figurer/dyr-${NEWER[shape] ?? shape}.glb`); };

const LEGS = [ // step er når i skrittet foten løftes
  { names: ['OverarmL', 'UnderarmL', 'PoteL'], tip: 'TåFL', front: true, side: 1, step: 0 },
  { names: ['OverarmR', 'UnderarmR', 'PoteR'], tip: 'TåFR', front: true, side: -1, step: 0.5 },
  { names: ['LårL', 'LeggL', 'BakfotL'], tip: 'TåBL', front: false, side: 1, step: 0.55 },
  { names: ['LårR', 'LeggR', 'BakfotR'], tip: 'TåBR', front: false, side: -1, step: 0.05 },
];
const ARMS = [0.42, 1.10, 1.85, 2.62]; // vinkelen til armene på blekkspruten ut fra nesa, se lag_dyr.py
const TAIL = ['Hale1', 'Hale2', 'Hale3', 'Hale4'];
const FAST = [2.1, 3.0];     // fra denne farten letter øgla, i meter i sekundet

const [foot, axis, move] = [V(), V(), V()];
const [q, back] = [new THREE.Quaternion(), new THREE.Quaternion()];

// Værhår: fire tynne, bøyde strå på hver side av snuten. at er der de vokser ut, i figurens mål.
const hairs = new Map();
function whiskers([x, y, z]) {
  if (hairs.has(z)) return hairs.get(z);
  const at = [];
  for (const side of [-1, 1]) for (const [i, [rise, back, long]] of [[0.022, 0.012, 0.094], [0.004, 0.008, 0.104], [-0.016, 0.010, 0.094], [0.034, 0.004, 0.066]].entries()) {
    const point = (k) => [side * (x + long * k), y - 0.004 * i + rise * k - 0.016 * k * k, z + back * k - 0.020 * k * k];
    for (let n = 0; n < 5; n++) {
      const [a, b] = [point(n / 5), point((n + 1) / 5)];
      const [p, w] = [0.0011 * (1 - n / 5), 0.0011 * (1 - (n + 1) / 5)];
      at.push(a[0], a[1] - p, a[2], b[0], b[1] - w, b[2], b[0], b[1] + w, b[2], a[0], a[1] - p, a[2], b[0], b[1] + w, b[2], a[0], a[1] + p, a[2]);
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 0.8 : i % 3 === 2 ? 0.6 : 0)), 3));
  hairs.set(z, g);
  return g;
}

// Pels som stikker ut: små, spisse dotter over hele kroppen, lengst på kinnene, brystet, magen og halen. De er en del av den samme formen, så de følger kroppen og koster ingen egne tegnekall.
// Hver dott har fargen til stedet den vokser fra. Den er lengst bak i lista, så den kan la være å tegnes på avstand.
const FUZZY = 3.6;           // lenger unna enn dette tegnes ikke dottene, i meter
const TUFTS = 1900;
const near = (p, [x, y, z], r) => Math.max(0, 1 - Math.hypot(Math.abs(p.x) - x, p.y - y, p.z - z) / r);
const FLUFF = {
  // Lengden på dotten i meter, og veien håret ligger. p er stedet og n er ut fra kroppen.
  katt(p, n) {
    if (p.y < 0.045) return null;
    const head = p.z > 0.09 && p.y > 0.262;
    if (head) {
      if (near(p, [0.048, 0.338, 0.26], 0.058) > 0 || near(p, [0, 0.306, 0.28], 0.056) > 0 || (p.y > 0.405 && Math.abs(p.x) > 0.04 && p.y > 0.43)) return null; // øynene, snuten og ørene
      const cheek = near(p, [0.098, 0.300, 0.175], 0.062);
      const crown = near(p, [0, 0.440, 0.19], 0.05);
      return [0.009 + 0.026 * cheek + 0.012 * crown, foot.set(Math.sign(p.x) * 0.9 * cheek, -0.75 + 0.9 * crown, -0.55 - 0.3 * cheek)];
    }
    if (p.z < -0.15) return [0.021, foot.set(0, p.y > 0.26 ? 1 : 0.3, p.y > 0.5 || p.y < 0.3 ? -0.8 : -0.1)]; // halen
    const chest = near(p, [0, 0.215, 0.150], 0.095);
    const belly = p.y < 0.19 && Math.abs(n.y) > 0.4 && p.y > 0.12 ? 1 : 0;
    const leg = p.y < 0.13 ? 1 : 0;
    return [leg ? 0.008 : 0.012 + 0.022 * chest + 0.012 * belly, foot.set(0, -0.8 - 0.4 * chest, leg ? -0.4 : -0.7 * (1 - chest))];
  },
};
// For trinnene regnes alt ut fra hvor hodet, brystet og ryggen er: [hode opp, fram, størrelse], [bryst opp, fram], og hvor lang pelsen er.
const wild = ([hy, hz, s], [cy, cz], long) => (p, n) => {
  if (p.y < 0.055) return null;
  const [x, y, z] = [Math.abs(p.x) / s, (p.y - hy) / s, (p.z - hz) / s];
  if (z > 0.045 && y > -0.32) return null; // snuten og kjeven
  if (z > -0.05 && y > -0.12) {
    if (y > 0.045 && x > 0.035 || y < -0.04 && x < 0.05) return null; // ansiktet, ørene og munnen
    const cheek = Math.max(0, 1 - Math.hypot(x - 0.10, y + 0.03, z + 0.01) / 0.06);
    return [long * (0.012 + 0.030 * cheek), foot.set(Math.sign(p.x) * 0.8 * cheek, -0.6, -0.8)];
  }
  if (p.z < -0.21) return [0.016 * long, foot.set(0, 0.2, -1)];
  const chest = near(p, [0, cy - 0.02, cz + 0.07], 0.11);
  const nape = p.y > cy + 0.05 && p.z > -0.02 ? 1 : 0;
  const belly = n.y < -0.4 && p.y > 0.12 ? 1 : 0;
  const leg = p.y < 0.13 ? 1 : 0;
  return [long * (leg ? 0.009 : 0.013 + 0.024 * chest + 0.014 * belly + 0.012 * nape), foot.set(0, -0.6 - 0.6 * chest + 0.3 * nape, leg ? -0.4 : -0.8 * (1 - chest))];
};
Object.assign(FLUFF, { katt2: wild([0.352, 0.205, 0.94], [0.240, 0.105], 1), katt3: wild([0.338, 0.305, 0.90], [0.272, 0.130], 0.62), katt4: wild([0.318, 0.350, 0.96], [0.284, 0.150], 0.78), panda2: wild([0.322, 0.205, 1.0], [0.216, 0.098], 1.0), panda3: wild([0.300, 0.275, 1.02], [0.236, 0.120], 0.95), panda4: wild([0.298, 0.318, 1.12], [0.262, 0.138], 1.05) });
function fluffed(mesh, kind) {
  const old = mesh.geometry;
  if (old.userData.fluffy) return old.userData.fluffy;
  const { index, attributes } = old;
  const at = attributes.position;
  const total = index.count / 3;
  const [a, b, c, n, p, side] = [V(), V(), V(), V(), V(), V()];
  let seed = 7;
  const luck = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // Trekk trekanter etter hvor store de er, så dottene ligger jevnt.
  const sums = new Float32Array(total);
  for (let i = 0, sum = 0; i < total; i++) { [a, b, c].forEach((v, k) => v.fromBufferAttribute(at, index.getX(3 * i + k))); sum += b.sub(a).cross(c.sub(a)).length(); sums[i] = sum; }
  const lists = Object.fromEntries(Object.entries(attributes).map(([name, { itemSize }]) => [name, { itemSize, more: [] }]));
  const tris = [];
  let count = at.count;
  for (let m = 0; m < TUFTS; m++) {
    const want = luck() * sums[total - 1];
    let [lo, hi] = [0, total - 1];
    while (lo < hi) { const mid = (lo + hi) >> 1; if (sums[mid] < want) lo = mid + 1; else hi = mid; }
    const ids = [0, 1, 2].map((k) => index.getX(3 * lo + k));
    let [u, v] = [luck(), luck()];
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const share = [1 - u - v, u, v];
    [a, b, c].forEach((w, k) => w.fromBufferAttribute(at, ids[k]));
    p.set(0, 0, 0).addScaledVector(a, share[0]).addScaledVector(b, share[1]).addScaledVector(c, share[2]);
    n.set(0, 0, 0);
    ids.forEach((id, k) => { n.addScaledVector(foot.fromBufferAttribute(attributes.normal, id), share[k]); });
    n.normalize();
    const hair = FLUFF[kind](p, n);
    if (!hair) continue;
    const long = hair[0] * (0.7 + 0.6 * luck());
    const way = hair[1];
    way.addScaledVector(n, -way.dot(n)); // langs pelsen, og litt ut
    if (way.lengthSq() > 1e-6) way.normalize();
    way.multiplyScalar(0.92).addScaledVector(n, 0.40).normalize();
    side.crossVectors(way, n).normalize();
    const wide = 0.0034 + 0.20 * long;
    const lead = ids[share.indexOf(Math.max(...share))];
    const points = [p.clone().addScaledVector(side, wide).addScaledVector(n, -0.002), p.clone().addScaledVector(side, -wide).addScaledVector(n, -0.002), p.clone().addScaledVector(n, 0.5 * wide), p.clone().addScaledVector(way, long)];
    for (const [k, point] of points.entries()) {
      for (const [name, { itemSize, more }] of Object.entries(lists)) {
        if (name === 'position') more.push(point.x, point.y, point.z);
        else if (name === 'normal') { axis.copy(n).addScaledVector(side, k === 0 ? 0.35 : k === 1 ? -0.35 : 0).normalize(); more.push(axis.x, axis.y, axis.z); }
        else for (let q0 = 0; q0 < itemSize; q0++) more.push(name === 'uv' ? share.reduce((sum, s, w) => sum + s * attributes.uv.getComponent(ids[w], q0), 0) : attributes[name].getComponent(lead, q0));
      }
    }
    tris.push(count, count + 2, count + 3, count + 2, count + 1, count + 3, count + 1, count, count + 3);
    count += 4;
  }
  const out = new THREE.BufferGeometry();
  for (const [name, { itemSize, more }] of Object.entries(lists)) {
    const from = attributes[name];
    const all = name.startsWith('skinIndex') ? new Uint16Array(count * itemSize) : new Float32Array(count * itemSize);
    for (let i = 0; i < at.count; i++) for (let k = 0; k < itemSize; k++) all[i * itemSize + k] = from.getComponent(i, k);
    all.set(more, at.count * itemSize);
    out.setAttribute(name, new THREE.BufferAttribute(all, itemSize));
  }
  out.setIndex([...index.array, ...tris]);
  out.boundingSphere = old.boundingSphere;
  out.boundingBox = old.boundingBox;
  out.userData = { base: index.count, all: index.count + tris.length };
  old.userData.fluffy = out;
  return out;
}

export class SmallPet extends Rigged {
  constructor(file, kind, light, group, { x = 0, z = 0, heading = 0, ground = 0, size = 1, form = 1 } = {}) {
    super();
    this.fine = 1; // hvor langt unna pels og værhår tegnes, 1 er vanlig
    const shape = shapeOf(kind, form);
    const own = SPECIES[shape];
    this.figure = new Figure(file, light, { own: true });
    const { figure } = this;
    const { uniforms } = figure;
    uniforms.uFlesh.value.set(0, 0, 0);
    uniforms.uRim.value = 0.9;
    uniforms.uFur.value = own.fur;
    uniforms.uLid.value = V(...own.lid);
    this.lines = figure.meshes.filter((m) => m.name.endsWith('strek'));
    for (const m of this.lines) if (own.stern) { m.removeFromParent(); m.material.dispose(); figure.meshes.splice(figure.meshes.indexOf(m), 1); } else m.geometry = coarse(m.geometry); // streken trenger ikke alle flatene. Rovdyrene har den ikke: den la seg som svarte trekanter i den åpne munnen
    if (own.stern) this.lines = [];
    if (FLUFF[shape]) {
      const body = figure.meshes.filter((m) => m.isSkinnedMesh && !m.name.endsWith('strek')).sort((a, b) => b.geometry.index.count - a.geometry.index.count)[0];
      body.geometry = fluffed(body, shape);
      const { base } = body.geometry.userData;
      body.onBeforeRender = () => { body.geometry.setDrawRange(0, this.apart < FUZZY * this.fine ? Infinity : base); }; // formen deles av alle katter, så det settes rett før hver tegnes
    }
    this.root = figure.root;
    group.add(this.root);
    this.shadow = new GroundShadow(group);
    if (own.whiskers) {
      this.root.updateMatrixWorld(true);
      const { Hode } = figure.bones;
      this.hairs = new THREE.Mesh(whiskers(own.whiskers), litMaterial(new THREE.MeshBasicMaterial({ color: '#f4ead8', side: THREE.DoubleSide }), uniforms));
      new THREE.Matrix4().copy(Hode.matrixWorld).invert().multiply(this.root.matrixWorld).decompose(this.hairs.position, this.hairs.quaternion, this.hairs.scale);
      Hode.add(this.hairs);
    }
    this.wings = Boolean(figure.bones.VingeL);
    this.trunk = Boolean(figure.bones.Snute1);
    Object.assign(this, { kind, form, shape, own, jaw: 0, roar: 9, x, z, heading, ground, size, high: 0, air: 0, speed: 0, phase: Math.random(), time: Math.random() * 20, spin: 0, yaw: 0, pitch: 0, roll: 0, wag: 0, ears: 0, wing: 0, down: 0, tip: 0, eats: 0, blink: 1 + Math.random() * 3, hop: 9, shake: 9, joy: 0.4, fury: 0, swipe: 9, paw: 1 });
    this.learn(own.gait === 'float' ? [] : LEGS, (l) => this.rest[l.tip].p.clone());
    this.hips = own.gait === 'float' ? 0.12 : this.legs[0].a.p.y;
    this.last = { x, z, heading };
    this.update(0, V(x, 1, z + 2));
  }

  // Der hodet er nå, og toppen av det.
  get crown() { const [up, ahead] = this.own.crown; return this.spot(0, up * this.size + this.air, ahead * this.size); }
  get head() { return this.figure.bones.Hode.getWorldPosition(V()); }

  // Så mye lenger fram enn en kattunge det rekker, i meter. De som er store, må holde mer avstand.
  get long() { return Math.max(0, (this.own.crown[1] + 0.13) * this.size - 0.38) * (this.form > 1 ? 1 : 0); }

  jump() { this.hop = 0; }
  shiver() { this.shake = 0; }

  // how: pose er 'stand', 'sit', 'lie' eller 'eat'. look er stedet det ser på. happy er hvor glad det er fra 0 til 1.
  // closed er om øynene er lukket, og tilt om det legger hodet på skakke. angry er hvor sint det er fra 0 til 1, se kampdyr.js.
  update(delta, eye, { pose = 'stand', look = null, happy = 0.4, closed = false, tilt = 0, angry = 0 } = {}) {
    const { figure, own, last, size, hips } = this;
    const { uniforms } = figure;
    const soft = (k) => (delta ? 1 - Math.exp(-k * delta) : 1);
    this.time += delta;
    const t = this.time;
    if (delta > 0) {
      const [dx, dz] = [this.x - last.x, this.z - last.z];
      const moved = Math.hypot(dx, dz) < 0.8 ? (dx * Math.sin(this.heading) + dz * Math.cos(this.heading)) / delta : 0;
      this.speed += (clamp(moved, -2, 6) - this.speed) * soft(12);
      this.spin += (clamp(wrap(this.heading - last.heading) / delta, -7, 7) - this.spin) * soft(9);
      Object.assign(last, { x: this.x, z: this.z, heading: this.heading });
      this.joy += (happy * (1 - angry) - this.joy) * soft(4);
      this.fury += (angry - this.fury) * soft(6);
    }
    const quick = Math.max(Math.abs(this.speed), Math.abs(this.spin) * 0.12) / size;
    const go = smooth(quick, 0.05, 0.4);
    const run = smooth(quick, 1.2, 3);
    const flies = own.gait === 'glide' ? smooth(quick, ...FAST) : 0;
    const whole = own.whole * lerp(1.15, 0.72, run);
    const before = this.phase;
    this.phase = (this.phase + (go > 0.01 ? delta / whole : 0)) % 1;
    const beat = 2 * Math.PI * this.phase;
    this.hop += delta;
    this.shake += delta;
    this.swipe += delta;
    this.roar += delta;
    const wring = this.shake < 0.8 ? Math.sin(Math.PI * this.shake / 0.8) * Math.sin(this.shake * 44) : 0;

    // Et slag med labben: det samler seg, spretter fram og klorer. Labben treffer etter 0,3 sekunder, se LANDS i verden/max.js.
    const { fury } = this;
    const gather = smooth(this.swipe, 0, 0.11) * (1 - smooth(this.swipe, 0.13, 0.26));
    const strike = smooth(this.swipe, 0.13, 0.30) * (1 - smooth(this.swipe, 0.36, 0.62));
    const spring = Math.sin(Math.PI * clamp((this.swipe - 0.13) / 0.40, 0, 1));

    // Hvor lavt og skrått kroppen er.
    const stalks = (own.prowl ?? 0) * (1 - smooth(this.joy, 0.4, 1)) * (1 - run);
    const [sink, lean] = pose === 'sit' ? own.sit : pose === 'lie' ? [hips * 0.5, 0] : pose === 'tense' ? [hips * 0.14, 0.05] : pose === 'eat' ? [hips * 0.10, own.gait === 'walk' ? 0.20 : 0.08] : [hips * stalks, 0.35 * stalks];
    this.down += (sink - this.down) * soft(8);
    this.tip += (lean - this.tip) * soft(8);
    this.eats += ((pose === 'eat' ? 1 : 0) - this.eats) * soft(7);
    // Et hopp av glede: ned, opp og ned igjen.
    const j = clamp(this.hop / 0.42, 0, 1);
    const leap = this.hop < 0.42 ? 4 * j * (1 - j) : 0;
    const squash = this.hop < 0.62 ? Math.sin(Math.PI * clamp((this.hop - 0.40) / 0.2, 0, 1)) : 0;

    // Frosken står i ro og hopper så videre. Kroppen er der den er, men tegnes litt bak og så litt foran, så føttene ikke sklir.
    let [lag, arc, crouch, reach] = [0, 0, 0, 0];
    if (own.gait === 'hop') {
      const f = this.phase;
      const u = clamp((f - 0.34) / 0.52, 0, 1);
      lag = go * clamp(this.speed, -2, 4) * whole * (smooth(u, 0, 1) * 0.35 + u * 0.65 - f);
      arc = go * 4 * u * (1 - u);
      crouch = go * (Math.sin(Math.PI * clamp(f / 0.34, 0, 1)) * 0.5 + Math.sin(Math.PI * clamp((f - 0.84) / 0.16, 0, 1)) * 0.4);
      reach = go * Math.sin(Math.PI * clamp(u * 1.5, 0, 1));
      this.lands = go > 0.5 && before < 0.86 && this.phase >= 0.86;
    } else this.lands = go > 0.5 && Math.floor(before * 2) !== Math.floor(this.phase * 2);
    const hover = own.gait === 'float' ? 0.030 + 0.014 * Math.sin(t * 1.9) + go * (0.05 + 0.10 * run) : 0;
    this.high = (hover * (pose === 'stand' || go > 0.2 ? 1 : 0.35) + flies * (0.34 + 0.05 * Math.sin(t * 5)) + arc * lerp(0.13, 0.26, run) + leap * 0.16 + spring * 0.07) * size;
    const ahead = lag + (0.20 * strike - 0.05 * gather) * size;
    const sin = Math.sin(this.heading);
    const cos = Math.cos(this.heading);
    this.root.position.set(this.x + ahead * sin, this.ground + this.high, this.z + ahead * cos);
    this.root.rotation.set(0, this.heading, 0);
    this.root.scale.setScalar(size);
    figure.sway?.rest();

    // Kroppen gynger, puster og heller inn i svingen.
    const walks = own.gait === 'walk' || own.gait === 'glide' ? go * (1 - flies) : 0;
    const breath = Math.sin(t * 2.2) * (1 - go);
    const bob = walks * hips * 0.055 * Math.sin(2 * beat + 0.4) + 0.0022 * breath - 0.028 * squash - 0.03 * crouch - 0.026 * gather + 0.012 * fury * (1 - walks);
    const sway = own.gait === 'glide' ? 0.16 * walks * Math.sin(beat) : 0.05 * walks * Math.sin(beat);
    const bank = -clamp(this.spin * this.speed * 0.05, -0.32, 0.32) * (0.4 + flies);
    const nose = -0.42 * reach + 0.30 * arc * smooth(this.phase, 0.6, 0.86) * go + 0.05 * run * walks - 0.10 * flies - 0.16 * leap + 0.12 * gather - 0.42 * strike;
    const bounce = own.gait === 'float' ? 0.12 * run + 0.05 * Math.sin(t * 1.3) : 0;
    this.bend('Rot', 0);
    this.bend('Kropp', this.tip + nose + bounce, sway, bank + 0.14 * wring + 0.05 * walks * Math.sin(beat), move.set(0, bob - this.down, 0));
    this.bend('Bakkropp', 0.16 * fury - 0.5 * nose - 0.02 * breath + (own.gait === 'walk' ? 0.05 * walks * Math.sin(2 * beat) : 0), -1.4 * sway - clamp(this.spin * 0.04, -0.25, 0.25), -0.12 * wring);
    this.bend('Bryst', 0.02 * breath, 0.8 * sway + clamp(this.spin * 0.04, -0.25, 0.25), -0.20 * wring);

    // Hodet søker det dyret ser på. Når det spiser, er snuten nede og går opp og ned.
    let [turn, nod] = [clamp(this.spin * 0.12, -0.4, 0.4), 0];
    if (look) {
      const [dx, dz] = [look.x - this.x, look.z - this.z];
      const off = wrap(Math.atan2(dx, dz) - this.heading);
      turn = clamp(off, -own.look, own.look) * (Math.abs(off) > 2.5 ? 0.3 : 1);
      nod = -clamp(Math.atan2(look.y - (this.ground + this.high + own.crown[0] * 0.8 * size), Math.max(0.2, Math.hypot(dx, dz) - 0.2 * size)), -0.5, 0.62);
    }
    this.yaw += (turn - this.yaw) * soft(6.5);
    this.pitch += (nod * (1 - this.eats) - this.pitch) * soft(6.5);
    this.roll += (tilt - this.roll) * soft(5);
    const stiff = own.gait === 'hop' ? 0.6 : 1;
    const bites = this.eats * (0.46 + 0.10 * Math.max(0, Math.sin(t * 15)));
    this.bend('Hode', stiff * (this.pitch + bites) - 0.72 * this.tip - 0.55 * nose - 0.03 * walks * Math.sin(2 * beat + 1) + 0.016 * Math.sin(t * 1.3), this.yaw - 0.9 * sway, stiff * this.roll + 0.35 * wring - 0.6 * bank);

    // Kjeven. Den er laget åpen, så den lukkes her. Slaget og brølet åpner den helt.
    if (this.rest.Kjeve) {
      const roars = smooth(this.roar, 0, 0.25) * (1 - smooth(this.roar, 1.1, 1.6));
      const wide = Math.max(roars * 1.45, 1.5 * smooth(this.swipe, 0.02, 0.16) * (1 - smooth(this.swipe, 0.26, 0.34)), 0.42 * fury * (1 - strike), this.eats * (0.35 + 0.35 * Math.sin(t * 15)));
      this.jaw += (wide - this.jaw) * soft(22);
      this.bend('Kjeve', own.jaw * (this.jaw - 1));
    }

    // Ører, snabel og vinger.
    if (this.rest.ØreL) {
      const ear = clamp(0.5 * run + 1.6 * stalks - 0.3 * smooth(this.joy, 0.5, 1) + (closed ? 0.5 : 0) + 0.9 * fury + (figure.sway?.ears.at ?? 0), -0.6, 0.8);
      this.ears += (ear - this.ears) * soft(9);
      const flick = Math.max(0, Math.sin(t * 0.9) - 0.985) * 30;
      for (const [name, s] of [['ØreL', 1], ['ØreR', -1]]) this.bend(name, -0.30 * this.ears, -s * 0.35 * this.ears, -s * (0.35 * this.ears + 0.5 * wring + (s > 0 ? flick : 0)));
    }
    if (this.trunk) {
      const sniff = 0.12 * Math.sin(t * 2.1) + (0.10 + 0.22 * this.eats) * Math.sin(t * 9) * smooth(Math.sin(t * 0.7) + this.eats, 0.2, 0.7);
      this.bend('Snute1', -0.30 * this.joy + 0.10 + sniff - 0.4 * leap, 0.14 * Math.sin(t * 1.1));
      this.bend('Snute2', -0.55 * this.joy + 0.15 + 1.2 * sniff + 0.35 * this.eats, 0.18 * Math.sin(t * 1.1 - 0.6));
    }
    if (this.wings) {
      // I ro ligger de tett inntil. De spres når den er glad, og slår når den flyr.
      const open = Math.max(flies, leap > 0 ? 1 : 0, 0.55 * smooth(this.joy, 0.6, 1));
      this.wing += (open - this.wing) * soft(8);
      const flap = flies * 0.55 * Math.sin(t * 13) + 0.45 * leap * Math.sin(t * 30) + 0.05 * Math.sin(t * 1.7) * this.wing;
      const fold = 1 - this.wing;
      for (const [name, s] of [['VingeL', 1], ['VingeR', -1]]) this.bend(name, -0.75 * fold, -s * 0.85 * fold, s * (0.55 * fold - 0.45 * flies + flap));
    }
    if (this.rest.Hale1) {
      const much = this.joy * (1 - 0.6 * run);
      this.wag += delta * (3 + 7 * this.joy + 3 * fury);
      figure.bones.Hale1.scale.setScalar(1 + 0.32 * fury); // halen blir tykk når det reiser bust
      const flat = pose === 'sit' ? -this.tip * 0.75 : 0;
      TAIL.forEach((name, i) => this.bend(name, (i ? 0.05 * Math.sin(t * 1.1 - i) : flat + 0.12 * run - 0.5 * nose) + (i ? -0.10 : 0.12) * run, (0.10 + 0.22 * much + 0.10 * fury) * Math.sin(this.wag - 0.8 * i) - 0.8 * sway * (i ? 0.6 : 1), 0));
    }

    if (own.gait === 'float') this.waves(go, run, leap, pose, gather, strike);
    else this.walks({ go, run, flies, whole, arc, reach, leap, pose, gather, strike });

    // Ansiktet.
    this.blink -= delta;
    if (this.blink < -SHUT) this.blink = Math.random() < 0.15 ? 0.12 : 1.5 + Math.random() * 4;
    this.shut = (this.shut ?? 0) + ((closed ? 1 : 0) - (this.shut ?? 0)) * soft(10);
    uniforms.uBlink.value = Math.max(this.shut, (own.drowsy ?? 0) * (1 - fury), this.blink < 0 ? Math.sin(Math.PI * -this.blink / SHUT) : 0.5 * smooth(Math.abs(wring), 0, 0.3));
    const cross = Math.max(fury, (own.stern ?? 0) * (1 - 0.7 * smooth(this.joy, 0.6, 1))); // rovdyrene ser strenge ut til de blir klappet
    uniforms.uMood.value.set(0.55 * smooth(this.joy, 0.5, 1) * (1 - cross), 0, -(own.stern ? 1.15 : 0.85) * cross, 0);
    uniforms.uGaze.value.set(clamp((turn - this.yaw) * 0.3, -0.2, 0.2), 0);
    figure.update(delta, eye);
    const far = Math.hypot(this.x - eye.x, this.z - eye.z);
    if (this.hairs) this.hairs.visible = far < 3 * this.fine;
    this.apart = far;
    for (const m of this.lines) m.visible = far < LINED;
    const lift = Math.min(1, this.high / (0.6 * size));
    if (this.root.visible) this.shadow.lay(this.x + ahead * sin, this.ground + 0.006, this.z + ahead * cos, own.wide * size * (1 - 0.35 * lift), figure); else this.shadow.mesh.visible = false;
    this.root.updateWorldMatrix(true, true);
  }

  // Beina. I hvert skritt står foten stille på bakken mens kroppen går over den.
  walks({ go, run, flies, whole, arc, reach, leap, pose, gather, strike }) {
    const { hips, own, size } = this;
    const pace = clamp(this.speed / size, -1.2, 4.5);
    const down = lerp(0.62, 0.42, run);
    const hop = own.gait === 'hop';
    const most = 0.52 * hips; // lenger enn dette rekker ikke beina
    for (const leg of this.legs) {
      let [along, lift, curl, out] = [0, 0, 0, 0];
      if (hop) {
        // Bakbeina skyver fra og henger etter, og forbeina strekkes fram og tar imot.
        along = leg.front ? 0.05 * arc + 0.03 * reach : -0.13 * reach;
        lift = leg.front ? 0.035 * arc : 0.02 * arc - 0.05 * reach;
        curl = leg.front ? -0.3 * arc : 0.9 * reach;
      } else {
        const f = (this.phase + leg.step) % 1;
        const long = clamp(pace * whole * down, -most, most) * 1.7;
        if (f < down) along = long * (0.5 - f / down);
        else {
          const u = (f - down) / (1 - down);
          along = long * (-0.5 + u * u * (3 - 2 * u));
          lift = go * Math.sin(Math.PI * u) * hips * lerp(0.17, 0.30, run);
          curl = go * Math.sin(Math.PI * Math.min(1, u * 1.3)) * (leg.front ? 0.8 : 0.5);
        }
        // I lufta trekkes beina inn og bakover.
        const tuck = Math.max(flies, 0.8 * leap);
        along = lerp(along, leg.front ? -0.03 : -0.085, flies) + 0.02 * leap * (leg.front ? 1 : -1);
        lift = lerp(lift, 0.035, tuck);
        curl = lerp(curl, 0.7, tuck);
        out = -0.02 * flies;
      }
      foot.copy(leg.end);
      foot.z += along + (pose === 'sit' && !hop ? (leg.front ? 0 : 0.055) : pose === 'lie' && !hop ? (leg.front ? 0.055 : 0.03) : 0) * (1 - go);
      foot.x += leg.side * (out + (pose === 'sit' && !leg.front && !hop ? 0.014 : 0));
      foot.y += lift;
      if (leg.front && !hop) {
        const claws = leg.side === this.paw;
        foot.z += (claws ? 0.02 * gather + 0.13 * strike : 0.05 * strike);
        foot.y += claws ? 0.07 * gather + 0.13 * strike : 0.05 * strike;
        foot.x -= claws ? leg.side * 0.045 * strike : 0;
        curl += claws ? 0.7 * gather - 0.9 * strike : 0.3 * strike;
      }
      this.step(leg, curl, foot);
    }
  }

  // De åtte armene går i bølger. Når det går fort, slår de sammen og henger etter.
  waves(go, run, leap, pose, gather, strike) {
    const t = this.time;
    const pulse = Math.sin(2 * Math.PI * this.phase);
    ARMS.forEach((w, i) => {
      for (const side of [1, -1]) {
        const a = side * w;
        const s = side > 0 ? 'L' : 'R';
        const fore = Math.cos(a);          // 1 er rett fram og -1 rett bak
        const mine = i * 1.7 + (side > 0 ? 0 : 0.9);
        const idle = 0.07 * Math.sin(t * 1.5 + mine);
        const swim = go * 0.26 * Math.sin(2 * Math.PI * this.phase + 0.5 * i);
        const wave = this.joy > 0.7 && i === 1 ? 0.6 * smooth(this.joy, 0.7, 1) * (0.7 + 0.3 * Math.sin(t * 7)) * (side > 0 || leap > 0 ? 1 : 0) : 0; // den vinker
        const drop = -(0.16 + 0.30 * run) * go + (pose === 'lie' ? 0.06 : 0) - 0.4 * leap;
        const slam = i < 2 ? (i ? 0.6 : 1) * (0.9 * gather - 0.35 * strike) + 0.30 * this.fury * (1 - strike) : 0; // de fremste løftes og slår ned
        const lifts = idle + swim + drop + wave + slam;
        this.turn(`Arm${i}a${s}`, this.raise(a, lifts, 0.5 * run * go * (fore > 0 ? 1 : 0.2)));
        this.turn(`Arm${i}b${s}`, this.raise(a, 0.9 * idle - 0.35 * go * (0.5 + 0.5 * pulse) + 0.5 * wave + 0.7 * slam));
        this.turn(`Arm${i}c${s}`, this.raise(a, 0.16 * Math.sin(t * 1.5 + mine - 0.9) - 0.4 * go + 0.4 * wave));
        this.turn(`Arm${i}d${s}`, this.raise(a, 0.24 * Math.sin(t * 1.5 + mine - 1.7) + 0.3 * wave * Math.sin(t * 7)));
      }
    });
  }

  // Løfter en arm som peker ut i retningen a. trail bøyer den bakover.
  raise(a, up, trail = 0) {
    axis.set(Math.cos(a), 0, -Math.sin(a));
    q.setFromAxisAngle(axis, -up);
    if (trail) q.premultiply(back.setFromAxisAngle(axis.set(1, 0, 0), trail));
    return q;
  }

  dispose() { this.hairs?.removeFromParent(); this.hairs?.material.dispose(); this.shadow.mesh.removeFromParent(); this.figure.dispose(); }
}
