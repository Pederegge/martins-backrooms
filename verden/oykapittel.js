// Det som skjer på øya: klatre opp i palmene, ta kokosnøtter og kast dem på vaktene. Når alle ligger, åpner portalen seg.
import * as THREE from 'three';
import * as look from './flater.js';
import { CELL } from './bane.js';
import { GATEWAY, PALMS, POSTS, ground } from './oya.js';
import { Throwing } from './kast.js';
import { GUARDS } from './lett.js';
import { beat } from './ror.js';
import { Guard, loadGuards, outside } from './vakter.js';

const WATCH = POSTS.slice(-GUARDS); // de som står nærmest portalen

export class Island {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, time: 0, open: false, guards: [], down: 0 });
    this.far = game.camera.far;
    game.camera.far = 320;
    game.camera.updateProjectionMatrix();
    bane.eyes = () => game.head.y;
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.hello = 'Guards at the portal!\nClimb a palm tree and throw coconuts.';
    this.again = 'The guards you hit stay down.';
    this.usual = game.me?.figure.light;
    if (game.me) { game.me.figure.light = outside; game.me.figure.samples = null; }
    loadGuards().then((file) => {
      if (this.gone) return;
      this.guards = WATCH.map(([x, z], i) => new Guard(file, game, bane, this.group, { x, y: ground.at(x, z), z }, { round: i === WATCH.length - 1 ? 3.4 : 2.4 }));
      game.cold = true;
      this.aims();
    }).catch(console.error);
    // Kokosnøttene henger i en krans under bladene.
    const shell = look.prop('#5b3a20', { light: [0.8, 0.62, 0.46], shine: 0.35, glow: 0.03 });
    const nut = new THREE.SphereGeometry(0.115, 14, 10).scale(1, 1.12, 1);
    const spots = [];
    for (const [i, [x, z, h]] of PALMS.entries()) for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + i;
      const at = new THREE.Vector3(x + Math.sin(a) * 0.36, ground.at(x, z) + h - 0.08, z + Math.cos(a) * 0.36);
      spots.push(at);
      const m = new THREE.Mesh(nut, shell);
      m.position.copy(at);
      this.group.add(m);
    }
    this.glow = look.billboards(PALMS.map(([x, z, h]) => ({ place: [x, ground.at(x, z) + h, z, 0], size: [1.9, 1.9], tint: [0.5, 0.36, 0.16, 0] })), look.halo());
    this.group.add(this.glow);
    this.throwing = new Throwing(game, this.group, {
      make: () => new THREE.Mesh(nut, shell), spots, floor: (x, z, eyes) => bane.floorFor(x, z, eyes), sound: 'kokos',
      onLand: (at) => game.world.puffs.puff(at.x, at.y + 0.05, at.z, 0.6, 0.8, 0, 0.6, 0),
    });
  }

  // Har du sverdet med, virker det på vaktene her også.
  armed() { if (this.game.sword?.owned) beat(this.game, this.game.sword, this.guards); }

  aims() { this.throwing.targets = this.guards.filter((g) => g.up); }

  get lines() { return this.open ? ['The portal', 'is open'] : ['Guards', `${this.guards.length ? this.throwing.targets.length : WATCH.length} left`]; }

  get mood() {
    const hunted = this.guards.some((g) => ['jager', 'stikk'].includes(g.state));
    return { tension: this.open ? 0.1 : hunted ? 0.8 : 0.3, hunted };
  }

  update(delta) {
    const { game, throwing } = this;
    const { head } = game;
    this.time += delta;
    const blind = Boolean(game.skills?.active('usynlig'));
    for (const g of this.guards) {
      if (g.update(delta, head, { blind }) !== 'tatt') continue;
      if (game.skills?.use?.('sjokk')) { g.hit({ x: g.x - head.x, z: g.z - head.z }); game.say('Your shock saved you!', 2.5); continue; }
      throwing.drop();
      game.shudder(1, 500);
      game.flat('sjokk', 0.9);
      game.startTrip('hull', this.bane.start(), 'The guard got you');
      return;
    }
    if (this.guards.length && throwing.targets.some((g) => !g.up)) {
      this.aims();
      const left = throwing.targets.length;
      if (left) game.say(`Bonk! ${left} left.`, 2);
      else this.win();
    }
    // Første gang du er oppe, får du vite hvordan man kaster.
    if (!this.told && throwing.spots.some((s) => s.distanceTo(head) < 0.9)) {
      this.told = true;
      game.say(game.inVR ? 'Grab a coconut, swing\nand let go to throw!' : 'Click to take a coconut.\nClick again to throw!', 5);
    }
    if (!this.hint && this.time > 9) { this.hint = true; if (!this.told) game.say(game.inVR ? 'Climb with your hands.\nCoconuts are at the top!' : 'Hold V next to a palm\nto climb up!', 5); }
    throwing.update(delta);
  }

  win() {
    const { game } = this;
    this.open = true;
    game.unlock();
    game.sound.once('jubel');
    game.sound.from('feltav', [(GATEWAY.x + 0.5) * CELL, 2, (GATEWAY.y + 0.5) * CELL], { level: 1.4, reach: 8 });
    game.say('The portal is open!', 4);
  }

  reset() {
    this.throwing.drop();
    for (const g of this.guards) if (g.up) g.reset();
    this.aims();
  }

  leave() {
    const { game } = this;
    this.gone = true;
    this.throwing.dispose();
    for (const g of this.guards) g.dispose();
    if (this.usual && game.me) { game.me.figure.light = this.usual; game.me.figure.samples = null; }
    game.camera.far = this.far;
    game.camera.updateProjectionMatrix();
  }
}
