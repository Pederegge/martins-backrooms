// Farten i den siste flukten: stempler og kosedyr som skyter dere til værs, det myke gulvet som kaster deg opp igjen, sklia og båndene,
// laserne som beveger seg, pressene, slow motion i lufta, og maskinen som jager dere. Ruta står i jaktvei.js, og det man ser i jaktmaskin.js.
import * as THREE from 'three';
import { rules } from './nivaa.js';
import { setting } from './innstillinger.js';
import { FLOORS, SOFT, SPRINGS, floorOf } from './jaktvei.js';
import { clamp, smooth } from './smaatt.js';

const GRAVITY = 9.8;
const OVER = 1.25;                  // så høyt over der du lander, er toppen av spranget
const MOST = 12.5;                  // meter i sekundet bortover, aldri mer
const LOAD = 0.24;                  // sekunder stempelet synker før det skyter
const SLIDE = 6.4;                  // farten i sklia, jevn hele veien
// Slow motion mens du svever. Sett SLOW til false, eller åpne med ?slow=0, så er den borte.
export const SLOW = !new URLSearchParams(location.search).has('slow') || new URLSearchParams(location.search).get('slow') !== '0';
const [PACE, LASTS] = [0.27, 2.6];  // så sakte går det, og så mange sekunder
const [SHOCK, LIMIT] = [1.4, 3];    // sekunder fred etter et treff, og så mange treff du tåler før neste trygge sted

const beam = (a, b, move, seconds, phase, more = {}) => ({ a, b, move, seconds, phase, ...more });
// Laserne: fra a til b, og hvor langt de går til hver side av midten. rolls går bare én vei, og begynner forfra.
export const BEAMS = [
  beam([49.3, 10.5, 2.3], [49.3, 10.5, 11.2], [0, 2.4, 0], 3.6, 0),
  beam([45.4, 10.9, 2.3], [45.4, 10.9, 8.6], [0, 2.4, 0], 3.2, 0.4),
  beam([41.4, 11.2, 2.3], [41.4, 11.2, 8.6], [0, 2.4, 0], 3, 0.1),
  beam([34.2, 10.2, 17.5], [38.8, 10.2, 17.5], [0, 1.9, 0], 3.4, 0.2),
  beam([33.2, 15.2, 36.6], [43.2, 15.2, 40.4], [0, 2.1, 0], 3.8, 0.6),
  beam([53.6, 6.34, 52.5], [53.6, 6.34, 56.1], [-6.6, 0, 0], 4.4, 0, { rolls: true, back: true }),
  beam([53.6, 6.34, 52.5], [53.6, 6.34, 56.1], [-6.6, 0, 0], 4.4, 0.5, { rolls: true, back: true }),
  beam([41, 5.34, 52.5], [41, 5.34, 56.1], [-6.4, 0, 0], 4.6, 0.3, { rolls: true, back: true }),
];
// Pressene over båndene: midten, gulvet under, sekunder mellom slagene og når det første kommer.
export const PRESSES = [{ x: 51.4, z: 54.3, h: 6, seconds: 2.9, phase: 0 }, { x: 47.6, z: 54.3, h: 6, seconds: 2.9, phase: 0.45 }, { x: 37.8, z: 54.3, h: 5, seconds: 2.6, phase: 0.2 }];
export const RAM = { half: 0.72, up: 2.9, down: 0.12 };

const [p, q, d1, d2, rr] = Array.from({ length: 5 }, () => new THREE.Vector3());
// Korteste vei mellom to streker, fra a til b og fra c til d.
function between(a, b, c, d) {
  d1.subVectors(b, a); d2.subVectors(d, c); rr.subVectors(a, c);
  const [A, E, F] = [d1.dot(d1), d2.dot(d2), d2.dot(rr)];
  const [B, C] = [d1.dot(d2), d1.dot(rr)];
  const den = A * E - B * B;
  let s = den > 1e-6 ? clamp((B * F - C * E) / den, 0, 1) : 0;
  const t = clamp((B * s + F) / E, 0, 1);
  s = clamp((B * t - C) / A, 0, 1);
  return p.copy(a).addScaledVector(d1, s).distanceTo(q.copy(c).addScaledVector(d2, t));
}

// Hvor langt ned pressen er, fra 0 til 1.
export function pressed(o, time) {
  const t = (((time / o.seconds + o.phase) % 1) + 1) % 1;
  return t < 0.62 ? 0 : t < 0.68 ? smooth(0.62, 0.68, t) ** 2 : t < 0.8 ? 1 : 1 - smooth(0.8, 0.98, t);
}

export class Rush {
  // hurt(why, from) kalles når du har tålt nok, og flies(spring) når et stempel skyter deg av gårde.
  constructor(game, bane, { hurt = () => {}, flies = () => {}, lands = () => {} } = {}) {
    Object.assign(this, { game, bane, hurt, flies, lands, time: 0, springs: SPRINGS.map((s) => ({ ...s, sunk: 0 })) });
    this.beams = BEAMS.map((b) => ({ ...b, from: new THREE.Vector3(), to: new THREE.Vector3(), on: 1 }));
    this.reset();
  }

  reset() {
    this.calm();
    Object.assign(this, { flight: null, safe: null, load: 0, zaps: 0, shocked: 0, falls: 0 });
    this.game.homing = false;
  }

  get base() { const { head } = this.game; return this.game.baseAt(head.x, head.z) - this.bane.groundAt(head.x, head.z); }
  get feet() { return this.game.low - this.base; }
  get up() { const { game } = this; return game.inVR ? game.arms.velocity.y : -(game.fallSpeed || 0); }
  set up(v) { const { game } = this; if (game.inVR) game.arms.velocity.y = v; else game.fallSpeed = v === 0 ? -0.001 : -v; }
  get wants() { // du vil videre: stikka, løpetasten, et hopp eller et drag med armene
    const { game } = this;
    if (!game.inVR) return game.keys.has('KeyW') || game.keys.has('ArrowUp') || game.keys.has('KeyV') || Boolean(game.pad?.y < -0.3);
    const { velocity } = game.arms;
    return game.byStick || velocity.y > 0.6 || Math.hypot(velocity.x, velocity.z) > 1.1;
  }

  // Skyter deg til et bestemt sted, i meter. Du kommer alltid fram, hvor du enn ser. hold er gulvet du ikke skal opp gjennom.
  fly([x, y, z], { over = OVER, hold = null, slow = 0 } = {}) {
    const { game } = this;
    game.slings?.drop?.(false);
    if (game.slings) game.slings.goal = null;
    const rise = y - this.feet;
    this.flight = { x, y, z, hold, time: 0, slow };
    game.low += 0.08;
    this.up = Math.sqrt(2 * GRAVITY * (Math.max(0, rise) + over));
    game.homing = true;
    this.steer(0);
  }

  steer(delta) {
    const { game, flight: f } = this;
    const { head } = game;
    f.time += delta;
    const g = GRAVITY * game.arms.pull;
    const { up } = this;
    const rise = f.y - this.feet;
    const left = Math.max(0.05, (up + Math.sqrt(Math.max(0, up * up - 2 * g * rise))) / g);
    let [vx, vz] = [(f.x - head.x) / left, (f.z - head.z) / left];
    // Er du under kanten du skal opp på, venter du med å gå inn over den.
    const { hold: h } = f;
    if (h && this.feet < h.h + 0.5 && head.x + vx * 0.05 > h.x0 - 0.42 && head.x + vx * 0.05 < h.x1 + 0.42 && head.z + vz * 0.05 > h.z0 - 0.42 && head.z + vz * 0.05 < h.z1 + 0.42) vx = vz = 0;
    const fast = Math.hypot(vx, vz);
    const most = MOST * Math.sqrt(game.arms.pull);
    if (fast > most) { vx *= most / fast; vz *= most / fast; }
    if (game.inVR) { game.arms.velocity.x = vx; game.arms.velocity.z = vz; game.arms.flung = Math.max(0.01, fast); game.arms.propped = false; } else game.gliding = { x: vx, z: vz };
    game.homing = true;
  }

  stop() {
    const { game } = this;
    this.calm();
    this.flight = null;
    game.homing = false;
    game.gliding = null;
    game.arms.flung = 0;
    if (game.inVR) game.arms.velocity.set(0, Math.min(0, game.arms.velocity.y), 0);
  }

  // ---- Slow motion ----

  // Banen gjennom lufta er den samme, den tar bare lengre tid. Hodet ditt følger deg som ellers.
  slow(seconds = LASTS) {
    if (!SLOW || setting('comfort') > 1 || this.slowed || !this.flight) return false;
    this.slowed = { left: seconds };
    this.game.arms.pull *= PACE * PACE;
    this.up *= PACE;
    this.game.slow?.(seconds, PACE);
    this.game.sound?.once('fallvind');
    return true;
  }

  calm() {
    if (!this.slowed) return;
    this.slowed = null;
    this.game.arms.pull /= PACE * PACE;
    this.up /= PACE;
  }

  get pace() { return this.slowed ? PACE : 1; } // så fort går det som er i lufta sammen med deg

  // ---- Bilde for bilde ----

  update(delta) {
    const { game, bane } = this;
    this.time += delta * this.pace;
    this.shocked = Math.max(0, this.shocked - delta);
    for (const s of this.springs) s.sunk += ((s === this.on ? 1 : 0) - s.sunk) * Math.min(1, delta * (s === this.on ? 14 : 5));
    for (const b of this.beams) this.place(b);
    if (game.trip) { if (this.flight) this.stop(); return; }
    if (this.slowed && (this.slowed.left -= delta) <= 0) this.calm();
    const { head } = game;
    const { feet } = this;
    const stands = game.low <= game.baseAt(head.x, head.z) + 0.06 && !game.slings?.hanging;
    const on = stands ? floorOf(head.x, head.z, feet + 0.2) : null;
    this.on = null;
    if (this.flight) {
      if (game.slings?.hanging) { this.calm(); this.flight = null; } else if (this.flight.time > 0.12 && stands) { const { flight } = this; this.stop(); this.lands(on, flight); } else {
        this.steer(delta);
        const { flight: f } = this;
        if (f.slow && !this.slowed && this.up < 2.4) { const { slow } = f; f.slow = 0; this.slow(slow); }
      }
    } else if (on) this.stand(delta, on);
    else if (stands && this.soft(head.x, head.z, feet)) this.back();
    if (!this.flight || !this.slowed) this.touch();
  }

  soft(x, z, y) { return Object.values(SOFT).find((s) => x > s.x0 - 0.2 && x < s.x1 + 0.2 && z > s.z0 - 0.2 && z < s.z1 + 0.2 && y < s.h + 0.1); }

  // Du står på noe: et stempel, et bånd, sklia eller et vanlig dekk.
  stand(delta, on) {
    const { game } = this;
    const { head } = game;
    if (on.disc) {
      const spring = this.springs.find((s) => s.x === on.x && s.z === on.z);
      this.on = spring;
      this.safe = { x: on.x, z: on.z, y: on.top, p: on };
      // På lett venter stempelet til veien er fri. Ellers må du se etter selv.
      this.load = this.wants && !(rules().tough < 1 && !this.clear(on)) ? this.load + delta : 0;
      if (this.load < LOAD) return;
      this.load = 0;
      this.fly(on.to, { slow: this.flies(spring) || 0 });
      game.sound?.from('stot', [on.x, on.top, on.z], { level: 1, rate: 1.5, reach: 7 });
      game.shudder?.(0.8, 160);
      game.world.puffs?.ring(on.x, on.top + 0.05, on.z, on.r, { many: 9, size: 0.6, seconds: 0.9, up: 1.2 });
      return;
    }
    this.load = 0;
    const inner = (lo, hi, v) => clamp(v, Math.min(lo + 0.9, (lo + hi) / 2), Math.max(hi - 0.9, (lo + hi) / 2));
    if (on.slide) {
      this.safe = { x: FLOORS.f.x0 + 1, z: 48.5, y: FLOORS.f.h, p: FLOORS.f };
      this.shove(SLIDE * delta, (48.5 - head.z) * Math.min(1, 1.5 * delta));
      game.low = game.baseAt(game.head.x, game.head.z);
      if (game.inVR) game.arms.velocity.y = 0; else game.fallSpeed = 0;
      game.body.position.y = game.low;
      this.slides = 0.3;
      return;
    }
    if (on.run) this.shove(on.run * delta, 0);
    this.safe = { x: inner(on.x0, on.x1, head.x), z: inner(on.z0, on.z1, head.z), y: on.h, p: on };
    if (this.zone !== on.key) { this.zone = on.key; this.zaps = 0; }
  }

  // Flytter deg med gulvet, men aldri gjennom en vegg.
  shove(dx, dz) {
    const { game } = this;
    const to = game.glide(dx, dz);
    game.body.position.x += to.x - game.head.x;
    game.body.position.z += to.z - game.head.z;
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
  }

  // Det myke gulvet kaster deg tilbake dit du var. Er du under et dekk, tar det først et lite sprett ut på siden.
  back() {
    const { game, safe } = this;
    const { head } = game;
    if (!safe) return;
    const { p: deck } = safe;
    this.falls++;
    const under = (o, x, z, more = 0.45) => x > o.x0 - more && x < o.x1 + more && z > o.z0 - more && z < o.z1 + more;
    const here = this.soft(head.x, head.z, this.feet);
    game.sound?.from('kroppsfall', [head.x, here.h, head.z], { level: 0.8, rate: 1.4, reach: 4 });
    game.shudder?.(0.6, 120);
    game.world.puffs?.ring(head.x, here.h + 0.05, head.z, 0.8, { many: 7, size: 0.5, seconds: 0.9, up: 0.6 });
    const roofed = Object.values(FLOORS).find((o) => under(o, head.x, head.z, 0.3));
    if (!roofed) { this.fly([safe.x, safe.y, safe.z], { hold: deck.disc ? null : deck }); return; }
    // Nærmeste åpne sted på det samme myke gulvet.
    let best = null;
    for (let a = 0; a < 16; a++) for (const far of [1.2, 2.2, 3.4, 4.8]) {
      const [x, z] = [head.x + Math.sin(a * 0.3927) * far, head.z + Math.cos(a * 0.3927) * far];
      if (x < here.x0 + 0.5 || x > here.x1 - 0.5 || z < here.z0 + 0.5 || z > here.z1 - 0.5 || Object.values(FLOORS).some((o) => under(o, x, z, 0.5))) continue;
      const worth = far + 0.5 * Math.hypot(x - safe.x, z - safe.z);
      if (!best || worth < best.worth) best = { x, z, worth };
    }
    this.fly(best ? [best.x, here.h, best.z] : [safe.x, safe.y, safe.z], { over: 1 });
  }

  // ---- Laserne og pressene ----

  place(b, time = this.time) {
    const t = time / b.seconds + b.phase;
    const k = b.rolls ? ((t % 1) + 1) % 1 : Math.sin(t * Math.PI * 2);
    b.from.set(...b.a).add(p.set(...b.move).multiplyScalar(b.back ? 1 - k : k));
    b.to.set(...b.b).add(p);
    b.on = b.rolls ? smooth(0, 0.05, k) * smooth(1, 0.94, k) : 1;
  }

  // Er veien fri hvis du hopper nå? Regner ut hvor laserne er når du kommer forbi.
  clear(spring) {
    const [x, y, z] = spring.to;
    const up = Math.sqrt(2 * GRAVITY * (Math.max(0, y - spring.top) + OVER));
    const long = (up + Math.sqrt(up * up - 2 * GRAVITY * (y - spring.top))) / GRAVITY;
    const [low, high] = [new THREE.Vector3(), new THREE.Vector3()];
    let free = true;
    for (let t = 0; t < long && free; t += 0.06) {
      low.set(spring.x + (x - spring.x) * t / long, spring.top + up * t - GRAVITY / 2 * t * t, spring.z + (z - spring.z) * t / long);
      high.copy(low).setY(low.y + 1.7);
      for (const b of this.beams) { this.place(b, this.time + LOAD + t); if (between(low, high, b.from, b.to) < 0.45) { free = false; break; } }
    }
    for (const b of this.beams) this.place(b);
    return free;
  }

  touch() {
    if (this.shocked) return;
    const { game } = this;
    const { head } = game;
    const [low, high] = [this.lowest ??= new THREE.Vector3(), this.highest ??= new THREE.Vector3()];
    low.set(head.x, this.feet + 0.12, head.z);
    high.set(head.x, Math.max(low.y + 0.3, head.y + 0.05), head.z);
    for (const b of this.beams) if (b.on > 0.5 && between(low, high, b.from, b.to) < 0.15) { this.zap(b.from.clone().lerp(b.to, 0.5), 'laser'); return; }
    for (const o of PRESSES) {
      const k = pressed(o, this.time);
      if (k > 0.3 && Math.abs(head.x - o.x) < RAM.half + 0.1 && Math.abs(head.z - o.z) < 1.7 && Math.abs(this.feet - o.h) < 1.6) { this.zap(new THREE.Vector3(o.x, o.h + 1, o.z), 'presse'); return; }
    }
  }

  // Et treff. Du mister farten og faller, eller blir kastet bakover på båndet. Det siste treffet tar deg.
  zap(from, what) {
    const { game } = this;
    if (this.shocked) return;
    this.shocked = SHOCK;
    game.shudder?.(1, 260);
    game.flat?.(what === 'laser' ? 'sjokk' : 'stot', 0.8);
    game.spark(game.head.clone().setY(game.head.y - 0.4), 24);
    if (++this.zaps >= LIMIT && rules().tough >= 1) { this.stop(); this.hurt(what, from); return; }
    const p0 = this.safe?.p;
    if (this.flight || !p0 || p0.disc) { this.stop(); this.up = Math.min(this.up, 0.5); return; }
    if (p0.run || what === 'dytt') {
      const away = p0.run ? 1.7 : 0;
      const [x, z] = p0.run ? [head(game).x + away, game.head.z] : [game.head.x + (game.head.x - from.x > 0 ? 1.1 : -1.1), game.head.z + (game.head.z - from.z > 0 ? 0.6 : -0.6)];
      const o = p0.run && x > p0.x1 ? { x0: p0.x1, x1: p0.x1 + 2, z0: p0.z0, z1: p0.z1 } : p0;
      this.fly([clamp(x, o.x0 + 0.6, o.x1 - 0.6), p0.h, clamp(z, o.z0 + 0.6, o.z1 - 0.6)], { over: 0.35 });
    }
  }
}
const head = (game) => game.head;
