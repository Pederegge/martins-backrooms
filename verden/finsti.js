// Veien gjennom rom fulle av møbler, for dem som skal gå mellom dem. Gulvet deles i små ruter, og de som er for nær en vegg eller et møbel, er stengt.
// Rutene regnes ut én gang hver gang det møbleres. Resten er korte søk i ferdige lister, så det går fort i brillene.
import { CELL } from './bane.js';
import { Furniture } from './moebler.js';

const FINE = 0.3;   // så store er rutene, i meter
const ROOM = 0.27;  // så mye plass trenger en ape på hver side
const AHEAD = 24;   // så mange ruter fram langs veien ser den etter en snarvei

export class Paths {
  constructor(bane) {
    const xs = bane.inside.map((c) => c.x);
    const ys = bane.inside.map((c) => c.y);
    this.bane = bane;
    [this.x0, this.z0] = [(Math.min(...xs) - 1) * CELL, (Math.min(...ys) - 1) * CELL];
    this.wide = Math.ceil((Math.max(...xs) + 2) * CELL / FINE - this.x0 / FINE);
    this.high = Math.ceil((Math.max(...ys) + 4) * CELL / FINE - this.z0 / FINE);
    const n = this.wide * this.high;
    this.steps = new Int16Array(n);
    this.queue = new Int32Array(n);
    this.ways = [1, -1, this.wide, -this.wide];
  }

  // Kalles når det er møblert.
  chart() {
    const { bane, wide, high } = this;
    this.open = new Uint8Array(wide * high);
    for (let j = 1; j < high - 1; j++) for (let i = 1; i < wide - 1; i++) {
      const [x, z] = this.at(j * wide + i);
      const inside = bane.isInside(x, z) && [[ROOM, 0], [-ROOM, 0], [0, ROOM], [0, -ROOM]].every(([dx, dz]) => bane.isInside(x + dx, z + dz) && !bane.wallsBetween(x, z, x + dx, z + dz));
      this.open[j * wide + i] = inside && !bane.furniture.around(x, z).some((b) => Furniture.distance(b, x, z) < ROOM) ? 1 : 0;
    }
  }

  at(i) { return [this.x0 + (i % this.wide + 0.5) * FINE, this.z0 + (Math.floor(i / this.wide) + 0.5) * FINE]; }

  // Den nærmeste åpne ruta, noen få ruter rundt.
  cell({ x, z }) {
    const [cx, cz] = [Math.floor((x - this.x0) / FINE), Math.floor((z - this.z0) / FINE)];
    let best = -1;
    let least = Infinity;
    for (let j = cz - 4; j <= cz + 4; j++) for (let i = cx - 4; i <= cx + 4; i++) {
      if (i < 0 || j < 0 || i >= this.wide || j >= this.high || !this.open[j * this.wide + i]) continue;
      const [ax, az] = this.at(j * this.wide + i);
      const far = (ax - x) ** 2 + (az - z) ** 2;
      if (far < least && !this.bane.wallsBetween(x, z, ax, az)) { least = far; best = j * this.wide + i; }
    }
    return best;
  }

  // Er alt åpent langs streken mellom to steder?
  straight(ax, az, bx, bz) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.12);
    for (let k = 1; k <= n; k++) {
      const [x, z] = [ax + (bx - ax) * k / n, az + (bz - az) * k / n];
      if (!this.open[Math.floor((z - this.z0) / FINE) * this.wide + Math.floor((x - this.x0) / FINE)]) return false;
    }
    return true;
  }

  // Neste sted å gå mot goal, eller null når det ikke finnes noen vei.
  next(from, goal) {
    const { steps, queue, open, ways } = this;
    const [start, end] = [this.cell(from), this.cell(goal)];
    if (start < 0 || end < 0) return null;
    if (start === end) return goal;
    steps.fill(-1);
    steps[end] = 0;
    queue[0] = end;
    let last = 1;
    for (let k = 0; k < last && steps[start] < 0; k++) {
      const c = queue[k];
      for (const w of ways) if (open[c + w] && steps[c + w] < 0) { steps[c + w] = steps[c] + 1; queue[last++] = c + w; }
    }
    if (steps[start] < 0) return null;
    let c = start;
    let to = null;
    for (let k = 0; k < AHEAD && c !== end; k++) {
      c += ways.find((w) => steps[c + w] === steps[c] - 1);
      const [x, z] = this.at(c);
      if (to && !this.straight(from.x, from.z, x, z)) break;
      to = { x, z };
    }
    return c === end && this.straight(from.x, from.z, goal.x, goal.z) ? goal : to;
  }
}
