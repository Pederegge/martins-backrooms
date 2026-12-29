// Inngangen til Build to survive, ved kanten av byggeplassen: en liten borg med pigger, en halmfigur å øve på og et skilt.
// Er modusen åpen, går man rett inn herfra. Ellers står det hva som åpner den, og det er å bygge en trehytte like ved.
import * as THREE from 'three';
import { BUILDING } from './bygging.js';
import { sign } from './skilt.js';
import { isOpen } from './laaser.js';
import { pole } from './villbygg.js';
import { FORT, ground } from './villmark.js';

const KEY = 'overlev';
const NEAR = 2.6;            // så nær må du stå
const FACING = 0.35;         // og så rett på må du se
const EVERY = 0.5;           // sekunder mellom hver gang vi ser om den er åpnet
const [GOLD, CREAM] = ['#ffd257', '#fff1cf'];
const WOOD = [1.25, 0.95, 0.62];
const STRAW = [2.7, 2, 0.8];

const [c, s] = [Math.cos(FORT.turn), Math.sin(FORT.turn)];
const place = (u, v, w) => { const [x, z] = [FORT.x + u * c + w * s, FORT.z - u * s + w * c]; return [x, ground.at(x, z) + v, z]; }; // u er til siden, v opp og w framover

// Legger borgen i haugene resten av jungelen tegnes med.
export function fort(wood, bark) {
  for (const u of [-1.05, 1.05]) pole(bark, place(u, -0.2, 0), place(u, 2.15, 0), 0.09, WOOD, 9);
  // Spisse stokker på hver side, litt ulike i høyden.
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
    const [u, w, high] = [side * (1.38 + i * 0.27), -0.16 * i, 1.15 + 0.16 * ((i * 3) % 4)];
    pole(bark, place(u, -0.2, w), place(u, high, w), 0.13, WOOD, 8);
    bark.tube(place(u, high, w), place(u, high + 0.34, w), 0.11, [2.1, 1.7, 1.1], 8, 0.008);
  }
  // Piggene foran, på skrå ut mot stien.
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) bark.tube(place(side * (1.5 + i * 0.4), 0.02, 0.3), place(side * (1.55 + i * 0.4), 0.62, 0.95), 0.06, WOOD, 7, 0.006);
  // Halmfiguren de øver på: en stolpe, armer på tvers, kropp og hode, og et mål på magen.
  const [u, w] = [-3.3, 0.9];
  pole(bark, place(u, -0.1, w), place(u, 1.5, w), 0.05, WOOD, 7);
  bark.tube(place(u - 0.55, 1.08, w), place(u + 0.55, 1.12, w), 0.045, WOOD, 7);
  wood.tube(place(u, 0.55, w), place(u, 1.22, w), 0.21, STRAW, 12, 0.25);
  wood.add(new THREE.SphereGeometry(0.2, 12, 9), new THREE.Matrix4().makeTranslation(...place(u, 1.45, w)), STRAW, 0.3);
  for (const k of [-1, 1]) wood.tube(place(u + k * 0.24, 1.09, w), place(u + k * 0.6, 1.11, w), 0.1, STRAW, 8, 0.05);
  for (const [r, out, tint] of [[0.17, 0.215, [3.2, 0.6, 0.4]], [0.11, 0.235, [3.1, 2.8, 2.3]], [0.05, 0.255, [3.2, 0.6, 0.4]]]) wood.tube(place(u, 0.92, w + out - 0.02), place(u, 0.92, w + out), r, tint, 14);
  // To stokker klare til å rulles.
  for (const [k, y] of [[0, 0.17], [0.36, 0.17], [0.18, 0.46]]) bark.tube(place(2.5, y, 0.75 + k), place(3.9, y, 0.75 + k), 0.17, WOOD, 10);
}

export class Fort {
  constructor(chapter) {
    Object.assign(this, { chapter, game: chapter.game, wait: 0, open: null });
    const make = (small) => {
      const root = new THREE.Group();
      const [big, low] = [sign(['BUILD TO', 'SURVIVE'], { wide: 1.9, high: 0.78, ink: GOLD }), sign(small, { wide: 1.9, high: 0.34, ink: CREAM })];
      big.position.y = 1.76;
      low.position.y = 1.16;
      root.add(big, low);
      root.position.set(...place(0, 0, 0.1));
      root.rotation.y = FORT.turn;
      chapter.group.add(root);
      return root;
    };
    this.boards = [make([BUILDING ? 'Build a treehouse to open' : 'Opens when you play more']), make(['Press A to play']), make(['Press F to play'])]; // den siste er på skjerm
    this.look();
  }

  look() {
    this.open = isOpen(KEY);
    const shown = !this.open ? 0 : this.game.inVR ? 1 : 2;
    this.boards.forEach((b, i) => { b.visible = i === shown; });
  }

  get near() {
    const { game: { head, forward } } = this;
    const [x, z] = [FORT.x - head.x, FORT.z - head.z];
    const far = Math.hypot(x, z);
    return far < NEAR && (x * forward.x + z * forward.z) / Math.max(far, 0.01) > FACING;
  }

  // Svarer ja hvis du sto ved skiltet.
  press() {
    const { game } = this;
    if (game.trip || !this.near) return false;
    if (!this.open) return false; // da er A til å bygge med, og det er nettopp det som skal til
    game.startTrip('kart', game.together.convoy.start(KEY, { type: 'portal', x: Math.floor(FORT.x / 2), y: Math.floor(FORT.z / 2), turn: 0, colour: 'gronn' }));
    return true;
  }

  update(delta) {
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = EVERY;
    this.look();
  }

  dispose() { for (const b of this.boards) { b.removeFromParent(); for (const m of b.children) { m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); } } }
}
