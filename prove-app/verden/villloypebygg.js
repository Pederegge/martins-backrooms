// Slik hinderløypa ser ut: trærne, grenene, dekkene, tauene, soppene og tavla. Hvor alt står, er i villloype.js.
import * as THREE from 'three';
import * as look from './flater.js';
import { trunk } from './dagslys.js';
import { Pile } from './ruinlys.js';
import { leaf } from './tretopp.js';
import { Chunks, Mushrooms, bush, planks, pole } from './villbygg.js';
import { ground, roll } from './villmark.js';
import { CAPS, PAD, RUNS, STANDS, TREES, VINES } from './villloype.js';

export const GONG_HIGH = 1.25;
const BARK = [0.92, 0.87, 0.78];
const V = (...a) => new THREE.Vector3(...a);

export function buildCourse(mats, leaves) {
  const chunks = new Chunks();
  const of = (kind) => chunks.of(kind, 0, 0); // alt er i ett hjørne av jungelen, så det tegnes samlet

  for (const [n, [x, z, r, top]] of TREES.entries()) {
    const [bark, green] = [of('bark', x, z), of('leaf', x, z)];
    const low = ground.at(x, z);
    trunk(bark, x, z, r, low - 0.5, top, n * 13 + 210, { sides: 11 });
    // Kronen er høyt oppe, over alt man flyr gjennom.
    for (let k = 0; k < 5; k++) {
      const a = k * 1.257 + n;
      const [y, far] = [top - 3.4 + 3.2 * roll(n * 5 + k), 1.6 + 1.7 * roll(n * 3 + k)];
      bark.rod([x, y - 1.8, z], [x + Math.cos(a) * far, y, z + Math.sin(a) * far], 0.13, BARK, 5);
      bush(green, [x + Math.cos(a) * far, y, z + Math.sin(a) * far], 3, 9, n * 60 + k * 11 + 2000, 0.95);
    }
    bush(green, [x, top + 0.4, z], 2.8, 8, n * 40 + 2700, 1);
  }

  for (const [n, p] of STANDS.entries()) {
    const [cx, cz] = [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2];
    const [wood, bark, green] = [of('wood', cx, cz), of('bark', cx, cz), of('leaf', cx, cz)];
    if (p.kind === 'gren') { // en tykk grein man løper på, flat øverst
      const r = (p.z1 - p.z0) / 2 + 0.06;
      const long = Math.hypot(p.x1 - p.x0, p.h1 - p.h0);
      const g = new THREE.CylinderGeometry(r, r * 1.08, long + 0.5, 12, 5).rotateZ(-Math.PI / 2);
      const at = g.attributes.position;
      for (let i = 0; i < at.count; i++) { const k = 1 + 0.06 * Math.sin(Math.atan2(at.getY(i), at.getZ(i)) * 5 + at.getX(i)); at.setXYZ(i, at.getX(i), Math.min(at.getY(i) * k, r * 0.72), at.getZ(i) * k); }
      g.computeVertexNormals();
      bark.add(g, new THREE.Matrix4().makeRotationZ(Math.atan2(p.h1 - p.h0, p.x1 - p.x0)).setPosition(cx, (p.h0 + p.h1) / 2 - r * 0.72, cz), [1.05, 1, 0.9], 0.3);
      for (let i = 0; i < 5; i++) bush(green, [p.x0 + ((p.x1 - p.x0) * (i + 0.5)) / 5, (p.h0 + p.h1) / 2 - 0.55, i % 2 ? p.z1 : p.z0], 0.6, 4, n * 90 + i * 13);
      continue;
    }
    planks(wood, p, n * 7 + 130, { tone: 1.1 });
    if (p.kind === 'bro') continue;
    const h = p.h0;
    for (const z of [p.z0 + 0.1, p.z1 - 0.1]) wood.box([cx, h - 0.22, z], [p.x1 - p.x0, 0.24, 0.2], { tint: [0.45, 0.36, 0.28] });
    for (const x of [p.x0 + 0.1, p.x1 - 0.1]) wood.box([x, h - 0.22, cz], [0.2, 0.24, p.z1 - p.z0], { tint: [0.45, 0.36, 0.28] });
    if (p.pad) for (const x of [p.x0 + 0.3, p.x1 - 0.3]) for (const z of [p.z0 + 0.3, p.z1 - 0.3]) pole(bark, [x, ground.at(x, z) - 0.3, z], [x, h - 0.1, z], 0.13, BARK, 7);
    else {
      // Skråstag inn til treet dekket henger på.
      const near = TREES.map((t) => [Math.hypot(t[0] - cx, t[1] - cz), t]).sort((a, b) => a[0] - b[0])[0][1];
      for (const x of [p.x0 + 0.4, p.x1 - 0.4]) for (const z of [p.z0 + 0.4, p.z1 - 0.4]) bark.rod([near[0], h - 2.6, near[1]], [x, h - 0.25, z], 0.12, BARK, 6);
    }
    for (let k = 0; k < 6; k++) { const a = k * 1.047 + n; bush(green, [cx + Math.cos(a) * (p.x1 - p.x0) * 0.48, h - 0.75 - 0.5 * roll(n + k), cz + Math.sin(a) * (p.z1 - p.z0) * 0.48], 0.9, 4, n * 90 + k * 7 + 3000, 0.85); }
  }

  for (const [n, s] of VINES.entries()) {
    const [bark, green] = [of('bark', s.x, s.z), of('leaf', s.x, s.z)];
    if (s.rail) { // taubanen: linjen, og en stolpe i hver ende
      const way = V(...s.rail).sub(V(s.x, s.y, s.z)).normalize();
      const [a, b] = [V(s.x, s.y + 0.25, s.z).addScaledVector(way, -1.6), V(...s.rail).addScaledVector(way, s.over).add(V(0, 0.2, 0))];
      bark.rod(a.toArray(), b.toArray(), 0.03, [1.3, 1.1, 0.75], 6);
      const stand = STANDS.find((p) => a.x > p.x0 && a.x < p.x1 && a.z > p.z0 && a.z < p.z1);
      pole(bark, [a.x, (stand?.h0 ?? ground.at(a.x, a.z)) - 0.3, a.z], [a.x, a.y + 0.25, a.z], 0.13, BARK, 8);
      pole(bark, [b.x, ground.at(b.x, b.z) - 0.3, b.z], [b.x, b.y + 0.25, b.z], 0.13, BARK, 8);
      continue;
    }
    // Greina den henger i, fra treet ved siden av og litt forbi.
    const [x, z] = TREES[s.tree];
    const out = V(s.x - x, 0, s.z - z).normalize();
    const [from, to] = [[x, s.y - 0.5, z], [s.x + out.x * 1.6, s.y + 0.3, s.z + out.z * 1.6]];
    bark.rod(from, to, 0.24, BARK, 8);
    for (let i = 0; i < 3; i++) { const t = 0.45 + 0.28 * i; bush(green, [from[0] + (to[0] - from[0]) * t, s.y + 0.9 + 0.5 * roll(i + n), from[2] + (to[2] - from[2]) * t], 1.7, 7, n * 60 + i * 19 + 3600); }
  }

  // Løv og blomster rundt foten av plassen, og stativene gongene henger i.
  for (let i = 0; i < 10; i++) { const x = PAD.x0 + 0.3 + i * 0.6; leaf(of('leaf', x, PAD.z1), i % 3 ? 'fern' : 'flower', [x, ground.at(x, PAD.z1) - 0.05, PAD.z1 + 0.15], [0.4 * (roll(i) - 0.5), 1, 0.5], 0.8 + 0.3 * roll(i * 3), [0.9, 1, 0.75]); }
  for (const { gong } of RUNS) {
    const wood = of('wood', gong.x, gong.z);
    const at = (x, y) => [gong.x + Math.cos(gong.turn) * x, PAD.h0 + y, gong.z - Math.sin(gong.turn) * x];
    for (const s of [-1, 1]) { wood.tube(at(s * 0.7, -0.1), at(s * 0.64, 2.05), 0.065, [0.95, 0.75, 0.52], 9); wood.rod(at(s * 0.25, 1.95), at(s * 0.25, GONG_HIGH + 0.36), 0.012, [1.4, 1.2, 0.8], 5); }
    wood.tube(at(-0.88, 1.95), at(0.88, 1.95), 0.07, [1.05, 0.8, 0.52], 9);
  }

  const meshes = chunks.meshes(mats);
  const caps = new Mushrooms(CAPS.map(([x, z, r, top]) => [x, z, r, top - ground.at(x, z)]), 0, new THREE.Sphere(new THREE.Vector3(76, 5, 118), 27), 18);
  const group = new THREE.Group();
  group.add(...meshes, caps.mesh);
  return { group, caps, casters: meshes.map((m) => ({ geometry: m.geometry, ...(m.name.startsWith('leaf') && { map: leaves }) })) };
}

// Skiva i gongen. Den lette er av gull og den vanskelige turkis.
export function gongDisc(gold) {
  const disc = new Pile();
  const shape = [[0, 0.07], [0.09, 0.066], [0.12, 0.035], [0.36, 0.03], [0.44, 0.012], [0.45, -0.05], [0.42, -0.05], [0.4, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  disc.add(new THREE.LatheGeometry(shape, 34).rotateX(Math.PI / 2), new THREE.Matrix4(), [1, 1, 1], 0.6);
  return disc.mesh(look.prop(gold ? '#d79a35' : '#2fa79c', { glow: 0.12, light: gold ? [0.8, 0.62, 0.35] : [0.4, 0.75, 0.72], shine: 2 }));
}
