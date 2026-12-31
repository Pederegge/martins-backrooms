// Lekene i Sandbox: baller, ender og bananer i alle størrelser. De spretter i gulv, vegger og kasser, og kan bæres, kastes, skytes og sparkes.
// Peker du på noe langt unna og griper, kommer det til deg i gripestrålen. Tar du i en leke med begge hendene, kan du dra den stor eller klemme den liten.
// Med venner over nett regnes en leke ut hos den som rørte den sist, og de andre følger etter. mark teller hver gang noen tar over.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { passes } from '../monstre/blaster.js';
import { paint } from './formfarge.js';
import { roomPaint } from './hatter.js';
import { LARGE, TOYS, boing, squeak } from './leker.js';
import { contacts } from './flater.js';
import { PLASTIC } from './stoffer.js';
import { SURFACE } from './vann.js';
import { Ray } from './gripestraale.js';
import { notches } from './tastatur.js';

const MOST = 18;               // leker på banen. Den eldste som ingen holder, blir borte når det kommer en til
const FALL = 8;
const POWER = 1.25;            // kastet går litt lenger enn hånden din skulle tilsi
const FASTEST = 12;            // meter i sekundet
const GRAB = 0.2;              // så nær må hånden være, utenom størrelsen
const NEAR = 2.4;              // og så nær på skjermen
const HARD = 4.5;              // så fort må den gå for å velte noen
const SPEAKS = 0.1;            // sekunder mellom hver gang vi sier hvor en leke er
const REMINDS = 3;             // og hvor de som ligger stille, er
const REACH = 16;              // så langt når gripestrålen
const REELS = 13;              // og så fort drar den til seg, i meter i sekundet
const [SMALLEST, BIGGEST] = [0.05, 0.9]; // så liten og så stor kan en leke bli
const NOTCH = 1.18;            // hvor mye større den blir for hvert hakk på hjulet

const v = new THREE.Vector3();
const n = new THREE.Vector3();
const turn = new THREE.Quaternion();
const short = (x) => Math.round(x * 100) / 100;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const [red, beach, green, banana, , duck] = TOYS;
// Ballongen stiger, og festes i det den treffer: leker og monstre. Nok ballonger løfter hva som helst. Holder du den selv, blir du lett.
const STRING = 0.42;           // så lang er snora
const STICKS = 3;              // sekunder etter at du slapp den, den kan feste seg
const BIND = 0.22;             // så nær må den være
const balloon = {
  r: 0.15, spring: 0.35, voice: 'ballong',
  make: () => [
    paint(new THREE.SphereGeometry(0.15, 30, 22).scale(1, 1.16, 1), (x, y) => (y < -0.16 ? '#a81f4c' : '#ff3f7f'), 0.03, PLASTIC),
    paint(new THREE.ConeGeometry(0.028, 0.04, 12).translate(0, -0.185, 0), '#a81f4c', 0),
    paint(new THREE.CylinderGeometry(0.0035, 0.0035, STRING - 0.2, 5).translate(0, -0.2 - (STRING - 0.2) / 2, 0), '#f4ead2', 0),
  ],
};
// of er formen i leker.js, og big hvor mange ganger så stor den er.
export const KINDS = {
  ball: { name: 'BALL', of: red, big: 1.4 },
  beach: { name: 'BEACH BALL', of: beach, big: 1.6 },
  huge: { name: 'GIANT BALL', of: beach, big: 4.2, air: 0.5 },
  bouncy: { name: 'BOUNCY BALL', of: green, big: 1.5, spring: 0.97 },
  duck: { name: 'DUCK', of: duck, big: 1.4 },
  hugeduck: { name: 'GIANT DUCK', of: { ...duck, make: LARGE.duck }, big: 7, spring: 0.55 },
  banana: { name: 'BANANA', of: banana, big: 1.5 },
  hugebanana: { name: 'GIANT BANANA', of: { ...banana, make: LARGE.banana }, big: 7 },
  balloon: { name: 'BALLOON', of: balloon, big: 1, lifts: true },
};

export const sizeOf = (kind) => ({ r: KINDS[kind].of.r * KINDS[kind].big });

const shapes = new Map(); // formene brukes om igjen neste gang
const shape = (of) => { if (!shapes.has(of)) shapes.set(of, mergeGeometries(of.make())); return shapes.get(of); };

export class Playground {
  // range er kapittelet, se sandkasse.js.
  constructor(range) {
    Object.assign(this, { range, game: range.game, bane: range.bane, toys: [], made: 0, clock: 0, wait: 0, remind: 0, held: { L: null, R: null }, trail: { L: [], R: [] }, was: { L: true, R: true }, gone: new Set(), rays: { L: new Ray(range.group), R: new Ray(range.group) }, stretch: null });
    this.listen();
    this.shade = contacts(Array.from({ length: MOST }, () => ({ at: [0, -50, 0], wide: [0, 0] })));
    range.group.add(this.shade);
  }

  // På skjerm: T griper på avstand eller legger fra seg, og hjulet gjør det du holder større og mindre. Begge kommer før våpnene.
  listen() {
    const turns = notches((d) => { const t = this.held.R; if (t && !t.beast) this.resize(t, t.big * (d < 0 ? NOTCH : 1 / NOTCH)); });
    this.wheel = (e) => { if (!this.held.R || this.game.inVR) return; e.stopImmediatePropagation(); turns(e); };
    this.key = (e) => {
      const { game } = this;
      if (e.code !== 'KeyT' || e.metaKey || e.ctrlKey || e.target.closest?.('input, textarea, select') || game.inVR || !game.running || game.light || game.trip || !this.range.playing) return;
      if (!this.held.R && !this.far(game.head, game.forward)) return;
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (this.held.R) this.release('R'); else this.pull('R', this.far(game.head, game.forward));
    };
    addEventListener('wheel', this.wheel, { capture: true, passive: true });
    addEventListener('keydown', this.key, true);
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
    const t = { id, kind, mesh, at: mesh.position, r: of.r * big, spring: of.spring, air: of.air, voice: of.voice, ...more, speed: new THREE.Vector3(), spin: new THREE.Vector3(), goal: null, rest: false, owner: this.seat, mark: 0, holder: null, wide: of.r, big, last: 0, by: 'you' };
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
      for (const side of ['L', 'R']) if (this.held[side] === t) { this.held[side] = this.stretch = null; this.rays[side].hide(); }
      this.range.puffs.puff(t.at.x, t.at.y, t.at.z, t.r, 0.6, 0, 0.4, 0);
    }
    if (tell) this.range.net.tell('vekk', { i: id });
  }

  clear() { for (const t of [...this.toys]) this.remove(t.id); }

  // --- Ballongene ---

  // Hvor mange du holder i hendene.
  get aloft() { return ['L', 'R'].filter((s) => this.held[s]?.lifts && !this.held[s].pulls).length; }

  tied(id) { return this.toys.filter((t) => t.tie === id); }

  // Det en ballong er festet i: stedet snora er bundet, eller ingenting når det er borte.
  knot(t) {
    if (t.tie.startsWith('b')) {
      const b = this.range.beasts.list.find((o) => `b${o.slot}` === t.tie && o.ready && o.monster.away <= 0);
      return b ? this.range.beasts.middle(b).add(v.set(0, 0.5 * b.monster.kind.size, 0)) : null;
    }
    const o = this.toys.find((q) => q.id === t.tie);
    return o ? o.at.clone().setY(o.at.y + 0.8 * o.r) : null;
  }

  // En ballong du nettopp slapp, fester seg i det den kommer borti.
  binds(t) {
    if (t.tie || !(this.clock < t.sticks)) return;
    const low = v.copy(t.at).setY(t.at.y - 0.5 * STRING * t.big);
    const near = (at, r) => Math.min(at.distanceTo(t.at), at.distanceTo(low)) < r + BIND;
    const o = this.toys.find((q) => !q.lifts && q.holder !== 'you' && near(q.at, q.r));
    const b = o ? null : this.range.beasts.list.find((q) => q.ready && q.monster.away <= 0 && near(this.range.beasts.middle(q), 0.55 * q.monster.kind.size));
    if (!o && !b) return;
    t.tie = o ? o.id : `b${b.slot}`;
    this.voiceOf(t, 1);
    this.say(t);
  }

  // Den henger over det den er festet i, og flere ballonger sprer seg.
  hangs(t, dt) {
    const at = this.knot(t);
    if (!at) { t.tie = null; t.speed.set(0, 0.5, 0); return; }
    const all = this.tied(t.tie);
    const [i, many] = [all.indexOf(t), all.length];
    const out = many > 1 ? 0.13 * Math.sqrt(many) * t.big : 0;
    const a = (i / many) * 6.28 + this.clock * 0.25;
    at.add(v.set(Math.cos(a) * out, STRING * t.big + 0.04 * Math.sin(this.clock * 1.7 + i), Math.sin(a) * out));
    t.at.lerp(at, 1 - Math.exp(-10 * dt));
    t.mesh.quaternion.slerp(turn.setFromUnitVectors(n.set(0, 1, 0), v.set(Math.cos(a) * out, STRING * t.big, Math.sin(a) * out).normalize()), 1 - Math.exp(-8 * dt));
  }

  pop(t) {
    const { x, y, z } = t.at;
    this.range.confetti(t.at);
    this.game.sound.from('bit', [x, y, z], { level: 1.2, rate: 2.6, reach: 6 });
    this.remove(t.id, true);
  }

  // --- Venner over nett ---

  say(t, to) {
    if (!this.range.net.company) return;
    const { at, speed, mesh: { quaternion: q } } = t;
    this.range.net.tell('leke', { i: t.id, k: t.kind, m: t.mark, h: t.holder ? 1 : 0, b: short(t.big), o: t.tie ?? 0, p: [at.x, at.y, at.z].map(short), v: [speed.x, speed.y, speed.z].map(short), q: [q.x, q.y, q.z, q.w].map(short) }, to);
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
    if (typeof d.i !== 'string' || d.i.length > 20 || !Object.hasOwn(KINDS, d.k) || !good(d.p, 3, 500) || !good(d.v, 3, 60) || !good(d.q, 4, 1.1) || !Number.isInteger(d.m) || !(d.b > 0) || this.gone.has(d.i)) return;
    let t = this.toys.find((o) => o.id === d.i);
    if (!t) {
      if (this.toys.length >= MOST + 6) return;
      t = this.make(d.k, v.set(...d.p), d.i);
      Object.assign(t, { owner: seat, mark: d.m });
    } else if (d.m < t.mark || (d.m === t.mark && t.owner !== seat && seat > t.owner)) return;
    for (const s of ['L', 'R']) if (this.held[s] === t) { this.held[s] = this.stretch = null; this.rays[s].hide(); } // den andre rakk det først
    t.pulls = false;
    Object.assign(t, { owner: seat, mark: d.m, holder: d.h ? `p${seat}` : null, by: `p${seat}`, goal: new THREE.Vector3(...d.p), rest: false });
    t.tie = typeof d.o === 'string' && d.o.length <= 20 ? d.o : null;
    if (d.b !== short(t.big)) this.resize(t, d.b);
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
      if (t && (t.beast || t.pulls)) this.reel('R', v.set(0.25, -0.25, -0.3).applyMatrix4(camera.matrixWorld).clone(), game.forward, delta);
      else this.rays.R.hide();
      if (t && !t.beast && !t.pulls) this.hold(t, v.set(0.1, -0.16 - 0.4 * t.r, -0.5 - t.r).applyMatrix4(camera.matrixWorld), camera.getWorldQuaternion(turn));
      return;
    }
    const down = this.pads();
    for (const side of ['L', 'R']) {
      const hand = hands[side];
      if (!hand || game.trip) { this.rays[side].hide(); this.release(side); this.trail[side].length = 0; this.was[side] = true; continue; }
      const palm = hand.position.clone().addScaledVector(hand.direction, 0.09);
      const trail = this.trail[side];
      trail.push({ at: palm, left: delta });
      while (trail.length > 7) trail.shift();
      const t = this.held[side];
      const { stretch } = this;
      this.rays[side].hide();
      if (stretch?.side === side) {
        hand.hold = 1;
        if (!down[side]) this.stretch = null;
      } else if (t && (t.beast || t.pulls)) {
        hand.hold = 1;
        this.reel(side, palm, hand.direction, delta);
        if (!down[side] && this.held[side]) this.release(side, t.beast ? null : this.pace(trail).multiplyScalar(POWER));
      } else if (t && stretch) {
        // Begge hendene har den. Den er midt mellom dem og like stor som hendene er langt fra hverandre.
        const other = hands[stretch.side];
        hand.hold = 1;
        if (!other) this.stretch = null;
        else {
          const to = other.position.clone().addScaledVector(other.direction, 0.09);
          this.resize(t, stretch.big * Math.max(0.05, to.distanceTo(palm)) / stretch.far);
          // Hendene ligger på utsiden av den, så en stor leke vokser bort fra deg og ikke inn i ansiktet.
          const ahead = Math.sqrt(Math.max(0, t.r ** 2 - 0.25 * to.distanceToSquared(palm)));
          this.hold(t, v.copy(palm).add(to).multiplyScalar(0.5).addScaledVector(n.copy(game.forward).setY(0).normalize(), ahead), t.mesh.quaternion);
          if (!down[side]) { this.held[side] = null; this.held[stretch.side] = t; this.stretch = null; }
        }
      } else if (t) {
        hand.hold = 1;
        this.hold(t, v.copy(palm).addScaledVector(hand.direction, Math.max(0, t.r - 0.06)), turn.setFromUnitVectors(n.set(0, 0, 1), hand.direction));
        if (!down[side]) this.release(side, this.pace(trail).multiplyScalar(POWER));
      } else if (down[side] && !this.was[side]) {
        const near = this.toys.filter((o) => o.at.distanceTo(palm) < GRAB + o.r).sort((a, b) => a.at.distanceTo(palm) - a.r - b.at.distanceTo(palm) + b.r)[0];
        const other = side === 'L' ? 'R' : 'L';
        if (near && near === this.held[other] && !near.pulls) {
          this.stretch = { side, big: near.big, far: Math.max(0.12, this.trail[other].at(-1)?.at.distanceTo(palm) ?? 0.12) };
          game.shudder?.(0.4, 40, side);
        } else if (near) this.take(side, near);
        else if (!game.arms?.hands?.[side]?.near) { const seen = this.far(palm, hand.direction); if (seen) this.pull(side, seen); }
      } else {
        const seen = this.range.playing && this.far(palm, hand.direction);
        if (seen) this.rays[side].aim(palm, hand.direction, this.middle(seen), 0.5 * seen.r + 0.05, 0, 0.55);
        if (trail.length > 2) this.palms.push({ at: palm, side, speed: this.pace(trail) });
      }
      this.was[side] = down[side];
    }
  }

  hold(t, at, how) { t.at.copy(at); t.mesh.quaternion.copy(how); }

  // --- Gripestrålen ---

  middle(t) { return t.beast ? this.range.beasts.middle(t.beast) : t.at; }

  // Det strålen treffer: en leke eller et monster, det som er nærmest midten av den. Det må være fri sikt dit.
  far(from, way) {
    let best = null;
    const tries = (t, at) => {
      const to = n.copy(at).sub(from);
      const along = to.dot(way);
      if (along < 0.3 || along > REACH) return;
      const off = to.addScaledVector(way, -along).length() - t.r;
      if (off > 0.1 + 0.05 * along || (best && off / along >= best.off)) return;
      if (this.bane.wallsBetween(from.x, from.z, at.x, at.z) || this.bane.lofts.between(from, at)) return;
      best = { t, off: off / along };
    };
    for (const t of this.toys) if (!t.holder) tries(t, t.at);
    for (const b of this.range.beasts.list) if (this.range.beasts.stands(b) && !(b.fly?.held)) tries({ beast: b, r: 0.45 * b.monster.kind.size }, this.range.beasts.middle(b));
    return best?.t ?? null;
  }

  pull(side, t) {
    if (t.beast) { this.range.beasts.grab(t.beast); this.held[side] = t; this.trail[side].length = 0; } else { this.take(side, t); t.pulls = true; }
    this.game.sound.once('ping');
    this.game.shudder?.(0.6, 90, side);
  }

  // Drar det til hånden. Lekene ender i den, og monstrene blir hengende foran deg, så du kan svinge dem rundt.
  reel(side, palm, way, delta) {
    const t = this.held[side];
    const dt = Math.min(delta, 0.05);
    if (t.beast) {
      const { beasts } = this.range;
      const { size } = t.beast.monster.kind;
      if (!beasts.lift(t.beast, v.copy(palm).addScaledVector(way, 1.5 + 0.6 * size), dt)) { this.held[side] = null; this.rays[side].hide(); return; }
      this.rays[side].aim(palm, way, beasts.middle(t.beast), 0.3 * size, 0.8);
      return;
    }
    const to = v.copy(palm).addScaledVector(way, Math.max(0, t.r - 0.06));
    const far = to.distanceTo(t.at);
    const step = Math.min(far, REELS * dt);
    if (far > 1e-4) t.at.addScaledVector(n.copy(to).sub(t.at).divideScalar(far), step);
    t.mesh.rotation.y += 5 * dt;
    if (far - step < 0.12) { t.pulls = false; this.trail[side].length = 0; this.voiceOf(t, 0.7); this.game.shudder?.(0.7, 60, side); this.rays[side].hide(); } else this.rays[side].aim(palm, way, t.at, 0.7 * t.r + 0.04, 0.8);
  }

  // big er hvor mange ganger større enn formen i leker.js den er.
  resize(t, big) {
    t.big = THREE.MathUtils.clamp(big, SMALLEST / t.wide, BIGGEST / t.wide);
    t.r = t.wide * t.big;
    t.mesh.scale.setScalar(t.big);
    t.rest = false;
  }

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
    Object.assign(t, { holder: 'you', by: 'you', rest: false, tie: null });
    this.trail[side].length = 0;
    this.game.shudder?.(0.4, 40, side);
    this.voiceOf(t, 0.7);
    this.say(t);
  }

  release(side, speed = null) {
    const t = this.held[side];
    if (!t) return;
    this.held[side] = null;
    if (this.stretch) this.stretch = null;
    this.rays[side].hide();
    if (t.beast) { this.range.beasts.toss(t.beast, speed); return; }
    t.holder = null;
    t.pulls = false;
    t.free = this.clock + 0.3;
    if (t.lifts) t.sticks = this.clock + STICKS;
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
    if (t.lifts) { if (bolt.mine || bolt.back) this.pop(t); return true; }
    if (bolt.mine || bolt.back) this.push(t, n.copy(bolt.way).multiplyScalar((bolt.heavy ? 9 : 4) / Math.max(0.6, t.r * 2)).add(v.set(0, 1.4, 0)));
    return true;
  }

  blast(p, wide) {
    for (const t of [...this.toys]) {
      const far = t.at.distanceTo(p);
      if (t.holder || far > wide + t.r + 1) continue;
      if (t.lifts) { if (t.owner === this.seat) this.pop(t); continue; }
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
      if (t.tie && !t.holder) this.hangs(t, dt);
      else if (t.owner !== this.seat) this.follow(t, dt);
      else if (!t.holder) {
        for (const h of this.palms ?? []) this.slap(t, h);
        if (t.lifts) this.binds(t); else for (const f of fighters) this.kick(t, f, dt);
        if (t.rest && this.toys.some((o) => o.tie === t.id)) t.rest = false;
        if (!t.rest) { const steps = Math.ceil(dt / 0.014 * Math.max(1, t.speed.length() * 0.014 / t.r)); for (let i = 0; i < steps && !t.rest; i++) this.move(t, dt / steps); if (!t.lifts) this.meets(t); }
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
    if (t.lifts) {
      // Den stiger rolig til den ligger under taket, og snora henger rett ned.
      speed.y += 2.2 * dt;
      speed.multiplyScalar(Math.exp(-2.4 * dt));
      t.spin.set(0, 0, 0);
      t.mesh.quaternion.slerp(turn.identity(), 1 - Math.exp(-5 * dt));
      if (at.y > this.bane.groundAt(at.x, at.z) + 22) { this.remove(t.id, true); t.rest = true; return; }
    } else speed.y -= FALL * (this.range.moon ? 0.22 : 1) * dt;
    const pulls = t.lifts ? 0 : this.tied(t.id).length;
    if (pulls) {
      speed.y += (FALL * (this.range.moon ? 0.22 : 1) * 1.2 * pulls) / Math.max(1, r / 0.15) * dt;
      speed.multiplyScalar(Math.exp(-1.6 * dt));
      if (at.y > this.bane.groundAt(at.x, at.z) + 5) speed.y = Math.min(speed.y, 0);
    }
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
    t.rest = t.rest && !pulls;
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
      if (deep <= 0 || far < 1e-4 || (a.rest && b.rest) || a.tie || b.tie) continue;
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
    removeEventListener('wheel', this.wheel, true);
    removeEventListener('keydown', this.key, true);
    for (const ray of Object.values(this.rays)) ray.dispose();
    for (const t of this.toys) t.mesh.removeFromParent();
    this.shade.geometry.dispose();
    this.shade.removeFromParent();
  }
}
