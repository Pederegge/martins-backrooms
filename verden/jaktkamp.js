// De tre korte kampene i den siste flukten, som passer til rommet de er i: uferdige kopier i kloningstårnet, flygende kameraer i TV-studioet og mekaniske bamser i fabrikken.
// Et gitter av lasere stenger veien videre til de er borte. Tar det for lang tid, åpner det seg likevel, for det er flukten som er viktigst.
import * as THREE from 'three';
import { FLOORS } from './jaktvei.js';
import { bear, drone } from './jaktmaskin.js';
import { rules } from './nivaa.js';
import { clamp, gap, smooth } from './smaatt.js';

const FIST = 2.2;
const OPENS = 24;                 // sekunder før gitteret åpner seg uansett
const [TELLS, HITS] = [0.75, 1.35]; // sekunder før et slag, og hvor langt det når
// Hvor de er, hva som er der, hvor de kommer, og gitteret som stenger: fra a til b langs gulvet.
const FIGHTS = {
  b: { kind: 'klon', spots: [[35.4, 10.7], [37.7, 10.6]], gate: [[34.5, 11.35], [38.5, 11.35]], pace: 2 },
  e: { kind: 'kamera', spots: [[32.4, 47.3], [29.4, 50], [32.2, 50]], gate: [[32.85, 46.8], [32.85, 50.3]], pace: 2.2, air: 1.35 },
  g: { kind: 'bamse', spots: [[28.8, 51.7], [28.9, 53.1], [28.8, 55]], gate: [[28.2, 51], [28.2, 54]], pace: 2.1 },
};
const V = (...a) => new THREE.Vector3(...a);

export class Brawls {
  constructor(flight) {
    const { quest, game } = flight;
    Object.assign(this, { flight, quest, game, now: null, crew: [], done: new Set(), fists: {}, time: 0, lifted: 0 });
    this.group = new THREE.Group();
    quest.group.add(this.group);
    this.pool = { kamera: [0, 1, 2].map(() => drone()), bamse: [0, 1, 2].map(() => bear()) };
    for (const m of [...this.pool.kamera, ...this.pool.bamse]) { m.visible = false; this.group.add(m); }
  }

  reset() { for (const c of this.crew) this.away(c); this.crew = []; this.now = null; this.done.clear(); this.lifted = 0; }
  get on() { return Boolean(this.now); }
  // Gitteret som er oppe nå, og hvor mye av det.
  get gate() { return this.now || this.lifted > 0.01 ? { line: FIGHTS[this.now ?? this.last].gate, h: FLOORS[this.now ?? this.last].h, much: this.lifted } : null; }
  get fence() { const { now } = this; return now ? [FIGHTS[now].gate.flat()] : []; }

  // Er du over eller forbi dekket der de slåss?
  outside(key) {
    const { x0, x1, z0, z1, h } = FLOORS[key];
    const { head } = this.game;
    return head.x < x0 - 1 || head.x > x1 + 1 || head.z < z0 - 1 || head.z > z1 + 1 || Math.abs(this.flight.feet - h) > 3.5;
  }

  start(key) {
    if (this.now || this.done.has(key)) return;
    this.done.add(key);
    if (this.outside(key)) return; // du svingte rett forbi
    const fight = FIGHTS[key];
    const many = rules().tough < 1 ? Math.max(1, fight.spots.length - 1) : fight.spots.length;
    const { h } = FLOORS[key];
    for (const [i, [x, z]] of fight.spots.slice(0, many).entries()) {
      const own = fight.kind === 'klon' ? this.quest.clones?.crew[i]?.ape : this.pool[fight.kind][i];
      if (!own) continue;
      const c = { i, kind: fight.kind, fight, floor: FLOORS[key], own, x, z, y: h, state: 'kommer', time: -0.28 * i, health: Math.max(1, Math.round((fight.kind === 'klon' ? 3 : 2.5) * rules().tough)), push: V(), position: V(x, h + 1, z), radius: 0.55, heading: 0, side: i % 2 ? 1 : -1 };
      c.target = { position: c.position, radius: 0.6, hit: (power) => this.wound(c, Math.max(1, power)) };
      if (c.kind === 'klon') { own.root.scale.setScalar(own.size ?? 1); own.figure.uniforms.uFade.value = 0; Object.assign(own, { x, z, ground: h }); own.root.quaternion.identity(); } else own.scale.setScalar(1);
      this.crew.push(c);
    }
    if (!this.crew.length) return;
    this.now = this.last = key;
    this.left = OPENS;
    this.game.sound?.from('felt', [this.game.head.x, h + 1, this.game.head.z], { level: 1, reach: 6 });
  }

  aim(c, on) {
    const { targets } = this.game;
    const i = targets.indexOf(c.target);
    if (on && i < 0) targets.push(c.target);
    if (!on && i >= 0) targets.splice(i, 1);
  }

  away(c) { this.aim(c, false); c.state = 'borte'; if (c.kind === 'klon') c.own.root.visible = false; else c.own.visible = false; }

  update(delta) {
    const { game } = this;
    this.time += delta;
    this.lifted += ((this.now ? 1 : 0) - this.lifted) * Math.min(1, 7 * delta);
    if (!this.crew.length) return;
    const bites = this.flight.bites;
    for (const c of this.crew) { this.move(c, delta, bites); if (game.trip) return; }
    if (game.inVR) for (const [side, h] of Object.entries(game.hands())) if (h) (this.fists[side] ??= V()).copy(h.position);
    this.crew = this.crew.filter((c) => c.state !== 'borte');
    this.gone = this.now && this.outside(this.now) && !this.flight.rush.flight ? (this.gone ?? 0) + delta : 0;
    if (this.gone > 0.8) this.left = 0;
    if (this.now && ((this.left -= delta) <= 0 || this.crew.every((c) => c.state === 'nede'))) {
      const { now } = this;
      if (this.left <= 0) for (const c of this.crew) this.fell(c);
      this.now = null;
      game.sound?.from('feltav', [game.head.x, game.head.y, game.head.z], { level: 1.1, reach: 6 });
      this.flight.won?.(now);
    }
  }

  move(c, delta, bites) {
    const { game } = this;
    const { head } = game;
    const { floor, fight } = c;
    c.time += delta;
    const t = c.time;
    if (c.kind === 'klon') c.own.root.visible = t > 0; else c.own.visible = t > 0;
    if (t < 0) return;
    const far = gap(c, head);
    const air = fight.air ?? 0;
    const facing = Math.atan2(head.x - c.x, head.z - c.z);
    if (c.state === 'nede') { // slått av gårde, og ut over kanten
      c.fast.y -= 7 * delta;
      c.x += c.fast.x * delta; c.y += c.fast.y * delta; c.z += c.fast.z * delta;
      this.pose(c, delta, t, air);
      if (t > 1.6) this.away(c);
      return;
    }
    if (c.state === 'kommer') { // opp gjennom gulvet, eller ned ovenfra
      const u = smooth(0, 0.8, t);
      c.y = floor.h + (air ? 6 * (1 - u) : -1.7 * (1 - u));
      c.heading = facing;
      if (t > 0.8) { Object.assign(c, { state: 'går', time: 0 }); this.aim(c, true); }
    } else {
      c.heading += clamp(Math.atan2(Math.sin(facing - c.heading), Math.cos(facing - c.heading)), -5 * delta, 5 * delta);
      if (c.push.lengthSq() > 0.02) { c.x += c.push.x * delta; c.z += c.push.z * delta; c.push.multiplyScalar(Math.exp(-6 * delta)); }
      if (c.state === 'går') {
        const near = air ? 1.7 : 1.25;
        const mine = this.crew.filter((o) => o.state !== 'nede').sort((a, b) => gap(a, head) - gap(b, head)).indexOf(c) < (rules().tough < 1 ? 1 : 2);
        const want = mine ? near : 2.4;
        const speed = fight.pace * rules().fierce * clamp((far - want) * 2, -0.6, 1);
        const a = facing + (mine ? 0 : 0.9 * c.side);
        c.x += Math.sin(a) * speed * delta;
        c.z += Math.cos(a) * speed * delta;
        for (const o of this.crew) { const d = o !== c && gap(o, c); if (d && d < 1.1) { c.x += (c.x - o.x) / d * 1.5 * delta; c.z += (c.z - o.z) / d * 1.5 * delta; } }
        if (mine && far < near + 0.2 && t > 0.6) { Object.assign(c, { state: 'sikter', time: 0 }); game.sound?.from(c.kind === 'klon' ? 'sjimp-skrik2' : c.kind === 'kamera' ? 'klikker' : 'knirk', [c.x, c.y + 1, c.z], { level: 1.2, rate: c.kind === 'klon' ? 0.7 : 1.3, reach: 5 }); }
      } else if (c.state === 'sikter' && t > TELLS * rules().warning) {
        Object.assign(c, { state: 'slår', time: 0 });
        if (far < HITS + (air ? 0.6 : 0.25) && Math.abs(head.y - 0.9 - c.y) < 1.6) this.flight.rush.zap(V(c.x, c.y + 1, c.z), 'dytt');
      } else if (c.state === 'slår' && t > 0.9 * rules().pause) Object.assign(c, { state: 'går', time: 0 });
      c.y = floor.h;
    }
    c.x = clamp(c.x, floor.x0 + 0.4, floor.x1 - 0.4);
    c.z = clamp(c.z, floor.z0 + 0.4, floor.z1 - 0.4);
    this.pose(c, delta, t, air);
    if (c.state !== 'kommer') this.struck(c, delta, bites);
  }

  // Slik ser den ut akkurat nå.
  pose(c, delta, t, air) {
    const { own, state } = c;
    const lift = state === 'sikter' ? smooth(0, 0.5, t) : state === 'slår' ? 1 - 2 * smooth(0, 0.16, t) : 0;
    if (c.kind === 'klon') {
      const s = own.size ?? 1;
      Object.assign(own, { x: c.x, z: c.z, ground: c.y, heading: c.heading });
      const hands = lift || state === 'nede' ? { L: own.spot(0.4 * s, (0.8 + 0.8 * lift) * s, 0.3 * s), R: own.spot(-0.4 * s, (0.8 + 0.8 * lift) * s, 0.3 * s) } : null;
      own.update(delta, this.game.head, { look: this.game.head, mood: state === 'nede' ? 'horror' : 'grin', moving: state === 'går', hands, roll: state === 'nede' ? 6 * t : 0.25 * Math.sin(this.time * 3 + c.i) });
      c.position.set(c.x, c.y + 0.75 * s, c.z);
      return;
    }
    const hop = air ? 0.1 * Math.sin(this.time * 3 + 2 * c.i) : state === 'går' ? 0.16 * Math.abs(Math.sin(this.time * 7 + c.i)) : 0;
    own.position.set(c.x, c.y + air + hop, c.z);
    own.rotation.set(state === 'nede' ? 7 * t : 0.45 * -lift, c.heading, (state === 'nede' ? 5 * t : 0.1 * Math.sin(this.time * (air ? 2.1 : 7) + c.i)), 'YXZ');
    own.userData.live?.(this.time + c.i, state === 'sikter' ? smooth(0, TELLS, t) : state === 'slår' ? 1 - smooth(0, 0.3, t) : 0, state);
    c.position.copy(own.position).y += air ? 0 : 0.7;
  }

  struck(c, delta, bites) {
    const { game } = this;
    const { sword, head } = game;
    if (c.rest > 0) { c.rest -= delta; return; }
    const { position: at } = c;
    if (sword?.owned && !game.laidDown && sword.strikes(c, at.x, at.z, at.y - 0.7, at.y + 0.8, 0.5)) { this.wound(c, 1.5, 'R'); return; }
    if (bites && !game.inVR && head.distanceTo(at) < 2) { game.sound?.from('max-bitt', at.toArray(), { level: 1.4, reach: 3 }); this.wound(c, 2); return; }
    if (!game.inVR || !delta) return;
    for (const [side, h] of Object.entries(game.hands())) {
      const was = this.fists[side];
      if (h && was && !(side === 'R' && sword?.owned && !game.laidDown) && h.position.distanceTo(was) / delta > FIST && h.position.distanceTo(at) < 0.75) { this.wound(c, 1, side); return; }
    }
  }

  wound(c, power, side) {
    const { game } = this;
    if (['nede', 'borte', 'kommer'].includes(c.state)) return;
    c.health -= power;
    c.rest = 0.3;
    const far = gap(c, game.head) || 1;
    c.push.set((c.x - game.head.x) / far, 0, (c.z - game.head.z) / far).multiplyScalar(5);
    game.spark(c.position.clone(), c.kind === 'klon' ? 20 : 34);
    game.sound?.from(c.kind === 'klon' ? 'sjimp-skrik2' : c.kind === 'kamera' ? 'lampeknus' : 'nottdunk', c.position.toArray(), { level: 1.2, reach: 5 });
    game.shudder?.(0.8, 140, side);
    if (c.health > 0) { Object.assign(c, { state: 'går', time: 0 }); return; }
    this.fell(c);
    game.slow?.(0.12, 0.3);
  }

  fell(c) {
    if (c.state === 'nede' || c.state === 'borte') return;
    this.aim(c, false);
    const { head } = this.game;
    const far = gap(c, head) || 1;
    Object.assign(c, { state: 'nede', time: 0, fast: V((c.x - head.x) / far * 5.5, 5.2, (c.z - head.z) / far * 5.5) });
    this.game.spark(c.position.clone(), 50);
  }

  dispose() {
    this.reset();
    for (const m of [...this.pool.kamera, ...this.pool.bamse]) m.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
    this.group.removeFromParent();
  }
}
