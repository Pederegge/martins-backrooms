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
    && !base.has(i) && !bane.furniture?.crowded(0.6).has(i) && bane.waterAt(x, y) !== 2 && !bane.cornerAt(x, y)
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

// Portalen på gressbanen står i et nytt hus hver gang, innerst i rommet og vendt mot døra. De første husene du kommer til, er aldri med.
const FIRST = 4;
export function movePortal(bane, random = Math.random) {
  const portal = bane.things.find((t) => t.type === 'portal');
  const steps = stepsFrom(bane, bane.things.find((t) => t.type === 'start'));
  const at = (x, y) => steps[cellIndex(x, y)];
  const houses = [];
  for (const h of bane.things) {
    if (h.type !== 'hus' || bane.outdoorsAt(h.x, h.y)) continue; // et hus uten rom inni
    const cells = [];
    for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) if (at(x, y) >= 0) cells.push({ x, y });
    if (cells.length) houses.push(cells.sort((a, b) => at(a.x, a.y) - at(b.x, b.y)));
  }
  houses.sort(([a], [b]) => at(a.x, a.y) - at(b.x, b.y));
  const far = houses.slice(FIRST);
  if (!far.length) return;
  const { x, y } = far[Math.floor(random() * far.length)].at(-1);
  // turn er 0 mot nord, 1 mot øst, 2 mot sør og 3 mot vest.
  const turn = [[0, -1], [1, 0], [0, 1], [-1, 0]].findIndex(([dx, dy]) => at(x + dx, y + dy) === at(x, y) - 1 && !bane.edge(dx !== 0, Math.max(x, x + dx), Math.max(y, y + dy)));
  Object.assign(portal, { x, y, turn });
}
