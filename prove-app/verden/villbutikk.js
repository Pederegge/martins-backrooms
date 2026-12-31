// Inngangen til den store butikken i den store jungelen, se butikkrom.js. Den står ved leirbålet, der man før endret apen på en egen tavle: et treskilt mellom to stokker, tak av palmeblader, to lykter, og hatter på stokkene, så man ser hva det er.
// Skiltet heter CHANGE LOOKS, for butikken er i lobbyen (Peder 31.12). Man trykker på det. Alt man kan endre på apen, ligger i butikken.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { ShopRoom, roomy } from './butikkrom.js';
import { paint } from './formfarge.js';
import { FOOD, WOOD, block, madeOf } from './stoffer.js';
import { hatMesh, roomPaint } from './hatter.js';
import { Buttons } from './knapper.js';
import { lights, tinted } from './lysramme.js';
import { sheetOf } from './rombilder.js';
import { sign } from './skilt.js';
import { STORE, ground } from './villmark.js';

const [WIDE, HIGH, LOW] = [1.7, 0.92, 0.36];   // skiltet, og høyden på underkanten
const POST = WIDE / 2 + 0.16;
const TOP = LOW + HIGH + 0.52;
const [NEAR, SOON] = [2.3, 9];                 // så nær må du stå for å trykke, og så nær hentes bildene til butikken
const GOLD = '#ffd257';
const at = new THREE.Vector3();

export class ShopGate {
  static get open() { return roomy(); }

  constructor(game, parent, bane) {
    this.game = game;
    this.root = new THREE.Group();
    this.root.position.set(STORE.x, ground.at(STORE.x, STORE.z), STORE.z);
    this.root.rotation.y = STORE.turn;
    parent.add(this.root);
    this.board = sign(['CHANGE', 'LOOKS'], { wide: WIDE, high: HIGH, ink: GOLD });
    this.board.position.set(0, LOW + HIGH / 2, 0.06);
    this.wood = new THREE.Mesh(this.build(), roomPaint());
    const glass = [-1, 1].map((s) => tinted(new THREE.CylinderGeometry(0.062, 0.075, 0.15, 6).translate(s * (POST + 0.02), LOW + HIGH - 0.06, 0.2), '#ffcf6b'));
    this.lamps = lights(glass);
    this.root.add(this.wood, this.board, this.lamps);
    const [dx, dz, y] = [Math.cos(STORE.turn) * POST, -Math.sin(STORE.turn) * POST, this.root.position.y];
    bane.raise({ ax: STORE.x - dx, az: STORE.z - dz, bx: STORE.x + dx, bz: STORE.z + dz, lo: y - 1, hi: y + LOW + HIGH, leaf: true });
    const mesh = new THREE.Object3D();
    mesh.position.set(0, LOW + HIGH / 2, 0.1);
    this.root.add(mesh);
    this.root.updateWorldMatrix(true, true);
    this.buttons = new Buttons(game, [{ mesh, place: mesh.position.clone(), half: [WIDE / 2, HIGH / 2], down: 0, wall: true }], 0.1, false);
  }

  build() {
    const box = (w, h, d, x, y, z, c) => paint(block(w, h, d, 0.01).translate(x, y, z), c, 0.06, madeOf(c));
    const parts = [box(2 * POST + 0.5, 0.07, 0.07, 0, LOW + HIGH + 0.24, 0, '#a97842'), box(2 * POST, 0.06, 0.06, 0, LOW - 0.03, 0, '#7a4a24')];
    for (const s of [-1, 1]) {
      const x = s * POST;
      parts.push(paint(new THREE.CylinderGeometry(0.065, 0.085, TOP + 0.2, 10).translate(x, TOP / 2 - 0.1, 0), '#8a5a30', 0.08, WOOD));
      // Lykta henger på en knagg foran stokken.
      const [lx, ly] = [x + s * 0.02, LOW + HIGH - 0.06];
      parts.push(box(0.03, 0.03, 0.24, lx, ly + 0.17, 0.1, '#5a3a1e'));
      for (const y of [-0.085, 0.085]) parts.push(paint(new THREE.CylinderGeometry(0.04, 0.09, 0.03, 6).rotateX(y < 0 ? Math.PI : 0).translate(lx, ly + y, 0.2), '#3b2a1c', 0));
      for (let i = 0; i < 3; i++) { const a = (i * 2 * Math.PI) / 3 + 0.5; parts.push(box(0.012, 0.16, 0.012, lx + 0.075 * Math.sin(a), ly, 0.2 + 0.075 * Math.cos(a), '#3b2a1c')); }
      // En hatt på hver stokk.
      parts.push(hatMesh(s < 0 ? 'top' : 'wizard').geometry.clone().scale(0.23, 0.23, 0.23).rotateY(-s * 0.35).rotateZ(-s * 0.12).translate(x, TOP - 0.02, 0));
    }
    for (let i = 0; i < 13; i++) parts.push(paint(new THREE.ConeGeometry(0.13, 0.62, 5, 1).scale(1, 1, 0.12).rotateX(-0.95 + 0.12 * (i % 3)).rotateZ(0.16 * Math.sin(i * 2.4)).translate((i / 12 - 0.5) * (2 * POST - 0.2), LOW + HIGH + 0.23 - 0.02 * (i % 2), 0.2), i % 2 ? '#5c9a3a' : '#79b548', 0.12, FOOD));
    return mergeGeometries(parts.map((g) => {
      const flat = g.index ? g.toNonIndexed() : g;
      for (const k of Object.keys(flat.attributes)) if (!['position', 'normal', 'color'].includes(k)) flat.deleteAttribute(k);
      return flat;
    }));
  }

  enter() {
    const { game } = this;
    if (game.trip || game.quest.finale || game.travelling) return;
    game.sound.once('knapp');
    game.quest.finale = new ShopRoom(game);
  }

  update() {
    const { game } = this;
    const far = Math.hypot(STORE.x - game.head.x, STORE.z - game.head.z);
    if (far < SOON) sheetOf(() => {});
    if (far > NEAR || this.root.worldToLocal(at.copy(game.head)).z < 0) { this.buttons.far(); return; }
    if (this.buttons.read() >= 0) this.enter();
  }

  dispose() {
    this.root.removeFromParent();
    this.buttons.dispose?.();
    this.wood.geometry.dispose();
    this.lamps.geometry.dispose();
    this.board.geometry.dispose();
    this.board.material.map?.dispose();
    this.board.material.dispose();
  }
}
