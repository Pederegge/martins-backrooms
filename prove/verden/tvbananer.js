// Skrapjernet tårnene slår løs i Build to survive når det er en TV-sjef med. Den som er på bakken henter dem, og alle har råd til mer. Se tvborg.js og tvrunde.js.
import * as THREE from 'three';
import { scrapMesh } from './frukt.js';

export const MOST = 8;   // så mange kan ligge ute
export const LASTS = 30; // sekunder før de blir borte
const BLINKS = 6;        // de siste sekundene krymper de
const HIGH = 0.55;       // meter over bakken
const GROWS = 0.35;      // sekunder

export class Drops {
  // high(x, z) er hvor høyt bakken er.
  constructor(scene, high) { Object.assign(this, { scene, high, list: [], mesh: null }); }

  add(n, x, z, much) {
    if (this.list.some((o) => o.n === n)) return;
    if (this.list.length >= MOST) this.list.shift();
    this.list.push({ n, x, z, much, y: this.high(x, z) + HIGH, age: 0 });
  }

  take(n) { const i = this.list.findIndex((o) => o.n === n); return i < 0 ? null : this.list.splice(i, 1)[0]; }

  // Det en som ser på, har fått vite: [nummer, x, z, hvor mange].
  show(rows) {
    this.list = this.list.filter((o) => rows.some(([n]) => n === o.n));
    for (const row of rows.slice(0, MOST)) if (row.every(Number.isFinite)) this.add(...row);
  }

  get rows() { return this.list.map((o) => [o.n, Math.round(o.x * 10) / 10, Math.round(o.z * 10) / 10, o.much]); }

  update(delta) {
    for (const o of this.list) o.age += delta;
    this.list = this.list.filter((o) => o.age < LASTS);
    if (!this.mesh && this.list.length) { this.mesh = scrapMesh(MOST); this.scene.add(this.mesh); }
    if (!this.mesh) return;
    this.mesh.count = this.list.length;
    this.mesh.visible = this.list.length > 0;
    const at = new THREE.Vector3();
    for (const [i, o] of this.list.entries()) {
      const size = 1.9 * Math.min(1, o.age / GROWS) * Math.min(1, 0.35 + (LASTS - o.age) / BLINKS);
      this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(size, size, size).setPosition(at.set(o.x, o.y, o.z)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() { this.mesh?.removeFromParent(); this.mesh?.geometry.dispose(); this.mesh?.dispose(); this.mesh = null; this.list = []; }
}
