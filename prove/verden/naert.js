// Det som står langt unna, hviler: små ting mange meter borte synes ikke, men koster like mye å tegne.
import * as THREE from 'three';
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

  // low: fra høyere oppe enn dette ser man ut over alt, og da hviler den ikke.
  add(object, x, z, far, low = Infinity) { if (object) this.list.push({ object, x, z, far, low, near: true }); }

  // Etter hvor stor tingen er: den hviler når det er mer enn far meter til kanten av den.
  ball(mesh, far, low) {
    const { geometry: g } = mesh;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const { center: { x, z }, radius } = g.boundingSphere;
    if (radius > 0) this.add(mesh, x, z, far + radius, low);
  }

  // Tingen har fått noe nytt i seg, og det skal hvile når resten gjør det. Det gjelder også om det kommer før det første bildet.
  again(object) {
    this.at = null;
    for (const s of this.list) if (s.object === object) s.near = null;
  }

  update(head) {
    if (this.at && gap(this.at, head) < STEP && Math.abs(this.at.y - head.y) < 1) return;
    this.at = { x: head.x, y: head.y, z: head.z };
    for (const s of this.list) {
      const near = gap(s, head) < s.far || head.y > s.low;
      if (near === s.near) continue;
      s.near = near;
      s.object.traverse((m) => { if (near) m.layers.enable(0); else m.layers.disable(0); });
    }
  }
}

const TURN = Math.cos(0.1);  // og så langt du må snu deg, i radianer
const BACK = 4;              // meter: så nær deg tegnes alt, også bak deg

// Det du kan se der du står nå. Planter bak ryggen din synes ikke, men koster like mye som de foran deg.
// Kanten er godt utenfor det brillene viser, så ingenting mangler når du snur deg. Ser du bratt opp eller ned, ser du mer til sidene.
export class Ahead {
  // Svarer true når det må regnes om. eye er kameraet du ser med, og mangler det, er alt med.
  turned(head, eye) {
    const { elements: e } = eye?.matrixWorld ?? { elements: null };
    const flat = e ? Math.hypot(e[8], e[10]) : 0;
    const [x, z] = flat > 0.1 ? [-e[8] / flat, -e[10] / flat] : [0, 0];
    const edge = flat < 0.87 ? -2 : flat < 0.97 ? -0.35 : 0.2;
    const was = this.now;
    if (was && was.edge === edge && gap(was, head) < 1 && (edge === -2 || was.fx * x + was.fz * z > TURN)) return false;
    this.now = { x: head.x, z: head.z, fx: x, fz: z, edge };
    return true;
  }

  sees(p) {
    const { x, z, fx, fz, edge } = this.now;
    const [dx, dz] = [p.x - x + BACK * fx, p.z - z + BACK * fz];
    return edge === -2 || dx * fx + dz * fz > edge * Math.hypot(dx, dz) || gap(p, this.now) < BACK;
  }

  forget() { this.now = null; }
}

// Plantene rundt deg. pick(head) finner de nærmeste når du har gått et stykke, og put(kind, i, p) legger plante nummer i på plass.
export class Around {
  constructor(meshes, pick, put) { Object.assign(this, { meshes, pick, put, ahead: new Ahead(), near: [] }); }

  update(head, eye) {
    const moved = !this.at || gap(this.at, head) >= STEP;
    if (moved) { this.at = { x: head.x, z: head.z }; this.near = this.pick(head); this.ahead.forget(); }
    if (this.ahead.turned(head, eye)) this.lay();
  }

  // Alle sammen, også bak deg, når det tas bilde fra et annet sted enn der du er.
  all() { this.ahead.turned(this.at ?? { x: 0, z: 0 }, null); this.lay(); this.ahead.forget(); }

  lay() {
    const count = this.meshes.map(() => 0);
    for (const p of this.near) if (this.ahead.sees(p)) this.put(p.kind, count[p.kind]++, p);
    for (const [k, { geometry: g }] of this.meshes.entries()) {
      g.instanceCount = count[k];
      g.attributes.place.needsUpdate = g.attributes.other.needsUpdate = true;
    }
  }
}

// Deler en stor form som står stille, i ruter på gulvet, så det som er bak deg, ikke tegnes. Alle rutene har samme materiale, og sammekall.js tegner dem i ett.
export function parted(mesh, wide = 5) {
  const { geometry: g, material } = mesh;
  const p = g.attributes.position;
  const piles = new Map();
  for (let i = 0; i < g.index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => g.index.getX(i + k));
    const key = `${Math.floor((p.getX(a) + p.getX(b) + p.getX(c)) / 3 / wide)} ${Math.floor((p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3 / wide)}`;
    if (!piles.has(key)) piles.set(key, []);
    piles.get(key).push(a, b, c);
  }
  return [...piles.values()].map((list) => {
    const from = new Map();
    const index = list.map((i) => { if (!from.has(i)) from.set(i, from.size); return from.get(i); });
    const part = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) {
      const all = new a.array.constructor(from.size * a.itemSize);
      for (const [old, now] of from) for (let k = 0; k < a.itemSize; k++) all[now * a.itemSize + k] = a.array[old * a.itemSize + k];
      part.setAttribute(name, new THREE.BufferAttribute(all, a.itemSize, a.normalized));
    }
    part.setIndex(index);
    part.computeBoundingSphere();
    part.boundingSphere.radius += 0.5; // løvet rører seg litt
    return new THREE.Mesh(part, material);
  });
}
