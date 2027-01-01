// Tavla med valg, som både startmenyen (startmeny.js) og pausemenyen (pausemeny.js) er laget av. Den tegner knappene, finner ut hva du peker på, og har sidene begge deler:
// vanskelighetsgraden og innstillingene.
// Du peker på en knapp og trykker av, eller velger med stikka og A. På skjerm: mus, eller W og S og Enter.
import * as THREE from 'three';
import { SETTINGS, settingName, stepSetting } from './innstillinger.js';
import { canvasTexture } from './kosmos.js';
import { glowing } from './lysramme.js';
import { LEVELS, level, rules, setLevel } from './nivaa.js';
import { setHelp } from './samtykke.js';
import { PAPERS, helpRow, paper, rowsOf, titles } from './samtykke-tavle.js';
import { EFFORT } from './satser.js';
import * as style from './tavlestil.js';

export const MOST = 8;                            // så mange knapper er det plass til
export const [TOP, ROW, GAP] = [140, 100, 10]; // punkter
export const DOTS = 768;
export const PAD = 394;                    // her begynner tastene til en kode, i punkter
const [LEFT, FULL, SPACE] = [40, 688, 11]; // venstre kant, bredden på en knapp, og luft mellom tastene
const THIRD = (FULL - 2 * SPACE) / 3;
export const TALL = TOP + MOST * ROW + 30;
export const WIDE = 1.05;                  // meter
export const HIGH = (WIDE * TALL) / DOTS;
const DOWN = 0.6;                          // så mye må stikka bikkes

const [spot, side, point, away] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
const FORWARD = new THREE.Vector3(0, 0, -1);

// En knapp i full bredde, y punkter ned.
export const FULL_ROW = (y) => [LEFT, y, FULL, ROW - GAP];

// Taster med tall. back er knappen ut, og type og erase kalles når noe tastes og viskes.
export const numberPad = (back, type, erase) => ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'BACK', '0', '<'].map((name, i) => {
  const box = [LEFT + (i % 3) * (THIRD + SPACE), PAD + Math.floor(i / 3) * ROW, THIRD, ROW - GAP];
  if (name === 'BACK') return { ...back, box, big: true };
  return { name, box, big: true, stay: true, run: () => (name === '<' ? erase() : type(name)) };
});

export class MenuBoard {
  constructor(game) {
    Object.assign(this, { game, at: 0, list: [], page: 'root', open: false, held: {} });
    const { pen, map } = canvasTexture(DOTS, TALL);
    Object.assign(this, { pen, map });
    const paint = (geometry, more, order) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, ...more }));
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      mesh.visible = false;
      return mesh;
    };
    this.mesh = paint(new THREE.PlaneGeometry(WIDE, HIGH), { map }, 991);
    this.dot = paint(new THREE.CircleGeometry(0.012, 16), { color: 0xffd257 }, 993);
    this.dot.position.z = 0.004;
    this.mesh.add(this.dot);
    // En tynn stråle fra hver hånd i brillene, så du ser hva du peker på.
    const ray = new THREE.CylinderGeometry(0.0015, 0.004, 1, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
    this.rays = { L: paint(ray, { color: 0xffd257, opacity: 0.55 }, 992), R: paint(ray, { color: 0xffd257, opacity: 0.55 }, 992) };
  }

  // Sidene. En knapp har name, about og run. page er siden den åpner, og stay er at menyen blir stående. mark er den som gjelder nå, og note står til høyre.
  // Står knappene ikke i en rad nedover, har hver sin box: venstre, topp, bredde og høyde i punkter. big er stor skrift midt på, og size er størrelsen på den når knapper ved siden av hverandre skal være like.
  root() { return []; }

  titles() { return { levels: 'DIFFICULTY', settings: 'SETTINGS', ...titles() }; }

  levels() {
    return [
      ...LEVELS.map(({ id, name, about }) => ({ id, name, about, note: `points x${EFFORT[id]}`, mark: id === level(), stay: true, run: () => { setLevel(id); this.turn('root', 'levels'); } })),
      { name: 'BACK', about: '', stay: true, run: () => this.turn('root', 'levels') },
    ];
  }

  settings() {
    const list = SETTINGS.filter((s) => (this.game.inVR ? !s.screen : !s.vr)).map(({ id, name }) => ({ name, about: settingName(id), stay: true, run: () => { stepSetting(id); this.tried(id); } }));
    return [...list, ...helpRow(), { name: 'BACK', about: '', stay: true, run: () => this.turn('root', 'settings') }];
  }

  // Om å hjelpe oss med tall, se samtykke-tavle.js. home er siden man kommer tilbake til fra det man leser.
  get home() { return 'help'; }
  answered(yes) { setHelp(yes); this.turn('settings', 'help'); }

  // De to knappene som er like i begge menyene.
  extras() { return [{ name: 'DIFFICULTY', about: rules().name, page: 'levels' }, { name: 'SETTINGS', about: this.game.inVR ? 'Comfort, sounds and more' : 'Music, sounds and more', page: 'settings' }]; }

  // Kalles når du har stilt på noe.
  tried() {}

  // Bytter side. from er siden du kom fra, og da er det knappen til den som lyser.
  turn(page, from = null) {
    this.page = page;
    this.list = this.rows();
    const pointed = !this.held.pointing && this.seen >= 0 && this.seen < this.list.length;
    this.at = pointed ? this.seen : Math.max(0, this.list.findIndex((l) => (from ? l.page === from : l.mark)));
    if (page === 'sum' && !pointed) this.at = -1; // ingen av svarene lyser på forhånd
    this.draw();
  }

  rows() { return PAPERS.includes(this.page) ? rowsOf(this, this.page) : this[this.page](); }

  // Viser tavla. mesh skal alt stå der den hører hjemme.
  raise() {
    this.open = this.mesh.visible = true;
    Object.assign(this.held, { fire: true, stick: true, pointing: false }); // det som er nede fra før, teller ikke
    this.seen = -1;
    this.game.scene.add(...Object.values(this.rays));
    this.turn('root');
  }

  lower() {
    this.open = this.mesh.visible = false;
    this.game.renderer.domElement.style.cursor = '';
    this.mesh.removeFromParent();
    for (const ray of Object.values(this.rays)) { ray.visible = false; ray.removeFromParent(); }
  }

  // Knappen en stråle treffer, eller -1. from er stedet og way er retningen.
  hit(from, way) {
    const { mesh, dot } = this;
    mesh.getWorldQuaternion(side).invert();
    const p = mesh.worldToLocal(point.copy(from));
    const d = away.copy(way).applyQuaternion(side);
    dot.visible = false;
    if (d.z > -0.05 || p.z < 0) return -1;
    p.addScaledVector(d, -p.z / d.z);
    if (Math.abs(p.x) > WIDE / 2 || Math.abs(p.y) > HIGH / 2) return -1;
    dot.visible = true;
    dot.position.x = p.x;
    dot.position.y = p.y;
    const [x, y] = [(0.5 + p.x / WIDE) * DOTS, (0.5 - p.y / HIGH) * TALL];
    return this.list.findIndex(({ box }, i) => {
      if (!box) return y >= TOP + i * this.tall && y < TOP + (i + 1) * this.tall;
      return Math.abs(x - box[0] - box[2] / 2) <= (box[2] + GAP) / 2 && Math.abs(y - box[1] - box[3] / 2) <= (box[3] + GAP) / 2;
    });
  }

  look(i) {
    if (i < 0 || i === this.at) return;
    this.at = i;
    this.draw();
  }

  move(by) {
    this.held.pointing = true; // tastene og stikka gjelder til du peker på noe annet
    if (this.list[this.at]?.box) this.step(0, by);
    else this.look((this.at + by + this.list.length) % this.list.length);
  }

  // Til siden, der knappene står ved siden av hverandre.
  slide(by) {
    if (!this.list[this.at]?.box) return;
    this.held.pointing = true;
    this.step(by, 0);
  }

  // Den nærmeste knappen i en retning.
  step(dx, dy) {
    const middle = ({ box: [x, y, w, h] }) => [x + w / 2, y + h / 2];
    const [x, y] = middle(this.list[this.at]);
    let [best, near] = [-1, Infinity];
    for (const [i, row] of this.list.entries()) {
      const [a, b] = middle(row);
      const along = (a - x) * dx + (b - y) * dy;
      const far = along + 2 * Math.abs((a - x) * dy + (b - y) * dx);
      if (along > 20 && far < near) [best, near] = [i, far];
    }
    this.look(best);
  }

  // Tegner siden på nytt når noe utenfor menyen er endret. first er at den første knappen skal lyse igjen.
  refresh(first = false) {
    this.list = this.rows();
    if (first || this.at >= this.list.length) this.at = 0;
    this.draw();
  }

  // Trykker på knappen med det navnet.
  press(name) {
    const i = this.list.findIndex((l) => l.name === name);
    if (i < 0) return;
    this.held.pointing = true;
    this.at = i;
    this.choose(i);
  }

  // Det du peker på, i, når det ikke er hendene som peker.
  sees(i) {
    if (i === this.seen) return;
    this.seen = i;
    this.held.pointing = false;
    if (!this.game.inVR) this.game.renderer.domElement.style.cursor = i >= 0 ? 'pointer' : '';
    this.look(i);
  }

  // Menyen går bort før valget gjøres.
  leave() { this.lower(); }

  choose(i = this.at) {
    const row = this.open && this.list[i];
    if (!row) return;
    this.game.sound?.once('knapp');
    if (row.page) { this.turn(row.page); return; }
    if (!row.stay) { this.leave(); row.run(); return; }
    const { page } = this;
    row.run();
    if (this.open && this.page === page) this.refresh();
  }

  // Hendene i brillene, hvert bilde.
  point() {
    const { game } = this;
    let [fire, stick, across, seen, shown] = [false, 0, 0, -1, null];
    const hands = game.hands();
    for (const ray of Object.values(this.rays)) ray.visible = false;
    for (const s of game.renderer.xr.getSession?.()?.inputSources ?? []) {
      const pad = s.gamepad;
      if (!pad) continue;
      const which = s.handedness === 'left' ? 'L' : 'R';
      const hand = hands[which];
      const i = hand ? this.hit(hand.position, hand.direction) : -1;
      const ray = this.rays[which];
      if (hand) {
        ray.visible = true;
        ray.position.copy(hand.position);
        ray.quaternion.setFromUnitVectors(FORWARD, spot.copy(hand.direction).normalize());
        ray.scale.z = this.dot.visible ? this.mesh.localToWorld(spot.copy(this.dot.position)).distanceTo(hand.position) : 0.6;
      }
      const down = Boolean(pad.buttons[0]?.pressed || pad.buttons[4]?.pressed);
      if (i >= 0 && (seen < 0 || down)) { seen = i; shown = this.dot.position.clone(); }
      fire ||= down;
      const [x, y] = [pad.axes[2] ?? 0, pad.axes[3] ?? 0];
      if (Math.abs(y) > DOWN) stick = Math.sign(y);
      else if (Math.abs(x) > DOWN) across = Math.sign(x);
    }
    this.dot.visible = Boolean(shown);
    if (shown) this.dot.position.copy(shown);
    const pushed = Boolean(stick || across);
    if (stick && !this.held.stick) this.move(stick);
    else if (across && !this.held.stick) this.slide(across);
    else if (!pushed && !this.held.pointing) this.look(seen);
    this.held.pointing = pushed ? true : seen !== this.seen ? false : this.held.pointing; // stikka bestemmer til du peker på noe annet
    this.seen = seen;
    this.held.stick = pushed;
    const pressed = fire && !this.held.fire;
    this.held.fire = fire;
    if (pressed) this.choose();
  }

  // Knappen under musa. e er et klikk eller en bevegelse.
  under(e) {
    const { game } = this;
    const { left, top, width, height } = game.renderer.domElement.getBoundingClientRect();
    const way = new THREE.Vector3(((e.clientX - left) / width) * 2 - 1, 1 - ((e.clientY - top) / height) * 2, 0.5).unproject(game.camera).sub(game.head).normalize();
    return this.hit(game.head, way);
  }

  // Et klikk på skjerm. Er musa fri, gjelder stedet du klikket, ellers det du ser på.
  click(e) {
    if (!e) { this.choose(); return; } // den som lyser. Når menyen åpner, er det den første, selv om du ser litt lavere
    const i = this.under(e);
    this.sees(i);
    this.look(i);
    this.choose(i);
  }

  // Tastene på skjerm. Svarer ja når menyen tok den.
  key(code) {
    if (!this.open) return false;
    if (code === 'KeyW' || code === 'ArrowUp') this.move(-1);
    else if (code === 'KeyS' || code === 'ArrowDown') this.move(1);
    else if (code === 'KeyA' || code === 'ArrowLeft') this.slide(-1);
    else if (code === 'KeyD' || code === 'ArrowRight') this.slide(1);
    else if (code === 'Enter' || code === 'Space') this.choose();
    else if (/^Digit[1-9]$/.test(code) && +code.at(-1) <= this.list.length) this.choose(+code.at(-1) - 1);
    else return !['KeyL', 'KeyP'].includes(code);
    return true;
  }

  // Så langt ned på tavla knappene går, i punkter.
  get end() { return 22 + Math.max(...this.list.map(({ box }, i) => (box ? box[1] + box[3] + GAP : TOP + (i + 1) * this.tall))); }

  // Så høy er en knapp. Har siden flere enn det er plass til, blir alle litt lavere.
  get tall() { return Math.min(ROW, (MOST * ROW) / this.list.length); }

  // Så langt ned overskriften står, i punkter.
  get high() { return 80; }

  // Det som skal stå på siden utenom knappene. text(ord, x, y, størrelse, farge) skriver midtstilt.
  paint() {}

  draw() {
    const { pen, map, list, at } = this;
    const edge = () => { pen.beginPath(); pen.roundRect(16, 16, DOTS - 32, this.end - 24, 40); };
    pen.clearRect(0, 0, DOTS, TALL);
    pen.save();
    edge();
    pen.clip();
    style.backdrop(pen, DOTS, TALL, style.SUN);
    pen.restore();
    glowing(pen, style.SUN, 16, () => { Object.assign(pen, { strokeStyle: style.SUN, lineWidth: 6 }); edge(); pen.stroke(); });
    style.headline(pen, this.titles()[this.page], DOTS / 2, this.high, 72, style.SUN, { room: DOTS - 90 });
    if (PAPERS.includes(this.page)) paper(this);
    else this.paint((words, x, y, size, colour) => style.write(pen, words, x, y, size, colour, { align: 'center', room: DOTS - 80 }));
    list.forEach(({ name, about, note, mark, big, box, size = 42 }, i) => {
      const [x, y, w, h] = box ?? [40, TOP + i * this.tall, DOTS - 80, this.tall - GAP];
      const on = i === at;
      if (on) style.cap(pen, x, y, w, h - 7);
      else style.panel(pen, x, y, w, h, { tone: mark ? style.SUN : style.ICE, lit: Boolean(mark), edge: mark ? 5 : 2, round: 24 });
      const room = w - 56;
      const beside = note ? 190 : 0;
      style.write(pen, name, big ? x + w / 2 : x + 32, y + (about ? (box ? 33 : 33 * this.tall / ROW) : h / 2 + 1), big && name.length < 2 ? 56 : size, on ? style.INK : style.PALE, { align: big ? 'center' : 'left', weight: 900, room: room - beside });
      if (about) style.write(pen, about, x + 32, y + (box ? 68 : 68 * this.tall / ROW), 28, on ? '#4a3a10' : style.SOFT, { weight: 700, room });
      if (note) style.write(pen, note, DOTS - 72, y + 33, 28, on ? '#4a3a10' : style.SUN, { align: 'right', weight: 700 });
    });
    map.needsUpdate = true;
  }

  dispose() {
    this.lower();
    for (const o of [this.mesh, this.dot, this.rays.L, this.rays.R]) { o.geometry.dispose(); o.material.dispose(); }
    this.map.dispose();
  }
}
