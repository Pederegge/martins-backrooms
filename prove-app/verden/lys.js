// Regner ut lyset én gang når banen åpnes. Da slipper brillene å gjøre det mens man spiller.
import { BULBS } from './plantegning.js';
import { sealed } from './laaser.js';
import { CELL, HEIGHT, LAMP_COLOURS, SEA } from './bane.js';

// Farger lyset som spretter tilbake fra gulv og vegger i hver romtype.
const BOUNCE = [null, [1, 0.8, 0.46], [0.86, 1, 0.98], [1, 0.97, 0.92], [1, 0.84, 0.72], [0.7, 1, 0.86], [0.7, 1, 0.6], [1, 0.8, 0.6], [1, 0.8, 0.55], [0.95, 1, 0.98]];
const REACH = 11; // så langt når en lampe, i meter
const CORNERS = [[-0.4, -0.2], [0.4, -0.2], [-0.4, 0.2], [0.4, 0.2]]; // fire punkter på lampen gir myke skygger
const POOL = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]; // og flekken på gulvet under den er større

const PEARLY = [[0.42, 0.88, 1], [1, 0.62, 0.88], [0.55, 1, 0.75], [1, 0.72, 0.3], [0.75, 0.6, 1]]; // perlene i havet, i samme rekkefølge som i dypet.js

// Lamper som flimrer, er delt i to grupper, så de ikke blinker i takt.
export const STEADY = 0;
export const FLICKER_A = 1;
export const FLICKER_B = 2;
export const FIRE = 3;

// Fargen på væsken i en tank på romskipet. i er nummeret i bane.things.
export const tankColour = (i) => (i % 3 ? [0.1, 0.62, 0.5] : [0.4, 0.2, 0.7]);

// Fargen på lyset i rommet bak en rute. Den er den samme som i ombord.js.
export const glassColour = (seed) => ((seed * 3.7) % 1 < 0.6 ? [0.5, 0.85, 0.8] : [0.85, 0.75, 0.5]);

export function lampGroup(lamp) {
  if (lamp.mode !== 'flimrer') return STEADY;
  return (lamp.x * 7 + lamp.y * 13) % 2 ? FLICKER_A : FLICKER_B;
}

// Skumringen ute: litt lys fra hele himmelen, og litt mer fra den ene siden.
const DUSK = [0.075, 0.115, 0.1];
const FROM = [0.45, 0.8, -0.4];
export function dusk(nx, ny, nz, open = 1) {
  const level = nx || ny || nz ? 0.55 + 0.45 * ny + 1.1 * open * Math.max(0, nx * FROM[0] + ny * FROM[1] + nz * FROM[2]) : 1;
  return DUSK.map((c) => c * level);
}

const smooth = (v) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };

export class Light {
  constructor(bane) {
    this.bane = bane;
    this.sources = [];
    this.spots = []; // lyskastere som flytter seg, se lyskaster.js
    let pearls = 0;
    for (const t of bane.things) {
      if (!bane.floorAt(t.x, t.y)) continue;
      const x = (t.x + 0.5) * CELL;
      const z = (t.y + 0.5) * CELL;
      const ground = bane.groundAt(x, z);
      const low = ground - bane.deepAt(x, z);
      const sea = bane.depthAt(t.x, t.y) === SEA;
      if (t.type === 'lampe' && t.mode !== 'odelagt') {
        const rgb = LAMP_COLOURS[t.colour].rgb;
        const tint = BOUNCE[bane.floorAt(t.x, t.y)];
        const group = lampGroup(t);
        // Under vann er det langt til bunnen, så lampene der er mye sterkere, og lyset fra hullene blir grønt på veien ned.
        if (sea) this.sources.push({ x, z, y: ground - 0.3, rgb: bane.airAt(t.x, t.y) ? rgb.map((c, i) => c * [0.45, 1, 0.9][i]) : rgb, group, power: bane.airAt(t.x, t.y) ? 70 : 44, soft: 14, down: null, reach: 14, corners: CORNERS });
        if (sea && !bane.airAt(t.x, t.y)) continue;
        this.sources.push({ x, z: z - 0.25, y: ground + HEIGHT - 0.03, rgb, group, power: 7, down: true, corners: CORNERS });
        // Lyset spretter i gulvet og treffer taket og veggene nedenfra.
        this.sources.push({ x, z, y: ground + 0.25, rgb: rgb.map((c, i) => c * tint[i]), group, power: 2.4, down: false, corners: POOL });
      }
      // På havbunnen lyser perlene og boblene opp det som ligger rundt.
      // Fargen er den samme som på søylen over perlen. key og soft er slik at armene dine ikke blir hvite når du strekker dem mot den.
      if (sea && ((t.type === 'perle' && !t.borne) || t.type === 'bobler')) this.sources.push({ x, z, y: low + 1.6, rgb: t.type === 'perle' ? PEARLY[pearls++ % PEARLY.length] : [0.2, 0.5, 0.6], group: STEADY, power: t.type === 'perle' ? 13 : 7, soft: t.type === 'perle' ? 9 : 3, key: t.type === 'perle' ? 0.3 : 1, down: null, reach: 13, corners: [[0, 0]] });
      if (t.type === 'portal') {
        this.sources.push({ x, z, y: low + 1.3, rgb: t.rgb ?? LAMP_COLOURS[t.colour].rgb, group: STEADY, power: sea ? 14 : t.gate ? (sealed(t) ? 0.3 : 1.5) : t.glow ?? 2.4, down: null, corners: [[0, 0]] });
      }
      if (t.type === 'tank') this.sources.push({ x, z, y: low + 1, rgb: tankColour(bane.things.indexOf(t)), group: STEADY, power: 1.6, down: null, reach: 5, corners: [[0, 0]] });
      if (t.type === 'ild') {
        this.sources.push({ x, z, y: ground + 1.35, rgb: [1, 1, 1], group: FIRE, power: 4.2, down: null, corners: [[-0.15, 0], [0.15, 0]] });
      }
    }
    if (bane.things.some((t) => t.gate)) for (const { at: [x, y, z], rgb, power } of BULBS) this.sources.push({ x, y, z, rgb, group: STEADY, power, soft: 1.2, down: null, reach: 8, corners: [[0, 0]] });
    // Rommene bak rutene på skipet lyser inn, og så gjør viftene.
    for (const w of bane.fittings?.windows ?? []) {
      const out = [Math.sin(w.turn), Math.cos(w.turn)];
      this.sources.push({ x: w.x + out[0] * 0.5, z: w.z + out[1] * 0.5, y: 1.45, rgb: w.view ? glassColour(w.seed) : [0.3, 0.42, 0.7], group: STEADY, power: w.view ? 2.6 : 1.1, down: null, reach: 7, corners: [[0, 0]] });
    }
    for (const f of bane.fittings?.fans ?? []) this.sources.push({ x: f.x + Math.sin(f.turn) * 0.7, z: f.z + Math.cos(f.turn) * 0.7, y: 1.7, rgb: [0.75, 0.88, 1], group: STEADY, power: 2.6, down: null, reach: 7, corners: [[0, 0]] });
    this.houses = bane.things.filter((t) => t.type === 'hus' && bane.floorAt(t.x, t.y) && !bane.outdoorsAt(t.x, t.y)).map((t) => ({
      x0: t.x * CELL, x1: (t.x + t.w) * CELL, z0: t.y * CELL, z1: (t.y + t.h) * CELL,
      top: bane.groundAt((t.x + t.w / 2) * CELL, (t.y + t.h / 2) * CELL) + t.floors * HEIGHT + 0.8,
    }));
    // Hver rute husker hvilke lyskilder som er nære nok.
    this.near = new Map();
  }

  nearby(x, z) {
    const key = Math.floor(x / CELL) * 1000 + Math.floor(z / CELL);
    let list = this.near.get(key);
    if (!list) {
      const cx = (Math.floor(x / CELL) + 0.5) * CELL;
      const cz = (Math.floor(z / CELL) + 0.5) * CELL;
      list = this.sources.filter((s) => Math.hypot(s.x - cx, s.z - cz) < (s.reach ?? REACH) + CELL);
      this.near.set(key, list);
    }
    return list;
  }

  // Hvor mye av sola når fram hit, fra 0 til 1. Himmelen er overskyet, så skyggene fra husene er myke i kanten.
  open(x, y, z, nx = 0, nz = 0) {
    if (!this.houses.length) return 1;
    let sum = 0;
    for (const [dx, dz] of [[-0.45, -0.2], [0.45, 0.2], [-0.2, 0.45], [0.2, -0.45]]) sum += this.reaches(x + dx + nx * 0.5, y, z + dz + nz * 0.5); // ut fra veggen, så den ikke skygger for seg selv
    return sum / 4;
  }

  // Går strålen mot sola fri av husene?
  reaches(x, y, z) {
    for (const h of this.houses) {
      // Hvor strålen mot sola går inn i og ut av huset.
      let near = 0.05;
      let far = 40;
      for (const [from, way, low, high] of [[x, FROM[0], h.x0, h.x1], [z, FROM[2], h.z0, h.z1], [y, FROM[1], -2, h.top]]) {
        const [a, b] = [(low - from) / way, (high - from) / way];
        near = Math.max(near, Math.min(a, b));
        far = Math.min(far, Math.max(a, b));
      }
      if (near < far) return 0;
    }
    return 1;
  }

  // De to lampene som lyser sterkest på en figur her. De når lenger enn på vegger og gulv, så figurene skiller seg fra mørket.
  strongest(x, y, z) {
    const found = [];
    for (const s of this.sources) {
      if (s.out || s.down === false || s.y - y > 12) continue; // gjenskinnet fra gulvet er ingen lampe
      const squared = (s.x - x) ** 2 + (s.y - y) ** 2 + (s.z - z) ** 2;
      const reach = (s.reach ?? REACH) * 1.7;
      if (squared > reach * reach) continue;
      const amount = ((s.key ?? 1) * s.power * (1 - Math.sqrt(squared) / reach)) / (squared * 0.35 + 5);
      if (amount > 0.02) found.push({ s, amount });
    }
    found.sort((a, b) => b.amount - a.amount);
    const out = [];
    for (const s of this.spots) {
      const amount = s.power * (1 - smooth((Math.hypot(x - s.at.x, z - s.at.z) / s.wide - 0.6) / 0.7));
      if (amount > 0.05 && !out.length) out.push({ x: s.x, y: s.y, z: s.z, group: s.group, amount, rgb: s.rgb });
    }
    for (const { s, amount } of found) {
      if (this.bane.wallsBetween(x, z, s.x, s.z)) continue;
      out.push({ x: s.x, y: s.y, z: s.z, group: s.group, amount, rgb: s.group === FIRE ? [1, 0.56, 0.26] : s.rgb });
      if (out.length === 2) break;
    }
    return out;
  }

  // Lyset i ett punkt på en flate. Svaret er [fast rgb, gruppe A rgb, gruppe B rgb, ild].
  at(x, y, z, nx, ny, nz) {
    const out = new Float32Array(10);
    if (this.bane.outdoorsAt(Math.floor(x / CELL), Math.floor(z / CELL))) out.set(dusk(nx, ny, nz, this.open(x, y, z, nx, nz)));
    for (const s of this.nearby(x, z)) {
      const dx = s.x - x;
      const dy = s.y - y;
      const dz = s.z - z;
      const squared = dx * dx + dy * dy + dz * dz;
      const reach = s.reach ?? REACH;
      if (squared > reach * reach) continue;
      const distance = Math.sqrt(squared);
      // Uten retning (nx, ny og nz er 0) får punktet lys fra alle kanter, som røyk og vann.
      const facing = nx || ny || nz ? (dx * nx + dy * ny + dz * nz) / distance : 0.5;
      if (facing <= 0) continue;
      let sent = 1;
      if (s.down === true) sent = Math.max(0, dy / distance) * 0.8 + 0.2;
      if (s.down === false) sent = Math.max(0, -dy / distance) * 0.7 + 0.3;
      let seen = 0;
      for (const [ox, oz] of s.corners) {
        if (!this.bane.wallsBetween(x, z, s.x + ox, s.z + oz)) seen++;
      }
      if (!seen) continue;
      const fade = (1 - distance / reach) ** 2 * (seen / s.corners.length);
      const amount = (s.power * facing * sent * fade) / (squared + (s.soft ?? 1.3));
      if (s.group === FIRE) out[9] += amount;
      else for (let c = 0; c < 3; c++) out[s.group * 3 + c] += amount * s.rgb[c];
    }
    return out;
  }
}
