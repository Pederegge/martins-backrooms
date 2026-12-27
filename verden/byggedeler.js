// Delene man bygger med i den store jungelen: formene, prisen og hvor de hører til. Alt er runde stokker, tykt tau, blader og stein, malt i noen få glade farger.
// Midten av flisa er null, og høyden er gulvet den står på. Vegger står langs x.
import * as THREE from 'three';
import { goldNut } from './kokos.js';
import * as packed from './pakkedeler.js';
import { roll as wob } from './smaatt.js';

const WOOD = [1.5, 0.92, 0.45];
const DARK = [0.86, 0.5, 0.27];
const CANE = [1.75, 1.18, 0.5];
const GREEN = [1.95, 1.42, 0.68];
const ROPE = [2.2, 1.7, 1.0];
const PALE = [2.3, 1.75, 1.1];
const [TEAL, CORAL, SUNNY] = [[0.25, 1.35, 1.35], [2.5, 0.72, 0.42], [2.7, 1.85, 0.4]];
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

// En rund stokk med lyse ender, som er skåret rene.
function log(p, a, b, r, tint = WOOD, sides = 9) {
  p.tube(a, b, r, tint, sides);
  const [from, to] = [V(...a), V(...b)];
  const way = to.clone().sub(from).normalize();
  for (const [at, s] of [[from, -1], [to, 1]]) {
    const end = (k) => at.clone().addScaledVector(way, s * k).toArray();
    p.tube(end(-0.004), end(0.012), r * 0.86, PALE, sides);
    p.tube(end(0.01), end(0.016), r * 0.45, shade(WOOD, 0.9), 7);
  }
}
const knob = (p, x, y, z, r, tint) => p.add(new THREE.SphereGeometry(r, 10, 7), new THREE.Matrix4().makeTranslation(x, y, z), tint, 0.3);
// Tau som henger i en bue mellom to punkter.
function drape(p, a, b, low, r, tint = ROPE, parts = 6) {
  const at = (t) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t - (k === 1 ? low * 4 * t * (1 - t) : 0));
  for (let i = 0; i < parts; i++) p.tube(at(i / parts), at((i + 1) / parts), r, tint, 6);
}
// En blomst som vender framover.
function flower(p, x, y, z, r, tint) {
  for (let i = 0; i < 5; i++) { const a = i * 1.257; p.add(new THREE.SphereGeometry(r * 0.55, 7, 5), new THREE.Matrix4().makeScale(1, 1, 0.45).setPosition(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, z), tint, 0.1); }
  knob(p, x, y, z + Math.sign(z || 1) * r * 0.2, r * 0.36, SUNNY);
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

const GOLD = [3.6, 2.3, 0.2];

export const SHAPES = {
  ...packed.SHAPES,
  gulv(p) { // tykke planker med runde kanter, på to stokker
    for (let i = 0; i < 6; i++) {
      const [x, c] = [(i - 2.5) * 0.333, shade(i % 3 ? CANE : WOOD, 0.78 + 0.26 * wob(i))];
      p.box([x, -0.045, 0], [0.29, 0.09, 1.96], { tint: c });
      for (const s of [-1, 1]) p.tube([x + s * 0.135, -0.045, -0.98], [x + s * 0.135, -0.045, 0.98], 0.043, shade(c, 0.93), 6);
      for (const z of [-0.78, 0.78]) knob(p, x, 0.001, z, 0.022, shade(ROPE, 0.9));
    }
    for (const z of [-0.78, 0.78]) log(p, [-0.99, -0.17, z], [0.99, -0.17, z], 0.09, DARK, 8);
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
    log(p, [0, -0.05, 0], [0, 2, 0], 0.115, WOOD, 11);
    p.tube([0, 1.62, 0], [0, 1.74, 0], 0.122, TEAL, 11);
    for (const y of [0.1, 1.84]) for (let i = 0; i < 3; i++) p.tube([0, y + i * 0.036, 0], [0, y + 0.03 + i * 0.036, 0], 0.134, shade(ROPE, 0.9 + 0.1 * (i % 2)), 9);
  },
  vegg(p) { // runde stokker oppå hverandre, med et rundt vindu og en blomsterkasse
    const [mid, open] = [1.16, 0.4];
    for (let i = 0; i < 8; i++) {
      const y = 0.125 + i * 0.25;
      const c = shade(i % 2 ? WOOD : CANE, 0.76 + 0.24 * wob(i + 4));
      const gap = Math.abs(y - mid) < open + 0.02 ? Math.sqrt(Math.max(0, (open + 0.02) ** 2 - (y - mid) ** 2)) : 0;
      if (gap) for (const s of [-1, 1]) p.tube([s, y, 0], [s * gap, y, 0], 0.128, c, 9); else p.tube([-1, y, 0], [1, y, 0], 0.128, c, 9);
    }
    // Karmen: en ring på hver side, og treet mellom dem.
    for (const z of [-0.115, 0.115]) p.add(new THREE.TorusGeometry(open + 0.035, 0.06, 8, 24), new THREE.Matrix4().makeTranslation(0, mid, z), TEAL, 0.3);
    for (let i = 0; i < 24; i++) { const at = (k, z) => [Math.cos(k * 0.2618) * open, mid + Math.sin(k * 0.2618) * open, z]; p.quad(at(i, 0.12), at(i, -0.12), at(i + 1, -0.12), at(i + 1, 0.12), shade(WOOD, 0.8)); }
    for (const s of [-1, 1]) log(p, [s * 0.93, 0, 0.13], [s * 0.93, 2, 0.13], 0.06, DARK, 7);
    // En kasse på hver side, for det er ikke gitt hvilken som er ute.
    for (const s of [-1, 1]) p.box([0, 0.66, s * 0.21], [0.78, 0.15, 0.17], { tint: CORAL });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.19; p.add(new THREE.SphereGeometry(0.09, 7, 5), new THREE.Matrix4().makeTranslation(x, 0.76, s * 0.2), [0.5, 1.2, 0.35], 0.2); flower(p, x, 0.82 + 0.05 * wob(i * 3 + s), s * 0.28, 0.06, [[2.6, 2.4, 2.1], [2.6, 0.75, 1.0], SUNNY][i % 3]); }
  },
  dor(p) { // en rund bue med blader og en lykke av skjell
    for (const s of [-1, 1]) { log(p, [s * 0.86, 0, 0], [s * 0.86, 1.98, 0], 0.13, WOOD, 10); p.tube([s * 0.86, 0.95, 0], [s * 0.86, 1.05, 0], 0.137, CORAL, 10); }
    const arch = new THREE.TorusGeometry(0.66, 0.085, 8, 20, Math.PI);
    p.add(arch, new THREE.Matrix4().makeTranslation(0, 1.2, 0), TEAL, 0.3);
    for (const s of [-1, 1]) p.tube([s * 0.66, 0, 0], [s * 0.66, 1.2, 0], 0.085, TEAL, 9);
    log(p, [-1, 1.93, 0], [1, 1.93, 0], 0.11, DARK, 9);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) frond(p, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.25, s * (0.2 + 0.12 * i), s * 0.6)).setPosition(s * (0.3 + 0.2 * i), 1.9, 0.09), 0.36 + 0.07 * i, 0.1, [0.6, 1.25, 0.36]);
    flower(p, 0, 1.93, 0.13, 0.11, [2.6, 0.75, 1.0]);
  },
  rekkverk(p) {
    for (const x of [-0.92, 0, 0.92]) { p.tube([x, -0.1, 0], [x, 0.6, 0], 0.062, WOOD, 8); knob(p, x, 0.64, 0, 0.082, x ? CORAL : TEAL); p.tube([x, 0.42, 0], [x, 0.5, 0], 0.074, ROPE, 8); }
    for (const [a, b] of [[-0.92, 0], [0, 0.92]]) { drape(p, [a, 0.46, 0], [b, 0.46, 0], 0.09, 0.032); drape(p, [a, 0.22, 0], [b, 0.22, 0], 0.05, 0.026, shade(ROPE, 0.85)); }
    p.tube([-1, 0.02, 0], [1, 0.02, 0], 0.045, DARK, 7);
  },
  stige(p) {
    for (const s of [-1, 1]) log(p, [s * 0.36, -0.02, 0], [s * 0.36, 2.3, 0], 0.056, WOOD, 8);
    for (let i = 0; i < 8; i++) { const y = 0.2 + i * 0.27; p.tube([-0.46, y, 0], [0.46, y, 0], 0.042, i % 3 === 1 ? TEAL : CANE, 7); if (i % 2) for (const s of [-1, 1]) lash(p, [s * 0.36, y, 0], 0.06, 'x'); }
  },
  trapp(p) { // opp mot minus z
    for (let i = 0; i < 8; i++) p.box([0, 0.22 + i * 0.25, 0.875 - i * 0.25], [1.5, 0.07, 0.3], { tint: shade(i % 2 ? CANE : WOOD, 0.8 + 0.3 * wob(i)) });
    for (const s of [-1, 1]) log(p, [s * 0.76, 0.03, 1], [s * 0.76, 1.97, -1], 0.085, DARK, 9);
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
      p.tube(c, b, 0.055, PALE, 7, 0.004);
      p.tube(a.map((v, k) => v + (b[k] - v) * 0.6), c, 0.058, i % 2 ? CORAL : TEAL, 7);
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
  lykt(p) { // et gresskar som lyser, i en krok
    log(p, [0, 0, 0], [0, 1.28, 0], 0.055, WOOD, 8);
    p.tube([0, 0.62, 0], [0, 0.72, 0], 0.062, TEAL, 8);
    p.tube([-0.03, 1.22, 0], [0.32, 1.27, 0], 0.036, DARK, 7);
    p.tube([0.3, 1.24, 0], [0.3, 1.1, 0], 0.012, ROPE, 5);
    p.add(new THREE.SphereGeometry(0.115, 12, 7), new THREE.Matrix4().makeScale(1, 0.92, 1).setPosition(0.3, 0.98, 0), [9, 5.2, 1.7], 0.05);
    for (const [y, r] of [[1.085, 0.062], [0.876, 0.062]]) p.tube([0.3, y - 0.014, 0], [0.3, y + 0.014, 0], r, DARK, 9);
    for (let i = 0; i < 6; i++) { const a = i * 1.047; for (let k = 0; k < 3; k++) { const q = (t) => { const w = (t - 0.5) * 2.5; return [0.3 + Math.cos(a) * 0.12 * Math.cos(w), 0.98 + 0.11 * Math.sin(w), Math.sin(a) * 0.12 * Math.cos(w)]; }; p.rod(q(k / 3), q((k + 1) / 3), 0.009, DARK, 3); } }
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
    goldNut(p, new THREE.Matrix4().makeScale(2.7, 2.7, 2.7).setPosition(0, 0.76, 0), GOLD);
  },
  // Den man finner i jungelen, i håndstørrelse og med midten i null.
  gull(p) { goldNut(p, new THREE.Matrix4().makeTranslation(0, -0.04, 0), GOLD); },
  tonne(p) { // en rund tønne med tau rundt og frukt i
    const line = [[0, 0.02], [0.26, 0.02], [0.33, 0.22], [0.35, 0.42], [0.33, 0.62], [0.28, 0.82], [0.24, 0.82], [0.24, 0.74], [0, 0.74]].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(line, 18);
    p.add(g, new THREE.Matrix4(), WOOD, 0.5);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; const q = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r]; p.rod(q(0.262, 0.03), q(0.352, 0.42), 0.011, DARK, 4); p.rod(q(0.352, 0.42), q(0.282, 0.81), 0.011, DARK, 4); }
    for (const [y, r] of [[0.17, 0.318], [0.66, 0.326]]) p.add(new THREE.TorusGeometry(r, 0.026, 7, 20).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, y, 0), ROPE, 0.3);
    [[0.08, 0.1, SUNNY], [-0.1, 0.03, CORAL], [0.02, -0.12, [1.1, 1.7, 0.4]], [0.13, -0.06, CORAL], [-0.07, -0.1, SUNNY], [-0.03, 0.14, [1.1, 1.7, 0.4]]].forEach(([x, z, c], i) => knob(p, x, 0.8 + 0.03 * (i % 2), z, 0.085, c));
  },
  bord(p) { // et rundt bord med fire krakker
    p.tube([0, 0, 0], [0, 0.5, 0], 0.14, WOOD, 11, 0.11);
    p.add(new THREE.CylinderGeometry(0.52, 0.5, 0.09, 24), new THREE.Matrix4().makeTranslation(0, 0.53, 0), CANE, 0.5);
    p.add(new THREE.TorusGeometry(0.515, 0.035, 7, 26).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 0.54, 0), DARK, 0.3);
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; const [x, z] = [Math.cos(a) * 0.78, Math.sin(a) * 0.78]; p.tube([x, 0, z], [x, 0.29, z], 0.125, WOOD, 10); p.tube([x, 0.28, z], [x, 0.34, z], 0.155, [CORAL, TEAL, SUNNY, TEAL][i], 11); }
    p.add(new THREE.SphereGeometry(0.17, 12, 6, 0, 6.283, 1.571, 1.571), new THREE.Matrix4().makeTranslation(0, 0.74, 0), [1.0, 0.62, 0.36], 0.3);
    [[0.06, 0.03, SUNNY], [-0.07, 0.04, CORAL], [0, -0.08, [1.1, 1.7, 0.4]]].forEach(([x, z, c]) => knob(p, x, 0.75, z, 0.075, c));
  },
  vimpler(p) { // en snor med vimpler mellom to stolper
    for (const s of [-1, 1]) { p.tube([s * 0.96, -0.05, 0], [s * 0.96, 1.75, 0], 0.05, WOOD, 8); knob(p, s * 0.96, 1.79, 0, 0.075, SUNNY); }
    const at = (t) => [-0.96 + 1.92 * t, 1.68 - 0.88 * t * (1 - t), 0];
    drape(p, [-0.96, 1.68, 0], [0.96, 1.68, 0], 0.22, 0.014, ROPE, 8);
    for (let i = 0; i < 7; i++) {
      const [a, b, m] = [at((i + 0.16) / 7), at((i + 0.84) / 7), at((i + 0.5) / 7)];
      const [low, c] = [[m[0], m[1] - 0.26, 0.02 * (i % 2)], [CORAL, SUNNY, TEAL, [2.5, 2.2, 1.8]][i % 4]];
      p.quad(low, low, b, a, c, null, 0.04);
      p.quad(a, b, low, low, shade(c, 0.85), null, 0.04);
    }
  },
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
  lian(p) { // en høy stolpe med en arm, og lianen henger midt i
    log(p, [0.92, -0.05, 0], [0.86, 4.8, 0], 0.11, WOOD, 10);
    log(p, [1.08, 4.62, 0], [-0.32, 4.62, 0], 0.085, DARK, 9);
    p.tube([0.88, 3.7, 0], [0.2, 4.58, 0], 0.06, CANE, 8);
    for (const [x, y] of [[0.865, 4.62], [0, 4.62]]) lash(p, [x, y, 0], 0.12, x ? 'y' : 'x');
    for (let i = 0; i < 7; i++) frond(p, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.5, i * 0.898, 0, 'YXZ')).setPosition(0.86, 4.84, 0), 0.75, 0.15, i % 2 ? [0.5, 1.15, 0.35] : [0.7, 1.35, 0.4]);
    for (let i = 0; i < 4; i++) p.tube([0.92, 0.12 + i * 0.09, 0], [0.92, 0.16 + i * 0.09, 0], 0.125, i % 2 ? TEAL : SUNNY, 10);
  },
  taubane(p) { // to skrå stolper med en bjelke, og kabelen går videre til den neste
    for (const s of [-1, 1]) { log(p, [s * 0.95, -0.05, 0], [s * 0.72, 3.15, 0], 0.095, WOOD, 10); p.tube([s * 0.885, 0.9, 0], [s * 0.878, 1.0, 0], 0.108, CORAL, 10); lash(p, [s * 0.735, 2.95, 0], 0.125); }
    log(p, [-0.95, 2.95, 0], [0.95, 2.95, 0], 0.075, DARK, 9);
    p.add(new THREE.TorusGeometry(0.16, 0.045, 7, 18), new THREE.Matrix4().makeTranslation(0, 2.95, 0), SUNNY, 0.3);
  },
  sklie(p) { chute(p, 2); },
  renne(p) { chute(p, 1); },
  sopp(p) { // en stor sopp man spretter på
    p.tube([0, 0, 0], [0, 0.5, 0], 0.24, [2.3, 2, 1.5], 12, 0.17);
    const cap = [[0, 0.8], [0.3, 0.78], [0.58, 0.68], [0.76, 0.52], [0.8, 0.43], [0.72, 0.4], [0.2, 0.44], [0, 0.45]].map(([x, y]) => new THREE.Vector2(x, y));
    p.add(new THREE.LatheGeometry(cap.reverse(), 24), new THREE.Matrix4(), CORAL, 0.4);
    for (let i = 0; i < 9; i++) { const [a, r] = [i * 2.4, i ? 0.3 + 0.3 * (i % 2) : 0]; p.add(new THREE.SphereGeometry(0.085 + 0.03 * wob(i), 9, 6), new THREE.Matrix4().makeScale(1, 0.3, 1).setPosition(Math.cos(a) * r, 0.79 - 0.42 * r * r - (r > 0.5 ? 0.02 : 0), Math.sin(a) * r), [2.5, 2.2, 1.7], 0.2); }
  },
  bom(p) { // en smal stokk å balansere på, langs z
    log(p, [0, -0.16, -1], [0, -0.16, 1], 0.17, WOOD, 12);
    for (const z of [-0.8, 0, 0.8]) p.tube([0, -0.16, z - 0.05], [0, -0.16, z + 0.05], 0.182, z ? TEAL : SUNNY, 12);
  },
  stubbe(p) { // en stokk som står på høykant
    p.tube([0, -0.1, 0], [0, 0.98, 0], 0.3, WOOD, 14, 0.34);
    p.tube([0, 0.97, 0], [0, 1.0, 0], 0.28, PALE, 14);
    p.tube([0, 1.0, 0], [0, 1.006, 0], 0.15, shade(WOOD, 0.9), 12);
    p.tube([0, 0.72, 0], [0, 0.84, 0], 0.325, CORAL, 14);
  },
  ring(p) { // en ring man skal gjennom
    p.add(new THREE.TorusGeometry(0.86, 0.075, 9, 32), new THREE.Matrix4().makeTranslation(0, 1.12, 0), SUNNY, 0.3);
    for (let i = 0; i < 8; i++) { const a = i * 0.785; const at = (r) => [Math.cos(a) * r, 1.12 + Math.sin(a) * r, 0]; p.tube(at(0.78), at(0.94), 0.088, i % 2 ? CORAL : TEAL, 8); }
    for (const s of [-1, 1]) log(p, [s * 0.55, -0.05, 0], [s * 0.66, 0.6, 0], 0.07, DARK, 8);
  },
  start(p) { gate(p, (x, y) => [[0.45, 1.7, 0.4], [2.4, 2.2, 1.7]][(x + y) % 2]); },
  mal(p) { gate(p, (x, y) => [[0.1, 0.1, 0.11], [2.4, 2.3, 2.1]][(x + y) % 2]); },
  klokke(p) { // en gullklokke i en galge
    for (const s of [-1, 1]) log(p, [s * 0.62, -0.05, 0], [s * 0.5, 1.9, 0], 0.08, WOOD, 9);
    log(p, [-0.75, 1.82, 0], [0.75, 1.82, 0], 0.085, DARK, 9);
    const bell = [[0, 1.6], [0.1, 1.58], [0.16, 1.48], [0.19, 1.26], [0.26, 1.12], [0.29, 1.06], [0.25, 1.06], [0.1, 1.3], [0, 1.35]].map(([x, y]) => new THREE.Vector2(x, y));
    p.add(new THREE.LatheGeometry(bell.reverse(), 20), new THREE.Matrix4(), GOLD, 0.6);
    p.add(new THREE.TorusGeometry(0.245, 0.022, 6, 22).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 1.14, 0), shade(GOLD, 0.6), 0.3);
    p.tube([0, 1.58, 0], [0, 1.8, 0], 0.03, ROPE, 7);
    p.rod([0, 1.3, 0], [0, 0.82, 0], 0.013, ROPE, 5);
    knob(p, 0, 1.05, 0, 0.055, DARK);
    knob(p, 0, 0.8, 0, 0.04, CORAL);
  },
};

// Bladet i døra. Det henger i venstre side, og null er hengselet nede.
export function doorLeaf(p) {
  for (let i = 0; i < 5; i++) {
    const x = 0.12 + i * 0.245;
    const high = 1.2 + Math.sqrt(Math.max(0, 0.36 - (x - 0.61) ** 2)) - 0.03;
    p.box([x, high / 2 + 0.02, 0], [0.235, high - 0.04, 0.05], { tint: shade(i % 2 ? CANE : WOOD, 0.85 + 0.2 * wob(i + 4)) });
  }
  for (const y of [0.35, 1.2]) p.box([0.61, y, 0], [1.14, 0.1, 0.075], { tint: DARK });
  for (const s of [-1, 1]) { knob(p, 1.06, 0.82, s * 0.07, 0.05, GOLD); flower(p, 0.61, 0.78, s * 0.045, 0.12, CORAL); }
}

// Sklia: en glatt bunn med høye kanter, fra toppen ved minus z og ned til pluss z.
function chute(p, high) {
  const at = (x, t, up = 0) => [x, high * (1 - t) + 0.05 + up, -1 + 2 * t];
  const row = [[-0.74, 0.3], [-0.6, 0.08], [-0.3, 0], [0.3, 0], [0.6, 0.08], [0.74, 0.3]];
  for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) {
    const q = [at(row[k][0], i / 4, row[k][1]), at(row[k][0], (i + 1) / 4, row[k][1]), at(row[k + 1][0], (i + 1) / 4, row[k + 1][1]), at(row[k + 1][0], i / 4, row[k + 1][1])];
    const tint = k === 2 ? [2.7, 1.9, 0.55] : k % 4 ? [2.6, 1.45, 0.4] : CORAL;
    p.quad(...q, tint);
    p.quad(...q.reverse().map(([x, y, z]) => [x, y - 0.03, z]), shade(WOOD, 0.7));
  }
  for (const s of [-1, 1]) log(p, at(s * 0.76, 0, 0.3), at(s * 0.76, 1, 0.3), 0.06, TEAL, 9);
  for (const t of [0.12, 0.5, 0.88]) log(p, at(-0.8, t, -0.09), at(0.8, t, -0.09), 0.055, DARK, 8);
}

// Porten der løypa begynner eller slutter, med ruter i fargen paint svarer med.
function gate(p, paint) {
  for (const s of [-1, 1]) { log(p, [s * 0.9, -0.05, 0], [s * 0.9, 2.55, 0], 0.085, WOOD, 10); knob(p, s * 0.9, 2.62, 0, 0.12, SUNNY); }
  for (let x = 0; x < 8; x++) for (let y = 0; y < 3; y++) p.box([-0.77 + x * 0.22, 1.98 + y * 0.2, 0], [0.22, 0.2, 0.05], { tint: paint(x, y) });
}

// at er hvor delen hører til: et gulv, et hjørne mellom fire fliser, en kant mellom to, eller midt på en flis.
// cost er bambus, lianer og stein. need er hvor mange gullkokosnøtter man må ha funnet. box er det man sikter på når den skal bort: bredde, og høyden fra og til.
// tough er hvor mye den tåler når noen angriper.
// Fanene på tavla. En fane uten noe man kan bygge, vises ikke. Deler man må kjøpe, har også pack, som er navnet på pakken i butikken.
export const TABS = [
  { key: 'hus', name: 'Build' },
  { key: 'lek', name: 'Play' },
  { key: 'pynt', name: 'Enjoy' },
  { key: 'pakker', name: 'Packs' },
];
export const PARTS = [
  { kind: 'gulv', tab: 'hus', name: 'Floor', at: 'gulv', cost: [2, 0, 0], tough: 5, box: [1, -0.15, 0.02], paint: true },
  { kind: 'bro', tab: 'hus', name: 'Rope bridge', at: 'gulv', cost: [1, 2, 0], tough: 4, box: [1, -0.15, 0.1], paint: true },
  { kind: 'stolpe', tab: 'hus', name: 'Pole', at: 'hjorne', cost: [1, 0, 0], tough: 6, box: [0.14, 0, 2], paint: true },
  { kind: 'vegg', tab: 'hus', name: 'Wall', at: 'kant', cost: [3, 0, 0], tough: 8, box: [1, 0, 2], paint: true },
  { kind: 'dor', tab: 'hus', name: 'Door', at: 'kant', cost: [2, 1, 0], tough: 7, box: [1, 0, 2] },
  { kind: 'rekkverk', tab: 'hus', name: 'Fence', at: 'kant', cost: [1, 0, 0], tough: 4, box: [1, 0, 0.65], paint: true },
  { kind: 'stige', tab: 'hus', name: 'Ladder', at: 'kant', cost: [1, 1, 0], tough: 4, box: [0.5, 0, 2.2], paint: true },
  { kind: 'trapp', tab: 'hus', name: 'Stairs', at: 'flis', cost: [3, 0, 0], tough: 6, box: [1, 0, 1.6] },
  { kind: 'tak', tab: 'hus', name: 'Leaf roof', at: 'flis', cost: [1, 2, 0], tough: 3, box: [1, 0, 1], paint: true },
  { kind: 'pigger', tab: 'hus', name: 'Spikes', at: 'flis', cost: [3, 1, 0], tough: 9, box: [0.9, 0, 0.9], paint: true },
  { kind: 'start', tab: 'lek', name: 'Start', at: 'flis', cost: [2, 1, 0], tough: 6, box: [0.95, 0, 2.6] },
  { kind: 'mal', tab: 'lek', name: 'Finish', at: 'flis', cost: [2, 1, 0], tough: 6, box: [0.95, 0, 2.6] },
  { kind: 'ring', tab: 'lek', name: 'Ring', at: 'flis', cost: [1, 2, 0], tough: 4, box: [0.9, 0, 2] },
  { kind: 'lian', tab: 'lek', name: 'Vine', at: 'flis', cost: [2, 3, 0], tough: 6, box: [0.9, 0, 4.8] },
  { kind: 'taubane', tab: 'lek', name: 'Zip line', at: 'flis', cost: [3, 4, 0], tough: 6, box: [0.95, 0, 3.1] },
  { kind: 'sklie', tab: 'lek', name: 'Slide', at: 'flis', cost: [3, 1, 0], tough: 6, box: [1, 0, 1.8] },
  { kind: 'renne', tab: 'lek', name: 'Long slide', at: 'flis', cost: [3, 1, 0], tough: 6, box: [1, 0, 1], paint: true },
  { kind: 'sopp', tab: 'lek', name: 'Mushroom', at: 'flis', cost: [1, 2, 0], tough: 6, box: [0.8, 0, 0.8] },
  { kind: 'sprett', tab: 'lek', name: 'Trampoline', at: 'flis', cost: [2, 3, 0], tough: 5, box: [1, 0, 0.3] },
  { kind: 'huske', tab: 'lek', name: 'Swing', at: 'flis', cost: [3, 2, 0], tough: 5, box: [1, 0, 3.5] },
  { kind: 'bom', tab: 'lek', name: 'Beam', at: 'gulv', cost: [1, 0, 0], tough: 5, box: [0.5, -0.35, 0.02], paint: true },
  { kind: 'stubbe', tab: 'lek', name: 'Stepping log', at: 'flis', cost: [1, 0, 0], tough: 7, box: [0.36, 0, 1] },
  { kind: 'lykt', tab: 'pynt', name: 'Lantern', at: 'flis', cost: [1, 1, 0], tough: 3, box: [0.4, 0, 1.3] },
  { kind: 'koye', tab: 'pynt', name: 'Hammock', at: 'flis', cost: [2, 3, 0], tough: 3, box: [1, 0, 1.3] },
  { kind: 'bord', tab: 'pynt', name: 'Table', at: 'flis', cost: [3, 1, 0], tough: 6, box: [0.8, 0, 0.8] },
  { kind: 'tonne', tab: 'pynt', name: 'Barrel', at: 'flis', cost: [2, 1, 0], tough: 7, box: [0.4, 0, 0.9] },
  { kind: 'klokke', tab: 'pynt', name: 'Bell', at: 'flis', cost: [2, 1, 2], tough: 7, box: [0.6, 0, 1.9] },
  { kind: 'vimpler', tab: 'pynt', name: 'Bunting', at: 'kant', cost: [1, 2, 0], tough: 3, box: [1, 0, 1.8] },
  { kind: 'flagg', tab: 'pynt', name: 'Flag', at: 'flis', cost: [1, 1, 0], tough: 3, box: [0.4, 0, 2.6] },
  { kind: 'totem', tab: 'pynt', name: 'Ape totem', at: 'flis', cost: [3, 0, 2], tough: 14, box: [0.42, 0, 2.4] },
  { kind: 'benk', tab: 'pynt', name: 'Workbench', at: 'flis', cost: [3, 1, 2], tough: 9, box: [0.8, 0, 1] },
  { kind: 'krystall', tab: 'pynt', name: 'Crystal', at: 'flis', cost: [0, 0, 3], need: 3, tough: 9, box: [0.4, 0, 0.9] },
  { kind: 'banan', tab: 'pynt', name: 'Gold coconut', at: 'flis', cost: [0, 0, 4], need: 6, tough: 14, box: [0.42, 0, 1.9] },
  { kind: 'konge', tab: 'pynt', name: 'Ape king', at: 'flis', cost: [4, 0, 4], need: 9, tough: 20, box: [0.5, 0, 2] },
  ...packed.PARTS, // det man får i pakkene fra butikken
];
export const PART = Object.fromEntries(PARTS.map((p) => [p.kind, p]));
