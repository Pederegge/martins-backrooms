// Du rømmer fra romskipet i jageren, men kommer ikke langt. De skyter deg ned, og du faller i havet på en fremmed planet.
import * as THREE from 'three';
import { Finale } from './flukt.js';

const HITS = [5.2, 6.6, 7.7]; // sekunder ute i rommet før hvert treff. Etter det siste er strømmen borte
const DARK = [8.3, 9.4];      // når det blir svart

const smooth = THREE.MathUtils.smoothstep;

export class Escape extends Finale {
  constructor(game) {
    super(game);
    this.music = 'romskip';
    this.taken = 0; // så mange treff jageren har fått
  }

  // Denne gangen er motoren varm, og ingen er ved ruta. Alt det andre må du gjøre selv når du flykter fra arenaen.
  go(part) {
    if (part !== 'knapper') { super.go(part); return; }
    this.power = 1;
    this.game.sound.once('pod');
    super.go('tunnel');
  }

  attack() {}

  // Skuddene kommer bakfra og farer forbi kalesjen.
  shoot(delta) {
    if (!this.bolts) {
      const g = new THREE.CylinderGeometry(0.05, 0.05, 5, 8).rotateX(Math.PI / 2);
      const m = new THREE.MeshBasicMaterial({ color: '#7dffc0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      this.bolts = Array.from({ length: 7 }, (_, i) => { const b = new THREE.Mesh(g, m); b.position.z = 20 + i * 24; this.group.add(b); return b; });
      this.bolts.forEach((b) => this.lay(b));
    }
    for (const b of this.bolts) {
      const before = b.position.z;
      b.position.z -= 110 * delta;
      if (before > 0 && b.position.z <= 0) this.game.sound.from('laser', this.group.localToWorld(b.position.clone()).toArray(), { level: 0.7, rate: 1.7, reach: 6 });
      if (b.position.z < -150) { b.position.z += 170; this.lay(b); }
    }
  }

  lay(b) {
    const a = Math.random() * 2 * Math.PI;
    const r = 2.6 + 2.5 * Math.random();
    b.position.x = Math.cos(a) * r;
    b.position.y = 0.6 + Math.abs(Math.sin(a)) * r * 0.8;
  }

  update(delta) {
    super.update(delta);
    const { game, part, time } = this;
    if (part !== 'fly' || this.gone) return;
    if (time > HITS[0] - 1.4 && !this.warned) { this.warned = true; game.say('They are shooting!', 3); }
    if (time > HITS[0] - 1.6) this.shoot(delta);
    if (this.taken < HITS.length && time > HITS[this.taken]) this.hit();
    if (this.taken) this.cockpit.root.rotation.z = 0.05 * this.taken * Math.sin((time - HITS[0]) * 1.7); // jageren vakler, ikke hodet ditt
    this.fade(smooth(time, ...DARK));
    if (time < DARK[1]) return;
    this.gone = true;
    // Det er mørkt hele veien ned. Den store plaskingen er den som alltid kommer når du når havet.
    game.startTrip('kart', { to: 'havet' });
    game.trip.plain = true;
    game.trip.time = 0.6;
    game.passage.hide();
  }

  hit() {
    const { game } = this;
    const last = ++this.taken === HITS.length;
    this.crash();
    game.sound.once(last ? 'eksplosjon' : 'torden');
    if (!last) return;
    this.power = 0;
    this.cockpit.draw(['NO POWER'], { colour: '#ff5a3a' });
    game.sound.once('fallvind');
  }
}
