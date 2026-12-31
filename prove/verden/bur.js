// Buret på øya. En av vennene dine sitter i det, og roper når du er i nærheten. Hold hånda på platen, så går døra opp.
import * as THREE from 'three';
import * as look from './flater.js';
import { mouse, plate, pressed } from './plate.js';
import { Pile } from './ruinlys.js';

const [WIDE, HIGH, BARS] = [1.3, 1.45, 7]; // meter, og stenger på hver side
const CALLS = [5, 9];    // sekunder mellom ropene
const HEARD = 24;        // så langt unna hører du dem
const SWING = 1.9;       // så langt går døra opp, i radianer

export const CAGE = WIDE / 2 + 0.12; // så mye plass tar det på bakken

export class Cage {
  // heading er veien døra vender.
  constructor(game, group, iron, { x, y, z, heading }) {
    Object.assign(this, { game, x, z, heading, open: 0, wait: 3 });
    this.root = new THREE.Group();
    this.root.position.set(x, y, z);
    this.root.rotation.y = heading;
    const w = WIDE / 2;
    const rust = [1.0, 0.72, 0.52];
    const side = (pile, from, to) => {
      const at = (t, h) => [from[0] + (to[0] - from[0]) * t, h, from[1] + (to[1] - from[1]) * t];
      for (let i = 0; i <= BARS; i++) pile.rod(at(i / BARS, 0), at(i / BARS, HIGH), i % BARS ? 0.016 : 0.034, rust, 6);
      for (const h of [0.05, HIGH * 0.52, HIGH]) pile.rod(at(0, h), at(1, h), 0.026, rust, 6);
    };
    const box = new Pile();
    side(box, [-w, w], [-w, -w]);
    side(box, [-w, -w], [w, -w]);
    side(box, [w, -w], [w, w]);
    for (let i = 0; i <= BARS; i++) box.rod([-w + (WIDE * i) / BARS, HIGH, -w], [-w + (WIDE * i) / BARS, HIGH, w], 0.016, rust, 6);
    box.box([0, 0.03, 0], [WIDE, 0.06, WIDE], { tint: [0.5, 0.42, 0.34] });
    const gate = new Pile();
    side(gate, [0, 0], [WIDE, 0]);
    this.door = new THREE.Group();
    this.door.position.set(-w, 0, w);
    this.door.add(gate.mesh(iron));
    this.root.add(box.mesh(iron), this.door);
    group.add(this.root);
    // Platen står på en stolpe ved siden av døra, i brysthøyde for en ape.
    const at = new THREE.Vector3(w + 0.3, 0.82, w + 0.06).applyAxisAngle(new THREE.Vector3(0, 1, 0), heading).add(this.root.position);
    this.lock = { at, held: 0, wide: 1.5, ...plate(at, heading) };
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.95, 8), look.prop('#43484a', { light: [0.6, 0.66, 0.68], shine: 0.6 }));
    post.position.set(at.x, y + 0.42, at.z).addScaledVector(new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)), -0.07);
    group.add(this.lock.group, post);
    this.unmouse = mouse(game);
  }

  // Foran døra. Dit går den som slipper ut.
  get front() { return { x: this.x + Math.sin(this.heading) * 1.5, z: this.z + Math.cos(this.heading) * 1.5 }; }

  // Svarer ja akkurat når døra går opp.
  update(delta, mate, quiet) {
    const { game } = this;
    if (this.freed) {
      this.open = Math.min(1, this.open + delta * 1.6);
      this.door.rotation.y = -SWING * THREE.MathUtils.smoothstep(this.open, 0, 1);
      return false;
    }
    if (!mate) return false;
    const far = Math.hypot(game.head.x - this.x, game.head.z - this.z);
    this.wait -= delta;
    if (mate.act?.name === 'clap') this.wait = Math.max(this.wait, 2.5); // han svarer deg
    if (this.wait < 0 && far < HEARD && !quiet) {
      this.wait = CALLS[0] + Math.random() * (CALLS[1] - CALLS[0]);
      mate.cry(far < 6 ? 'sjimp-glad' : 'sjimp-klynk2', 1.5);
      if (far < 7) mate.begin('hop', { low: true });
    }
    if (far > 4 || !pressed(delta, game, this.lock, game.hands())) return false;
    this.freed = true;
    this.lock.front.material.color.setScalar(0.18);
    this.lock.bar.visible = false;
    game.sound.from('port', [this.x, 0.8, this.z], { level: 1.1, rate: 1.5, reach: 4 });
    game.shudder(0.8, 140);
    return true;
  }

  dispose() { this.unmouse(); }
}
