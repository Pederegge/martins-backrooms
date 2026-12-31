// Mølla midt i MEADOW. Nederst er det ett rom av stein man går gjennom, og over taket står et åttekantet tårn av spon som smalner av, med en topp som bærer vingene.
// Alt er med i samme tegnekall som hekkene og høyet. Det som er i veien er bare veggene i det nederste rommet, så ingenting ute er noe man kan stå på.
import * as THREE from 'three';
import { HEIGHT } from './bane.js';
import { roll } from './smaatt.js';

const V = (...a) => new THREE.Vector3(...a);
const mix = THREE.MathUtils.lerp;
const [WOOD, CLOTH] = [4, 5];
export const [SHINGLE, STONE] = [6, 7]; // se stuff() i duelleng.js

const HALF = 4.125;                                    // ut til veggene i rommet nederst
const TOWER = { low: 3.8, high: 9, foot: 3.25, neck: 2.05 }; // høyde over gulvet, og fra midten ut til sidene
const HUB = { y: 9.95, z: 3.5, tilt: 0.14 };           // akselen peker litt oppover, så vingene går klar av tårnet
const REACH = 4.75;
const OAK = [0.46, 0.33, 0.22], DARK = [0.26, 0.17, 0.11], TRIM = [0.86, 0.8, 0.68], GREY = [0.42, 0.33, 0.24], CAP = [0.4, 0.15, 0.1];
const BLUE = [0.13, 0.33, 0.68], ORANGE = [0.86, 0.33, 0.08];

export const millHub = (ground) => ({ at: V(32, ground + HUB.y, 30 + HUB.z), axis: V(0, Math.sin(HUB.tilt), Math.cos(HUB.tilt)) });

// En firkant med hjørnene etter tur, delt opp så fargen kan skifte. uv er i meter. away er et punkt på innsiden.
function sheet(heap, m, [a, b, c, d], sort, tint, away, { nx = 1, ny = 1, from = [0, 0] } = {}) {
  const [p, n, uv, index] = [[], [], [], []];
  const wide = Math.max(a.distanceTo(b), d.distanceTo(c)), tall = a.clone().lerp(b, 0.5).distanceTo(d.clone().lerp(c, 0.5));
  const out = b.clone().sub(a).add(c).sub(d).cross(d.clone().sub(a).add(c).sub(b)).normalize();
  if (out.dot(a.clone().add(b).add(c).add(d).multiplyScalar(0.25).sub(away)) < 0) out.negate();
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const [s, t] = [i / nx, j / ny];
    const low = a.clone().lerp(b, s), at = low.lerp(d.clone().lerp(c, s), t);
    p.push(at.x, at.y, at.z); n.push(out.x, out.y, out.z);
    uv.push(from[0] + (s - 0.5) * mix(a.distanceTo(b), d.distanceTo(c), t) + 0.001 * wide, from[1] + t * tall);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; index.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  heap.add(g, m, sort, tint);
}

// En bjelke fra et sted til et annet.
function beam(heap, m, a, b, wide, deep, tint, more) {
  const way = b.clone().sub(a);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way.clone().normalize());
  heap.add(new THREE.BoxGeometry(wide, way.length(), deep), m.clone().multiply(new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), q, V(1, 1, 1))), WOOD, tint, more);
}

// Steinveggen utenpå rommet, med hull der dørene og vinduene er, og hjørnestein.
function base(heap, m, doors) {
  const shade = (at) => [0.52, 0.47, 0.39].map((c) => c * (0.62 + 0.38 * THREE.MathUtils.smoothstep(at.y - m.elements[13], -0.2, 1)) * (1 - 0.45 * THREE.MathUtils.smoothstep(at.y - m.elements[13], 1.9, 2.7)));
  const o = HALF + 0.022, low = -0.75;
  for (const [side, to] of [['n', (u) => [u, -o]], ['s', (u) => [u, o]], ['v', (u) => [-o, u]], ['ø', (u) => [o, u]]]) {
    const piece = (u0, y0, u1, y1) => {
      const at = (u, y) => { const [x, z] = to(u); return V(x, y, z); };
      sheet(heap, m, [at(u0, y0), at(u1, y0), at(u1, y1), at(u0, y1)], STONE, shade, V(0, 1, 0), { ny: 3, from: [(u0 + u1) / 2 + side.charCodeAt(0) * 3.1, y0] });
    };
    for (let i = 0; i < 4; i++) {
      const [a, b] = [i * 2 - 4 - (i ? 0 : o - 4), i * 2 - 2 + (i < 3 ? 0 : o - 4)];
      if (doors.includes(side + i)) { piece(a, 2.2, b, HEIGHT); continue; }
      const mid = i * 2 - 3;
      piece(a, low, b, 0.72); piece(a, 2.26, b, HEIGHT); piece(a, 0.72, mid - 0.55, 2.26); piece(mid + 0.55, 0.72, b, 2.26);
      sheet(heap, m, [[mid - 0.55, 0.72], [mid + 0.55, 0.72], [mid + 0.55, 0.88], [mid - 0.55, 0.88]].map(([u, y]) => { const [x, z] = to(u); return V(x, y, z); }), WOOD, TRIM, V(0, 1, 0)); // under ruta
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 9; i++) {
    const k = roll(i * 3.1 + sx * 7 + sz * 13), long = i % 2;
    heap.add(new THREE.BoxGeometry(long ? 0.62 : 0.4, 0.375, long ? 0.4 : 0.62).translate(sx * (HALF + 0.16 - (long ? 0.31 : 0.2)), -0.5 + i * 0.385, sz * (HALF + 0.16 - (long ? 0.2 : 0.31))), m, 2, [0.5, 0.46, 0.39].map((c) => c * (0.8 + 0.4 * k)));
  }
}

const ANGLES = Array.from({ length: 8 }, (_, i) => (i + 0.5) * Math.PI / 4);
const ring = (y, out) => ANGLES.map((a) => V(Math.cos(a) * out / Math.cos(Math.PI / 8), y, Math.sin(a) * out / Math.cos(Math.PI / 8)));

// Skråtaket fra steinveggen inn til tårnet.
function skirt(heap, m) {
  const [eave, wide] = [2.52, HALF + 0.55];
  const steps = Array.from({ length: 16 }, (_, i) => i * Math.PI / 8 + Math.PI / 16 * 0);
  const outer = (a, y, w) => { const k = w / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); return V(Math.cos(a) * k, y, Math.sin(a) * k); };
  const inner = (a) => { const off = ((a + Math.PI / 8) % (Math.PI / 4)) - Math.PI / 8; const k = TOWER.foot / Math.cos(off); return V(Math.cos(a) * k, TOWER.low + 0.05, Math.sin(a) * k); };
  steps.forEach((a, i) => {
    const b = a + Math.PI / 8;
    const [p, q, r, s] = [outer(a, eave, wide), outer(b, eave, wide), inner(b), inner(a)];
    sheet(heap, m, [p, q, r, s], SHINGLE, (at) => CAP.map((c) => c * (0.95 - 0.4 * THREE.MathUtils.smoothstep(at.y - m.elements[13], 3.3, 3.85))), V(0, 0, 0), { ny: 3, from: [i * 1.7, 0] });
    sheet(heap, m, [p, q, outer(b, eave + 0.02, HALF - 0.1), outer(a, eave + 0.02, HALF - 0.1)], WOOD, OAK.map((c) => c * 0.5), V(0, 9, 0));
  });
  for (const s of [-1, 1]) for (const along of [0, 1]) {
    const at = (u) => (along ? V(s * wide, eave, u) : V(u, eave, s * wide));
    beam(heap, m, at(-wide - 0.05), at(wide + 0.05), 0.09, 0.17, TRIM);
  }
}

function tower(heap, m) {
  const { low, high, foot, neck } = TOWER;
  const at = (t) => ring(mix(low, high, t), mix(foot, neck, t));
  const side = (i) => { const a = ANGLES[(i + 7) % 8] + Math.PI / 8; return Math.abs(Math.cos(a)) < 0.1 ? null : Math.cos(a) < 0 ? BLUE : ORANGE; };
  const [a, b] = [at(0), at(1)];
  const belt = at(0.91);
  for (let i = 0; i < 8; i++) {
    const j = (i + 7) % 8; // siden som vender mot vinkelen i · 45°
    const tone = (p) => GREY.map((c) => c * (0.72 + 0.28 * THREE.MathUtils.smoothstep(p.y - m.elements[13], 3.8, 5)) * (1 - 0.4 * THREE.MathUtils.smoothstep(p.y - m.elements[13], 8.1, 8.6)));
    sheet(heap, m, [a[j], a[i], b[i], b[j]], SHINGLE, tone, V(0, 5, 0), { ny: 5, from: [i * 2.3, 0] });
    beam(heap, m, a[i], b[i], 0.17, 0.17, TRIM.map((c) => c * (0.9 + 0.1 * roll(i))));
    // Malt belte under toppen: blått mot vest og oransje mot øst, så du ser hvor du er fra hele banen.
    const push = (v, k) => V(v.x * k, v.y, v.z * k);
    sheet(heap, m, [push(belt[j], 1.03), push(belt[i], 1.03), push(b[i], 1.05), push(b[j], 1.05)], WOOD, side(i) ?? TRIM, V(0, 8, 0));
    beam(heap, m, push(belt[j], 1.035), push(belt[i], 1.035), 0.08, 0.08, TRIM);
    beam(heap, m, push(b[j], 1.1), push(b[i], 1.1), 0.2, 0.16, DARK);
    beam(heap, m, push(a[j], 1.02).setY(low + 0.02), push(a[i], 1.02).setY(low + 0.02), 0.12, 0.12, TRIM);
  }
  // Små vinduer med skodder i fargen til siden.
  for (const [i, t, size] of [[0, 0.27, 1], [4, 0.27, 1], [0, 0.66, 0.74], [4, 0.66, 0.74], [6, 0.4, 0.9], [2, 0.62, 0.7], [1, 0.45, 0.8], [3, 0.45, 0.8]]) {
    const ang = i * Math.PI / 4, out = mix(foot, neck, t);
    const up = V(0, high - low, 0).add(V(Math.cos(ang), 0, Math.sin(ang)).multiplyScalar(neck - foot)).normalize();
    const along = V(-Math.sin(ang), 0, Math.cos(ang));
    const f = m.clone().multiply(new THREE.Matrix4().makeBasis(along, up, along.clone().cross(up)).setPosition(Math.cos(ang) * out, mix(low, high, t), Math.sin(ang) * out));
    if (along.clone().cross(up).dot(V(Math.cos(ang), 0, Math.sin(ang))) < 0) f.multiply(new THREE.Matrix4().makeRotationY(Math.PI));
    const [w, h] = [0.62 * size, 0.92 * size];
    heap.box(f, [0, 0, 0.02], [w, h, 0.05], [0.05, 0.07, 0.1]);
    for (const s of [-1, 1]) { heap.box(f, [s * (w / 2 + 0.03), 0, 0.05], [0.08, h + 0.14, 0.1], TRIM); heap.box(f, [0, s * (h / 2 + 0.03), 0.05], [w + 0.14, 0.08, s < 0 ? 0.18 : 0.12], TRIM); }
    heap.box(f, [0, 0, 0.05], [0.04, h, 0.05], TRIM); heap.box(f, [0, 0.03, 0.05], [w, 0.04, 0.05], TRIM);
    const paint = Math.abs(Math.cos(ang)) < 0.1 ? OAK : Math.cos(ang) < 0 ? BLUE : ORANGE;
    for (const s of [-1, 1]) { const x = s * (w + 0.09); heap.box(f, [x, 0, 0.05], [w * 0.52, h + 0.08, 0.05], paint); for (const y of [-0.28, 0.28]) heap.box(f, [x, y * h, 0.085], [w * 0.5, 0.07, 0.03], paint.map((c) => c * 0.75)); }
  }
}

// Toppen: et tak som er formet som en båt på hodet. Det er den som dreies mot vinden, med bjelkene bak.
function cap(heap, m) {
  const y = TOWER.high + 0.08;
  const ribs = [[-2.75, 0.75, 0.85], [-2.1, 1.75, 1.6], [-1, 2.24, 2.12], [0.4, 2.3, 2.3], [1.7, 2.1, 2.2], [2.75, 1.65, 1.95]];
  const arch = ([z, w, h]) => Array.from({ length: 13 }, (_, i) => { const s = i / 6 - 1, u = 1 - Math.abs(s); return V(Math.sign(s) * w * Math.sqrt(1 - u ** 1.7), y + h * u, z); });
  const rows = ribs.map(arch);
  for (let r = 1; r < rows.length; r++) for (let i = 0; i < 12; i++) {
    const left = i < 6, [p, q] = left ? [i, i + 1] : [i + 1, i];
    const t = left ? i / 6 : (11 - i) / 6;
    sheet(heap, m, [rows[r - 1][p], rows[r][p], rows[r][q], rows[r - 1][q]], SHINGLE, CAP.map((c) => c * (0.7 + 0.35 * t)), V(0, y, 0), { from: [ribs[r][0] * 1, t * 2.6] });
  }
  for (const [row, s] of [[rows[0], -1], [rows.at(-1), 1]]) for (let i = 0; i < 6; i++) { // gavlene, av bord
    sheet(heap, m, [row[i], row[12 - i], row[11 - i], row[i + 1]], WOOD, OAK.map((c) => c * (0.85 + 0.25 * roll(i + s))), V(0, y, 0));
    if (s > 0) { beam(heap, m, row[i], row[i + 1], 0.13, 0.16, TRIM); beam(heap, m, row[12 - i], row[11 - i], 0.13, 0.16, TRIM); }
  }
  for (let r = 1; r < rows.length; r++) beam(heap, m, rows[r - 1][6], rows[r][6], 0.16, 0.12, DARK);
  heap.add(new THREE.CylinderGeometry(0.03, 0.05, 0.6, 8).translate(0, y + 2.5, 0.4), m, WOOD, DARK);
  heap.add(new THREE.SphereGeometry(0.11, 12, 8).translate(0, y + 2.85, 0.4), m, WOOD, [0.9, 0.62, 0.2]);
  // Halen man dreier toppen med.
  const tail = V(0, 5, -4.75);
  beam(heap, m, V(0, y + 0.3, -2.3), tail, 0.16, 0.2, OAK);
  for (const s of [-1, 1]) { beam(heap, m, V(s * 2.05, y + 0.1, -0.9), tail.clone().add(V(s * 0.06, 0.25, 0.1)), 0.1, 0.12, OAK); beam(heap, m, V(-s * 0.05, 7.2, -3.45).setX(0), V(s * 1.13, 7.25, -2.65), 0.07, 0.08, OAK); }
  heap.add(new THREE.TorusGeometry(0.34, 0.035, 6, 20).rotateY(Math.PI / 2).translate(0.16, 5.15, -4.72), m, WOOD, DARK);
  for (let k = 0; k < 3; k++) heap.add(new THREE.BoxGeometry(0.03, 0.66, 0.04).rotateX(k * Math.PI / 3).translate(0.16, 5.15, -4.72), m, WOOD, OAK);
}

// Fire vinger av sprosser, med seil av duk over det meste.
function sails(heap, m) {
  const hub = m.clone().multiply(new THREE.Matrix4().makeRotationX(-HUB.tilt).setPosition(0, HUB.y, HUB.z));
  heap.add(new THREE.CylinderGeometry(0.2, 0.27, 1.5, 14).rotateX(Math.PI / 2).translate(0, 0, -0.7), hub, WOOD, DARK);
  const spin = 1;
  heap.add(new THREE.BoxGeometry(0.5, 0.5, 0.42), hub, WOOD, DARK, { spin });
  heap.add(new THREE.CylinderGeometry(0.1, 0.2, 0.2, 12).rotateX(Math.PI / 2).translate(0, 0, 0.3), hub, WOOD, [0.3, 0.3, 0.32], { spin });
  for (let k = 0; k < 4; k++) {
    const arm = hub.clone().multiply(new THREE.Matrix4().makeRotationZ(k * Math.PI / 2 + 0.4));
    heap.add(new THREE.CylinderGeometry(0.055, 0.12, REACH, 6).translate(0, REACH / 2, k % 2 ? 0.07 : -0.07), arm, WOOD, OAK, { spin });
    const blade = arm.clone().multiply(new THREE.Matrix4().makeRotationY(0.2).setPosition(0, 0, k % 2 ? 0.07 : -0.07));
    const [low, high, wide] = [1.05, REACH - 0.05, 1.22];
    const n = 10;
    for (let i = 0; i <= n; i++) heap.add(new THREE.BoxGeometry(wide + 0.22, 0.05, 0.045).translate(wide / 2 - 0.11, mix(low, high, i / n), 0.03), blade, WOOD, TRIM.map((c) => c * 0.92), { spin });
    for (const x of [-0.2, wide * 0.52, wide]) heap.add(new THREE.BoxGeometry(0.05, high - low + 0.05, 0.045).translate(x, (low + high) / 2, 0.03), blade, WOOD, TRIM.map((c) => c * 0.92), { spin });
    const duk = new THREE.PlaneGeometry(wide - 0.1, high - low - 0.5, 4, 10);
    const p = duk.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -0.03 - 0.09 * Math.cos(p.getX(i) * 2.8) * (0.7 + 0.3 * Math.cos(p.getY(i) * 5.4))); // duken buer seg i vinden
    duk.computeVertexNormals();
    heap.add(duk.translate(wide / 2 + 0.01, (low + high) / 2 + 0.18, 0), blade, CLOTH, [0.98, 0.88, 0.68], { spin });
  }
}

export function buildMill(heap, ground, doors) {
  const m = new THREE.Matrix4().makeTranslation(32, ground, 30);
  base(heap, m, doors); skirt(heap, m); tower(heap, m); cap(heap, m); sails(heap, m);
}
