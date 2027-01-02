// Bestemmer hva monsteret gjør: lusker, oppdager deg, jager, mister deg av syne og leter.
import { CELL, POOL, SIZE, cellIndex } from '../verden/bane.js';

// Tallene som avgjør hvor farlig monsteret er. På skjermen går du 2,0 og løper 3,6 meter i sekundet. I VR kommer det an på armene.
export const CHOICES = {
  walk: 1.1,        // fart når det lusker
  chase: 1.7,       // fart når det jager
  swim: 0.45,       // så mye av farten har det igjen i dypt vann. Du svømmer fortere
  closer: 1,        // så mange meter nærmere kommer det hver gang du skrur på lyset
  sight: 11,        // hvor langt det ser, i meter
  hearing: 5,       // løper du så nær, hører det deg gjennom veggen
  memory: 4,        // sekunder det leter etter at det mistet deg av syne
  stamina: 9,       // sekunder det orker å jage før det må puste
  breath: 18,       // og så lenge går det hjemover uten å se etter deg, så veien blir fri
  reach: 0.9,       // så nær må det være for å ta deg
  rush: 0,          // så mye fortere løper det når du er langt foran, så du ikke rister det av deg ved å løpe rett fram
  scent: 1,         // sekunder det fortsatt vet hvor du er etter at du forsvant rundt et hjørne
  restless: 0,      // sekunder uten å ha sett deg før det går dit du er. 0 er aldri
  notice: 0.8,      // sekunder det stivner når det oppdager deg på nært hold
  later: 0,         // så mye lenger venter det den aller første gangen
  calm: 18,         // sekunder fred når du begynner, og etter at det har tatt deg
  unmarked: false,  // skal det være monster også på kart uten en «monster»-plass?
  dry: 0,           // så mange ekstra ruter er en rute med vann verdt når det velger vei, så det går rundt et basseng. Dypt vann teller dobbelt. Da lusker det heller ikke i vannet
  secretWalls: false, // kan det gå gjennom hemmelige vegger?
};

const WIDTH = 0.42;
const ROOM = 0.34; // så nær møblene går det
const FLOAT = -1.2; // så langt under gulvet er rota på figuren når det svømmer. Da er bare øynene over vannet
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const HASTE = 1.25; // så mye fortere går det når det er på vei til deg
const RUSHES = [3, 8]; // herfra begynner det å løpe fortere, og her løper det for fullt, i meter
const STARTLES = 6; // nærmere enn dette stivner det når det får øye på deg
const THINK = 0.12; // sekunder mellom hver gang det velger vei på nytt
const queue = new Int16Array(SIZE * SIZE);

export class Hunter {
  // home er ruta monsteret hører til i, som { x, y }. Uten den finner det et sted selv.
  constructor(bane, choices = CHOICES, home = null) {
    this.bane = bane;
    this.home = home;
    this.choices = choices;
    this.fires = new Set(bane.things.filter((t) => t.type === 'ild').map((t) => cellIndex(t.x, t.y)));
    this.full = bane.furniture?.crowded(ROOM) ?? new Set(); // møbler midt i ruta. Det går rundt dem
    // Hvor det kan stå, og hvilke sider som er åpne, regnes ut én gang. Å spørre kartet hver gang ga hakking i brillene.
    this.free = new Uint8Array(SIZE * SIZE);
    this.ways = new Uint8Array(SIZE * SIZE);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (!bane.floorAt(x, y)) continue;
        const i = cellIndex(x, y);
        this.free[i] = !this.fires.has(i) && !this.full.has(i) && !bane.holeAt?.(x, y) ? 1 : 0;
        SIDES.forEach(([dx, dy], side) => {
          if (dx ? this.open(true, Math.max(x, x + dx), y) : this.open(false, x, Math.max(y, y + dy))) this.ways[i] |= 1 << side;
        });
      }
    }
    // Og der møbler på begge sider gjør det for trangt mellom to ruter, må det gå en annen vei.
    if (bane.furniture) for (let i = 0; i < SIZE * SIZE; i++) {
      if (!this.free[i]) continue;
      const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
      const from = this.spot(x, y);
      SIDES.forEach(([dx, dy], side) => {
        if (!(this.ways[i] & (1 << side)) || !this.free[cellIndex(x + dx, y + dy)]) return;
        const to = this.spot(x + dx, y + dy);
        if (!bane.furniture.clear(from.x, from.z, to.x, to.z, ROOM)) this.ways[i] &= ~(1 << side);
      });
    }
    for (const t of bane.things) if (t.type === 'portal') this.free[cellIndex(t.x, t.y)] = 0;
    this.x = this.z = this.y = this.turn = this.speed = 0;
    this.state = 'borte';
    this.hungry = false; // i arenaen vet det alltid hvor du er, og blir aldri sliten
    this.stun = this.fear = this.chased = this.tired = this.think = this.bored = this.notice = 0;
    this.spotted = null;
    this.ring = null;    // stedet det skal vente på tur, som { x, z }
    this.held = false;   // midt i et angrep. Da styrer angrep.js hvor det er
  }

  // Kan monsteret stå i denne ruta? Det går ikke i hull og portaler, eller der det brenner.
  walkable(x, y) {
    return x >= 0 && y >= 0 && x < SIZE && y < SIZE && this.free[cellIndex(x, y)] === 1 && !this.bane.sheltered?.(x, y);
  }

  // Ild og møbler er i veien, men bare midt i ruta.
  partly(x, y) { return this.fires.has(cellIndex(x, y)) || this.full.has(cellIndex(x, y)); }

  // Hull, portaler og kraftfeltet. Ild og møbler teller ikke her.
  shut(x, y) {
    return !this.walkable(x, y) && !(this.bane.floorAt(x, y) && this.partly(x, y) && !this.bane.sheltered?.(x, y));
  }

  // Midten av ruta. I skrå ruter ligger midten på veggen, så da brukes et punkt lenger inn.
  spot(x, y) {
    const [dx, dy] = [[0, 0], [1, 1], [-1, 1], [-1, -1], [1, -1]][this.bane.cornerAt?.(x, y) ?? 0];
    return { x: (x + 0.5 + dx * 0.17) * CELL, z: (y + 0.5 + dy * 0.17) * CELL };
  }

  open(vertical, x, y) {
    const e = this.bane.edge(vertical, x, y);
    // To skrå hjørner rygg mot rygg har ingen vegg på streken mellom seg, men der er det likevel tett.
    if (this.bane.openAt && !this.bane.openAt(x, y, vertical ? 'west' : 'north')) return false;
    return e === 0 || (e === 2 && this.choices.secretWalls);
  }

  // Hvor mange ruter er det å gå herfra til alle andre ruter?
  distances(x, y) {
    const out = new Int16Array(SIZE * SIZE).fill(-1);
    if (!this.bane.floorAt(x, y)) return out;
    queue[0] = cellIndex(x, y);
    out[queue[0]] = 0;
    for (let i = 0, end = 1; i < end; i++) {
      const cell = queue[i];
      const cx = cell % SIZE;
      const cy = (cell - cx) / SIZE;
      for (let side = 0; side < 4; side++) {
        if (!(this.ways[cell] & (1 << side))) continue;
        const nx = cx + SIDES[side][0];
        const ny = cy + SIDES[side][1];
        const to = cellIndex(nx, ny);
        if (out[to] >= 0 || !this.walkable(nx, ny)) continue;
        out[to] = out[cell] + 1;
        queue[end++] = to;
      }
    }
    return out;
  }

  // Det samme, men en rute med vann teller mer, så veien går rundt der det går an.
  paths(x, y) {
    const { dry } = this.choices;
    if (!dry) return this.distances(x, y);
    const out = new Int16Array(SIZE * SIZE).fill(-1);
    if (!this.bane.floorAt(x, y)) return out;
    const done = new Uint8Array(SIZE * SIZE);
    const rounds = [[cellIndex(x, y)]];
    out[rounds[0][0]] = 0;
    for (let far = 0; far < rounds.length; far++) for (const cell of rounds[far] ?? []) {
      if (done[cell]) continue;
      done[cell] = 1;
      const cx = cell % SIZE, cy = (cell - cx) / SIZE;
      for (let side = 0; side < 4; side++) {
        const [nx, ny] = [cx + SIDES[side][0], cy + SIDES[side][1]];
        if (!(this.ways[cell] & (1 << side)) || !this.walkable(nx, ny)) continue;
        const to = cellIndex(nx, ny), wet = this.bane.waterAt(nx, ny);
        const long = far + 1 + (wet > 1 ? 2 * dry : wet ? dry : 0);
        if (out[to] >= 0 && out[to] <= long) continue;
        out[to] = long;
        (rounds[long] ??= []).push(to);
      }
    }
    return out;
  }

  // Setter monsteret på plassen sin. Er du for nær den, eller har det ingen, velger det et sted langt unna,
  // helst der det ikke synes. Svarer nei hvis rommet er for lite.
  hide(px, pz) {
    const from = this.distances(Math.floor(px / CELL), Math.floor(pz / CELL));
    const far = Math.max(...from);
    this.state = 'borte';
    const home = this.home && this.walkable(this.home.x, this.home.y) ? cellIndex(this.home.x, this.home.y) : -1;
    let spot = home;
    if (home < 0 || (from[home] >= 0 && from[home] <= 5)) {
      if (home < 0 && !this.choices.unmarked) return false;
      if (far < 3) return false;
      let places = [...from.keys()].filter((i) => from[i] >= Math.max(3, far * 0.6) && this.bane.waterAt(i % SIZE, Math.floor(i / SIZE)) < 2);
      if (!places.length) return false;
      const unseen = places.filter((i) => this.bane.wallsBetween(((i % SIZE) + 0.5) * CELL, (Math.floor(i / SIZE) + 0.5) * CELL, px, pz));
      if (unseen.length) places = unseen;
      spot = places[Math.floor(Math.random() * places.length)];
    }
    const at = this.spot(spot % SIZE, Math.floor(spot / SIZE));
    this.x = at.x;
    this.z = at.z;
    this.lair = at;
    this.y = this.depth();
    this.wait = this.choices.calm + (this.met ? 0 : this.choices.later);
    this.met = true;
    this.bored = this.notice = 0;
    this.stalks = false;
    this.state = 'lusker';
    this.goal = null;
    this.speed = 0;
    this.lost = 0;
    this.stun = this.fear = this.chased = this.tired = this.think = 0;
    this.spotted = null;
    return true;
  }

  // Hvor høyt figuren skal stå her.
  depth() {
    const wet = this.bane.waterAt(Math.floor(this.x / CELL), Math.floor(this.z / CELL));
    this.swimming = wet > 1;
    return (this.bane.groundAt?.(this.x, this.z) ?? 0) + [0, -POOL, FLOAT, 0, FLOAT][wet];
  }

  // Er det plass til kroppen hele veien rett bort til (x, z)?
  clear(x, z, width = WIDTH) {
    const dx = x - this.x;
    const dz = z - this.z;
    const length = Math.hypot(dx, dz) || 1;
    const sx = (-dz / length) * width;
    const sz = (dx / length) * width;
    const blocked = (ax, az) => this.bane.wallsBetween(ax, az, x, z) > 0;
    if (blocked(this.x, this.z) || blocked(this.x + sx, this.z + sz) || blocked(this.x - sx, this.z - sz)) return false;
    // Ingen snarveier over hull og portaler, eller tvers gjennom et skrått hjørne.
    for (let d = 0.1; d < length; d += 0.1) {
      const ax = this.x + (dx * d) / length;
      const az = this.z + (dz * d) / length;
      if (this.shut(Math.floor(ax / CELL), Math.floor(az / CELL)) || !this.bane.isInside(ax, az)) return false;
    }
    if (this.shut(Math.floor(x / CELL), Math.floor(z / CELL))) return false;
    if (this.bane.furniture && !this.bane.furniture.clear(this.x, this.z, x, z, ROOM)) return false;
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

  // Går den rette veien dit gjennom vann, når det ikke er etter deg og helst vil være tørt?
  wades(x, z) {
    if (!this.choices.dry || this.state === 'jager' || this.swimming) return false;
    const [dx, dz] = [x - this.x, z - this.z];
    const n = Math.ceil(Math.hypot(dx, dz) / 0.5);
    for (let i = 1; i <= n; i++) if (this.bane.waterAt(Math.floor((this.x + (dx * i) / n) / CELL), Math.floor((this.z + (dz * i) / n) / CELL))) return true;
    return false;
  }

  // Neste sted å gå mot for å komme til målet rundt hjørnene.
  next(goal) {
    const gx = Math.floor(goal.x / CELL);
    const gy = Math.floor(goal.z / CELL);
    const same = gx === Math.floor(this.x / CELL) && gy === Math.floor(this.z / CELL);
    if ((same && !this.shut(gx, gy)) || (this.clear(goal.x, goal.z) && !this.wades(goal.x, goal.z))) return goal;
    // Du står inntil et møbel. Da er det siste stykket for trangt til å gå fra rute til rute.
    const beside = this.bane.furniture?.way(this.bane, this, goal, this.choices.reach * 0.8, ROOM - 0.08);
    if (beside) return beside;
    if (!this.map || this.map.gx !== gx || this.map.gy !== gy) this.map = { gx, gy, steps: this.paths(gx, gy) };
    const { steps } = this.map;
    let x = Math.floor(this.x / CELL);
    let y = Math.floor(this.z / CELL);
    let best = null;
    for (let look = 0; look < 6; look++) {
      if (steps[cellIndex(x, y)] === 0) break;
      // Ruta med ild har ikke noe tall. Derfor velges naboen som er nærmest målet.
      const left = ([dx, dy]) => steps[cellIndex(x + dx, y + dy)];
      const [step] = SIDES.filter((d, side) => this.ways[cellIndex(x, y)] & (1 << side) && left(d) >= 0).sort((a, b) => left(a) - left(b));
      // Står du i en portal, stopper det foran og venter.
      if (!step || this.shut(x + step[0], y + step[1])) break;
      x += step[0];
      y += step[1];
      const spot = this.spot(x, y);
      if (best && (!this.clear(spot.x, spot.z) || this.wades(spot.x, spot.z))) break;
      best = spot;
    }
    // Står det for skjevt til å komme rett til neste rute, går det innom midten av sin egen først.
    if (best && !this.clear(best.x, best.z, 0.05)) {
      const own = this.spot(Math.floor(this.x / CELL), Math.floor(this.z / CELL));
      if (Math.hypot(own.x - this.x, own.z - this.z) > 0.05 && !this.partly(Math.floor(this.x / CELL), Math.floor(this.z / CELL))) return own;
    }
    // Klemt inne mellom møbler: da presser det seg forbi, heller enn å bli stående.
    if (!best && this.bane.furniture) {
      const [cx, cy] = [Math.floor(this.x / CELL), Math.floor(this.z / CELL)];
      const ways = SIDES.filter((d, side) => this.ways[cellIndex(cx, cy)] & (1 << side) && this.walkable(cx + d[0], cy + d[1]) && steps[cellIndex(cx + d[0], cy + d[1])] >= 0);
      const [way] = ways.sort((a, b) => steps[cellIndex(cx + a[0], cy + a[1])] - steps[cellIndex(cx + b[0], cy + b[1])]);
      if (way) return this.spot(cx + way[0], cy + way[1]);
    }
    return best;
  }

  sees(player) {
    if (player.hidden || player.sheltered) return false;
    if (this.hungry) return true;
    const away = Math.hypot(player.x - this.x, player.z - this.z);
    if (away > this.choices.sight) return false;
    if (this.bane.wallsBetween(this.x, this.z, player.x, player.z) || this.bane.furniture?.hides(this.x, this.z, player)) return player.running && away < this.choices.hearing;
    // Rygg mot deg: da må du være nær før det merker deg.
    const facing = (player.x - this.x) * Math.sin(this.turn) + (player.z - this.z) * Math.cos(this.turn);
    return facing > 0 || away < 3 || this.state === 'jager';
  }

  // player er { x, z, running }. Svarer ja når monsteret har tatt spilleren.
  update(delta, player) {
    if (this.state === 'borte') return false;
    const { walk, chase, memory, reach } = this.choices;
    this.wait -= delta;
    if (this.stun > 0) {
      this.stun -= delta;
      this.speed = 0;
      return false;
    }
    if (this.held) {
      this.speed = 0;
      this.y += (this.depth() - this.y) * Math.min(1, delta * 9);
      return false;
    }
    const calm = this.wait > 0;
    this.chased = this.state === 'jager' ? this.chased + delta : Math.max(0, this.chased - delta);
    if (this.fear > 0) {
      this.fear -= delta;
      if (this.state !== 'flykter') this.goal = this.farFrom(player);
      this.state = this.fear > 0 ? 'flykter' : 'lusker';
    } else if (this.tired > 0) {
      this.tired -= delta;
    } else if (this.chased > this.choices.stamina && !this.hungry) {
      // Det gir opp for en stund og går hjem.
      this.chased = 0;
      this.tired = this.choices.breath;
      this.state = 'lusker';
      this.goal = { ...this.lair };
    } else if (!calm && this.sees(player)) {
      // Oppdager det deg på nært hold, stivner det et øyeblikk. Da rekker du å snu.
      if (this.choices.restless && this.state !== 'jager' && Math.hypot(player.x - this.x, player.z - this.z) < STARTLES) this.notice = this.choices.notice;
      this.state = 'jager';
      this.lost = this.bored = 0;
      this.stalks = false;
      this.goal = { x: player.x, z: player.z };
    } else if (this.state === 'jager') {
      this.lost += delta;
      // Rett etter at du forsvant, vet det fortsatt omtrent hvor du er.
      if (this.lost < this.choices.scent) this.goal = { x: player.x, z: player.z };
      // Det gir ikke opp med en gang, men leter rundt der det så deg sist.
      if (this.lost > memory) { this.state = 'lusker'; this.goal = this.choices.restless ? this.near(this.goal ?? player, 1, 2) : null; this.bored = this.choices.restless * 0.4; }
    } else if (this.choices.restless && !calm) this.stalk(delta, player);
    if (this.notice > 0) {
      this.notice -= delta;
      this.speed = 0;
      const turn = Math.atan2(player.x - this.x, player.z - this.z) - this.turn;
      this.turn += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, delta * 7);
      return false;
    }
    if (!this.goal || Math.hypot(this.goal.x - this.x, this.goal.z - this.z) < 0.3) this.goal = this.somewhere(player);

    // Er det ikke dets tur, går det i ring rundt deg i stedet.
    const waiting = this.state === 'jager' && this.ring;
    if (waiting) this.goal = { x: this.ring.x, z: this.ring.z };

    // Veien velges noen ganger i sekundet, og når det er framme ved forrige punkt.
    this.think -= delta;
    if (this.think <= 0 || !this.spotted || Math.hypot(this.spotted.x - this.x, this.spotted.z - this.z) < 0.05) {
      this.think = THINK * (0.8 + 0.4 * Math.random());
      this.spotted = this.goal && this.next(this.goal);
    }
    const spot = this.goal && this.spotted;
    let wanted = this.state === 'lusker' && this.tired <= 0 ? (this.stalks ? HASTE * walk : walk) : chase * (this.haste ?? 1); // haste er for en rasende boss
    // Er du langt foran, tar det igjen noe av det. På nært hold er farten som før, så du rekker å svinge unna.
    if (this.choices.rush && this.state === 'jager') wanted *= 1 + this.choices.rush * Math.min(1, Math.max(0, (Math.hypot(player.x - this.x, player.z - this.z) - RUSHES[0]) / (RUSHES[1] - RUSHES[0])));
    this.y += (this.depth() - this.y) * Math.min(1, delta * (this.swimming ? 4 : 9));
    if (this.swimming) wanted *= this.choices.swim;
    else if (this.bane.waterAt(Math.floor(this.x / CELL), Math.floor(this.z / CELL))) wanted *= 0.7;
    if (!spot) { wanted = 0; this.goal = this.spotted = null; }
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
    if (waiting) { // ser på deg mens det går sidelengs
      const turn = Math.atan2(player.x - this.x, player.z - this.z) - this.turn;
      this.turn += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, delta * 9);
    }
    return !calm && !waiting && this.state === 'jager' && !player.sheltered && !player.hidden && Math.hypot(player.x - this.x, player.z - this.z) < reach + (this.swimming ? 0.4 : 0)
      && !this.bane.wallsBetween(this.x, this.z, player.x, player.z);
  }

  // Har det ikke sett deg på en stund, går det dit du er. Det vet ikke nøyaktig hvor, men nær nok til at du må passe deg.
  stalk(delta, player) {
    this.bored += delta;
    if (this.bored < this.choices.restless || player.hidden || player.sheltered) { this.stalks = false; return; }
    if (this.stalks && this.goal && (this.scent -= delta) > 0) return;
    const goal = this.near(player, 0, 2);
    this.stalks = Boolean(goal);
    this.scent = 4;
    if (goal) this.goal = goal;
  }

  // Dyttes bakover, bort fra (x, z), til det møter en vegg.
  knock(x, z, far) {
    this.spotted = null;
    const away = Math.hypot(this.x - x, this.z - z) || 1;
    const dx = (this.x - x) / away;
    const dz = (this.z - z) / away;
    for (let d = 0; d < far; d += 0.2) {
      if (!this.clear(this.x + dx * 0.2, this.z + dz * 0.2)) break;
      this.x += dx * 0.2;
      this.z += dz * 0.2;
    }
  }

  // Et tilfeldig sted som er mellom least og most ruter å gå fra spilleren.
  near(player, least, most) {
    const steps = this.distances(Math.floor(player.x / CELL), Math.floor(player.z / CELL));
    const places = [...steps.keys()].filter((i) => steps[i] >= least && steps[i] <= most && this.bane.waterAt(i % SIZE, Math.floor(i / SIZE)) < 2);
    if (!places.length) return null;
    const i = places[Math.floor(Math.random() * places.length)];
    return this.spot(i % SIZE, Math.floor(i / SIZE));
  }

  // Går bort fra deg i så mange sekunder, uten å gå forbi deg, og ser deg ikke så lenge.
  leave(player, seconds) {
    const steps = this.distances(Math.floor(this.x / CELL), Math.floor(this.z / CELL));
    const yours = this.distances(Math.floor(player.x / CELL), Math.floor(player.z / CELL));
    let best = -1;
    for (const [i, n] of steps.entries()) if (n >= 0 && n < 16 && n < yours[i] && (best < 0 || yours[i] > yours[best])) best = i;
    Object.assign(this, { state: 'lusker', wait: seconds, stalks: false, bored: 0, lost: 0, notice: 0, spotted: null });
    if (best >= 0) this.goal = this.spot(best % SIZE, Math.floor(best / SIZE));
  }

  // Et sted så langt fra deg som mulig.
  farFrom(player) {
    const steps = this.distances(Math.floor(this.x / CELL), Math.floor(this.z / CELL));
    let best = null;
    for (const [i, n] of steps.entries()) {
      if (n < 0 || n > 14) continue;
      const at = this.spot(i % SIZE, Math.floor(i / SIZE));
      at.away = Math.hypot(at.x - player.x, at.z - player.z);
      if (!best || at.away > best.away) best = at;
    }
    return best;
  }

  // Du skrudde på lyset. Da står det plutselig nærmere, målt langs veien det må gå for å nå deg.
  // Svarer med hvor mange meter det flyttet seg.
  approach(player) {
    if (this.state === 'borte') return 0;
    let left = this.choices.closer;
    for (let i = 0; i < 12 && left > 0.001; i++) {
      const spot = this.next({ x: player.x, z: player.z });
      if (!spot) break;
      const dx = spot.x - this.x;
      const dz = spot.z - this.z;
      const away = Math.hypot(dx, dz);
      // Det havner aldri inni deg.
      const go = Math.min(left, spot.x === player.x && spot.z === player.z ? away - 0.6 : away);
      if (go < 0.001) break;
      this.x += (dx / away) * go;
      this.z += (dz / away) * go;
      this.turn = Math.atan2(dx, dz);
      left -= go;
    }
    this.y = this.depth();
    this.spotted = null;
    this.speed = 0;
    return this.choices.closer - left;
  }

  // Et sted å luske til. Det trekker mot der du er, men holder seg helst i sin egen del av kartet.
  somewhere(player) {
    const steps = this.distances(Math.floor(this.x / CELL), Math.floor(this.z / CELL));
    let best = null;
    const places = [...steps.keys()].filter((i) => steps[i] > 1 && !(this.choices.dry && this.bane.waterAt(i % SIZE, Math.floor(i / SIZE))));
    for (let i = 0; i < 6 && places.length; i++) {
      const spot = places[Math.floor(Math.random() * places.length)];
      const at = this.spot(spot % SIZE, Math.floor(spot / SIZE));
      at.away = 0.5 * Math.hypot(at.x - player.x, at.z - player.z) + 0.6 * Math.hypot(at.x - this.lair.x, at.z - this.lair.z) + Math.random() * 14;
      if (!best || at.away < best.away) best = at;
    }
    return best;
  }
}
