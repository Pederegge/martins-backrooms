// Slik svingløypa ser ut: trærne, greinene man skrenser på, og dekket den begynner på. Hvor alt står er i svingkart.js.
import * as THREE from 'three';
import { trunk } from './dagslys.js';
import { Pile } from './ruinlys.js';
import { BRANCHES, DECK, RAMP, TREES, VINES } from './svingkart.js';
import { bush, planks, pole } from './villbygg.js';
import { ground, roll } from './villmark.js';

const BARK = [0.92, 0.87, 0.78];
const WORN = [1.5, 1.2, 0.8]; // barken er slitt lys der man skrenser

const near = (x, z) => TREES.reduce((a, t) => (Math.hypot(t[0] - x, t[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? t : a));

function trees(bark, green) {
  for (const [n, [x, z, r, top]] of TREES.entries()) {
    trunk(bark, x, z, r, ground.at(x, z) - 0.5, top, n + 510, { sides: 9 });
    for (let k = 0; k < 4; k++) {
      const [a, y, far] = [k * 1.571 + n, top - 3.2 + 2.8 * roll(n * 5 + k), 1.5 + 1.4 * roll(n * 3 + k)];
      bark.rod([x, y - 1.6, z], [x + Math.cos(a) * far, y, z + Math.sin(a) * far], 0.12, BARK, 5);
      bush(green, [x + Math.cos(a) * far, y, z + Math.sin(a) * far], 2.8, 7, n * 60 + k * 11 + 8000, 0.95);
    }
    bush(green, [x, top + 0.3, z], 2.5, 7, n * 40 + 8500, 1);
  }
}

// En rund grein som er flat øverst, med avrundede ender. Oversiden er slitt lys der man skrenser.
export function log(bark, green, p, n) {
  const [x, z] = [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2];
  const across = p.along === 'x';
  const [wide, long] = across ? [p.z1 - p.z0, p.x1 - p.x0] : [p.x1 - p.x0, p.z1 - p.z0];
  const [r, half, h] = [wide / 2 + 0.05, long / 2 + 0.3, p.h0];
  const rings = [[-1, 0], [-0.97, 0.55], [-0.86, 0.9], [-0.4, 1.02], [0.1, 0.96], [0.5, 1.04], [0.86, 0.92], [0.97, 0.58], [1, 0]];
  const g = new THREE.LatheGeometry(rings.map(([t, k]) => new THREE.Vector2(r * k, half * t)), 10).rotateX(Math.PI / 2);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) { const k = 1 + 0.06 * Math.sin(Math.atan2(at.getY(i), at.getX(i)) * 5 + at.getZ(i)); at.setXYZ(i, at.getX(i) * k, Math.min(at.getY(i) * k, r * 0.6), at.getZ(i)); }
  if (across) g.rotateY(Math.PI / 2);
  g.computeVertexNormals();
  bark.add(g, new THREE.Matrix4().makeTranslation(x, h - r * 0.6, z), [1.05, 1, 0.9], 0.3);
  for (const s of [-0.28, 0.02, 0.3]) bark.box(across ? [x - 0.3, h + 0.004, z + s] : [x + s, h + 0.004, z - 0.3], across ? [long * 0.55, 0.012, 0.09] : [0.09, 0.012, long * 0.55], { tint: WORN });
  for (let i = 0; i < 4; i++) {
    const [side, on] = [i % 2 ? r : -r, (i - 1.5) * long * 0.26];
    bush(green, across ? [x + on, h - 0.7, z + side] : [x + side, h - 0.7, z + on], 0.6, 4, n * 90 + i * 13 + 8700);
  }
}

// Greina i svingløypa kommer fra det nærmeste treet.
function branch(bark, green, p, n) {
  log(bark, green, p, n);
  const [x, z, h] = [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, p.h0];
  const [tx, tz] = near(x, z);
  for (const s of [-1.3, 1.1]) bark.rod([tx, h - 1.6, tz], [x, h - 0.6, z + s], 0.24, BARK, 7);
}

export function buildSwing(mats) {
  const [wood, bark, green] = [new Pile(), new Pile(), new Pile()];
  trees(bark, green);
  BRANCHES.forEach((p, n) => branch(bark, green, p, n));
  for (const p of [DECK, RAMP]) planks(wood, p, p.z0 + 820, { tone: 1.1, board: 0.45 });
  for (const x of [DECK.x0 + 0.25, DECK.x1 - 0.25]) for (const z of [DECK.z0 + 0.25, DECK.z1 - 0.25]) pole(bark, [x, ground.at(x, z) - 0.3, z], [x, DECK.h0 - 0.1, z], 0.15, BARK, 7, { toy: true });
  for (const z of [51.6, 54.4]) for (const x of [RAMP.x0 + 0.1, RAMP.x1 - 0.1]) pole(bark, [x, ground.at(x, z) - 0.3, z], [x, RAMP.h0 + ((z - RAMP.z0) / (RAMP.z1 - RAMP.z0)) * (RAMP.h1 - RAMP.h0) - 0.1, z], 0.1, BARK, 5, { toy: true });
  // Greina hver liane henger i, fra treet på siden og litt forbi.
  for (const [n, s] of VINES.entries()) {
    const [x, z] = near(s.x, s.z);
    const out = new THREE.Vector3(s.x - x, 0, s.z - z).normalize();
    const [from, to] = [[x, s.y - 1, z], [s.x + out.x * 1.4, s.y + 0.25, s.z + out.z * 1.4]];
    bark.rod(from, to, 0.2, BARK, 7);
    for (let i = 0; i < 3; i++) { const t = 0.45 + 0.28 * i; bush(green, [from[0] + (to[0] - from[0]) * t, s.y + 0.9 + 0.4 * roll(i + n), from[2] + (to[2] - from[2]) * t], 1.5, 6, n * 60 + i * 19 + 8900); }
  }
  const group = new THREE.Group();
  const meshes = [wood.mesh(mats.wood), bark.mesh(mats.bark), green.mesh(mats.leaf)];
  group.add(...meshes);
  return { group, casters: meshes.map((m) => ({ geometry: m.geometry })) };
}
