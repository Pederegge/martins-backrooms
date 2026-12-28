// Det som er stengt den første gangen du er i lobbyen: butikken, hattene og apene, samleboka, lekene og Max.
// Det står rullegardiner i stål foran, uten skilt, så det er døra til historien som lokker. Når du er kommet deg ut av de gule gangene, er alt åpent.
// Når det gjelder, avgjøres i firstVisit i laaser.js. Det som er bak gardinene, lages ikke før det trengs.
import * as THREE from 'three';
import * as look from './flater.js';
import { CD, CRATE, CW } from './leker.js';

const LIGHT = [0.42, 0.44, 0.42];
const SLAT = 0.085;           // høyden på hver list i gardinen
const OUT = 0.13;             // så langt ut fra veggen

const box = (w, h, d, x, y, z, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateX(turn).translate(x, y, z);

export class Shutters {
  constructor() {
    this.dark = () => look.prop('#23282a', { light: LIGHT, shine: 0.5 });
    this.steel = () => look.prop('#59625f', { light: LIGHT, shine: 0.6 });
  }

  // En gardin foran noe på veggen. x og wide er bortover veggen, og gardinen går fra low til high.
  add(parent, { x = 0, wide, low = 0.16, high = 1.56 }) {
    const slats = [];
    for (let y = low + SLAT / 2; y < high; y += SLAT) slats.push(box(wide, SLAT * 0.84, 0.014, x, y, OUT, -0.3));
    const frame = [box(wide, high - low, 0.01, x, (high + low) / 2, OUT - 0.02), box(wide + 0.16, 0.2, 0.2, x, high + 0.08, OUT - 0.01), box(wide, 0.06, 0.05, x, low, OUT + 0.012)];
    for (const s of [-1, 1]) frame.push(box(0.08, high - low + 0.08, 0.1, x + s * (wide / 2 + 0.03), (high + low) / 2, OUT));
    parent.add(new THREE.Mesh(look.join(slats), this.steel()), new THREE.Mesh(look.join(frame), this.dark()));
  }

  // Gardinen foran en hel åpning, fra gulvet. top er taket, og over gardinen er det plater. Svarer med det som ruller opp når scale.y minker.
  gate(parent, { wide, high, top }) {
    const slats = [];
    for (let y = SLAT / 2; y < high; y += SLAT) slats.push(box(wide, SLAT * 0.84, 0.014, 0, y - high, 0.03, -0.3));
    const curtain = new THREE.Group();
    curtain.position.y = high;
    curtain.add(new THREE.Mesh(look.join(slats), this.steel()), new THREE.Mesh(look.join([box(wide, high, 0.01, 0, -high / 2, 0), box(wide, 0.08, 0.07, 0, 0.04 - high, 0.03)]), this.dark()));
    const frame = [box(wide + 0.2, top - high, 0.12, 0, (top + high) / 2, 0), box(wide + 0.2, 0.3, 0.3, 0, high + 0.13, 0.08)];
    for (const s of [-1, 1]) frame.push(box(0.12, high, 0.16, s * wide / 2, high / 2, 0.03));
    parent.add(curtain, new THREE.Mesh(look.join(frame), this.dark()));
    return curtain;
  }

  // Lokket på kassa med lekene.
  lid(parent) {
    const top = 0.3;
    const boards = [-1, 0, 1].map((i) => box(CW * 2 + 0.06, 0.025, (CD * 2) / 3 - 0.006, 0, 0, (i * CD * 2) / 3));
    const lid = new THREE.Group();
    lid.position.set(CRATE.x, top, CRATE.z);
    lid.add(new THREE.Mesh(look.join(boards), look.prop('#6a4727', { light: LIGHT, shine: 0.1 })));
    parent.add(lid);
  }
}
