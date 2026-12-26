// Aper som oppfører seg som aper. De sitter og klør seg, slår kollbøtter, klatrer i det som er i nærheten, leker sisten,
// plukker i pelsen til hverandre og dunker seg på brystet. Når noen ber dem gå et sted, går de dit, og finner på noe der også.
// Brukes i jungelen i starten, i arenaen og hjemme igjen til slutt.
import * as THREE from 'three';
import { Chimp } from './ape.js';

const APART = 0.75;      // så langt fra hverandre holder de seg når de går
const [STROLL, RUN, CATCH] = [1.5, 2.7, 4]; // meter i sekundet: når de rusler, leker og skal ta deg igjen
const FALL = 7;          // hvor fort de kommer ned hvis de slipper taket
const CALLS = ['sjimp-klynk2', 'sjimp-glad', 'sjimp-rop'];

const V = (...a) => new THREE.Vector3(...a);
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const between = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const smooth = THREE.MathUtils.smoothstep;

// Hvor lenge hver ting varer, i sekunder. often er hvor ofte den velges. far er sant for det som tar dem med et annet sted.
const ACTS = {
  sit: { often: 2, long: [2.5, 5] },
  scratch: { often: 2.5, long: [2, 3.6] },
  beat: { often: 1, long: [1.6, 2.2] },
  hop: { often: 1.2, long: [1.2, 2] },
  tumble: { often: 2.5, long: [0.95, 0.95] },
  wander: { often: 1.5, long: [5, 7], far: true },
  climb: { often: 3, long: [14, 14], far: true },
  tag: { often: 3, long: [6, 8], far: true },
  groom: { often: 1, long: [8, 10], far: true },
};

export class Mate {
  // place er stedet de er: ground(x, z) er høyden på bakken, free(x, z) om det går an å stå der, perches er stammer med { x, z, r, top },
  // home er { x, z, r } der de holder seg, og pals er alle apene. route(mate, goal) kan finne en vei rundt vegger.
  constructor(file, light, group, place, { x, z, heading = 0, size = 1, legs = false, sound = null }) {
    this.chimp = new Chimp(file, light, group, { x, z, heading, legs });
    this.chimp.root.scale.setScalar(size);
    Object.assign(this, { place, size, sound, act: null, time: Math.random() * 20, call: between(2, 9), rate: 1.12 - 0.14 * size + 0.05 * Math.random(), last: null });
    this.chimp.ground = place.ground(x, z);
    place.pals.push(this);
  }

  get x() { return this.chimp.x; }
  get z() { return this.chimp.z; }
  get aloft() { return this.chimp.ground > this.place.ground(this.x, this.z) + 0.3; }

  begin(name, more = {}) {
    this.leave();
    this.last = name;
    this.act = { name, time: 0, length: between(...(ACTS[name]?.long ?? [3, 5])), ...more };
  }

  // Slutter med det den holder på med. Er den oppe i et tre, slipper den seg ned.
  leave() {
    this.act = null;
    this.chimp.spin = 0;
  }

  // Finner på noe nytt. near er sant når den skal holde seg der den er.
  choose(near) {
    const { place, chimp } = this;
    const pals = place.pals.filter((p) => p !== this && !p.busy && !p.aloft && gap(p, this) < 7);
    const perch = (place.perches ?? []).filter((t) => gap(t, this) < 9 && gap(t, this) > t.r + 0.4 && !place.pals.some((p) => p.act?.perch === t));
    const ahead = { x: this.x + Math.sin(chimp.heading) * 1.5, z: this.z + Math.cos(chimp.heading) * 1.5 };
    const can = Object.entries(ACTS).filter(([name, a]) => name !== this.last && !(near && a.far)
      && (name !== 'climb' || perch.length) && (!['tag', 'groom'].includes(name) || pals.length) && (name !== 'tumble' || place.free(ahead.x, ahead.z)));
    let left = Math.random() * can.reduce((sum, [, a]) => sum + a.often, 0);
    const name = can.find(([, a]) => (left -= a.often) <= 0)?.[0] ?? 'sit';
    if (name === 'climb') this.begin(name, { perch: pick(perch), step: 'to', up: 0 });
    else if (name === 'wander') this.begin(name, { goal: this.somewhere() });
    else if (name === 'tag' || name === 'groom') {
      const pal = pick(pals);
      this.begin(name, { pal });
      pal.begin(name === 'tag' ? 'flee' : 'sit', { length: this.act.length, goal: pal.somewhere() });
    } else this.begin(name);
  }

  // Midt i noe med en annen.
  get busy() { return ['tag', 'groom', 'flee', 'climb'].includes(this.act?.name); }

  somewhere() {
    const { home, free } = this.place;
    for (let i = 0; i < 12; i++) {
      const [a, r] = [Math.random() * 2 * Math.PI, home.r * Math.sqrt(Math.random())];
      const at = { x: home.x + Math.sin(a) * r, z: home.z + Math.cos(a) * r };
      if (free(at.x, at.z)) return at;
    }
    return { x: this.x, z: this.z };
  }

  cry(name = pick(CALLS), level = 1) {
    this.sound?.from(name, [this.x, this.chimp.ground + 0.7, this.z], { level, rate: this.rate, reach: 4 });
  }

  turn(delta, x, z, quick = 6) {
    const { chimp } = this;
    chimp.heading += wrap(Math.atan2(x - chimp.x, z - chimp.z) - chimp.heading) * Math.min(1, delta * quick);
  }

  // Et skritt mot målet. Svarer ja når den er framme.
  walk(delta, goal, speed, close = 0.25) {
    const { chimp, place } = this;
    const far = gap(goal, chimp);
    if (far < close) return true;
    const to = place.route?.(this, goal) ?? goal;
    const push = V(to.x - chimp.x, 0, to.z - chimp.z).normalize();
    for (const p of place.pals) {
      const d = gap(p, chimp);
      if (p !== this && d < APART && d > 0.01) push.add(V(chimp.x - p.x, 0, chimp.z - p.z).multiplyScalar((APART - d) * 1.6 / d));
    }
    const way = Math.atan2(push.x, push.z);
    const go = Math.min(far, speed * delta);
    // Står noe i veien, går den rundt på den siden den først prøvde.
    this.side ??= Math.random() < 0.5 ? 1 : -1;
    for (const off of [0, 0.5, 1, 1.5, 2.1]) {
      const at = way + off * this.side;
      const [x, z] = [chimp.x + Math.sin(at) * go, chimp.z + Math.cos(at) * go];
      if (!place.free(x + Math.sin(at) * 0.12, z + Math.cos(at) * 0.12)) continue;
      chimp.x = x;
      chimp.z = z;
      chimp.heading += wrap(at - chimp.heading) * Math.min(1, delta * 9);
      return false;
    }
    this.side *= -1;
    return false;
  }

  // wish er noe den skal: { x, z, close, speed, act } er et sted, og act det den gjør når den er framme, om noe spesielt.
  // Uten et ønske finner den på ting selv.
  update(delta, eye, wish = null) {
    const { chimp, place } = this;
    this.time += delta;
    this.call -= delta;
    let pose = null;
    if (wish && this.travelling(wish)) {
      if (this.act) this.leave();
      this.coming = !this.walk(delta, wish, wish.speed ?? CATCH, wish.close ?? 0.4);
      pose = { moving: true, look: eye };
    } else {
      this.coming = false;
      if (wish?.act && this.act?.name !== wish.act) this.begin(wish.act, { length: Infinity });
      if (!this.act) this.choose(Boolean(wish));
      this.act.time += delta;
      const { name, time, length } = this.act;
      pose = this[name](delta, this.act, eye);
      if (time > length || pose === null) this.leave();
    }
    // Bakken under den. Den faller mykt hvis den har sluppet en stamme.
    if (!this.act?.held) {
      const floor = place.ground(chimp.x, chimp.z) + (this.act?.high ?? 0);
      chimp.ground = chimp.ground > floor + 0.4 ? Math.max(floor, chimp.ground - FALL * delta) : chimp.ground + (floor - chimp.ground) * Math.min(1, delta * 12);
    }
    if (this.call < 0) { this.call = between(8, 20); this.cry(undefined, 0.8); }
    chimp.update(delta, eye, pose ?? {});
  }

  travelling(wish) { return gap(wish, this) > (this.coming ? wish.close ?? 0.4 : (wish.close ?? 0.4) + 0.9); }

  // --- Alt de finner på. Hver av dem svarer med hvordan kroppen er, eller null når den er ferdig ---

  // Ser seg rundt, og av og til på deg.
  sit(delta, act, eye) {
    act.look ??= { at: null, wait: 0 };
    act.look.wait -= delta;
    if (act.look.wait < 0) {
      act.look.wait = between(0.9, 2);
      act.look.at = Math.random() < 0.45 ? eye : V(this.x + between(-3, 3), this.chimp.ground + between(0.2, 1.8), this.z + between(-3, 3));
    }
    if (act.look.at === eye && gap(eye, this) < 5) this.turn(delta, eye.x, eye.z, 2);
    return { look: act.look.at, roll: 0.1 * Math.sin(this.time * 0.9) };
  }

  // Klør seg på hodet, i siden eller under armen.
  scratch(delta, act) {
    const { chimp } = this;
    act.where ??= pick([[0.13, 0.72, 0.02], [0.17, 0.3, 0.12], [-0.1, 0.42, 0.14]]);
    act.side ??= Math.random() < 0.5 ? 'L' : 'R';
    const s = act.side === 'L' ? 1 : -1;
    const [x, y, z] = act.where;
    const rub = 0.035 * Math.sin(act.time * 24) * (Math.sin(act.time * 3.1) > -0.6 ? 1 : 0.1);
    return { hands: { [act.side]: this.at(s * x, y + rub, z + rub * 0.6) }, roll: s * 0.24, look: chimp.spot(s * 0.6, 0.3, 1) };
  }

  // Dunker seg på brystet og roper.
  beat(delta, act, eye) {
    if (!act.said) { act.said = true; this.cry('sjimp-rop', 1); }
    if (gap(eye, this) < 6) this.turn(delta, eye.x, eye.z, 4);
    const hand = (s) => this.at(s * 0.08, 0.40, 0.16 + 0.13 * Math.max(0, Math.sin(act.time * 15 + (s > 0 ? 0 : Math.PI))));
    act.high = 0.05 * Math.abs(Math.sin(act.time * 7.5));
    return { look: eye, hands: { L: hand(1), R: hand(-1) } };
  }

  // Hopper opp og ned med armene i været.
  hop(delta, act, eye) {
    if (!act.said) { act.said = true; this.cry('sjimp-glad', 1); }
    if (gap(eye, this) < 8) this.turn(delta, eye.x, eye.z, 4);
    act.high = 0.26 * Math.abs(Math.sin(act.time * 6.2));
    const hand = (s) => this.at(s * 0.34, 1.02 + 0.1 * Math.sin(this.time * 13 + s), 0.1);
    return { look: eye, hands: { L: hand(1), R: hand(-1) } };
  }

  // En kollbøtte.
  tumble(delta, act) {
    const { chimp, place } = this;
    const t = Math.min(1, act.time / act.length);
    const [x, z] = [chimp.x + Math.sin(chimp.heading) * 1.4 * delta, chimp.z + Math.cos(chimp.heading) * 1.4 * delta];
    if (place.free(x, z)) { chimp.x = x; chimp.z = z; }
    chimp.spin = 2 * Math.PI * smooth(t, 0.12, 0.95);
    act.high = 0.12 * Math.sin(Math.PI * t);
    return {};
  }

  wander(delta, act, eye) {
    if (this.walk(delta, act.goal, STROLL)) return null;
    return { moving: true, look: eye };
  }

  // Løper fra den som leker sisten med den.
  flee(delta, act, eye) {
    if (this.walk(delta, act.goal, RUN)) act.goal = this.somewhere();
    return { moving: true, look: eye };
  }

  tag(delta, act) {
    const { pal } = act;
    if (pal.act?.name !== 'flee') return null;
    if (this.walk(delta, pal, RUN * 1.12, 0.6)) {
      // Tatt! Begge hopper.
      this.begin('hop');
      pal.begin('hop');
      return {};
    }
    return { moving: true, look: V(pal.x, pal.chimp.ground + 0.6, pal.z) };
  }

  // Setter seg bak en annen og plukker i pelsen.
  groom(delta, act) {
    const { pal } = act;
    if (pal.act?.name !== 'sit' && !act.there) return null;
    const { heading, ground } = pal.chimp;
    act.there ||= this.walk(delta, { x: pal.x - Math.sin(heading) * 0.55, z: pal.z - Math.cos(heading) * 0.55 }, STROLL, 0.2);
    if (!act.there) return { moving: true };
    if (gap(pal, this) > 1.1) return null;
    this.turn(delta, pal.x, pal.z);
    const hand = (s) => V(pal.x, ground + (s > 0 ? 0.62 : 0.42) * pal.size + 0.03 * Math.sin(act.time * 7 + s), pal.z)
      .add(V(this.x - pal.x, 0, this.z - pal.z).normalize().multiplyScalar(0.16 + 0.05 * Math.max(0, Math.sin(act.time * 5 + 2 * s))));
    return { look: V(pal.x, ground + 0.5, pal.z), hands: { L: hand(1), R: hand(-1) } };
  }

  // Klatrer opp i en stamme, henger der og ser seg om, og kommer ned igjen.
  climb(delta, act, eye) {
    const { chimp, place } = this;
    const { perch } = act;
    const [dx, dz] = [this.x - perch.x, this.z - perch.z];
    const far = Math.hypot(dx, dz) || 1;
    if (act.step === 'to') {
      const edge = perch.r + 0.3;
      if (!this.walk(delta, { x: perch.x + (dx / far) * edge, z: perch.z + (dz / far) * edge }, STROLL, 0.35)) return { moving: true };
      act.step = 'up';
      act.top = Math.min(perch.top, between(1.6, 3));
      act.from = place.ground(chimp.x, chimp.z);
      act.held = true;
    }
    // Magen inntil stammen.
    const close = perch.r + 0.17;
    chimp.x += (perch.x + (dx / far) * close - chimp.x) * Math.min(1, delta * 6);
    chimp.z += (perch.z + (dz / far) * close - chimp.z) * Math.min(1, delta * 6);
    this.turn(delta, perch.x, perch.z, 10);
    if (act.step === 'up') { act.up += 1.0 * delta; if (act.up >= act.top) { act.step = 'hang'; act.wait = between(2, 4.5); } }
    if (act.step === 'hang') { act.wait -= delta; if (act.wait < 0) act.step = 'down'; }
    if (act.step === 'down') { act.up -= 1.3 * delta; if (act.up <= 0) return null; }
    // Grepene ligger fast på stammen mens kroppen glir forbi, en hånd om gangen.
    const REACH = 0.42;
    const grip = (s) => {
      const phase = act.up / REACH + (s > 0 ? 0 : 0.5);
      const held = (Math.ceil(phase) - (s > 0 ? 0 : 0.5)) * REACH;
      const lift = smooth(phase % 1, 0.8, 1) * REACH; // like før den slipper, griper den etter det neste
      return this.at(s * Math.min(0.2, perch.r * 0.6), 0.5 + held - act.up + lift, 0.19);
    };
    chimp.ground = act.from + act.up + 0.04 * Math.abs(Math.sin((act.up / REACH) * Math.PI));
    const wave = act.step === 'hang' && gap(eye, this) < 9;
    return { look: act.step === 'hang' ? eye : null, hands: { L: grip(1), R: wave ? this.at(-0.45, 0.85 + 0.1 * Math.sin(this.time * 8), -0.1) : grip(-1) }, roll: act.step === 'hang' ? 0.15 * Math.sin(this.time * 2) : 0 };
  }

  // Redd: holder armene over hodet og skjelver.
  cower(delta, act) {
    const shake = 0.012 * Math.sin(this.time * 47);
    return { hands: { L: this.at(0.09, 0.80 + shake, 0.12), R: this.at(-0.09, 0.80 - shake, 0.12) }, look: this.chimp.spot(0, 0.05, 0.5), roll: shake * 3 };
  }

  // Et sted på kroppen, målt i dens egen størrelse.
  at(right, up, ahead) { return this.chimp.spot(right * this.size, up * this.size, ahead * this.size); }

  dispose() {
    const { pals } = this.place;
    pals.splice(pals.indexOf(this), 1);
    this.chimp.dispose();
  }
}

// De fire som var sammen med deg i jungelen. De er litt ulike i størrelse, så du kjenner dem igjen.
export const FRIENDS = [{ id: 0, size: 1.06 }, { id: 1, size: 0.92 }, { id: 2, size: 0.78 }, { id: 3, size: 0.86 }];
