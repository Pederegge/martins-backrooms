// Inne i husene på gresset: karmer rundt vinduene, bjelker i taket, en ramme rundt lampa, hyller og bilder på veggene, og et teppe.
// Alt samles med Parts, så et hus koster bare et par tegnekall. Møblene på gulvet står i stueting.js.
import { CELL, HEIGHT, HOUSE } from './bane.js';
import { pipes } from './stueting.js';

const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const FACE = 0.1;                              // så langt inne i rommet begynner veggen
const [WHITE, WOOD, , DARK] = [0, 1, 2, 3];    // stripene i hus-list.webp
const TRIM = `trim${HOUSE}`;

class Room {
  constructor(parts, bane, t, number) {
    Object.assign(this, { parts, bane, t, number });
    this.low = bane.groundAt((t.x + t.w / 2) * CELL, (t.y + t.h / 2) * CELL);
    for (const wall of this.walls()) this.dress(wall);
    this.beams();
    for (const lamp of bane.things) if (lamp.type === 'lampe' && this.has(lamp.x, lamp.y)) this.shade(lamp);
    this.rug();
    for (const { x, z, from, to } of pipes(bane)) if (this.has(Math.floor(x / CELL), Math.floor(z / CELL))) this.box(x - 0.055, from, z - 0.055, x + 0.055, to, z + 0.055, DARK, { skip: 'tb', shade: 0.7 });
  }

  has(x, y) { const { t } = this; return x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h; }

  // En kloss mellom to hjørner. strip er hva den er laget av, og skip er sidene ingen ser.
  box(x0, y0, z0, x1, y1, z1, strip, { shade = 1, skip = '' } = {}) {
    const part = this.parts.get(TRIM, this.t.x, this.t.y);
    const [cx, cy, cz] = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    const sides = {
      s: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]], n: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]],
      e: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]], w: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]],
      t: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]], b: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]],
    };
    const from = roll(cx * 3.1 + cy * 1.7 + cz * 2.3);
    for (const [name, [a, b, c, d, n]] of Object.entries(sides)) {
      if (skip.includes(name)) continue;
      const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const high = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]);
      const uv = [[0, 0], [long, 0], [long, high], [0, high]].map(([u, v]) => { const [across, along] = long > high ? [v, u] : [u, v]; return [(strip + 0.06 + 0.88 * Math.min(1, across / 1.1)) / 4, from + along / 2.2]; });
      const ids = [a, b, c, d].map((p, i) => {
        // Lyset måles i hver ende, så lange bjelker blir mørkere bort fra lampa.
        const l = this.parts.light.at(p[0] + n[0] * 0.2, Math.min(p[1] + n[1] * 0.2, HEIGHT - 0.2) + this.low, p[2] + n[2] * 0.2, ...n);
        return this.parts.point(part, [p[0], p[1] + this.low, p[2]], uv[i], l, shade * (name === 'b' ? 0.8 : 1));
      });
      part.index.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
    }
  }

  // Veggene i rommet. put(u, o) gir stedet u bortover veggen og o meter ut i rommet. solid sier hvilke ruter som har vegg og ikke dør.
  walls() {
    const { t, bane } = this;
    const [x0, z0, x1, z1] = [t.x * CELL, t.y * CELL, (t.x + t.w) * CELL, (t.y + t.h) * CELL];
    const cells = (n, edge) => Array.from({ length: n }, (_, i) => edge(i) === 1);
    return [
      { back: 'n', solid: cells(t.w, (i) => bane.edge(false, t.x + i, t.y)), put: (u, o) => [x0 + u, z0 + FACE + o] },
      { back: 's', solid: cells(t.w, (i) => bane.edge(false, t.x + i, t.y + t.h)), put: (u, o) => [x0 + u, z1 - FACE - o] },
      { back: 'w', solid: cells(t.h, (i) => bane.edge(true, t.x, t.y + i)), put: (u, o) => [x0 + FACE + o, z0 + u] },
      { back: 'e', solid: cells(t.h, (i) => bane.edge(true, t.x + t.w, t.y + i)), put: (u, o) => [x1 - FACE - o, z0 + u] },
    ];
  }

  // Går det ut i det fri gjennom denne veggen?
  leaves(back, i) {
    const { t } = this;
    const [x, y] = { n: [t.x + i, t.y - 1], s: [t.x + i, t.y + t.h], w: [t.x - 1, t.y + i], e: [t.x + t.w, t.y + i] }[back];
    return this.bane.outdoorsAt(x, y);
  }

  dress({ back, solid, put }) {
    const on = (u0, y0, u1, y1, o0, o1, strip, more = {}) => {
      const [a, b] = [put(u0, o0), put(u1, o1)];
      this.box(Math.min(a[0], b[0]), y0, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y1, Math.max(a[1], b[1]), strip, { skip: back, ...more });
    };
    solid.forEach((is, i) => {
      if (!is) {
        if (this.leaves(back, i)) on(i * CELL, 2.12, (i + 1) * CELL, HEIGHT, -0.05, 0.02, WOOD, { skip: `${back}t` }); // over døra
        return;
      }
      const u = (i + 0.5) * CELL;
      // Karmen dekker den malte kanten rundt ruta, se HOUSE i surface() i flater.js.
      for (const s of [-1, 1]) on(u + s * 0.445 - 0.055, 0.9, u + s * 0.445 + 0.055, 2.02, 0, 0.06, WHITE);
      on(u - 0.53, 1.95, u + 0.53, 2.07, 0, 0.08, WHITE);
      on(u - 0.56, 0.9, u + 0.56, 0.955, 0, 0.15, WHITE);
      on(u - 0.47, 0.8, u + 0.47, 0.9, 0, 0.035, WHITE);
      on(u - 0.02, 0.955, u + 0.02, 1.95, 0, 0.03, WHITE, { skip: `${back}tb` });
      on(u - 0.39, 1.44, u + 0.39, 1.48, 0, 0.035, WHITE);
      on(i * CELL + (i ? 0 : FACE), 0, (i + 1) * CELL - (i < solid.length - 1 ? 0 : FACE), 0.13, 0, 0.025, DARK, { skip: `${back}b` });
      // Mellom to vinduer er det plass til en hylle eller et bilde.
      if (!solid[i + 1]) return;
      const at = (i + 1) * CELL;
      const luck = roll(this.number * 7.7 + at * 3.3 + back.charCodeAt(0));
      if (luck < 0.45) this.shelf(on, at, luck * 97);
      else if (luck < 0.8) {
        const [w, h, y] = [0.17 + 0.07 * roll(luck * 31), 0.15 + 0.08 * roll(luck * 57), 1.55];
        on(at - w - 0.03, y - h - 0.03, at + w + 0.03, y + h + 0.03, 0, 0.025, luck < 0.6 ? DARK : WOOD);
        on(at - w, y - h, at + w, y + h, 0.02, 0.03, WHITE, { shade: 0.6 });
        on(at - w * 0.55, y - h * 0.6, at + w * 0.55, y + h * 0.35, 0.025, 0.034, WOOD, { shade: 0.9 });
      }
    });
  }

  // En hylle med bøker og krukker.
  shelf(on, at, seed) {
    for (const [n, y] of [1.25, 1.62].entries()) {
      on(at - 0.4, y, at + 0.4, y + 0.03, 0, 0.2, WOOD);
      let u = at - 0.35 + 0.1 * roll(seed + n);
      for (let k = 0; u < at + 0.3; k++) {
        const r = roll(seed + n * 9.1 + k * 3.7);
        const wide = 0.03 + 0.035 * r;
        if (r > 0.18) on(u, y + 0.03, u + wide, y + 0.17 + 0.1 * roll(r * 71), 0.01, 0.13 + 0.03 * r, [DARK, WOOD, WHITE][k % 3], { shade: 0.55 + 0.4 * r });
        u += wide + (r > 0.75 ? 0.09 : 0.004);
      }
    }
    for (const s of [-1, 1]) on(at + s * 0.34 - 0.015, 1.12, at + s * 0.34 + 0.015, 1.25, 0, 0.13, DARK);
  }

  // Bjelkene ligger på tvers der rutene møtes, så de går klar av lampene.
  beams() {
    const { t } = this;
    const [x0, z0, x1, z1] = [t.x * CELL + FACE, t.y * CELL + FACE, (t.x + t.w) * CELL - FACE, (t.y + t.h) * CELL - FACE];
    const [top, low] = [HEIGHT, HEIGHT - 0.17];
    if (t.w >= t.h) for (let i = 1; i < t.w; i++) this.box((t.x + i) * CELL - 0.075, low, z0, (t.x + i) * CELL + 0.075, top, z1, WOOD, { skip: 'tns', shade: 0.8 });
    else for (let i = 1; i < t.h; i++) this.box(x0, low, (t.y + i) * CELL - 0.075, x1, top, (t.y + i) * CELL + 0.075, WOOD, { skip: 'tew', shade: 0.8 });
  }

  // Lampa sitter i en kasse av tre.
  shade(lamp) {
    const [x, z] = [(lamp.x + 0.5) * CELL, (lamp.y + 0.5) * CELL];
    const [low, w] = [HEIGHT - 0.09, 0.05];
    this.box(x - 0.5 - w, low, z - 0.5 - w, x + 0.5 + w, HEIGHT, z - 0.5, WOOD, { skip: 't' });
    this.box(x - 0.5 - w, low, z, x + 0.5 + w, HEIGHT, z + w, WOOD, { skip: 't' });
    for (const s of [-1, 1]) this.box(x + s * (0.5 + w / 2) - w / 2, low, z - 0.5, x + s * (0.5 + w / 2) + w / 2, HEIGHT, z, WOOD, { skip: 'tns' });
    this.box(x - 0.015, HEIGHT - 0.05, z - 0.5, x + 0.015, HEIGHT - 0.02, z, DARK, { skip: 'tns' });
  }

  // Et slitt teppe midt på gulvet, der lappen ligger.
  rug() {
    const { t, parts } = this;
    const [x, z] = [(t.x + t.w / 2) * CELL, (t.y + t.h / 2) * CELL];
    const long = t.w >= t.h;
    const [w, d] = [Math.min(1.5, t.w * 0.55), Math.min(1.5, t.h * 0.55)].map((v, i) => ((i === 0) === long ? v : v * 0.72));
    const part = parts.get('teppe', t.x, t.y);
    const steps = [0, 0.09, 0.5, 0.91, 1];
    parts.base = this.low;
    parts.sheet(part, steps.map((s) => -w + 2 * w * s), steps.map((s) => -d + 2 * d * s), true, (u, v) => [x + u, 0.012, z + v], (u, v) => [u / 1.2, v / 1.2],
      (u, v) => [x + u, 0, z + v], [0, 1, 0], (u, v) => (Math.abs(u) > w * 0.99 || Math.abs(v) > d * 0.99 ? 0.35 : Math.abs(u) > w * 0.8 || Math.abs(v) > d * 0.8 ? 1 : 0.7));
  }
}

export function furnish(parts, bane) {
  const base = parts.base;
  bane.things.filter((t) => t.type === 'hus' && bane.floorAt(t.x, t.y) === HOUSE).forEach((t, i) => new Room(parts, bane, t, i));
  parts.base = base;
}
