// Porten opp til toppen av jungelen. Toppen er premien for historien, så til den er fullført, er trappa grodd igjen, og løftelianen opp dit er rullet sammen.
// Resten av jungelen er åpen. Den åpner seg med en gang isOpen('krone') blir sann, også når en venn som har toppen, kommer inn i rommet.
import * as THREE from 'three';
import { hintOf, isOpen } from './laaser.js';
import { LIFTS } from './lekekart.js';
import { Pile } from './ruinlys.js';
import { FOOT, RISE, STAIRS } from './toppkart.js';
import { bush } from './villbygg.js';

const [FIRST] = STAIRS;                      // det første stykket av trappa, fra utkikken og opp
const HIGH = 5.5;                            // så høyt går stengselet, i meter
const ROOF = RISE - 0.7;                     // høyere enn dette kommer ikke hodet ditt mens det er stengt
const BACK = { x: 55, z: 56.4 };             // hit på utkikken settes du da, midt på dekket
const EVERY = 0.5;                           // sekunder mellom hver gang vi ser etter
const ROLLED = 1.3;                          // så lang er løftelianen når den er rullet sammen
const { x0, x1, z0, z1 } = FIRST;
const wall = (ax, az, bx, bz) => ({ ax, az, bx, bz, lo: FOOT - 0.5, hi: FOOT + HIGH, over: 0.6, leaf: true });
const WALLS = [wall(x0 - 0.1, z1 - 0.1, x1 + 0.1, z1 - 0.1), wall(x1 + 0.05, z0, x1 + 0.05, z1), wall(x0 - 0.05, z0, x0 - 0.05, z1)];
const UP = LIFTS.find((s) => s.land > RISE); // løftelianen som går helt opp

// Skiltene: ett på porten, og ett foran skiltet ved løftelianen.
const SIGNS = [{ at: [(x0 + x1) / 2, FOOT + 1.02, z1 + 0.2], turn: 0, wide: 1.25 }, { at: [58.09, 3.0, 91.47], turn: 0.9, wide: 1.6 }];

export class TopGate {
  constructor(chapter) {
    const { game } = chapter;
    Object.assign(this, { chapter, game, wait: 0, shut: false, free: Boolean(game.journey?.target.first || game.journey?.target.home) }); // åpningen av historien og hjemkomsten er der oppe
    UP.shut = false;
    this.check();
  }

  get open() { return this.free || Boolean(this.chapter.story) || isOpen('krone'); }

  // Lianen ved leiren, slik slenge.js har den.
  get vine() { return this.game.slings?.list.find((s) => s.x === UP.x && s.z === UP.z && s.land === UP.land); }

  check() {
    const { open } = this;
    if (open !== this.shut) return;
    this.shut = !open;
    UP.shut = this.shut; // da sier rutsje.js ingenting om den heller
    if (this.shut) this.build();
    for (const w of WALLS) this.chapter.bane.raise(w, open);
    if (this.group) this.group.visible = this.shut;
    if (open) this.bloom();
  }

  build() {
    if (this.group) return;
    const { mats } = this.chapter.top.look;
    const [bark, green] = [new Pile(), new Pile()];
    const BARK = [0.8, 0.66, 0.5];
    // To stolper, og greiner som har vokst på kryss og tvers mellom dem.
    for (const x of [x0 - 0.05, x1 + 0.05]) bark.rod([x, FOOT - 0.2, z1], [x, FOOT + 2.1, z1 - 0.05], 0.09, BARK, 8);
    const bend = (a, b, out, r) => { let was = a; for (let i = 1; i <= 5; i++) { const t = i / 5; const p = a.map((v, k) => v + (b[k] - v) * t + (k === 2 ? out : k === 1 ? out * 0.6 : 0) * Math.sin(t * Math.PI)); bark.rod(was, p, r * (1 - 0.1 * i), BARK, 6); was = p; } };
    for (let i = 0; i < 9; i++) bend([i % 2 ? x0 : x1, FOOT + 0.1 + i * 0.21, z1], [i % 2 ? x1 : x0, FOOT + 0.55 + ((i * 7) % 9) * 0.18, z1 - 0.05], i % 3 ? 0.13 : -0.12, 0.055);
    // Bak porten er hele det første stykket av trappa grodd igjen.
    const long = z1 - z0;
    for (let i = 0; i < 8; i++) {
      const z = z1 - 0.15 - (i / 8) * long;
      const h = FOOT + (FIRST.h0 - FOOT) * ((z1 - z) / long);
      bend([x0, h + 0.2, z], [x1, h + 1.1 + (i % 3) * 0.25, z - 0.5], 0.1, 0.05);
      bend([x1, h + 0.15, z - 0.2], [x0, h + 1.3 - (i % 2) * 0.4, z - 0.6], -0.1, 0.045);
      bush(green, [x0 + (i % 2 ? 0.4 : 1.2), h + 0.55 + (i % 3) * 0.3, z - 0.2], 0.95, 6, 8800 + i * 17, 1);
    }
    bush(green, [x0 + 0.1, FOOT + 1.95, z1], 0.75, 6, 8990, 1);
    bush(green, [x1 - 0.1, FOOT + 1.95, z1], 0.75, 6, 8997, 1);
    this.group = new THREE.Group();
    this.group.add(bark.mesh(mats.bark), green.mesh(mats.leaf), ...this.signs());
    this.chapter.top.both.add(this.group);
  }

  // Treskiltet med en hengelås, og hva som skal til.
  signs() {
    const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 224 });
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#6b3f1f';
    pen.fillRect(0, 0, 640, 224);
    pen.lineWidth = 4;
    for (let k = 0; k < 9; k++) { pen.strokeStyle = k % 2 ? 'rgba(40, 20, 8, .3)' : 'rgba(190, 125, 65, .25)'; pen.beginPath(); for (let x = 0; x <= 640; x += 32) pen.lineTo(x, 14 + k * 25 + 5 * Math.sin(x * 0.013 + k * 2)); pen.stroke(); }
    pen.lineWidth = 12;
    pen.strokeStyle = '#c98f4b';
    pen.strokeRect(6, 6, 628, 212);
    pen.strokeStyle = pen.fillStyle = '#ffcf4a';
    pen.lineWidth = 15;
    pen.beginPath();
    pen.arc(92, 92, 28, Math.PI, 0);
    pen.lineTo(120, 118);
    pen.moveTo(64, 92);
    pen.lineTo(64, 118);
    pen.stroke();
    pen.beginPath();
    pen.roundRect(46, 106, 92, 70, 12);
    pen.fill();
    pen.fillStyle = '#6b3f1f';
    pen.beginPath();
    pen.arc(92, 136, 10, 0, 7);
    pen.rect(87, 138, 10, 22);
    pen.fill();
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = '#fff1cf';
    pen.font = '900 74px ui-rounded, system-ui, sans-serif';
    pen.fillText('TREETOPS', 388, 80, 440);
    pen.fillStyle = '#ffcf4a';
    pen.font = '800 48px ui-rounded, system-ui, sans-serif';
    pen.fillText(hintOf('krone'), 388, 152, 440);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const material = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
    return SIGNS.map(({ at, turn, wide }) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide * 0.35), material);
      m.position.set(...at);
      m.rotation.y = turn;
      return m;
    });
  }

  // Grenene slipper taket.
  bloom() {
    const { game, chapter } = this;
    if (!this.group || chapter.story) return;
    for (const h of [0.4, 1.2, 2]) chapter.top.look.bits.burst({ x: (x0 + x1) / 2, y: FOOT + h, z: z1 }, 22, 0.9, 1.4);
    game.sound?.from('blader', [(x0 + x1) / 2, FOOT + 1, z1], { level: 1.4, rate: 0.7, reach: 9 });
    game.say('The treetops are open!', 4);
  }

  // Kommer du opp en annen vei, for eksempel ved å klatre utenpå, er løvet for tett. Da havner du på utkikken igjen.
  stop() {
    const { chapter } = this;
    chapter.top.rustle(1);
    chapter.safe = { x: BACK.x, z: BACK.z, h: FOOT };
    chapter.fall(`The leaves are too thick!\n${hintOf('krone')}.`);
  }

  update(delta) {
    this.wait -= delta;
    if (this.wait < 0) { this.wait = EVERY; this.check(); }
    const { vine, game } = this;
    if (vine) vine.long += ((this.shut ? ROLLED : UP.long) - vine.long) * (this.group ? Math.min(1, delta * 3) : 1);
    if (this.shut && !game.trip && !this.chapter.top.open && !this.chapter.top.arrive && game.head.y > ROOF) this.stop();
  }

  leave() { UP.shut = false; }
}
