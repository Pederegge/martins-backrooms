// Veien en vakt løper i gangene på første bane. Den går midt i gangene, utenom møblene, og i en bue rundt hjørnene.
// Brukes av vakten med Kiki, både når hun blir tatt ved døra og i jakten til porten, se utdratt.js og jaktkiki.js.
import * as THREE from 'three';
import { CELL, cellIndex } from './bane.js';
import { gap } from './smaatt.js';
import { stepsFrom } from './steder.js';

const LAST = 1;               // ruter foran porten, der han venter til du ser ham
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const [ROOM, BAD, TIGHT] = [0.38, 9, 4]; // plassen du trenger, og hvor mange ruters omvei det er verdt å slippe et møbel midt i ruta, eller i veien mellom to
const WET = 40;                // og så mye omvei det er verdt å slippe vannet
const [WIDE, CUTS] = [0.42, 1.5]; // så bredt må det være der han løper rett fram, og så langt før hjørnet begynner han å svinge
const STEP = 0.2;             // meter mellom punktene på veien
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const middle = (n) => (n + 0.5) * CELL;

// Hvor langt det er til porten fra hver rute når du helst vil slippe møblene.
function roads(bane, portal) {
  const open = stepsFrom(bane, portal);
  const { furniture } = bane;
  const full = furniture?.crowded(ROOM);
  const far = new Map([[cellIndex(portal.x, portal.y), 0]]);
  const list = [[portal.x, portal.y]];
  const tight = new Map();
  const cost = (x, y, nx, ny, side) => {
    const key = cellIndex(x, y) * 4 + side;
    if (!tight.has(key)) tight.set(key, 1 + (bane.water[cellIndex(nx, ny)] ? WET : 0) + (full?.has(cellIndex(nx, ny)) ? BAD : 0) + (furniture && !furniture.clear(middle(x), middle(y), middle(nx), middle(ny), ROOM) ? TIGHT : 0));
    return tight.get(key);
  };
  for (const [x, y] of list) for (const [side, [dx, dy]] of SIDES.entries()) {
    const [nx, ny] = [x + dx, y + dy];
    const i = cellIndex(nx, ny);
    if (!bane.floorAt(nx, ny) || open[i] < 0 || bane.edge(dx !== 0, Math.max(x, nx), Math.max(y, ny))) continue;
    const much = far.get(cellIndex(x, y)) + cost(x, y, nx, ny, side);
    if (much < (far.get(i) ?? Infinity)) { far.set(i, much); list.push([nx, ny]); }
  }
  return { far, cost };
}

export class Road {
  // goal er ruta den slutter i.
  constructor(bane, goal) { Object.assign(this, { bane, ...roads(bane, goal) }); }

  // Midten av rutene fra deg og til porten. Står det noe i veien, går han rundt.
  from(from) {
    const { bane } = this;
    const path = [V(from.x, 0, from.z)];
    const { far, cost } = this;
    // Står du inntil et hjørne som regnes som vegg, begynner det i den nærmeste ruta ved siden av.
    let at = null;
    for (const [dx, dy] of [[0, 0], ...SIDES]) {
      const cell = { x: Math.floor(from.x / CELL) + dx, y: Math.floor(from.z / CELL) + dy };
      if (far.has(cellIndex(cell.x, cell.y)) && !(at && gap(from, { x: middle(cell.x), z: middle(cell.y) }) >= gap(from, { x: middle(at.x), z: middle(at.y) }))) { at = cell; if (!dx && !dy) break; }
    }
    if (!at) return null;
    const full = bane.furniture?.crowded(ROOM);
    let last = -1;
    while (far.get(cellIndex(at.x, at.y)) > 0) {
      const here = at;
      let best = Infinity;
      for (const [turn, [dx, dy]] of SIDES.entries()) {
        const [x, y] = [here.x + dx, here.y + dy];
        const left = far.get(cellIndex(x, y));
        if (left === undefined || !bane.floorAt(x, y) || bane.edge(dx !== 0, Math.max(here.x, x), Math.max(here.y, y)) || left >= far.get(cellIndex(here.x, here.y))) continue;
        const much = left + cost(x, y, here.x, here.y, (turn + 2) % 4) - (turn === last ? 0.5 : 0); // helst rett fram
        if (much < best) { best = much; at = { x, y, turn }; }
      }
      if (at === here) return null;
      last = at.turn;
      const [a, b] = [path[path.length - 1], V(middle(at.x), 0, middle(at.y))];
      if (full?.has(cellIndex(at.x, at.y)) && far.get(cellIndex(at.x, at.y)) > 0 && gap(a, b) < 2.5) continue; // midten er opptatt, så han går forbi
      for (let i = 0, here = a; i < 4 && bane.furniture && !bane.furniture.clear(here.x, here.z, b.x, b.z, 0.3); i++) {
        const round = bane.furniture.way(bane, here, b, 0.4, 0.34);
        if (!round || gap(round, here) < 0.1) break;
        path.push(here = V(round.x, 0, round.z));
      }
      path.push(b);
    }
    return path.length > 1 ? this.smoother(path) : null;
  }

  // Er det fritt rett fram fra a til b, også for skuldrene hans?
  clear(a, b) {
    const { bane } = this;
    const far = gap(a, b);
    if (far < 0.01) return true;
    const [sx, sz] = [(WIDE * (b.z - a.z)) / far, (-WIDE * (b.x - a.x)) / far];
    for (const s of [-1, 0, 1]) if (bane.wallsBetween(a.x + s * sx, a.z + s * sz, b.x + s * sx, b.z + s * sz)) return false;
    if (bane.furniture && !bane.furniture.clear(a.x, a.z, b.x, b.z, 0.34)) return false;
    for (let t = 0; t <= far; t += 0.4) {
      const [x, y] = [a.x + ((b.x - a.x) * t) / far, a.z + ((b.z - a.z) * t) / far].map((n) => Math.floor(n / CELL));
      if (!bane.floorAt(x, y) || bane.holeAt?.(x, y) || bane.water[cellIndex(x, y)] || !this.far.has(cellIndex(x, y))) return false;
    }
    return true;
  }

  // Midten av rutene gir en vei i sikksakk. Her går den rett fram så langt det er fritt, og i en bue rundt hvert hjørne.
  smoother(path) {
    const goal = path.length - 1 - LAST; // siste stykket fram til porten går som før
    const straight = [path[0]];
    for (let i = 0; i < goal;) {
      let next = i + 1;
      for (let j = Math.min(goal, i + 14); j > next; j--) if (this.clear(path[i], path[j])) { next = j; break; }
      straight.push(path[i = next]);
    }
    const out = [straight[0]];
    const line = (to) => { const from = out.at(-1); const n = Math.max(1, Math.ceil(gap(from, to) / STEP)); for (let i = 1; i <= n; i++) out.push(V(0, 0, 0).lerpVectors(from, to, i / n)); };
    for (let i = 1; i < straight.length; i++) {
      const [a, b, c] = [straight[i - 1], straight[i], straight[i + 1]];
      if (!c) { line(b); break; }
      let cut = Math.min(CUTS, gap(a, b) / 2, gap(b, c) / 2);
      let bend = null;
      for (; cut > 0.25 && !bend; cut *= 0.7) {
        const [p, q] = [V(0, 0, 0).lerpVectors(b, a, cut / gap(a, b)), V(0, 0, 0).lerpVectors(b, c, cut / gap(b, c))];
        const arc = new THREE.QuadraticBezierCurve3(p, b, q).getPoints(Math.max(4, Math.ceil((2 * cut) / STEP)));
        if (arc.every((at, n) => !n || this.clear(arc[n - 1], at))) bend = arc;
      }
      if (!bend) { line(b); continue; }
      line(bend[0]);
      out.push(...bend.slice(1));
    }
    this.reaches = out.length - 1;
    for (const p of path.slice(goal + 1)) out.push(p);
    return out;
  }
}
