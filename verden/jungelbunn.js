// Røtter som kryper over stiene, og steiner halvt nede i jorda langs kantene. Bare med det ekstra til Quest 3, se svake.js.
// Alt er lavere enn en fot, så ingen må gå rundt det. Det legges i de samme haugene som skogen og koster ett tegnekall, til røttene og steinene, som har mindre mose enn stammene.
import { stone } from './villbygg.js';
import { CAMP, FIRE, LONG, PATHS, PIECES, RUIN, TREES, WIDE, ground, lagoonAt, roll, toPath } from './villmark.js';

const { cos, hypot, max, min, sin } = Math;
const EVERY = 1.5;   // meter mellom steinene langs kanten
const REACH = 6.5;   // trær så nær en sti sender røtter over den

const free = (x, z) => x > 1 && z > 1 && x < WIDE - 1 && z < LONG - 1 && lagoonAt(x, z) > 1.4 && hypot(x - FIRE.x, z - FIRE.z) > 2.4 && hypot(x - CAMP.x, z - CAMP.z) > 3 && hypot(x - RUIN.x, z - RUIN.z) > 14
  && !PIECES.some((p) => x > p.x0 - 0.3 && x < p.x1 + 0.3 && z > p.z0 - 0.3 && z < p.z1 + 0.3);

// Det nærmeste punktet på en sti.
function closest(x, z) {
  let best = null;
  for (const p of PATHS) for (let i = 1; i < p.length; i++) {
    const [[a, b], [c, d]] = [p[i - 1], p[i]];
    const t = max(0, min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)));
    const at = [a + (c - a) * t, b + (d - b) * t];
    const far = hypot(at[0] - x, at[1] - z);
    if (!best || far < best.far) best = { at, far };
  }
  return best;
}

// En rot ligger halvveis nede, kommer opp i små buer og blir borte i jorda i enden.
function root(pile, x, z, way, long, thick, seed) {
  const parts = max(5, Math.round(long / 0.45));
  let was = null;
  for (let i = 0; i <= parts; i++) {
    const t = i / parts;
    const r = thick * (1 - 0.8 * t);
    const now = [x, ground.at(x, z) - r * 0.25 + 0.05 * sin(t * 9 + seed) * (1 - t) - 0.09 * t ** 6, z];
    if (was) pile.tube(was.at, now, was.r, [0.95, 0.82, 0.66], 7, r, true);
    was = { at: now, r };
    way += 0.55 * (roll(seed * 7 + i * 3) - 0.5);
    x += cos(way) * (long / parts);
    z += sin(way) * (long / parts);
  }
}

export function footing(chunks) {
  for (const [n, t] of TREES.entries()) {
    const path = closest(t.x, t.z);
    if (path.far > REACH || path.far < 0.5) continue;
    const way = Math.atan2(path.at[1] - t.z, path.at[0] - t.x);
    for (let i = 0; i < 2 + (n % 2); i++) {
      const turn = way + (i - 0.75) * 0.75 + 0.4 * (roll(n * 5 + i) - 0.5);
      const [x, z] = [t.x + cos(turn) * t.r * 0.8, t.z + sin(turn) * t.r * 0.8];
      const long = min(path.far + 1.6, 2.2 + 3.6 * roll(n * 3 + i * 7));
      if (free(x + cos(turn) * long, z + sin(turn) * long) && free(x + cos(turn) * long / 2, z + sin(turn) * long / 2)) root(chunks.of('root', x, z), x, z, turn, long, 0.15 + 0.1 * roll(n + i * 11), n * 3 + i);
    }
  }
  for (const [n, p] of PATHS.entries()) for (let i = 1; i < p.length; i++) {
    const [[a, b], [c, d]] = [p[i - 1], p[i]];
    const long = hypot(c - a, d - b);
    for (let s = 0; s < long; s += EVERY) {
      const k = n * 91 + i * 37 + s;
      if (roll(k * 1.3) < 0.4) continue;
      const side = roll(k * 2.1) < 0.5 ? -1 : 1;
      const many = 1 + Math.floor(3 * roll(k * 3.7));
      for (let j = 0; j < many; j++) {
        const [along, off] = [s + 0.5 * (roll(k + j * 5) - 0.5) * many, side * (1.35 + 0.75 * roll(k * 1.9 + j * 3))];
        const [x, z] = [a + ((c - a) * along - (d - b) * off) / long, b + ((d - b) * along + (c - a) * off) / long];
        if (!free(x, z) || toPath(x, z) < 1.1) continue;
        const size = (0.11 + 0.22 * roll(k * 4.3 + j) ** 2) * (j ? 0.7 : 1.15);
        const tone = 0.8 + 0.5 * roll(k * 7 + j);
        stone(chunks.of('root', x, z), [x, ground.at(x, z) + size * 0.15, z], size * 1.1, k + j * 3, [0.85 * tone, 1.05 * tone, 1.25 * tone]);
      }
    }
  }
}
