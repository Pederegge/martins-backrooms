// Du slapp ut feil Bo. Kopien hopper rett i ansiktet på deg og klemmer til, og du må bryte deg løs før det blir svart (Peder 31.12.2026).
// I brillene rister du armene, på skjerm hamrer du på mellomrom, E eller musa. Hodet ditt flyttes aldri, det er kopien som kommer til deg.
import * as THREE from 'three';
import { rules } from './nivaa.js';

const LEAP = 0.14;            // sekunder fra den står der til den er i ansiktet ditt
const [LONG, FLUNG] = [6, 0.75]; // så lenge har du på deg, og så lenge flyr den bakover når du er løs
const [NEAR, FAR] = [0.62, 3]; // meter fra øynene dine: når den holder deg, og dit du slenger den
const [PRESS, SHAKE, TIRES] = [0.085, 0.13, 0.13]; // så mye hjelper ett trykk, en meter med hendene og så mye mister du i sekundet
const { smoothstep: smooth, lerp } = THREE.MathUtils;
const [skull, way, move] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

export class Grapple {
  // ape er kopien. done kalles med sant når du kom deg løs.
  constructor(game, ape, done) {
    Object.assign(this, { game, ape, done, time: 0, force: 0, fists: {}, held: true, beat: 0, limit: LONG * Math.max(0.8, rules().warning) });
    this.from = { x: ape.x, y: ape.ground, z: ape.z };
    this.dir = way.set(game.forward.x, 0, game.forward.z).normalize().clone();
    this.pitch = game.camera.rotation.x;
    ape.unmask();
    ape.root.traverse((o) => { if (o.isMesh) { this.orders ??= new Map(); this.orders.set(o, o.renderOrder); o.renderOrder = 901; } });
    this.click = (e) => { if (e.button === 0) this.clicked = true; };
    addEventListener('mousedown', this.click);
    game.stuck = true;
    game.arms?.letGo?.();
    game.noteLeft = 0;
    game.flat('skrik2', 0.9);
    game.flat('sjokk', 0.7);
    game.shudder(1, 600);
  }

  // Hvor mye du strever akkurat nå.
  strive(delta) {
    const { game } = this;
    if (game.inVR) {
      let moved = 0;
      for (const [side, h] of Object.entries(game.hands())) {
        const now = h.position.clone().sub(game.head);
        const was = this.fists[side];
        if (was) moved += Math.max(0, now.distanceTo(was) - 0.5 * delta); // små skjelvinger teller ikke
        this.fists[side] = now;
      }
      return Math.min(moved, 7 * delta) * SHAKE;
    }
    const down = game.keys.has('Space') || game.keys.has('KeyV') || game.keys.has('KeyE') || game.keys.has('Enter');
    const hit = (down && !this.down) || this.clicked;
    this.down = down;
    this.clicked = false;
    return hit ? PRESS : 0;
  }

  update(delta) {
    const { game, ape } = this;
    const t = this.time += delta;
    const holds = this.held;
    if (holds) {
      game.stuck = true;
      if (t > LEAP) {
        if (!this.asked) { this.asked = true; game.sayPlain(game.inVR ? 'BREAK FREE!\nShake your arms!' : 'BREAK FREE!\nHit SPACE fast!', this.limit); }
        const push = this.strive(delta);
        if (push > 0.02 || (push && t > this.beat)) { this.beat = t + 0.14; game.shudder(0.45, 60); }
        this.force = Math.max(0, this.force - TIRES * delta) + push;
        this.jerk = Math.max(this.jerk ?? 0, Math.min(1, push * 14));
        if (this.force >= 1) this.throwOff();
        else if (t > this.limit) { this.end(false); return; }
      }
      this.jerk = Math.max(0, (this.jerk ?? 0) - 5 * delta);
      if (t > (this.pulse ?? 0.6)) { this.pulse = t + lerp(0.95, 0.5, t / this.limit); game.shudder(0.35, 90); game.flat('hjerte', 0.8); }
    }
    this.pose(delta);
    game.quest.chapter.alone = holds; // Mango skal ikke stå foran ansiktet, se folge.js
    // Mørket kommer inn fra kantene, og viker litt når du strever.
    const tight = holds ? smooth(t, 0.4, this.limit) : 0;
    const dark = holds ? Math.max(0, 0.4 + 0.37 * tight - 0.2 * this.force) * smooth(t, LEAP, 0.6) : 0;
    this.dark = lerp(this.dark ?? 0, dark, Math.min(1, delta * (holds ? 6 : 10)));
    game.curtain.visible = this.dark > 0.01;
    game.curtain.material.uniforms.uShut.value = this.dark;
    if (!game.inVR && holds) game.camera.rotation.x = this.pitch * (1 - smooth(t, 0, 0.2));
    if (!holds && t - this.free > FLUNG) this.end(true);
  }

  throwOff() {
    const { game } = this;
    Object.assign(this, { held: false, free: this.time });
    game.stuck = false;
    game.flat('slag', 1);
    game.sound.once('sjimp-rop');
    game.shudder(1, 220);
    game.spark(game.head.clone().addScaledVector(this.dir, NEAR), 40);
    game.sayPlain('You broke free!\nRUN!', 2.4);
  }

  // Kroppen flyttes så ansiktet er rett foran øynene dine, enten du er høy eller lav.
  pose(delta) {
    const { game, ape, dir, time: t } = this;
    const { head } = game;
    const out = this.held ? 0 : smooth(t - this.free, 0, FLUNG);
    const heading = Math.atan2(-dir.x, -dir.z);
    const s = ape.root.scale.x;
    const wild = this.held ? 0.018 + 0.05 * (this.jerk ?? 0) : 0;
    const grip = 1 - 0.3 * (this.jerk ?? 0);
    ape.heading = heading;
    const hands = this.held
      ? { L: ape.spot(0.2 * s, 0.86 * s, 0.5 * s * grip), R: ape.spot(-0.2 * s, 0.86 * s, 0.5 * s * grip) }
      : { L: ape.spot(0.7 * s, 1.3 * s, 0.1), R: ape.spot(-0.7 * s, 1.2 * s, 0.1) };
    ape.update(delta, head, { look: head, mood: this.held ? 'grin' : 'horror', roll: 0.12 * Math.sin(t * 9), hands });
    ape.figure.uniforms.uFront.value = this.held ? 1 : 0;
    ape.root.updateWorldMatrix(true, true);
    ape.figure.bones.Hode.getWorldPosition(skull).sub(ape.root.position);
    const near = lerp(NEAR + 0.1 * (this.jerk ?? 0), FAR, out);
    move.set(head.x + dir.x * near + wild * Math.sin(t * 47), head.y - 0.1 * s + 0.6 * wild * Math.sin(t * 59), head.z + dir.z * near).sub(skull);
    const y = this.held ? move.y : lerp(this.high ?? move.y, this.from.y, out * out);
    if (this.held) this.high = y;
    const come = smooth(t, 0, LEAP);
    ape.x = lerp(this.from.x, move.x, come);
    ape.z = lerp(this.from.z, move.z, come);
    ape.ground = lerp(this.from.y, y, come);
    ape.root.position.set(ape.x, ape.ground, ape.z);
  }

  end(free) {
    this.dispose();
    this.done(free);
  }

  dispose() {
    const { game, ape } = this;
    if (this.over) return;
    this.over = true;
    removeEventListener('mousedown', this.click);
    game.stuck = false;
    if (game.quest.chapter) game.quest.chapter.alone = false;
    game.noteLeft = 0;
    game.curtain.visible = false;
    game.curtain.material.uniforms.uShut.value = 0;
    ape.figure.uniforms.uFront.value = 0;
    for (const [o, n] of this.orders ?? []) o.renderOrder = n;
    ape.ground = this.from.y;
  }
}
