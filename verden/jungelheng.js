// Tunge, grønne heng fra stamme til stamme høyt over stiene, og brede stråler av sol ned mellom dem. Bare med det ekstra til Quest 3, se svake.js.
// Alt henger for høyt til å nås, så ingen tar det for lianer man kan svinge i.
import * as THREE from 'three';
import { Pile } from './ruinlys.js';
import { leaf } from './tretopp.js';
import { bush } from './villbygg.js';
import { CAMP, GROVE, RUIN, ROPES, TREES, WIDE, LONG, ground, roll, toPath } from './villmark.js';

const { hypot, max, min } = Math;
const MOST = 64;     // så mange heng
const FREE = 4;      // ingenting henger lavere enn dette over bakken, i meter
const GREEN = [0.72, 0.98, 0.46];

// Parene av trær hengene går mellom, de som synes best fra stiene først.
function pairs() {
  const list = [];
  const inside = TREES.filter((t) => min(t.x, t.z, WIDE - t.x, LONG - t.z) > 6);
  for (const [i, a] of inside.entries()) for (const b of inside.slice(i + 1)) {
    const long = hypot(a.x - b.x, a.z - b.z);
    const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
    const camp = hypot(x - CAMP.x, z - CAMP.z);
    if (long < 5.5 || long > (camp < 9 ? 27 : 13)) continue;
    if (ROPES.some((r) => hypot(r.x - x, r.z - z) < 5)) continue;
    const near = min(camp < 9 ? -3 - roll(i) : 99, toPath(x, z), hypot(x - RUIN.x, z - RUIN.z) - 16, hypot(x - GROVE.x, z - GROVE.z) - 8);
    if (near < 9) list.push({ a, b, long, near: near + 3 * roll(i * 3.1 + b.seed) });
  }
  const used = new Map();
  return list.sort((p, q) => p.near - q.near).filter(({ a, b }) => { const many = max(used.get(a) ?? 0, used.get(b) ?? 0); if (many > 2) return false; for (const t of [a, b]) used.set(t, (used.get(t) ?? 0) + 1); return true; }).slice(0, MOST);
}

export function garlands({ bark, leaf: green }) {
  const [rope, leaves] = [new Pile(), new Pile()];
  for (const [n, { a, b, long }] of pairs().entries()) {
    const low = max(ground.at(a.x, a.z), ground.at(b.x, b.z));
    const [ha, hb] = [low + 8.5 + 4 * roll(n * 3 + 1), low + 8.5 + 4 * roll(n * 5 + 2)];
    const dip = min(0.8 + long * 0.11, min(ha, hb) - low - FREE - 2);
    const at = (t) => [a.x + (b.x - a.x) * t, ha + (hb - ha) * t - 4 * dip * t * (1 - t), a.z + (b.z - a.z) * t];
    const parts = max(5, Math.round(long / 1.5));
    for (let i = 0; i < parts; i++) rope.rod(at(i / parts), at((i + 1) / parts), 0.09 + 0.05 * roll(n), [0.7, 0.66, 0.5], 5);
    const across = [-(b.z - a.z) / long, (b.x - a.x) / long];
    const many = Math.round(long * 1.5);
    for (let i = 1; i < many; i++) {
      const t = (i + 0.6 * (roll(n * 31 + i) - 0.5)) / many;
      const [x, y, z] = at(t);
      const hang = min(y - low - FREE, (0.9 + 2.6 * roll(n * 17 + i * 3) ** 1.5) * (0.6 + 1.4 * t * (1 - t) * 2));
      const k = 0.7 + 0.5 * roll(n + i * 7);
      if (hang > 0.5) leaf(leaves, 'vine', [x, y + 0.06, z], [0.1 * (roll(i) - 0.5), -1, 0.1 * (roll(i * 3) - 0.5)], hang, GREEN.map((c) => c * k), roll(i * 5 + n) * 3);
      if (i % 2) bush(leaves, [x + across[0] * 0.1, y + 0.1, z + across[1] * 0.1], 0.75 + 0.5 * roll(i * 9 + n), 3, n * 50 + i * 11, 0.95);
    }
  }
  const meshes = [rope.mesh(bark), leaves.mesh(green)];
  meshes.forEach((m, i) => { m.name = ['heng bark', 'heng løv'][i]; });
  return meshes;
}

// Strålene står der det er åpent over stiene, i flokker på to og tre, så de blir brede og ulike.
export const beams = () => [[70, 80], [79.5, 86], [73, 90], [66, 66], [70.5, 61], [58, 80], [51, 74], [46, 78], [36, 70], [29, 74], [40, 66], [88, 79], [94, 84], [90, 100], [101, 109], [112, 118], [122, 120], [60, 98], [50, 105], [41, 103], [31, 104], [34, 90]]
  .flatMap(([x, z], i) => Array.from({ length: 2 + (i % 2) }, (_, k) => { const [u, v] = [x + 2.6 * (roll(i * 7 + k) - 0.5), z + 2.6 * (roll(i * 5 + k * 3) - 0.5)]; return { at: [u, ground.at(u, v), v], wide: 0.5 + 1.9 * roll(i * 3 + k * 11) ** 1.6, long: 24 + 6 * roll(i + k) }; }));
