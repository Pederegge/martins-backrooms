// Max som ett av dyrene du kan velge på toppen (Peder 31.12.2026). Kroppen og gangen er den samme som i kampen, se monstre/hund.js,
// men her har den de samme håndtakene som SmallPet i monstre/smaadyr.js, så han følger deg, spiser, henter ballen og blir klappet som de andre dyrene.
// Han er voksen fra første dag, så han vokser ikke. Hvordan han slåss, står i max.js og kampdyr.js.
import * as THREE from 'three';
import { GroundShadow } from '../monstre/bakkeskygge.js';
import { Dog } from '../monstre/hund.js';

const V = (...a) => new THREE.Vector3(...a);
const BASE = 0.8;            // så stor er han mot målene i figuren når size er 1
const HOP = 0.42;            // sekunder et hopp av glede tar
const QUIET = 2.5;           // sekunder mellom hvert bjeff

export class DogPet extends Dog {
  constructor(file, kind, light, group, { ground = 0, size = 1, ...at } = {}) {
    super(file, light, group, at);
    this.shadow = new GroundShadow(group);
    this.lines = this.figure.meshes.filter((m) => m.name.endsWith('strek'));
    Object.assign(this, { kind, ground, size, air: 0, hop: 9, barked: -9, own: { crown: [0.67 * BASE, 0.27 * BASE], wide: 0.24 * BASE } });
    this.update(0, V(this.x, 1, this.z + 2));
  }

  get crown() { const [up, ahead] = this.own.crown; return this.spot(0, up * this.size, ahead * this.size); }

  jump() {
    this.hop = 0;
    this.woof();
    if (!this.game || this.time - this.barked < QUIET) return;
    this.barked = this.time;
    this.game.sound?.from('max-bjeff', [this.x, this.ground + 0.4, this.z], { level: 0.45, rate: 1.05, reach: 4 });
  }

  // Det samme som update i SmallPet. Når han spiser, bøyer han seg ned med rumpa i været.
  update(delta, eye, { pose = 'stand', sniff = 0, ...how } = {}) {
    if (this.size === undefined) { super.update(delta, eye); return; } // figuren er ikke ferdig laget
    this.hop += delta;
    const j = Math.min(1, this.hop / HOP);
    this.high = (this.air + 4 * j * (1 - j) * 0.15) * this.size;
    this.root.scale.setScalar(BASE * this.size);
    const eats = pose === 'eat';
    super.update(delta, eye, { ...how, pose: eats ? 'bow' : pose, sniff: eats ? 0.5 + 0.07 * Math.sin(this.time * 14) : sniff, look: eats ? null : how.look });
    const far = Math.hypot(this.x - eye.x, this.z - eye.z);
    for (const m of this.lines) m.visible = far < 7;
    if (this.root.visible) this.shadow.lay(this.x, this.ground + 0.006, this.z, this.own.wide * this.size * (1 - 0.4 * Math.min(1, this.high / 0.3)), this.figure); else this.shadow.mesh.visible = false;
  }

  dispose() { this.shadow.mesh.removeFromParent(); super.dispose(); }
}
