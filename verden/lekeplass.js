// Lekene i Sandbox: baller, ender og bananer i alle størrelser. De spretter i gulv, vegger og kasser, og kan bæres, kastes, skytes og sparkes.
// Med venner over nett regnes en leke ut hos den som rørte den sist, og de andre følger etter. mark teller hver gang noen tar over.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { passes } from '../monstre/blaster.js';
import { roomPaint } from './hatter.js';
import { TOYS, boing, squeak } from './leker.js';
import { contacts } from './flater.js';
import { SURFACE } from './vann.js';

const MOST = 14;               // leker på banen. Den eldste som ingen holder, blir borte når det kommer en til
const FALL = 8;
const POWER = 1.25;            // kastet går litt lenger enn hånden din skulle tilsi
const FASTEST = 12;            // meter i sekundet
const GRAB = 0.2;              // så nær må hånden være, utenom størrelsen
const NEAR = 2.4;              // og så nær på skjermen
const HARD = 4.5;              // så fort må den gå for å velte noen
const SPEAKS = 0.1;            // sekunder mellom hver gang vi sier hvor en leke er
const REMINDS = 3;             // og hvor de som ligger stille, er

const v = new THREE.Vector3();
const n = new THREE.Vector3();
const turn = new THREE.Quaternion();
const short = (x) => Math.round(x * 100) / 100;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const [red, beach, green, banana, , duck] = TOYS;
// of er formen i leker.js, og big hvor mange ganger så stor den er.
export const KINDS = {
  ball: { name: 'BALL', of: red, big: 1.4 },
  beach: { name: 'BEACH BALL', of: beach, big: 1.6 },
  huge: { name: 'GIANT BALL', of: beach, big: 4.2, air: 0.5 },
  bouncy: { name: 'BOUNCY BALL', of: green, big: 1.5, spring: 0.97 },
  duck: { name: 'DUCK', of: duck, big: 1.4 },
  hugeduck: { name: 'GIANT DUCK', of: duck, big: 7, spring: 0.55 },
  banana: { name: 'BANANA', of: banana, big: 1.5 },
  hugebanana: { name: 'GIANT BANANA', of: banana, big: 7 },
};

export const sizeOf = (kind) => ({ r: KINDS[kind].of.r * KINDS[kind].big });

const shapes = new Map(); // formene brukes om igjen neste gang
const shape = (of) => { if (!shapes.has(of)) shapes.set(of, mergeGeometries(of.make())); return shapes.get(of); };

export class Playground {
  // range er kapittelet, se sandkasse.js.
  constructor(range) {
    Object.assign(this, { range, game: range.game, bane: range.bane, toys: [], made: 0, clock: 0, wait: 0, remind: 0, held: { L: null, R: null }, trail: { L: [], R: [] }, was: { L: true, R: true }, gone: new Set() });
    this.shade = contacts(Array.from({ length: MOST }, () => ({ at: [0, -50, 0], wide: [0, 0] })));
    range.group.add(this.shade);
  }

  get seat() { return this.game.together.room.seat ?? 0; }

  // --- Å lage og fjerne ---

  make(kind, at, id = `${this.seat}-${this.made++}-${Math.floor(Math.random() * 1e4)}`) {
    const { of, big, ...more } = KINDS[kind];
    const mesh = new THREE.Mesh(shape(of), roomPaint());
    mesh.scale.setScalar(big);
    mesh.position.copy(at);
    mesh.frustumCulled = false;
    this.range.group.add(mesh);
    const t = { id, kind, mesh, at: mesh.position, r: of.r * big, spring: of.spring, air: of.air, voice: of.voice, ...more, speed: new THREE.Vector3(), spin: new THREE.Vector3(), goal: null, rest: false, owner: this.seat, mark: 0, holder: null, last: 0, by: 'you' };
    mesh.rotation.y = Math.random() * 6;
    this.toys.push(t);
    return t;
  }

  // Du tok den ut av kassa.
  add(kind, at, speed) {
    if (this.toys.length >= MOST) { const old = this.toys.find((t) => !t.holder); if (old) this.remove(old.id, true); }
    const t = this.make(kind, at);
    t.speed.copy(speed);
    t.spin.set(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(6);
    this.say(t);
    return t;
  }

  remove(id, tell = false) {
    const i = this.toys.findIndex((t) => t.id === id);
    this.gone.add(id);
    if (i >= 0) {
      const [t] = this.toys.splice(i, 1);
      t.mesh.removeFromParent();
      for (const side of ['L', 'R']) if (this.held[side] === t) this.held[side] = null;
      this.range.puffs.puff(t.at.x, t.at.y, t.at.z, t.r, 0.6, 0, 0.4, 0);
    }
    if (tell) this.range.net.tell('vekk', { i: id });
  }

  clear() { for (const t of [...this.toys]) this.remove(t.id); }

  // --- Venner over nett ---

  say(t, to) {
    if (!this.range.net.company) return;
    const { at, speed, mesh: { quaternion: q } } = t;
    this.range.net.tell('leke', { i: t.id, k: t.kind, m: t.mark, h: t.holder ? 1 : 0, p: [at.x, at.y, at.z].map(short), v: [speed.x, speed.y, speed.z].map(short), q: [q.x, q.y, q.z, q.w].map(short) }, to);
  }

  // Jeg rørte den, og nå er den min.
  claim(t) {
    if (t.owner === this.seat) return;
    t.owner = this.seat;
    t.mark++;
    t.goal = null;
  }

  heard(d, seat) {
    const good = (a, many, most) => Array.isArray(a) && a.length === many && a.every((x) => Number.isFinite(x) && Math.abs(x) < most);
    if (typeof d.i !== 'string' || d.i.length > 20 || !Object.hasOwn(KINDS, d.k) || !good(d.p, 3, 500) || !good(d.v, 3, 60) || !good(d.q, 4, 1.1) || !Number.isInteger(d.m) || this.gone.has(d.i)) return;
    let t = this.toys.find((o) => o.id === d.i);
    if (!t) {
      if (this.toys.length >= MOST + 6) return;
      t = this.make(d.k, v.set(...d.p), d.i);
      Object.assign(t, { owner: seat, mark: d.m });
    } else if (d.m < t.mark || (d.m === t.mark && t.owner !== seat && seat > t.owner)) return;
    if (this.held.L === t) this.held.L = null; // den andre rakk det først
    if (this.held.R === t) this.held.R = null;
    Object.assign(t, { owner: seat, mark: d.m, holder: d.h ? `p${seat}` : null, by: `p${seat}`, goal: new THREE.Vector3(...d.p), rest: false });
    t.speed.set(...d.v);
    (t.turn ??= new THREE.Quaternion()).set(...d.q).normalize();
  }

  // Går den som hadde dem, tar lederen over.
  adopt() {
    const { net } = this.range;
    if (!net.leads) return;
    for (const t of this.toys) if (t.owner !== this.seat && !net.pals.some((p) => p.seat === t.owner)) { this.claim(t); t.holder = null; t.rest = false; }
  }

  // --- Hendene ---

  // Bare grepet tar leker. Avtrekkerne er til våpnene.
  pads() {
    const out = { L: false, R: false };
    for (const s of this.game.renderer.xr.getSession?.()?.inputSources ?? []) out[{ left: 'L', right: 'R' }[s.handedness]] = Boolean(s.gamepad?.buttons[1]?.pressed);
    return out;
  }

  carry(delta, hands, camera) {
    const { game } = this;
    this.palms = [];
    if (!game.inVR) {
      const t = this.held.R;
      if (t) this.hold(t, v.set(0.1, -0.16 - 0.4 * t.r, -0.5 - t.r).applyMatrix4(camera.matrixWorld), camera.getWorldQuaternion(turn));
      return;
    }
    const down = this.pads();
    for (const side of ['L', 'R']) {
      const hand = hands[side];
      if (!hand || game.trip) { this.release(side); this.trail[side].length = 0; this.was[side] = true; continue; }
      const palm = hand.position.clone().addScaledVector(hand.direction, 0.09);
      const trail = this.trail[side];
      trail.push({ at: palm, left: delta });
      while (trail.length > 7) trail.shift();
      const t = this.held[side];
      if (t) {
        hand.hold = 1;
        this.hold(t, v.copy(palm).addScaledVector(hand.direction, Math.max(0, t.r - 0.06)), turn.setFromUnitVectors(n.set(0, 0, 1), hand.direction));
        if (!down[side]) this.release(side, this.pace(trail).multiplyScalar(POWER));
      } else if (down[side] && !this.was[side]) {
        const near = this.toys.filter((o) => o.at.distanceTo(palm) < GRAB + o.r).sort((a, b) => a.at.distanceTo(palm) - a.r - b.at.distanceTo(palm) + b.r)[0];
        if (near) this.take(side, near);
      } else if (trail.length > 2) this.palms.push({ at: palm, side, speed: this.pace(trail) });
      this.was[side] = down[side];
    }
  }

  hold(t, at, how) { t.at.copy(at); t.mesh.quaternion.copy(how); }

  // Farten til hånden der svingen var raskest, for man slipper ofte litt sent. Farten du går med, er med i den.
  pace(trail) {
    const best = new THREE.Vector3();
    for (let i = 2; i < trail.length; i++) {
      const s = v.copy(trail[i].at).sub(trail[i - 2].at).divideScalar(Math.max(trail[i].left + trail[i - 1].left, 0.001));
      if (s.length() > best.length()) best.copy(s);
    }
    return best;
  }

  take(side, t) {
    for (const s of ['L', 'R']) if (this.held[s] === t) this.held[s] = null;
    this.claim(t);
    this.held[side] = t;
    Object.assign(t, { holder: 'you', by: 'you', rest: false });
    this.trail[side].length = 0;
    this.game.shudder?.(0.4, 40, side);
    this.voiceOf(t, 0.7);
    this.say(t);
  }

  release(side, speed = null) {
    const t = this.held[side];
    if (!t) return;
    this.held[side] = null;
    t.holder = null;
    t.free = this.clock + 0.3;
    t.speed.set(0, 0, 0);
    if (speed) t.speed.copy(speed).clampLength(0, FASTEST);
    if (t.speed.length() > 1.6) { t.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(10); this.game.sound.once('kast'); }
    this.say(t);
  }

  // Et klikk på skjerm: kaster det du holder, eller tar det du ser på. Svarer ja når klikket er brukt.
  click() {
    const { game } = this;
    if (game.inVR) return false;
    if (this.held.R) { this.release('R', game.forward.clone().multiplyScalar(8).add(v.set(0, 2.2, 0))); return true; }
    const ray = new THREE.Ray(game.head, game.forward);
    const near = this.toys.filter((t) => t.at.distanceTo(game.head) < NEAR + t.r && ray.distanceToPoint(t.at) < t.r + 0.12).sort((a, b) => a.at.distanceTo(game.head) - b.at.distanceTo(game.head))[0];
    if (!near) return false;
    this.take('R', near);
    return true;
  }

  // --- Det som treffer dem ---

  push(t, way, by = 'you') {
    this.claim(t);
    t.speed.add(way).clampLength(0, FASTEST * 1.3);
    t.spin.set(way.z, 0, -way.x).multiplyScalar(0.6 / t.r ** 0.5);
    Object.assign(t, { rest: false, by });
    this.voiceOf(t, Math.min(1, way.length() / 6));
    this.say(t);
  }

  // Traff en kule en leke? Bare dine egne flytter dem.
  shot(bolt, from) {
    const t = this.toys.find((o) => o.holder !== 'you' && passes(from, bolt.at, o.at) < o.r + bolt.size);
    if (!t) return false;
    if (bolt.mine || bolt.back) this.push(t, n.copy(bolt.way).multiplyScalar((bolt.heavy ? 9 : 4) / Math.max(0.6, t.r * 2)).add(v.set(0, 1.4, 0)));
    return true;
  }

  blast(p, wide) {
    for (const t of this.toys) {
      const far = t.at.distanceTo(p);
      if (t.holder || far > wide + t.r + 1) continue;
      this.push(t, n.copy(t.at).sub(p).setY(Math.abs(t.at.y - p.y) + 0.8).normalize().multiplyScalar(9 * (1 - 0.6 * far / (wide + t.r + 1))));
    }
  }

  // --- Hvert bilde ---

  update(delta) {
    const dt = Math.min(delta, 0.05);
    this.clock += dt;
    this.adopt();
    const { fighters } = this.range;
    this.wait -= dt;
    this.remind -= dt;
    const [speaks, reminds] = [this.wait < 0, this.remind < 0];
    if (speaks) this.wait = SPEAKS;
    if (reminds) this.remind = REMINDS;
    for (const t of [...this.toys]) {
      if (t.owner !== this.seat) this.follow(t, dt);
      else if (!t.holder) {
        for (const h of this.palms ?? []) this.slap(t, h);
        for (const f of fighters) this.kick(t, f, dt);
        if (!t.rest) { const steps = Math.ceil(dt / 0.014 * Math.max(1, t.speed.length() * 0.014 / t.r)); for (let i = 0; i < steps && !t.rest; i++) this.move(t, dt / steps); this.meets(t); }
        if (t.at.y < this.bane.groundAt(t.at.x, t.at.z) - 5) { this.remove(t.id, true); continue; }
      }
      if (t.owner === this.seat && (reminds || (speaks && (!t.rest || t.holder)))) this.say(t);
    }
    this.apart();
    this.shadows();
  }

  // En leke som er hos en annen. Den flyr videre mellom hver gang vi hører noe.
  follow(t, dt) {
    if (!t.goal) return;
    if (!t.holder) t.goal.addScaledVector(t.speed, dt);
    t.speed.multiplyScalar(Math.exp(-1.5 * dt));
    const far = t.at.distanceTo(t.goal);
    t.at.lerp(t.goal, far > 3 ? 1 : 1 - Math.exp(-14 * dt));
    if (t.turn) t.mesh.quaternion.slerp(t.turn, 1 - Math.exp(-14 * dt));
  }

  // En hånd dytter til den.
  slap(t, h) {
    if (h.speed.length() < 1.6 || this.clock < (t.free ?? 0)) return;
    const far = n.copy(t.at).sub(h.at).length();
    if (far > t.r + 0.08 || far < 1e-4) return;
    n.divideScalar(far);
    const into = h.speed.dot(n) - t.speed.dot(n);
    if (into < 0.4) return;
    this.push(t, n.clone().multiplyScalar(Math.min(9, into * 1.3)));
    this.game.shudder?.(Math.min(0.8, 0.15 + into * 0.12), 40, h.side);
  }

  // Kroppen til deg og de andre dytter det som ligger på gulvet.
  kick(t, f) {
    if (f.down || t.at.y - t.r > f.low + 0.35 || t.at.y + t.r < f.low - 0.6 || this.clock < (t.free ?? 0)) return;
    const far = flat(t.at, f.at);
    const fast = Math.hypot(f.speed.x, f.speed.z);
    if (far > 0.26 + t.r || far < 1e-3) return;
    const [x, z] = [(t.at.x - f.at.x) / far, (t.at.z - f.at.z) / far];
    const push = Math.max(0.5, Math.min(5, fast * 1.3));
    if (t.speed.x * x + t.speed.z * z > push) return;
    t.speed.set(x * push, Math.max(t.speed.y, 0.25 * push), z * push);
    Object.assign(t, { rest: false, by: f.id });
    if (fast > 0.6) this.voiceOf(t, Math.min(0.8, push / 5));
  }

  // Treffer den en ape eller et monster hardt nok, merkes det.
  meets(t) {
    if (t.speed.length() < HARD || t.by === null) return;
    const { range } = this;
    for (const f of range.fighters) {
      if (f.id === t.by || f.down || !f.bot || flat(t.at, f.at) > t.r + 0.25 || t.at.y - t.r > f.top || t.at.y + t.r < f.low) continue;
      t.speed.multiplyScalar(-0.4).y += 2;
      if (t.by === 'you') range.land(f, 'you', t.r > 0.3 ? 'nøtt' : 'dask', t.at);
      else f.bot.stop('flinch', 0.3, { from: t.at.clone() });
      this.voiceOf(t, 1);
      t.by = null;
      return;
    }
    for (const { monster: m } of range.beasts.list) {
      if (flat(t.at, m.hunter) > t.r + 0.4 * m.kind.size || t.at.y - t.r > m.root.position.y + 1.8 * m.kind.size) continue;
      m.shove(t.at.x, t.at.z, Math.min(1.6, 2 * t.r + 0.4));
      m.hunter.stun = Math.max(m.hunter.stun, t.r > 0.3 ? 3 : 1);
      t.speed.multiplyScalar(-0.4).y += 2;
      this.voiceOf(t, 1);
      t.by = null;
      return;
    }
  }

  // Går det gjennom noe herfra og dit? Kanten på et høyt sted teller også.
  // Gulvet under en leke: loftet når den er oppe på det, ellers bakken.
  under(at, r, x = at.x, z = at.z) { return this.bane.floorFor(x, z, at.y - r + 0.15) - this.range.sunk(x, z); }

  stops(at, x, z, r) {
    const { bane } = this;
    return bane.wallsBetween(at.x, at.z, x, z) > 0 || bane.furniture.touches(x, at.y, z, 0) || this.under(at, r, x, z) > at.y + 0.3 * r || !bane.isInside(x, z);
  }

  move(t, dt) {
    const { at, speed, r } = t;
    const { bane, game } = this;
    speed.y -= FALL * (game.arms?.pull ?? 1) * dt;
    if (t.air) speed.multiplyScalar(Math.exp(-t.air * 0.5 * dt));
    if (this.range.sunk(at.x, at.z)) this.floats(t, dt);
    for (const axis of ['x', 'z']) {
      const go = speed[axis] * dt;
      if (!go) continue;
      const edge = { x: at.x, z: at.z };
      edge[axis] += go + Math.sign(go) * r;
      if (this.stops(at, edge.x, edge.z, r)) this.bounce(t, n.set(0, 0, 0).setComponent('xyz'.indexOf(axis), -Math.sign(go)));
      else at[axis] += go;
    }
    let floor = this.under(at, r);
    const roof = Math.max(floor + 2 * r, bane.roofOver(at.x, at.z, at.y));
    at.y += speed.y * dt;
    // Lander den oppå en kasse, blir den liggende der.
    for (const b of bane.furniture.boxes) if (b.high > floor && b.high < at.y - r * 0.3 && Math.abs(b.x - at.x) < 2 && Math.abs(b.z - at.z) < 2 && bane.furniture.touches(at.x, b.high - 0.03, at.z, 0)) floor = b.high;
    if (at.y > roof - r) { at.y = Math.max(floor + r, roof - r); this.bounce(t, n.set(0, -1, 0)); }
    if (at.y < floor + r) { at.y = floor + r; this.bounce(t, n.set(0, 1, 0)); }
    const spin = t.spin.length();
    if (spin > 0.05) t.mesh.quaternion.premultiply(turn.setFromAxisAngle(n.copy(t.spin).divideScalar(spin), spin * dt));
  }

  // I vannet flyter alt. En tredjedel ligger under flaten, og vannet bremser.
  floats(t, dt) {
    const { at, speed, r } = t;
    const below = (SURFACE - at.y + r) / (2 * r);
    if (below <= 0) return;
    speed.y += FALL * (this.game.arms?.pull ?? 1) * Math.min(2.4, below / 0.35) * dt;
    speed.multiplyScalar(Math.exp(-2.2 * Math.min(1, below) * dt));
    speed.y *= Math.exp(-2 * dt);
    if (speed.length() < 0.05 && Math.abs(below - 0.35) < 0.04) { speed.set(0, 0, 0); t.spin.set(0, 0, 0); t.rest = true; this.say(t); }
  }

  bounce(t, normal) {
    const into = -t.speed.dot(normal);
    if (into <= 0) return;
    t.speed.addScaledVector(normal, into * (1 + (into > 0.5 ? t.spring : 0)));
    if (into > 0.7) this.voiceOf(t, Math.min(1, into / 6));
    if (normal.y < 0.7) return;
    const grip = into > 0.5 ? 0.94 : t.voice === 'ball' ? 0.994 : 0.95;
    t.speed.x *= grip;
    t.speed.z *= grip;
    t.spin.set(t.speed.z / t.r, 0, -t.speed.x / t.r).multiplyScalar(t.voice === 'ball' ? 1 : 0.4);
    if (t.speed.length() < 0.14) { t.speed.set(0, 0, 0); t.spin.set(0, 0, 0); t.rest = true; this.say(t); }
  }

  // To leker kan ikke være på samme sted.
  apart() {
    const { toys } = this;
    for (let i = 0; i < toys.length; i++) for (let k = i + 1; k < toys.length; k++) {
      const [a, b] = [toys[i], toys[k]];
      const far = n.copy(b.at).sub(a.at).length();
      const deep = a.r + b.r - far;
      if (deep <= 0 || far < 1e-4 || (a.rest && b.rest)) continue;
      n.divideScalar(far);
      const into = a.speed.dot(n) - b.speed.dot(n);
      for (const [t, o, s] of [[a, b, -1], [b, a, 1]]) {
        if (t.holder || t.owner !== this.seat) continue;
        const share = o.r / (t.r + o.r); // den store flytter seg minst
        const to = v.copy(t.at).addScaledVector(n, s * deep * share);
        if (!this.stops(t.at, to.x, to.z, t.r)) t.at.copy(to);
        if (into > 0.2) { t.speed.addScaledVector(n, s * into * 1.6 * share); t.rest = false; }
      }
    }
  }

  shadows() {
    const { place, shape: size } = this.shade.geometry.attributes;
    for (let i = 0; i < MOST; i++) {
      const t = this.toys[i];
      if (!t) { size.setXYZW(i, 0, 0, 0, 0); continue; }
      const low = this.under(t.at, t.r);
      const wide = t.r * 1.25 * Math.max(0.25, 1 - 0.35 * (t.at.y - t.r - low));
      place.setXYZ(i, t.at.x, low + 0.014, t.at.z);
      size.setXYZW(i, wide, wide, 0, 0);
    }
    place.needsUpdate = size.needsUpdate = true;
  }

  voiceOf(t, force) {
    const { sound } = this.game;
    if (!sound || this.clock - t.last < 0.07 || force < 0.08) return;
    t.last = this.clock;
    const at = t.at.toArray();
    if (t.voice === 'and') squeak(sound, at, force);
    else if (t.voice === 'ball') boing(sound, at, force, t.r);
    else sound.from('bit', at, { level: 0.5 * force, rate: t.r > 0.2 ? 0.5 : 0.8 });
  }

  dispose() {
    for (const t of this.toys) t.mesh.removeFromParent();
    this.shade.geometry.dispose();
    this.shade.removeFromParent();
  }
}
