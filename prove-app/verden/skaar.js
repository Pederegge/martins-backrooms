// Glasskår og gnister fra en lampe som knuses med en kokosnøtt. Ett kall når det skjer, og ingenting ellers.
import * as THREE from 'three';
import * as look from './flater.js';
import { sparks } from './hjelp.js';

const [SHARDS, LASTS] = [30, 1.1];

export class Shards {
  // floor(x, z) er høyden på bakken. size er hvor store skårene er, og lasts hvor lenge de synes.
  constructor(group, { floor = () => 0, size = 1, lasts = LASTS } = {}) {
    Object.assign(this, { floor, size, lasts, age: lasts });
    this.glass = look.billboards(Array.from({ length: SHARDS }, (_, i) => ({ place: [0, 0, 0, 0], size: (i % 3 ? [0.05, 0.05] : [0.09, 0.09]).map((s) => s * size), tint: i % 3 ? [0.75, 0.9, 1, 0] : [1, 0.6, 0.2, 0] })), sparks());
    this.glass.visible = false;
    group.add(this.glass);
    this.bits = Array.from({ length: SHARDS }, () => ({ at: new THREE.Vector3(), speed: new THREE.Vector3() }));
  }

  // Lampa sprekker i at. speed er veien nøtta kom, og wide hvor stor lampa er.
  burst(at, speed, wide = [0.8, 0.35]) {
    this.age = 0;
    this.glass.visible = true;
    for (const b of this.bits) {
      const a = Math.random() * 2 * Math.PI;
      b.at.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * wide[0], -0.05, (Math.random() - 0.5) * wide[1]));
      b.speed.set(Math.sin(a) * (0.4 + Math.random()) + speed.x * 0.08, 0.6 * Math.random(), Math.cos(a) * (0.4 + Math.random()) + speed.z * 0.08);
    }
  }

  update(delta) {
    if (!this.glass.visible) return;
    this.age += delta;
    const { place } = this.glass.geometry.attributes;
    for (const [i, b] of this.bits.entries()) {
      b.speed.y -= 9 * delta;
      b.at.addScaledVector(b.speed, delta);
      const low = this.floor(b.at.x, b.at.z) + 0.03;
      if (b.at.y < low) { b.at.y = low; b.speed.set(b.speed.x * 0.4, -b.speed.y * 0.25, b.speed.z * 0.4); }
      place.setXYZW(i, b.at.x, b.at.y, b.at.z, Math.max(0, 1 - this.age / this.lasts) * (i % 3 ? 0.8 : 1.6));
    }
    place.needsUpdate = true;
    if (this.age > this.lasts) this.glass.visible = false;
  }
}
