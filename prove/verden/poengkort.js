// Din egen tavle, ved siden av topplista: hvor mange poeng du har, hvilket nivå du er på og hva det neste gir, og de tre oppgavene som gir mer.
import * as THREE from 'three';
import { SUN, framed, glass } from './lysramme.js';
import { homeApe, APES } from '../monstre/valgt.js';
import { Buttons } from './knapper.js';
import { LEVELS, badge, levelOf } from './nivaaer.js';
import { basket, basketStamp } from './felleskurv.js';
import { KINDS, points, stamp, swap, task } from './oppgaver.js';
import * as sums from './samlet.js';
import { ON, write } from './teknikk.js';
import { EXTRAS } from './satser.js';
import { goodOf } from './varer.js';

const GOLD = '#ffc94d';
const DOTS = 640;                       // punkter per meter
const [WIDE, HIGH, LOW, OUT] = [0.95, 1.5, 0.42, 0.17]; // meter
const [W, H] = [Math.round(WIDE * DOTS), Math.round(HIGH * DOTS)];
const [NEAR, SEEN] = [1.9, 9];
const [TOP, STEP] = [532, 140];         // den første oppgaven, og avstanden mellom dem, i punkter
const TINTS = { move: '#7fd0ff', play: '#ff9a7a', find: '#ffc94d' };

export class YourBoard {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(game, parent) {
    Object.assign(this, { game, root: parent, drawn: '', shown: null });
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map }));
    face.position.set(0, LOW + HIGH / 2, OUT);
    const back = framed(WIDE, HIGH, OUT, SUN);
    back.position.set(0, LOW + HIGH / 2, 0);
    parent.add(back, face);
    this.buttons = new Buttons(game, KINDS.map((_, i) => {
      const mesh = new THREE.Object3D();
      mesh.position.set(WIDE / 2 - 0.09, LOW + HIGH - (TOP + i * STEP + 66) / DOTS, OUT + 0.02);
      parent.add(mesh);
      return { mesh, place: mesh.position.clone(), half: [0.05, 0.06], down: 0, wall: true };
    }), 0.09, false);
    const faces = new Image();
    faces.onload = () => { this.faces = faces; this.drawn = ''; };
    faces.src = new URL('../monstre/figurer/aper-2.webp', import.meta.url).href;
  }

  update(delta) {
    const { game, buttons } = this;
    const eye = this.root.worldToLocal(game.head.clone());
    const far = Math.hypot(Math.max(0, Math.abs(eye.x) - WIDE / 2), eye.z);
    if (far > SEEN) return;
    if (eye.z > 0 && far < NEAR) {
      const i = buttons.read();
      if (i >= 0) { buttons.list[i].down = 1; game.sound.once('knapp'); swap(KINDS[i]); }
    } else buttons.clicked = false;
    buttons.spring(delta);
    // Tallet teller opp til det nye mens du ser på.
    const have = points();
    this.shown ??= have;
    if (this.shown !== have) this.shown = Math.abs(have - this.shown) < 2 ? have : this.shown + (have - this.shown) * Math.min(1, delta * 5);
    const now = `${stamp()} ${basketStamp()} ${sums.stamp()} ${Math.round(this.shown)} ${homeApe()}`;
    if (now !== this.drawn) { this.drawn = now; this.draw(); }
  }

  draw() {
    const { pen, faces } = this;
    glass(pen, W, H);
    const me = sums.ranking('all').find((r) => r.you);
    const total = me?.points ?? 0;
    const level = levelOf(total);
    const [mine, next] = [LEVELS[level - 1], LEVELS[level]];
    const n = APES.indexOf(homeApe());
    if (faces && n >= 0) pen.drawImage(faces, (n % 4) * 256, Math.floor(n / 4) * 256, 256, 256, 20, 14, 116, 116);
    write(pen, (me?.name ?? 'You').toUpperCase(), 148, 50, 44, ON, { weight: 800, room: W - 172 });
    write(pen, 'YOUR POINTS', 148, 102, 38, '#e8e2cf', { weight: 800 });
    write(pen, Math.round(this.shown ?? points()).toLocaleString('en'), W / 2, 206, 150, GOLD, { align: 'center', weight: 900 });
    // Nivået, og hvor langt det er til det neste.
    pen.fillStyle = '#10201a';
    pen.beginPath(); pen.roundRect(18, 294, W - 36, 176, 20); pen.fill();
    badge(pen, 82, 358, 50, level);
    write(pen, mine.name.toUpperCase(), 150, 336, 48, mine.tint, { weight: 800, room: W - 190 });
    write(pen, next ? `${(next.from - total).toLocaleString('en')} MORE FOR ${next.name.toUpperCase()}` : 'TOP OF THE TREE!', 150, 380, 28, ON, { weight: 700, room: W - 190 });
    const [bx, by, bw] = [36, 418, W - 72];
    pen.fillStyle = '#050a08';
    pen.beginPath(); pen.roundRect(bx, by, bw, 34, 17); pen.fill();
    const part = next ? (total - mine.from) / (next.from - mine.from) : 1;
    pen.fillStyle = mine.tint;
    pen.beginPath(); pen.roundRect(bx, by, Math.max(34, bw * part), 34, 17); pen.fill();
    if (next) write(pen, `GIFT: ${goodOf(next.gift)?.name.toUpperCase() ?? '?'}`, W / 2, by + 18, 25, '#ffffff', { align: 'center', weight: 800 });
    // Kurven du fyller sammen med vennene, eller med apene når du er alene.
    const crew = basket();
    if (crew) {
      pen.fillStyle = '#050a08';
      pen.beginPath(); pen.roundRect(18, 480, W - 36, 44, 22); pen.fill();
      pen.save();
      pen.beginPath(); pen.roundRect(18, 480, W - 36, 44, 22); pen.clip();
      pen.fillStyle = '#b8641e';
      pen.fillRect(18, 480, (W - 36) * (crew.have / crew.full), 44);
      pen.restore();
      write(pen, `FRUIT BASKET ${crew.have}/${crew.full}`, 40, 503, 28, '#ffffff', { weight: 800 });
      write(pen, crew.done ? 'DONE FOR TODAY' : `+${crew.each}${crew.alone ? '' : ' EACH'}`, W - 40, 503, 28, GOLD, { align: 'right', weight: 800 });
    } else {
      write(pen, 'MORE POINTS', 24, 502, 34, GOLD, { weight: 800 });
      write(pen, `SWITCH GAMES: +${EXTRAS.skift}`, W - 24, 503, 26, ON, { align: 'right', weight: 700 });
    }
    KINDS.forEach((kind, i) => this.challenge(task(kind), TINTS[kind], TOP + i * STEP));
    this.map.needsUpdate = true;
  }

  challenge(t, tint, top) {
    const { pen } = this;
    pen.fillStyle = '#10201a';
    pen.beginPath(); pen.roundRect(18, top, W - 36, STEP - 10, 16); pen.fill();
    write(pen, t.text.toUpperCase(), 36, top + 34, 32, ON, { weight: 700, room: W - 210 });
    write(pen, `+${t.points}`, 36, top + 90, 46, tint, { weight: 800 });
    const [bx, bw, by] = [150, W - 150 - 140, top + 78];
    pen.fillStyle = '#050a08';
    pen.beginPath(); pen.roundRect(bx, by, bw, 26, 13); pen.fill();
    const done = Math.min(1, t.count / t.goal);
    if (done > 0) { pen.fillStyle = tint; pen.beginPath(); pen.roundRect(bx, by, Math.max(26, bw * done), 26, 13); pen.fill(); }
    write(pen, `${t.count}/${t.goal}`, bx + bw / 2, by + 14, 22, done > 0.45 ? '#07110c' : ON, { align: 'center', weight: 800 });
    // Byttepilen.
    const [cx, cy] = [W - 0.09 * DOTS, top + 66];
    pen.fillStyle = '#1d3f2e';
    pen.beginPath(); pen.arc(cx, cy, 36, 0, 7); pen.fill();
    write(pen, 'SWAP', cx, cy + 2, 21, ON, { align: 'center', weight: 800 });
  }

  dispose() {
    this.gone = true;
    this.buttons.dispose();
    this.map.dispose();
  }
}
