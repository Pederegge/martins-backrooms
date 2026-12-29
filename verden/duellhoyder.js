// To nivåer på banene i Gun Ape PvP. Et loft er et dekk man kan gå både oppå og under, med ramper opp til det.
// Alt som skal vite hvor høyt gulvet er, sier hvor det selv er. Derfor kan en ape gå på loftet mens en annen løper under.
import { CELL, HEIGHT, cellIndex } from './bane.js';
import { Furniture } from './moebler.js';

export const LOFT = 1.7;     // så høyt over gulvet er et loft. Under er det plass til å gå rak
export const THICK = 0.2;    // og så tykt er det
export const RAIL = 0.42;    // rekkverket. Man kan gjemme seg bak det, skyte over det og hoppe over det
const LONG = 2;              // en rampe er så mange ruter lang
const STEP = 0.3;            // er føttene så lite under loftet, står du på det
export const OVER = 0.36;           // lavere ting enn dette går man rett over
const BODY = 1.0;            // så høy er en ape
const EDGE = 0.16;
const THIN = 0.2;
const CRAWL = 1.2;           // er det lavere enn dette fra bakken til loftet, er det tett under. Ellers gikk hodet opp gjennom gulvet
const ROOF = 1.05;           // så langt over der rommene slutter kan hodet være. Det er plass til et ordentlig hopp på et loft, og veggene går høyere enn dette
const WAYS = { n: [0, -1], ø: [1, 0], s: [0, 1], v: [-1, 0] };

// Møblene, kassene og rekkverket, med hensyn til hvilket nivå du er på. lift er undersiden av det som henger i lufta.
export class Levels extends Furniture {
  constructor(boxes, bane) { super(boxes); this.bane = bane; }

  // Det som er tynnere enn THIN, løp man tvers gjennom når spillet hakker: et skritt er opptil 0,36 meter.
  add(boxes) { super.add(boxes.map((b) => ({ ...b, wide: Math.max(THIN, b.wide), deep: Math.max(THIN, b.deep) }))); }

  // Er dette i veien for en som står i høyden y?
  static bars(b, y) { return b.high > y + (b.rail ? 0.15 : OVER) && (b.lift ?? -Infinity) < y + BODY; }

  touches(x, y, z, room = 0.05) { return this.around(x, z).some((b) => y < b.high + room && y > (b.lift ?? -Infinity) - room && Furniture.distance(b, x, z) < room); }

  stands(x, y, z, room) { return this.around(x, z).some((b) => Levels.bars(b, y) && Furniture.distance(b, x, z) < room); }

  // Går det an å gå rett fra a til b? low og top er det laveste og høyeste gulvet på veien.
  passes(ax, az, bx, bz, room, low, top) {
    return !this.boxes.some((b) => {
      const reach = Math.hypot(bx - ax, bz - az) / 2 + b.far + room;
      if (Math.hypot((ax + bx) / 2 - b.x, (az + bz) / 2 - b.z) > reach || b.high <= low + (b.rail ? 0.15 : OVER) || (b.lift ?? -Infinity) >= top + BODY) return false;
      const [now, then] = [Furniture.distance(b, ax, az), Furniture.distance(b, bx, bz)];
      return Furniture.crosses(b, ax, az, bx, bz, now < room && then > now ? 0 : room);
    });
  }

  push(x, z, reach) {
    const { bane } = this;
    const [level, eyes] = [bane.groundAt(x, z), bane.eyes()];
    const feet = Math.max(level, eyes - 0.75);
    const near = this.around(x, z);
    const list = near.filter((b) => (b.rail ? b.high > feet + 0.1 : b.high > level + OVER) && (b.lift ?? -Infinity) < eyes + 0.1);
    if (!list.length) return { x, z };
    // Resten er som ellers, bare med færre ting i veien.
    this.around = () => list;
    const out = super.push(x, z, reach, -Infinity);
    delete this.around;
    return out;
  }
}

// Gjør beskrivelsen av loftene om til gulv, rekkverk og stolper. base(x, z) er gulvet uten dem.
export function lofts(list, base, walled = () => false) {
  const made = list.map(({ rects, ramps, high = LOFT, level, open = [] }) => {
    const cells = new Set(rects.flatMap(([x, y, w, h]) => Array.from({ length: w * h }, (_, i) => cellIndex(x + i % w, y + Math.floor(i / w)))));
    const spots = [...cells].map((i) => base((i % 32 + 0.5) * CELL, (Math.floor(i / 32) + 0.5) * CELL));
    const top = level ?? Math.max(...spots) + high;
    return {
      cells, rects, high: top, open,
      ramps: ramps.map(([x, y, way]) => {
        const [dx, dy] = WAYS[way];
        const foot = [(x + 0.5 - dx * 0.5) * CELL, (y + 0.5 - dy * 0.5) * CELL];
        return { x, y, way, dx, dy, foot: base(...foot), high: top, x0: Math.min(x, x + dx * (LONG - 1)), y0: Math.min(y, y + dy * (LONG - 1)), w: dx ? LONG : 1, h: dy ? LONG : 1 };
      }),
    };
  });
  const over = (l, x, z) => l.cells.has(cellIndex(Math.floor(x / CELL), Math.floor(z / CELL)));
  const climb = (r, x, z) => {
    const [cx, cy] = [x / CELL, z / CELL];
    if (cx < r.x0 || cx > r.x0 + r.w || cy < r.y0 || cy > r.y0 + r.h) return -Infinity;
    const along = r.dx ? (r.dx > 0 ? cx - r.x0 : r.x0 + r.w - cx) : r.dy > 0 ? cy - r.y0 : r.y0 + r.h - cy;
    return r.foot + (r.high - r.foot) * along / LONG;
  };
  const solid = (x, z) => made.reduce((top, l) => l.ramps.reduce((t, r) => Math.max(t, climb(r, x, z)), top), base(x, z));
  return {
    list: made,
    at: (x, z) => made.find((l) => over(l, x, z)) ?? null,
    solid,
    // Gulvet for en som har føttene i høyden from.
    floor(x, z, from) {
      let low = solid(x, z);
      for (const l of made) if (from > l.high - STEP && over(l, x, z)) low = Math.max(low, l.high);
      return low;
    },
    // Undersiden av loftet over deg.
    roof(x, z, from) {
      let top = Infinity;
      for (const l of made) if (from <= l.high - STEP && over(l, x, z)) top = Math.min(top, l.high - THICK);
      return top;
    },
    // Er det et gulv mellom disse to punktene?
    between(a, b) {
      return made.some((l) => {
        if ((a.y > l.high) === (b.y > l.high)) return false;
        const t = (l.high - a.y) / (b.y - a.y);
        return over(l, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
      });
    },
    ...sides(made, base, walled),
  };
}

// Rekkverket, stolpene under og bakveggen på rampene.
function sides(made, base, walled) {
  const [fences, posts, cells, rims] = [[], [], new Set(), []];
  for (const l of made) {
    const has = (x, y) => l.cells.has(cellIndex(x, y));
    const ramp = (x, y) => l.ramps.some((r) => x >= r.x0 && x < r.x0 + r.w && y >= r.y0 && y < r.y0 + r.h);
    const top = (x, y) => l.ramps.some((r) => x === r.x + r.dx * (LONG - 1) && y === r.y + r.dy * (LONG - 1));
    const gap = (x, y) => l.open.some(([a, b]) => a === x && b === y);
    const corners = new Set();
    for (const i of l.cells) {
      const [x, y] = [i % 32, Math.floor(i / 32)];
      for (const [dx, dy] of Object.values(WAYS)) {
        const [i2, j2] = [x + dx, y + dy];
        if (has(i2, j2) || walled(x, y, dx, dy)) continue;
        const [mx, mz] = [(x + 0.5 + dx / 2) * CELL, (y + 0.5 + dy / 2) * CELL];
        if (top(i2, j2)) {
          // Her kommer rampen opp. Fra undersiden er det en vegg.
          fences.push({ x: mx, z: mz, turn: 0, wide: dx ? EDGE : CELL, deep: dy ? EDGE : CELL, low: base(mx, mz) - 0.1, high: l.high - 0.24, back: true });
          continue;
        }
        const meets = base(mx + dx * 0.1, mz + dy * 0.1) > l.high - 0.35; // bakken utenfor er like høy, så der går man rett ut
        if (!meets && !gap(i2, j2)) fences.push({ x: mx, z: mz, turn: 0, wide: dx ? EDGE : CELL + EDGE, deep: dy ? EDGE : CELL + EDGE, low: l.high - THICK - 0.04, lift: l.high - THICK - 0.04, high: l.high + RAIL, rail: true, hold: true });
        if (!meets && !gap(i2, j2)) rims.push({ x: mx + dx * EDGE / 2, y: l.high + (RAIL - THICK) / 2, z: mz + dy * EDGE / 2, a: Math.atan2(dx, dy) });
        for (const s of [-0.5, 0.5]) corners.add(`${x + 0.5 + dx / 2 + dy * s},${y + 0.5 + dy / 2 + dx * s}`);
      }
    }
    // Der bakken stiger opp mot loftet, er det kledd igjen under.
    for (const i of l.cells) for (let n = 0; n < 16; n++) {
      const [x, z] = [(i % 32 + (n % 4 + 0.5) / 4) * CELL, (Math.floor(i / 32) + (Math.floor(n / 4) + 0.5) / 4) * CELL];
      const low = base(x, z);
      if (low > l.high - CRAWL && low < l.high - 0.35) fences.push({ x, z, turn: 0, wide: CELL / 4, deep: CELL / 4, low: low - 0.4, high: l.high - 0.24, back: true });
    }
    // En stolpe i annethvert hjørne holder, og aldri der noen skal gå opp eller inn.
    for (const c of corners) {
      const [cx, cy] = c.split(',').map(Number);
      const [x, z] = [cx * CELL, cy * CELL];
      if ((cx + cy) % 2 || base(x, z) > l.high - 0.9 || [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([a, b]) => ramp(cx + a, cy + b))) continue;
      posts.push({ x, z, turn: 0, wide: 0.22, deep: 0.22, low: base(x, z) - 0.2, high: l.high - THICK });
    }
    for (const r of l.ramps) {
      for (let i = 0; i < r.w; i++) for (let j = 0; j < r.h; j++) cells.add(cellIndex(r.x0 + i, r.y0 + j));
      for (let n = 0; n < LONG * 2; n++) for (const s of [-0.5, 0.5]) {
        const along = (n + 0.5) / 2;
        const [cx, cy] = [r.x + 0.5 + r.dx * (along - 0.5) + r.dy * s, r.y + 0.5 + r.dy * (along - 0.5) + r.dx * s];
        const mid = r.foot + (r.high - r.foot) * along / LONG;
        const [x, z] = [cx * CELL, cy * CELL];
        fences.push({ x, z, turn: 0, wide: r.dx ? CELL / 2 : EDGE, deep: r.dy ? CELL / 2 : EDGE, low: Math.min(r.foot, base(x, z)) - 0.15, high: mid + RAIL, rail: true });
      }
    }
  }
  return { fences, posts, ramped: cells, rims };
}

// Setter de to nivåene inn i banen. Fra nå av spør groundAt om hvor øynene dine er.
export function raise(bane, up, { land, solid, ship }) {
  bane.lofts = up;
  bane.eyes = () => 0;
  const feet = () => bane.eyes() - 0.45;
  bane.floorFor = (x, z, from) => (bane.raised ? up.floor(x, z, from) : solid(x, z));
  // For det som flyr. from er høyden det kom fra.
  bane.floorUnder = (x, z, from) => bane.floorFor(x, z, from - 0.2);
  bane.groundAt = (x, z) => bane.floorFor(x, z, feet());
  const [ceiling, headroom] = [bane.ceilingAt.bind(bane), bane.headroomAt.bind(bane)];
  bane.roofOver = (x, z, from) => Math.min(up.roof(x, z, from - 0.2), ship ? HEIGHT + 0.3 : land ? headroom(x, z) : Infinity, up.floor(x, z, from - 0.2) + (bane.outdoorsAt(Math.floor(x / CELL), Math.floor(z / CELL)) ? 8 : 4));
  bane.ceilingAt = (x, z) => Math.min(ceiling(x, z), up.roof(x, z, feet()));
  bane.headroomAt = (x, z) => {
    const inside = !land && !bane.outdoorsAt(Math.floor(x / CELL), Math.floor(z / CELL));
    // Taket måles fra gulvet i huset. Husene på bakkene ligger høyere enn 0, og målt derfra ble du dyttet ned under gulvet i døra.
    return Math.min(up.roof(x, z, feet()), headroom(x, z), inside ? solid(x, z) + HEIGHT + ROOF : Infinity);
  };
  bane.rims = up.rims; // der henger de gule håndavtrykkene
  // Kanten av et loft går det an å ta tak i, så man kan klatre rett opp.
  bane.holdAt = (x, y, z, hung = false) => {
    const reach = hung ? 0.34 : 0.17;
    for (const b of bane.furniture.around(x, z)) if (b.rail && b.lift !== undefined && y > b.lift - reach && y < b.high + reach && Furniture.distance(b, x, z) < reach) return b;
    return null;
  };
}
