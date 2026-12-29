// Rullegardinen i stål foran garderoben, til den er åpen. Alt annet i lobbyen er åpent fra første besøk (Peder 29.12.2026).
import * as THREE from 'three';
import * as look from './flater.js';

const LIGHT = [0.42, 0.44, 0.42];
const SLAT = 0.085;           // høyden på hver list i gardinen

const box = (w, h, d, x, y, z, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateX(turn).translate(x, y, z);

export class Shutters {
  constructor() {
    this.dark = () => look.prop('#23282a', { light: LIGHT, shine: 0.5 });
    this.steel = () => look.prop('#59625f', { light: LIGHT, shine: 0.6 });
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
}
