// Veien mellom møblene for apene i lobbyen. Gulvet deles i små ruter. De går helst med god plass rundt seg, men klemmer seg gjennom der det er trangt,
// så ingen blir stengt inne mellom sofaen og TV-en. Rutene regnes ut én gang, og veien til hvert mål huskes.
const FINE = 0.15;       // så store er rutene, i meter
const [WIDE, THIN] = [0.24, 0.12]; // plassen de helst vil ha på hver side, og den de greier seg med
const TIGHT = 5;         // så mye lenger teller en rute der det er trangt
const AHEAD = 26;        // så mange ruter fram ser de etter en snarvei
const KEPT = 12;         // så mange mål huskes

export class FineWays {
  // clear(x, z, room) sier om det er så mye plass rundt et sted.
  constructor({ x: [x0, x1], z: [z0, z1] }, clear) {
    Object.assign(this, { x0, z0, clear, wide: Math.ceil((x1 - x0) / FINE) + 2, high: Math.ceil((z1 - z0) / FINE) + 2, fields: new Map() });
    const { wide, high } = this;
    this.cost = new Uint8Array(wide * high); // 0 er stengt
    for (let j = 1; j < high - 1; j++) for (let i = 1; i < wide - 1; i++) {
      const { x, z } = this.at(j * wide + i);
      this.cost[j * wide + i] = clear(x, z, WIDE) ? 1 : clear(x, z, THIN) ? TIGHT : 0;
    }
  }

  at(i) { return { x: this.x0 + (i % this.wide - 0.5) * FINE, z: this.z0 + (Math.floor(i / this.wide) - 0.5) * FINE }; }

  // Den nærmeste åpne ruta, eller -1.
  cell({ x, z }, far = 6) {
    const [ci, cj] = [Math.floor((x - this.x0) / FINE) + 1, Math.floor((z - this.z0) / FINE) + 1];
    let [best, least] = [-1, Infinity];
    for (let j = Math.max(1, cj - far); j <= Math.min(this.high - 2, cj + far); j++) for (let i = Math.max(1, ci - far); i <= Math.min(this.wide - 2, ci + far); i++) {
      if (!this.cost[j * this.wide + i]) continue;
      const p = this.at(j * this.wide + i);
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < least) [best, least] = [j * this.wide + i, d];
    }
    return best;
  }

  // Hvor langt det er til målet fra hver rute.
  field(goal) {
    const kept = this.fields.get(goal);
    if (kept) return kept;
    const { cost, wide } = this;
    const far = new Int32Array(cost.length).fill(-1);
    const rings = [[goal]];
    far[goal] = 0;
    for (let d = 0; d < rings.length; d++) {
      for (const c of rings[d] ?? []) {
        if (far[c] !== d) continue;
        for (const w of [1, -1, wide, -wide]) {
          const to = c + w;
          const d2 = d + cost[to];
          if (!cost[to] || (far[to] >= 0 && far[to] <= d2)) continue;
          far[to] = d2;
          (rings[d2] ??= []).push(to);
        }
      }
      rings[d] = null;
    }
    if (this.fields.size >= KEPT) this.fields.delete(this.fields.keys().next().value);
    this.fields.set(goal, far);
    return far;
  }

  // Er det fritt langs streken mellom to steder?
  straight(a, b, room) {
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.ceil(long / 0.1);
    for (let k = 1; k <= n; k++) if (!this.clear(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n, room)) return false;
    return true;
  }

  // Neste sted å gå mot. Er målet inne i noe, går de så nær som mulig. null når det ikke finnes noen vei.
  next(from, goal) {
    if (this.straight(from, goal, WIDE)) return goal;
    const [start, end] = [this.cell(from), this.cell(goal, 12)];
    if (start < 0 || end < 0) return null;
    const far = this.field(end);
    if (far[start] < 0) return null;
    let c = start;
    let [good, near] = [null, null]; // med god plass, og med liten
    for (let k = 0; k < AHEAD && c !== end; k++) {
      const { wide } = this;
      let step = c;
      for (const w of [1, -1, wide, -wide]) if (far[c + w] >= 0 && far[c + w] < far[step]) step = c + w;
      if (step === c) break;
      c = step;
      const p = this.at(c);
      if (this.straight(from, p, WIDE)) good = p; else if (this.straight(from, p, THIN)) { if (!good || k < 8) near = p; } else if (k > 3) break;
    }
    if (c === end && this.straight(from, goal, THIN)) return goal;
    return good ?? near ?? this.at(start === end ? end : c);
  }
}
