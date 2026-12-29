// Byen til apene, slik du ser den på turen i starten av historien: knapt seksti aper som bygger hus, båt og bod, selger frukt, bader i kar, går på line, henger i tau og danser i kø rundt bålet.
// De er bare med på turen. Når dere er på vei gjennom løvet mot toppen, er de borte, for der skjer det noe annet, se toppen.js.
import * as THREE from 'three';
import { HOPS, LINES, PEOPLE, SITES, STALLS, TABLES } from './apebykart.js';
import { Throng, loadThrong } from './mylder.js';
import { Pile } from './ruinlys.js';
import { ground } from './villmark.js';

const [WOOD, PALE, ROPE] = [[1.05, 0.85, 0.62], [1.5, 1.2, 0.82], [1.7, 1.45, 1.0]];
const CREAM = [2.5, 2.2, 1.7];
const FRUIT = [[2.6, 1.0, 0.25], [2.4, 0.5, 0.3], [2.6, 2.1, 0.4], [0.9, 1.7, 0.5]];
const [CRIES, HEARD] = [[0.5, 1.5], 15]; // så ofte roper en av dem, i sekunder, og så nær må den være
const { sin, cos, PI, random } = Math;

// Det de holder på å bygge, halvferdig. Farget med planker, stokker og litt maling som ikke er ferdig.
function raise(pile, { what, x, z, y, face }) {
  const [s, c] = [sin(face), cos(face)];
  const at = (right, up, ahead) => [x + right * c + ahead * s, y + up, z - right * s + ahead * c];
  const turn = new THREE.Matrix4().makeRotationY(face);
  const board = (right, up, ahead, size, tint = PALE, seed = 0) => pile.box(at(right, up, ahead), size, { turn, tint, seed });
  const stack = (right, ahead, many) => { for (let i = 0; i < many; i++) board(right + 0.03 * sin(i * 5), 0.05 + 0.09 * Math.floor(i / 3), ahead + (i % 3) * 0.2, [1.5, 0.07, 0.17], i % 2 ? PALE : WOOD, i); };
  if (what === 'hut') {
    for (const r of [-1, 1]) for (const a of [-1, 1]) pile.rod(at(r, -0.1, a), at(r, 2.1, a), 0.075, WOOD, 7);
    for (const r of [-1, 1]) pile.rod(at(r, 2.05, -1.2), at(r, 2.05, 1.2), 0.065, WOOD, 6);
    for (const a of [-1, 1]) pile.rod(at(-1.2, 2.05, a), at(1.2, 2.05, a), 0.065, WOOD, 6);
    board(0, 0.06, 0, [2.2, 0.1, 2.2], WOOD, 2);
    for (let i = 0; i < 6; i++) board(0, 2.12, -0.95 + i * 0.22, [2.1, 0.05, 0.2], PALE, i); // halve golvet på loftet er lagt
    for (let i = 0; i < 7; i++) board(0, 0.25 + i * 0.27, -1, [2, 0.22, 0.07], i % 2 ? PALE : WOOD, i);
    for (let i = 0; i < 5; i++) board(-1, 0.25 + i * 0.27, 0, [0.07, 0.22, 2], i % 2 ? WOOD : PALE, i + 9);
    for (let i = 0; i < 3; i++) board(1, 0.25 + i * 0.27, 0, [0.07, 0.22, 2], [0.5, 1.7, 1.9], i + 5); // malt
    for (const a of [-1, -0.3]) for (const r of [-1, 1]) pile.rod(at(r * 1.25, 1.95, a), at(0, 3.1, a), 0.05, WOOD, 6); // to av takstolene
    pile.rod(at(0, 3.1, -1.2), at(0, 3.1, 0), 0.05, WOOD, 6);
    for (let i = 0; i < 6; i++) pile.rod(at(0.75, 0.3 + i * 0.33, 1.32 - 0.05 * i), at(1.15, 0.3 + i * 0.33, 1.32 - 0.05 * i), 0.022, PALE, 5); // stigen
    for (const r of [0.75, 1.15]) pile.rod(at(r, 0, 1.38), at(r, 2.4, 1.02), 0.03, WOOD, 5);
    stack(-0.4, 2.3, 9);
  } else if (what === 'tower') {
    for (const r of [-1, 1]) for (const a of [-1, 1]) { pile.rod(at(r * 0.95, -0.1, a * 0.95), at(r * 0.7, r > 0 ? 3.3 : 2.8, a * 0.7), 0.07, WOOD, 7); }
    for (const a of [-1, 1]) { pile.rod(at(-0.9, 0.35, a * 0.9), at(0.76, 2.1, a * 0.76), 0.04, PALE, 5); pile.rod(at(a * 0.9, 0.35, 0.9), at(a * 0.76, 2.1, -0.76), 0.04, PALE, 5); }
    for (let i = 0; i < 7; i++) board(0, 2.31, -0.72 + i * 0.24, [1.7, 0.06, 0.22], i % 2 ? PALE : WOOD, i);
    for (const a of [-1, 1]) pile.rod(at(0.72, 2.95, -0.75), at(0.72, 2.95, 0.75), 0.04, PALE, 5);
    pile.rod(at(-0.72, 2.7, -0.73), at(0.72, 2.95, -0.73), 0.04, PALE, 5);
    stack(1.7, 0.4, 6);
  } else if (what === 'stall') {
    for (const r of [-1, 1]) { pile.rod(at(r * 1.05, -0.1, -0.55), at(r * 1.05, 1.62, -0.55), 0.05, WOOD, 6); pile.rod(at(r * 1.05, -0.1, 0.5), at(r * 1.05, 1.95, 0.5), 0.05, WOOD, 6); }
    pile.rod(at(-1.15, 1.92, 0.5), at(1.15, 1.92, 0.5), 0.04, PALE, 5);
    board(0.25, 0.5, 0.25, [1.7, 0.07, 0.62], PALE, 1);
    for (let i = 0; i < 3; i++) { const q = [at(-1.2 + i * 0.3, 1.98, 0.62), at(-0.9 + i * 0.3, 1.98, 0.62), at(-0.9 + i * 0.3, 1.6, -0.75), at(-1.2 + i * 0.3, 1.6, -0.75)]; const t = i % 2 ? CREAM : [1.9, 0.7, 2.2]; pile.quad(...q, t); pile.quad(...[...q].reverse(), t); }
    stack(1.1, 1.5, 6);
  } else { // båten, på to bukker. Den ene siden er kledd
    const long = 1.7;
    const rib = (k, side, up) => { const wide = 0.62 * Math.sqrt(1 - (k * 0.93) ** 2); return at(side * wide * (0.35 + 0.65 * up), 0.42 + 0.62 * up + 0.22 * k * k, k * long); };
    for (const a of [-0.8, 0.8]) { pile.rod(at(-0.55, 0, a), at(0.55, 0.42, a), 0.05, WOOD, 5); pile.rod(at(0.55, 0, a), at(-0.55, 0.42, a), 0.05, WOOD, 5); }
    for (let i = 0; i < 10; i++) { const [p, q] = [-1 + i * 0.2, -0.8 + i * 0.2]; pile.rod(at(0, 0.4 + 0.22 * p * p, p * long), at(0, 0.4 + 0.22 * q * q, q * long), 0.05, WOOD, 6); }
    for (let i = 1; i < 10; i++) for (const side of [-1, 1]) { const k = -1 + i * 0.2; pile.rod(rib(k, side, 0), rib(k, side, 0.5), 0.03, PALE, 5); pile.rod(rib(k, side, 0.5), rib(k, side, 1), 0.03, PALE, 5); }
    for (let i = 0; i < 10; i++) for (let j = 0; j < 4; j++) for (const side of [-1, 1]) {
      if (side > 0 && j > 1) continue;
      const [p, q] = [-1 + i * 0.2, -0.8 + i * 0.2];
      const f = [rib(p, side, j / 4), rib(q, side, j / 4), rib(q, side, (j + 1) / 4 - 0.02), rib(p, side, (j + 1) / 4 - 0.02)];
      const t = side < 0 && j > 1 && i < 5 ? [2.4, 0.6, 0.35] : j % 2 ? PALE : WOOD;
      pile.quad(...f, t); pile.quad(...[...f].reverse(), t);
    }
    for (const side of [-1, 1]) for (let i = 0; i < 10; i++) pile.rod(rib(-1 + i * 0.2, side, 1), rib(-0.8 + i * 0.2, side, 1), 0.035, WOOD, 5);
    stack(-1.7, -0.6, 6);
  }
}

export class ApeTown {
  constructor(chapter) {
    this.game = chapter.game;
    this.group = new THREE.Group();
    this.group.name = 'apeby';
    chapter.group.add(this.group);
    this.set = this.build(chapter.bane.scenery.mats.wood);
    this.group.add(this.set);
    this.wait = 2;
    loadThrong().then((data) => {
      if (this.gone) return;
      this.throng = new Throng(data, PEOPLE, this.game.figureLight);
      this.group.add(this.throng.group);
      this.game.cold = true;
    }).catch((error) => console.warn('apebyen', error)); // da er det bare de andre seks
  }

  // Bodene, tauene, tønnene og trampolinene, i ett.
  build(wood) {
    const pile = new Pile();
    for (const { x, z, y, face, tint } of STALLS) {
      const [s, c] = [sin(face), cos(face)];
      const at = (right, up, ahead) => [x + right * c + ahead * s, y + up, z - right * s + ahead * c];
      const turn = new THREE.Matrix4().makeRotationY(face);
      for (const r of [-1, 1]) { pile.rod(at(r * 1.05, -0.1, -0.55), at(r * 1.05, 1.62, -0.55), 0.05, WOOD, 6); pile.rod(at(r * 1.05, -0.1, 0.5), at(r * 1.05, 1.95, 0.5), 0.05, WOOD, 6); }
      pile.box(at(0, 0.5, 0.25), [2.2, 0.07, 0.62], { turn, tint: PALE });
      pile.box(at(0, 0.24, 0.5), [2.1, 0.46, 0.05], { turn, tint: WOOD, seed: 3 });
      for (let i = 0; i < 8; i++) { // taket er stripete duk, som henger litt ned foran
        const [a, b] = [-1.2 + i * 0.3, -0.9 + i * 0.3];
        const t = i % 2 ? CREAM : tint;
        const q = [at(a, 1.98, 0.62), at(b, 1.98, 0.62), at(b, 1.6, -0.75), at(a, 1.6, -0.75)];
        pile.quad(...q, t); pile.quad(...[...q].reverse(), t);
        const f = [at(a, 1.98, 0.62), at(a, 1.76, 0.66), at(b, 1.76, 0.66), at(b, 1.98, 0.62)];
        pile.quad(...f, t); pile.quad(...[...f].reverse(), t);
      }
      for (let i = 0; i < 11; i++) { const g = new THREE.IcosahedronGeometry(0.075 + 0.02 * sin(i * 7), 1); pile.add(g, new THREE.Matrix4().makeTranslation(...at(-0.9 + (i % 6) * 0.36, 0.62 + (i > 5 ? 0.1 : 0), 0.2 + (i % 2) * 0.16)), FRUIT[i % 4]); }
    }
    for (const [a, b, sag] of LINES) {
      const many = 10;
      const p = (k) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k - (i === 1 ? 4 * sag * k * (1 - k) : 0));
      for (let i = 0; i < many; i++) pile.rod(p(i / many), p((i + 1) / many), 0.032, ROPE, 5);
    }
    for (const [x, z] of TABLES) { const y = ground.at(x, z); pile.tube([x, y, z], [x, y + 0.56, z], 0.3, WOOD, 12, 0.3); pile.tube([x, y + 0.56, z], [x, y + 0.62, z], 0.36, PALE, 12, 0.36); }
    for (const [x, z] of HOPS) {
      const y = ground.at(x, z);
      for (let i = 0; i < 12; i++) { const [a, b] = [(i / 12) * 2 * PI, ((i + 1) / 12) * 2 * PI]; const r = 0.85; pile.rod([x + r * sin(a), y + 0.4, z + r * cos(a)], [x + r * sin(b), y + 0.4, z + r * cos(b)], 0.055, i % 2 ? [2.4, 0.5, 0.3] : CREAM, 6); if (i % 3 === 0) pile.rod([x + r * sin(a), y - 0.1, z + r * cos(a)], [x + r * sin(a), y + 0.4, z + r * cos(a)], 0.045, WOOD, 5); }
      for (let i = 0; i < 12; i += 2) { const q = (k) => [x + 0.83 * sin((k / 12) * 2 * PI), y + 0.38, z + 0.83 * cos((k / 12) * 2 * PI)]; pile.quad([x, y + 0.36, z], q(i), q(i + 1), q(i + 2), [0.55, 0.8, 1.2]); }
    }
    for (const s of SITES) raise(pile, s);
    const mesh = pile.mesh(wood);
    mesh.name = 'apeby ting';
    return mesh;
  }

  // Det er alltid noen som roper eller ler i nærheten.
  chatter(delta) {
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = CRIES[0] + (CRIES[1] - CRIES[0]) * random();
    const near = this.throng.people.filter((p) => !p.away && p.gap < HEARD);
    if (!near.length) return;
    const p = near[Math.floor(random() * near.length)];
    const small = p.size < 0.8 ? 0.35 : 0;
    this.game.sound?.from(['sjimp-glad', 'sjimp-glad', 'sjimp-rop', 'sjimp-klynk2'][Math.floor(random() * 4)], [p.x, p.h + 0.7, p.z], { level: 0.32, rate: 0.95 + small + 0.35 * random(), reach: 4 });
  }

  // shown er om dere fortsatt er nede blant dem.
  update(delta, shown) {
    this.group.visible = shown;
    if (!shown || !this.throng) return;
    this.throng.update(delta, this.game.head, this.game.forward);
    this.chatter(delta);
  }

  dispose() {
    this.gone = true;
    this.throng?.dispose();
    this.set.geometry.dispose();
    this.group.removeFromParent();
  }
}
