// Finner nye steder til tingene man samler på, så ingen runde er lik den forrige.
import { SIZE, cellIndex } from './bane.js';
import { REACH } from './lett.js';

const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const MOVES = ['bit', 'evne', 'liv', 'sverddel', 'perle', 'celle'];
const STEADY = ['portal', 'monster', 'base', 'pod', 'sverd', 'tank', 'hologram', 'ild', 'start', 'speil', 'bobler'];

// Hvor mange ruter er det å gå fra start? Hemmelige vegger, hull og stengte dører teller som tett, så alt som får et tall her, kan nås.
export function stepsFrom(bane, start) {
  const steps = new Int16Array(SIZE * SIZE).fill(-1);
  const queue = [[start.x, start.y]];
  steps[cellIndex(start.x, start.y)] = 0;
  for (const [x, y] of queue) {
    for (const [dx, dy] of SIDES) {
      const [nx, ny] = [x + dx, y + dy];
      if (!bane.floorAt(nx, ny) || bane.holeAt(nx, ny) || steps[cellIndex(nx, ny)] >= 0) continue;
      if (bane.edge(dx !== 0, Math.max(x, nx), Math.max(y, ny))) continue;
      steps[cellIndex(nx, ny)] = steps[cellIndex(x, y)] + 1;
      queue.push([nx, ny]);
    }
  }
  return steps;
}

// Svarer med et nytt sted for hver ting som kan flytte på seg. Tingene holder avstand til start, til monstrene og til hverandre.
export function newSpots(bane, random = Math.random) {
  const spots = new Map();
  const moving = bane.things.filter((t) => MOVES.includes(t.type));
  if (!moving.length) return spots;
  const steps = stepsFrom(bane, bane.things.find((t) => t.type === 'start') ?? bane.start());
  const base = bane.baseCells();
  const far = Math.max(...steps);
  const { far: most = far, apart = 9 } = REACH[bane.key] ?? {};
  const cells = [...steps.keys()].map((i) => ({ i, x: i % SIZE, y: Math.floor(i / SIZE) })).filter(({ i, x, y }) => steps[i] >= Math.min(8, far * 0.3) && steps[i] <= most
    && !base.has(i) && bane.waterAt(x, y) !== 2 && !bane.cornerAt(x, y)
    && !bane.things.some((t) => STEADY.includes(t.type) && Math.hypot(t.x - x, t.y - y) < (t.type === 'monster' ? 4 : 1.5)));
  // Et hemmelig rom har fortsatt noe i seg. Evnene som er gjemt der, blir der.
  const sunk = bane.sea; // på havbunnen ligger alt nede i vannet
  for (const t of moving) {
    if (sunk && t.type === 'perle') continue; // perlene ligger ved det store på bunnen
    if (t.type === 'evne' && steps[cellIndex(t.x, t.y)] < 0) continue;
    const taken = [...spots].map(([other, at]) => ({ ...at, need: other.type === t.type ? apart : 3 }));
    let best = null;
    for (let i = 0; i < 40 && cells.length; i++) {
      const c = cells[Math.floor(random() * cells.length)];
      if (sunk && !bane.waterAt(c.x, c.y)) continue;
      const room = Math.min(1, ...taken.map((o) => Math.hypot(o.x - c.x, o.y - c.y) / o.need));
      if (!best || room > best.room) best = { x: c.x, y: c.y, room };
      if (room >= 1) break;
    }
    if (best) spots.set(t, { x: best.x, y: best.y });
  }
  return spots;
}
