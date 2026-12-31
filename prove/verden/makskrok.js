// Kurven til Max og skiltet ved siden av, ved siden av butikken. Her låser du ham opp for poeng, og her venter han når han ikke er med.
// Når han er din, følger han deg rundt i lobbyen og henter lekene du kaster. Hva han ellers gjør, står i max.js.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { paint } from './formfarge.js';
import { roomPaint } from './hatter.js';
import { Buttons } from './knapper.js';
import { Max, hasMax } from './max.js';
import { buy, owns, points, putOn, stamp } from './oppgaver.js';
import { ICE as ON, PALE, SOFT as DIM, SUN as GOLD, backdrop, headline, write } from './tavlestil.js';
import { CLOTH, FOOD, WOOD, block } from './stoffer.js';
import { goodOf } from './varer.js';
import { gap } from './smaatt.js';

const BED = { x: 0.12, z: 0.62, r: 0.36, high: 0.055 }; // kurven, målt langs veggen og ut fra den
const SIGN = { x: -0.62, z: 0.42, wide: 0.42, high: 0.3, low: 0.44 };
const DOTS = 700;            // punkter per meter
const [NEAR, SEEN] = [1.6, 7]; // så nær må du stå for å trykke, og så nær for at han merker deg
const FETCH = 14;            // sekunder han prøver å hente en leke før han gir opp

const V = (...a) => new THREE.Vector3(...a);

function furniture() {
  // Kanten på kurven er en tykk pølse som er sydd i ti deler.
  const roll = new THREE.TorusGeometry(BED.r, 0.075, 16, 100).rotateX(Math.PI / 2);
  const at = roll.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const a = Math.atan2(at.getZ(i), at.getX(i));
    const full = 0.8 + 0.26 * Math.abs(Math.sin(a * 5)) ** 0.5;
    const [cx, cz] = [Math.cos(a) * BED.r, Math.sin(a) * BED.r];
    at.setXYZ(i, cx + (at.getX(i) - cx) * full, at.getY(i) * full, cz + (at.getZ(i) - cz) * full);
  }
  roll.computeVertexNormals();
  const pad = new THREE.SphereGeometry(BED.r * 0.95, 36, 12, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.14, 1);
  const parts = [
    paint(roll.scale(1.12, 1, 0.92).translate(BED.x, 0.07, BED.z), '#b8322c', 0.08, CLOTH),
    paint(pad.scale(1.12, 1, 0.92).translate(BED.x, 0.025, BED.z), '#e9d9b8', 0.08, CLOTH),
    paint(new THREE.CylinderGeometry(BED.r, BED.r, 0.05, 40).scale(1.12, 1, 0.92).translate(BED.x, 0.03, BED.z), '#e9d9b8', 0.08, CLOTH),
    paint(new THREE.CylinderGeometry(0.016, 0.02, SIGN.low + 0.02, 10).translate(SIGN.x, SIGN.low / 2, SIGN.z - 0.03), '#7a4a22', 0.05, WOOD),
    paint(new THREE.CylinderGeometry(0.1, 0.11, 0.025, 24).translate(SIGN.x, 0.013, SIGN.z - 0.03), '#7a4a22', 0.05, WOOD),
    paint(block(SIGN.wide + 0.05, SIGN.high + 0.05, 0.03, 0.007).translate(SIGN.x, SIGN.low + SIGN.high / 2, SIGN.z - 0.018), '#7a4a22', 0.05, WOOD),
  ];
  // Et bein ligger på kanten av kurven.
  const bone = [new THREE.CylinderGeometry(0.014, 0.014, 0.12, 10).rotateZ(Math.PI / 2)];
  for (const [s, k] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) bone.push(new THREE.SphereGeometry(0.02, 12, 8).translate(s * 0.062, 0, k * 0.014));
  for (const g of bone) parts.push(paint(g.rotateY(0.5).translate(BED.x + 0.44, 0.02, BED.z + 0.24), '#f3ead2', 0.03, FOOD));
  return new THREE.Mesh(mergeGeometries(parts), roomPaint());
}

function paw(pen, x, y, r, colour) {
  pen.fillStyle = colour;
  for (const [dx, dy, w, h] of [[0, 0.35, 0.62, 0.5], [-0.72, -0.2, 0.23, 0.31], [-0.27, -0.62, 0.24, 0.34], [0.27, -0.62, 0.24, 0.34], [0.72, -0.2, 0.23, 0.31]]) {
    pen.beginPath();
    pen.ellipse(x + dx * r, y + dy * r, w * r, h * r, 0, 0, 7);
    pen.fill();
  }
}

export class MaxCorner {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(lobby, parent) {
    const { game } = lobby;
    Object.assign(this, { lobby, game, root: parent, drawn: '', time: 0, greeted: false });
    parent.updateWorldMatrix(true, false);
    parent.add(furniture());
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(SIGN.wide * DOTS), height: Math.round(SIGN.high * DOTS) });
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.pen = canvas.getContext('2d');
    const board = new THREE.Mesh(new THREE.PlaneGeometry(SIGN.wide, SIGN.high), new THREE.MeshBasicMaterial({ map: this.map }));
    board.position.set(SIGN.x, SIGN.low + SIGN.high / 2, SIGN.z);
    parent.add(board);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.03, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: ON }));
    const place = V(SIGN.x + SIGN.wide / 2 - 0.075, SIGN.low + 0.075, SIGN.z + 0.014);
    knob.position.copy(place);
    parent.add(knob);
    this.act = new Buttons(game, [{ mesh: knob, material: knob.material, place, half: [SIGN.wide / 2 - 0.02, 0.055], mid: [0.075 - SIGN.wide / 2, 0], down: 0, wall: true }], 0.08, false);
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.bed = parent.localToWorld(V(BED.x, 0, BED.z));
    const out = V(0, 0, 1).transformDirection(parent.matrixWorld);
    this.out = Math.atan2(out.x, out.z);
    this.draw();
    this.load().catch((error) => { console.error(error); });
  }

  async load() {
    const { place } = this.lobby.pals;
    const inBed = (x, z) => gap({ x, z }, this.bed) < BED.r * 0.85;
    // Kurven er litt høyere enn gulvet.
    const max = await Max.make(this.game, this.group, { ...place, ground: (x, z) => (inBed(x, z) ? BED.high : 0), free: (x, z) => inBed(x, z) || place.free(x, z) }, { x: this.bed.x, z: this.bed.z, heading: this.out });
    if (this.gone) { max.dispose(); return; }
    this.max = max;
    this.home = true;
  }

  update(delta) {
    const { game, max } = this;
    this.time += delta;
    this.group.visible = this.lobby.group.visible;
    const eye = this.root.worldToLocal(game.head.clone());
    const near = eye.z > 0 && Math.hypot(eye.x - SIGN.x, eye.z - SIGN.z) < NEAR;
    if (near) { if (this.act.read() >= 0) this.press(); } else this.act.clicked = false;
    this.act.spring(delta);
    const afford = !owns('max') && points() >= goodOf('max').price;
    this.act.list[0].material.color.set(afford ? GOLD : ON).multiplyScalar(Math.min(1, (afford ? 0.85 + 0.15 * Math.sin(this.time * 4) : owns('max') ? 0.6 : 0.2) + this.act.list[0].down));
    const now = `${stamp()} ${hasMax()}`;
    if (now !== this.drawn) { this.drawn = now; this.draw(); }
    if (max) this.live(delta, max);
  }

  press() {
    const { game, max } = this;
    this.act.list[0].down = 1;
    game.sound.once('knapp');
    const { price, name } = goodOf('max');
    if (owns('max')) { putOn('max', !hasMax()); max?.call(); return; }
    if (!buy('max')) {
      game.flat?.('klikk', 0.5);
      game.say(`You need ${price - points()} more points.\nTry a challenge!`, 4);
      return;
    }
    game.sound.once('jubel');
    game.shudder?.(0.7, 220);
    game.say(`${name} is your friend!\nHe fights with you.`, 5);
    if (max && game.sparks) for (const y of [0.3, 0.6]) game.spark(V(max.x, y, max.z), 16);
    max?.cheer();
  }

  live(delta, max) {
    const { game, lobby } = this;
    const { head } = game;
    if (hasMax() && lobby.where() === 'lobby') {
      this.home = false;
      if (!this.bring(delta, max)) max.follow(delta);
      return;
    }
    this.letGo(max);
    // Han hører til i kurven.
    if (!this.home) {
      if (max.go(delta, this.bed, 2.2, 0.12)) this.home = true;
      max.show(delta, { happy: 0.4 });
      return;
    }
    max.pace = 0;
    const far = gap(head, max);
    if (max.patted(delta)) { max.mood = Math.min(1, max.mood + delta * 2); max.show(delta, { pose: 'sit', closed: max.petted > 0.4, tilt: 0.2 * Math.sin(max.time * 1.4) }); return; }
    const seen = lobby.where() === 'lobby' && far < SEEN;
    max.mood += ((far < 2.6 ? 1 : seen ? 0.5 : 0.1) - max.mood) * Math.min(1, delta);
    if (far < 2.6 && !this.greeted) { this.greeted = true; max.call(); }
    if (far > SEEN) this.greeted = false;
    const turn = Math.atan2(Math.sin(this.out - max.heading), Math.cos(this.out - max.heading));
    max.heading += turn * Math.min(1, delta * 2);
    max.show(delta, { pose: far < 2.6 ? 'sit' : 'lie', look: seen ? head : null, closed: !seen && Math.sin(max.time * 0.2) > -0.5, tilt: far < 2.6 ? 0.3 * Math.max(0, Math.sin(max.time * 0.8)) : 0 });
  }

  // Kaster du en leke, løper han etter den og kommer tilbake med den. Svarer ja mens han holder på.
  bring(delta, max) {
    const { game, lobby } = this;
    const { toys, pals } = lobby;
    const mine = toys.held.max;
    if (!this.toy) {
      const t = toys.toys.find((o) => o.by === 'you' && !toys.holder(o) && o.speed.length() > 1.2);
      if (!t) return false;
      Object.assign(this, { toy: t, tries: 0 });
      max.call();
    }
    const { toy } = this;
    this.tries += delta;
    if (this.tries > FETCH || (!mine && (toys.holder(toy) || toys.crated(toy)))) { this.letGo(max); return false; } // noen kom først
    if (!mine) {
      const at = pals.outside(toy.at);
      const there = max.go(delta, at, 3.6, 0.34);
      max.show(delta, { look: at, happy: 0.9, sniff: there ? 0.7 : 0 });
      if (there && toy.speed.length() < 1.5 && at.y < 0.5) { toys.lend('max', toy); max.say('max-bitt', 0.3, 1.2); }
      return true;
    }
    const there = max.go(delta, game.head, 2.8, 1.05);
    max.show(delta, { look: there ? game.head : null, happy: 1 });
    toy.at.copy(pals.inside(max.mouth.add(V(0, -0.03, 0))));
    if (!there) return true;
    // Han legger den foran deg og venter på at du kaster igjen.
    const way = pals.inside(game.head).sub(toy.at).setY(0).normalize().multiplyScalar(0.5);
    this.letGo(max, way);
    max.trick = { name: 'bow', time: 0 };
    return true;
  }

  letGo(max, speed = null) {
    if (this.lobby.toys.held.max) this.lobby.toys.drop('max', speed);
    this.toy = null;
  }

  draw() {
    const { pen, map } = this;
    const { width: w, height: h } = map.image;
    const { price } = goodOf('max');
    const mine = owns('max');
    backdrop(pen, w, h, GOLD);
    headline(pen, 'MAX', 22, 52, 80, GOLD, { align: 'left' });
    paw(pen, w - 52, 52, 30, GOLD);
    write(pen, mine ? 'YOUR FRIEND' : 'A FRIEND', 26, 106, 29, PALE, { weight: 700 });
    if (mine) write(pen, hasMax() ? 'STAY' : 'COME', 24, h - 52, 46, ON, { weight: 800 });
    else {
      write(pen, String(price), 24, h - 52, 58, points() >= price ? GOLD : '#a07c46', { weight: 800 });
      write(pen, 'BUY', w - 98, h - 52, 34, points() >= price ? ON : DIM, { align: 'right', weight: 800 });
    }
    map.needsUpdate = true;
  }

  dispose() {
    this.gone = true;
    this.max?.dispose();
    this.act.dispose();
    this.map.dispose();
    this.group.removeFromParent();
  }
}
