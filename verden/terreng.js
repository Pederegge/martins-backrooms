// Baner som er laget i kode og ikke tegnet i rombyggeren: ruinbyen og øya. De har bakker, ramper og dekk man kan gå både oppå og under.
// Dette er en vanlig Bane for resten av spillet, men den regner ut gulvet og veggene selv, og kan være større enn 32 ruter.
import { Bane, CELL } from './bane.js';

const STEP = 0.45;     // så høye kanter kommer du opp uten videre
const EASE = 0.9;      // så langt utenfor et vrak begynner gulvet å stige
const STANDS = 0.3;    // så mye over et dekk må øynene være for at du står oppå det

export class Terrain extends Bane {
  // wide og long er i ruter. ground er høyden på bakken, open er listen over steder man kan gå: [x0, z0, x1, z1] i meter.
  // pieces er ramper og dekk: { x0, x1, z0, z1, h0, h1, along, solid }. along er 'x' eller 'z', og høyden går fra h0 til h1 den veien.
  // mounds er vrak og steiner man går rett over: { x, z, r, high }. Gulvet stiger mykt opp til toppen av dem.
  // walls er husvegger som ikke følger rutene: [ax, az, bx, bz, topp]. Uten topp er de i veien til du er over første etasje. rooms er hus man kan gå inn i: { x0, z0, x1, z1, high }, der high er taket.
  // streets er gatene, der titanen holder seg. Uten den er det alt som er åpent.
  // solid er en rampe uten noe under. Et dekk (solid: false) kan du gå under.
  constructor({ name, key, wide, long, ground, open, closed = [], pieces = [], start, things = [], trunks = [], mounds = [], walls = [], rooms = [], streets = null }) {
    super();
    Object.assign(this, { name, key, wide, long, pieces, earth: ground, trunks, mounds, walls, rooms, streets });
    this.outside = rooms.flatMap(({ x0, z0, x1, z1 }) => [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]);
    this.cells = new Uint8Array(wide * long);
    const fill = (list, value) => { for (const [x0, z0, x1, z1] of list) for (let y = z0 / CELL; y < z1 / CELL; y++) for (let x = x0 / CELL; x < x1 / CELL; x++) this.cells[y * wide + x] = value; };
    fill(open, 3);
    fill(closed, 0);
    this.first = start;
    this.things = things;
    this.eyes = () => Infinity; // hvor høyt øynene dine er. Settes når spillet er i gang
    this.on = null;
    this.shut = new Set(); // streker som er stengt akkurat nå, for eksempel porten: 'v x y' eller 'h x y'
    this.settings = { ...this.settings, darkness: 0.5, fog: 0, music: '', surprises: 0, danger: 0 };
  }

  get sea() { return false; }

  freeze() {}

  thaw() {}

  floorAt(x, y) { return x < 0 || y < 0 || x >= this.wide || y >= this.long ? 0 : this.cells[y * this.wide + x]; }

  waterAt() { return 0; }

  airAt() { return true; }

  holeAt() { return false; }

  depthAt() { return 0; }

  cornerAt() { return 0; }

  roofAt() { return false; }

  outdoorsAt() { return false; }

  sheltered() { return false; }

  blocked(x, y) { return !this.floorAt(x, y); }

  isInside(x, z) { return this.floorAt(Math.floor(x / CELL), Math.floor(z / CELL)) > 0; }

  // Er det en husvegg så nær?
  walled(x, z, near = 0.2) {
    return this.walls.some(([ax, az, bx, bz]) => {
      const [lx, lz] = [bx - ax, bz - az];
      const t = Math.min(1, Math.max(0, ((x - ax) * lx + (z - az) * lz) / (lx * lx + lz * lz)));
      return Math.hypot(x - ax - lx * t, z - az - lz * t) < near;
    });
  }

  // Veggene i høyden til øynene dine. Over første etasje er husene tette hele veien rundt.
  wallsAt(x, z, eyes) { return (eyes < 3.2 || !this.outside.length ? this.walls : this.outside).filter(([ax, az, bx, bz, top = Infinity]) => eyes < top + 0.2 && x > Math.min(ax, bx) - 1 && x < Math.max(ax, bx) + 1 && z > Math.min(az, bz) - 1 && z < Math.max(az, bz) + 1); }

  // Et sted der noe kan stå eller ligge.
  clearAt(x, z, near = 0.5) { return this.isInside(x, z) && !this.walled(x, z, near); }

  street(x, z) { return this.streets ? this.streets.some(([x0, z0, x1, z1]) => x >= x0 && x < x1 && z >= z0 && z < z1) : this.isInside(x, z); }

  start() { return this.arrival ?? this.first; }

  wallsBetween() { return 0; }

  static heightOf(p, x, z) {
    const t = p.along === 'x' ? (x - p.x0) / (p.x1 - p.x0) : (z - p.z0) / (p.z1 - p.z0);
    return p.h0 + (p.h1 - p.h0) * Math.min(1, Math.max(0, t));
  }

  // Gulvet for noen med øynene i høyden eyes. Det er det høyeste dekket som ligger under dem.
  floorFor(x, z, eyes) {
    let high = null;
    for (const p of this.pieces) {
      if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
      const h = Terrain.heightOf(p, x, z);
      if (p.solid) high = high === null || p.dug ? h : Math.max(high, h);
      else if (eyes > h + STANDS) high = Math.max(high ?? -Infinity, h);
    }
    let low = high ?? this.earth(x, z);
    if (high === null) {
      let up = 0;
      for (const m of this.mounds) {
        const far = Math.hypot(x - m.x, z - m.z);
        if (far >= m.r + EASE) continue;
        const t = Math.min(1, (m.r + EASE - far) / (EASE + m.r * 0.3));
        up = Math.max(up, m.high * t * t * (3 - 2 * t));
      }
      low += up;
    }
    // Oppå en stein eller et bilvrak.
    // Spørres hundrevis av ganger i hvert bilde, så her lages det ingenting nytt.
    for (const k of this.trunks) {
      if (!k.stand) continue;
      const near = k.r + (k.wide ?? 0.1);
      if (Math.abs(x - k.x) >= near || Math.abs(z - k.z) >= near || eyes - k.top <= (k === this.on ? 0.25 : 0.5) || Math.hypot(x - k.x, z - k.z) >= near) continue;
      return Math.max(low, k.top);
    }
    return low;
  }

  groundAt(x, z) { return this.floorFor(x, z, this.eyes()); }

  // Det øverste av alt, også takene du ikke kan gå på. Der lander føttene til titanen.
  topAt(x, z) { return this.floorFor(x, z, Infinity); }

  // Undersiden av dekket over deg, eller uendelig.
  ceilingAt(x, z) {
    const eyes = this.eyes();
    let low = Infinity;
    for (const p of this.pieces) if (!p.solid && x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) { const h = Terrain.heightOf(p, x, z) - 0.35; if (h > eyes - 0.3) low = Math.min(low, h); }
    for (const r of this.rooms) if (r.high > eyes - 0.3 && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) low = Math.min(low, r.high);
    return low;
  }

  headroomAt(x, z) { return Math.min(this.ceilingAt(x, z), this.groundAt(x, z) + 7); }

  covered(x, z) { return this.ceilingAt(x, z) < Infinity; }

  above(t) { return this.eyes() - t.top > (t === this.on ? 0.25 : 0.5); }

  // Alt som er høyere enn du kan stige, er en vegg fra den siden. Ovenfra kan du gå ut over kanten.
  edge(vertical, x, y) {
    const a = vertical ? this.floorAt(x - 1, y) : this.floorAt(x, y - 1);
    const b = this.floorAt(x, y);
    if (!a && !b) return 0;
    if (!a || !b || this.shut.has(`${vertical ? 'v' : 'h'} ${x} ${y}`)) return 3;
    if (!this.pieces.length) return 0;
    const eyes = this.eyes();
    if (eyes === Infinity) return 0;
    const px = (vertical ? x : x + 0.5) * CELL;
    const pz = (vertical ? y + 0.5 : y) * CELL;
    const one = vertical ? this.floorFor(px - 0.06, pz, eyes) : this.floorFor(px, pz - 0.06, eyes);
    const two = vertical ? this.floorFor(px + 0.06, pz, eyes) : this.floorFor(px, pz + 0.06, eyes);
    const blocks = Math.max(one, two) - Math.min(one, two) > STEP && Math.max(one, two) > eyes - 0.75 + STEP;
    return blocks ? 3 : 0;
  }
}

// En flate som er like ujevn hver gang. Høyden ligger i et rutenett, så det du ser og det du går på er det samme.
export function bumps(wide, long, step, height) {
  const n = Math.ceil(wide / step) + 1;
  const rows = Math.ceil(long / step) + 1;
  const h = new Float32Array(n * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) h[j * n + i] = height(i * step, j * step);
  const at = (x, z) => {
    const u = Math.min(n - 1.001, Math.max(0, x / step));
    const v = Math.min(rows - 1.001, Math.max(0, z / step));
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [a, b] = [u - i, v - j];
    const k = j * n + i;
    // To trekanter i hver rute, delt samme vei som de tegnes.
    return a + b < 1 ? h[k] + (h[k + 1] - h[k]) * a + (h[k + n] - h[k]) * b : h[k + n + 1] + (h[k + n] - h[k + n + 1]) * (1 - a) + (h[k + 1] - h[k + n + 1]) * (1 - b);
  };
  return { at, n, rows, step, h };
}
