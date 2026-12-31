// Nagler, tauender, pinner og småstein på det store som står stille. På lang avstand er de mindre enn en prikk på fingeren, men koster like mye å tegne.
// Trekantene legges i rekkefølge etter hvor stor biten de hører til er, de store først. Da holder det å si hvor mange som skal tegnes, etter hvor langt unna du er.
import * as THREE from 'three';
import { Cells } from './ettkall.js';

const SHARP = 110;       // en bit synes til du er så mange ganger så langt unna som den er lang
const MOST = 0.5;        // meter. Større biter er alltid med
const [STEP, WORTH] = [2, 150]; // meter du må gå før det regnes om, og hvor mange trekanter det må være å spare
const NEAR = 6;          // så nær er alt med

// Hvor store bitene er. Punkter på samme sted hører til samme bit, også når de er to på grunn av en kant.
function sorted(geometry) {
  const { index, attributes: { position } } = geometry;
  const [p, ix] = [position.array, index.array];
  const root = Int32Array.from({ length: position.count }, (_, i) => i);
  const top = (i) => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; };
  const cells = new Cells(position.count);
  const at = (v) => Math.round(v * 500);
  for (let i = 0; i < position.count; i++) root[top(i)] = top(cells.first(Math.imul(at(p[3 * i]), 73856093) ^ at(p[3 * i + 1]), at(p[3 * i + 2]), i));
  for (let i = 0; i < ix.length; i += 3) { const a = top(ix[i]); root[top(ix[i + 1])] = a; root[top(ix[i + 2])] = top(a); }
  const box = new Float32Array(position.count * 6).fill(Infinity);
  for (let i = 0; i < position.count; i++) { const b = 6 * top(i); for (let k = 0; k < 3; k++) { const v = p[3 * i + k]; box[b + k] = Math.min(box[b + k], v); box[b + 3 + k] = Math.min(box[b + 3 + k], -v); } }
  const long = (i) => { const b = 6 * top(i); return Math.hypot(...[0, 1, 2].map((k) => box[b + k] + box[b + 3 + k])); };
  const all = Array.from({ length: ix.length / 3 }, (_, i) => [Math.min(MOST, long(ix[3 * i])), i]);
  if (all.filter(([l]) => l < MOST).length < WORTH) return null;
  all.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const list = new ix.constructor(ix.length);
  all.forEach(([, i], j) => list.set(ix.subarray(3 * i, 3 * i + 3), 3 * j));
  geometry.setIndex(new THREE.BufferAttribute(list, 1));
  return Float32Array.from(all, ([l]) => l);
}

export class Trifles {
  constructor(meshes) {
    this.list = meshes.flatMap((mesh) => {
      const { geometry: g } = mesh;
      if (!g?.index || g.isInstancedBufferGeometry || g.groups.length || g.attributes.position.isInterleavedBufferAttribute) return [];
      const sizes = sorted(g);
      if (!sizes) return [];
      if (!g.boundingBox) g.computeBoundingBox();
      return [{ g, sizes }];
    });
  }

  // Alt dette står der det er laget, så stedene i formen er stedene i rommet.
  update(head) {
    if (this.at && this.at.distanceTo(head) < STEP) return;
    this.at = (this.at ?? new THREE.Vector3()).copy(head);
    for (const { g, sizes } of this.list) {
      const far = g.boundingBox.distanceToPoint(head);
      const least = far < NEAR ? 0 : far / SHARP;
      let [low, high] = [0, sizes.length]; // hvor mange som er store nok
      while (low < high) { const m = (low + high) >> 1; if (sizes[m] >= least || sizes[m] >= MOST) low = m + 1; else high = m; }
      g.setDrawRange(0, low === sizes.length ? Infinity : 3 * low);
    }
  }
}
