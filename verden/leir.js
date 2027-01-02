// Leiren til vaktene på øya: murene du gjemmer deg bak, hva de skjuler, og veien vaktene går rundt dem.
// Alle murene er høyere enn en vakt, så det er enkelt å vite når du er trygg: er det en mur mellom dere, ser den deg ikke.
import * as THREE from 'three';
import { Pile } from './ruinlys.js';
import { rollB as roll } from './smaatt.js';

export const THICK = 0.34;      // så tykke er murene
const TALL = 3.3;               // så høye er de lange murene, uten piggene
const PIECE = 6;                // og så lange biter er de delt i, så toppen følger bakken
const ROOM = 0.42;              // så mye plass trenger en vakt fra midten av muren

// Et hus uten tak: x0, z0, x1, z1 og åpningene, som [side, fra, til]. n og s er veggene mot nord og sør, v og o mot vest og øst.
export const HOUSES = [
  [23, 33.5, 31, 38.5, [['s', 26, 27.8], ['o', 34.7, 36.4]]],
  [37.5, 33.5, 43.5, 37.7, [['n', 39.4, 41.2], ['v', 35, 36.7]]],
  [19.5, 23, 26, 27.2, [['s', 21.4, 23.2], ['o', 24.4, 26]]],
  [35, 22.8, 42.4, 27.2, [['n', 37.4, 39.2], ['v', 24.2, 26]]],
];
// De lange murene tvers over øya. I åpningene står det låste porter, se porter.js. De går helt ut i vannet, og du kommer ikke over dem.
export const ACROSS = [
  { z: 30, gaps: [[27.4, 31], [46.6, 50]] },
  { z: 20, gaps: [[19.8, 23.4], [43, 46.6]] },
];
// Murstubber å stå bak: [ax, az, bx, bz].
const LOOSE = [
  [15.6, 38.6, 18.6, 38.6], [16.4, 33.2, 16.4, 36], [34.3, 34.6, 34.3, 38], [47.6, 34.4, 47.6, 37.6],
  [30.6, 23.2, 30.6, 27], [30.6, 25.1, 32, 25.1], [14.4, 23.6, 14.4, 27], [47, 22.6, 47, 26], [47, 26, 48.8, 26],
  [24, 15.4, 28, 15.4], [24, 15.4, 24, 12.6], [38, 15.4, 42, 15.4], [42, 15.4, 42, 12.6],
];

// Alle murene som streker. island svarer med hvor langt ut på øya et sted er, der 1 er i vannkanten.
export function wallsOf(ground, island, wide) {
  const out = [];
  const add = (ax, az, bx, bz, high) => { if (Math.hypot(bx - ax, bz - az) > 0.2) out.push([ax, az, bx, bz, Math.min(ground(ax, az), ground(bx, bz), ground((ax + bx) / 2, (az + bz) / 2)) + high]); };
  const holed = (from, to, gaps, make) => { let at = from; for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) { make(at, a); at = b; } make(at, to); };
  for (const { z, gaps } of ACROSS) {
    let [from, to] = [0, wide];
    while (island(from, z) > 1.02) from += 0.5;
    while (island(to, z) > 1.02) to -= 0.5;
    holed(from, to, gaps, (a, b) => {
      const many = Math.ceil((b - a) / PIECE);
      for (let i = 0; i < many; i++) {
        const [p, q] = [a + ((b - a) * i) / many, a + ((b - a) * (i + 1)) / many];
        out.push(Object.assign([p, z, q, z, Math.max(ground(p, z), ground(q, z), ground((p + q) / 2, z), -0.2) + TALL], { sealed: true }));
      }
    });
  }
  for (const [x0, z0, x1, z1, doors] of HOUSES) {
    const of = (side) => doors.filter(([s]) => s === side).map(([, a, b]) => [a, b]);
    holed(x0, x1, of('n'), (a, b) => add(a, z0, b, z0, 2.5));
    holed(x0, x1, of('s'), (a, b) => add(a, z1, b, z1, 2.5));
    holed(z0, z1, of('v'), (a, b) => add(x0, a, x0, b, 2.5));
    holed(z0, z1, of('o'), (a, b) => add(x1, a, x1, b, 2.5));
  }
  for (const w of LOOSE) add(...w, 2.15);
  return out;
}

// Hvor langt du ser fra et sted i en retning før en mur er i veien, i meter.
export function reach(walls, x, z, dx, dz, far) {
  for (const [ax, az, bx, bz] of walls) {
    const [wx, wz] = [bx - ax, bz - az];
    const cross = dx * wz - dz * wx;
    if (Math.abs(cross) < 1e-9) continue;
    const t = ((ax - x) * wz - (az - z) * wx) / cross;
    if (t <= 0 || t >= far) continue;
    const u = ((ax - x) * dz - (az - z) * dx) / cross;
    if (u >= 0 && u <= 1) far = t;
  }
  return far;
}

// Er det en mur mellom to punkter? Lyset fra tårnene går over murene når det faller bratt nok.
export function behindWall(walls, from, to) {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  for (const [ax, az, bx, bz, top] of walls) {
    const [wx, wz] = [bx - ax, bz - az];
    const cross = dx * wz - dz * wx;
    if (Math.abs(cross) < 1e-9) continue;
    const t = ((ax - from.x) * wz - (az - from.z) * wx) / cross;
    const u = ((ax - from.x) * dz - (az - from.z) * dx) / cross;
    if (t > 0 && t < 1 && u >= 0 && u <= 1 && from.y + (to.y - from.y) * t < top) return true;
  }
  return false;
}

// Veien rundt murene, i ruter på én meter. wires er piggtråden, og middle er et sted alle skal kunne komme til. Kartet regnes ut én gang, og så fylles det avstand utover fra målet.
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export class Ways {
  constructor(bane, wide, long, wires, middle) {
    // Portene regnes som åpne her, og stenges med shut() etterpå.
    Object.assign(this, { bane, wide, long, walls: [...bane.walls.filter((w) => !w.gate), ...wires], version: 0 });
    this.open = new Uint8Array(wide * long); // én bit for hver side du kan gå ut av ruta
    const free = new Uint8Array(wide * long);
    for (let z = 0; z < long; z++) for (let x = 0; x < wide; x++) {
      const [px, pz] = [x + 0.5, z + 0.5];
      free[z * wide + x] = bane.clearAt(px, pz, ROOM) && bane.earth(px, pz) > -0.35 && !bane.trunks.some((t) => Math.hypot(t.x - px, t.z - pz) < t.r + 0.4) ? 1 : 0;
    }
    for (let z = 0; z < long; z++) for (let x = 0; x < wide; x++) {
      if (!free[z * wide + x]) continue;
      for (const [k, [dx, dz]] of SIDES.entries()) {
        const [i, j] = [x + dx, z + dz];
        if (i < 0 || j < 0 || i >= wide || j >= long || !free[j * wide + i]) continue;
        if (reach(this.walls, x + 0.5, z + 0.5, dx, dz, 1) === 1) this.open[z * wide + x] |= 1 << k;
      }
    }
    this.queue = new Uint16Array(wide * long);
    // Bare det som henger sammen med leiren teller, ikke lommer ute i vannkanten.
    const { far } = this.to(...middle);
    for (let i = 0; i < far.length; i++) if (far[i] < 0) this.open[i] = 0;
  }

  // En port som er låst, står i veien til den åpnes. wall går på tvers av øya.
  shut(wall) {
    this.walls.push(wall);
    this.version++;
    const [ax, z, bx] = wall;
    wall.cut = [];
    for (let x = Math.floor(ax); x < bx; x++) for (const [i, k] of [[(z - 1) * this.wide + x, 1], [z * this.wide + x, 3]]) {
      if (!(this.open[i] & (1 << k))) continue;
      this.open[i] &= ~(1 << k);
      wall.cut.push([i, k]);
    }
  }

  unshut(wall) {
    if (!wall.cut) return;
    this.walls.splice(this.walls.indexOf(wall), 1);
    this.version++;
    for (const [i, k] of wall.cut) this.open[i] |= 1 << k;
    wall.cut = null;
  }

  // Finnes det en vei fra a til b nå?
  linked(a, b) {
    this.reached = this.to(b.x, b.z, this.reached);
    const c = this.cell(a.x, a.z);
    return c >= 0 && this.reached.far[c] >= 0;
  }

  // Den nærmeste ruta det går an å stå i.
  cell(x, z) {
    let [best, near] = [-1, 9];
    const [cx, cz] = [Math.floor(x), Math.floor(z)];
    for (let j = cz - 3; j <= cz + 3; j++) for (let i = cx - 3; i <= cx + 3; i++) {
      if (i < 0 || j < 0 || i >= this.wide || j >= this.long || !this.open[j * this.wide + i]) continue;
      // En rute på den andre siden av en mur er ikke nær.
      const far = Math.hypot(i + 0.5 - x, j + 0.5 - z);
      const cost = far + (far > 0.1 && reach(this.walls, x, z, (i + 0.5 - x) / far, (j + 0.5 - z) / far, far) < far ? 4 : 0);
      if (cost < near) { near = cost; best = j * this.wide + i; }
    }
    return best;
  }

  // Avstanden til målet fra alle rutene. field brukes om igjen når det er gitt.
  to(x, z, field = null) {
    const goal = this.cell(x, z);
    if (field?.goal === goal && field.version === this.version) return field;
    const f = field ?? { far: new Int16Array(this.wide * this.long) };
    f.goal = goal;
    f.version = this.version;
    f.far.fill(-1);
    if (goal < 0) return f;
    const { queue, open, wide } = this;
    let [head, tail] = [0, 1];
    queue[0] = goal;
    f.far[goal] = 0;
    while (head < tail) {
      const c = queue[head++];
      for (let k = 0; k < 4; k++) {
        if (!(open[c] & (1 << k))) continue;
        const n = c + SIDES[k][0] + SIDES[k][1] * wide;
        if (f.far[n] >= 0) continue;
        f.far[n] = f.far[c] + 1;
        queue[tail++] = n;
      }
    }
    return f;
  }

  // Kan en vakt gå rett dit, uten å komme borti noe?
  straight(ax, az, bx, bz) {
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 0.01) return true;
    const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
    for (const s of [-0.36, 0.36]) if (reach(this.walls, ax - dz * s, az + dx * s, dx, dz, long) < long) return false;
    for (const t of this.bane.trunks) {
      const k = Math.min(long, Math.max(0, (t.x - ax) * dx + (t.z - az) * dz));
      if (Math.hypot(ax + dx * k - t.x, az + dz * k - t.z) < t.r + 0.36) return false;
    }
    return true;
  }

  // Det neste stedet på veien for en som står i from og skal til to.
  next(from, to, field) {
    if (this.straight(from.x, from.z, to.x, to.z)) return to;
    const { wide, open } = this;
    let c = this.cell(from.x, from.z);
    if (c < 0 || field.far[c] < 0) return to;
    const at = (i) => ({ x: (i % wide) + 0.5, z: Math.floor(i / wide) + 0.5 });
    let best = at(c);
    for (let step = 0; step < 9 && field.far[c] > 0; step++) {
      let n = -1;
      for (let k = 0; k < 4; k++) if (open[c] & (1 << k)) { const m = c + SIDES[k][0] + SIDES[k][1] * wide; if (field.far[m] === field.far[c] - 1) { n = m; if ((step + k) % 2) break; } }
      if (n < 0) break;
      c = n;
      const p = at(c);
      if (step && !this.straight(from.x, from.z, p.x, p.z)) break;
      best = p;
    }
    return best;
  }
}

// --- Det du ser ---

// Murene er støpt i biter, med slitt topp, stolper i endene og jern som stikker opp der noe er brukket av.
export function buildWalls(pile, iron, walls, ground) {
  const [grey, dark] = [[0.8, 0.8, 0.78], [0.56, 0.56, 0.56]];
  for (const [n, wall] of walls.entries()) {
    const [ax, az, bx, bz, top] = wall;
    if (wall.sealed) spikes(iron, ax, bx, az, top, n);
    const long = Math.hypot(bx - ax, bz - az);
    const across = Math.abs(bx - ax) > Math.abs(bz - az);
    const parts = Math.max(1, Math.round(long / 1.9));
    const size = (l, h, d) => (across ? [l, h, d] : [d, h, l]);
    const spot = (t) => [ax + (bx - ax) * t, az + (bz - az) * t];
    for (let i = 0; i < parts; i++) {
      const [x, z] = spot((i + 0.5) / parts);
      const tone = 0.86 + 0.26 * roll(n * 7 + i);
      const low = Math.min(ground(...spot(i / parts)), ground(...spot((i + 1) / parts)), ground(x, z)) - 0.25;
      const high = top + 0.22 * roll(n * 3 + i * 5);
      pile.box([x, (low + high) / 2, z], size(long / parts + 0.02, high - low, THICK), { tint: grey.map((c) => c * tone), under: false, skew: 0.012, seed: n + i, scale: 0.28 });
      foot(pile, spot(i / parts), spot((i + 1) / parts), low, dark.map((c) => c * 0.8));
      if (roll(n * 11 + i) > 0.62) for (let k = 0; k < 2; k++) {
        const o = (roll(n + i * 3 + k) - 0.5) * 1.2;
        const from = across ? [x + o, high - 0.1, z] : [x, high - 0.1, z + o];
        iron.rod(from, [from[0] + 0.2 * (roll(k + i) - 0.5), high + 0.25 + 0.25 * roll(i + k), from[2] + 0.2 * (roll(k * 3 + n) - 0.5)], 0.014, [0.75, 0.5, 0.4], 3);
      }
    }
    for (const t of [0, 1]) {
      const [x, z] = spot(t);
      const low = ground(x, z) - 0.25;
      post(pile, x, z, low, top + 0.12, dark.map((c) => c * 1.15), across);
    }
  }
}

// En pigg med tre sider, spiss i toppen.
export function spike(iron, [x, y, z], tip, r, tint) {
  const foot = [0, 1, 2].map((i) => [x + r * Math.sin(i * 2.094), y, z + r * Math.cos(i * 2.094)]);
  for (let i = 0; i < 3; i++) iron.quad(foot[i], foot[(i + 1) % 3], tip, tip, tint, [[0, 0], [0.05, 0], [0.05, 0.3], [0, 0.3]]);
}

// Pigger og piggtråd langs toppen av en lang mur, så du ser at det ikke er vits i å klatre. Muren går fra a til b på tvers av øya.
export function spikes(iron, a, b, z, y, seed = 0) {
  const [rust, wire] = [[1.05, 0.72, 0.52], [1.5, 1.45, 1.4]];
  const many = Math.max(1, Math.round((b - a) / 0.5));
  for (let i = 0; i < many; i++) {
    const x = a + ((i + 0.5) * (b - a)) / many;
    const lean = (i % 2 ? 1 : -1) * (0.16 + 0.1 * roll(seed + i));
    spike(iron, [x, y - 0.08, z], [x + 0.08 * (roll(i * 3 + seed) - 0.5), y + 0.52 + 0.14 * roll(i + seed * 5), z + lean], 0.03, rust);
  }
  // Spiralen ligger rundt piggene.
  let last = null;
  const turns = Math.max(1, Math.round((b - a) / 0.9));
  for (let k = 0; k <= turns * 6; k++) {
    const angle = (k / 6) * Math.PI * 2;
    const at = [a + ((b - a) * k) / (turns * 6), y + 0.4 + 0.24 * Math.cos(angle), z + 0.26 * Math.sin(angle)];
    if (last) iron.rod(last, at, 0.011, wire, 3);
    last = at;
  }
}

// Foten av muren. Den skrår inn mot muren øverst, og er mørk der regn og sand har samlet seg, ellers lyser den smale kanten som en stripe.
function foot(pile, [ax, az], [bx, bz], low, tint) {
  const long = Math.hypot(bx - ax, bz - az) || 1;
  const [nx, nz] = [-(bz - az) / long, (bx - ax) / long];
  const dirt = tint.map((c) => c * 0.3);
  for (const s of [1, -1]) {
    const at = (x, z, out, y) => [x + nx * s * out, y, z + nz * s * out];
    const [from, to] = s > 0 ? [[ax, az], [bx, bz]] : [[bx, bz], [ax, az]];
    const [wide, thin] = [THICK / 2 + 0.06, THICK / 2 - 0.01];
    pile.quad(at(...from, wide, low), at(...to, wide, low), at(...to, wide, low + 0.5), at(...from, wide, low + 0.5), tint, null, 0.28);
    pile.quad(at(...from, wide, low + 0.5), at(...to, wide, low + 0.5), at(...to, thin, low + 0.64), at(...from, thin, low + 0.64), [dirt, dirt, tint, tint], null, 0.28);
  }
}

// Stolpen i enden av en mur. Den stikker litt ut av muren, og hjørnene inn mot muren er i skygge.
function post(pile, x, z, low, high, tint, across) {
  const r = THICK / 2 + 0.08;
  const [shade, dim] = [tint.map((c) => c * 0.22), tint.map((c) => c * 0.72)];
  const p = [[-r, r], [r, r], [r, -r], [-r, -r]];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [p[i], p[(i + 1) % 4]];
    // Sidene på tvers av muren deles i tre, så bare kantene som stikker ut, er mørke der de møter muren.
    const crossing = (i % 2 === 1) === across;
    for (const [f, t] of crossing ? [[0, 0.17], [0.17, 0.83], [0.83, 1]] : [[0, 1]]) {
      const at = (k, y) => [x + a[0] + (b[0] - a[0]) * k, y, z + a[1] + (b[1] - a[1]) * k];
      const edge = crossing && (f === 0 || t === 1);
      const inner = (k) => edge && (k === 0.17 || k === 0.83);
      const [c, d] = [inner(f) ? shade : dim, inner(t) ? shade : dim];
      pile.quad(at(f, low), at(t, low), at(t, high), at(f, high), [c, d, inner(t) ? shade : tint, inner(f) ? shade : tint], null, 0.28);
    }
  }
  pile.quad(...p.map(([a, b]) => [x + a, high, z + b]), tint, null, 0.28);
}

// En busk av store blader som du holder over deg. De er bundet sammen øverst og henger ned rundt deg, og du ser ut mellom dem.
const LEAVES = [
  { many: 8, out: 0.62, top: 0.98, low: 0, wide: 0.21, full: 1.35, tone: 1, turn: Math.PI / 8 },        // helt ned til bakken
  { many: 6, out: 0.74, top: 1.04, low: 0.5, wide: 0.21, full: 0.8, tone: 1.25, turn: 0.45 },   // og et lag oppå som bare går halvveis
  { many: 5, out: 0.36, top: 1.0, low: 1.3, wide: 0.13, full: 0.8, tone: 1.4, turn: 0.2 },      // de korte som stikker opp
];
export function leafBush(leaf) {
  const pile = new Pile();
  const STEPS = 7;
  for (const [n, l] of LEAVES.entries()) for (let i = 0; i < l.many; i++) {
    const seed = n * 13 + i;
    const even = l.turn + ((i + 0.3 * (roll(seed) - 0.5)) / l.many) * Math.PI * 2;
    const way = even - 0.24 * Math.sin(even); // litt glissere foran, så du ser rett fram
    const long = 0.92 + 0.16 * roll(seed + 5);
    const [s, c] = [Math.sin(way), Math.cos(way)];
    // Midtribben buer ut fra toppen og ned, og hver halvdel av bladet faller litt ned fra den.
    const at = (t, side) => {
      const r = l.out * long * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2);
      const y = l.top + (l.low - l.top) * t ** 1.9 + 0.05 * Math.sin(t * Math.PI);
      const half = side * l.wide * Math.sin(Math.PI * (0.06 + 0.92 * t) ** l.full) * (1 + 0.1 * Math.sin(t * 19 + seed));
      const drop = 0.22 * Math.abs(half);
      return [s * (r - drop) + c * half, y - drop, c * (r - drop) - s * half];
    };
    const green = (t, k) => [0.36, 0.72, 0.24].map((v) => v * l.tone * k * (0.55 + 0.5 * t) * (0.85 + 0.3 * roll(seed + 9)));
    for (let k = 0; k < STEPS; k++) for (const side of [1, -1]) {
      const [a, b] = [k / STEPS, (k + 1) / STEPS];
      const four = [at(a, 0), at(b, 0), at(b, side), at(a, side)];
      const tints = [green(a, 1.35), green(b, 1.35), green(b, 0.8), green(a, 0.8)]; // lysest langs ribben
      if (side > 0) pile.quad(...four, tints, null, 0.6); else pile.quad(four[0], four[3], four[2], four[1], [tints[0], tints[3], tints[2], tints[1]], null, 0.6);
    }
    for (let k = 0; k < STEPS - 1; k++) pile.rod(at(k / STEPS, 0), at((k + 1) / STEPS, 0), 0.011 * (1 - k / STEPS) + 0.003, green(1, 1.7), 4);
  }
  const group = new THREE.Group();
  group.add(pile.mesh(leaf));
  return group;
}

// Radaren over klokka: murene rundt deg, vaktene og det de ser. Opp på skiven er alltid dit du ser.
const [SIZE, FAR] = [288, 13]; // bredden i punkter, og hvor langt den ser i meter
export class Radar {
  constructor(walls, sight) {
    Object.assign(this, { walls, sight, wait: 0 });
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = SIZE;
    this.pen = this.canvas.getContext('2d');
    this.screen = new THREE.CanvasTexture(this.canvas);
    this.screen.colorSpace = THREE.SRGBColorSpace;
    this.screen.generateMipmaps = false;
    this.screen.minFilter = THREE.LinearFilter;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13), new THREE.MeshBasicMaterial({ map: this.screen, transparent: true, depthTest: false, depthWrite: false }));
    this.mesh.renderOrder = 901;
    this.mesh.position.set(0, 0.118, 0);
  }

  update(delta, head, forward, guards, { alarm = false } = {}) {
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = 0.1;
    const { pen } = this;
    const k = SIZE / 2 / FAR;
    const main = alarm ? '#ff5a4a' : '#7dffb8';
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, SIZE, SIZE);
    pen.save();
    pen.beginPath();
    pen.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 5, 0, 7);
    pen.fillStyle = alarm ? 'rgba(30, 5, 4, .86)' : 'rgba(3, 12, 8, .86)';
    pen.fill();
    pen.clip();
    pen.translate(SIZE / 2, SIZE / 2);
    pen.rotate(Math.atan2(forward.x, -forward.z) * -1);
    pen.scale(k, k);
    pen.translate(-head.x, -head.z);
    pen.lineCap = 'round';
    for (const g of guards) {
      if (!g.up || Math.hypot(g.x - head.x, g.z - head.z) > FAR + this.sight) continue;
      pen.fillStyle = g.strength || g.mad ? 'rgba(255, 70, 50, .6)' : 'rgba(255, 196, 80, .42)';
      pen.beginPath();
      pen.moveTo(g.x, g.z);
      // Samme form som lyset på bakken, så det stopper mot murene her også.
      for (const p of g.fan.edge) pen.lineTo(p[0], p[1]);
      pen.fill();
    }
    pen.strokeStyle = main;
    pen.lineWidth = 0.44;
    pen.beginPath();
    for (const [ax, az, bx, bz] of this.walls) { pen.moveTo(ax, az); pen.lineTo(bx, bz); }
    pen.stroke();
    for (const g of guards) if (g.up) { pen.fillStyle = '#ff4a38'; pen.beginPath(); pen.arc(g.x, g.z, 0.62, 0, 7); pen.fill(); }
    pen.restore();
    pen.fillStyle = '#ffffff';
    pen.beginPath();
    pen.moveTo(SIZE / 2, SIZE / 2 - 13);
    pen.lineTo(SIZE / 2 + 9, SIZE / 2 + 10);
    pen.lineTo(SIZE / 2 - 9, SIZE / 2 + 10);
    pen.fill();
    pen.strokeStyle = main;
    pen.lineWidth = 5;
    pen.beginPath();
    pen.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 5, 0, 7);
    pen.stroke();
    this.screen.needsUpdate = true;
  }

  dispose() { this.screen.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
