// Det som skjer i den store jungelen: dagen som går over i natt, soppene som spretter, og det du finner.
import * as THREE from 'three';
import { Fires } from './bakkelys.js';
import { CELL } from './bane.js';
import { Secret } from './hemmelig.js';
import { air, setMood } from './ruinlys.js';
import { MOODS } from './ruinlys.js';
import { shared } from './flater.js';
import { night } from './villstoff.js';
import { FIRE, MUSHROOMS, ROPES, ground } from './villmark.js';

export class Wilderness extends Secret {
  constructor(quest) {
    const { bane } = quest;
    bane.trunks = [];
    super(quest, { hello: '', nuggets: [], slings: { list: ROPES, ...bane.vines } });
    this.hello = 'The jungle is yours!\nPlay, climb and build.';
  }

  get mood() { return { tension: 0.12 + 0.12 * night.value, hunted: false }; }

  get lines() { return ['Bananas', '0 of 12']; }

  update(delta) {
    const { game, bane } = this;
    bane.gather(game.head.x, game.head.z, game.inVR ? undefined : game.head.y);
    super.update(delta);
    this.bounce(delta);
  }

  // Soppene kaster deg opp igjen, høyere jo fortere du kommer.
  bounce(delta) {
    const { game, bane } = this;
    const { head } = game;
    const speed = game.inVR ? -game.arms.velocity.y : game.fallSpeed || 0;
    this.sink = Math.max(speed, (this.sink ?? 0) - 25 * delta);
    if (game.trip || game.slings?.hanging) return;
    const base = bane.groundAt(head.x, head.z);
    if (game.low > game.baseAt(head.x, head.z) + 0.05) return;
    const spring = bane.springAt(head.x, head.z, base);
    // På skjerm er V et hopp fra soppen, ikke et tak i den.
    const jump = !game.inVR && game.keys.has('KeyV');
    if (!spring || (this.sink < 1.5 && !jump)) return;
    const up = THREE.MathUtils.clamp(this.sink * 0.72 + 3.2, 5, 9.6);
    this.sink = 0;
    game.low += 0.07;
    if (game.inVR) { game.arms.velocity.y = up; game.arms.flung = true; } else { game.fallSpeed = -up; game.gliding ??= { x: 0, z: 0 }; }
    const i = MUSHROOMS.findIndex(([x, z]) => x === spring.x && z === spring.z);
    if (i >= 0) bane.scenery.mushrooms.hit(i, air.uTime.value);
    spring.sprung?.();
    game.sound?.from('kroppsfall', [head.x, base, head.z], { level: 0.8, rate: 1.6 + 0.4 * Math.random(), reach: 3 });
    game.shudder?.(0.35 + up * 0.05, 90);
    game.world.puffs?.ring(head.x, base + 0.05, head.z, 0.6, { many: 5, size: 0.35, seconds: 0.8, up: 0.4 });
  }

  leave() {
    this.bane.tick = this.bane.relight = null;
    night.value = 0;
    super.leave();
  }
}
