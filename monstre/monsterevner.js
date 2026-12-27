// Evnene til monsteret du er. A i brillene og F på skjerm bruker den. De er de samme som de har når de jager deg:
// noen smeller i bakken, noen spytter, noen stormer fram eller hopper, og noen skriker eller setter i gang saga.
import * as THREE from 'three';
import { KINDS } from './monster.js';

// name står på skjermen. what er hva som skjer, og de andre tallene hører til det:
// smell: far er hvor langt bølgen går. skudd: load er ammunisjonen, og fan hvor mange. storm: speed framover. hopp: up og ahead. skrik: far. sag: time.
const SMASH = { name: 'SMASH', what: 'smell', far: 2.2 };
const QUAKE = { name: 'EARTHQUAKE', what: 'smell', far: 3.4 };
const ACID = { name: 'ACID SPIT', what: 'skudd', load: 'syre', fan: 1 };
const CHARGE = { name: 'CHARGE', what: 'storm', speed: 7 };
const SPEAR = { name: 'LUNGE', what: 'storm', speed: 6 };
const POUNCE = { name: 'POUNCE', what: 'hopp', up: 3, ahead: 4.6 };
const STOMP = { name: 'BIG JUMP', what: 'hopp', up: 4.2, ahead: 2.6, far: 1.8 };
const SAWS = { name: 'CHAINSAW', what: 'sag', time: 2.2 };
const SCREAM = { name: 'SCREAM', what: 'skrik', far: 4 };
const POWERS = {
  vanlig: SCREAM, liten: POUNCE, stor: SMASH, sag: SAWS, sagboss: SAWS, sagmann: SAWS, kriger: SPEAR, vakt: SPEAR, skjold: { ...CHARGE, name: 'SHIELD BASH' }, skjoldboss: { ...CHARGE, name: 'SHIELD BASH' },
  kryper: POUNCE, hornet: CHARGE, bukkboss: CHARGE, mutant: CHARGE, mutantboss: STOMP, spytter: ACID, ormboss: { ...ACID, fan: 3 },
  krabbeboss: { ...ACID, name: 'BUBBLES', load: null, fan: 5 }, romboss: { ...ACID, name: 'LIGHTNING', load: 'strom', fan: 3 },
  kjempe: SMASH, kjempeboss: QUAKE, golemboss: QUAKE, titan: QUAKE, bamseboss: STOMP, bamsejeger: STOMP, edderkoppboss: { ...POUNCE, name: 'SPIDER JUMP' }, flaggermusboss: SCREAM,
};
export const powerOf = (kind) => POWERS[kind] ?? null;

const REST = 1.1;       // sekunder før du kan bruke den igjen
const CLOSE = 0.9;      // så nær må du være når du stormer eller sager

const [at, way, gap] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const UP = new THREE.Vector3(0, 1, 0);

const pitchOf = (kind) => Math.min(1.6, Math.max(0.5, KINDS[kind]?.pitch ?? 0.7));
const soundOf = ({ what, load }) => (what === 'sag' ? 'motorsag' : what === 'skudd' ? (load === 'strom' ? 'plasma' : 'spytt') : what === 'smell' ? 'uhyre' : what === 'skrik' ? 'hyl2' : 'knurr');

// En venn over nett bruker evnen sin. head og forward er hodet til vennen, og body kroppen. Her synes og høres den bare.
export function showPower(game, kind, { head, forward, body }) {
  const power = powerOf(kind);
  if (!power) return;
  const { what } = power;
  const front = new THREE.Vector3(forward.x, 0, forward.z).normalize();
  const spot = head.clone().addScaledVector(front, 0.5);
  // Stemmene til monstrene ligger i stemme.js, men lyden skal komme derfra vennen står.
  const hear = (name, level, rate) => {
    if (!game.voice || !game.sound) return;
    const out = game.sound.way(head.toArray(), 5);
    game.voice.once(name, level, out, rate);
    setTimeout(() => out.disconnect(), 6000);
  };
  hear(soundOf(power), 1, pitchOf(kind));
  const ring = (from, far, speed) => { game.crowd.bane = game.bane; game.crowd.slam(from, far, speed); };
  if (what === 'smell') {
    hear('smell', 1, 1);
    game.crowd.onDust?.(spot, 0.6);
    ring(spot, power.far, 4.5);
    if (Math.hypot(head.x - game.head.x, head.z - game.head.z) < power.far + 2) game.shudder(0.6, 200);
  }
  if (what === 'skrik') ring(head.clone(), power.far, 7);
  if (what === 'hopp' && power.far) setTimeout(() => { if (game.running) ring(head.clone(), power.far, 4.5); }, 850); // når den lander
  if (what === 'skudd') for (let i = 0; i < power.fan; i++) {
    const aim = forward.clone().applyAxisAngle(UP, (i - (power.fan - 1) / 2) * 0.22);
    game.blaster.send(head.clone().addScaledVector(aim, 0.6).setY(head.y - 0.08), aim, true, 8, 0.13, 0, { load: power.load });
  }
  if (what === 'sag') body.rage = power.time;
}

export class BeastPowers {
  constructor(game) { Object.assign(this, { game, rest: 0, rush: 0, saw: 0, landing: null, hit: new Set() }); }

  // Svarer nei når den ikke er klar.
  use(kind) {
    const { game } = this;
    const power = powerOf(kind);
    if (!power || this.rest > 0) return false;
    const { what } = power;
    const pitch = pitchOf(kind);
    this.rest = REST;
    this.hit.clear();
    way.set(game.forward.x, 0, game.forward.z).normalize();
    game.flat(soundOf(power), 0.8, pitch);
    game.shudder(0.8, what === 'skrik' ? 500 : 180);
    if (what === 'smell') this.slam(power.far);
    if (what === 'skrik') this.wave(power.far, 7);
    if (what === 'skudd') this.shoot(power);
    if (what === 'storm') { this.fling(power.speed, 1.3); this.rush = 0.6; }
    if (what === 'hopp') { this.fling(power.ahead, power.up); this.rush = 0.7; this.landing = { wait: 0.25, far: power.far ?? 0 }; }
    if (what === 'sag') { this.saw = power.time; if (game.disguise) game.disguise.rage = power.time; }
    game.onPower?.(kind);
    return true;
  }

  // Bølgen langs bakken fra der du står. Den er et stykke foran deg, der hendene slår ned.
  slam(far) {
    const { game } = this;
    at.copy(game.head).addScaledVector(way, 0.5);
    game.flat('smell', 0.9);
    game.shudder(1, 300);
    game.crowd.onDust?.(at, 0.6);
    this.wave(far, 4.5, at);
  }

  wave(far, speed, from = this.game.head) {
    const { game } = this;
    game.crowd.bane = game.bane;
    game.crowd.slam(from, far, speed);
    this.strike((d) => d < far, 3, from);
  }

  shoot({ load, fan }) {
    const { game } = this;
    const { head, forward } = game;
    for (let i = 0; i < fan; i++) {
      way.copy(forward).applyAxisAngle(UP, (i - (fan - 1) / 2) * 0.22);
      at.copy(head).addScaledVector(way, 0.3).setY(head.y - 0.08);
      game.blaster.send(at, way, true, 8, 0.13, 0, { load });
    }
  }

  fling(ahead, up) {
    const { game } = this;
    const { arms } = game;
    arms.velocity.set(way.x * ahead, up, way.z * ahead);
    arms.flung = ahead;
    if (game.inVR) game.low += 0.06;
    else { game.fallSpeed = -up; game.gliding = { x: way.x * ahead, z: way.z * ahead }; }
  }

  // Alt som kan treffes. near sier om det er nær nok, og hver ting treffes bare én gang for hver gang du bruker evnen.
  strike(near, force, from = this.game.head) {
    for (const t of [...this.game.targets]) {
      gap.copy(t.position).sub(from).setY(0);
      if (this.hit.has(t) || !near(gap.length())) continue;
      this.hit.add(t);
      t.hit?.(force, gap.normalize());
    }
    this.game.quest?.chapter?.clawed?.(near, force, from, this.hit);
  }

  update(delta) {
    const { game } = this;
    this.rest = Math.max(0, this.rest - delta);
    if (this.rush > 0 || this.saw > 0) {
      this.rush -= delta;
      this.saw -= delta;
      this.strike((d) => d < CLOSE, 3);
      if (this.saw > 0 && Math.random() < delta * 14) {
        const hand = game.hands().L?.position;
        if (hand) game.spark(hand, 3);
      }
    }
    if (!this.landing) return;
    this.landing.wait -= delta;
    const down = game.low <= game.baseAt(game.head.x, game.head.z) + 0.05;
    if (this.landing.wait > 0 || !down) return;
    const { far } = this.landing;
    this.landing = null;
    if (!far) return;
    way.set(0, 0, 0);
    this.slam(far);
  }
}
