// Det som står langt unna, hviler: små ting mange meter borte synes ikke, men koster like mye å tegne.
import { gap } from './smaatt.js';

const STEP = 3; // meter du må gå før det regnes om

// Mange like ting i én tegning, der bare de nærmeste tegnes. names er det i geometrien som er forskjellig for hver av dem.
export class Closest {
  constructor(geometry, names, spots, reach) {
    Object.assign(this, { geometry, spots, reach, kept: names.map((name) => [geometry.attributes[name], geometry.attributes[name].array.slice()]) });
  }

  update(head) {
    if (this.at && gap(this.at, head) < STEP) return;
    this.at = { x: head.x, z: head.z };
    let n = 0;
    for (const [i, s] of this.spots.entries()) {
      if (gap(s, head) > this.reach) continue;
      for (const [a, from] of this.kept) a.array.set(from.subarray(i * a.itemSize, (i + 1) * a.itemSize), n * a.itemSize);
      n++;
    }
    this.geometry.instanceCount = n;
    for (const [a] of this.kept) a.needsUpdate = true;
  }
}

// Enkeltting som slås av når du er lenger unna enn far. De skjules med lagene sine, så visible fortsatt er fritt for andre.
export class Rests {
  constructor() { this.list = []; }

  add(object, x, z, far) { if (object) this.list.push({ object, x, z, far, near: true }); }

  // Etter hvor stor tingen er: den hviler når det er mer enn far meter til kanten av den.
  ball(mesh, far) {
    const { geometry: g } = mesh;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const { center: { x, z }, radius } = g.boundingSphere;
    if (radius > 0) this.add(mesh, x, z, far + radius);
  }

  update(head) {
    if (this.at && gap(this.at, head) < STEP) return;
    this.at = { x: head.x, z: head.z };
    for (const s of this.list) {
      const near = gap(s, head) < s.far;
      if (near === s.near) continue;
      s.near = near;
      s.object.traverse((m) => { if (near) m.layers.enable(0); else m.layers.disable(0); });
    }
  }
}
