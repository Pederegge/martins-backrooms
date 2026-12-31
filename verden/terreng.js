// Baner som er laget i kode og ikke tegnet i rombyggeren: ruinbyen og øya. De har bakker, ramper og dekk man kan gå både oppå og under.
// Dette er en vanlig Bane for resten av spillet, men den regner ut gulvet og veggene selv, og kan være større enn 32 ruter.
import { Bane, CELL } from './bane.js';

const STEP = 0.45;     // så høye kanter kommer du opp uten videre
const EASE = 0.9;      // så langt utenfor et vrak begynner gulvet å stige
const STANDS = 0.3;    // så mye over et dekk må øynene være for at du står oppå det
const EYE = 0.75;      // øynene er så høyt over bakken
const OVER = 0.35;     // så høye murrester skritter du over
const THICK = 0.2;     // fra midten av en husvegg og ut til siden av den
const RIM = 0.04;      // det samme for siden av en rampe
const SLOPE = 0.65;    // og så mye høyere kan rampen være rett ved siden av deg uten å være i veien
const GRIP = 0.16;     // så nær en vegg eller en kant må hånden være for å få tak
const NONE = [];

export class Terrain extends Bane {
  // wide og long er i ruter. ground er høyden på bakken, open er listen over steder man kan gå: [x0, z0, x1, z1] i meter.
  // pieces er ramper og dekk: { x0, x1, z0, z1, h0, h1, along, solid }. along er 'x' eller 'z', og høyden går fra h0 til h1 den veien.
  // mounds er vrak og steiner man går rett over: { x, z, r, high }. Gulvet stiger mykt opp til toppen av dem.
  // walls er husvegger som ikke følger rutene: [ax, az, bx, bz, topp]. Uten topp er de i veien til du er over første etasje. rooms er hus man kan gå inn i: { x0, z0, x1, z1, high }, der high er taket.
  // houses er husene man kan klatre på, slik ruin() i ruinhus.js svarer: walls er [ax, az, bx, bz, lo, hi], der hver bit av veggen er tett fra lo til hi,
  // og floors er etasjene { x0, z0, x1, z1, at(x, z) }. top er høyden der det ikke er mer å klatre på. Med climb kan man også ta tak i kanten av dekk og ramper.
  // streets er gatene, der titanen holder seg. Uten den er det alt som er åpent.
  // solid er en rampe uten noe under. Et dekk (solid: false) kan du gå under.
  constructor({ name, key, wide, long, ground, open, closed = [], pieces = [], start, things = [], trunks = [], mounds = [], walls = [], rooms = [], streets = null, houses = null, climb = false }) {
    super();
    Object.assign(this, { name, key, wide, long, pieces, earth: ground, trunks, mounds, walls, rooms, streets, houses, climb });
    if (houses) this.chart();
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

  // Legger veggene og etasjene i ruter, så det går fort å finne dem som er i nærheten.
  chart() {
    this.grid = Array.from({ length: this.wide * this.long }, () => ({ walls: [], floors: [] }));
    const put = (kind, thing, x0, z0, x1, z1) => {
      for (let y = Math.max(0, Math.floor(z0 / CELL)); y <= Math.min(this.long - 1, Math.floor(z1 / CELL)); y++) {
        for (let x = Math.max(0, Math.floor(x0 / CELL)); x <= Math.min(this.wide - 1, Math.floor(x1 / CELL)); x++) this.grid[y * this.wide + x][kind].push(thing);
      }
    };
    for (const w of this.houses.walls) put('walls', w, Math.min(w[0], w[2]) - 0.8, Math.min(w[1], w[3]) - 0.8, Math.max(w[0], w[2]) + 0.8, Math.max(w[1], w[3]) + 0.8);
    // Sidene på ramper og kanaler, i korte biter, så foten av en rampe er åpen fra alle kanter. Den siste verdien er hvor høyt du kan stige over.
    for (const p of this.pieces) {
      if (!p.solid) continue;
      for (const [ax, az, bx, bz] of [[p.x0, p.z0, p.x0, p.z1], [p.x1, p.z0, p.x1, p.z1], [p.x0, p.z0, p.x1, p.z0], [p.x0, p.z1, p.x1, p.z1]]) {
        const n = Math.round(Math.hypot(bx - ax, bz - az) / 0.5);
        const [ox, oz] = ax === bx ? [ax === p.x0 ? -0.1 : 0.1, 0] : [0, az === p.z0 ? -0.1 : 0.1];
        for (let i = 0; i < n; i++) {
          const at = (t) => [ax + (bx - ax) * t, az + (bz - az) * t];
          const [mx, mz] = at((i + 0.5) / n);
          const inner = Terrain.heightOf(p, mx, mz);
          const outer = this.floorFor(mx + ox, mz + oz, inner + 1); // et dekk høyt over teller ikke
          if (Math.abs(inner - outer) < STEP) continue;
          const w = [...at(i / n), ...at((i + 1) / n), Math.min(inner, outer) - 0.5, Math.max(inner, outer), RIM, SLOPE];
          put('walls', w, Math.min(w[0], w[2]) - 0.8, Math.min(w[1], w[3]) - 0.8, Math.max(w[0], w[2]) + 0.8, Math.max(w[1], w[3]) + 0.8);
        }
      }
    }
    for (const f of this.houses.floors) put('floors', f, f.x0, f.z0, f.x1, f.z1);
  }

  near(kind, x, z) { return this.grid?.[Math.floor(z / CELL) * this.wide + Math.floor(x / CELL)]?.[kind] ?? NONE; }

  // Avstanden til en vegg, sett ovenfra.
  static gap([ax, az, bx, bz], x, z) {
    const [lx, lz] = [bx - ax, bz - az];
    const t = Math.min(1, Math.max(0, ((x - ax) * lx + (z - az) * lz) / (lx * lx + lz * lz)));
    return Math.hypot(x - ax - lx * t, z - az - lz * t);
  }

  // Er det husvegg akkurat her? Hendene stopper mot den.
  solidAt(x, y, z) {
    for (const w of this.near('walls', x, z)) if (y > w[4] && y < w[5] && Terrain.gap(w, x, z) < (w[6] ?? THICK)) return true;
    return false;
  }

  // Noe å holde i for en som klatrer: en husvegg, en vinduskarm eller kanten av et dekk eller en etasje. Svarer med det, eller null.
  // hung er sant når hånden alt holder. Da slipper den ikke like lett.
  holdAt(x, y, z, hung = false) {
    const reach = GRIP * (hung ? 2.2 : 1);
    if (this.grid && y > this.houses.top) return null;
    for (const w of this.near('walls', x, z)) if (!w.slick && y > w[4] - 0.1 && y < w[5] + reach && Terrain.gap(w, x, z) < (w[6] ?? THICK) + reach) return w;
    for (const f of this.near('floors', x, z)) if (x > f.x0 - reach && x < f.x1 + reach && z > f.z0 - reach && z < f.z1 + reach && Math.abs(y - f.at(x, z) + 0.12) < 0.16 + reach && f.at(x, z) > this.earth(x, z) + 0.5) return f;
    if (!this.climb) return null;
    for (const p of this.pieces) {
      if (x < p.x0 - reach || x > p.x1 + reach || z < p.z0 - reach || z > p.z1 + reach) continue;
      const rim = Math.min(x - p.x0, p.x1 - x, z - p.z0, p.z1 - z) < 0.3;
      const h = Terrain.heightOf(p, x, z);
      if (rim && y < h + reach && y > (p.solid ? h - 6 : h - 0.35 - reach) && h > this.earth(x, z) + 0.5) return p;
    }
    return null;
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

  // Veggene som er i veien for kroppen når øynene er i denne høyden. Lave murrester går du over, og gjennom åpninger er det fritt.
  // Høyere opp enn husene er regnet ut, er de tette hele veien rundt. En mur med sealed kommer du aldri over, uansett hvor høyt du er.
  wallsAt(x, z, eyes) {
    if (this.grid && eyes < this.houses.top + 2) return this.near('walls', x, z).filter((w) => w[4] < eyes + 0.05 && w[5] > eyes - EYE + (w[7] ?? OVER));
    const low = !this.grid && (eyes < 3.2 || !this.outside.length); // uten hus er det toppen av hver mur som gjelder
    return (low ? this.walls : this.outside).filter(({ 0: ax, 1: az, 2: bx, 3: bz, 4: top = Infinity, sealed }) => (sealed || eyes < top + 0.2) && x > Math.min(ax, bx) - 1 && x < Math.max(ax, bx) + 1 && z > Math.min(az, bz) - 1 && z < Math.max(az, bz) + 1);
  }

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
    if (eyes < Infinity) for (const f of this.near('floors', x, z)) if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) { const h = f.at(x, z); if (eyes > h + STANDS) high = Math.max(high ?? -Infinity, h); }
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

  // Er du oppe i et hus, eller henger på veggen av et?
  perched(x, z) { return this.eyes() - EYE - this.topAt(x, z) > 1.5; }

  // Undersiden av dekket over deg, eller uendelig.
  ceilingAt(x, z) {
    const eyes = this.eyes();
    let low = Infinity;
    for (const p of this.pieces) if (!p.solid && x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) { const h = Terrain.heightOf(p, x, z) - 0.35; if (h > eyes - 0.3) low = Math.min(low, h); }
    for (const f of this.near('floors', x, z)) if (!f.ledge && x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) { const h = f.at(x, z) - 0.32; if (h > eyes - 0.3) low = Math.min(low, h); }
    if (!this.grid) for (const r of this.rooms) if (this.within(r, x, z, eyes)) low = Math.min(low, r.high);
    return low;
  }

  within(r, x, z, eyes) { return r.high > eyes - 0.3 && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1; }

  headroomAt(x, z) { return Math.min(this.ceilingAt(x, z), this.climb ? this.houses.top + 3 : this.groundAt(x, z) + 7); }

  covered(x, z) { return this.ceilingAt(x, z) < Infinity || this.rooms.some((r) => this.within(r, x, z, this.eyes())); }

  above(t) { return this.eyes() < (t.low ?? -Infinity) || this.eyes() - t.top > (t === this.on ? 0.25 : 0.5); }

  // Alt som er høyere enn du kan stige, er en vegg fra den siden. Ovenfra kan du gå ut over kanten.
  edge(vertical, x, y) {
    const a = vertical ? this.floorAt(x - 1, y) : this.floorAt(x, y - 1);
    const b = this.floorAt(x, y);
    if (!a && !b) return 0;
    if (!a || !b || this.shut.has(`${vertical ? 'v' : 'h'} ${x} ${y}`)) return 3;
    if (!this.pieces.length || this.grid) return 0;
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
