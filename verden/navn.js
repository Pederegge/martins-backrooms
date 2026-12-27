// Tre bokstaver for den som spilte, som på de gamle arkademaskinene. Flere bytter på de samme brillene, så det spørres etter hver runde som kommer på lista.
// De siste navnene står klare som knapper. Alt ligger bare på enheten, og det er aldri mer enn tre bokstaver.
import * as THREE from 'three';
import { Buttons } from './knapper.js';
import * as look from './flater.js';
import { DIM, ON, blank, write } from './teknikk.js';

const STORE = 'chimps.navn';
const KEEP = 4;          // så mange navn huskes
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
export const NOBODY = '---';

const [WIDE, HIGH] = [0.62, 0.5]; // meter
const DOTS = 768;
const AWAY = 0.52;       // så langt foran deg står det
const LEAVES = 1.9;      // går du lenger unna enn dette, lukkes det
const WAITS = 40;        // sekunder før det gir seg
const LATEST = 3;        // sekunder det venter på at beskjeden skal bli borte
const GOLD = '#ffc94d';

function read() {
  try {
    const { recent, now } = JSON.parse(localStorage.getItem(STORE)) ?? {};
    const fine = (w) => typeof w === 'string' && /^[A-Z0-9]{3}$/.test(w);
    return { recent: (Array.isArray(recent) ? recent : []).filter(fine).slice(0, KEEP), now: fine(now) ? now : null };
  } catch { return { recent: [], now: null }; }
}

// Den som spilte sist, eller ingenting.
export const playing = () => read().now;

function remember(name) {
  const { recent } = read();
  try { localStorage.setItem(STORE, JSON.stringify({ now: name, recent: [name, ...recent.filter((n) => n !== name)].slice(0, KEEP) })); } catch { /* da spørres det på nytt */ }
}

const listeners = [];
export function onNamed(f) { listeners.push(f); }

let waiting = null;      // runden som mangler et navn
let panel = null;

// Kalles av toppliste.js når en runde kommer på lista. then(navn) får svaret.
// Er place 0, var det ingen runde: noen vil bare si hvem som spiller nå.
export function ask(place, then = () => {}) { waiting = { place, then }; }
export const asking = () => Boolean(waiting || panel);

// Er panelet framme? Da skal det som ellers skjer når du klikker, vente.
export const signing = () => Boolean(panel);

// Kalles i hvert bilde når du kan bevege deg.
export function signIn(game, delta) {
  if (waiting && (!game.note?.visible || (waiting.late = (waiting.late ?? 0) + delta) > LATEST)) { // beskjeden om runden skal ikke ligge over bokstavene
    panel?.dispose();
    panel = new Signer(game, waiting);
    waiting = null;
  }
  if (panel && panel.update(delta)) { panel.dispose(); panel = null; }
}

// Kartet lukkes. Er ikke navnet valgt, spørres det igjen der du kommer.
export function pack() {
  if (!panel) return;
  waiting = panel.what;
  panel.dispose();
  panel = null;
}

// Knappene er formet etter det de gjør: piler opp og ned, og runde til resten. way er 1 opp, -1 ned og 0 rund.
const shapes = {};
function shapeOf(way) {
  if (shapes[way]) return shapes[way];
  const bevel = { depth: 0.012, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 20 };
  const flat = new THREE.Shape();
  if (way) { flat.moveTo(-0.034, -0.02 * way); flat.lineTo(0.034, -0.02 * way); flat.lineTo(0, 0.034 * way); flat.closePath(); } else flat.absarc(0, 0, 0.03, 0, Math.PI * 2);
  shapes[way] = new THREE.ExtrudeGeometry(flat, bevel);
  return shapes[way];
}

class Signer {
  constructor(game, what) {
    Object.assign(this, { game, what, time: 0, letters: [...(read().now ?? 'AAA')], recent: read().recent });
    const canvas = Object.assign(document.createElement('canvas'), { width: DOTS, height: Math.round(DOTS * HIGH / WIDE) });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.mesh = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map }));
    const back = new THREE.Mesh(new THREE.BoxGeometry(WIDE + 0.03, HIGH + 0.03, 0.02), new THREE.MeshBasicMaterial({ color: what.place === 1 ? 0xb98a1f : 0x1b2422 }));
    back.position.z = -0.012;
    this.mesh.add(back, face);
    const { head, forward } = game;
    const way = Math.atan2(forward.x, forward.z);
    this.mesh.position.set(head.x + Math.sin(way) * AWAY, head.y - 0.06, head.z + Math.cos(way) * AWAY);
    this.mesh.rotation.set(-0.12, way + Math.PI, 0, 'YXZ');
    this.mesh.scale.setScalar(0.01);
    if (game.note?.visible) game.noteLeft = Math.min(game.noteLeft, 0.2);
    this.show(this.recent.length ? 'pick' : 'type');
    game.scene.add(this.mesh);
    game.cold = true;
  }

  // pick er navnene fra før, og type er bokstavene.
  show(page) {
    this.page = page;
    this.buttons?.dispose();
    for (const b of this.buttons?.list ?? []) { b.mesh.removeFromParent(); b.material.dispose(); }
    const list = page === 'pick'
      ? [...this.recent.map((name, i) => ({ at: [i % 2 ? 0.05 : -0.25, i < 2 ? 0.035 : -0.075], half: [0.115, 0.045], mid: [0.08, 0], does: () => this.done(name) })), { at: [-0.25, -0.185], half: [0.19, 0.045], mid: [0.155, 0], does: () => this.show('type') }]
      : [...[0, 1, 2].flatMap((i) => [[1, 0.075], [-1, -0.145]].map(([step, y]) => ({ way: step, at: [-0.215 + i * 0.135, y], half: [0.055, 0.04], does: () => this.roll(i, step) }))), { at: [0.225, -0.035], big: 1.5, half: [0.04, 0.055], mid: [0, -0.025], does: () => this.done(this.letters.join('')) }];
    this.buttons = new Buttons(this.game, list.map(({ at, half, mid, does, big = 1, way = 0 }) => { // teksten ved siden av er en del av knappen
      const mesh = new THREE.Mesh(shapeOf(way), look.prop(way ? '#e0a83c' : '#4fd08c', { glow: 0.45, light: [0.6, 0.62, 0.6] }));
      mesh.name = 'knapp';
      const place = new THREE.Vector3(...at, 0.002);
      mesh.position.copy(place);
      mesh.scale.setScalar(big);
      this.mesh.add(mesh);
      return { mesh, material: mesh.material, place, half, mid, does, down: 0, wall: true };
    }), 0.06);
    this.draw();
  }

  roll(i, step) {
    const n = LETTERS.indexOf(this.letters[i]);
    this.letters[i] = LETTERS[(n + step + LETTERS.length) % LETTERS.length];
    this.draw();
  }

  done(name) {
    this.closing = true;
    remember(name);
    this.what.then(name);
    const player = listeners.map((f) => f(name)).find(Boolean) ?? name; // spillernavnet, se samlet.js
    const { game } = this;
    game.sound.once('nokkel');
    if (this.what.place) game.say(this.what.place === 1 ? `${player}\ntakes the lead!` : `${player}\nis number ${this.what.place}.`, 4);
    if (this.what.place === 1) for (let i = 0; i < 3; i++) game.spark?.(this.mesh.position.clone().add(new THREE.Vector3((i - 1) * 0.25, 0.25, 0)), 22);
  }

  // Svarer ja når den er ferdig.
  update(delta) {
    const { game, mesh, buttons } = this;
    this.time += delta;
    const far = Math.hypot(game.head.x - mesh.position.x, game.head.z - mesh.position.z);
    if (far > LEAVES || this.time > WAITS) this.closing = true;
    const s = mesh.scale.x + ((this.closing ? 0 : 1) - mesh.scale.x) * Math.min(1, delta * 11);
    mesh.scale.setScalar(Math.max(0.01, s));
    if (this.closing) return s < 0.03;
    if (this.time < 0.5) { buttons.clicked = false; return false; } // så et klikk fra runden ikke teller
    const i = buttons.read();
    if (i >= 0) {
      const b = buttons.list[i];
      b.down = 1;
      this.time = 0.5;
      game.sound.once('knapp');
      b.does();
    }
    this.buttons.spring(delta);
    return false;
  }

  draw() {
    const { pen, map, what } = this;
    const s = DOTS / WIDE;
    const [x, y] = [(v) => (v + WIDE / 2) * s, (v) => (HIGH / 2 - v) * s];
    const first = what.place === 1;
    blank(pen, DOTS, map.image.height, first ? '255, 201, 77' : '125, 255, 184');
    write(pen, first ? 'NEW LEADER!' : what.place ? `NUMBER ${what.place}!` : 'YOUR TURN!', DOTS / 2, y(0.193), 84, first ? GOLD : ON, { align: 'center', weight: 800 });
    if (this.page === 'pick') {
      write(pen, what.place ? 'WHO PLAYED?' : 'WHO IS PLAYING?', DOTS / 2, y(0.115), 42, DIM, { align: 'center', weight: 700 });
      this.recent.forEach((name, i) => write(pen, name, x((i % 2 ? 0.05 : -0.25) + 0.055), y(i < 2 ? 0.035 : -0.075), 84, ON, { weight: 800 }));
      write(pen, 'NEW PLAYER', x(-0.195), y(-0.185), 52, GOLD, { weight: 800 });
    } else {
      this.letters.forEach((c, i) => {
        write(pen, c, x(-0.215 + i * 0.135), y(-0.035), 150, ON, { align: 'center', weight: 800 });
      });
      write(pen, 'YOUR LETTERS', x(-0.08), y(0.128), 34, DIM, { align: 'center', weight: 700 });
      write(pen, 'OK', x(0.225), y(-0.12), 60, ON, { align: 'center', weight: 800 });
    }
    map.needsUpdate = true;
  }

  dispose() {
    this.buttons.dispose();
    for (const b of this.buttons.list) b.material.dispose();
    this.mesh.removeFromParent();
    this.map.dispose();
  }
}
