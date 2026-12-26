// Veggen ved siden av speilet i lobbyen, der du velger hvilken ape du er. Trykk på et ansikt, og se deg i speilet.
import * as THREE from 'three';
import { APES, chooseApe, chosenApe } from '../monstre/valgt.js';
import { Buttons } from './knapper.js';
import * as look from './flater.js';
import { ON, blank, write } from './teknikk.js';

const [COLUMNS, ROWS] = [2, 4];
const GAP = 0.27;              // meter mellom midten av bildene
const FACE = 0.225;            // så store er de
const LOW = 0.39;              // høyden på den nederste raden. Øynene er 75 cm over gulvet
const [WIDE, HIGH] = [0.62, 1.32];
const MIDDLE = 0.86;           // høyden midt på tavla
const DOTS = 400;              // punkter per meter
const NEAR = 1.7;              // så nær må du stå for å velge
const LIGHT = [0.42, 0.44, 0.42];

export class ApeWall {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(game, parent) {
    this.game = game;
    this.root = parent;
    this.spot = new THREE.Vector3();
    const metal = new THREE.Mesh(new THREE.BoxGeometry(WIDE + 0.08, HIGH + 0.08, 0.05), look.prop('#2b3134', { light: LIGHT, shine: 0.6 }));
    metal.position.set(0, MIDDLE, 0.135);
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(WIDE * DOTS), height: Math.round(HIGH * DOTS) });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map }));
    screen.position.set(0, MIDDLE, 0.162);
    parent.add(metal, screen);

    // Alle ansiktene ligger i ett bilde, fire bortover og to nedover.
    this.faces = new THREE.TextureLoader().load(new URL('../monstre/figurer/aper.webp', import.meta.url).href);
    this.faces.colorSpace = THREE.SRGBColorSpace;
    this.faces.anisotropy = 4;
    const list = APES.map((_, i) => {
      const shape = new THREE.BoxGeometry(FACE, FACE, 0.024);
      const { uv } = shape.attributes;
      for (let k = 0; k < uv.count; k++) {
        const front = k >= 16 && k < 20; // kantene får bare bakgrunnsfargen, fra hjørnet av bildet
        const [u, v] = front ? [uv.getX(k), uv.getY(k)] : [0, 1];
        uv.setXY(k, ((i % 4) + 0.01 + 0.98 * u) / 4, (1 - Math.floor(i / 4) + 0.01 + 0.98 * v) / 2);
      }
      const material = new THREE.MeshBasicMaterial({ map: this.faces });
      const mesh = new THREE.Mesh(shape, material);
      const place = new THREE.Vector3(...this.placeOf(i), 0.186);
      mesh.position.copy(place);
      parent.add(mesh);
      return { mesh, material, place, down: 0, wall: true };
    });
    this.buttons = new Buttons(game, list);
    this.draw();
  }

  placeOf(i) { return [((i % COLUMNS) - (COLUMNS - 1) / 2) * GAP, LOW + (ROWS - 1 - Math.floor(i / COLUMNS)) * GAP]; }

  update(delta) {
    const { game, buttons } = this;
    this.root.getWorldPosition(this.spot);
    const near = Math.hypot(game.head.x - this.spot.x, game.head.z - this.spot.z) < NEAR;
    const i = near ? buttons.read() : -1;
    if (!near) buttons.clicked = false;
    if (i >= 0) this.choose(i);
    buttons.spring(delta);
  }

  choose(i) {
    const { game } = this;
    this.buttons.list[i].down = 1;
    game.sound.once('knapp');
    chooseApe(APES[i]);
    this.draw();
    this.onChoose?.();
    game.changeApe?.().then((changed) => { if (changed) game.sound?.once('sjimp-glad'); }).catch(() => game.say('Try again.', 3));
  }

  // Den du er, har en lys ramme rundt seg. De andre er litt mørkere.
  draw() {
    const { pen, map } = this;
    const { width: w, height: h } = map.image;
    blank(pen, w, h);
    write(pen, 'YOUR CHIMP', w / 2, 40, 34, ON, { align: 'center', weight: 800 });
    APES.forEach((name, i) => {
      const mine = name === chosenApe();
      const [x, y] = this.placeOf(i);
      const size = (FACE + (mine ? 0.034 : 0.008)) * DOTS;
      pen.fillStyle = mine ? ON : '#1d3f2e';
      pen.fillRect(w / 2 + x * DOTS - size / 2, h / 2 - (y - MIDDLE) * DOTS - size / 2, size, size);
      this.buttons.list[i].material.color.setScalar(mine ? 0.95 : 0.6);
    });
    map.needsUpdate = true;
  }

  dispose() {
    this.buttons.dispose();
    this.map.dispose();
    this.faces.dispose();
  }
}
