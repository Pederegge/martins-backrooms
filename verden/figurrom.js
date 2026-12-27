// Veggen ved siden av speilet i lobbyen, der du velger hvilken ape du er. Trykk på et ansikt, og se deg i speilet.
// Til høyre er vennene dine, og dem kan du være i modusene.
import * as THREE from 'three';
import { APES, PALS, chooseApe, choosePal, chosenPal, homeApe } from '../monstre/valgt.js';
import { Buttons } from './knapper.js';
import * as look from './flater.js';
import { ON, blank, write } from './teknikk.js';

const [COLUMNS, ROWS] = [2, 4];
const GAP = 0.24;              // meter mellom midten av bildene
const FACE = 0.2;             // så store er de
const LOW = 0.42;              // høyden på den nederste raden. Øynene er 75 cm over gulvet
const [WIDE, HIGH] = [0.79, 1.32];
const ASIDE = 0.03;            // så mye lenger til høyre enn midten av plassen den henger
const PAL_X = 0.265;           // midten av rekka med venner
const GAMES = '#8fdcff';
const NAMES = { kiki: 'Kiki', bo: 'Bo', pip: 'Pip' };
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
    metal.position.set(ASIDE, MIDDLE, 0.135);
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(WIDE * DOTS), height: Math.round(HIGH * DOTS) });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map }));
    screen.position.set(ASIDE, MIDDLE, 0.162);
    parent.add(metal, screen);

    // Ansiktene ligger i to bilder: apene fire bortover og to nedover, og vennene på rad.
    const picture = (name) => {
      const map = new THREE.TextureLoader().load(new URL(`../monstre/figurer/${name}.webp`, import.meta.url).href);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      return map;
    };
    const [apes, pals] = this.faces = [picture('aper'), picture('venneaper')];
    const list = [...APES, ...PALS].map((_, i) => {
      const [map, k0, across, down] = i < APES.length ? [apes, i, 4, 2] : [pals, i - APES.length, 3, 1];
      const shape = new THREE.BoxGeometry(FACE, FACE, 0.024);
      const { uv } = shape.attributes;
      for (let k = 0; k < uv.count; k++) {
        const front = k >= 16 && k < 20; // kantene får bare bakgrunnsfargen, fra hjørnet av bildet
        const [u, v] = front ? [uv.getX(k), uv.getY(k)] : [0, 1];
        uv.setXY(k, ((k0 % across) + 0.01 + 0.98 * u) / across, (down - 1 - Math.floor(k0 / across) + 0.01 + 0.98 * v) / down);
      }
      const material = new THREE.MeshBasicMaterial({ map });
      const mesh = new THREE.Mesh(shape, material);
      const place = new THREE.Vector3(...this.placeOf(i), 0.186);
      mesh.position.copy(place);
      parent.add(mesh);
      return { mesh, material, place, down: 0, wall: true };
    });
    this.buttons = new Buttons(game, list);
    this.draw();
  }

  placeOf(i) {
    if (i >= APES.length) return [PAL_X + ASIDE, LOW + (ROWS - 1 - (i - APES.length)) * GAP];
    return [((i % COLUMNS) - (COLUMNS - 1) / 2) * GAP - 0.13 + ASIDE, LOW + (ROWS - 1 - Math.floor(i / COLUMNS)) * GAP];
  }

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
    if (i >= APES.length) {
      // Trykker du på den du er, er du deg selv igjen.
      const name = PALS[i - APES.length];
      const off = chosenPal() === name;
      choosePal(off ? null : name);
      this.draw();
      game.sound.once('sjimp-glad');
      const text = off ? 'Just you again.' : `You are ${NAMES[name]}\nin the games!`;
      if (game.mate) game.mate.must = text;
      game.say(text, 3);
      return;
    }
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
    const across = (x) => w / 2 + (x - ASIDE) * DOTS;
    write(pen, 'YOUR APE', across(ASIDE - 0.13), 40, 34, ON, { align: 'center', weight: 800 });
    write(pen, 'IN GAMES', across(PAL_X + ASIDE), 40, 26, GAMES, { align: 'center', weight: 800 });
    this.buttons.list.forEach((button, i) => {
      const friend = i >= APES.length;
      const mine = friend ? PALS[i - APES.length] === chosenPal() : APES[i] === homeApe();
      const [x, y] = this.placeOf(i);
      const size = (FACE + (mine ? 0.03 : 0.008)) * DOTS;
      pen.fillStyle = mine ? (friend ? GAMES : ON) : '#1d3f2e';
      pen.fillRect(across(x) - size / 2, h / 2 - (y - MIDDLE) * DOTS - size / 2, size, size);
      button.material.color.setScalar(mine ? 0.95 : 0.6);
    });
    map.needsUpdate = true;
  }

  dispose() {
    this.buttons.dispose();
    this.map.dispose();
    for (const map of this.faces) map.dispose();
  }
}
