// Veien for botene på banene ute i Gun Ape PvP. Der følger ikke murene rutene på to meter, så her er rutene én meter.
// Den svarer på det samme som Hunter i monstre/jeger.js, for det er det Squad i medspillere.js spør om.
import { CELL, SIZE, cellIndex } from './bane.js';

const WIDE = SIZE * CELL;
const ROOM = 0.31;   // så langt fra midten av kroppen til noe som er i veien
const SHORT = 0.24;  // og så lite når det er trangt
const LOOK = 9;      // så mange skritt fram den ser etter en snarvei
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const queue = new Int16Array(WIDE * WIDE);

export class Paths {
  constructor(bane) {
    Object.assign(this, { bane, fires: new Set(), x: 0, z: 0, maps: new Map() });
    const free = new Uint8Array(WIDE * WIDE);
    this.ways = new Uint8Array(WIDE * WIDE);
    const doors = bane.things.filter((t) => t.type === 'portal');
    for (let j = 0; j < WIDE; j++) for (let i = 0; i < WIDE; i++) {
      const [x, z] = [i + 0.5, j + 0.5];
      if (bane.isInside(x, z) && !doors.some((t) => Math.hypot((t.x + 0.5) * CELL - x, (t.y + 0.5) * CELL - z) < 1) && !bane.furniture.around(x, z).some((b) => bane.furniture.constructor.distance(b, x, z) < ROOM)) free[j * WIDE + i] = 1;
    }
    for (let j = 0; j < WIDE; j++) for (let i = 0; i < WIDE; i++) {
      if (!free[j * WIDE + i]) continue;
      SIDES.forEach(([dx, dy], side) => {
        const [a, b] = [i + dx, j + dy];
        if (a >= 0 && b >= 0 && a < WIDE && b < WIDE && free[b * WIDE + a] && bane.furniture.clear(i + 0.5, j + 0.5, a + 0.5, b + 0.5, ROOM - 0.02)) this.ways[j * WIDE + i] |= 1 << side;
      });
    }
    this.free = free;
  }

  // Hvor mange meter det er å gå herfra til alle de andre rutene.
  flood(start) {
    const out = new Int16Array(WIDE * WIDE).fill(-1);
    if (start < 0) return out;
    queue[0] = start;
    out[start] = 0;
    for (let i = 0, end = 1; i < end; i++) {
      const at = queue[i];
      for (let side = 0; side < 4; side++) {
        if (!(this.ways[at] & (1 << side))) continue;
        const to = at + SIDES[side][0] + SIDES[side][1] * WIDE;
        if (out[to] >= 0) continue;
        out[to] = out[at] + 1;
        queue[end++] = to;
      }
    }
    return out;
  }

  // Den nærmeste ruta det går an å stå i, eller -1.
  cell(x, z) {
    const [ci, cj] = [Math.floor(x), Math.floor(z)];
    let [best, near] = [-1, 9];
    for (let j = Math.max(0, cj - 2); j <= Math.min(WIDE - 1, cj + 2); j++) for (let i = Math.max(0, ci - 2); i <= Math.min(WIDE - 1, ci + 2); i++) {
      if (!this.ways[j * WIDE + i]) continue;
      const far = Math.hypot(i + 0.5 - x, j + 0.5 - z) + (this.clear(x, z, i + 0.5, j + 0.5, 0.05) ? 0 : 3);
      if (far < near) [best, near] = [j * WIDE + i, far];
    }
    return best;
  }

  // Alle stedene man kan gå til herfra, i meter.
  reached(x, z) {
    const steps = this.flood(this.cell(x, z));
    return [...steps.keys()].filter((i) => steps[i] > 0).map((i) => ({ x: i % WIDE + 0.5, z: Math.floor(i / WIDE) + 0.5 }));
  }

  // Avstanden til de vanlige rutene på to meter, talt i slike ruter.
  distances(x, y) {
    const steps = this.flood(this.cell((x + 0.5) * CELL, (y + 0.5) * CELL));
    const out = new Int16Array(SIZE * SIZE).fill(-1);
    for (let i = 0; i < steps.length; i++) {
      if (steps[i] < 0) continue;
      const to = cellIndex(Math.floor((i % WIDE) / CELL), Math.floor(Math.floor(i / WIDE) / CELL));
      const n = Math.ceil(steps[i] / CELL);
      if (out[to] < 0 || n < out[to]) out[to] = n;
    }
    return out;
  }

  // Er det plass til kroppen hele veien rett bort dit?
  clear(ax, az, bx, bz, room = ROOM - 0.03) {
    const { bane } = this;
    const long = Math.hypot(bx - ax, bz - az);
    for (let d = 0.4; d < long; d += 0.4) if (!bane.isInside(ax + (bx - ax) * d / long, az + (bz - az) * d / long)) return false;
    return bane.furniture.clear(ax, az, bx, bz, room);
  }

  // Neste sted å gå mot for å komme til målet.
  next(goal) {
    if (this.clear(this.x, this.z, goal.x, goal.z)) return goal;
    const to = this.cell(goal.x, goal.z);
    let steps = this.maps.get(to);
    if (!steps) {
      if (this.maps.size > 24) this.maps.delete(this.maps.keys().next().value);
      this.maps.set(to, steps = this.flood(to));
    }
    let at = this.cell(this.x, this.z);
    if (at < 0 || steps[at] < 0) return null;
    const spot = (i) => ({ x: i % WIDE + 0.5, z: Math.floor(i / WIDE) + 0.5 });
    let best = spot(at);
    for (let n = 0; n < LOOK && steps[at] > 0; n++) {
      at = SIDES.map(([dx, dy], side) => [side, at + dx + dy * WIDE]).filter(([side]) => this.ways[at] & (1 << side)).map(([, i]) => i).find((i) => steps[i] === steps[at] - 1);
      const p = spot(at);
      if (!this.clear(this.x, this.z, p.x, p.z) && !(n === 0 && this.clear(this.x, this.z, p.x, p.z, SHORT))) break;
      best = p;
    }
    return steps[at] === 0 && best && Math.hypot(best.x - this.x, best.z - this.z) < 0.2 ? goal : best;
  }
}
