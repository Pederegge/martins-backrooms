// Evnene til monsteret du er. Hvert monster har to. Den første er på A i brillene og F på skjerm, og den andre på trykk på høyre stikke og Z.
// De passer til hvem monsteret er: steinen kaster lava, bamsen klemmer, flaggermusen flyr, og edderkoppen kaster nett.
import * as THREE from 'three';
import { KINDS } from './monster.js';
import { Throws } from './kastevaapen.js';

// name står på skjermen. what er hva som skjer, og de andre tallene hører til det:
// smell: far er hvor langt bølgen går. skudd: load er ammunisjonen, og fan hvor mange. storm: speed framover, og side når den går til siden.
// hopp: up og ahead, far er bølgen når du lander, og dust er støv der du begynte. skrik: far. sag: time. kast: thing. klem: far er hvor langt armene når.
// rest er sekunder før evnene kan brukes igjen, når det ikke er REST.
const SMASH = { name: 'SMASH', what: 'smell', far: 2.2 };
const QUAKE = { name: 'EARTHQUAKE', what: 'smell', far: 3.4 };
const ACID = { name: 'ACID SPIT', what: 'skudd', load: 'syre', fan: 1 };
const CHARGE = { name: 'CHARGE', what: 'storm', speed: 7 };
const LUNGE = { name: 'LUNGE', what: 'storm', speed: 6 };
const POUNCE = { name: 'POUNCE', what: 'hopp', up: 3, ahead: 4.6 };
const STOMP = { name: 'BIG JUMP', what: 'hopp', up: 4.2, ahead: 2.6, far: 1.8 };
const SAWS = { name: 'CHAINSAW', what: 'sag', time: 2.2 };
const SCREAM = { name: 'SCREAM', what: 'skrik', far: 4 };
const ROAR = { name: 'ROAR', what: 'skrik', far: 5 };
const LAVA = { name: 'LAVA BALL', what: 'kast', thing: 'lava' };
const BOULDER = { name: 'BOULDER', what: 'kast', thing: 'stein' };
const SPEAR = { name: 'SPEAR THROW', what: 'kast', thing: 'spyd' };
const WEB = { name: 'WEB BALL', what: 'kast', thing: 'nett' };
const HUG = { name: 'BEAR HUG', what: 'klem', far: 2.2 };
const FLAP = { name: 'FLY', what: 'hopp', up: 4.4, ahead: 1.6, rest: 0.4, wings: true };
const DIG = { name: 'DIG', what: 'hopp', up: 1.1, ahead: 6.5, far: 2.4, dust: true };
const BASH = { ...CHARGE, name: 'SHIELD BASH' };
const POWERS = {
  vanlig: [SCREAM, POUNCE], liten: [POUNCE, { ...SCREAM, name: 'SHRIEK' }], stor: [SMASH, CHARGE], sag: [SAWS, CHARGE], sagboss: [SAWS, SMASH], sagmann: [SAWS, CHARGE],
  kriger: [LUNGE, SPEAR], vakt: [LUNGE, SPEAR], skjold: [BASH, SMASH], skjoldboss: [BASH, { ...QUAKE, name: 'SHIELD SLAM', far: 2.8 }],
  kryper: [POUNCE, { ...CHARGE, name: 'SCUTTLE', speed: 8.5 }], hornet: [CHARGE, SMASH], bukkboss: [{ ...CHARGE, name: 'RAM', speed: 9 }, STOMP], mutant: [CHARGE, ROAR], mutantboss: [STOMP, ROAR],
  spytter: [ACID, { ...ACID, name: 'ACID RAIN', fan: 5 }], ormboss: [{ ...ACID, fan: 3 }, DIG],
  krabbeboss: [{ ...ACID, name: 'BUBBLES', load: null, fan: 5 }, { ...CHARGE, name: 'SIDE DASH', side: true }], romboss: [{ ...ACID, name: 'LIGHTNING', load: 'strom', fan: 3 }, { ...CHARGE, name: 'ZAP DASH', speed: 10 }],
  kjempe: [SMASH, BOULDER], kjempeboss: [QUAKE, BOULDER], golemboss: [LAVA, QUAKE], titan: [QUAKE, BOULDER], bamseboss: [HUG, STOMP], bamsejeger: [HUG, STOMP],
  edderkoppboss: [{ ...POUNCE, name: 'SPIDER JUMP' }, WEB], flaggermusboss: [FLAP, SCREAM],
};
export const powerOf = (kind, slot = 0) => POWERS[kind]?.[slot] ?? null;

const REST = 1.1;       // sekunder før du kan bruke dem igjen
const REACHES = 1.6;    // sagen er lang, så den når lenger
const CLOSE = 0.9;      // så nær må du være når du stormer eller sager
const CEILING = 6;      // høyere over bakken enn dette løfter ikke vingene deg
const STOOPS = 1;           // så mye brattere enn du ser kan et skudd fra et høyt monster gå, i radianer
const SQUEEZE = 1.4;    // så lenge klemmer bamsen før det knuses
const ARMS = 0.75;      // og så langt foran deg holder den det

const [at, way, gap] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const UP = new THREE.Vector3(0, 1, 0);

const pitchOf = (kind) => Math.min(1.6, Math.max(0.5, KINDS[kind]?.pitch ?? 0.7));
const soundOf = ({ what, load, wings }) => (wings || what === 'kast' ? 'sving' : what === 'klem' ? 'mumle' : what === 'skudd' ? (load === 'strom' ? 'plasma' : 'spytt') : what === 'smell' ? 'uhyre' : what === 'skrik' ? 'hyl2' : 'knurr');

// En venn over nett bruker evnen sin. head og forward er hodet til vennen, og body kroppen. Her synes og høres den bare.
export function showPower(game, kind, { head, forward, body, slot = 0 }) {
  const power = powerOf(kind, slot);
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
  if (what !== 'sag') hear(soundOf(power), 1, pitchOf(kind)); // sagene har sin egen motor, se rev() i forkledning.js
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
  if (what === 'kast') game.cast?.powers.throws.fly(power.thing, spot, forward.clone().addScaledVector(UP, 0.16).normalize().multiplyScalar(11), false);
  if (what === 'klem' || power.dust) game.crowd.onDust?.(spot, 0.4);
}

export class BeastPowers {
  constructor(game) {
    Object.assign(this, { game, rest: 0, rush: 0, saw: 0, side: 1, landing: null, hug: null, hit: new Set() });
    this.throws = new Throws(game, (spot, { far, force }) => this.strike((d) => d < far, force, spot, new Set()));
    this.throws.preys = () => this.preys();
    this.throws.touches = (p) => this.preys().some((o) => Math.hypot(o.at.x - p.x, o.at.z - p.z) < 0.5 && Math.abs(o.at.y - p.y) < 0.9);
  }

  // Svarer nei når den ikke er klar.
  use(kind, slot = 0) {
    const { game } = this;
    const power = powerOf(kind, slot);
    if (this.throws.held) { this.throws.fling(); return true; } // et trykk til slenger det du holder
    if (!power || this.rest > 0 || this.hug) return false;
    const { what } = power;
    const pitch = pitchOf(kind);
    this.rest = power.rest ?? REST;
    this.hit.clear();
    way.set(game.forward.x, 0, game.forward.z).normalize();
    if (power.side) way.set(way.z * this.side, 0, -way.x * this.side); // krabben går sidelengs, annenhver gang til hver side
    if (power.side) this.side *= -1;
    if (what !== 'klem' && what !== 'sag') game.flat(soundOf(power), 0.8, pitch);
    if (power.dust) game.crowd.onDust?.(game.head, 0.7);
    game.shudder(0.8, what === 'skrik' ? 500 : 180);
    if (what === 'smell') this.slam(power.far);
    if (what === 'skrik') this.wave(power.far, 7);
    if (what === 'skudd') this.shoot(power);
    if (what === 'storm') { this.fling(power.speed, 1.3); this.rush = 0.6; }
    if (what === 'hopp' && power.wings) { if (game.head.y - game.baseAt(game.head.x, game.head.z) < CEILING) this.fling(power.ahead, power.up); }
    else if (what === 'hopp') { this.fling(power.ahead, power.up); this.rush = 0.7; this.landing = { wait: 0.25, far: power.far ?? 0 }; }
    if (what === 'sag') { this.saw = power.time; if (game.disguise) game.disguise.rage = power.time; }
    const told = slot ? `${kind}+` : kind;
    if (what === 'kast') this.throws.take(power.thing, () => game.onPower?.(told)); // vennene ser det først når du slipper det
    else game.onPower?.(told);
    if (what === 'klem') this.embrace(power.far);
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
      if (game.lift) this.stoop(way, at);
      game.blaster.send(at, way, true, 8, 0.13, 0, { load });
    }
  }

  // Ser du ut av øynene til et høyt monster, går et skudd rett fram over hodet på apene. Er det noen rett foran deg, går det ned til dem.
  stoop(aim, from) {
    let best = null;
    for (const { at: goal, hidden } of this.preys()) {
      if (hidden) continue; // da ville skuddet røpet hvor den er
      gap.copy(goal).sub(from);
      const far = Math.hypot(gap.x, gap.z);
      const beside = Math.abs(gap.x * aim.z - gap.z * aim.x);
      if (far > 12 || gap.x * aim.x + gap.z * aim.z <= 0 || beside > 0.4 + 0.08 * far || Math.abs(Math.atan2(gap.y, far) - Math.asin(aim.y)) > STOOPS || (best && best.far < far)) continue;
      best = { far, y: gap.y };
    }
    if (!best) return;
    const flat = Math.hypot(aim.x, aim.z) || 1;
    aim.set((aim.x / flat) * best.far, best.y, (aim.z / flat) * best.far).normalize();
  }

  fling(ahead, up) {
    const { game } = this;
    const { arms } = game;
    arms.velocity.set(way.x * ahead, up, way.z * ahead);
    arms.flung = ahead;
    if (game.inVR) game.low += 0.06;
    else { game.fallSpeed = -up; game.gliding = { x: way.x * ahead, z: way.z * ahead }; }
  }

  // Alt som kan treffes: { key, at, hit(kraft, vei), hold(x, z) }. hold er for dem bamsen kan holde fast.
  preys() {
    const { targets, quest } = this.game;
    return [...(targets ?? []).map((t) => ({ key: t, at: t.position, hit: (force, away) => t.hit?.(force, away) })), ...(quest?.chapter?.preys ?? [])];
  }

  // near sier om det er nær nok, og hver ting treffes bare én gang for hver gang du bruker evnen.
  strike(near, force, from = this.game.head, hit = this.hit) {
    const { game } = this;
    for (const o of this.preys()) {
      gap.copy(o.at).sub(from).setY(0);
      if (hit.has(o.key) || !near(gap.length())) continue;
      hit.add(o.key);
      if (this.saw > 0) { game.disguise?.bite(); game.onPower?.(`${game.dressing}!`); }
      o.hit(force, gap.normalize().clone());
    }
  }

  // Bamsen griper den nærmeste foran seg. Er det ingen der, klemmer den bare luft.
  embrace(far) {
    const { game } = this;
    const { head, forward } = game;
    const ahead = (o) => { gap.copy(o.at).sub(head).setY(0); const d = gap.length(); return d < far && (d < 0.4 || gap.dot(way) > 0.35 * d) ? d : Infinity; };
    const [best] = this.preys().map((o) => [ahead(o), o]).filter(([d]) => d < Infinity).sort((x, y) => x[0] - y[0]);
    game.voice?.once('mumle', 0.9, undefined, 1.3);
    if (!best) { this.fling(2.2, 0.6); return; }
    this.hug = { key: best[1].key, time: 0, beat: 0, x: forward.x, z: forward.z };
  }

  // Den holder, klemmer hardere og hardere, og så blir det knust. Det spruter fyll, ikke blod.
  squeeze(delta) {
    const { hug, game } = this;
    const { head, forward } = game;
    const prey = this.preys().find((o) => o.key === hug.key);
    if (!prey) { this.hug = null; return; }
    hug.time += delta;
    const flat = Math.hypot(forward.x, forward.z) || 1;
    prey.hold?.(head.x + (forward.x / flat) * ARMS, head.z + (forward.z / flat) * ARMS);
    hug.beat -= delta;
    if (hug.beat <= 0) {
      hug.beat = 0.34 - 0.12 * (hug.time / SQUEEZE);
      game.flat('knas', 0.25 + 0.4 * (hug.time / SQUEEZE), 1.3);
      game.shudder(0.4 + 0.5 * (hug.time / SQUEEZE), 90);
    }
    if (hug.time < SQUEEZE) return;
    this.hug = null;
    this.rest = 0.5;
    at.copy(prey.at);
    game.flat('knas', 1, 0.8);
    game.shudder(1, 260);
    game.fluff(at);
    prey.hit(4, gap.set(forward.x, 0, forward.z).normalize().clone());
  }

  // Ikke et monster lenger, eller et nytt sted.
  stop() { this.throws.drop(); this.hug = this.landing = null; this.rush = this.saw = 0; }

  update(delta) {
    const { game } = this;
    this.rest = Math.max(0, this.rest - delta);
    this.throws.update(delta);
    if (this.hug) this.squeeze(delta);
    if (this.rush > 0 || this.saw > 0) {
      this.rush -= delta;
      this.saw -= delta;
      this.strike((d) => d < (this.saw > 0 ? REACHES : CLOSE), 3);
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
