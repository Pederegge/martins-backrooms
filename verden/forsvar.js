// Forsvaret i Build to survive: feller og murer på stiene, tårn ved siden av, og de store stokkene som henger i portene.
// Plassene er faste, se borg.js. Alt betales med bananer, og det du har, kan gjøres sterkere to ganger.
import * as THREE from 'three';
import { HANG, KNOBS, LANES, SLOTS } from './borg.js';
import { SHAPES } from './byggedeler.js';
import { rich } from './dagslys.js';
import { reach as toss } from './kokos.js';
import { Pile, gritMany } from './ruinlys.js';
import { gap } from './smaatt.js';
import { ground } from './villmark.js';

// power er hvor mye det gjør, og blir ganget opp for hvert nivå. every er sekunder mellom skuddene, og far hvor langt det rekker.
export const GEAR = {
  spikes: { name: 'SPIKES', note: 'Hurts feet', price: 20, path: true, power: 0.6, far: 1.35 },
  honey: { name: 'HONEY', note: 'Slows them', price: 15, path: true, power: 0.5, far: 1.9 },
  wall: { name: 'WALL', note: 'Stops them', price: 25, path: true, power: 12 },
  coconuts: { name: 'COCONUTS', note: 'Hits many', price: 35, power: 0.9, every: 3.1, far: 12 },
  darts: { name: 'DARTS', note: 'Fast shots', price: 30, power: 0.45, every: 1.25, far: 11 },
};
const KINDS = Object.keys(GEAR);
const LEVELS = 3;
const MORE = 0.6;        // så mye mer for hvert nivå
const SHARP = 0.8;       // sekunder mellom hvert stikk
const MANY = 8;          // skudd i lufta samtidig, av hvert slag
const RELOAD = 18;       // sekunder før stokken henger klar igjen
const [ROLL, FALL] = [8.5, 0.34]; // farten på stokken, og sekunder den faller før den ruller
const LONG = 15;         // så langt ruller den
const CRUSH = 6;         // og så hardt treffer den
const [THICK, HALF] = [0.4, 1.45];
const HOLD = 0.24;       // så nær tauet må hånden være

const WOOD = [1.5, 0.92, 0.45];
const DARK = [0.86, 0.5, 0.27];
const CANE = [1.75, 1.18, 0.5];
const ROPE = [2.2, 1.7, 1.0];
const PALE = [2.3, 1.75, 1.1];
const [TEAL, CORAL, SUNNY] = [[0.25, 1.35, 1.35], [2.5, 0.72, 0.42], [2.7, 1.85, 0.4]];
const at4 = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const globe = (p, x, y, z, r, tint, flat = 1) => p.add(new THREE.SphereGeometry(r, 12, 8), new THREE.Matrix4().makeScale(1, flat, 1).setPosition(x, y, z), tint, 0.3);

const FORMS = {
  plate(p) { // plassen der noe kan stå
    p.add(new THREE.CylinderGeometry(0.86, 0.92, 0.09, 20), at4(0, 0.04, 0), DARK, 0.5);
    p.add(new THREE.TorusGeometry(0.86, 0.05, 6, 24).rotateX(Math.PI / 2), at4(0, 0.09, 0), SUNNY, 0.3);
    for (const t of [0, Math.PI / 2]) p.add(new THREE.BoxGeometry(0.62, 0.03, 0.15).rotateY(t), at4(0, 0.1, 0), SUNNY, 0.3);
  },
  spikes: SHAPES.pigger,
  honey(p) { // en veltet krukke og en stor, klissete dam
    for (const [x, z, r] of [[0, 0, 1.25], [0.75, 0.55, 0.8], [-0.8, 0.35, 0.85], [0.35, -0.85, 0.75], [-0.6, -0.75, 0.7]]) globe(p, x, 0.02, z, r, [2.5, 1.2, 0.12], 0.07);
    p.add(new THREE.LatheGeometry([[0, 0], [0.24, 0.02], [0.33, 0.2], [0.33, 0.4], [0.22, 0.56], [0.27, 0.64], [0.2, 0.62], [0, 0.4]].map(([x, y]) => new THREE.Vector2(x, y)), 16), new THREE.Matrix4().makeRotationZ(-1.25).setPosition(-1.15, 0.34, 0), WOOD, 0.4);
    globe(p, -0.55, 0.16, 0, 0.24, [2.9, 1.5, 0.16], 0.7);
  },
  wall(p) { // spissede stokker på tvers av stien
    for (let i = 0; i < 9; i++) {
      const [x, h] = [(i - 4) * 0.38, 1.25 + 0.16 * ((i * 7) % 3)];
      p.tube([x, -0.3, 0], [x, h, 0], 0.17, i % 2 ? WOOD : CANE, 9);
      p.add(new THREE.ConeGeometry(0.17, 0.34, 9), at4(x, h + 0.17, 0), PALE, 0.3);
    }
    for (const y of [0.4, 0.98]) for (const z of [-0.2, 0.2]) p.tube([-1.72, y, z], [1.72, y, z], 0.065, y > 0.5 ? CORAL : TEAL, 8);
    for (const x of [-1.1, 0, 1.1]) p.tube([x, 0.92, 0], [x, 1.05, 0], 0.27, ROPE, 9);
  },
  coconuts(p) { // en kaster med skål. Den peker langs z
    p.add(new THREE.CylinderGeometry(0.62, 0.72, 0.35, 14), at4(0, 0.17, 0), DARK, 0.5);
    for (const s of [-1, 1]) { p.tube([s * 0.42, 0.3, -0.3], [s * 0.36, 1.35, 0.05], 0.085, WOOD, 9); p.tube([s * 0.42, 0.3, 0.42], [s * 0.36, 1.35, 0.05], 0.085, WOOD, 9); }
    p.tube([-0.5, 1.33, 0.05], [0.5, 1.33, 0.05], 0.08, TEAL, 9);
    p.tube([0, 0.55, 0.45], [0, 2.1, -0.55], 0.075, CANE, 9);
    p.add(new THREE.SphereGeometry(0.27, 14, 7, 0, 6.283, 1.571, 1.571), at4(0, 2.22, -0.6), CORAL, 0.3);
    globe(p, 0, 2.24, -0.6, 0.19, [0.75, 0.42, 0.22]);
    for (const [x, y, z] of [[0.72, 0.18, 0.4], [0.86, 0.18, 0.05], [0.76, 0.46, 0.22]]) globe(p, x, y, z, 0.17, [0.75, 0.42, 0.22]);
  },
  darts(p) { // et tårn på tre bein med en armbrøst på toppen
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; p.tube([Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62], [Math.cos(a) * 0.12, 1.75, Math.sin(a) * 0.12], 0.075, CANE, 8); }
    for (const [y, r] of [[0.6, 0.45], [1.7, 0.2]]) p.add(new THREE.TorusGeometry(r, 0.045, 6, 18).rotateX(Math.PI / 2), at4(0, y, 0), ROPE, 0.3);
    p.tube([0, 1.95, -0.5], [0, 1.95, 0.65], 0.085, WOOD, 9);
    for (const s of [-1, 1]) { p.tube([0, 1.95, 0.5], [s * 0.45, 1.98, 0.36], 0.05, TEAL, 8); p.tube([s * 0.45, 1.98, 0.36], [s * 0.72, 2.0, 0.08], 0.042, TEAL, 8, 0.02); p.tube([s * 0.7, 2, 0.1], [0, 2.0, -0.3], 0.012, PALE, 5); }
    p.tube([0, 2.06, -0.3], [0, 2.06, 0.72], 0.02, PALE, 6);
  },
  log(p) { // stokken i porten, med pigger rundt
    p.tube([-HALF, 0, 0], [HALF, 0, 0], THICK, WOOD, 13);
    for (const s of [-1, 1]) { p.tube([s * HALF, 0, 0], [s * (HALF + 0.02), 0, 0], THICK * 0.86, PALE, 13); p.tube([s * 0.85, 0, 0], [s * 0.99, 0, 0], THICK + 0.035, CORAL, 13); }
    for (let i = 0; i < 15; i++) { const a = i * 2.4; const x = -1.2 + (i % 5) * 0.6; if (Math.abs(Math.abs(x) - 0.92) < 0.15) continue; p.tube([x, Math.cos(a) * THICK * 0.9, Math.sin(a) * THICK * 0.9], [x, Math.cos(a) * (THICK + 0.24), Math.sin(a) * (THICK + 0.24)], 0.07, PALE, 6, 0.006); }
  },
  knob(p) { globe(p, 0, 0, 0, 0.13, CORAL); p.tube([0, -0.13, 0], [0, -0.17, 0], 0.07, ROPE, 8); p.tube([0, 0.12, 0], [0, 0.17, 0], 0.06, ROPE, 8); },
  nut(p) { globe(p, 0, 0, 0, 0.17, [0.75, 0.42, 0.22]); },
  dart(p) { p.tube([0, 0, -0.3], [0, 0, 0.25], 0.016, CANE, 6); p.add(new THREE.ConeGeometry(0.045, 0.16, 5).rotateX(Math.PI / 2), at4(0, 0, 0.32), CORAL, 0.3); },
};
const ROOM = { plate: SLOTS.length, log: LANES.length, knob: LANES.length * 2, nut: MANY, dart: MANY };

const [q, v, w] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
const [UP, SIDE, AHEAD] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)];

export class Defence {
  // purse er { bananas }, og boost er det forbedringene ganger med.
  constructor(chapter, { horde, purse, boost, net = null }) {
    const { game, bane } = chapter;
    Object.assign(this, { chapter, game, bane, horde, purse, boost, net, time: 0, eyed: null });
    this.group = new THREE.Group();
    chapter.group.add(this.group);
    const material = rich(gritMany(bane.scenery.plank, { pale: 0.84, bright: 3.1 }), { relief: 0.02, moss: 0.03, worn: 0.2 });
    this.meshes = Object.fromEntries(Object.entries(FORMS).map(([kind, form]) => {
      const pile = new Pile();
      form(pile);
      const base = pile.geometry();
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index;
      for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
      const many = ROOM[kind] ?? SLOTS.length;
      for (const [name, size] of [['place', 4], ['turn', 4], ['tone', 1]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(many * size), size));
      g.instanceCount = 0;
      const mesh = new THREE.Mesh(g, material);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return [kind, mesh];
    }));
    this.slots = SLOTS.map((s) => ({ ...s, y: ground.at(s.x, s.z), kind: null, level: 0, wait: 0, born: -9, hit: -9, health: 0, aim: 0, kick: 0 }));
    this.logs = LANES.map((lane, n) => { const spot = lane.at(lane.gate); return { lane, n, spot, y: ground.at(spot.x, spot.z), state: 'klar', time: 9, hits: new Set() }; });
    this.shots = [];
  }

  reset() {
    for (const s of this.slots) Object.assign(s, { kind: null, level: 0, health: 0 });
    for (const l of this.logs) Object.assign(l, { state: 'klar', time: 9 });
    this.shots.length = 0;
  }

  // --- Å sette opp og gjøre sterkere ---

  power(s) { return GEAR[s.kind].power * (1 + MORE * (s.level - 1)); }

  cards(s) {
    const { bananas } = this.purse;
    if (!s.kind) return KINDS.filter((k) => Boolean(GEAR[k].path) === s.path).map((k) => ({ ...GEAR[k], art: k, key: k, can: GEAR[k].price <= bananas }));
    const g = GEAR[s.kind];
    if (s.level === LEVELS) return [{ name: g.name, note: 'Strongest!', art: s.kind, can: false }];
    const price = g.price + 10 * s.level;
    return [{ name: g.name, note: `Make level ${s.level + 1}`, art: 'up', price, can: price <= bananas }];
  }

  // Plassen slik den er hos den som leder.
  set(i, kind, level, health) {
    const s = this.slots[i];
    if (!s || (kind !== null && (!Object.hasOwn(GEAR, kind) || Boolean(GEAR[kind].path) !== s.path)) || !Number.isInteger(level) || level < 0 || level > LEVELS || !Number.isFinite(health)) return;
    const news = kind && (kind !== s.kind || level > s.level);
    const fell = s.kind === 'wall' && kind === 'wall' && s.health > 0 && health <= 0;
    if (kind === 'wall' && health < s.health) s.hit = this.time;
    Object.assign(s, { kind, level, health });
    if (news) this.stands(s);
    if (fell) this.falls(s);
  }

  // Svarer ja når det ble kjøpt.
  buy(s, card) {
    const { game } = this;
    if (!card.can) { game.sound?.once('knapp'); if (card.price) this.chapter.marks.show(v.set(s.x, s.y + 1, s.z), 'More bananas!', '#ff9a7a', game.head); return false; }
    if (this.net?.asks('kjop', { n: this.slots.indexOf(s), k: card.key ?? null })) return true;
    this.purse.bananas -= card.price;
    if (s.kind) s.level++; else { s.kind = card.key; s.level = 1; s.wait = 0.6; }
    s.health = s.kind === 'wall' ? this.power(s) : 0;
    this.stands(s);
    if (this.net) this.net.stated = 0; // si fra med en gang
    return true;
  }

  // Noe nytt står på plassen.
  stands(s) {
    const { game } = this;
    s.born = this.time;
    game.sound?.from('kokos', [s.x, s.y + 0.5, s.z], { level: 1.2, rate: 0.75 + 0.15 * s.level, reach: 9 });
    game.sound?.once('ping');
    game.world.puffs?.ring(s.x, s.y + 0.1, s.z, 1.1, { many: 7, size: 0.5, seconds: 0.9, up: 0.4 });
  }

  // Plassen du ser på, eller den du står ved.
  look(far) {
    const { head, forward } = this.game;
    let best = null;
    for (const s of this.slots) {
      const off = gap(s, head);
      if (off > far) continue;
      const seen = v.set(s.x - head.x, s.y + 0.3 - head.y, s.z - head.z).normalize().dot(forward);
      const need = off < 2.4 ? 0.8 : 0.965;
      if (seen > need && (!best || seen > best.seen)) best = { s, seen };
    }
    return best?.s ?? null;
  }

  // Murene er hele igjen før neste bølge.
  mend() { for (const s of this.slots) if (s.kind === 'wall') s.health = this.power(s); }

  get any() { return this.slots.some((s) => s.kind); }

  // --- Det monstrene merker ---

  // Muren som er like foran den på stien, eller null.
  wallAt(foe) {
    for (const s of this.slots) if (s.kind === 'wall' && s.health > 0 && s.lane === foe.lane && foe.out > s.s && foe.out - s.s < 0.75 + 0.45 * foe.size) return s;
    return null;
  }

  batter(s, much) {
    const { game } = this;
    s.hit = this.time;
    s.health -= much;
    game.sound?.from('knirk', [s.x, s.y + 0.8, s.z], { level: 0.9, rate: 0.8 + 0.3 * Math.random(), reach: 8 });
    if (s.health > 0) return;
    this.falls(s);
  }

  falls(s) {
    const { game } = this;
    game.sound?.from('kroppsfall', [s.x, s.y + 0.5, s.z], { level: 1.2, rate: 0.8, reach: 9 });
    game.world.puffs?.ring(s.x, s.y + 0.3, s.z, 1.5, { many: 8, size: 0.6, seconds: 1, up: 0.5 });
    this.chapter.marks.show(v.set(s.x, s.y + 1.4, s.z), 'Wall down!', '#ff9a7a', game.head);
  }

  // --- Stokkene ---

  // Tauet er nær nok hånden, eller det du ser på når du spiller på skjerm.
  handle() {
    const { head, forward } = this.game;
    let best = null;
    for (const l of this.logs) {
      const [x, z] = l.lane.pull;
      if (Math.hypot(x - head.x, z - head.z) > 3) continue;
      const seen = Math.max(...KNOBS.map((y) => v.set(x - head.x, y - head.y, z - head.z).normalize().dot(forward)));
      if (seen > 0.95 && (!best || seen > best.seen)) best = { l, seen };
    }
    return best?.l ?? null;
  }

  // tells er usant når det var en venn som dro.
  pull(l, tells = true) {
    const { game } = this;
    if (l.state !== 'klar') return false;
    if (tells) this.net?.all('tau', { n: l.n });
    Object.assign(l, { state: 'faller', time: 0, hits: new Set(), pulled: this.time });
    game.sound?.from('knirk', [l.spot.x, l.y + 3, l.spot.z], { level: 1.2, rate: 1.3, reach: 10 });
    if (tells) game.shudder?.(0.9, 120);
    return true;
  }

  // Hendene i brillene. Det er nok å dra i eller slå på tauet.
  reach(hands) {
    for (const h of Object.values(hands)) if (h) for (const l of this.logs) {
      const [x, z] = l.lane.pull;
      const { position: p } = h;
      if (l.state === 'klar' && p.y > 1.9 && p.y < 5.8 && Math.hypot(p.x - x, p.z - z) < HOLD) this.pull(l);
    }
  }

  tumble(l, delta) {
    const { game } = this;
    l.time += delta;
    const { lane } = l;
    if (l.state === 'faller' && l.time > FALL) {
      Object.assign(l, { state: 'ruller', time: 0 });
      game.sound?.from('kroppsfall', [l.spot.x, l.y + 0.4, l.spot.z], { level: 1.5, rate: 0.55, reach: 12 });
      game.world.puffs?.ring(l.spot.x, l.y + 0.1, l.spot.z, 1.6, { many: 8, size: 0.7, seconds: 1, up: 0.4 });
    } else if (l.state === 'ruller') {
      const out = lane.gate + ROLL * l.time;
      const here = lane.at(out);
      for (const f of this.horde.foes) {
        if (!f.there || l.hits.has(f) || Math.abs(f.h - l.y) > 1.2) continue;
        const [dx, dz] = [f.x - here.x, f.z - here.z];
        if (Math.abs(dx * here.dx + dz * here.dz) > THICK + 0.45 + 0.2 * f.size || Math.abs(dx * here.dz - dz * here.dx) > HALF + 0.4) continue;
        l.hits.add(f);
        f.hurt(CRUSH, v.set(here.dx, 0, here.dz), 2, 'stokk');
        this.chapter.struck(w.set(f.x, l.y + 0.7, f.z));
      }
      l.dust = (l.dust ?? 0) - delta;
      if (l.dust < 0) { l.dust = 0.16; game.world.puffs?.ring(here.x, ground.at(here.x, here.z) + 0.1, here.z, 0.9, { many: 3, size: 0.45, seconds: 0.7, up: 0.3 }); }
      if (ROLL * l.time > LONG) Object.assign(l, { state: 'borte', time: 0 });
    } else if (l.state === 'borte' && l.time > RELOAD * this.boost.reload) {
      Object.assign(l, { state: 'klar', time: 0 });
      game.sound?.from('knirk', [l.spot.x, l.y + 3, l.spot.z], { level: 0.8, rate: 0.8, reach: 9 });
    }
  }

  // --- Tårnene ---

  shoot(s, delta) {
    const g = GEAR[s.kind];
    s.wait -= delta * this.boost.rate;
    s.kick = Math.max(0, s.kick - delta * 4);
    // De skyter på den som er nærmest kokosnøtten.
    let to = null;
    for (const f of this.horde.foes) if (f.there && gap(f, s) < g.far && (!to || f.out < to.out)) to = f;
    if (!to) return;
    const want = Math.atan2(to.x - s.x, to.z - s.z) - s.aim;
    s.aim += Math.atan2(Math.sin(want), Math.cos(want)) * Math.min(1, delta * 7);
    if (s.wait > 0 || this.shots.filter((o) => o.kind === s.kind).length >= MANY) return;
    s.wait = g.every;
    s.kick = 1;
    const from = new THREE.Vector3(s.x, s.y + (s.kind === 'darts' ? 2.0 : 2.4), s.z);
    const at = to.middle();
    const seconds = s.kind === 'darts' ? from.distanceTo(at) / 24 : 0.55 + from.distanceTo(at) / 16;
    // Litt foran den, dit den er på vei.
    at.add(v.copy(to.pace).multiplyScalar(0.8 * seconds));
    this.shots.push({ kind: s.kind, at: from, speed: toss(from, at, seconds), left: seconds, power: this.power(s) * this.boost.towers, foe: to });
    this.game.sound?.from('kast', from.toArray(), { level: 0.7, rate: s.kind === 'darts' ? 1.6 : 0.8, reach: 7 });
  }

  fly(delta) {
    for (const o of [...this.shots]) {
      o.speed.y -= 9.8 * delta;
      o.at.addScaledVector(o.speed, delta);
      o.left -= delta;
      if (o.left > 0) continue;
      this.shots.splice(this.shots.indexOf(o), 1);
      const { x, y, z } = o.at;
      const near = this.horde.foes.filter((f) => f.there && Math.hypot(f.x - x, f.z - z) < (o.kind === 'darts' ? 0.9 : 1.6) && Math.abs(f.h - y) < 2.4);
      const hit = o.kind === 'darts' ? near.slice(0, 1) : near;
      for (const f of hit) f.hurt(o.power, w.copy(o.speed).setY(0).normalize(), 0.5, 'tårn');
      this.game.sound?.from('kokos', [x, y, z], { level: hit.length ? 0.8 : 0.4, rate: o.kind === 'darts' ? 1.7 : 0.9, reach: 7 });
      if (o.kind === 'coconuts') this.game.world.puffs?.ring(x, Math.max(y - 0.4, 1), z, 0.8, { many: 4, size: 0.4, seconds: 0.6, up: 0.3 });
    }
  }

  // --- Hvert bilde ---

  update(delta) {
    this.time += delta;
    for (const f of this.horde.foes) f.slow = 1;
    for (const s of this.slots) {
      if (!s.kind) continue;
      if (GEAR[s.kind].every) { this.shoot(s, delta); continue; }
      if (s.kind === 'wall') continue;
      for (const f of this.horde.foes) {
        if (!f.there || gap(f, s) > GEAR[s.kind].far || Math.abs(f.h - s.y) > 0.9) continue;
        if (s.kind === 'honey') f.slow = Math.min(f.slow, GEAR.honey.power ** (0.7 + 0.35 * s.level) / this.boost.traps ** 0.5);
        else if (this.time - (f.pricked ?? -9) > SHARP) { f.pricked = this.time; s.hit = this.time; f.hurt(this.power(s) * this.boost.traps, null, 0.4, 'felle'); }
      }
    }
    for (const l of this.logs) this.tumble(l, delta);
    this.fly(delta);
    this.draw();
  }

  put(kind, x, y, z, turn, size = 1, tone = 1) {
    // Det som er bak deg, tegnes ikke.
    const { head, forward } = this.game;
    const [dx, dz] = [x - head.x, z - head.z];
    if (dx * dx + dz * dz > 9 && dx * forward.x + dz * forward.z < 0 && Math.abs(forward.y) < 0.8) return;
    const { attributes: a } = this.meshes[kind].geometry;
    const i = this.meshes[kind].geometry.instanceCount++;
    a.place.setXYZW(i, x, y, z, size);
    a.turn.setXYZW(i, turn.x, turn.y, turn.z, turn.w);
    a.tone.setX(i, tone);
  }

  draw() {
    const meshes = Object.values(this.meshes);
    for (const m of meshes) m.geometry.instanceCount = 0;
    for (const s of this.slots) {
      const t = Math.min(1, (this.time - s.born) / 0.35);
      const grown = 0.3 + 0.7 * t + 0.25 * Math.sin(t * Math.PI);
      const shake = this.time - s.hit < 0.3 ? 0.05 * Math.sin(this.time * 60) : 0;
      if (!s.kind || (s.kind === 'wall' && s.health <= 0)) { this.put('plate', s.x, s.y, s.z, q.setFromAxisAngle(UP, s.turn), 1, s === this.eyed ? 1.9 : 1 + 0.25 * Math.sin(this.time * 3)); if (!s.kind) continue; }
      if (s.kind === 'wall' && s.health <= 0) continue;
      const tower = Boolean(GEAR[s.kind].every);
      q.setFromAxisAngle(UP, tower ? s.aim : s.turn + shake);
      const back = tower ? 0.16 * s.kick : 0;
      this.put(s.kind, s.x - Math.sin(s.aim) * back, s.y, s.z - Math.cos(s.aim) * back, q, grown * (0.94 + 0.09 * s.level), (s === this.eyed ? 1.5 : 1) * (0.9 + 0.14 * s.level) * (s.kind === 'wall' ? 0.6 + 0.4 * (s.health / this.power(s)) : 1));
    }
    for (const l of this.logs) {
      const ready = l.state === 'klar';
      const jerk = Math.max(0, 1 - (this.time - (l.pulled ?? -9)) * 2.5);
      KNOBS.forEach((y) => this.put('knob', l.lane.pull[0], y - 0.35 * jerk, l.lane.pull[1], q.identity(), 1, ready ? 1.5 + 0.4 * Math.sin(this.time * 4) : 0.4));
      if (l.state === 'borte') continue;
      let [{ x, z, dx, dz }, y, spin] = [l.spot, l.y + HANG, 0];
      if (ready) y += 0.9 * Math.max(0, 1 - l.time * 2);
      if (l.state === 'faller') y = l.y + Math.max(THICK, HANG - (HANG - THICK) * (l.time / FALL) ** 2);
      if (l.state === 'ruller') { const far = ROLL * l.time; ({ x, z, dx, dz } = l.lane.at(l.lane.gate + far)); y = ground.at(x, z) + THICK + 0.12 * Math.abs(Math.sin(far * 1.3)); spin = far / THICK; }
      q.setFromAxisAngle(UP, Math.atan2(dx, dz)).multiply(new THREE.Quaternion().setFromAxisAngle(SIDE, spin));
      this.put('log', x, y, z, q, 1, 1);
    }
    for (const o of this.shots) this.put(o.kind === 'darts' ? 'dart' : 'nut', o.at.x, o.at.y, o.at.z, q.setFromUnitVectors(AHEAD, v.copy(o.speed).normalize()));
    for (const m of meshes) { m.visible = m.geometry.instanceCount > 0; for (const name of ['place', 'turn', 'tone']) m.geometry.attributes[name].needsUpdate = true; }
  }

  dispose() { this.group.removeFromParent(); for (const m of Object.values(this.meshes)) m.geometry.dispose(); }
}
