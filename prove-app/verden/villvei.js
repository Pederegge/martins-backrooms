// Veien gjennom den store jungelen for aper som styres av spillet. De går på bakken, opp stammer og ramper, over broene,
// klatrer rett opp fjell og murer og hopper ned igjen. Nettet lages etter hvert som det trengs, og huskes.
import { CELL } from './bane.js';
import { DECKS, GIANTS } from './villmark.js';
import { Terrain } from './terreng.js';
import { gap } from './smaatt.js';
import { chuteAt } from './lekekart.js';

const STEP = 0.55;     // så høyt kan de gå opp uten å klatre
const SCALE = 7;       // så høyt klatrer de i ett strekk
const DROP = 14;       // så langt hopper de ned
const SWIM = -0.45;   // høyden på føttene når de svømmer
const LOOKS = 1600;    // så mange steder ser vi på før vi gir opp

export class Ways {
  constructor(bane) {
    this.bane = bane;
    this.cells = new Map();
  }

  // Lager litt av nettet hvert bilde, så det er klart før noen trenger det.
  warm(many = 24) {
    const { bane } = this;
    this.done ??= 0;
    for (; many > 0 && this.done < bane.wide * bane.long; many--, this.done++) for (const n of this.at(this.done % bane.wide, Math.floor(this.done / bane.wide))) this.links(n);
  }

  // Noe er bygget eller revet mellom rutene (i0, j0) og (i1, j1).
  forget(i0, j0, i1, j1) {
    for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) {
      const key = j * this.bane.wide + i;
      if (i >= i0 && i <= i1 && j >= j0 && j <= j1) this.cells.delete(key); else for (const n of this.cells.get(key) ?? []) n.links = null;
    }
  }

  // I vannet svømmer de med hodet oppe.
  floor(x, z, h) {
    const f = this.bane.floorFor(x, z, h + 0.9);
    return f < 0.05 && this.bane.earth(x, z) < SWIM ? SWIM : f;
  }

  // Kan en ape stå her når føttene er i høyden h?
  open(x, z, h) {
    const { bane } = this;
    if (x < 4 || z < 4 || x > bane.wide * CELL - 4 || z > bane.long * CELL - 4) return false;
    const [i, j] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    if (!bane.floorAt(i, j)) return false;
    for (const t of bane.close(x, z).trunks) if (t.top > h + 0.35 && (t.low ?? -Infinity) < h + 0.8 && Math.hypot(t.x - x, t.z - z) < t.r + 0.22) return false;
    if (bane.race) { const low = chuteAt(x, z); if (h + 1.25 > low && h < low + 0.8) return false; } // ikke midt i rutsjebanen
    return !bane.solidAt(x, h + 0.65, z);
  }

  // Kan den gå rett fram fra a til b? Begge er { x, z, h }.
  clear(a, b) {
    const many = Math.ceil(gap(a, b) / 0.45) || 1;
    let { h } = a;
    for (let i = 1; i <= many; i++) {
      const [x, z] = [a.x + ((b.x - a.x) * i) / many, a.z + ((b.z - a.z) * i) / many];
      const next = this.floor(x, z, h);
      if (Math.abs(next - h) > STEP || !this.open(x, z, next)) return false;
      h = next;
    }
    return Math.abs(h - b.h) < 0.5;
  }

  // Stedene man kan stå i en rute: bakken, og midt på hvert stykke som er over den.
  at(i, j) {
    const { bane } = this;
    const key = j * bane.wide + i;
    let list = this.cells.get(key);
    if (list) return list;
    list = [];
    this.cells.set(key, list);
    if (i < 0 || j < 0 || i >= bane.wide || j >= bane.long) return list;
    const add = (x, z, h) => { if (this.open(x, z, h) && !list.some((n) => Math.abs(n.h - h) < 0.3 && Math.hypot(n.x - x, n.z - z) < 0.9)) list.push({ x, z, h, i, j, links: null }); };
    const [cx, cz] = [(i + 0.5) * CELL, (j + 0.5) * CELL];
    const inside = bane.nest[key].pieces.filter((p) => p.x1 > i * CELL + 0.3 && p.x0 < (i + 1) * CELL - 0.3 && p.z1 > j * CELL + 0.3 && p.z0 < (j + 1) * CELL - 0.3 && !p.bounce);
    for (const [x, z] of [[cx, cz], [cx - 0.7, cz - 0.7], [cx + 0.7, cz + 0.7], [cx - 0.7, cz + 0.7], [cx + 0.7, cz - 0.7]]) {
      const h = Math.max(SWIM, bane.earth(x, z));
      if (list.length || inside.some((p) => p.solid && x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1 && h > Terrain.heightOf(p, x, z) - (p.thick ?? 50))) continue;
      add(x, z, h);
    }
    for (const p of inside) {
      const mid = (lo, hi, c) => (hi - lo < 0.8 ? (lo + hi) / 2 : Math.min(hi - 0.35, Math.max(lo + 0.35, c)));
      const [x, z] = [mid(p.x0, p.x1, cx), mid(p.z0, p.z1, cz)];
      const h = Terrain.heightOf(p, x, z);
      if (Math.abs(bane.floorFor(x, z, h + 0.6) - h) < 0.05) add(x, z, h);
    }
    return list;
  }

  near({ x, z, h }) {
    let best = null;
    const [ci, cj] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) for (const n of this.at(i, j)) {
      const far = Math.hypot(n.x - x, n.z - z) + 2.2 * Math.abs(n.h - h);
      if (!best || far < best.far) best = { n, far };
    }
    return best?.n ?? null;
  }

  // Hvor man kommer fra et sted: gå, klatre opp eller hoppe ned.
  links(n) {
    if (n.links) return n.links;
    n.links = [];
    for (let j = n.j - 1; j <= n.j + 1; j++) for (let i = n.i - 1; i <= n.i + 1; i++) for (const o of this.at(i, j)) {
      if (o === n) continue;
      const far = gap(n, o);
      const rise = o.h - n.h;
      if (this.clear(n, o)) n.links.push({ to: o, cost: far * (o.h < -0.2 ? 1.8 : 1), how: 'go' });
      else if (rise > 0.4 && rise < SCALE && this.wall(n, o)) n.links.push({ to: o, cost: far + rise * 2.2, how: 'up', ladder: this.ladder(n, o) });
      else if (rise < -0.4 && rise > -DROP && this.fall(n, o)) n.links.push({ to: o, cost: far + 1 - rise * 0.25, how: 'down' });
    }
    // Opp langs stammen på et kjempetre, gjennom luka.
    for (const [x, z, h, r] of GIANTS) {
      if (n.h > h - 1 || Math.hypot(n.x - x, n.z - z) > r + 2.6) continue;
      const top = this.near({ x: x + (n.x > x ? 1 : -1) * (r + 0.7), z: z + (n.z > z ? 1 : -1) * (r + 0.7), h });
      if (top && Math.abs(top.h - h) < 0.3 && DECKS.some((d) => top.x > d.x0 && top.x < d.x1 && top.z > d.z0 && top.z < d.z1)) n.links.push({ to: top, cost: 2 + (h - n.h) * 2.2, how: 'up', by: { x, z, r } });
    }
    return n.links;
  }

  // Er det noe fast å klatre på mellom dem?
  wall(n, o) {
    const [x, z] = [n.x + (o.x - n.x) * 0.95, n.z + (o.z - n.z) * 0.95];
    if (this.bane.solidAt(x, o.h - 0.3, z)) return true;
    // En stige eller en vegg i basen.
    return this.bane.close(o.x, o.z).panels.some((w) => w.hi > o.h - 0.3 && w.lo < n.h + 0.6 && Terrain.gap([w.ax, w.az, w.bx, w.bz], (n.x + o.x) / 2, (n.z + o.z) / 2) < 1.1);
  }

  // Er det en stige mellom dem?
  ladder(n, o) { return this.bane.close(o.x, o.z).panels.some((w) => w.ladder && w.hi > o.h - 0.3 && w.lo < n.h + 0.6 && Terrain.gap([w.ax, w.az, w.bx, w.bz], (n.x + o.x) / 2, (n.z + o.z) / 2) < 1.1); }

  // Er det fritt fall fra kanten og ned?
  fall(n, o) { return Math.abs(this.floor(o.x, o.z, n.h) - o.h) < 0.4 && !this.bane.solidAt((n.x + o.x) / 2, n.h + 0.6, (n.z + o.z) / 2); }

  // Den beste veien fra a til b som en liste med { to, how }. Når den ikke fram, går den så nær som mulig.
  // dread(n) er hvor mye ekstra det koster å gå innom et sted, og can(lenke) om den som går, kan komme fram der.
  find(a, b, dread = null, can = null) {
    const [from, goal] = [this.near(a), this.near(b)];
    if (!from || !goal) return [];
    const guess = (n) => gap(n, goal) + 1.2 * Math.abs(n.h - goal.h);
    const seen = new Map([[from, { cost: 0, back: null, how: 'go', by: null }]]);
    const heap = [[guess(from), from]];
    const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; }
      }
      return top[1];
    };
    const shut = new Set();
    let best = from;
    for (let k = 0; heap.length && k < LOOKS; k++) {
      const n = pop();
      if (shut.has(n)) { k--; continue; }
      shut.add(n);
      if (guess(n) < guess(best)) best = n;
      if (n === goal) break;
      const { cost } = seen.get(n);
      for (const l of this.links(n)) {
        if (shut.has(l.to) || (can && !can(l))) continue;
        const much = cost + l.cost + (dread?.(l.to) ?? 0);
        if (much >= (seen.get(l.to)?.cost ?? Infinity)) continue;
        seen.set(l.to, { cost: much, back: n, how: l.how, by: l.by });
        push([much + guess(l.to), l.to]);
      }
    }
    const way = [];
    for (let n = best; n; n = seen.get(n).back) way.unshift({ to: n, how: seen.get(n).how, by: seen.get(n).by });
    return way;
  }
}
