// Finner nye steder til tingene man samler på, så ingen runde er lik den forrige.
import { CELL, SIZE, cellIndex } from './bane.js';
import { REACH } from './lett.js';
import { takenBy } from './skjult.js';

const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const MOVES = ['bit', 'evne', 'liv', 'sverddel', 'perle', 'celle'];
const STEADY = ['portal', 'monster', 'perle', 'base', 'pod', 'sverd', 'tank', 'hologram', 'ild', 'start', 'speil', 'bobler'];

// Hvor mange ruter er det å gå fra start? Hemmelige vegger, hull og stengte dører teller som tett, så alt som får et tall her, kan nås.
export function stepsFrom(bane, start, dry = false) {
  const steps = new Int16Array(SIZE * SIZE).fill(-1);
  const queue = [[start.x, start.y]];
  const tanks = new Set(bane.things.filter((t) => t.type === 'tank').map((t) => cellIndex(t.x, t.y))); // de fyller hele ruta
  steps[cellIndex(start.x, start.y)] = 0;
  for (const [x, y] of queue) {
    for (const [dx, dy] of SIDES) {
      const [nx, ny] = [x + dx, y + dy];
      if (!bane.floorAt(nx, ny) || bane.holeAt(nx, ny) || tanks.has(cellIndex(nx, ny)) || steps[cellIndex(nx, ny)] >= 0) continue;
      if (dry && bane.waterAt(nx, ny)) continue;
      if (bane.edge(dx !== 0, Math.max(x, nx), Math.max(y, ny))) continue;
      steps[cellIndex(nx, ny)] = steps[cellIndex(x, y)] + 1;
      queue.push([nx, ny]);
    }
  }
  return steps;
}

// Ruta en vei skal regnes fra når du står her. Står du helt inntil et hjørne, kan hodet være i en rute som regnes som vegg, og da er det den nærmeste åpne ved siden av. Null når ingen er nåbar.
export function footing(bane, steps, { x, z }) {
  const [i, j] = [Math.floor(x / CELL), Math.floor(z / CELL)];
  if (steps[cellIndex(i, j)] >= 0) return { x: i, y: j };
  let best = null;
  for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
    if (a < 0 || b < 0 || a >= SIZE || b >= SIZE || steps[cellIndex(a, b)] < 0) continue;
    const [cx, cz] = [(a + 0.5) * CELL, (b + 0.5) * CELL];
    const far = Math.hypot(cx - x, cz - z) + (bane.wallsBetween(x, z, cx, cz) ? 10 : 0); // helst en du kan gå rett til
    if (!best || far < best.far) best = { x: a, y: b, far };
  }
  return best;
}

// Rutene der det går an å sette fra seg noe: nåbare, langt nok fra start, og ikke oppå noe annet.
export function freeCells(bane) {
  const steps = stepsFrom(bane, bane.things.find((t) => t.type === 'start') ?? bane.start());
  const base = bane.baseCells();
  return [...steps.keys()].map((i) => ({ i, x: i % SIZE, y: Math.floor(i / SIZE) })).filter(({ i, x, y }) => steps[i] >= 6 && !base.has(i) && !bane.furniture?.crowded(0.6).has(i)
    && !bane.cornerAt(x, y) && !bane.things.some((t) => Math.hypot(t.x - x, t.y - y) < 2));
}

// Svarer med et nytt sted for hver ting som kan flytte på seg. Tingene holder avstand til start, til monstrene og til hverandre.
export function newSpots(bane, random = Math.random) {
  const spots = new Map();
  const moving = bane.things.filter((t) => MOVES.includes(t.type));
  if (!moving.length) return spots;
  const steps = stepsFrom(bane, bane.things.find((t) => t.type === 'start') ?? bane.start());
  const base = bane.baseCells();
  const far = Math.max(...steps);
  const { apart = 9, zones } = REACH[bane.key] ?? {};
  const cells = [...steps.keys()].map((i) => ({ i, x: i % SIZE, y: Math.floor(i / SIZE) })).filter(({ i, x, y }) => steps[i] >= Math.min(8, far * 0.3)
    && !base.has(i) && !bane.furniture?.crowded(0.6).has(i) && bane.waterAt(x, y) !== 2 && !bane.cornerAt(x, y)
    && !bane.things.some((t) => STEADY.includes(t.type) && Math.hypot(t.x - x, t.y - y) < (t.type === 'monster' ? 4 : t.type === 'perle' ? 5 : 1.5)) && !bane.relics?.some((r) => Math.hypot(r.x - x, r.y - y) < 4));
  // Et hemmelig rom har fortsatt noe i seg. Evnene som er gjemt der, blir der.
  const sunk = bane.sea; // på havbunnen ligger alt nede i vannet
  const parts = [...(zones ?? [])].sort(() => random() - 0.5); // delene av banen som venter på en nøkkeldel
  // Den nærmeste nøkkeldelen skal man se med en gang man er ute av døra.
  const door = zones && [...steps.keys()].filter((i) => steps[i] > 0 && !base.has(i)).sort((a, b) => steps[a] - steps[b])[0];
  const middle = (i) => [(i % SIZE + 0.5) * CELL, (Math.floor(i / SIZE) + 0.5) * CELL];
  for (const t of moving) {
    if (sunk && t.type === 'perle') continue; // de har alt fått nye plasser, se sinkPearls
    if (t.type === 'evne' && steps[cellIndex(t.x, t.y)] < 0) continue;
    const taken = [...spots].map(([other, at]) => ({ ...at, need: other.type === t.type ? apart : 3 }));
    const [from, to] = (t.type === 'bit' && parts.pop()) || [0, far];
    const near = cells.filter(({ i }) => steps[i] >= from && steps[i] <= to);
    const seen = zones && t.type === 'bit' && from === zones[0][0] ? near.filter(({ i }) => !bane.wallsBetween(...middle(door), ...middle(i))) : [];
    const open = seen.length ? seen : near;
    let best = null;
    for (let i = 0; i < 40 && open.length; i++) {
      const c = open[Math.floor(random() * open.length)];
      if (sunk && !bane.waterAt(c.x, c.y)) continue;
      const room = Math.min(1, ...taken.map((o) => Math.hypot(o.x - c.x, o.y - c.y) / o.need));
      if (!best || room > best.room) best = { x: c.x, y: c.y, room };
      if (room >= 1) break;
    }
    if (best) spots.set(t, { x: best.x, y: best.y });
  }
  return spots;
}

// Perlene i havet ligger på nye steder hver gang, og det gjør hvalen, hodet og vraket også. Den første perlen er den nærmeste, og ligger alene på sanden. De andre kan ligge ved hodet eller vraket.
// Inne i hvalen ligger det aldri noen, for det er ikke lett å se hvor man kommer inn.
// En kilde med luft er alltid like ved. Det er åpent rundt hver perle, for ålen trenger plass.
const RELICS = 3;
// De er store og ligger ikke midt på stedet sitt, se dypet.js. Dette er rutene der hver av dem er tykkest.
function bulk([whale, head, wreck], start) {
  const back = 3.3 / Math.hypot(start.x - head.x, start.y - head.y);
  const off = (at, ...spots) => spots.map(([x, y]) => ({ x: at.x + x, y: at.y + y }));
  return [off(whale, [-3.2, -4.8], [-1.7, -2.2], [1.6, 0]), off(head, [(head.x - start.x) * back, (head.y - start.y) * back]), off(wreck, [0, -3.8], [-1, -0.8])];
}
const ALONE = 9;  // så mange ruter er det til den første perlen, så du rekker å se ålen gli forbi
const APART = 12; // så mange ruter er det mellom de to perlene på bunnen, så ålen rekker å følge etter deg
export function sinkPearls(bane, random = Math.random) {
  const all = (type) => bane.things.filter((t) => t.type === type);
  const [start, gate] = [bane.start(), all('portal')[0]];
  const cell = (from, to) => from + Math.floor(random() * (to - from + 1));
  const clear = (at, list, far) => list.every((o) => Math.hypot(o.x - at.x, o.y - at.y) >= far);
  const [pearls, springs] = [all('perle'), all('bobler')];
  pearls.at(-1).borne = true; // den siste henger foran munnen på ålen, se Dive i hav.js, så her skal det ikke lyse
  const spread = (many, taken, fits) => {
    const spots = [];
    for (let i = 0; i < 300 && spots.length < many; i++) {
      const at = { x: cell(6, 25), y: cell(6, 24) };
      if (clear(at, [gate], 7) && clear(at, [start], 6) && fits(at, spots) && clear(at, taken, 6)) spots.push(at);
    }
    return spots;
  };
  // Prøver til alt får plass. Går det ikke, ligger de der de lå.
  for (let turn = 0; turn < 400; turn++) {
    const relics = spread(RELICS, [], (at, list) => clear(at, list, 8));
    const beside = relics.filter((_, i) => i && random() < 0.45); // her ligger det en perle
    const alone = spread(pearls.length - beside.length, relics, (at, list) => clear(at, [...list, ...beside], 8));
    const spots = [...beside, ...alone].sort((a, b) => Math.hypot(a.x - start.x, a.y - start.y) - Math.hypot(b.x - start.x, b.y - start.y));
    if (relics.length < RELICS || spots.length < pearls.length || beside.includes(spots[0])) continue;
    if (Math.hypot(spots[0].x - spots[1].x, spots[0].y - spots[1].y) < APART || Math.hypot(spots[0].x - start.x, spots[0].y - start.y) < ALONE) continue;
    const bodies = bulk(relics, start);
    const solid = bodies.flat();
    if (alone.some((p) => !clear(p, solid, 4.2)) || bodies.some((b) => b.some((p) => !clear(p, [gate, start], 4.5) || bodies.some((o) => o !== b && !clear(p, o, 4))))) continue;
    const wells = [];
    for (let i = 0; i < 900 && wells.length < springs.length; i++) {
      const by = spots[wells.length];
      const at = by ? { x: by.x + cell(-3, 3), y: by.y + cell(-3, 3) } : { x: cell(5, 26), y: cell(5, 24) };
      if (clear(at, spots, 2.6) && clear(at, solid, 2.8) && clear(at, wells, 6) && clear(at, [gate, start], 3)) wells.push(at);
    }
    if (wells.length < springs.length) continue;
    pearls.forEach((t, i) => Object.assign(t, { x: spots[i].x, y: spots[i].y }));
    springs.forEach((t, i) => Object.assign(t, wells[i]));
    bane.relics = relics;
    return;
  }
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
    if (cells.some((c) => takenBy(bane.key, c.x, c.y))) continue; // der står det en portal til en bonusverden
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
