// Spretten på sopper og trampoliner. Lander du i fart, eller drar til med armene idet du treffer, flyr du videre dit du ser.
// Er det en sopp til der, treffer du den, og hvert sprett på rad går høyere og fortere.
import * as THREE from 'three';

const GRAVITY = 9.8;
const LOWEST = 5.4;       // farten oppover i det minste sprettet, i meter i sekundet
const HIGHEST = 11;       // og i det største. Det er drøyt seks meter opp
const KEEP = 0.8;         // så mye av fallet du får igjen
const STREAK = 0.55;      // og så mye mer for hvert sprett på rad
const MOST = 5;           // flere på rad enn dette teller ikke
const PUSH = 1.4;         // det du får til ved å skyve ned med armene
const WAIT = 3.2;         // sekunder i lufta før rekka er brutt
const DRIFT = 0.7;        // farten du må ha bortover for at du skal fly videre
const FAR = 12;           // så langt unna kan den neste soppen være, i meter
const AIM = 0.85;         // og så nær midten av det du ser på. Dette er cosinus av vinkelen
const LOOSE = 0.2;        // den neste i en løype treffer du nesten uansett hvor du ser framover
const SWIFT = 7.5;        // fortere bortover enn dette flyr du aldri
const CLEAR = 0.9;        // så høyt over den neste soppen skal du være på toppen

const { clamp } = THREE.MathUtils;

export class Bounce {
  // targets er soppene: { x, z, r, top }. hit(spring) kalles når du spretter på noe.
  // after(spring) gir den neste i en løype, som du treffer også når du sikter dårlig.
  constructor(game, bane, { targets = [], hit = () => {}, after = () => null } = {}) {
    Object.assign(this, { game, bane, targets, hit, after, sink: 0, streak: 0, aloft: 9, drift: new THREE.Vector2(), push: 0, pull: 0 });
  }

  // Farten du kommer med, og det armene gjør. Når du lander, er farten alt borte, så den huskes fra lufta.
  feel(delta, on) {
    const { game } = this;
    const { velocity, hands } = game.arms;
    this.sink = Math.max(game.inVR ? -velocity.y : game.fallSpeed || 0, this.sink - 25 * delta);
    const now = game.inVR ? velocity : game.gliding ?? { x: 0, z: 0 };
    if (Math.hypot(now.x, now.z) > this.drift.length() || !on) this.drift.set(now.x, now.z);
    else this.drift.multiplyScalar(Math.exp(-3 * delta));
    let [down, back] = [0, 0];
    if (game.inVR) {
      for (const h of [hands.L, hands.R]) { down = Math.max(down, -h.speed.y); back = Math.max(back, -(h.speed.x * game.forward.x + h.speed.z * game.forward.z)); }
    }
    this.push = Math.max(down, this.push - 9 * delta);
    this.pull = Math.max(back, this.pull - 9 * delta);
    this.aloft = on ? 0 : this.aloft + delta;
  }

  // Den neste soppen dit du ser, eller null.
  next(from, x, z) {
    const { forward } = this.game;
    const level = Math.hypot(forward.x, forward.z);
    if (level < 0.35) return null; // du ser rett opp eller ned
    let [best, spare] = [null, null];
    const planned = this.after(from);
    for (const t of this.targets) {
      const far = Math.hypot(t.x - x, t.z - z);
      if (t === from || far < 1.5 || far > FAR) continue;
      const straight = ((t.x - x) * forward.x + (t.z - z) * forward.z) / (far * level);
      const score = straight - far * 0.012 + (t === planned ? 0.1 : 0);
      if (straight > AIM && score > (best?.score ?? -1)) best = { t, far, score };
      if (t === planned && straight > LOOSE) spare = { t, far };
    }
    return best ?? spare;
  }

  leave() { this.game.homing = false; }

  update(delta) {
    const { game, bane } = this;
    const { head, arms } = game;
    if (game.trip || game.slings?.hanging || arms.climbing) { this.sink = this.streak = 0; game.homing = false; return; }
    const base = bane.groundAt(head.x, head.z);
    const on = game.low <= game.baseAt(head.x, head.z) + 0.05;
    const { aloft } = this;
    this.feel(delta, on);
    if (!on) return;
    game.homing = false;
    const spring = bane.springAt(head.x, head.z, base);
    if (!spring) { this.streak = 0; return; }
    // På skjerm er V et hopp fra soppen, ikke et tak i den.
    const jump = !game.inVR && game.keys.has('KeyV');
    if (this.sink < 1.5 && !jump) return;
    this.streak = aloft < WAIT ? Math.min(MOST, this.streak + 1) : 0;
    const pushed = clamp((this.push - 1.5) / 2.5, 0, 1);
    let up = clamp(this.sink * KEEP + 3.2 + STREAK * this.streak + PUSH * pushed, LOWEST, HIGHEST);
    const stick = game.inVR ? game.byStick : game.keys.has('KeyW') || game.keys.has('ArrowUp');
    const keen = this.drift.length() > DRIFT || stick || this.pull > 2;
    const way = this.drift.clone();
    if (keen) {
      const level = Math.hypot(game.forward.x, game.forward.z) || 1;
      const found = this.next(spring, head.x, head.z);
      const need = found && Math.sqrt(2 * GRAVITY * Math.max(0.4, found.t.top - base + CLEAR));
      if (found && need <= HIGHEST) {
        // Så høyt at du kommer over kanten, og akkurat så fort at du lander midt på.
        // På rad går det litt høyere for hver gang, men lavere enn når du hopper på stedet. Da blir det fart i det.
        up = Math.min(HIGHEST, Math.max(need, LOWEST + STREAK * this.streak + PUSH * pushed));
        const drop = up * up - 2 * GRAVITY * (found.t.top - base);
        let time = (up + Math.sqrt(drop)) / GRAVITY;
        if (found.far / time > SWIFT) { // for langt til det: litt høyere, så rekker du det
          time = found.far / SWIFT;
          up = clamp((found.t.top - base) / time + (GRAVITY * time) / 2, up, HIGHEST);
          time = (up + Math.sqrt(Math.max(0, up * up - 2 * GRAVITY * (found.t.top - base)))) / GRAVITY;
        }
        way.set(found.t.x - head.x, found.t.z - head.z).divideScalar(time);
        game.homing = true;
      } else if (!stick && this.pull <= 2) way.multiplyScalar(0.6); // ingen sopp å lande på, og du ba ikke om fart
      else {
        const fast = Math.min(SWIFT, Math.max(2.6, way.length() * 1.1) + 0.5 * this.streak);
        way.set(game.forward.x, game.forward.z).multiplyScalar(fast / level);
      }
      way.clampLength(0, SWIFT);
    }
    this.sink = this.push = this.pull = 0;
    game.low += 0.07;
    if (game.inVR) {
      arms.velocity.set(way.x, up, way.y);
      arms.flung = Math.max(0.01, way.length());
      arms.propped = false;
    } else { game.fallSpeed = -up; game.gliding = { x: way.x, z: way.y }; }
    this.hit(spring);
    game.sound?.from('kroppsfall', [head.x, base, head.z], { level: 0.8, rate: 1.5 + 0.12 * this.streak + 0.2 * Math.random(), reach: 3 });
    game.shudder?.(0.35 + up * 0.05, 90);
    game.world.puffs?.ring(head.x, base + 0.05, head.z, 0.6, { many: 5, size: 0.35, seconds: 0.8, up: 0.4 });
  }
}
