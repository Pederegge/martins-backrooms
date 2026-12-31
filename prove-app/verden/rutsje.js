// Det som skjer på lekene i den store jungelen: rutsjebanene (se også sklietur.js), hva du får vite når du kommer bort til en leke, og kanten av synsfeltet når det går fort.
// Hvor lekene er, står i lekekart.js, og tauene er i slenge.js.
import * as THREE from 'three';
import { LIFTS, SLIDES, SWING, WHEEL } from './lekekart.js';
import { PLANK } from './villferd.js';
import { play } from './oppgaver.js';
import { Sliding } from './sklietur.js';

const EYES = 0.75;      // øynene over bakken når du står
const TIMES = 2;        // så mange ganger får du vite det samme
const { smoothstep: smooth } = THREE.MathUtils;

const TIPS = [
  { key: 'stup', words: () => 'Run off the end\nand dive in!', at: ({ x, y, z }) => x > PLANK.x0 - 1 && x < PLANK.x1 + 1 && z < PLANK.z1 + 0.6 && z > PLANK.z0 && Math.abs(y - PLANK.h0 - EYES) < 1 },
  { key: 'loft', words: () => 'Grab the vine.\nIt lifts you up!', at: ({ x, y, z }) => LIFTS.some((s) => !s.shut && Math.hypot(s.x - x, s.z - z) < 2.6 && Math.abs(s.y - 4.2 - y) < 1.6) },
  { key: 'huske', words: () => 'Grab the rope\nand jump off!', at: ({ x, y, z }) => Math.hypot(SWING.x - x, SWING.z + SWING.lean[1] - z) < 2.2 && y > 3.4 },
  { key: 'snurr', words: () => 'Grab a rope and hold on.\nLet go to fly!', at: ({ x, y, z }) => Math.hypot(WHEEL.x - WHEEL.arm - x, WHEEL.z - z) < 2 && y < 2.4 },
];

export class Rides extends Sliding {
  constructor(chapter) {
    super(chapter.game, SLIDES);
    Object.assign(this, { chapter, told: {} });
  }

  update(delta) {
    const { game } = this;
    if (game.trip || this.chapter.story) { this.wait = Math.max(0, this.wait - delta); this.stop(); return; } // slår du på gongen igjen, er det historien som gjelder
    const { held } = game.slings ?? {};
    // I tauet som snurrer lukker kanten av synsfeltet seg med farten. Det er det som holder kvalmen borte.
    if (!this.on && held?.sling.wheel) game.dragged = Math.max(game.dragged ?? 0, 0.9 * smooth(held.speed.length(), 2, 9));
    if (!this.slide(delta)) this.hint(delta);
  }

  arrived() {
    play('sklie', this.game.head);
    this.chapter.tag?.life.cheer(this.game.head, 14);
  }

  // De første gangene du kommer bort til en leke, får du vite hva man gjør der.
  hint(delta) {
    const { game, told } = this;
    this.quiet = Math.max(0, (this.quiet ?? 0) - delta);
    if (this.quiet || game.slings?.hanging || game.note.visible || this.chapter.running) return;
    for (const { key, words, at } of TIPS) {
      if ((told[key] ?? 0) >= TIMES || !at(game.head)) continue;
      told[key] = (told[key] ?? 0) + 1;
      this.quiet = 12;
      game.say(words(), 4);
      return;
    }
  }
}
