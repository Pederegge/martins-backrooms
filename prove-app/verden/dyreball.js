// Ballen dyret ditt vil leke med. Den kommer med ballen når du står stille, legger den foran deg og venter.
// Ta den og kast den, så henter dyret den. I brillene tar du den med håndtaket eller avtrekkeren og kaster med ordentlig kast, på skjermen klikker du for å ta den og klikker igjen for å kaste.
// Hvordan dyret løper og hva det gjør når det får tak i den, står i dyrevenn.js.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { litMaterial } from '../monstre/figur.js';
import { paint } from './formfarge.js';
import { gap } from './smaatt.js';

const V = (...a) => new THREE.Vector3(...a);
const R = 0.062;             // radien, i meter
const [FALL, SPRING, DRAG] = [8, 0.52, 0.9]; // tyngden, hvor mye av farten som er igjen etter et sprett, og hvor fort den ruller ut
const [GRAB, POWER, FASTEST] = [0.2, 1.25, 10]; // så nær må håndflaten være, så mye lenger går kastet, og så fort kan den gå
const WAITS = 30;            // sekunder den ligger der før dyret tar den med seg igjen
const REACH = 2.6;           // så nær må du være på skjermen

// Flettet av lianer, med en rød og en gul stripe rundt.
function shape() {
  const parts = [paint(new THREE.SphereGeometry(R * 0.9, 20, 14), '#3f6b2a', 0.12)];
  const band = (turn, colour, wide = 0.011) => { const g = new THREE.TorusGeometry(R * 0.93, wide, 7, 30).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn))); parts.push(paint(g, colour, 0.08)); };
  band([0, 0, 0], '#e8452f', 0.013);
  band([Math.PI / 2, 0, 0], '#f6c12c', 0.013);
  band([0, Math.PI / 2, 0], '#2f9fd0', 0.013);
  for (const a of [Math.PI / 4, -Math.PI / 4]) { band([a, 0, 0], '#86b04a', 0.008); band([0, a, 0], '#9cc258', 0.008); }
  return mergeGeometries(parts);
}
let made = null;

export class PetBall {
  constructor(game, group, place) {
    Object.assign(this, { game, group, place, state: 'borte', at: V(), speed: V(), time: 0, size: 0, was: { L: true, R: true }, trail: { L: [], R: [] }, mesh: null, side: null });
  }

  // Den får det samme lyset som dyret.
  dress(figure) {
    this.mesh?.removeFromParent();
    this.mesh?.material.dispose();
    this.mesh = new THREE.Mesh(made ??= shape(), litMaterial(new THREE.MeshBasicMaterial({ vertexColors: true }), figure.uniforms));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.group.add(this.mesh);
    this.state = 'borte';
    this.size = 0;
  }

  get flies() { return this.state === 'kastet'; }
  get slow() { return this.speed.lengthSq() < 2; }

  // Dyret tar den i munnen, eller legger den fra seg.
  bite() { this.state = 'munn'; this.time = 0; }
  drop(speed = V()) { this.state = 'gulv'; this.time = 0; this.speed.copy(speed); }
  away() { this.state = 'borte'; }

  pads() {
    const out = { L: false, R: false };
    for (const s of this.game.renderer.xr.getSession?.()?.inputSources ?? []) { const side = { left: 'L', right: 'R' }[s.handedness]; if (side) out[side] = Boolean(s.gamepad?.buttons[0]?.pressed || s.gamepad?.buttons[1]?.pressed); }
    return out;
  }

  // Ser du på den på skjermen, slik at et klikk tar den?
  get aimed() {
    const { game, at } = this;
    if (game.inVR || !['gulv', 'kastet', 'munn'].includes(this.state) || at.distanceTo(game.head) > REACH) return false;
    return new THREE.Ray(game.head.clone(), game.forward.clone().normalize()).distanceToPoint(at) < 0.2;
  }

  take(side) {
    const { game } = this;
    Object.assign(this, { state: 'hand', side, time: 0 });
    game.sound?.from('nottgrep', this.at.toArray(), { level: 0.6, rate: 1.3, reach: 3 });
    game.shudder?.(0.35, 70, side);
  }

  toss(speed) {
    this.state = 'kastet';
    this.time = 0;
    this.speed.copy(speed).clampLength(0, FASTEST);
    this.game.sound?.from('kast', this.at.toArray(), { level: 0.5, rate: 1.3, reach: 3 });
  }

  // clicked er et klikk på skjermen. free er usant når hendene er opptatt med noe annet.
  update(delta, clicked, free = true) {
    const { game, at, mesh, place } = this;
    if (!mesh) return;
    this.time += delta;
    const dt = Math.min(delta, 0.05);
    if (game.inVR) {
      const down = this.pads();
      for (const [side, h] of Object.entries(game.hands())) {
        const palm = h.position.clone().addScaledVector(h.direction, 0.09);
        const trail = this.trail[side];
        trail.push({ at: palm, left: delta });
        while (trail.length > 7) trail.shift();
        if (this.state === 'hand' && this.side === side) {
          at.copy(palm);
          if (!down[side]) {
            // Det raskeste stykket av det siste rykket, for du slipper sjelden akkurat når hånda går fortest.
            let best = V();
            for (let i = 0; i + 2 < trail.length; i++) { const v = trail[i + 2].at.clone().sub(trail[i].at).divideScalar(trail[i + 1].left + trail[i + 2].left || 1); if (v.lengthSq() > best.lengthSq()) best = v; }
            this.toss(best.multiplyScalar(POWER));
          }
        } else if (free && down[side] && !this.was[side] && ['gulv', 'kastet', 'munn'].includes(this.state) && palm.distanceTo(at) < GRAB + R) this.take(side);
        this.was[side] = down[side];
      }
    } else if (this.state === 'hand') {
      const { head, forward } = game;
      const l = Math.hypot(forward.x, forward.z) || 1;
      at.lerp(V(head.x + 0.55 * forward.x - 0.22 * forward.z / l, head.y - 0.2 + 0.4 * forward.y, head.z + 0.55 * forward.z + 0.22 * forward.x / l), Math.min(1, dt * 16));
      if (clicked) this.toss(forward.clone().multiplyScalar(5.6).add(V(0, 2.2, 0)));
    } else if (free && clicked && this.aimed) this.take('R');

    if (this.state === 'kastet' || this.state === 'gulv') {
      const { speed } = this;
      speed.y -= FALL * dt;
      const [x, z] = [at.x + speed.x * dt, at.z + speed.z * dt];
      const low = at.y - R;
      // Vegger og stammer: den spretter tilbake.
      if (!place.open(x, z, low)) { const side = place.open(x, at.z, low); const deep = place.open(at.x, z, low); if (!side) speed.x *= -0.5; if (!deep) speed.z *= -0.5; if (side && deep) { speed.x *= -0.5; speed.z *= -0.5; } } else { at.x = x; at.z = z; }
      at.y += speed.y * dt;
      const floor = place.floor(at.x, at.z, low) + R;
      if (at.y < floor) {
        if (speed.y < -1.2) game.sound?.from('nottdunk', at.toArray(), { level: Math.min(0.5, -0.09 * speed.y), rate: 1.5, reach: 3 });
        at.y = floor;
        speed.y = speed.y < -0.7 ? -SPRING * speed.y : 0;
        const k = Math.exp(-DRAG * (speed.y ? 1 : 2.2) * dt);
        speed.x *= k;
        speed.z *= k;
      }
      const roll = Math.hypot(speed.x, speed.z);
      if (roll > 0.02) mesh.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(speed.z / roll, 0, -speed.x / roll), roll * dt / R));
      if (this.state === 'gulv' && (this.time > WAITS || gap(at, game.head) > 7)) this.away();
    }
    this.size += ((this.state === 'borte' ? 0 : 1) - this.size) * Math.min(1, dt * 9);
    mesh.visible = this.size > 0.03;
    mesh.scale.setScalar(this.size);
    mesh.position.copy(at);
  }

  dispose() { this.mesh?.removeFromParent(); this.mesh?.material.dispose(); this.mesh = null; }
}
