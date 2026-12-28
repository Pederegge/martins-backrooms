// Byen til apene, slik du ser den på turen i starten av historien: rundt hundre og førti aper som selger frukt, sager, bader i kar, går på line, henger i tau og danser i kø rundt bålet.
// De er bare med på turen. Når dere er på vei gjennom løvet mot toppen, er de borte, for der skjer det noe annet, se toppen.js.
import * as THREE from 'three';
import { HOPS, LINES, PEOPLE, STALLS, TABLES } from './apebykart.js';
import { Throng, loadThrong } from './mylder.js';
import { Pile } from './ruinlys.js';
import { ground } from './villmark.js';

const [WOOD, PALE, ROPE] = [[1.05, 0.85, 0.62], [1.5, 1.2, 0.82], [1.7, 1.45, 1.0]];
const CREAM = [2.5, 2.2, 1.7];
const FRUIT = [[2.6, 1.0, 0.25], [2.4, 0.5, 0.3], [2.6, 2.1, 0.4], [0.9, 1.7, 0.5]];
const [CRIES, HEARD] = [[0.5, 1.5], 15]; // så ofte roper en av dem, i sekunder, og så nær må den være
const { sin, cos, PI, random } = Math;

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
