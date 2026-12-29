// Plassen ved leirbålet der du endrer på deg selv: figur, farge, mønster, ansiktsmaling, hatt, drakt og resten, og hvilken rolle du har når dere leker.
// Apen på stubben er deg slik vennene dine ser deg. Et speil ville tegnet hele jungelen én gang til, så her står det en tvilling i stedet.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { chosenApe } from '../monstre/valgt.js';
import { Chimp, loadApes } from './ape.js';
import { FIGURES, choose, chosen } from './figurer.js';
import { paint } from './formfarge.js';
import { FOOD, WOOD as TIMBER, WOOD_Y, block, madeOf } from './stoffer.js';
import { putWhole, whole } from './helstil.js';
import { HATS, chooseHat, chosenHat, hatOff, open, putHat, roomPaint, wearHat } from './hatter.js';
import { Buttons } from './knapper.js';
import { owns, putOn, worn } from './oppgaver.js';
import { live, takeOff, wear } from './pynt-paa.js';
import { STYLE, keepLook, looks, restyle, styled } from './stil.js';
import { GOODS, furOf } from './varer.js';
import { ground } from './villmark.js';

// Ved bålet, vendt mot det. x og z er midten av tavla.
export const PLACE = { x: 80.8, z: 76, turn: Math.atan2(76 - 80.8, 79.4 - 76) };
const [WIDE, HIGH, LOW] = [1.72, 1.2, 0.26]; // tavla, og høyden på underkanten. Øynene dine er 75 cm over bakken
const DOTS = 560;
const [HEAD, ROW, FOOT] = [0.14, 0.142, 0.19];
const COLUMN = 0.84;           // bredden på en spalte
const TOUCH = 0.066;           // så nær må hånden være for å trykke
const NEAR = 2.1;              // så nær må du stå for å trykke
const SEEN = 9;                // så nær må du være for å se apen på stubben
const STUMP = { x: 1.32, z: 0.32, high: 0.24 };
const SPIN = 0.9;              // sekunder apen snurrer når noe er nytt
const [WOOD, DARK, CREAM, GOLD, FAINT] = ['#6b3f1f', '#3c210f', '#fff1cf', '#ffd27a', '#b98a58'];
const V = (...a) => new THREE.Vector3(...a);

const goods = (slot) => [{ id: null, name: 'None' }, ...GOODS.filter((g) => g.slot === slot && owns(g.id))];
const good = (slot, title) => ({ title, slot, list: () => goods(slot), now: () => worn()[slot] ?? null, set: (id) => (id ? putOn(id) : putOn(worn()[slot], false)) });
const style = (key, title) => ({ title, key, list: () => STYLE[key], now: () => styled()[key], set: (id) => restyle({ [key]: id }) });
const HAT_NAMES = { party: 'Party', propeller: 'Propeller', cowboy: 'Cowboy', coconut: 'Coconut', top: 'Top hat', pirate: 'Pirate', wizard: 'Wizard', viking: 'Viking' };

// Radene på tavla, seks i hver spalte. Bare det du har låst opp eller kjøpt, er med.
const ROWS = [
  { title: 'APE', key: 'ape', list: () => FIGURES.filter((f) => f.side === 'good' && !f.pal), now: () => chosenApe(), set: (id, game) => choose(game, id) },
  style('fur', 'COLOR'), { ...style('mark', 'PATTERN'), list: () => STYLE.mark.filter((m) => !furOf(m.id) || owns(furOf(m.id).id)) }, style('paint', 'FACE PAINT'), style('head', 'HEAD'), style('role', 'ROLE'),
  { title: 'HAT', key: 'hat', list: () => [{ id: null, name: 'None' }, ...HATS.filter(open).map((h) => ({ id: h.kind, name: HAT_NAMES[h.kind] ?? h.kind }))], now: chosenHat, set: chooseHat },
  good('suit', 'SUIT'), good('face', 'FACE'), good('hands', 'HANDS'), good('buddy', 'BUDDY'), good('trail', 'TRAIL'),
];
const LOOKS = 3;
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const pole = (x, h, r, z = 0) => paint(new THREE.CylinderGeometry(r * 0.9, r, h, 10).translate(x, h / 2 - 0.15, z), '#8a5a30', 0.08, TIMBER);
const box = (w, h, d, x, y, z, c) => paint(block(w, h, d, 0.01).translate(x, y, z), c, 0.06, madeOf(c));

export class CampMirror {
  constructor(game, parent, bane) {
    Object.assign(this, { game, spin: 0, turn: 0, drawn: '', wore: null, saving: false, party: 0 });
    this.root = new THREE.Group();
    this.root.position.set(PLACE.x, ground.at(PLACE.x, PLACE.z), PLACE.z);
    this.root.rotation.y = PLACE.turn;
    parent.add(this.root);
    this.root.updateWorldMatrix(true, false);
    this.build();
    // Kroppen stopper mot tavla. leaf: hendene skal nå fram til knappene.
    const [dx, dz, y] = [Math.cos(PLACE.turn) * WIDE / 2, -Math.sin(PLACE.turn) * WIDE / 2, this.root.position.y];
    bane.raise({ ax: PLACE.x - dx, az: PLACE.z - dz, bx: PLACE.x + dx, bz: PLACE.z + dz, lo: y - 1, hi: y + LOW + HIGH, leaf: true });
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(WIDE * DOTS), height: Math.round(HIGH * DOTS) });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.board = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map }));
    this.board.position.set(0, LOW + HIGH / 2, 0.05);
    this.root.add(this.board);
    // To knapper for hver rad, og nederst: tilfeldig, lagre og de tre stilene.
    this.places = [...ROWS.flatMap((_, i) => [-1, 1].map((step) => ({ ...this.arrow(i, step), row: i, step }))),
      ...['RANDOM', 'SAVE', ...Array.from({ length: LOOKS }, (_, i) => String(i + 1))].map((word, i) => ({ x: [0.24, 0.7, 1.06, 1.3, 1.54][i], y: HIGH - FOOT / 2 + 0.005, word }))];
    this.buttons = new Buttons(game, this.places.map(({ x, y, word }) => {
      const mesh = new THREE.Object3D();
      mesh.position.set(x - WIDE / 2, LOW + HIGH - y, 0.07);
      this.root.add(mesh);
      return { mesh, place: mesh.position.clone(), half: word ? [Number(word) ? 0.085 : 0.2, 0.06] : [0.041, (ROW - 0.035) / 2], down: 0, wall: true };
    }), TOUCH, false);
    this.people = new THREE.Group();
    parent.add(this.people);
  }

  // Midten av pila, i meter fra hjørnet oppe til venstre.
  arrow(i, step) {
    const left = 0.02 + Math.floor(i / 6) * COLUMN;
    return { x: left + (step < 0 ? 0.35 : COLUMN - 0.06), y: HEAD + ((i % 6) + 0.5) * ROW };
  }

  // Tavla mellom to stokker, et lite tak av palmeblader, og stubben apen står på. Alt er ett tegnekall.
  build() {
    const [w, top] = [WIDE / 2 + 0.07, LOW + HIGH];
    const parts = [pole(-w, top + 0.5, 0.06), pole(w, top + 0.5, 0.06), box(WIDE + 0.12, HIGH + 0.12, 0.05, 0, LOW + HIGH / 2, 0.015, '#7a4a24'), box(WIDE + 0.5, 0.06, 0.06, 0, top + 0.27, 0, '#a97842')];
    for (let i = 0; i < 13; i++) {
      const leaf = new THREE.ConeGeometry(0.12, 0.62, 5, 1).scale(1, 1, 0.12).rotateX(-0.95 + 0.12 * (i % 3)).rotateZ(0.16 * Math.sin(i * 2.4)).translate((i / 12 - 0.5) * (WIDE + 0.45), top + 0.25 - 0.02 * (i % 2), 0.2);
      parts.push(paint(leaf, i % 2 ? '#5c9a3a' : '#79b548', 0.12, FOOD));
    }
    const { x, z, high } = STUMP;
    parts.push(paint(new THREE.CylinderGeometry(0.34, 0.4, high + 0.2, 18).translate(x, high / 2 - 0.1, z), '#7a5230', 0.1, WOOD_Y), paint(new THREE.CylinderGeometry(0.31, 0.31, 0.012, 24).translate(x, high + 0.006, z), (px, y, pz) => (Math.sin(Math.hypot(px - x, pz - z) * 90) > 0.2 ? '#e2bd84' : '#c99a5e'), 0, WOOD_Y));
    this.made = new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; })), roomPaint());
    this.root.add(this.made);
  }

  // --- Apen på stubben ---

  get look() { const { face, hands, buddy, suit, medal, hat } = worn(); return { face, hands, buddy, suit, medal, hat, style: styled() }; }

  async fetch() {
    const ape = this.ape = chosenApe();
    const file = await loadApes(ape);
    if (this.gone || this.ape !== ape) return;
    this.clear();
    const { x, y, z } = this.root.localToWorld(V(STUMP.x, STUMP.high, STUMP.z));
    this.twin = new Chimp(file, this.game.figureLight, this.people, { x, z, heading: PLACE.turn, whole: true });
    this.twin.ground = this.floor = y;
    this.wore = null;
  }

  clear() {
    if (!this.twin) return;
    if (this.hat) hatOff(this.hat);
    this.hat = null;
    takeOff(this.twin);
    this.twin.dispose();
    this.twin = null;
  }

  dress() {
    const { twin } = this;
    const hat = chosenHat();
    const key = JSON.stringify([this.look, hat]);
    if (key === this.wore) return;
    if (this.wore !== null) this.spin = 1;
    this.wore = key;
    if (this.hat) hatOff(this.hat);
    twin.figure.bones.Hode?.scale.setScalar(1); // hatten måles på et vanlig hode, og vokser med det
    this.hat = putHat(twin.figure, twin.root, hat);
    wear(twin, this.look, { head: true, hatted: Boolean(hat) });
    this.game.cold = true;
  }

  show(delta) {
    const { twin, game } = this;
    this.dress();
    this.spin = Math.max(0, this.spin - delta / SPIN);
    this.party = Math.max(0, this.party - delta);
    this.turn += delta * 0.5;
    const s = 1 - this.spin;
    const hop = this.party > 0 ? 0.08 * Math.abs(Math.sin(this.party * 9)) : 0;
    twin.heading = PLACE.turn - 0.3 + 0.35 * Math.sin(this.turn) + 2 * Math.PI * (this.spin ? s * s * (3 - 2 * s) : 0);
    twin.ground = this.floor + hop;
    const hands = this.party > 0 ? { L: twin.spot(0.3, 0.95 + hop, 0.12), R: twin.spot(-0.3, 0.95 + hop, 0.12) } : null;
    twin.update(delta, game.head, { look: this.spin ? null : game.head, hands, mood: this.party > 0 ? 'laugh' : 'happy' });
    twin.figure.bones.Hode?.scale.setScalar(twin.headed ?? 1);
    if (this.hat?.blades) this.hat.blades.rotation.y += delta * 9;
    live(twin, delta);
  }

  // --- Knappene ---

  // Du står rett ved tavla, så det du trykker på, er ment for den.
  get near() { const at = this.root.worldToLocal(this.game.head.clone()); return at.z > 0 && Math.hypot(Math.max(0, Math.abs(at.x) - WIDE / 2), at.z) < NEAR; }

  update(delta) {
    const { game, buttons } = this;
    const far = Math.hypot(game.head.x - PLACE.x, game.head.z - PLACE.z);
    this.people.visible = far < SEEN;
    if (far < SEEN) {
      if (this.ape !== chosenApe() || (this.twin && this.light !== game.figureLight)) { this.light = game.figureLight; this.fetch().catch((error) => console.error(error)); }
      if (this.twin) this.show(delta);
      wearHat(game.me, 0);
    }
    const near = this.near && !game.trip;
    const i = near ? buttons.read() : -1;
    if (!near) { buttons.far(); this.saving = false; }
    if (i >= 0) this.press(this.places[i]);
    const now = JSON.stringify([this.wore, chosen(), worn(), styled(), chosenHat(), this.saving, looks()]);
    if ((far < SEEN || !this.drawn) && now !== this.drawn) { this.drawn = now; this.draw(); }
  }

  press({ row, step, word }) {
    const { game } = this;
    game.sound.once('knapp');
    if (row !== undefined) {
      const r = ROWS[row];
      const list = r.list();
      if (list.length < 2) { game.say(r.slot ? 'Buy one in the shop!' : 'Nothing here yet.', 2.5); return; }
      const at = Math.max(0, list.findIndex((one) => one.id === r.now()));
      r.set(list[(at + step + list.length) % list.length].id, game);
      return;
    }
    if (word === 'RANDOM') { this.mix(); return; }
    if (word === 'SAVE') { this.saving = !this.saving; return; }
    const i = Number(word) - 1;
    if (this.saving) {
      keepLook(i, whole());
      Object.assign(this, { saving: false, party: 1.2 });
      game.say(`Saved as ${word}!`, 2);
    } else if (looks()[i]) {
      putWhole(game, looks()[i]);
      this.party = 1.2;
    } else game.say('Empty.\nPress SAVE first.', 2.5);
  }

  // Noe helt annet. Apen og rollen blir som de er, for dem har du valgt med vilje.
  mix() {
    for (const r of ROWS) if (!['ape', 'role'].includes(r.key)) r.set(Math.random() < 0.35 ? null : pick(r.list()).id, this.game);
    this.game.sound.once('sjimp-glad');
    this.party = 1;
  }

  draw() {
    const { pen, map } = this;
    const { width: w, height: h } = map.image;
    const m = (v) => v * DOTS;
    pen.fillStyle = WOOD;
    pen.fillRect(0, 0, w, h);
    pen.lineWidth = 4;
    for (let i = 0; i < 26; i++) { pen.strokeStyle = i % 2 ? 'rgba(40, 20, 8, .3)' : 'rgba(190, 125, 65, .2)'; pen.beginPath(); for (let x = 0; x <= w; x += 40) pen.lineTo(x, 12 + i * h / 26 + 6 * Math.sin(x / 130 + i)); pen.stroke(); }
    const text = (words, x, y, size, colour, align = 'left', most = w) => { pen.font = `800 ${size}px ui-rounded, system-ui, sans-serif`; pen.textAlign = align; pen.textBaseline = 'middle'; pen.fillStyle = colour; pen.fillText(words, x, y, most); };
    const plate = (x, y, wide, high, colour) => { pen.fillStyle = colour; pen.beginPath(); pen.roundRect(x - wide / 2, y - high / 2, wide, high, 14); pen.fill(); };
    text('WHO DO YOU WANT TO BE?', w / 2, m(HEAD * 0.52), 44, GOLD, 'center');
    ROWS.forEach((r, i) => {
      const [a, b] = [this.arrow(i, -1), this.arrow(i, 1)];
      const y = m(a.y);
      const list = r.list();
      const now = list.find((one) => one.id === r.now()) ?? list[0];
      const some = list.length > 1;
      text(r.title, m(a.x - 0.315), y, 27, some ? CREAM : FAINT, 'left', m(0.255));
      const [from, to] = [m(a.x), m(b.x)];
      plate((from + to) / 2, y, to - from - m(0.09), m(ROW - 0.035), DARK);
      if (now.rgb) { pen.fillStyle = `#${new THREE.Color(...now.rgb).getHexString()}`; pen.beginPath(); pen.arc(from + m(0.085), y, 15, 0, 7); pen.fill(); }
      text(some ? now.name.toUpperCase() : 'IN THE SHOP', (from + to) / 2 + (now.rgb ? 14 : 0), y, 27, now.id ? GOLD : FAINT, 'center', to - from - m(now.rgb ? 0.18 : 0.12));
      for (const [x, step] of [[from, -1], [to, 1]]) {
        plate(x, y, m(0.082), m(ROW - 0.035), some ? '#d9975a' : '#7d5532');
        pen.fillStyle = some ? DARK : WOOD;
        pen.beginPath();
        pen.moveTo(x + step * 11, y); pen.lineTo(x - step * 8, y - 15); pen.lineTo(x - step * 8, y + 15);
        pen.fill();
      }
    });
    for (const { x, y, word } of this.places.slice(ROWS.length * 2)) {
      const slot = Number(word);
      const full = slot && looks()[slot - 1];
      const lit = word === 'SAVE' ? this.saving : this.saving || full;
      plate(m(x), m(y), m(slot ? 0.17 : 0.4), m(0.12), word === 'RANDOM' ? '#5c9a3a' : lit ? GOLD : '#8f6137');
      text(word, m(x), m(y), 32, word === 'RANDOM' ? CREAM : DARK, 'center');
    }
    map.needsUpdate = true;
  }

  dispose() {
    this.gone = true;
    this.clear();
    this.buttons.dispose();
    this.map.dispose();
    for (const mesh of [this.board, this.made]) mesh.geometry.dispose();
    this.board.material.dispose();
    this.root.removeFromParent();
    this.people.removeFromParent();
  }
}
