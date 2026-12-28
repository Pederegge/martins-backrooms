// Veien for botene i Gun Ape PvP. Rutene er én meter, og der det er et loft, er det to av dem over hverandre.
// Den svarer på det samme som Hunter i monstre/jeger.js, for det er det Squad i medspillere.js spør om. x, y og z er hvor apen er, og y er gulvet under den.
import { CELL, SIZE, cellIndex } from './bane.js';

const WIDE = SIZE * CELL;
const FLAT = WIDE * WIDE;
const ALL = FLAT * 2;
const ROOM = 0.31;   // så langt fra midten av kroppen til noe som er i veien
const SHORT = 0.24;  // og så lite når det er trangt
const LOOK = 9;      // så mange skritt fram den ser etter en snarvei
const RISE = 0.6;    // så stor forskjell kan det være på gulvet fra ei rute til den neste
const HIGH = 1.1;    // er det mindre enn dette under et loft, går det ikke an å gå der
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const queue = new Int32Array(ALL);

export class Paths {
  constructor(bane) {
    Object.assign(this, { bane, fires: new Set(bane.things.filter((t) => t.type === 'ild').map((t) => cellIndex(t.x, t.y))), x: 0, y: 0, z: 0, maps: new Map() });
    const free = new Uint8Array(ALL);
    this.floor = new Float32Array(ALL);
    this.ways = new Uint8Array(ALL); // de fire første er til samme nivå, og de fire neste til det andre
    const doors = bane.things.filter((t) => t.type === 'portal');
    for (let i = 0; i < FLAT; i++) {
      const [x, z] = [i % WIDE + 0.5, Math.floor(i / WIDE) + 0.5];
      if (!bane.isInside(x, z) || bane.waterAt(Math.floor(x / CELL), Math.floor(z / CELL)) > 1 || this.fires.has(cellIndex(Math.floor(x / CELL), Math.floor(z / CELL))) || doors.some((t) => Math.hypot((t.x + 0.5) * CELL - x, (t.y + 0.5) * CELL - z) < 1)) continue;
      const low = bane.lofts.solid(x, z);
      const high = bane.lofts.at(x, z)?.high;
      const levels = high === undefined ? [low] : high - low < HIGH ? [Math.max(high, low)] : [low, high];
      levels.forEach((y, n) => {
        this.floor[n * FLAT + i] = y;
        if (!bane.furniture.stands(x, y, z, ROOM)) free[n * FLAT + i] = 1;
      });
    }
    for (let i = 0; i < ALL; i++) {
      if (!free[i]) continue;
      const a = this.spot(i);
      SIDES.forEach(([dx, dz], side) => {
        const [x, z] = [i % WIDE + dx, Math.floor((i % FLAT) / WIDE) + dz];
        if (x < 0 || z < 0 || x >= WIDE || z >= WIDE) return;
        const same = z * WIDE + x + (i >= FLAT ? FLAT : 0);
        for (const [to, bit] of [[same, side], [(same + FLAT) % ALL, side + 4]]) {
          if (!free[to] || Math.abs(this.floor[to] - a.y) > RISE) continue;
          const b = this.spot(to);
          if (!bane.wallsBetween(a.x, a.z, b.x, b.z) && bane.furniture.passes(a.x, a.z, b.x, b.z, ROOM - 0.02, Math.min(a.y, b.y), Math.max(a.y, b.y))) this.ways[i] |= 1 << bit;
        }
      });
    }
    this.free = free;
  }

  spot(i) { return { x: i % WIDE + 0.5, y: this.floor[i], z: Math.floor((i % FLAT) / WIDE) + 0.5 }; }

  // Rutene man kan gå til herfra.
  *next1(at) {
    const ways = this.ways[at];
    for (let bit = 0; bit < 8; bit++) if (ways & (1 << bit)) {
      const [dx, dz] = SIDES[bit % 4];
      const to = at + dx + dz * WIDE;
      yield bit < 4 ? to : (to + FLAT) % ALL;
    }
  }

  // Hvor mange meter det er å gå herfra til alle de andre rutene.
  flood(start) {
    const out = new Int16Array(ALL).fill(-1);
    if (start < 0) return out;
    queue[0] = start;
    out[start] = 0;
    for (let i = 0, end = 1; i < end; i++) for (const to of this.next1(queue[i])) if (out[to] < 0) { out[to] = out[queue[i]] + 1; queue[end++] = to; }
    return out;
  }

  // Den nærmeste ruta det går an å stå i på dette nivået, eller -1.
  cell(x, z, y = this.bane.lofts.solid(x, z)) {
    const [ci, cj] = [Math.floor(x), Math.floor(z)];
    let [best, near] = [-1, 9];
    for (let j = Math.max(0, cj - 2); j <= Math.min(WIDE - 1, cj + 2); j++) for (let i = Math.max(0, ci - 2); i <= Math.min(WIDE - 1, ci + 2); i++) for (const n of [0, FLAT]) {
      const at = n + j * WIDE + i;
      if (!this.ways[at]) continue;
      const off = Math.abs(this.floor[at] - y);
      if (off > 1.2) continue;
      const far = Math.hypot(i + 0.5 - x, j + 0.5 - z) + 2 * Math.max(0, off - 0.4) + (this.clear({ x, y, z }, this.spot(at), 0.05) ? 0 : 3);
      if (far < near) [best, near] = [at, far];
    }
    return best;
  }

  // Alle stedene man kan gå til herfra. up er sant for dem som er oppe på et loft.
  reached(x, z) {
    const steps = this.flood(this.cell(x, z));
    return [...steps.keys()].filter((i) => steps[i] > 0).map((i) => ({ ...this.spot(i), up: i >= FLAT }));
  }

  // Svarer med hvor langt det er å gå herfra til et sted, talt i ruter på to meter. -1 er dit man ikke kommer.
  ranges(p) {
    const steps = this.flood(this.cell(p.x, p.z, p.y));
    return (to) => { const n = steps[this.cell(to.x, to.z, to.y)] ?? -1; return n < 0 ? -1 : Math.ceil(n / CELL); };
  }

  // Er det plass til kroppen hele veien rett bort dit, uten å falle ned et sted?
  clear(a, b, room = ROOM - 0.03) {
    const { bane } = this;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const long = Math.hypot(dx, dz);
    let { y } = a;
    let [low, top] = [y, y];
    const n = Math.max(1, Math.ceil(long / 0.4));
    for (let k = 1; k <= n; k++) {
      const [x, z] = [a.x + dx * k / n, a.z + dz * k / n];
      if (k < n && !bane.isInside(x, z)) return false;
      const now = bane.lofts.floor(x, z, y);
      if (Math.abs(now - y) > 0.5) return false;
      y = now;
      low = Math.min(low, y);
      top = Math.max(top, y);
    }
    if (b.y !== undefined && Math.abs(b.y - y) > 0.7) return false;
    // Skuldrene skal også forbi hjørnene.
    const [sx, sz] = long > 0.5 && room > 0.1 ? [-dz / long * 0.25, dx / long * 0.25] : [0, 0];
    for (const s of sx || sz ? [-1, 1] : [0]) if (bane.wallsBetween(a.x + sx * s, a.z + sz * s, b.x + sx * s, b.z + sz * s)) return false;
    return bane.furniture.passes(a.x, a.z, b.x, b.z, room, low, top);
  }

  // Neste sted å gå mot for å komme til målet. Uten y er målet på samme nivå som apen.
  next(goal) {
    const me = { x: this.x, y: this.y, z: this.z };
    const end = { x: goal.x, y: goal.y ?? this.y, z: goal.z };
    if (this.clear(me, end)) return goal;
    const to = this.cell(end.x, end.z, end.y);
    let steps = this.maps.get(to);
    if (!steps) {
      if (this.maps.size > 24) this.maps.delete(this.maps.keys().next().value);
      this.maps.set(to, steps = this.flood(to));
    }
    let at = this.cell(me.x, me.z, me.y);
    if (at < 0 || steps[at] < 0) return null;
    let best = this.spot(at);
    for (let n = 0; n < LOOK && steps[at] > 0; n++) {
      for (const i of this.next1(at)) if (steps[i] === steps[at] - 1) { at = i; break; }
      const p = this.spot(at);
      if (!this.clear(me, p) && !(n === 0 && this.clear(me, p, SHORT))) break;
      best = p;
    }
    return steps[at] === 0 && Math.hypot(best.x - me.x, best.z - me.z) < 0.2 ? goal : best;
  }
}
