// Butikken i lobbyen: en scene der apene står på rekke, hver med sin ting på. Du blar mellom dem, og den i midten står rett foran deg.
// Pulten foran sier hva det er og hva det koster. Tavla til høyre er hyllene, og viser hva mer som hører til det du ser på.
// Hva som selges, står i varer.js, og hva du har og eier, i oppgaver.js. Oppgavene som gir poeng, henger på poengtavla, se poengkort.js.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { chosenApe } from '../monstre/valgt.js';
import { Chimp, loadApes } from './ape.js';
import { paint } from './formfarge.js';
import { HandTrail } from './haandspor.js';
import { roomPaint } from './hatter.js';
import { Buttons } from './knapper.js';
import { buy, owns, points, priceOf, putOn, stamp, worn } from './oppgaver.js';
import { live, wear } from './pynt-paa.js';
import { DIM, ON, blank, write } from './teknikk.js';
import { GOODS, PACKS, goodOf, partsIn } from './varer.js';

const GOLD = '#ffc94d';
const DOTS = 640;                       // punkter per meter
export const WIDTH = 3.9;               // så mye av veggen butikken tar
export const STAGE = { x: -0.55, wide: 2.75, deep: 1.05, high: 0.22 };
const DESK = { x: STAGE.x, y: 0.36, z: 1.22, wide: 1.5, high: 0.3, tilt: -0.72 }; // pulten. y og z er midten av plata
const BOARD = { x: 1.42, low: 0.23, wide: 1.0, high: 1.32, out: 0.13 };
// Plassene på scenen: hvor langt til siden, hvor langt ut fra veggen, og hvor stor apen er. Den første er den i midten.
const SPOTS = [{ side: 0, out: 0.68, size: 1 }, { side: 0.66, out: 0.48, size: 0.8 }, { side: 1.12, out: 0.4, size: 0.66 }, { side: 1.4, out: 0.36, size: 0.01 }];
const SEEN_APES = 5;
const ROWS = [['suit', 'COSTUMES'], ['hat', 'HATS'], ['face', 'FACES'], ['hands', 'HANDS'], ['buddy', 'BUDDIES'], ['trail', 'TRAILS'], ['blade', 'SWORDS']];
const ONE = { suit: 'COSTUME', hat: 'HAT', trail: 'TRAIL', blade: 'SWORD', build: 'BUILDING' };
const SETS = ['suit', 'hat', 'trail', 'blade', 'build'];
const NEAR = 1.9;                       // så nær må du stå for å trykke
const SEEN = 6;                         // og så nær for at noe tegnes på nytt eller rører seg

const V = (...a) => new THREE.Vector3(...a);
const list = (slot) => GOODS.filter((g) => g.slot === slot).sort((a, b) => Boolean(a.level) - Boolean(b.level)); // gaven på det øverste nivået står sist
const canvasOf = (wide, high) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(wide * DOTS), height: Math.round(high * DOTS) });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return { pen: canvas.getContext('2d'), map };
};

// Scenen, baksiden, markisen, rammen rundt tavla og pulten er én form.
function furniture() {
  const parts = [];
  const add = (g, colour, soft = 0.05) => parts.push(paint(g, colour, soft));
  const box = (w, h, d, x, y, z, colour) => add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), colour);
  const { x, wide, deep, high } = STAGE;
  // Scenen er rund foran.
  const floor = new THREE.Shape();
  floor.moveTo(-wide / 2, 0);
  floor.lineTo(wide / 2, 0);
  floor.lineTo(wide / 2, -deep * 0.55);
  floor.quadraticCurveTo(wide / 2, -deep, 0, -deep);
  floor.quadraticCurveTo(-wide / 2, -deep, -wide / 2, -deep * 0.55);
  const lay = (h) => new THREE.ExtrudeGeometry(floor, { depth: h, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2);
  add(lay(high - 0.03).translate(x, 0, 0), '#7a4a22');
  add(lay(0.03).scale(1.02, 1, 1.02).translate(x, high - 0.03, 0), '#ffc02e', 0);
  add(lay(0.004).scale(0.97, 1, 0.96).translate(x, high, 0), '#2d5a44');
  box(wide, 1.56, 0.05, x, high + 0.78, 0.13, '#1d4636');
  for (const s of [-1, 1]) box(0.07, 1.72, 0.1, x + s * (wide / 2 + 0.03), 0.86, 0.07, '#7a4a22');
  // Markisen.
  const n = 13;
  const [from, w] = [x - wide / 2 - 0.08, (wide + 0.16) / n];
  const [back, front, out] = [1.84, 1.72, 0.42];
  for (let i = 0; i < n; i++) {
    const colour = i % 2 ? '#f6ead2' : '#d8352f';
    const at = from + (i + 0.5) * w;
    add(new THREE.BoxGeometry(w, 0.012, Math.hypot(out, back - front)).rotateX(Math.atan2(back - front, out)).translate(at, (back + front) / 2, out / 2 + 0.03), colour);
    const flap = new THREE.Shape();
    flap.moveTo(-w / 2, 0);
    flap.lineTo(-w / 2, -0.03);
    flap.absarc(0, -0.03, w / 2, Math.PI, 0, false);
    flap.lineTo(w / 2, 0);
    add(new THREE.ExtrudeGeometry(flap, { depth: 0.008, bevelEnabled: false, curveSegments: 10 }).translate(at, front, out + 0.024), colour);
  }
  box(BOARD.wide + 0.07, BOARD.high + 0.07, 0.05, BOARD.x, BOARD.low + BOARD.high / 2, BOARD.out - 0.027, '#7a4a22');
  // Pulten står på to bein.
  add(new THREE.BoxGeometry(DESK.wide + 0.06, DESK.high + 0.06, 0.035).translate(0, 0, -0.021).rotateX(DESK.tilt).translate(DESK.x, DESK.y, DESK.z), '#7a4a22');
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.03, 0.04, DESK.y - 0.03, 14).translate(DESK.x + s * 0.55, (DESK.y - 0.03) / 2, DESK.z - 0.03), '#c9b28a');
  return new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), roomPaint());
}

export class Shop {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(game, parent) {
    Object.assign(this, { game, root: parent, row: 'suit', at: {}, drawn: '', party: 0, spin: 0, turn: 0, beat: 0, extra: null, dolls: [] });
    for (const [slot] of ROWS) this.at[slot] = this.start(slot);
    parent.updateWorldMatrix(true, false);
    parent.add(furniture());
    this.desk = new THREE.Group();
    this.desk.position.set(DESK.x, DESK.y, DESK.z);
    this.desk.rotation.x = DESK.tilt;
    parent.add(this.desk);
    this.plate = this.face(this.desk, DESK.wide, DESK.high, V(0, 0, 0));
    this.board = this.face(parent, BOARD.wide, BOARD.high, V(BOARD.x, BOARD.low + BOARD.high / 2, BOARD.out));
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.034, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: ON }));
    const place = V(0.42, 0, 0.017);
    knob.position.copy(place);
    this.desk.add(knob);
    this.act = { kind: 'act', mesh: knob, material: knob.material, place, half: [0.13, 0.1], mid: [-0.07, 0], down: 0, wall: true };
    // Alt er i én liste, så den nærmeste får trykket. Resten av knappene er usynlige og ligger foran det som er tegnet.
    this.buttons = new Buttons(game, [this.act,
      ...[-1, 1].map((step) => this.spot(this.desk, 'step', step, [step * 0.645, 0, 0.02], [0.085, 0.13])),
      ...ROWS.map((_, i) => this.spot(parent, 'row', i, [...this.rowAt(i), BOARD.out + 0.02], [0.232, 0.052])),
      ...SETS.map((_, i) => this.spot(parent, 'set', i, [...this.setAt(i), BOARD.out + 0.02], [0.232, 0.05])),
      this.spot(parent, 'set', SETS.length, [...this.setAt(SETS.length), BOARD.out + 0.02], [0.232, 0.05]),
    ], 0.1, false);
    // Byggedelene kan ikke tas på. De vises på et skilt der den midterste apen ellers står.
    this.card = this.face(parent, 0.92, 0.92, V(STAGE.x, STAGE.high + 0.5, 0.62));
    this.card.mesh.visible = false;
    this.pictures = new Image();
    this.pictures.onload = () => { this.drawn = ''; };
    this.pictures.src = new URL('./bilder/pakker.webp', import.meta.url).href;
    this.draw();
    this.people = new THREE.Group();
    game.world.group.add(this.people);
    this.trail = new HandTrail(this.people);
    this.dress().catch((error) => console.error(error));
  }

  // Det du har på, eller det dyreste du har råd til. Ellers den første.
  start(slot) {
    const goods = list(slot);
    const on = goods.findIndex((g) => worn()[slot] === g.id);
    if (on >= 0) return on;
    const can = goods.map((g, i) => [g.price && !owns(g.id) && g.price <= points() ? g.price : 0, i]).sort((a, b) => b[0] - a[0])[0];
    return can?.[0] ? can[1] : Math.min(2, goods.length - 1);
  }

  face(parent, wide, high, place) {
    const d = canvasOf(wide, high);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshBasicMaterial({ map: d.map }));
    mesh.position.copy(place);
    parent.add(mesh);
    return { ...d, mesh };
  }

  // half er halve bredden og høyden på det som er tegnet.
  spot(parent, kind, i, place, half) {
    const mesh = new THREE.Object3D();
    mesh.position.set(...place);
    parent.add(mesh);
    return { kind, i, mesh, place: mesh.position.clone(), half, down: 0, wall: true };
  }

  // Hyllene i to rader øverst på tavla, og det som hører sammen, i to rader nederst.
  rowAt(i) { return [BOARD.x + (i % 2 ? 0.242 : -0.242), BOARD.low + BOARD.high - 0.23 - Math.floor(i / 2) * 0.115]; }
  setAt(i) { return [BOARD.x + (i % 2 ? 0.242 : -0.242), BOARD.low + 0.325 - Math.floor(i / 2) * 0.112]; }

  // Pulten, når du står ved den. Teksten i spillet stiller seg et annet sted, se plass.js.
  get sight() { return this.close ? [this.desk.getWorldPosition(new THREE.Vector3()), DESK.wide / 2, 0.16] : null; }

  get goods() { return list(this.row); }
  // Det du ser på: apen i midten, eller noe som ikke kan tas på, som byggedelene og hele pakken.
  get pick() { return this.extra ?? this.goods[this.at[this.row]]; }
  // Pakken det hører til, om noen.
  get pack() { const { pick } = this; return pick.slot === 'pack' ? pick : pick.pack ? goodOf(pick.pack) : null; }

  // Apene på scenen er den samme som du har valgt å være.
  async dress() {
    const ape = this.ape = chosenApe();
    const file = await loadApes(ape);
    if (this.gone || this.ape !== ape) return;
    for (const d of this.dolls) d.ape.dispose();
    const out = V(0, 0, 1).transformDirection(this.root.matrixWorld);
    this.facing = Math.atan2(out.x, out.z);
    this.dolls = Array.from({ length: SEEN_APES }, () => {
      const doll = new Chimp(file, this.game.world.light, this.people, { x: 0, z: 0, heading: this.facing, legs: true, whole: true });
      return { ape: doll, i: null, along: 0, wore: null };
    });
    this.fill(true);
    this.game.cold = true;
  }

  // Deler ut tingene på apene. De som er synlige fra før, beholder sin og glir til den nye plassen.
  fill(jump = false) {
    const { goods, dolls } = this;
    const mid = this.at[this.row];
    const wanted = goods.map((_, i) => i).filter((i) => Math.abs(i - mid) <= 2);
    if (jump) for (const d of dolls) d.i = null;
    for (const d of dolls) if (d.i !== null && !wanted.includes(d.i)) d.i = null;
    for (const i of wanted) {
      if (dolls.some((d) => d.i === i)) continue;
      const d = dolls.find((o) => o.i === null);
      if (!d) break;
      d.i = i;
      d.along = jump ? i - mid : Math.sign(i - mid) * 3;
    }
    for (const d of dolls) {
      d.ape.root.visible = d.i !== null;
      const good = goods[d.i];
      if (!good || d.wore === good.id) continue;
      d.wore = good.id;
      wear(d.ape, { [good.slot]: good.id }, { head: true, armed: true });
      this.game.cold = true;
    }
  }

  update(delta) {
    const { game } = this;
    const eye = this.root.worldToLocal(game.head.clone());
    const far = Math.hypot(eye.x - THREE.MathUtils.clamp(eye.x, -WIDTH / 2, WIDTH / 2), eye.z);
    this.people.visible = far < 9;
    this.close = eye.z > 0 && far < NEAR;
    if (far > SEEN) return;
    if (this.ape !== chosenApe()) this.dress().catch((error) => console.error(error));
    this.party = Math.max(0, this.party - delta);
    this.beat += delta;
    this.dressUp();
    this.show(delta, far);
    const { buttons, act, pick } = this;
    for (const b of buttons.list) b.off = !this.works(b);
    if (this.close) this.touch(buttons.list[buttons.read()]); else buttons.far();
    buttons.spring(delta);
    const mine = owns(pick.id);
    const afford = !mine && pick.price && points() >= priceOf(pick.id);
    act.material.color.set(afford ? GOLD : ON).multiplyScalar(Math.min(1, (afford ? 0.85 + 0.15 * Math.sin(this.beat * 4) : mine && this.canWear ? 0.6 : 0.16) + act.down));
    const now = `${stamp()} ${this.row} ${pick.id} ${Object.values(worn())}`;
    if (now !== this.drawn) { this.drawn = now; this.draw(); }
  }

  get canWear() { return !['build', 'pack'].includes(this.pick.slot); }

  // Er det noe der å trykke på nå?
  works({ kind, i }) {
    if (kind === 'step') return Boolean(this.goods[this.at[this.row] + i]);
    return kind !== 'set' || Boolean(this.pack);
  }

  // Det apen i midten har på: tingen, eller alt som er i pakken.
  dressUp() {
    const { pick } = this;
    const front = this.dolls.find((d) => d.i === this.at[this.row]);
    if (!front || pick.slot === 'build' || front.wore === pick.id) return;
    front.wore = pick.id;
    const what = pick.slot === 'pack' ? Object.fromEntries(partsIn(pick.id).filter((g) => !['hat', 'build'].includes(g.slot)).map((g) => [g.slot, g.id])) : { [pick.slot]: pick.id };
    wear(front.ape, what, { head: true, armed: true });
    this.game.cold = true;
  }

  // Apene glir på plass. Den i midten ser på deg, og snur seg rundt når den har fått noe nytt.
  show(delta, far) {
    const { game, dolls } = this;
    const mid = this.at[this.row];
    this.turn += delta * 0.6;
    this.spin = Math.max(0, this.spin - delta * 1.1);
    const s = 1 - this.spin;
    let front = null;
    for (const d of dolls) {
      if (d.i === null) continue;
      const to = d.i - mid;
      d.along += (to - d.along) * Math.min(1, delta * 7);
      const k = Math.min(Math.abs(d.along), 2.999);
      const [a, b] = [SPOTS[Math.floor(k)], SPOTS[Math.floor(k) + 1]];
      const mix = (key) => a[key] + (b[key] - a[key]) * (k % 1);
      const place = this.root.localToWorld(V(STAGE.x + Math.sign(d.along) * mix('side'), 0, mix('out')));
      const { ape } = d;
      const main = d.i === mid;
      ape.root.visible = !(main && this.pick.slot === 'build');
      const cheer = main && this.party > 0;
      const hop = cheer ? 0.09 * Math.abs(Math.sin(this.party * 9)) : 0;
      ape.x = place.x;
      ape.z = place.z;
      ape.root.scale.setScalar(mix('size'));
      ape.ground = STAGE.high + hop;
      ape.heading = this.facing - 0.22 * d.along + (main ? 0.3 * Math.sin(this.turn) + 2 * Math.PI * (this.spin ? s * s * (3 - 2 * s) : 0) : 0);
      let hands = null;
      if (cheer) hands = { L: ape.spot(0.3, 0.95 + hop, 0.12), R: ape.spot(-0.3, 0.95 + hop, 0.12) };
      else if (main && this.row === 'trail') { const w = this.beat * 4.2; hands = { L: ape.spot(0.36 + 0.13 * Math.cos(w), 0.62 + 0.2 * Math.sin(w), 0.2), R: ape.spot(-0.36 - 0.13 * Math.cos(w), 0.62 - 0.2 * Math.sin(w), 0.2) }; }
      // Hendene og sverdet løftes, så de synes over pulten.
      else if (this.row === 'hands') hands = { L: ape.spot(0.3, 0.6, 0.24), R: ape.spot(-0.3, 0.6, 0.24) };
      else if (this.row === 'blade') hands = { R: Object.assign(ape.spot(-0.42, 0.42, 0.3), { way: ape.spot(0, -1, 0.4).sub(ape.spot(0, 0, 0)).normalize() }) }; // slik peker bladet opp
      ape.update(delta, game.head, { look: far < 4 && !(main && this.spin) ? game.head : null, hands, mood: cheer ? 'laugh' : 'happy' });
      live(ape, delta);
      if (main) front = d;
    }
    this.trail.update(delta, this.row === 'trail' && front ? front.wore : null, front?.ape.figure.bones);
  }

  touch({ kind, i } = {}) {
    if (!kind) return;
    if (kind === 'act') { this.press(); return; }
    this.game.sound.once('knapp');
    if (kind === 'step') this.go(this.row, this.at[this.row] + i);
    else if (kind === 'row') this.go(ROWS[i][0]);
    else if (i === SETS.length) this.extra = this.pack;
    else {
      const good = partsIn(this.pack.id).find((g) => g.slot === SETS[i]);
      if (good.slot === 'build') this.extra = good; else this.go(good.slot, list(good.slot).indexOf(good));
    }
  }

  // Til en annen hylle, eller en annen ting på den.
  go(row, i = this.at[row]) {
    const same = row === this.row;
    this.extra = null;
    this.row = row;
    this.at[row] = THREE.MathUtils.clamp(i, 0, this.goods.length - 1);
    this.fill(!same);
    if (!same) this.spin = 1;
  }

  // Den runde knappen: kjøp, eller ta på og av.
  press() {
    const { game, pick } = this;
    this.act.down = 1;
    if (owns(pick.id)) { if (this.canWear) putOn(pick.id, worn()[pick.slot] !== pick.id); game.sound.once('knapp'); return; }
    if (!pick.price) { game.sound.once('knapp'); game.say(pick.level ? `Reach level ${pick.level} to get it.` : `Find ${pick.book} things for the book.`, 4); return; }
    const short = priceOf(pick.id) - points();
    if (!buy(pick.id)) {
      game.sound.once('knapp');
      game.flat?.('klikk', 0.5);
      game.say(`You need ${short} more points.\nTry a challenge!`, 4);
      return;
    }
    this.party = 2.6;
    this.spin = 1;
    game.sound.once('jubel');
    game.sound.once('sjimp-glad');
    game.shudder?.(0.7, 220);
    game.say(`${pick.name}!\nIt is yours forever.`, 4);
    if (game.sparks && game.spark) for (const y of [0.5, 0.9, 1.2]) game.spark(this.root.localToWorld(V(STAGE.x, y, SPOTS[0].out + 0.15)), 16);
  }

  // --- Tegningene ---

  draw() {
    this.drawPlate();
    this.drawBoard();
    this.card.mesh.visible = this.pick.slot === 'build';
    if (this.card.mesh.visible) this.drawCard();
  }

  // De fire byggedelene i en pakke.
  drawCard() {
    const { pen, map } = this.card;
    const { width: w } = map.image;
    blank(pen, w, w, '255, 201, 77');
    write(pen, 'FOUR PARTS TO BUILD WITH', w / 2, 40, 34, GOLD, { align: 'center', weight: 800 });
    const row = PACKS.indexOf(this.pack);
    if (this.pictures.width) for (let i = 0; i < 4; i++) pen.drawImage(this.pictures, (4 + i) * 192, row * 192, 192, 192, 34 + (i % 2) * 264, 68 + Math.floor(i / 2) * 256, 250, 250);
    map.needsUpdate = true;
  }

  // Pulten: pil til hver side, navnet og prisen, og knappen.
  drawPlate() {
    const { pen, map } = this.plate;
    const { width: w, height: h } = map.image;
    const { pick } = this;
    blank(pen, w, h, '255, 201, 77');
    for (const step of [-1, 1]) {
      const [x, y, on] = [w / 2 + step * 0.645 * DOTS, h / 2, this.works({ kind: 'step', i: step })];
      pen.fillStyle = on ? GOLD : '#22301f';
      pen.beginPath(); pen.roundRect(x - 50, y - 78, 100, 156, 22); pen.fill();
      pen.fillStyle = on ? '#1c1206' : '#3d4d38';
      pen.beginPath(); pen.moveTo(x + step * 28, y); pen.lineTo(x - step * 20, y - 42); pen.lineTo(x - step * 20, y + 42); pen.fill();
    }
    const [mine, price] = [owns(pick.id), priceOf(pick.id)];
    const on = mine && worn()[pick.slot] === pick.id;
    const left = 128;
    write(pen, pick.name.toUpperCase(), left, 54, 54, GOLD, { weight: 800, room: 440 });
    if (mine) write(pen, on ? 'YOU HAVE IT ON' : 'IT IS YOURS', left, 118, 40, ON, { weight: 800, room: 410 });
    else if (!pick.price) write(pen, pick.level ? `TROPHY: LEVEL ${pick.level}` : `TROPHY: FIND ${pick.book}`, left, 118, 40, '#e8e2cf', { weight: 800, room: 410 });
    else write(pen, `${price} POINTS`, left, 118, 52, points() >= price ? ON : '#ff9a7a', { weight: 800, room: 410 });
    if (!mine && pick.price && points() < price) write(pen, `${price - points()} TO GO`, left, 160, 26, '#e8e2cf', { weight: 700 });
    const label = mine ? (!this.canWear ? '' : on ? 'OFF' : 'WEAR') : pick.price ? 'BUY' : '';
    write(pen, label, w / 2 + 0.33 * DOTS, h / 2, 44, ON, { align: 'right', weight: 800 });
    map.needsUpdate = true;
  }

  // Tavla: poengene dine, hyllene, og det som hører sammen med det du ser på.
  drawBoard() {
    const { pen, map } = this.board;
    const { width: w, height: h } = map.image;
    const at = ([x, y]) => [(x - BOARD.x + BOARD.wide / 2) * DOTS, (BOARD.low + BOARD.high - y) * DOTS];
    blank(pen, w, h, '255, 201, 77');
    write(pen, 'YOU HAVE', 26, 54, 34, DIM, { weight: 800 });
    write(pen, points().toLocaleString('en'), w - 28, 52, 74, GOLD, { align: 'right', weight: 800 });
    const chip = (place, text, on, colour = ON, side = '') => {
      const [x, y] = at(place);
      pen.fillStyle = on ? GOLD : '#10201a';
      pen.beginPath(); pen.roundRect(x - 0.232 * DOTS, y - 32, 0.464 * DOTS, 64, 16); pen.fill();
      if (side) {
        write(pen, text, x - 0.215 * DOTS, y + 2, 29, on ? '#1c1206' : colour, { weight: 800, room: 170 });
        write(pen, side, x + 0.215 * DOTS, y + 2, 29, on ? '#1c1206' : GOLD, { align: 'right', weight: 800 });
      } else write(pen, text, x, y + 2, 36, on ? '#1c1206' : colour, { align: 'center', weight: 800, room: 280 });
    };
    ROWS.forEach(([slot, name], i) => chip(this.rowAt(i), name, slot === this.row));
    const { pack, pick } = this;
    const top = h - 0.5 * DOTS;
    if (!pack) {
      const [n, all] = [this.goods.filter((g) => owns(g.id)).length, this.goods.length];
      write(pen, `YOU OWN ${n} OF ${all}`, w / 2, top + 130, 44, DIM, { align: 'center', weight: 800 });
      map.needsUpdate = true;
      return;
    }
    write(pen, pack.name.toUpperCase(), 26, top + 34, 42, pack.tint, { weight: 800 });
    for (const [i, slot] of SETS.entries()) {
      const good = partsIn(pack.id).find((g) => g.slot === slot);
      chip(this.setAt(i), ONE[slot], good === pick, '#e8e2cf', owns(good.id) ? 'YOURS' : String(good.price));
    }
    chip(this.setAt(SETS.length), 'ALL OF IT', pick === pack, '#e8e2cf', owns(pack.id) ? 'YOURS' : String(priceOf(pack.id)));
    map.needsUpdate = true;
  }

  dispose() {
    this.gone = true;
    this.buttons.dispose();
    for (const d of [this.plate, this.board, this.card]) d.map.dispose();
    for (const d of this.dolls) d.ape.dispose();
    this.trail.dispose();
    this.people.removeFromParent();
  }
}
