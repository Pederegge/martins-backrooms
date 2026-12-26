// Viser hvordan du får opp farten, når du trenger det: to lysende hender foran deg og noen få ord.
// Når du har fått det til én gang, sier den ikke mer.
import * as THREE from 'three';
import { ghost, handShape } from './viserhender.js';

const STORE = { land: 'chimps.fort', vann: 'chimps.svomt' };
const HELD = 'chimps.holdt';
const WORDS = { land: 'Pull faster!\nLeft, right, left, right.', vann: 'Reach out.\nPush the water back!' };
const PRAISE = { land: 'Fast!', vann: 'Great swimming!' };
const SHOW = 8;        // sekunder hendene er der
const PAUSE = 35;      // og så lenge til neste gang
const MOST = 3;        // flere ganger sier den det ikke på samme tur
const FIRST = { land: 5, vann: 2.5 }; // sekunder på bakken eller i vannet før den hjelper deg første gang
const FULL = 0.95;     // da er rytmen god nok

const smooth = THREE.MathUtils.smoothstep;
const known = (key) => { try { return localStorage.getItem(STORE[key]) === '1'; } catch { return false; } };

export class Coach {
  constructor(game) {
    this.game = game;
    this.glow = ghost();
    this.group = new THREE.Group();
    this.hands = [-1, 1].map((side) => {
      const m = new THREE.Mesh(handShape(side), this.glow);
      m.rotation.order = 'YXZ';
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    });
    this.group.visible = false;
    game.scene.add(this.group);
    this.learned = { land: known('land'), vann: known('vann') };
    this.times = { land: 0, vann: 0 };
    this.spent = { land: 0, vann: 0 };
    this.taught = 0;
    this.held = (() => { try { return localStorage.getItem(HELD) === '1'; } catch { return false; } })();
    this.left = 0;
    this.wait = { land: 0, vann: 0 };
  }

  learn(kind) {
    this.learned[kind] = true;
    try { localStorage.setItem(STORE[kind], '1'); } catch { /* da kommer tipset igjen neste gang */ }
    if (this.left > 0 && this.kind === kind) { this.left = Math.min(this.left, 0.6); this.game.say(PRAISE[kind], 2); }
  }

  // Drar du nedover en stamme uten å klemme, får du vite hva som mangler. Har du holdt deg fast én gang, kan du det.
  holding(free) {
    const { arms } = this.game;
    if (arms.everHeld && !this.held) { this.held = true; try { localStorage.setItem(HELD, '1'); } catch { /* da kommer tipset igjen neste gang */ } }
    if (this.held || !free || arms.groping < 0.35 || this.taught >= MOST) return;
    arms.groping = -6; // så lenge må du prøve før du får høre det igjen
    this.taught++;
    this.game.say('Squeeze to hold on!', 4);
  }

  // free er sant når du styrer selv og ingenting jager deg.
  update(delta, free) {
    const { game } = this;
    const { arms } = game;
    const kind = game.swims ? 'vann' : 'land';
    if (!game.inVR) return;
    if (arms.rhythm >= FULL && !this.learned[kind]) this.learn(kind);
    for (const k of ['land', 'vann']) this.wait[k] -= delta;
    this.holding(free);
    if (this.left > 0) {
      this.left -= delta;
      if (!free || this.kind !== kind) this.left = 0;
      this.group.visible = this.left > 0;
      if (this.group.visible) this.show(delta);
      return;
    }
    if (!free || this.learned[kind] || this.times[kind] >= MOST) return;
    if (game.byStick) return; // du bruker stikka, og da er rådet feil
    this.spent[kind] += delta;
    if (this.wait[kind] > 0 || this.spent[kind] < FIRST[kind] || (kind === 'land' && arms.working < (this.times.land ? 6 : 2))) return;
    arms.working = 0;
    this.kind = kind;
    this.times[kind]++;
    this.left = SHOW;
    this.wait[kind] = SHOW + PAUSE;
    this.clock = 0;
    this.turn = Math.atan2(game.forward.x, game.forward.z) + Math.PI;
    game.say(WORDS[kind], 6);
  }

  // Hendene er foran deg og blir med når du flytter deg eller snur deg.
  show(delta) {
    const { game: { head, forward, bane }, glow, kind } = this;
    this.clock += delta;
    const off = Math.atan2(forward.x, forward.z) + Math.PI - this.turn;
    this.turn += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, delta * 4);
    glow.uniforms.uShow.value = 0.85 * smooth(this.clock, 0, 0.6) * smooth(this.left, 0, 0.5);
    this.hands.forEach((hand, i) => {
      const side = i ? 1 : -1;
      if (kind === 'land') {
        // Vekselvis og fort: ned i bakken, dra bakover, løft fram igjen.
        const u = (this.clock * 1.2 + i * 0.5) % 1;
        const pull = u < 0.55 ? smooth(u, 0, 0.55) : 1 - smooth(u, 0.55, 1);
        const lift = u < 0.55 ? 0 : Math.sin(((u - 0.55) / 0.45) * Math.PI);
        hand.position.set(side * 0.25, 0, -1.15 + 0.75 * (pull - 0.5));
        hand.rotation.set(0.35 * lift, this.turn, 0);
        hand.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.turn).add(head);
        hand.position.y = (bane.groundAt?.(hand.position.x, hand.position.z) ?? 0) + 0.06 + 0.22 * lift;
      } else {
        // Brysttak: strekk fram, og skyv vannet ut til siden og bakover.
        const u = (this.clock * 0.7) % 1;
        const pull = u < 0.6 ? smooth(u, 0.05, 0.6) : 1 - smooth(u, 0.6, 1);
        const wide = u < 0.6 ? Math.sin(Math.min(1, u / 0.6) * Math.PI) : 0;
        hand.position.set(side * (0.1 + 0.36 * wide), -0.2, -1.2 + 0.7 * pull);
        hand.rotation.set(-0.7 * wide, this.turn - side * 0.7 * wide, 0);
        hand.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.turn).add(head);
      }
    });
  }
}
