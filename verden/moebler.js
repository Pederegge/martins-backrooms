// Møblene som står fast på et kart. De stopper spilleren og monstrene, og man kan gjemme seg bak dem.
import { CELL, SIZE, cellIndex } from './bane.js';

const LOW = 0.7;    // et møbel må være så høyt for å skjule deg
const COVER = 1.3;  // og du må være så nær det, i meter
const FINE = 0.3;   // så tett ligger punktene når noe skal rundt et møbel, i meter
const NEARBY = 3.8; // og så langt unna leter det
const WIDE = 512;   // flere punkter enn det er bortover et kart
const AROUND = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export class Furniture {
  // boxes er { x, z, turn, wide, deep, high }: midten, retningen og målene i meter. open stopper kroppen, men ikke hendene.
  // slim er en søyle eller en stolpe. Den stopper deg, men sperrer ikke veien fra rute til rute for dem som jager.
  constructor(boxes) {
    this.boxes = [];
    this.add(boxes);
  }

  add(boxes) {
    this.boxes.push(...boxes.map((b) => ({ ...b, cos: Math.cos(b.turn), sin: Math.sin(b.turn), far: Math.hypot(b.wide, b.deep) / 2 })));
    this.near = new Map();
    this.full = this.steps = undefined;
  }

  // Tar bort et møbel som er lagt til med add.
  remove(box) {
    const left = this.boxes.filter((b) => b.x !== box.x || b.z !== box.z);
    this.boxes = [];
    this.add(left);
  }

  // Bare møblene rundt ruta er verdt å se på.
  around(x, z) {
    const key = cellIndex(Math.floor(x / CELL), Math.floor(z / CELL));
    let list = this.near.get(key);
    if (!list) {
      const [cx, cz] = [(Math.floor(x / CELL) + 0.5) * CELL, (Math.floor(z / CELL) + 0.5) * CELL];
      list = this.boxes.filter((b) => Math.hypot(b.x - cx, b.z - cz) < b.far + CELL * Math.SQRT1_2 + COVER + 0.6);
      this.near.set(key, list);
    }
    return list;
  }

  // Punktet sett fra midten av boksen, langs sidene på den.
  static inside(b, x, z) { return [(x - b.x) * b.cos - (z - b.z) * b.sin, (x - b.x) * b.sin + (z - b.z) * b.cos]; }

  static distance(b, x, z) {
    const [u, v] = Furniture.inside(b, x, z);
    return Math.hypot(Math.max(0, Math.abs(u) - b.wide / 2), Math.max(0, Math.abs(v) - b.deep / 2));
  }

  touches(x, y, z, room = 0.05) { return this.around(x, z).some((b) => !b.open && y < b.high + room && Furniture.distance(b, x, z) < room); }

  // Skyver et punkt ut, så det blir reach meter fra alle møblene som er høyere enn over.
  push(x, z, reach, over = 0) {
    if (this.soft) return { x, z }; // du sto fast i jakten på Kiki, se jaktkiki.js
    for (const b of this.around(x, z)) {
      if (b.high <= over) continue;
      const [u, v] = Furniture.inside(b, x, z);
      const [w, d] = [b.wide / 2, b.deep / 2];
      const [ou, ov] = [u - Math.min(w, Math.max(-w, u)), v - Math.min(d, Math.max(-d, v))];
      const away = Math.hypot(ou, ov);
      if (away >= reach) continue;
      let [nu, nv] = [u, v];
      if (away > 1e-6) { nu += ou / away * (reach - away); nv += ov / away * (reach - away); }
      else if (w - Math.abs(u) < d - Math.abs(v)) nu = Math.sign(u || 1) * (w + reach); // inne i møbelet: ut den korteste veien
      else nv = Math.sign(v || 1) * (d + reach);
      x = b.x + nu * b.cos + nv * b.sin;
      z = b.z - nu * b.sin + nv * b.cos;
    }
    return { x, z };
  }

  // Går streken fra a til b gjennom en boks som er room større på alle kanter?
  static crosses(b, ax, az, bx, bz, room = 0) {
    const [p, q] = [Furniture.inside(b, ax, az), Furniture.inside(b, bx, bz)];
    let [from, to] = [0, 1];
    for (const [i, half] of [[0, b.wide / 2 + room], [1, b.deep / 2 + room]]) {
      const d = q[i] - p[i];
      if (Math.abs(d) < 1e-9) { if (Math.abs(p[i]) >= half) return false; continue; }
      const [one, two] = [(-half - p[i]) / d, (half - p[i]) / d];
      from = Math.max(from, Math.min(one, two));
      to = Math.min(to, Math.max(one, two));
    }
    return from < to;
  }

  // Er det plass til en kropp hele veien? Står den alt for nær et møbel, får den lov til å gå bort fra det.
  clear(ax, az, bx, bz, room) {
    return !this.boxes.some((b) => {
      if (b.slim) return false;
      const reach = Math.hypot(bx - ax, bz - az) / 2 + b.far + room;
      if (Math.hypot((ax + bx) / 2 - b.x, (az + bz) / 2 - b.z) > reach) return false;
      const [now, then] = [Furniture.distance(b, ax, az), Furniture.distance(b, bx, bz)];
      if (now < room && then > now) return Furniture.crosses(b, ax, az, bx, bz);
      return Furniture.crosses(b, ax, az, bx, bz, room);
    });
  }

  // Kan man gå herfra og ett punkt bortover? Svaret er alltid det samme, så det huskes.
  step(bane, i, j, side, room) {
    this.steps ??= new Map();
    const key = (j * WIDE + i) * 4 + side;
    let ok = this.steps.get(key);
    if (ok === undefined) {
      const [x, z] = [(i + AROUND[side][0]) * FINE, (j + AROUND[side][1]) * FINE];
      const cell = [Math.floor(x / CELL), Math.floor(z / CELL)];
      ok = bane.isInside(x, z) && !bane.holeAt(...cell) && !this.around(x, z).some((b) => Furniture.distance(b, x, z) < room)
        && !bane.wallsBetween(i * FINE, j * FINE, x, z);
      this.steps.set(key, ok);
    }
    return ok;
  }

  // Står man alt tett inntil et møbel, går det an å gå dit det er bedre plass. Ellers finnes det ingen vei ut derfra.
  eases(bane, i, j, ni, nj, room) {
    const [x, z] = [ni * FINE, nj * FINE];
    const tight = (a, b) => Math.min(room, ...this.around(a, b).map((o) => Furniture.distance(o, a, b)));
    const now = tight(i * FINE, j * FINE);
    return now < room && tight(x, z) > now && bane.isInside(x, z) && !bane.holeAt(Math.floor(x / CELL), Math.floor(z / CELL)) && !bane.wallsBetween(i * FINE, j * FINE, x, z);
  }

  // Veien rundt et møbel det siste stykket fram til noen, i små skritt. Svarer med neste sted å gå, eller null. close er så nær det må.
  way(bane, from, to, close, room) {
    if (Math.hypot(to.x - from.x, to.z - from.z) > NEARBY) return null;
    const [si, sj] = [Math.round(from.x / FINE), Math.round(from.z / FINE)];
    const came = new Map([[sj * WIDE + si, null]]);
    const queue = [[si, sj]];
    for (const [i, j] of queue) {
      const [x, z] = [i * FINE, j * FINE];
      if (Math.hypot(to.x - x, to.z - z) < close && !bane.wallsBetween(x, z, to.x, to.z)) {
        // Så langt fram langs veien som det går an å gå rett.
        let at = [i, j];
        for (let back = at; back; back = came.get(back[1] * WIDE + back[0])) {
          at = back;
          if (this.clear(from.x, from.z, at[0] * FINE, at[1] * FINE, room - 0.02) && !bane.wallsBetween(from.x, from.z, at[0] * FINE, at[1] * FINE)) break;
          if (came.get(at[1] * WIDE + at[0])?.join() === `${si},${sj}`) break;
        }
        return { x: at[0] * FINE, z: at[1] * FINE };
      }
      for (let side = 0; side < 4; side++) {
        const [ni, nj] = [i + AROUND[side][0], j + AROUND[side][1]];
        const key = nj * WIDE + ni;
        if (came.has(key) || Math.hypot(ni * FINE - from.x, nj * FINE - from.z) > NEARBY || !(this.step(bane, i, j, side, room) || this.eases(bane, i, j, ni, nj, room))
          || bane.sheltered(Math.floor((ni * FINE) / CELL), Math.floor((nj * FINE) / CELL))) continue;
        came.set(key, [i, j]);
        queue.push([ni, nj]);
      }
    }
    return null;
  }

  // Skjuler et møbel deg for den som står i (x, z)? Bare når du er tett bak det.
  hides(x, z, you) {
    return this.around(you.x, you.z).some((b) => b.high >= LOW && !b.slim && Furniture.distance(b, you.x, you.z) < COVER && Furniture.crosses(b, x, z, you.x, you.z));
  }

  // Rutene der det ikke er plass til et monster midt i.
  crowded(room) {
    this.full ??= new Map();
    if (!this.full.has(room)) {
      const cells = new Set();
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (this.around((x + 0.5) * CELL, (y + 0.5) * CELL).some((b) => !b.slim && Furniture.distance(b, (x + 0.5) * CELL, (y + 0.5) * CELL) < room)) cells.add(cellIndex(x, y));
      this.full.set(room, cells);
    }
    return this.full.get(room);
  }
}
