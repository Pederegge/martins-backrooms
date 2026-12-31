// Den store jungelen som bane i Sandbox. Kartet, trærne og vannet er de samme som i villmark.js, i den lette utgaven uten hinderløypa og lyktebyen.
// Her får den det lekene, monstrene og apene spør om: hvor høyt gulvet er der de er, hva som er i veien, og hvordan man finner fram.
// Woods er det som er i veien, Trails er veien fra sted til sted, og Wilds er det som lever der: lianene, soppene som spretter, dyrene og dag og natt.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { Bounce } from './sprett.js';
import { Levels, OVER } from './duellhoyder.js';
import { Nightfall } from './villnatt.js';
import { Slings } from './slenge.js';
import { Terrain } from './terreng.js';
import { Critters } from './villdyr.js';
import { air } from './ruinlys.js';
import { outside } from './vakter.js';
import { CAMP, LAGOON, LONG, MUSHROOMS, ROOF, ROPES, WIDE, Wild, wildMap } from './villmark.js';

const [START, GATE, ONWARD] = [{ x: 38, y: 42, turn: 0 }, { x: 38, y: 46, turn: 0 }, { x: 44, y: 40 }]; // ruter
const FAR = 260;       // så langt ser du
const STEP = 0.6;      // så høyt over føttene er noe du kan stige opp på
const ROOM = 0.31;     // fra midten av kroppen til en stamme
const RISE = 0.5;      // så bratt kan det være på 0,4 meter
const LOOK = 9;        // så mange ruter fram ses det etter en snarvei
const [HURRY, EASY] = [11, 0.3]; // faller du fortere enn dette, øker farten saktere, som i jungelen ellers
const TURNS = 14;      // så mye fortere går skumringen når dere bytter mellom dag og natt
const [DAY, DUSK, NIGHT, DAWN] = [0, 1, 5, 6]; // stegene i villnatt.js
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];

// Stedene, i meter. places er der du og apene kommer inn, og resten er det som ligger framme.
const PLACES = [[76, 88], [62, 82], [50, 76], [32, 72], [84, 80], [98, 108], [86, 96], [66, 96], [52, 104], [70, 63], [66, 57], [106, 64], [108, 86], [29, 96], [44, 106], [110, 106], [90, 66], [26, 60]];
const LIES = {
  ammo: [[80, 76], [58, 80], [40, 72], [92, 102], [60, 100], [72, 66], [107, 72], [30, 90]], nuts: [[66, 84], [104, 110], [48, 104], [86, 76]], bananas: [[70, 60], [108, 94], [34, 66]],
  pines: [[46, 74], [94, 106], [104, 64]], spears: [[56, 102], [109, 80]], bow: [[66, 92]], sword: [[36, 104]], hammer: [[24, 68]], shield: [[88, 98]], bazooka: [[36, 78]], gatling: [[108, 112]], mines: [[62, 98]], gas: [[82, 92]],
};

const V = (...a) => new THREE.Vector3(...a);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Stammene, og fjellet og ruinen. Deg selv holder jungelen styr på, så her skyves ingen.
class Woods extends Levels {
  constructor(boxes, bane) { super(boxes, bane); this.soft = true; }

  around(x, z) {
    const key = Math.floor(z / CELL) * 1000 + Math.floor(x / CELL);
    let list = this.near.get(key);
    if (!list) {
      const [cx, cz] = [(Math.floor(x / CELL) + 0.5) * CELL, (Math.floor(z / CELL) + 0.5) * CELL];
      this.near.set(key, list = this.boxes.filter((b) => Math.hypot(b.x - cx, b.z - cz) < b.far + 3));
    }
    return list;
  }

  touches(x, y, z, room = 0.05) { return super.touches(x, y, z, room) || this.bane.solidAt(x, y, z) || y < this.bane.earth(x, z) - 0.02; }

  passes(ax, az, bx, bz, room, low, top) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.4));
    for (let k = 1; k <= n; k++) {
      const [x, z] = [ax + (bx - ax) * k / n, az + (bz - az) * k / n];
      if (this.around(x, z).some((b) => b.high > low + OVER && (b.lift ?? -Infinity) < top + 1 && Woods.distance(b, x, z) < room && Woods.distance(b, ax, az) > Woods.distance(b, x, z))) return false;
    }
    return true;
  }

  push(x, z) { return { x, z }; }

  crowded() { return new Set(); }

  clear() { return true; }

  way() { return null; }
}

// Veien for dem som går på bakken: ruter på to meter, utenom trærne, vannet og det som er for bratt.
export class Trails {
  constructor(bane) {
    Object.assign(this, { bane, fires: new Set(), wide: bane.wide, x: 0, y: 0, z: 0, maps: new Map() });
    const all = bane.wide * bane.long;
    this.high = new Float32Array(all).fill(NaN);
    this.ways = new Uint8Array(all);
    const doors = bane.things.filter((t) => t.type === 'portal');
    for (let i = 0; i < all; i++) {
      const [cx, cz] = [i % this.wide, Math.floor(i / this.wide)];
      const [x, z] = [(cx + 0.5) * CELL, (cz + 0.5) * CELL];
      if (!bane.floorAt(cx, cz) || bane.waterAt(cx, cz) > 1 || doors.some((t) => t.x === cx && t.y === cz)) continue;
      const y = bane.lofts.solid(x, z);
      if (!bane.furniture.stands(x, y, z, ROOM)) this.high[i] = y;
    }
    for (let i = 0; i < all; i++) if (!Number.isNaN(this.high[i])) SIDES.forEach((d, side) => { const to = i + d[0] + d[1] * this.wide; if (to >= 0 && to < all && !Number.isNaN(this.high[to]) && this.clear(this.spot(i), this.spot(to))) this.ways[i] |= 1 << side; });
  }

  spot(i) { return { x: (i % this.wide + 0.5) * CELL, y: this.high[i], z: (Math.floor(i / this.wide) + 0.5) * CELL }; }

  flood(start) {
    const out = new Int16Array(this.ways.length).fill(-1);
    if (start < 0) return out;
    const queue = [start];
    out[start] = 0;
    for (const at of queue) SIDES.forEach((d, side) => { const to = at + d[0] + d[1] * this.wide; if (this.ways[at] & (1 << side) && out[to] < 0) { out[to] = out[at] + 1; queue.push(to); } });
    return out;
  }

  // Den nærmeste ruta man kan gå fra, eller -1.
  cell(x, z, y) {
    const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    let [best, near] = [-1, Infinity];
    for (let j = Math.max(0, cz - 2); j <= Math.min(this.bane.long - 1, cz + 2); j++) for (let i = Math.max(0, cx - 2); i <= Math.min(this.wide - 1, cx + 2); i++) {
      const at = j * this.wide + i;
      if (!this.ways[at]) continue;
      const far = Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - z) + (y === undefined ? 0 : Math.max(0, Math.abs(this.high[at] - y) - 0.6));
      if (far < near) [best, near] = [at, far];
    }
    return best;
  }

  steps(to) {
    let steps = this.maps.get(to);
    if (steps) return steps;
    if (this.maps.size > 24) this.maps.delete(this.maps.keys().next().value);
    this.maps.set(to, steps = this.flood(to));
    return steps;
  }

  reached(x, z) { const steps = this.steps(this.cell(x, z)); return [...steps.keys()].filter((i) => steps[i] > 0).map((i) => this.spot(i)); }

  ranges(p) {
    const steps = this.steps(this.cell(p.x, p.z, p.y));
    return (to) => { const at = this.cell(to.x, to.z, to.y); return at < 0 ? -1 : steps[at]; };
  }

  // Er det fritt å gå rett bort dit, uten å falle ned et sted eller gå ut i det dype?
  clear(a, b, room = ROOM) {
    const { bane } = this;
    const long = gap(a, b);
    const n = Math.max(1, Math.ceil(long / 0.4));
    let y = a.y ?? bane.lofts.solid(a.x, a.z);
    const from = y;
    for (let k = 1; k <= n; k++) {
      const [x, z] = [a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n];
      if (!bane.isInside(x, z) || bane.waterAt(Math.floor(x / CELL), Math.floor(z / CELL)) > 1) return false;
      const now = bane.floorFor(x, z, y);
      if (Math.abs(now - y) > RISE) return false;
      y = now;
    }
    return bane.furniture.passes(a.x, a.z, b.x, b.z, room, Math.min(from, y), Math.max(from, y));
  }

  next(goal, from = this) {
    const me = { x: from.x, y: from.y, z: from.z };
    if (gap(me, goal) < 24 && this.clear(me, goal, ROOM - 0.03)) return goal;
    const steps = this.steps(this.cell(goal.x, goal.z, goal.y));
    let at = this.cell(me.x, me.z, me.y);
    if (at < 0 || steps[at] < 0) return null;
    let best = this.spot(at);
    for (let n = 0; n < LOOK && steps[at] > 0; n++) {
      const side = SIDES.findIndex((d, i) => this.ways[at] & (1 << i) && steps[at + d[0] + d[1] * this.wide] === steps[at] - 1);
      if (side < 0) break;
      at += SIDES[side][0] + SIDES[side][1] * this.wide;
      const p = this.spot(at);
      if (!this.clear(me, p, ROOM - 0.03) && n) break;
      best = p;
    }
    return best;
  }

  // Et tilfeldig sted mellom least og most meter fra p.
  spotNear(p, least, most) {
    const steps = this.steps(this.cell(p.x, p.z, p.y));
    for (let i = 0; i < 30; i++) {
      const [a, r] = [Math.random() * 6.283, least + (most - least) * Math.random()];
      const at = this.cell(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r);
      if (at >= 0 && steps[at] > 0) return this.spot(at);
    }
    return null;
  }

  // Monstrene er laget for banene med rom. Her finner de veien mellom trærne i stedet.
  lead(hunter) {
    const me = () => ({ x: hunter.x, y: hunter.y, z: hunter.z });
    Object.assign(hunter, {
      next: (goal) => this.next(goal, me()),
      clear: (x, z) => this.clear(me(), { x, z }),
      // Et snilt monster holder seg i nærheten av deg. Et sultent leter seg helt fram, for i skogen ser det deg sjelden på avstand.
      somewhere: () => {
        const { head } = this.bane.game, far = gap(head, hunter);
        if (hunter.seeks?.()) return this.spotNear({ x: head.x, z: head.z }, 0, 5) || this.spotNear(me(), 5, 18);
        return (far > 26 && this.spotNear({ x: head.x, z: head.z }, 4, 16)) || this.spotNear(me(), 5, 18);
      },
      near: (p, least, most) => this.spotNear(p, least * CELL, Math.max(2, most * CELL)),
      farFrom: (p) => { const way = Math.atan2(hunter.x - p.x, hunter.z - p.z); for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) { const at = this.cell(hunter.x + Math.sin(way + off) * 14, hunter.z + Math.cos(way + off) * 14); if (at >= 0) return this.spot(at); } return null; },
    });
  }

  free(hunter) { for (const name of ['next', 'clear', 'somewhere', 'near', 'farFrom', 'seeks']) delete hunter[name]; }
}

// Banen, slik build() i duellbaner.js svarer for de andre. to er den neste banen.
export async function build(id, name, to = null) {
  const bane = await wildMap({ name, key: 'sandbox', start: START, gate: GATE, chapter: null });
  bane.wilds = (range) => new Wilds(range);
  bane.messy = { x: CAMP.x, z: CAMP.z, r: 9 }; // bålet og stokkene
  bane.field = { x: 32, z: 72 }; // lysningen. Der er det flatt og åpent nok til fotball
  if (to) bane.things.push({ type: 'portal', ...ONWARD, turn: 2, colour: 'gronn', to: 'sandbox', ground: to, onward: true });

  // Alle de andre banene svarer ut fra hvor føttene er. Jungelen svarer ut fra øynene.
  const { floorFor, ceilingAt } = Wild.prototype;
  bane.groundAt = (x, z) => floorFor.call(bane, x, z, bane.eyes());
  bane.floorFor = (x, z, from) => floorFor.call(bane, x, z, from + STEP);
  bane.floorUnder = (x, z, from) => bane.floorFor(x, z, from - 0.2);
  bane.roofOver = (x, z, from) => Math.min(ROOF, ceilingAt.call(bane, x, z, from + 0.3));
  const solid = (x, z) => {
    let high = bane.floorFor(x, z, bane.earth(x, z));
    for (const p of bane.close(x, z)?.pieces ?? []) if (p.solid && !(p.thick < 20) && x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) high = Math.max(high, Terrain.heightOf(p, x, z));
    return high;
  };
  bane.lofts = {
    list: [], at: () => null, solid, floor: bane.floorFor, roof: (x, z, from) => ceilingAt.call(bane, x, z, from + 0.3),
    // Et dekk mellom to punkter.
    between(a, b) {
      if (Math.abs(a.y - b.y) < 1e-4) return false;
      return (bane.close(b.x, b.z)?.pieces ?? []).some((p) => { const h = Terrain.heightOf(p, b.x, b.z); return (a.y > h) !== (b.y > h) && b.x > p.x0 && b.x < p.x1 && b.z > p.z0 && b.z < p.z1; });
    },
  };

  const at = ([x, z]) => ({ x, y: 0, z });
  const start = { x: (START.x + 0.5) * CELL, z: (START.y + 0.5) * CELL };
  start.y = bane.earth(start.x, start.z);
  const lists = { places: PLACES.map(at), doors: PLACES.slice(3).map(at), golden: PLACES.slice(0, 2).map(at), pickups: Object.entries(LIES).flatMap(([kind, list]) => list.map((c) => ({ kind, up: false, ...at(c) }))) };
  bane.duel = {
    key: id, id, name, wet: true, bubble: false, crates: [], fences: [], decks: [], lofts: bane.lofts, ropes: [], lookouts: [], slopes: [], walls: [], mood: 'jungeldag',
    start, sign: { x: start.x, y: start.y, z: start.z - 3 }, middle: { x: WIDE / 2, z: LONG / 2 }, ...lists,
  };

  const own = bane.build;
  bane.build = async (renderer) => {
    const world = await own(renderer);
    world.light ??= outside; // figurene får lyset fra sola og himmelen
    bane.furniture = new Woods([...bane.all].filter((t) => !t.stand && t.top > (t.low ?? -9) + 0.2).map((t) => ({ x: t.x, z: t.z, turn: 0, wide: t.r * 1.8, deep: t.r * 1.8, high: t.top, ...(t.low > bane.earth(t.x, t.z) + 0.6 && { lift: t.low }) })), bane);
    const guide = bane.duel.guide = new Trails(bane);
    const taken = new Set();
    for (const [name, list] of Object.entries(lists)) for (const p of list) {
      let cell = guide.cell(p.x, p.z);
      if (name === 'pickups' && taken.has(cell)) cell = guide.cell(p.x + CELL, p.z + CELL);
      if (name === 'pickups') taken.add(cell);
      if (cell >= 0) Object.assign(p, guide.spot(cell));
    }
    return world;
  };
  return bane;
}

// Det levende i jungelen: lianene, soppene, dyrene, bålet og dag og natt.
export class Wilds {
  constructor(range) {
    const { game, bane } = range;
    Object.assign(this, { range, game, bane, group: range.group, time: 0, stood: null });
    this.far = game.camera.far;
    game.camera.far = FAR;
    game.camera.updateProjectionMatrix();
    bane.game = game;
    bane.trunks = [];
    bane.eyes = () => Math.max(game.aloft, (this.stood ?? -Infinity) + 0.45); // huker du deg ned på noe, står du fortsatt på det
    this.night = new Nightfall(this, (step) => (step === DAY || step === NIGHT ? 0 : TURNS));
    this.night.told = true;
    this.night.strike = (hard = 0.7) => { this.rings(hard); };
    this.night.relamp([]);
    this.bounce = new Bounce(game, bane, {
      targets: [...bane.all].filter((t) => t.bounce),
      hit: ({ x, z }) => { const i = MUSHROOMS.findIndex(([a, b]) => a === x && b === z); if (i >= 0) bane.scenery.mushrooms.hit(i, air.uTime.value); },
    });
    this.critters = new Critters(this);
    for (const m of [this.critters.mesh, this.critters.fish]) bane.rests.add(m, LAGOON.x, LAGOON.z, 44);
  }

  // Lianene. Duel legger bort sine egne når den er ferdig med å sette opp banen, så de kommer etter.
  ropes() { return new Slings(this.game, this.group, ROPES, this.bane.vines); }

  get dark() { return this.night.step >= DUSK && this.night.step <= NIGHT; }

  set dark(on) { if (on !== this.dark) this.night.to(on ? DUSK : DAWN, 0); }

  // Gongen i leiren bytter mellom dag og natt, for alle.
  rings(hard) {
    if (this.night.ring > 1.2) return;
    this.night.ring = 2.4;
    const { x, y, z } = this.night.gong.position;
    this.game.sound?.from('metall', [x, y + 1.25, z], { level: 0.9 + 0.5 * hard, rate: 0.42, reach: 8 });
    this.game.shudder?.(0.9, 260);
    this.range.set({ dark: !this.dark });
  }

  // På skjerm slår klikket på gongen.
  click() {
    const { game, night } = this;
    if (game.inVR || !night.near || V(night.gong.position.x, night.gong.position.y + 1.25, night.gong.position.z).sub(game.head).normalize().dot(game.forward) < 0.85) return false;
    this.rings(0.7);
    return true;
  }

  // Det er langt ned fra trærne, og et langt fall skal være snilt mot magen.
  get soft() {
    const { game } = this;
    return (game.inVR ? -game.arms.velocity.y : game.fallSpeed || 0) > HURRY && !game.homing ? EASY : 1;
  }

  update(delta) {
    const { game, bane } = this;
    const { head } = game;
    this.time += delta;
    bane.gather(head.x, head.z, game.inVR ? undefined : head.y);
    const base = bane.groundAt(head.x, head.z);
    bane.on = bane.trunks.find((t) => t.stand && gap(head, t) < t.r + 0.1 && Math.abs(base - t.top) < 0.01) ?? null;
    this.stood = !game.slings?.hanging && Math.abs(game.low - game.baseAt(head.x, head.z)) < 0.06 && bane.under(head.x, head.z, base) ? base : null;
    this.bounce.update(delta);
    this.night.update(delta);
    this.critters.update(delta);
  }

  leave() {
    const { game } = this;
    this.bane.tick = null;
    this.bounce.leave();
    this.night.leave();
    this.critters.dispose();
    game.camera.far = this.far;
    game.camera.updateProjectionMatrix();
  }
}
