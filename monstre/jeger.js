// Bestemmer hva monsteret gjør: lusker, oppdager deg, jager, mister deg av syne og leter.
import { CELL, POOL, SIZE, cellIndex } from '../verden/bane.js';

// Tallene som avgjør hvor farlig monsteret er. Du går 2,0 og løper 3,6 meter i sekundet.
export const CHOICES = {
  walk: 1.2,        // fart når det lusker
  chase: 2.8,       // fart når det jager
  sight: 14,        // hvor langt det ser, i meter
  hearing: 5,       // løper du så nær, hører det deg gjennom veggen
  memory: 5,        // sekunder det leter etter at det mistet deg av syne
  reach: 0.9,       // så nær må det være for å ta deg
  calm: 8,          // sekunder fred når du begynner, og etter at det har tatt deg
  secretWalls: false, // kan det gå gjennom hemmelige vegger?
};

const WIDTH = 0.42;
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]];

export class Hunter {
  constructor(bane, choices = CHOICES) {
    this.bane = bane;
    this.choices = choices;
    this.fires = new Set(bane.things.filter((t) => t.type === 'ild').map((t) => cellIndex(t.x, t.y)));
    this.x = this.z = this.y = this.turn = this.speed = 0;
    this.state = 'borte';
  }

  open(vertical, x, y) {
    const e = this.bane.edge(vertical, x, y);
    return e === 0 || (e === 2 && this.choices.secretWalls);
  }

  // Hvor mange ruter er det å gå herfra til alle andre ruter?
  distances(x, y) {
    const out = new Int16Array(SIZE * SIZE).fill(-1);
    if (!this.bane.floorAt(x, y)) return out;
    const queue = [[x, y]];
    out[cellIndex(x, y)] = 0;
    for (let i = 0; i < queue.length; i++) {
      const [cx, cy] = queue[i];
      for (const [dx, dy] of SIDES) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (!this.bane.floorAt(nx, ny) || out[cellIndex(nx, ny)] >= 0 || this.fires.has(cellIndex(nx, ny))) continue;
        if (!(dx ? this.open(true, Math.max(cx, nx), cy) : this.open(false, cx, Math.max(cy, ny)))) continue;
        out[cellIndex(nx, ny)] = out[cellIndex(cx, cy)] + 1;
        queue.push([nx, ny]);
      }
    }
    return out;
  }

  // Setter monsteret langt unna spilleren, helst der det ikke synes. Svarer nei hvis rommet er for lite.
  hide(px, pz) {
    const from = this.distances(Math.floor(px / CELL), Math.floor(pz / CELL));
    const far = Math.max(...from);
    this.state = 'borte';
    if (far < 3) return false;
    let places = [...from.keys()].filter((i) => from[i] >= Math.max(3, far * 0.6));
    const unseen = places.filter((i) => this.bane.wallsBetween(((i % SIZE) + 0.5) * CELL, (Math.floor(i / SIZE) + 0.5) * CELL, px, pz));
    if (unseen.length) places = unseen;
    const spot = places[Math.floor(Math.random() * places.length)];
    this.x = ((spot % SIZE) + 0.5) * CELL;
    this.z = (Math.floor(spot / SIZE) + 0.5) * CELL;
    this.wait = this.choices.calm;
    this.state = 'lusker';
    this.goal = null;
    this.speed = 0;
    this.lost = 0;
    return true;
  }

  // Er det plass til kroppen hele veien rett bort til (x, z)?
  clear(x, z) {
    const dx = x - this.x;
    const dz = z - this.z;
    const length = Math.hypot(dx, dz) || 1;
    const sx = (-dz / length) * WIDTH;
    const sz = (dx / length) * WIDTH;
    const blocked = (ax, az) => this.bane.wallsBetween(ax, az, x, z) > 0;
    if (blocked(this.x, this.z) || blocked(this.x + sx, this.z + sz) || blocked(this.x - sx, this.z - sz)) return false;
    for (const f of this.fires) {
      const fx = ((f % SIZE) + 0.5) * CELL;
      const fz = (Math.floor(f / SIZE) + 0.5) * CELL;
      const t = Math.min(1, Math.max(0, ((fx - this.x) * dx + (fz - this.z) * dz) / (length * length)));
      // Står det allerede inntil ilden, får det lov til å gå vekk fra den.
      const room = Math.min(0.6, Math.hypot(this.x - fx, this.z - fz) - 0.01);
      if (Math.hypot(this.x + dx * t - fx, this.z + dz * t - fz) < room) return false;
    }
    return true;
  }

  // Neste sted å gå mot for å komme til målet rundt hjørnene.
  next(goal) {
    const gx = Math.floor(goal.x / CELL);
    const gy = Math.floor(goal.z / CELL);
    const same = gx === Math.floor(this.x / CELL) && gy === Math.floor(this.z / CELL);
    if (same || this.clear(goal.x, goal.z)) return goal;
    if (!this.map || this.map.gx !== gx || this.map.gy !== gy) this.map = { gx, gy, steps: this.distances(gx, gy) };
    const { steps } = this.map;
    let x = Math.floor(this.x / CELL);
    let y = Math.floor(this.z / CELL);
    let best = null;
    for (let look = 0; look < 6; look++) {
      if (steps[cellIndex(x, y)] === 0) break;
      // Ruta med ild har ikke noe tall. Derfor velges naboen som er nærmest målet.
      const left = ([dx, dy]) => steps[cellIndex(x + dx, y + dy)];
      const [step] = SIDES.filter(([dx, dy]) => this.bane.floorAt(x + dx, y + dy) && left([dx, dy]) >= 0
        && (dx ? this.open(true, Math.max(x, x + dx), y) : this.open(false, x, Math.max(y, y + dy)))).sort((a, b) => left(a) - left(b));
      if (!step) break;
      x += step[0];
      y += step[1];
      const spot = { x: (x + 0.5) * CELL, z: (y + 0.5) * CELL };
      if (best && !this.clear(spot.x, spot.z)) break;
      best = spot;
    }
    // Står det litt skjevt i ruta, går det innom midten først.
    const centre = { x: (Math.floor(this.x / CELL) + 0.5) * CELL, z: (Math.floor(this.z / CELL) + 0.5) * CELL };
    if (best && !this.clear(best.x, best.z) && !this.fires.has(cellIndex(Math.floor(this.x / CELL), Math.floor(this.z / CELL))) && Math.hypot(centre.x - this.x, centre.z - this.z) > 0.1) return centre;
    return best;
  }

  sees(player) {
    const away = Math.hypot(player.x - this.x, player.z - this.z);
    if (away > this.choices.sight) return false;
    if (this.bane.wallsBetween(this.x, this.z, player.x, player.z)) return player.running && away < this.choices.hearing;
    // Rygg mot deg: da må du være nær før det merker deg.
    const facing = (player.x - this.x) * Math.sin(this.turn) + (player.z - this.z) * Math.cos(this.turn);
    return facing > 0 || away < 3 || this.state === 'jager';
  }

  // player er { x, z, running }. Svarer ja når monsteret har tatt spilleren.
  update(delta, player) {
    if (this.state === 'borte') return false;
    const { walk, chase, memory, reach } = this.choices;
    this.wait -= delta;
    const calm = this.wait > 0;
    if (!calm && this.sees(player)) {
      this.state = 'jager';
      this.lost = 0;
      this.goal = { x: player.x, z: player.z };
    } else if (this.state === 'jager') {
      this.lost += delta;
      // Rett etter at du forsvant, vet det fortsatt omtrent hvor du er.
      if (this.lost < 1) this.goal = { x: player.x, z: player.z };
      if (this.lost > memory) { this.state = 'lusker'; this.goal = null; }
    }
    if (!this.goal || Math.hypot(this.goal.x - this.x, this.goal.z - this.z) < 0.3) this.goal = this.somewhere(player);

    const spot = this.goal && this.next(this.goal);
    let wanted = this.state === 'jager' ? chase : walk;
    const cell = [Math.floor(this.x / CELL), Math.floor(this.z / CELL)];
    const wet = this.bane.waterAt(...cell);
    if (wet) wanted *= 0.7;
    this.y += ((wet ? -POOL : 0) - this.y) * Math.min(1, delta * 7);
    if (!spot) { wanted = 0; this.goal = null; }
    this.speed += (wanted - this.speed) * Math.min(1, delta * 4);
    if (spot) {
      const dx = spot.x - this.x;
      const dz = spot.z - this.z;
      const away = Math.hypot(dx, dz);
      const go = Math.min(away, this.speed * delta);
      if (away > 0.001) {
        this.x += (dx / away) * go;
        this.z += (dz / away) * go;
        const turn = Math.atan2(dx, dz) - this.turn;
        this.turn += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, delta * 7);
      }
    }
    return !calm && this.state === 'jager' && Math.hypot(player.x - this.x, player.z - this.z) < reach
      && !this.bane.wallsBetween(this.x, this.z, player.x, player.z);
  }

  // Et sted å luske til. Det trekker mot den delen av rommet der du er.
  somewhere(player) {
    const steps = this.distances(Math.floor(this.x / CELL), Math.floor(this.z / CELL));
    let best = null;
    const places = [...steps.keys()].filter((i) => steps[i] > 1);
    for (let i = 0; i < 6 && places.length; i++) {
      const spot = places[Math.floor(Math.random() * places.length)];
      const at = { x: ((spot % SIZE) + 0.5) * CELL, z: (Math.floor(spot / SIZE) + 0.5) * CELL };
      at.away = Math.hypot(at.x - player.x, at.z - player.z) + Math.random() * 14;
      if (!best || at.away < best.away) best = at;
    }
    return best;
  }
}
