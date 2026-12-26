// Møblene som står fast på et kart. De stopper spilleren og monstrene, og man kan gjemme seg bak dem.
import { CELL, SIZE, cellIndex } from './bane.js';

const LOW = 0.7;    // et møbel må være så høyt for å skjule deg
const COVER = 1.3;  // og du må være så nær det, i meter

export class Furniture {
  // boxes er { x, z, turn, wide, deep, high }: midten, retningen og målene i meter.
  constructor(boxes) {
    this.boxes = boxes.map((b) => ({ ...b, cos: Math.cos(b.turn), sin: Math.sin(b.turn), far: Math.hypot(b.wide, b.deep) / 2 }));
    this.near = new Map();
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

  touches(x, y, z, room = 0.05) { return this.around(x, z).some((b) => y < b.high + room && Furniture.distance(b, x, z) < room); }

  // Skyver et punkt ut, så det blir reach meter fra alle møblene.
  push(x, z, reach) {
    for (const b of this.around(x, z)) {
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
      const reach = Math.hypot(bx - ax, bz - az) / 2 + b.far + room;
      if (Math.hypot((ax + bx) / 2 - b.x, (az + bz) / 2 - b.z) > reach) return false;
      const [now, then] = [Furniture.distance(b, ax, az), Furniture.distance(b, bx, bz)];
      if (now < room && then > now) return Furniture.crosses(b, ax, az, bx, bz);
      return Furniture.crosses(b, ax, az, bx, bz, room);
    });
  }

  // Skjuler et møbel deg for den som står i (x, z)? Bare når du er tett bak det.
  hides(x, z, you) {
    return this.around(you.x, you.z).some((b) => b.high >= LOW && Furniture.distance(b, you.x, you.z) < COVER && Furniture.crosses(b, x, z, you.x, you.z));
  }

  // Rutene der det ikke er plass til et monster midt i.
  crowded(room) {
    this.full ??= new Map();
    if (!this.full.has(room)) {
      const cells = new Set();
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (this.around((x + 0.5) * CELL, (y + 0.5) * CELL).some((b) => Furniture.distance(b, (x + 0.5) * CELL, (y + 0.5) * CELL) < room)) cells.add(cellIndex(x, y));
      this.full.set(room, cells);
    }
    return this.full.get(room);
  }
}
