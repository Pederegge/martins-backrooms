// Kraftfeltet i døra går av, og rett utenfor bærer en vakt Kiki bort. Hun rekker etter deg.
// Du løper etter, men de blir borte i mørket, og du står i labyrinten. Den samme vakten har henne ved porten senere, se bortfort.js.
import * as THREE from 'three';
import { Taken } from './bortfort.js';

const [WAITS, LOOKS] = [0.35, 4]; // sekunder før det begynner når du ser mot døra, og før det begynner uansett
const FROM = -1.4;           // så langt utenfor døra er vakten da, i meter
const [WALKS, RUNS] = [0.9, 2.6]; // først ser du dem, så løper vakten
const GONE = 7;              // så langt ute i gangen blir de borte i mørket
const SEEN = 2;            // sekunder før vakten oppdager deg og løper

export class DraggedOut extends Taken {
  constructor(quest) {
    const { gate } = quest.lobby;
    const at = gate.localToWorld(new THREE.Vector3(0, 0, 0));
    const out = gate.localToWorld(new THREE.Vector3(0, 0, 1)).sub(at).normalize();
    super(quest, null, { at: at.setY(quest.bane.groundAt(at.x + out.x, at.z + out.z)), out: { x: out.x, z: out.z } });
    this.far = FROM;
  }

  get over() { return this.state === 'borte'; }

  update(delta) {
    const { game, kiki, state } = this;
    if (!kiki || this.over) return;
    const { head, forward: f } = game;
    this.time += delta;
    if (state === 'venter') {
      const [dx, dz] = [this.at(FROM).x - head.x, this.at(FROM).z - head.z];
      const seen = (dx * f.x + dz * f.z) / (Math.hypot(dx, dz) * (Math.hypot(f.x, f.z) || 1)) > 0.6;
      if (game.trip || this.time < (seen ? WAITS : LOOKS)) return;
      this.group.visible = true;
      this.next('bæres');
      this.noise('sjimp-skrik', { ...this.at(this.far), y: 1.4 }, { level: 2.4, rate: 1.12, reach: 14 });
      game.sound.listen?.(3);
      this.noise('apeop-kiki', { ...this.at(this.far), y: 1.4 }, { level: 2, reach: 12 });
      game.say('“Kiki!”', 2); // det er du som roper
    } else if (state === 'bæres') {
      this.far -= WALKS * delta;
      this.stamp(delta, 0.5);
      if (this.time > SEEN) {
        this.next('dras');
        this.noise('sjimp-skrik', { ...this.at(this.far), y: 1.4 }, { level: 2.4, rate: 1.2, reach: 14 });
        game.shudder?.(0.5, 200);
      }
    } else if (state === 'dras') {
      this.far -= RUNS * delta;
      this.stamp(delta, 0.3);
      if (this.far < -GONE) {
        this.next('borte');
        this.group.visible = false;
        return;
      }
    }
    this.pose(delta, head);
  }

  stamp(delta, every) {
    this.step = (this.step ?? 0) - delta;
    if (this.step > 0) return;
    this.step = every;
    this.noise('steg', this.at(this.far), { level: 1.2, rate: 0.7, reach: 8 });
  }

  // Her er det ingen portal å bli dratt inn i, så vakten går bare videre med henne.
  get walking() { return true; }

  get pull() { return 0; }

  pose(delta, head) {
    super.pose(delta, head);
    this.guard.root.visible = true;
  }
}
