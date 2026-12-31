// Noe står og venter i to av husene på gresset om natta. Du skal kunne merke det før du går inn:
// gjennom døra ser du en rygg, og du hører den puste. Kommer du nærmere, snur den seg mot deg.
// Er du nesten i døra, spretter den opp i taket. Går du inn likevel, tar den deg (ambush i skrekkspill.js).
import * as THREE from 'three';
import { CELL } from '../verden/bane.js';
import { Figure } from './figur.js';
import { wrap } from '../verden/smaatt.js';

const FAR = 24;           // så langt unna du er når den kommer til syne
const HEARD = 9;          // og så langt unna hører du pusten
const TURNS = 5;          // så nær døra snur den seg
const GONE = 1.5;         // og her spretter den opp i taket
const BREATH = [13, 16];  // sekunder mellom hver gang du hører pusten
const CLOSE = 2.2;        // og når du er på vei mot døra, så du vet det før du går inn
const LEAP = 0.3;         // sekunder den bruker på det
const SIZE = 0.95;
const DARK = 0.12;        // den er nesten svart mot lyset i rommet
const FRONT = 0.3;        // så langt foran lampa den står

const { lerp: mix, clamp } = THREE.MathUtils;

// Stedet rett innenfor døra, foran lampa, så gjesten står mørk mot lyset.
function doorway(bane, h) {
  const mid = (n) => (n + 0.5) * CELL;
  const inside = (x, y) => x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h && bane.floorAt(x, y);
  for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!inside(x, y) || inside(x + a, y + b) || !bane.outdoorsAt(x + a, y + b) || bane.wallsBetween(mid(x), mid(y), mid(x + a), mid(y + b))) continue;
    return { x: mid(x) + a * FRONT, z: mid(y) + b * FRONT, out: [a, b], door: [x, y] };
  }
  return null;
}

export class Lurkers {
  constructor(file, light, bane, scene, sound) {
    Object.assign(this, { bane, sound });
    this.figure = new Figure(file, light, { own: true, wet: 0.15 });
    for (const mesh of this.figure.meshes) mesh.material.color.multiplyScalar(DARK);
    this.root = this.figure.root;
    this.root.visible = false;
    this.root.scale.setScalar(SIZE);
    scene.add(this.root);
    this.lairs = new Map();
    this.house = null;
    this.breath = 0;
    this.up = 0;
    this.fled = false;
  }

  // houses er husene noe venter i nå.
  update(delta, head, houses) {
    this.breath -= delta;
    const gap = (h) => Math.hypot(head.x - clamp(head.x, h.x * CELL, (h.x + h.w) * CELL), head.z - clamp(head.z, h.y * CELL, (h.y + h.h) * CELL));
    const house = houses.reduce((a, b) => (!a || gap(b) < gap(a) ? b : a), null);
    const out = house ? gap(house) : Infinity;
    if (out > FAR) { this.root.visible = false; this.house = null; return; }
    if (!this.lairs.has(house)) this.lairs.set(house, doorway(this.bane, house));
    const at = this.lairs.get(house);
    if (!at) { this.root.visible = false; return; }
    const { x, z } = at;
    if (this.house !== house) Object.assign(this, { house, up: 0, fled: false, turn: Math.atan2(-at.out[0], -at.out[1]) });
    // Den kommer ikke tilbake før du har gått et stykke unna.
    if (out < GONE && !this.fled) { this.fled = true; this.sound?.from('knirk', [x, 2.6, z], { level: 1.5, rate: 1.3, reach: 5 }); }
    else if (out > FAR * 0.5) { this.fled = false; this.up = 0; }
    if (this.fled) this.up = Math.min(1, this.up + delta / LEAP);
    const you = Math.atan2(head.x - x, head.z - z);
    if (out < TURNS) this.turn += wrap(you - this.turn) * (1 - Math.exp(-delta * 1.8));
    if ((this.breath <= 0 || (out < TURNS && this.breath > CLOSE)) && out < HEARD && !this.fled) {
      const close = out < TURNS;
      this.breath = close ? CLOSE : mix(...BREATH, Math.random());
      this.sound?.from('pust', [x, 1.5, z], { level: close ? 1.9 : 1.1, rate: close ? 0.6 : 0.75, reach: close ? 6 : 4 });
    }
    this.root.visible = this.up < 1;
    if (!this.root.visible) return;
    this.root.position.set(x, this.bane.groundAt(x, z) + 3 * this.up ** 2, z);
    this.root.rotation.y = this.turn;
    this.figure.play('Stå', { speed: 0.5 });
    this.figure.update(delta, head);
    this.figure.uniforms.uHazeMix.value *= 0.25;
  }

  dispose() {
    this.figure.dispose();
    this.root.removeFromParent();
  }
}
