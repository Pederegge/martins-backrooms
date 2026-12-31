// Veien gjennom ruinbyen og ned på stranda for en som går på bakken: rundt husene, over haugene og opp ramper, i ruter på én meter.
// Mango flyr langs den. Svarer på det samme som Ways i leir.js, som er laget for flat mark med murer.
const STEP = 0.5;      // så høyt stiger man på en halv meter
const FALL = 0.8;      // og så langt ned går man
const BODY = 0.42;     // så mye plass trenger man til siden
const HEAD = 0.9;      // så mye må det være under et dekk
const REACH = 4;       // så langt unna leter vi etter en rute å stå i
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];

const passes = (from, to) => to - from <= STEP && from - to <= FALL; // galt også når en av dem mangler

export class CityWays {
  constructor(bane, wide, long) {
    Object.assign(this, { bane, wide, long, open: new Uint8Array(wide * long), queue: new Uint16Array(wide * long) });
    this.trunks = Array.from({ length: wide * long }, () => null);
    for (const t of bane.trunks) {
      if ((t.low ?? -Infinity) > bane.earth(t.x, t.z) + HEAD) continue;
      const r = Math.ceil(t.r + BODY);
      for (let z = Math.floor(t.z) - r; z <= t.z + r; z++) for (let x = Math.floor(t.x) - r; x <= t.x + r; x++) if (x >= 0 && z >= 0 && x < wide && z < long) (this.trunks[z * wide + x] ??= []).push(t);
    }
    this.known = new Float32Array(4 * wide * long).fill(-99); // høyden i hver halve meter, regnet ut når den trengs
    this.row = 0;
  }

  get ready() { return this.row >= this.long; }

  // Rutene med tak over, der titanen ikke ser deg. Klare etter at veiene er det.
  get hides() { return this.row >= 2 * this.long ? this.roofs : null; }

  // Kartet lages en rad i hvert bilde, så spillet ikke stopper opp mens det regnes ut.
  grow() {
    if (this.ready) { this.shelter(); return; }
    const { wide, long } = this;
    const z = this.row++;
    for (let x = 0; x < wide; x++) for (const [k, [dx, dz]] of SIDES.entries()) {
      const [i, j] = [x + dx, z + dz];
      if (i < 0 || j < 0 || i >= wide || j >= long) continue;
      const [a, b, c] = [this.height(2 * x + 1, 2 * z + 1), this.height(2 * x + 1 + dx, 2 * z + 1 + dz), this.height(2 * i + 1, 2 * j + 1)];
      if (passes(a, b) && passes(b, c)) this.open[z * wide + x] |= 1 << k;
    }
  }

  // Finner takene, også en rad i hvert bilde. Taket må nå godt utenfor ruta, så du ikke blir stående i kanten.
  shelter() {
    if (this.hides) return;
    const { bane, wide, long } = this;
    this.roofs ??= [];
    const z = this.row++ - long;
    const { eyes } = bane;
    for (let x = 0; x < wide; x++) {
      if (!this.open[z * wide + x]) continue;
      const y = this.height(2 * x + 1, 2 * z + 1);
      bane.eyes = () => y + 0.75; // som om du sto der
      if ([[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].every(([dx, dz]) => bane.covered(x + 0.5 + dx, z + 0.5 + dz))) this.roofs.push({ c: z * wide + x, at: { x: x + 0.5, y: y + 0.75, z: z + 0.5 } });
    }
    bane.eyes = eyes;
  }

  // Det nærmeste taket å gå til herfra. shun er noe du ikke vil løpe mot, og leave et sted du må minst away meter vekk fra.
  hide(from, shun, leave = null, away = 0) {
    if (!this.hides) return null;
    this.around = this.to(from.x, from.z, this.around);
    let [best, near] = [null, Infinity];
    for (const { c, at } of this.hides) {
      const far = this.around.far[c];
      if (far < 0 || (leave && Math.hypot(at.x - leave.x, at.z - leave.z) < away)) continue;
      const cost = far + 3 * Math.max(0, 8 - Math.hypot(at.x - shun.x, at.z - shun.z));
      if (cost < near) { near = cost; best = at; }
    }
    return best;
  }

  // Det samme som stand, men husket. i og j er halve meter.
  height(i, j) {
    const n = j * 2 * this.wide + i;
    if (this.known[n] === -99) this.known[n] = this.stand(i / 2, j / 2) ?? NaN;
    return this.known[n];
  }

  // Høyden på bakken her, eller null når kroppen ikke får plass.
  stand(x, z) {
    const { bane } = this;
    if (!bane.isInside(x, z)) return null;
    const y = bane.floorFor(x, z, bane.earth(x, z) + HEAD);
    for (const w of bane.near('walls', x, z)) if (!bane.leaves.includes(w) && w[4] < y + 0.8 && w[5] > y + (w[7] ?? 0.35) && bane.constructor.gap(w, x, z) < BODY) return null;
    for (const t of this.trunks[Math.floor(z) * this.wide + Math.floor(x)] ?? []) if (t.top > y + 0.35 && Math.hypot(t.x - x, t.z - z) < t.r + BODY - 0.1) return null;
    for (const p of bane.pieces) if (!p.solid && x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) { const h = bane.constructor.heightOf(p, x, z); if (h > y + 0.1 && h - 0.35 < y + HEAD) return null; }
    return y;
  }

  // Kan man gå rett dit?
  straight(ax, az, bx, bz) {
    const many = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
    let y = this.stand(ax, az);
    for (let i = 1; i <= many && y !== null; i++) {
      const next = this.stand(ax + (bx - ax) * i / many, az + (bz - az) * i / many);
      if (next === null || !passes(y, next)) return false;
      y = next;
    }
    return y !== null;
  }

  // Finnes det en vei fra a til b?
  linked(a, b) {
    this.reached = this.to(b.x, b.z, this.reached);
    const c = this.cell(a.x, a.z);
    return c >= 0 && this.reached.far[c] >= 0;
  }

  // Den nærmeste ruta det går an å stå i.
  cell(x, z) {
    let [best, near] = [-1, REACH + 1];
    const [cx, cz] = [Math.floor(x), Math.floor(z)];
    for (let j = cz - REACH; j <= cz + REACH; j++) for (let i = cx - REACH; i <= cx + REACH; i++) {
      if (i < 0 || j < 0 || i >= this.wide || j >= this.long || !this.open[j * this.wide + i]) continue;
      const far = Math.hypot(i + 0.5 - x, j + 0.5 - z);
      if (far < near) { near = far; best = j * this.wide + i; }
    }
    return best;
  }

  // Avstanden til målet fra alle rutene. field brukes om igjen når det er gitt.
  to(x, z, field = null) {
    const goal = this.cell(x, z);
    if (field?.goal === goal) return field;
    const f = field ?? { far: new Int16Array(this.wide * this.long) };
    f.goal = goal;
    f.far.fill(-1);
    if (goal < 0) return f;
    const { queue, open, wide } = this;
    let [head, tail] = [0, 1];
    queue[0] = goal;
    f.far[goal] = 0;
    while (head < tail) {
      const c = queue[head++];
      for (const [k, [dx, dz]] of SIDES.entries()) {
        const n = c + dx + dz * wide;
        // Veien går fra n til c, så det er n som må slippe deg ut den veien.
        if (n < 0 || n >= open.length || !(open[n] & (1 << ((k + 2) % 4))) || f.far[n] >= 0) continue;
        f.far[n] = f.far[c] + 1;
        queue[tail++] = n;
      }
    }
    return f;
  }

  // Det neste stedet på veien for en som står i from og skal til to.
  next(from, to, field) {
    const { wide, open } = this;
    if (this.straight(from.x, from.z, to.x, to.z)) return to;
    let c = this.cell(from.x, from.z);
    if (c < 0 || field.far[c] <= 0) return to;
    const at = (i) => ({ x: (i % wide) + 0.5, z: Math.floor(i / wide) + 0.5 });
    let best = at(c);
    for (let step = 0; step < 12 && field.far[c] > 0; step++) {
      let n = -1;
      for (const [k, [dx, dz]] of SIDES.entries()) if (open[c] & (1 << k) && field.far[c + dx + dz * wide] === field.far[c] - 1) { n = c + dx + dz * wide; if ((step + k) % 2) break; }
      if (n < 0) break;
      c = n;
      const p = at(c);
      if (step && !this.straight(from.x, from.z, p.x, p.z)) break;
      best = p;
    }
    return best;
  }
}
