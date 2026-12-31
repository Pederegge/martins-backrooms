// Porten foran garderoben. Den er en rullegardin i stål til du har møtt noen å prøve, så nye spillere ikke må velge blant alt med en gang.
// Hva som skal til, står i LOCKS i laaser.js. Skiltet viser hvem du har møtt og hvor mange som mangler. Er den nettopp åpnet, ruller den opp mens du ser på.
import * as THREE from 'three';
import { LOFT } from './bane.js';
import { staff } from './familie.js';
import { MEETS, metList, onChange } from './figurer.js';
import { firstTime, knows } from './forklart.js';
import * as fortell from './fortell.js';
import { isGift, isOpen } from './laaser.js';
import { WARDROBE } from './plantegning.js';
import { Shutters } from './stengt.js';
import * as style from './tavlestil.js';

const SEEN = 'garderobe-aapen';
const HIGH = 2.4;             // så høyt går gardinen. Over er det plater opp til taket
const [NEAR, ROLLS] = [6.5, 1.8]; // så nær må du være før den ruller opp, og så mange sekunder bruker den
const [W, H] = [1024, 460];
const PINK = '#ff7ab8';

export class WardrobeDoor {
  // place er midten av åpningen, med z ut i hallen. onOpen kalles når den begynner å rulle opp.
  constructor(lobby, place, onOpen) {
    Object.assign(this, { lobby, game: lobby.game, place, onOpen, rolled: 0, opening: false, shut: true });
    const open = isOpen('garderobe');
    if (open && (staff() || !isGift('garderobe') || knows(SEEN))) { this.shut = false; this.wall(false); onOpen(true); return; }
    this.wall(true);
    const wide = WARDROBE.door.x[1] - WARDROBE.door.x[0];
    const shutters = new Shutters();
    this.curtain = shutters.gate(place, { wide, high: HIGH, top: LOFT });
    const { root, map, pen } = style.mounted([2.3, 2.3 * H / W], [W, H], PINK);
    Object.assign(this, { sign: root, map, pen });
    this.sign.position.set(0, 1.35, 0.17);
    place.add(this.sign);
    this.off = onChange(() => { this.stale = true; });
    this.draw();
  }

  // Stopper kroppen din i åpningen. Den er to ruter bred.
  wall(on) {
    const { bane } = this.lobby;
    const x = (10 + WARDROBE.z[1]) / 2;
    for (const y of [1, 2]) bane.seal(true, x, y, on);
  }

  draw() {
    this.stale = false;
    const { pen } = this;
    style.backdrop(pen, W, H, PINK);
    const met = metList().slice(-MEETS);
    style.lock(pen, 170, 74, 92, PINK);
    style.headline(pen, 'WARDROBE', 560, 80, 104, PINK);
    for (let i = 0; i < MEETS; i++) {
      const [x, size] = [W / 2 + (i - (MEETS - 1) / 2) * 230 - 92, 184];
      if (met[i]) { if (!style.portrait(pen, met[i], x, 150, size, PINK)) this.stale = true; continue; }
      style.panel(pen, x, 150, size, size, { tone: PINK, round: 33 });
      style.write(pen, '?', x + size / 2, 150 + size / 2 + 6, 130, 'rgba(255, 255, 255, .4)', { align: 'center', weight: 900 });
    }
    style.write(pen, met.length ? `${MEETS - met.length} MORE TO MEET` : `MEET ${MEETS} NEW FACES`, W / 2, 396, 60, style.PALE, { align: 'center', weight: 900 });
    this.map.needsUpdate = true;
  }

  update(delta, head) {
    if (!this.shut) return;
    if (this.stale) this.draw();
    if (!this.opening) {
      if (!isOpen('garderobe') || Math.hypot(head.x - WARDROBE.back.x, head.z - WARDROBE.z[1]) > NEAR || head.x < WARDROBE.x[0]) return;
      this.opening = true;
      firstTime(SEEN);
      this.sign.visible = false;
      this.onOpen(false);
      const { game } = this;
      game.sound?.from('metall', this.place.localToWorld(new THREE.Vector3(0, 1, 0)).toArray(), { level: 0.8, rate: 0.6, reach: 6 });
      if (!game.mate || game.mate.caged) game.say('The wardrobe is open!', 3); else fortell.tell(game, 'garderobe');
    }
    this.rolled = Math.min(1, this.rolled + delta / ROLLS);
    const t = this.rolled;
    this.curtain.scale.y = Math.max(0.02, 1 - t * t * (3 - 2 * t)); // den står fast øverst
    if (t < 1) return;
    this.shut = false;
    this.wall(false);
  }

  dispose() {
    this.off?.();
    this.map?.dispose();
  }
}
