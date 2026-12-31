// Våpnene i Build to survive slik de ser ut når du har gjort dem bedre på arbeidsbenken.
// Sverdet er det samme som i arenaen (swordMesh), og det får de samme fire delene, én for hvert nivå. Buen er alvebuen, som blir større og rikere.
// Hva hvert nivå koster og gjør, står i LEVELS. Klubba du begynner med, er i villsanking.js.
import * as THREE from 'three';
import { swordMesh } from '../monstre/sverd.js';

// more er hvor mye hardere det slår enn det forrige. through er hvor mange pila går gjennom, og side hvor mange piler som følger med.
export const LEVELS = {
  sword: [
    { name: 'SHARP SWORD', note: 'Longer and harder', price: 25, more: 0.8 },
    { name: 'SPARK SWORD', note: 'Hits two at once', price: 40, more: 0.6, wide: true },
    { name: 'COIL SWORD', note: 'Hits even harder', price: 55, more: 0.7, wide: true },
    { name: 'PLASMA SWORD', note: 'The strongest blade', price: 75, more: 0.9, wide: true },
  ],
  bow: [
    { name: 'SILVER BOW', note: 'Arrows hurt more', price: 25, more: 1 },
    { name: 'MOON BOW', note: 'Shoots through two', price: 45, more: 0.7, through: 1 },
    { name: 'STAR BOW', note: 'Three arrows at once', price: 65, more: 0.7, through: 1, side: 2 },
  ],
};
const FACE = 1.05;        // på skjerm vris bladet så mye, så du ser det fra siden og ikke bare eggen
const FIST = 0.055;       // så langt under hjaltet er midten av grepet, og der er neven
const FLASH = 0.25;       // sekunder det skinner når det traff

// Bytter det du har i hendene når nivået endres.
export class Armoury {
  constructor(chapter) { Object.assign(this, { chapter, sword: 0, bow: 0, model: null, lit: 0 }); }

  // Slik det er nå, for hvert våpen.
  get blade() { return LEVELS.sword[this.sword - 1] ?? {}; }

  get string() { return LEVELS.bow[this.bow - 1] ?? {}; }

  fit({ sword = 0, bow = 0 }) {
    const { gathering, archery } = this.chapter;
    if (Boolean(sword) !== Boolean(this.sword)) {
      this.dispose();
      if (sword) gathering.hold(this.forge()); else gathering.sharpen(false); // klubba tilbake
    }
    this.sword = sword;
    gathering.forged = sword;
    if (bow !== this.bow) archery.wear(bow);
    this.bow = bow;
  }

  forge() {
    const tool = new THREE.Group();
    this.model = swordMesh();
    this.model.root.position.y = FIST;
    if (!this.chapter.game.inVR) this.model.root.rotation.y = FACE;
    tool.add(this.model.root);
    tool.visible = false;
    return tool;
  }

  flash() { this.lit = 1; }

  // Delen du kjøpte, glir på plass av seg selv.
  update(delta) {
    if (!this.model) return;
    this.lit = Math.max(0, this.lit - delta / FLASH);
    this.model.update(delta, this.sword, this.lit);
    this.chapter.gathering.long = this.model.length + FIST;
  }

  dispose() { this.model?.dispose(); this.model = null; }
}
