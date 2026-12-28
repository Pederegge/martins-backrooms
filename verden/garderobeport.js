// Porten foran garderoben. Den er en rullegardin i stål til du har møtt noen å prøve, så nye spillere ikke må velge blant alt med en gang.
// Hva som skal til, står i LOCKS i laaser.js. Skiltet viser hvem du har møtt og hvor mange som mangler. Er den nettopp åpnet, ruller den opp mens du ser på.
import * as THREE from 'three';
import { LOFT } from './bane.js';
import { staff } from './familie.js';
import { MEETS, metList, onChange, paint } from './figurer.js';
import { firstTime, knows } from './forklart.js';
import * as fortell from './fortell.js';
import { isGift, isOpen } from './laaser.js';
import { WARDROBE } from './plantegning.js';
import { padlock, words } from './portalhall.js';
import { Shutters } from './stengt.js';
import { blank } from './teknikk.js';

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
    this.canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.sign = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3 * H / W), new THREE.MeshBasicMaterial({ map: this.map }));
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
    const pen = this.canvas.getContext('2d');
    blank(pen, W, H);
    pen.strokeStyle = PINK;
    pen.lineWidth = 10;
    pen.strokeRect(12, 12, W - 24, H - 24);
    const met = metList().slice(-MEETS);
    padlock(pen, 170, 82, 34, PINK);
    words(pen, 'WARDROBE', 548, 84, 100, '#ffffff', { align: 'center', weight: 900 });
    for (let i = 0; i < MEETS; i++) {
      const [x, size] = [W / 2 + (i - (MEETS - 1) / 2) * 230 - 92, 184];
      pen.fillStyle = met[i] ? 'rgba(255, 122, 184, .22)' : 'rgba(255, 255, 255, .06)';
      pen.beginPath();
      pen.roundRect(x, 150, size, size, 24);
      pen.fill();
      if (!met[i]) words(pen, '?', x + size / 2, 150 + size / 2 + 6, 130, 'rgba(255, 255, 255, .35)', { align: 'center', weight: 900 });
      else if (!paint(pen, met[i], x + 6, 156, size - 12, { open: true })) this.stale = true;
    }
    words(pen, met.length ? `${MEETS - met.length} MORE TO MEET` : `MEET ${MEETS} NEW FACES`, W / 2, 392, 60, '#ffd6ea', { align: 'center', weight: 800 });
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
