// Delene man bygger med i den store jungelen: formene, prisen og hvor de hører til. Alt er bambus, bast, blader og stein.
// Midten av flisa er null, og høyden er gulvet den står på. Vegger står langs x.
import * as THREE from 'three';
import { roll as wob } from './smaatt.js';

const WOOD = [0.95, 0.82, 0.64];
const DARK = [0.55, 0.44, 0.33];
const CANE = [1.42, 1.2, 0.5];
const GREEN = [0.92, 1.18, 0.42];
const ROPE = [1.55, 1.2, 0.7];
const PALE = [1.6, 1.3, 0.95];
const shade = (c, k) => c.map((v) => v * k);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Et bambusrør med ledd.
function cane(p, a, b, r, tint = CANE, sides = 8) {
  p.tube(a, b, r, tint, sides);
  const [from, to] = [V(...a), V(...b)];
  const long = from.distanceTo(to);
  const way = to.clone().sub(from).normalize();
  for (let at = 0.22 + 0.2 * wob(a[0] * 7 + a[1] * 5 + a[2] * 3); at < long - 0.1; at += 0.46) {
    const c = from.clone().addScaledVector(way, at);
    p.rod(c.toArray(), c.addScaledVector(way, 0.035).toArray(), r * 1.13, shade(tint, 0.66), 6);
  }
}

// Bast surret rundt et kryss.
function lash(p, [x, y, z], r, along = 'y') {
  const d = 0.055;
  const [a, b] = { x: [[x - d, y, z], [x + d, y, z]], y: [[x, y - d, z], [x, y + d, z]], z: [[x, y, z - d], [x, y, z + d]] }[along];
  p.tube(a, b, r, ROPE, 7);
}

// Et stort blad som henger, fra roten og ut.
function frond(p, matrix, long, wide, tint) {
  const at = (t, s) => V(s * wide * Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.86)) ** 0.7, 0.05 * Math.sin(t * 3) - 0.045 * Math.abs(s), t * long).applyMatrix4(matrix).toArray();
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const [t, u] = [i / 3, (i + 1) / 3];
    const q = [at(t, 0), at(u, 0), at(u, s), at(t, s)];
    p.quad(...(s > 0 ? q.reverse() : q), shade(tint, s > 0 ? 1 : 0.86));
  }
}

// En banan av gull.
function golden(p, matrix) {
  const line = new THREE.CatmullRomCurve3([[-0.2, 0.42], [0.08, 0.58], [0.2, 0.9], [0.12, 1.25], [-0.12, 1.5]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const g = new THREE.TubeGeometry(line, 18, 1, 10);
  const at = g.attributes.position;
  for (let k = 0; k < at.count; k++) { const t = Math.floor(k / 11) / 18; const c = line.getPointAt(t); const r = 0.03 + 0.13 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.88)) ** 0.6; at.setXYZ(k, c.x + (at.getX(k) - c.x) * r, c.y + (at.getY(k) - c.y) * r, at.getZ(k) * r); }
  g.computeVertexNormals();
  p.add(g, matrix, [4.2, 2.9, 0.45], 0.02);
}

export const SHAPES = {
  gulv(p) {
    for (let i = 0; i < 8; i++) p.box([(i - 3.5) * 0.25, -0.04, 0.03 * (wob(i) - 0.5)], [0.236, 0.08, 1.97], { tint: shade(i % 3 ? CANE : GREEN, 0.74 + 0.26 * wob(i)) });
    for (const z of [-0.78, 0.78]) { cane(p, [-1, -0.14, z], [1, -0.14, z], 0.075, shade(CANE, 0.7)); for (const x of [-0.75, 0.25]) p.box([x, 0.004, z], [0.2, 0.012, 0.05], { tint: ROPE, under: false }); }
  },
  bro(p) { // langs z, med tau å holde i
    for (let i = 0; i < 7; i++) p.box([0.03 * (wob(i) - 0.5), -0.05 - 0.05 * Math.cos((i - 3) * 0.5), (i - 3) * 0.286], [1.34, 0.055, 0.21], { tint: shade(i % 3 ? WOOD : CANE, 0.75 + 0.35 * wob(i * 3)) });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const [a, b] = [i / 4, (i + 1) / 4].map((t) => [t * 2 - 1, 0.62 - 0.12 * Math.sin(Math.PI * t)]);
        p.tube([s * 0.74, a[1], a[0]], [s * 0.74, b[1], b[0]], 0.028, ROPE, 6);
      }
      p.tube([s * 0.62, -0.1, -1], [s * 0.62, -0.1, 1], 0.035, shade(ROPE, 0.8), 6);
      for (const z of [-0.66, 0, 0.66]) p.rod([s * 0.62, -0.1, z], [s * 0.74, 0.53, z], 0.014, ROPE, 4);
    }
  },
  stolpe(p) {
    cane(p, [0, -0.05, 0], [0, 2, 0], 0.095, CANE, 10);
    lash(p, [0, 1.9, 0], 0.115);
    lash(p, [0, 0.08, 0], 0.115);
  },
  vegg(p) { // bambus på rad, med et vindu i midten
    for (let i = 0; i < 10; i++) {
      const x = (i - 4.5) * 0.2;
      const c = shade(i % 3 === 1 ? GREEN : CANE, 0.72 + 0.32 * wob(i + 4));
      if (Math.abs(x) < 0.42) { cane(p, [x, 0, 0], [x, 0.78, 0], 0.096, c, 7); cane(p, [x, 1.5, 0], [x, 2, 0], 0.096, c, 7); } else cane(p, [x, 0, 0], [x, 2, 0], 0.096, c, 7);
    }
    for (const y of [0.3, 0.78, 1.5, 1.82]) { cane(p, [-1, y, 0.1], [1, y, 0.1], 0.045, shade(CANE, 0.62), 6); for (const x of [-0.9, -0.5, 0.5, 0.9]) lash(p, [x, y, 0.1], 0.062, 'x'); }
  },
  dor(p) {
    for (const s of [-1, 1]) for (const x of [0.9, 0.71]) cane(p, [s * x, 0, 0], [s * x, 2, 0], 0.096, shade(CANE, 0.75 + 0.3 * wob(x * 9 + s)), 7);
    for (const y of [1.66, 1.88]) { cane(p, [-1, y, 0], [1, y, 0], 0.1, shade(GREEN, 0.9), 8); for (const s of [-1, 1]) lash(p, [s * 0.8, y, 0], 0.125, 'x'); }
    // Bladene man går inn gjennom, holdt til side.
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) frond(p, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.45, s * (0.12 + 0.05 * i), s * 0.5)).setPosition(s * (0.4 + 0.1 * i), 1.62, 0.06 + 0.02 * i), 0.62 + 0.16 * i, 0.13, [0.55, 1.05, 0.32]);
  },
  rekkverk(p) {
    for (const x of [-0.95, 0, 0.95]) cane(p, [x, -0.1, 0], [x, 0.66, 0], 0.05, shade(CANE, 0.75), 7);
    for (const y of [0.3, 0.56]) { cane(p, [-1, y, 0], [1, y, 0], 0.036, CANE, 6); for (const x of [-0.95, 0, 0.95]) lash(p, [x, y, 0], 0.066, 'x'); }
  },
  stige(p) {
    for (const s of [-1, 1]) cane(p, [s * 0.36, -0.02, 0], [s * 0.36, 2.3, 0], 0.045, CANE, 7);
    for (let i = 0; i < 8; i++) { const y = 0.2 + i * 0.27; p.tube([-0.44, y, 0], [0.44, y, 0], 0.033, WOOD, 6); if (i % 2) for (const s of [-1, 1]) lash(p, [s * 0.36, y, 0], 0.06, 'x'); }
  },
  trapp(p) { // opp mot minus z
    for (let i = 0; i < 8; i++) p.box([0, 0.22 + i * 0.25, 0.875 - i * 0.25], [1.5, 0.07, 0.3], { tint: shade(i % 2 ? CANE : WOOD, 0.8 + 0.3 * wob(i)) });
    for (const s of [-1, 1]) cane(p, [s * 0.76, 0.03, 1], [s * 0.76, 1.97, -1], 0.07, shade(CANE, 0.75));
  },
  tak(p) { // stiger mot minus z, lagt av store blader
    const tilt = Math.atan2(1, 2);
    for (const x of [-0.8, 0, 0.8]) cane(p, [x, -0.06, 1], [x, 0.94, -1], 0.05, shade(CANE, 0.65), 6);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) {
      const t = (i + 0.35 + 0.15 * wob(i * 3 + j)) / 5;
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt - 0.09, 0.2 * (wob(i * 7 + j) - 0.5), 0, 'YXZ')).setPosition((j - 2.5) * 0.35 + 0.09 * (i % 2 - 0.5), 1.08 - t + 0.012 * (j % 2), -1 + 2 * t - 0.42);
      frond(p, m, 0.72, 0.23, shade(wob(i * 5 + j * 11) < 0.25 ? [1.35, 1.12, 0.42] : [0.6, 1.02, 0.34], 0.72 + 0.45 * wob(i * 7 + j)));
    }
  },
  koye(p) { // hengekøye mellom to stolper
    for (const s of [-1, 1]) { cane(p, [s * 0.95, -0.05, 0], [s * 0.88, 1.35, 0], 0.07, CANE, 8); lash(p, [s * 0.885, 1.2, 0], 0.092); }
    const at = (u, v) => [u * 0.7, 0.42 + 0.55 * u * u + 0.2 * v * v, v * 0.36 * (1 - 0.55 * u * u)];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
      const [a, b, c, d] = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([k, l]) => at(k / 4 - 1, l / 2 - 1));
      const tint = i % 2 ? [2.3, 0.85, 0.4] : [2.2, 1.8, 1.15];
      p.quad(a, b, c, d, tint);
      p.quad(d, c, b, a, shade(tint, 0.7));
    }
    for (const s of [-1, 1]) for (const v of [-1, -0.3, 0.3, 1]) p.rod(at(s, v), [s * 0.885, 1.2, 0], 0.012, ROPE, 4);
  },
  pigger(p) { // spisset bambus som peker utover og opp
    for (const z of [-0.45, 0.45]) cane(p, [-0.98, 0.16, z], [0.98, 0.16, z], 0.06, shade(CANE, 0.6), 7);
    for (let i = 0; i < 9; i++) {
      const [x, s] = [(i - 4) * 0.22, i % 2 ? 1 : -1];
      const [a, b] = [[x, 0, s * -0.3], [x + 0.08 * (wob(i) - 0.5), 0.86 + 0.2 * wob(i * 3), s * 0.62]];
      const c = a.map((v, k) => v + (b[k] - v) * 0.72);
      p.tube(a, c, 0.05, CANE, 7);
      p.tube(c, b, 0.05, [1.9, 1.75, 1.15], 7, 0.004);
      lash(p, [a[0], 0.16, s * -0.18], 0.075, 'z');
    }
  },
  totem(p) { // tre apefjes oppå hverandre
    const ball = (x, y, z, sx, sy, sz, c) => p.add(new THREE.SphereGeometry(1, 12, 9), new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z), c, 0.4);
    p.box([0, 0.09, 0], [0.86, 0.18, 0.86], { tint: [0.7, 0.68, 0.62] });
    [[1.9, 0.62, 0.42], [0.42, 1.25, 1.35], [2.3, 1.7, 0.4]].forEach((paint, n) => {
      const y = 0.18 + n * 0.72;
      p.tube([0, y, 0], [0, y + 0.72, 0], 0.32 - 0.02 * n, shade(WOOD, 0.85 + 0.1 * n), 14);
      p.tube([0, y + 0.66, 0], [0, y + 0.73, 0], 0.35 - 0.02 * n, paint, 14);
      ball(0, y + 0.24, 0.22, 0.24, 0.17, 0.17, PALE);
      for (const s of [-1, 1]) {
        ball(s * 0.11, y + 0.46, 0.26, 0.085, 0.095, 0.07, [2.1, 2, 1.8]);
        ball(s * 0.11, y + 0.45, 0.325, 0.035, 0.045, 0.025, [0.08, 0.07, 0.06]);
        ball(s * 0.36, y + 0.42, 0, 0.12, 0.14, 0.06, PALE);
      }
      // Munnen: sint, glad, forbauset.
      if (n === 2) ball(0, y + 0.19, 0.375, 0.06, 0.07, 0.03, [0.25, 0.08, 0.06]); else p.box([0, y + 0.18 + 0.02 * n, 0.385], [0.24, 0.05 + 0.04 * n, 0.03], { tint: [0.25, 0.08, 0.06] });
      if (n === 0) for (let i = 0; i < 4; i++) p.box([(i - 1.5) * 0.055, y + 0.185, 0.395], [0.035, 0.035, 0.02], { tint: [2.4, 2.3, 2] });
    });
    for (let i = 0; i < 7; i++) { const a = i * 0.898; frond(p, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-1.1, a, 0, 'YXZ')).setPosition(0, 2.32, 0), 0.6, 0.1, i % 2 ? [2.2, 0.5, 0.3] : [0.5, 1.15, 0.35]); }
  },
  benk(p) { // arbeidsbenk med pil og bue på
    for (const s of [-1, 1]) for (const z of [-0.3, 0.3]) cane(p, [s * 0.72, 0, z], [s * 0.66, 0.8, z * 0.8], 0.055, shade(CANE, 0.75), 7);
    for (let i = 0; i < 3; i++) p.box([0, 0.84, (i - 1) * 0.24], [1.6, 0.08, 0.225], { tint: shade(WOOD, 0.8 + 0.25 * wob(i + 2)) });
    p.add(new THREE.SphereGeometry(0.13, 9, 7), new THREE.Matrix4().makeScale(1.2, 0.8, 1).setPosition(-0.56, 0.96, 0.1), [0.7, 0.7, 0.68], 0.4);
    const bow = Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - 0.5) * 2.1; return [Math.sin(a) * 0.52 + 0.12, 0.905, 0.42 - Math.cos(a) * 0.52]; });
    for (let i = 0; i < 8; i++) p.tube(bow[i], bow[i + 1], 0.022, [0.85, 0.5, 0.28], 6);
    p.rod(bow[0], bow[8], 0.006, [2, 1.9, 1.5], 4);
    for (let i = 0; i < 3; i++) { p.rod([0.22 + 0.07 * i, 0.9, -0.3], [0.34 + 0.07 * i, 0.9, 0.26], 0.011, CANE, 5); p.add(new THREE.ConeGeometry(0.025, 0.08, 5).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(0.21 + 0.07 * i, 0.9, -0.33), [0.6, 0.62, 0.62], 0.1); }
  },
  huske(p) {
    for (const s of [-1, 1]) { p.tube([s * 0.92, -0.05, 0.5], [s * 0.92, 3.5, 0], 0.07, DARK, 8); p.tube([s * 0.92, -0.05, -0.5], [s * 0.92, 3.5, 0], 0.07, DARK, 8); }
    p.tube([-1.05, 3.5, 0], [1.05, 3.5, 0], 0.08, WOOD, 9);
  },
  sprett(p) {
    p.add(new THREE.CylinderGeometry(0.86, 0.86, 0.04, 26), new THREE.Matrix4().makeTranslation(0, 0.26, 0), [0.4, 0.95, 1.5], 0.3);
    p.add(new THREE.CylinderGeometry(0.42, 0.42, 0.045, 22), new THREE.Matrix4().makeTranslation(0, 0.262, 0), [1.9, 1.7, 1.3], 0.3);
    p.add(new THREE.TorusGeometry(0.9, 0.055, 8, 28).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 0.25, 0), [2, 0.45, 0.25], 0.3);
    for (let i = 0; i < 6; i++) { const a = i * 1.047; p.tube([Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9], [Math.cos(a) * 0.9, 0.26, Math.sin(a) * 0.9], 0.045, DARK, 7); }
  },
  lykt(p) {
    p.tube([0, 0, 0], [0, 1.25, 0], 0.045, DARK, 8);
    p.tube([0, 1.22, 0], [0.3, 1.22, 0], 0.03, DARK, 7);
    p.box([0.3, 1.14, 0], [0.17, 0.025, 0.17], { tint: DARK });
    p.box([0.3, 0.86, 0], [0.17, 0.025, 0.17], { tint: DARK });
    for (const a of [-1, 1]) for (const b of [-1, 1]) p.box([0.3 + a * 0.07, 1, b * 0.07], [0.015, 0.28, 0.015], { tint: DARK });
    p.add(new THREE.SphereGeometry(0.055, 10, 8), new THREE.Matrix4().makeTranslation(0.3, 0.98, 0), [16, 11, 5], 0.02);
  },
  flagg(p) {
    p.tube([0, 0, 0], [0, 2.6, 0], 0.04, WOOD, 8);
    p.add(new THREE.SphereGeometry(0.07, 10, 8), new THREE.Matrix4().makeTranslation(0, 2.64, 0), [2.6, 1.9, 0.4], 0.02);
    for (let i = 0; i < 6; i++) { // duken bølger
      const at = (t) => [0.04 + t * 0.95, 0, 0.09 * Math.sin(t * 6)];
      const [a, b] = [at(i / 6), at((i + 1) / 6)];
      const [ha, hb] = [0.33 * (1 - (i / 6) * 0.75), 0.33 * (1 - ((i + 1) / 6) * 0.75)];
      const q = [[a[0], 2.2 - ha, a[2]], [b[0], 2.2 - hb, b[2]], [b[0], 2.2 + hb, b[2]], [a[0], 2.2 + ha, a[2]]];
      p.quad(...q, i % 2 ? [2.6, 1.8, 0.35] : [2.2, 0.5, 0.25], null, 0.04);
    }
  },
  krystall(p) {
    for (let i = 0; i < 7; i++) {
      const [a, h] = [i * 2.4, 0.4 + 0.55 * wob(i * 3)];
      const r = i ? 0.2 : 0;
      p.add(new THREE.CylinderGeometry(0.001, h * 0.17, h, 6).toNonIndexed(), new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * r, h * 0.42, Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(a) * 0.5 * (i ? 1 : 0), 0, -Math.cos(a) * 0.5 * (i ? 1 : 0))), new THREE.Vector3(1, 1, 1)), [1.2, 6, 7.5], 0.05);
    }
  },
  banan(p) {
    p.box([0, 0.15, 0], [0.8, 0.3, 0.8], { tint: [0.7, 0.68, 0.62] });
    p.box([0, 0.34, 0], [0.6, 0.1, 0.6], { tint: [0.85, 0.82, 0.74] });
    golden(p, new THREE.Matrix4());
  },
  // Den man finner i jungelen, i håndstørrelse og med midten i null.
  gull(p) { golden(p, new THREE.Matrix4().makeScale(0.32, 0.32, 0.32).multiply(new THREE.Matrix4().makeTranslation(0, -0.95, 0))); },
  konge(p) {
    // En apekonge skåret i tre, med krone.
    const ball = (x, y, z, sx, sy, sz, c) => p.add(new THREE.SphereGeometry(1, 14, 10), new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z), c, 0.4);
    p.box([0, 0.12, 0], [1.1, 0.24, 1.1], { tint: [0.7, 0.68, 0.62] });
    ball(0, 0.75, 0, 0.42, 0.52, 0.36, WOOD);
    ball(0, 1.42, 0.04, 0.34, 0.33, 0.32, WOOD);
    ball(0, 1.36, 0.26, 0.24, 0.2, 0.16, [1.6, 1.3, 0.95]);
    for (const s of [-1, 1]) {
      ball(s * 0.36, 1.46, 0, 0.11, 0.13, 0.06, [1.5, 1.2, 0.9]);
      ball(s * 0.12, 1.5, 0.3, 0.05, 0.065, 0.05, [0.1, 0.09, 0.08]);
      p.tube([s * 0.4, 1.0, 0.05], [s * 0.52, 0.45, 0.28], 0.12, WOOD, 9);
      ball(s * 0.3, 0.34, 0.28, 0.2, 0.14, 0.26, WOOD);
    }
    p.add(new THREE.CylinderGeometry(0.27, 0.24, 0.12, 12), new THREE.Matrix4().makeTranslation(0, 1.76, 0.02), [4.2, 2.9, 0.45], 0.02);
    for (let i = 0; i < 6; i++) p.add(new THREE.ConeGeometry(0.07, 0.2, 5), new THREE.Matrix4().makeTranslation(Math.cos(i * 1.047) * 0.22, 1.9, 0.02 + Math.sin(i * 1.047) * 0.22), [4.2, 2.9, 0.45], 0.02);
  },
};

// at er hvor delen hører til: et gulv, et hjørne mellom fire fliser, en kant mellom to, eller midt på en flis.
// cost er bambus, lianer og stein. need er hvor mange gullbananer man må ha funnet. box er det man sikter på når den skal bort: bredde, og høyden fra og til.
// tough er hvor mye den tåler når noen angriper.
export const PARTS = [
  { kind: 'gulv', name: 'Floor', at: 'gulv', cost: [2, 0, 0], tough: 5, box: [1, -0.15, 0.02], paint: true },
  { kind: 'bro', name: 'Rope bridge', at: 'gulv', cost: [1, 2, 0], tough: 4, box: [1, -0.15, 0.1], paint: true },
  { kind: 'stolpe', name: 'Pole', at: 'hjorne', cost: [1, 0, 0], tough: 6, box: [0.14, 0, 2], paint: true },
  { kind: 'vegg', name: 'Wall', at: 'kant', cost: [3, 0, 0], tough: 8, box: [1, 0, 2], paint: true },
  { kind: 'dor', name: 'Door', at: 'kant', cost: [2, 1, 0], tough: 7, box: [1, 0, 2] },
  { kind: 'rekkverk', name: 'Fence', at: 'kant', cost: [1, 0, 0], tough: 4, box: [1, 0, 0.65], paint: true },
  { kind: 'stige', name: 'Ladder', at: 'kant', cost: [1, 1, 0], tough: 4, box: [0.5, 0, 2.2], paint: true },
  { kind: 'trapp', name: 'Stairs', at: 'flis', cost: [3, 0, 0], tough: 6, box: [1, 0, 1.6] },
  { kind: 'tak', name: 'Leaf roof', at: 'flis', cost: [1, 2, 0], tough: 3, box: [1, 0, 1], paint: true },
  { kind: 'pigger', name: 'Spikes', at: 'flis', cost: [3, 1, 0], tough: 9, box: [0.9, 0, 0.9], paint: true },
  { kind: 'lykt', name: 'Lantern', at: 'flis', cost: [1, 1, 0], tough: 3, box: [0.4, 0, 1.3] },
  { kind: 'huske', name: 'Swing', at: 'flis', cost: [3, 2, 0], tough: 5, box: [1, 0, 3.5] },
  { kind: 'sprett', name: 'Trampoline', at: 'flis', cost: [2, 3, 0], tough: 5, box: [1, 0, 0.3] },
  { kind: 'koye', name: 'Hammock', at: 'flis', cost: [2, 3, 0], tough: 3, box: [1, 0, 1.3] },
  { kind: 'flagg', name: 'Flag', at: 'flis', cost: [1, 1, 0], tough: 3, box: [0.4, 0, 2.6] },
  { kind: 'totem', name: 'Ape totem', at: 'flis', cost: [3, 0, 2], tough: 14, box: [0.42, 0, 2.4] },
  { kind: 'benk', name: 'Workbench', at: 'flis', cost: [3, 1, 2], tough: 9, box: [0.8, 0, 1] },
  { kind: 'krystall', name: 'Crystal', at: 'flis', cost: [0, 0, 3], need: 3, tough: 9, box: [0.4, 0, 0.9] },
  { kind: 'banan', name: 'Gold banana', at: 'flis', cost: [0, 0, 4], need: 6, tough: 14, box: [0.42, 0, 1.9] },
  { kind: 'konge', name: 'Ape king', at: 'flis', cost: [4, 0, 4], need: 9, tough: 20, box: [0.5, 0, 2] },
];
export const PART = Object.fromEntries(PARTS.map((p) => [p.kind, p]));
