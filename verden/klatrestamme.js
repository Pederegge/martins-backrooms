// En kort stamme ved oasen der du lærer å klatre: klem på knappen, hold fast, og dra deg opp. Derfra hopper du videre til soppen.
// I brillene går ikke turen videre før du har gjort det én gang, se oase.js. På skjerm er den bare en omvei for den som vil.
import * as THREE from 'three';
import { trunk } from './dagslys.js';
import { Pile } from './ruinlys.js';
import { gap } from './smaatt.js';
import { ground } from './villmark.js';

const [X, Z, R] = [75.7, 62.6, 0.44];
const LOW = ground.at(X, Z);
export const POST = { x: X, z: Z, h: LOW + 2.1 };
export const BESIDE = { x: X - 1.3, z: Z + 0.2, h: ground.at(X - 1.3, Z + 0.2) };
const CLOSE = 2.6;             // meter fra stammen når knappen vises på hånden
const TELLS = [9, 14, 20, 30];  // sekunder til du får høre det igjen, og stadig lenger
const DONE = 0.35;             // sekunder du må holde fast før det teller

export class Post {
  constructor(chapter) {
    const { game, bane, top: { both: group } } = chapter;
    Object.assign(this, { chapter, game, bane, told: 99, times: 0, held: 0, step: 'grip', top: false });
    this.trunk = { x: X, z: Z, r: R, top: POST.h, stand: true, wide: 0.25, tree: true, prints: 9 };
    bane.plant(this.trunk);
    const [bark, wood] = [new Pile(), new Pile()];
    trunk(bark, X, Z, R * 0.92, LOW - 0.3, POST.h - 0.02, 911, { sides: 16, flare: 0.35 });
    wood.add(new THREE.CylinderGeometry(R * 1.02, R * 0.96, 0.1, 18), new THREE.Matrix4().makeTranslation(X, POST.h - 0.05, Z), [1.5, 1.2, 0.8]);
    const { mats } = bane.scenery;
    this.meshes = [bark.mesh(mats.bark), wood.mesh(mats.wood)];
    group.add(...this.meshes);
  }

  // Må du klatre før turen går videre?
  get needed() { return this.game.inVR && this.step !== 'ferdig' && !this.given; }

  // Er du i gang med den, så ingen skal mase om noe annet?
  get busy() { return this.needed; }

  get atop() { const { game } = this; return gap(game.head, POST) < R + 0.4 && Math.abs(game.low - POST.h) < 0.6 + Math.abs(game.standing - 1.2); }

  // on er når det er her du skal nå.
  update(delta, on) {
    const { game, game: { arms, head } } = this;
    if (!on) return;
    if (this.step === 'ferdig') { if (game.inVR && this.atop) game.keyshow?.need('b', 'R'); return; } // og derfra hopper du
    this.told += delta;
    if (this.atop) {
      this.step = 'ferdig';
      if (game.inVR) game.say('You can climb!\nNow press B to jump!', 4);
      game.sound?.once('bit');
      game.shudder?.(0.6, 140);
      return;
    }
    if (!game.inVR) return;
    const near = gap(head, POST) < CLOSE;
    const holds = ['L', 'R'].some((s) => arms.hands[s].hung && arms.hands[s].trunk === this.trunk);
    if (holds) this.held += delta;
    if (this.step === 'grip' && this.held > DONE) { this.step = 'opp'; this.told = 99; this.times = 0; game.sound?.once('knapp'); }
    // Knappen lyser på den hånden som ikke holder, for det er den som skal ta neste tak.
    if (near) { for (const s of ['L', 'R']) if (!arms.hands[s].hung) game.keyshow?.need(game.graspKey(s), s); }
    if (near && !this.near) { this.told = Math.max(this.told, TELLS[0]); this.times = 0; } // nå trenger du noe annet enn på vei hit
    this.near = near;
    if (this.told < TELLS[Math.min(this.times, TELLS.length) - 1] || game.mate?.tale) return;
    this.told = 0;
    this.times++;
    game.say(this.step === 'opp' ? 'Hold on, and pull down!\nThen grab with the other hand.' : near ? 'Squeeze the glowing button\nand hold the tree!' : 'Climb the tree\nwith the yellow hands!', 5);
  }

  dispose() {
    this.bane.plant(this.trunk, true);
    for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose(); }
  }
}
