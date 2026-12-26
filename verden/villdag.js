// Det som skjer i den store jungelen: soppene som spretter, basen du bygger, bananene du finner, og dagen som går over i natt.
import * as THREE from 'three';
import { Secret } from './hemmelig.js';
import { Hut, PARTS } from './hytte.js';
import { air } from './ruinlys.js';
import { Tag } from './sisten.js';
import { Slings } from './slenge.js';
import { Bananas } from './villfunn.js';
import { BANANAS, GLADE, MUSHROOMS, ROPES } from './villmark.js';
import { Nightfall } from './villnatt.js';
import { night } from './villstoff.js';

export class Wilderness extends Secret {
  constructor(quest) {
    const { bane } = quest;
    bane.trunks = [];
    super(quest, { hello: '', nuggets: [], slings: { list: ROPES, ...bane.vines } });
    this.hello = 'The jungle is yours!\nPlay, climb and build.';
    this.night = new Nightfall(this);
    this.bananas = new Bananas(this, (many) => this.foundBanana(many));
    this.hut = new Hut(this, this.bananas);
    this.hang(this.hut.swings);
    this.relamp();
    this.tag = new Tag(this);
  }

  get mood() { return { tension: Math.max(0.12 + 0.12 * night.value, 0.6 * (this.tag?.heat ?? 0)), hunted: false }; }

  get lines() { return this.tag?.lines ?? ['Bananas', `${this.bananas?.size ?? 0} of ${BANANAS.length}`]; }

  // Huskene i basen er tau som alle andre, så tauene lages på nytt når det kommer en til.
  hang(swings) {
    if (!this.hut) return;
    const { slings } = this;
    slings.drop(false);
    slings.dispose();
    for (const m of [slings.mesh, slings.grips]) { m?.removeFromParent(); m?.geometry.dispose(); }
    this.game.slings = this.slings = new Slings(this.game, this.group, [...ROPES, ...swings], this.bane.vines);
  }

  relamp() { if (this.hut) this.night.relamp(this.hut.lights); }

  foundBanana(many) {
    const part = PARTS.find((p) => p.need === many);
    this.game.say(many === BANANAS.length ? 'Every golden banana!' : part ? `Banana ${many} of ${BANANAS.length}\nYou can build: ${part.name}!` : `Banana ${many} of ${BANANAS.length}`, 3.5);
    if (part && this.hut.on) this.hut.drawBoard();
    this.tag.life.cheer(this.game.head, 14);
    this.quest.refresh();
  }

  // Porten hjem er stengt mens dere leker.
  get shut() { return 'Hit the drum to stop the game.'; }

  // --- Knappene ---

  pressUse() {
    if (this.hut.on) this.hut.toggle();
    else if (this.night.near) this.night.strike();
    else if (this.tag.near) this.tag.beat();
    else this.hut.toggle();
  }

  relit() { this.tag?.relit(); }

  // Noe er bygget eller revet, så apene må finne nye veier der.
  rebuilt() { this.tag?.ways.forget(GLADE.x / 2, GLADE.z / 2, GLADE.x / 2 + GLADE.n - 1, GLADE.z / 2 + GLADE.n - 1); }

  pressNext() { if (this.hut.on) this.hut.step(1); return this.hut.on; }

  pressSwing() { return this.hut.place(); }

  pressFire() { return this.hut.remove(); }

  armed(delta, hands, camera) {
    this.hut.update(delta, hands, camera);
    if (!this.game.inVR) return;
    let down = false;
    for (const s of this.game.renderer.xr.getSession?.()?.inputSources ?? []) if (s.handedness === 'right') down = Boolean(s.gamepad?.buttons[0]?.pressed);
    if (down && !this.down) this.hut.place();
    this.down = down;
  }

  update(delta) {
    const { game, bane } = this;
    bane.gather(game.head.x, game.head.z, game.inVR ? undefined : game.head.y);
    super.update(delta);
    this.bounce(delta);
    this.night.update(delta);
    this.bananas.update(delta);
    this.tag.update(delta);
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
    game.sound?.from('kroppsfall', [head.x, base, head.z], { level: 0.8, rate: 1.6 + 0.4 * Math.random(), reach: 3 });
    game.shudder?.(0.35 + up * 0.05, 90);
    game.world.puffs?.ring(head.x, base + 0.05, head.z, 0.6, { many: 5, size: 0.35, seconds: 0.8, up: 0.4 });
  }

  leave() {
    this.bane.tick = null;
    this.tag.dispose();
    this.night.leave();
    this.hut.dispose();
    super.leave();
  }
}
