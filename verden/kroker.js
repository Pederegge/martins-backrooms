// Kjøkkenet og scenen i portalhallen, til å leke at dere har restaurant og band. Alt som kan holdes, er leker i leker.js: maten, stekepanna,
// mikrofonen og trommestikkene. Trommene og bjella lyder når noe treffer dem, og de andre i rommet hører det.
// Målene er lobbyens egne, se plantegning.js. Begge krokene står langs veggen mot stua, med ryggen til den.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { paint } from './formfarge.js';
import { roomPaint } from './hatter.js';
import { HALL } from './plantegning.js';
import { LAMP, WARN, blank, write } from './teknikk.js';

const WALL = HALL.x[0] + 0.04;
const TOP = 0.5;                                  // høyden på disken. Øynene er 75 cm over gulvet
const DESK = { x: 6.5, z: 9.9, wide: 0.46, long: 2.7 };
const STOVE = { x: WALL + 0.24, z: 9.3, wide: 0.44, long: 1.1 };
const STOOLS = [9, 9.9, 10.8].map((z) => ({ x: 7.12, z }));
const STAGE = { x: WALL + 0.95, z: 12.75, wide: 1.9, long: 1.7, high: 0.1 };
const QUICK = 0.7;                                // så fort må noe slå, i meter i sekundet
const SEES = 2.2;                                 // så nær må du være på skjermen

const cyl = (top, low, high, n = 20) => new THREE.CylinderGeometry(top, low, high, n);
const box = (...size) => new THREE.BoxGeometry(...size);

// --- Det man kan holde. Der du holder, er i midten av formen, og det peker mot z ---

const burger = () => [
  paint(new THREE.SphereGeometry(0.075, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1).translate(0, 0.02, 0), '#d98e3c', 0.05),
  ...Array.from({ length: 11 }, (_, i) => { const [a, r] = [i * 2.4, 0.012 + 0.015 * Math.sqrt(i)]; return paint(new THREE.SphereGeometry(0.0055, 6, 4).translate(Math.sin(a) * r, 0.02 + 0.056 * Math.sqrt(1 - (r / 0.078) ** 2), Math.cos(a) * r), '#fff0c8', 0); }),
  paint(cyl(0.083, 0.08, 0.01, 14).translate(0, 0.014, 0), '#5fae3a', 0.1),
  paint(box(0.125, 0.007, 0.125).rotateY(0.4).translate(0, 0.005, 0), '#ffc52e', 0),
  paint(cyl(0.077, 0.077, 0.022, 20).translate(0, -0.01, 0), '#5a2d17', 0.12),
  paint(cyl(0.073, 0.066, 0.026, 20).translate(0, -0.034, 0), '#cf8536', 0.05),
];

const shake = () => [
  paint(cyl(0.048, 0.034, 0.12, 20).translate(0, 0, 0), (x, y) => (Math.abs(y) < 0.026 ? '#ff5a86' : '#fff3e4'), 0.03),
  paint(new THREE.SphereGeometry(0.047, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.9, 1).translate(0, 0.06, 0), '#ffe9f0', 0.04),
  paint(new THREE.SphereGeometry(0.014, 10, 8).translate(0.008, 0.108, 0), '#e0243a', 0),
  paint(cyl(0.006, 0.006, 0.13, 8).rotateZ(-0.25).translate(-0.022, 0.11, 0.012), '#36b7ff', 0),
];

const cake = () => {
  const slice = new THREE.CylinderGeometry(0.13, 0.13, 0.026, 8, 1, false, -0.35, 0.7);
  const layer = (y, colour, tall = 1) => paint(slice.clone().scale(1, tall, 1).translate(0, y, -0.08), colour, 0.05);
  return [layer(-0.04, '#f4c04a'), layer(-0.014, '#fff1d8'), layer(0.012, '#f4c04a'), layer(0.03, '#7a4323', 0.5), paint(new THREE.SphereGeometry(0.018, 12, 8).translate(0, 0.05, 0.01), '#e0243a', 0)];
};

const pan = () => [
  paint(cyl(0.017, 0.014, 0.17, 10).rotateX(Math.PI / 2), '#23201e', 0.05),
  paint(cyl(0.13, 0.112, 0.014, 28).translate(0, 0, 0.2), '#3a3f43', 0.05),
  paint(new THREE.TorusGeometry(0.13, 0.008, 6, 32).rotateX(Math.PI / 2).translate(0, 0.016, 0.2), '#565d62', 0.05),
  paint(new THREE.SphereGeometry(0.075, 20, 8).scale(1, 0.09, 0.85).translate(0.01, 0.01, 0.2), '#fdfaf0', 0.02),   // speilegget
  paint(new THREE.SphereGeometry(0.028, 14, 8).scale(1, 0.55, 1).translate(0.018, 0.018, 0.195), '#ffb81c', 0),
];

const mic = () => [
  paint(cyl(0.022, 0.016, 0.16, 14).rotateX(Math.PI / 2), '#26282c', 0.05),
  paint(cyl(0.026, 0.026, 0.014, 14).rotateX(Math.PI / 2).translate(0, 0, 0.083), '#ffcf3a', 0),
  paint(new THREE.SphereGeometry(0.036, 18, 12).translate(0, 0, 0.115), (x, y, z) => (Math.sin(x * 420) * Math.sin(y * 420) * Math.sin(z * 420) > 0 ? '#c3c9ce' : '#878e95'), 0),
];

const REACH = 0.3; // fra hånda til tuppen av stikka
const stick = () => [
  paint(cyl(0.008, 0.011, 0.38, 8).rotateX(Math.PI / 2).translate(0, 0, 0.1), '#e2b06a', 0.05),
  paint(new THREE.SphereGeometry(0.014, 10, 8).scale(1, 1, 1.4).translate(0, 0, REACH - 0.006), '#fff1d8', 0),
];

// home er der den ligger til noen tar den. level er det som skal stå rett, også i hånda. food er maten, og air bremser i lufta.
const on = (high) => TOP + high;
export const PROPS = [
  { make: burger, r: 0.05, spring: 0.2, voice: 'mat', food: 'bit', level: true, home: [6.5, on(0.055), 9.05] },
  { make: burger, r: 0.05, spring: 0.2, voice: 'mat', food: 'bit', level: true, home: [6.5, on(0.055), 9.4] },
  { make: shake, r: 0.06, spring: 0.2, voice: 'mat', food: 'sug', level: true, home: [6.52, on(0.065), 9.95] },
  { make: cake, r: 0.055, spring: 0.1, voice: 'mat', food: 'bit', level: true, home: [6.48, on(0.06), 10.35] },
  { make: pan, r: 0.03, spring: 0.25, voice: 'panne', flat: true, home: [WALL + 0.26, on(0.045), 9.28], turn: Math.PI / 2 },
  { make: mic, r: 0.03, spring: 0.3, voice: 'mik', flat: true, home: [WALL + 1.6, 0.66, 12.2], hangs: true, turn: Math.PI / 2 },
  { make: stick, r: 0.02, spring: 0.4, voice: 'pinne', flat: true, stick: true, home: [WALL + 1.02, 0.47, 12.62], hangs: true, turn: -Math.PI / 2 },
  { make: stick, r: 0.02, spring: 0.4, voice: 'pinne', flat: true, stick: true, home: [WALL + 1.02, 0.47, 12.74], hangs: true, turn: -Math.PI / 2 },
];

// --- Trommene. y er skinnet, og r er hvor bredt det er. Trommeslageren sitter mot veggen og ser ut i hallen ---
const DRUMS = [
  { kind: 'stor', x: WALL + 1.12, y: 0.44, z: 12.9, r: 0.24 },
  { kind: 'skarp', x: WALL + 0.72, y: 0.4, z: 12.5, r: 0.15 },
  { kind: 'dyp', x: WALL + 0.76, y: 0.38, z: 13.36, r: 0.18 },
  { kind: 'fat', x: WALL + 1.15, y: 0.66, z: 13.36, r: 0.2 },
  { kind: 'bjelle', x: 6.6, y: on(0.075), z: 11.05, r: 0.075 },
];

// Det som står i veien for deg og lekene: midten, størrelsen og høyden. open stopper kroppen din, men ikke hendene, se moebler.js.
export const BLOCKS = [
  { x: DESK.x, z: DESK.z, wide: DESK.wide, deep: DESK.long, high: TOP, open: true },
  { x: STOVE.x, z: STOVE.z, wide: STOVE.wide, deep: STOVE.long, high: TOP, open: true },
  { x: WALL + 1.02, z: 12.98, wide: 0.6, deep: 1, high: 0.4, open: true },
];

// Krakkene er 32 cm høye, og scenen 10. Du løftes mykt opp når du går inn på dem. x og z er i lobbyens mål.
const SEAT = 0.3;
export function raised(x, z) {
  let up = STAGE.high * THREE.MathUtils.smoothstep(Math.min(STAGE.wide / 2 - Math.abs(x - STAGE.x), STAGE.long / 2 - Math.abs(z - STAGE.z)), -0.05, 0.1);
  for (const s of STOOLS) up = Math.max(up, SEAT * (1 - THREE.MathUtils.smoothstep(Math.hypot(x - s.x, z - s.z), 0.16, 0.4)));
  return up;
}

function kitchen(put) {
  // Disken: benkeplata er rød, og fronten er rutete som på en ordentlig diner.
  put(box(DESK.wide + 0.08, 0.045, DESK.long + 0.08).translate(DESK.x, TOP - 0.022, DESK.z), '#c8362c', 0.04);
  put(box(DESK.wide + 0.095, 0.018, DESK.long + 0.095).translate(DESK.x, TOP - 0.03, DESK.z), '#d5dade', 0.03);
  put(box(DESK.wide - 0.06, TOP - 0.05, DESK.long - 0.06).translate(DESK.x, (TOP - 0.05) / 2, DESK.z), '#7e8b90', 0.06);
  const n = 18, w = (DESK.long - 0.06) / n;
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) put(box(0.012, 0.118, w).translate(DESK.x + DESK.wide / 2 - 0.026, 0.1 + k * 0.118, DESK.z - (DESK.long - 0.06) / 2 + (i + 0.5) * w), (i + k) % 2 ? '#f3ead6' : '#22292c', 0.02);
  for (const { x, z } of STOOLS) {
    put(cyl(0.15, 0.17, 0.022, 24).translate(x, 0.011, z), '#c9ced2');
    put(cyl(0.03, 0.03, 0.26, 12).translate(x, 0.14, z), '#c9ced2');
    put(cyl(0.18, 0.17, 0.06, 26).translate(x, 0.29, z), '#c8362c', 0.05);
    put(new THREE.TorusGeometry(0.178, 0.012, 6, 30).rotateX(Math.PI / 2).translate(x, 0.275, z), '#e4e8ea', 0.03);
  }
  // Komfyren med to plater, og hylla over med tallerkener og glass.
  put(box(STOVE.wide, TOP - 0.02, STOVE.long).translate(STOVE.x, (TOP - 0.02) / 2, STOVE.z), '#dfe3e0', 0.03);
  put(box(STOVE.wide + 0.02, 0.024, STOVE.long + 0.02).translate(STOVE.x, TOP - 0.012, STOVE.z), '#2c3134', 0.03);
  put(box(0.012, 0.24, 0.62).translate(STOVE.x + STOVE.wide / 2, 0.22, STOVE.z), '#30373a', 0.03);
  put(cyl(0.012, 0.012, 0.6, 8).rotateX(Math.PI / 2).translate(STOVE.x + STOVE.wide / 2 + 0.03, 0.37, STOVE.z), '#c9ced2', 0);
  for (const s of [-1, 1]) for (const [r, c] of [[0.14, '#4a1c12'], [0.115, '#f0552a'], [0.085, '#4a1c12'], [0.06, '#f0552a'], [0.03, '#4a1c12']]) put(cyl(r, r, 0.006, 24).translate(STOVE.x, TOP + 0.003 + (0.14 - r) * 0.02, STOVE.z + s * 0.3 + 0.04), c, 0);
  for (let i = 0; i < 4; i++) put(cyl(0.018, 0.018, 0.02, 12).rotateZ(Math.PI / 2).translate(STOVE.x + STOVE.wide / 2 + 0.01, 0.44, STOVE.z - 0.3 + i * 0.2), '#c8362c', 0);
  const sz = 10.75;
  for (const y of [0.55, 0.95]) put(box(0.24, 0.025, 1.1).translate(WALL + 0.12, y, sz), '#8a5c34', 0.15);
  for (let i = 0; i < 6; i++) put(cyl(0.085, 0.05, 0.012, 20).translate(WALL + 0.12, 0.572 + i * 0.014, sz - 0.35), i % 2 ? '#f3ead6' : '#e8dcc0', 0.02);
  for (let i = 0; i < 4; i++) put(cyl(0.032, 0.026, 0.09, 14).translate(WALL + 0.12, 0.61, sz - 0.1 + i * 0.13), ['#36b7ff', '#ff5a86', '#ffcf3a', '#5fd08a'][i], 0.03);
  for (const [i, c] of ['#d8332a', '#ffcf2a', '#5b8f2f'].entries()) { // flaskene med saus
    put(cyl(0.034, 0.034, 0.12, 14).translate(WALL + 0.12, 1.022, sz - 0.3 + i * 0.12), c, 0.03);
    put(cyl(0.006, 0.026, 0.05, 12).translate(WALL + 0.12, 1.107, sz - 0.3 + i * 0.12), c, 0.03);
  }
  for (let i = 0; i < 5; i++) put(new THREE.TorusGeometry(0.075, 0.018, 7, 14, 1.9).rotateY(Math.PI / 2 + i * 0.24 - 0.4).rotateX(0.4).translate(WALL + 0.13, 1.0, sz + 0.28), '#ffcf2a', 0.05);
  // Bjella på disken.
  const bell = DRUMS.find((d) => d.kind === 'bjelle');
  put(cyl(0.062, 0.066, 0.014, 24).translate(bell.x, TOP + 0.007, bell.z), '#22292c', 0);
  put(new THREE.SphereGeometry(0.054, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(bell.x, TOP + 0.016, bell.z), '#ffc93a', 0.03);
  put(cyl(0.008, 0.008, 0.016, 8).translate(bell.x, TOP + 0.075, bell.z), '#fff1d8', 0);
}

function stage(put) {
  const { x, z, wide, long, high } = STAGE;
  put(box(wide, high, long).translate(x, high / 2, z), '#5d3a22', 0.18);
  for (let i = 1; i < 8; i++) put(box(wide, 0.004, 0.008).translate(x, high + 0.001, z - long / 2 + i * long / 8), '#2e1b0f', 0);
  put(box(0.03, high + 0.01, long + 0.02).translate(x + wide / 2, high / 2, z), '#ffcf3a', 0.05);
  // Forhenget bak: bølger av rødt.
  for (let i = 0; i < 17; i++) put(cyl(0.06, 0.066, 1.6, 10).scale(0.7, 1, 1).translate(WALL + 0.05, high + 0.8, z - long / 2 + 0.05 + i * 0.1), i % 2 ? '#a01f2c' : '#c22a38', 0.12);
  put(box(0.14, 0.13, long + 0.06).translate(WALL + 0.07, high + 1.6, z), '#ffcf3a', 0.05);
  const shell = (d, tall, colour) => {
    put(cyl(d.r, d.r, tall, 28).translate(d.x, d.y - tall / 2 - 0.004, d.z), colour, 0.04);
    put(cyl(d.r - 0.008, d.r - 0.008, 0.006, 28).translate(d.x, d.y - 0.002, d.z), '#f6f0e0', 0.02);
    for (const y of [d.y - 0.006, d.y - tall]) put(new THREE.TorusGeometry(d.r, 0.01, 6, 32).rotateX(Math.PI / 2).translate(d.x, y, d.z), '#d5dade', 0.02);
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; put(cyl(0.008, 0.008, d.y - high - 0.02, 6).translate(d.x + Math.sin(a) * d.r, high + (d.y - high) / 2 - 0.02, d.z + Math.cos(a) * d.r), '#c9ced2', 0); }
  };
  const [big, snare, deep, plate] = DRUMS;
  shell(big, 0.3, '#2b7fd0');
  shell(snare, 0.1, '#ffcf3a');
  shell(deep, 0.2, '#2b7fd0');
  put(cyl(0.008, 0.008, plate.y - high, 8).translate(plate.x, high + (plate.y - high) / 2, plate.z), '#c9ced2', 0);
  put(cyl(0.03, plate.r, 0.022, 30).rotateZ(-0.12).translate(plate.x, plate.y - 0.008, plate.z), '#e2b43a', 0.05);
  // Krakken bak trommene, stativet til mikrofonen, og høyttaleren.
  put(cyl(0.15, 0.14, 0.06, 22).translate(WALL + 0.36, high + 0.2, 12.95), '#22292c', 0.05);
  put(cyl(0.025, 0.1, 0.18, 12).translate(WALL + 0.36, high + 0.09, 12.95), '#c9ced2', 0);
  const { home: [mx, my, mz] } = PROPS.find((p) => p.voice === 'mik');
  put(cyl(0.11, 0.12, 0.02, 22).translate(mx - 0.04, high + 0.01, mz), '#22292c', 0);
  put(cyl(0.009, 0.009, my - high - 0.02, 8).translate(mx - 0.04, high + (my - high) / 2, mz), '#c9ced2', 0);
  put(new THREE.TorusGeometry(0.024, 0.006, 6, 16, 4.4).rotateY(Math.PI / 2).translate(mx - 0.04, my, mz), '#22292c', 0);
  put(box(0.3, 0.44, 0.32).translate(WALL + 0.28, high + 0.22, 12.12), '#22292c', 0.05);
  for (const [y, r] of [[0.15, 0.1], [0.33, 0.055]]) {
    put(cyl(r, r, 0.012, 24).rotateZ(Math.PI / 2).translate(WALL + 0.435, high + y, 12.12), '#565d62', 0);
    put(cyl(r * 0.55, r * 0.8, 0.016, 20).rotateZ(-Math.PI / 2).translate(WALL + 0.44, high + y, 12.12), '#15191b', 0);
  }
}

// Menyen på veggen over komfyren. Det koster bananer.
function menu() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 300 });
  const pen = canvas.getContext('2d');
  blank(pen, 512, 300);
  write(pen, 'MENU', 256, 44, 50, WARN, { align: 'center', weight: 800 });
  [['APE BURGER', 3], ['MONKEY SHAKE', 2], ['CAKE', 2], ['MYSTERY EGG', 1]].forEach(([food, price], i) => {
    write(pen, food, 28, 104 + i * 50, 36, LAMP, { weight: 700 });
    for (let k = 0; k < price; k++) {
      pen.strokeStyle = '#ffcf2a';
      pen.lineWidth = 9;
      pen.lineCap = 'round';
      pen.beginPath();
      pen.arc(464 - k * 36, 92 + i * 50, 15, 0.35, 2.5);
      pen.stroke();
    }
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.586), new THREE.MeshBasicMaterial({ map }));
  mesh.rotation.y = Math.PI / 2;
  mesh.position.set(WALL + 0.07, 1.2, STOVE.z);
  return mesh;
}

const [tip, ahead, mouth] = Array.from({ length: 3 }, () => new THREE.Vector3());

export class Corners {
  // toys er lekene i leker.js, og alt ligger i gruppen til lobbyen.
  constructor(toys) {
    const { game, group } = toys;
    Object.assign(this, { toys, game, group, last: {}, wait: 0, ate: new Map() });
    const parts = [];
    const put = (g, colour, uneven = 0.08) => parts.push(paint(g, colour, uneven));
    kitchen(put);
    stage(put);
    this.set = new THREE.Mesh(mergeGeometries(parts), roomPaint());
    this.menu = menu();
    group.add(this.set, this.menu);
  }

  // Kalles fra leker.js. palms er håndflatene, og head er hodet.
  update(delta, palms, head) {
    this.wait -= delta;
    const { toys } = this;
    // Fra stua er maten på disken for liten til å ses. bakvegg.js styrer visible, så dette går på laget.
    const near = head.x > WALL - 0.1;
    for (const t of toys.toys) if (t.home) t.mesh.layers.mask = near || t.at.x < WALL + 0.1 ? 1 : 0;
    this.menu.layers.mask = near ? 1 : 0;
    for (const [side, palm] of Object.entries(palms)) {
      const t = toys.held[side];
      tip.copy(palm);
      if (t?.stick) tip.add(ahead.set(0, 0, REACH).applyQuaternion(t.mesh.quaternion));
      this.strike(side, tip, delta, side);
    }
    for (const t of toys.toys) if (!t.rest && !toys.holder(t)) this.strike(t.i, t.at, delta); else delete this.last[t.i];
    this.eat(head);
  }

  // Tromma du ser på når du er på skjerm. Du kan slå med tom hånd eller med en stikke.
  aimed(head, ray, held) {
    if (held && !held.stick) return null;
    const off = (d) => ray.distanceToPoint(mouth.set(d.x, d.y, d.z));
    return DRUMS.map((d, i) => ({ ...d, i })).filter((d) => off(d) < d.r && mouth.distanceTo(head) < SEES).sort((a, b) => off(a) - off(b))[0] ?? null;
  }

  // Går punktet ned gjennom skinnet, er det et slag.
  strike(who, at, delta, side) {
    const was = this.last[who];
    this.last[who] = { x: at.x, y: at.y, z: at.z };
    if (!was) return;
    const fast = (was.y - at.y) / Math.max(delta, 0.001);
    if (fast < QUICK || fast > 30) return;
    const i = DRUMS.findIndex((d) => was.y > d.y && at.y <= d.y + 0.004 && Math.hypot(at.x - d.x, at.z - d.z) < d.r + 0.03);
    if (i < 0) return;
    this.hit(i, Math.min(1, 0.3 + fast / 5), true);
    if (side) this.game.shudder?.(0.35 + 0.1 * Math.min(4, fast), 45, side);
  }

  hit(i, force, mine = false) {
    const d = DRUMS[i];
    if (!d || !(force >= 0 && force <= 1)) return;
    drum(this.game.sound, this.group.localToWorld(mouth.set(d.x, d.y, d.z)).toArray(), d.kind, force);
    if (mine) this.toys.net.struck(i, force);
    if (!this.game.inVR) this.game.marks?.mark('treff', this.group.localToWorld(mouth.set(d.x, d.y + 0.03, d.z)).clone(), { big: 0.7 }); // slaget synes også
  }

  // Maten du holder foran munnen, blir spist, og mikrofonen gjør at du synger. På skjerm er det et klikk.
  eat(head) {
    if (!this.game.inVR || this.wait > 0) return;
    mouth.copy(head).setY(head.y - 0.09);
    const { held } = this.toys;
    const side = ['L', 'R'].find((k) => held[k] && (held[k].food || held[k].voice === 'mik') && held[k].at.distanceTo(mouth) < 0.21);
    if (side) this.use(held[side], side);
  }

  // Svarer om dette er noe man kan bruke. Etter tre biter ligger det en ny på disken.
  use(t, side = 'R') {
    const { game, toys } = this;
    if (!t.food && t.voice !== 'mik') return false;
    if (this.wait > 0) return true;
    if (t.voice === 'mik') {
      this.wait = 1.6;
      game.sound?.from('sjimp-glad', this.group.localToWorld(mouth.copy(t.at)).toArray(), { level: 1.1, rate: 0.9 + 0.3 * Math.random(), reach: 7 });
      return true;
    }
    this.wait = 0.6;
    t.eaten = (t.eaten ?? 0) + 1;
    this.munch(t);
    game.shudder?.(0.3, 60, side);
    if (t.eaten > 2) { toys.held[side] = null; toys.home(t); t.rest = 1; }
    t.mesh.scale.setScalar(1 - 0.18 * t.eaten);
    toys.net.touch(t);
    return true;
  }

  munch(t) {
    const { sound } = this.game;
    const at = this.group.localToWorld(mouth.copy(t.at)).toArray();
    if (t.food === 'sug') tone(sound, at, { type: 'sawtooth', from: 150, to: 420, long: 0.3, level: 0.12 });
    else sound?.from('bit', at, { level: 0.7, rate: 1.15 });
  }

  dispose() {
    this.set.geometry.dispose();
    this.menu.geometry.dispose();
    this.menu.material.map.dispose();
    this.menu.material.dispose();
  }
}

// --- Lyden, laget her og nå ---

function tone(sound, at, { type = 'sine', from, to, long, level }) {
  const { context } = sound ?? {};
  if (!context || context.state === 'closed') return;
  const now = context.currentTime;
  const [note, gain, panner] = [new OscillatorNode(context, { type, frequency: from }), new GainNode(context, { gain: level }), sound.way(at, 6)];
  note.frequency.exponentialRampToValueAtTime(to, now + long * 0.6);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + long);
  note.connect(gain).connect(panner);
  note.start(now);
  note.stop(now + long + 0.02);
  note.onended = () => panner.disconnect();
}

let hiss = null;
function noise(sound, at, { type, pitch, long, level }) {
  const { context } = sound ?? {};
  if (!context || context.state === 'closed') return;
  if (hiss?.sampleRate !== context.sampleRate) {
    hiss = new AudioBuffer({ length: context.sampleRate, sampleRate: context.sampleRate });
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const now = context.currentTime;
  const [source, filter, gain, panner] = [new AudioBufferSourceNode(context, { buffer: hiss, loop: true }), new BiquadFilterNode(context, { type, frequency: pitch, Q: 0.7 }), new GainNode(context, { gain: level }), sound.way(at, 6)];
  gain.gain.exponentialRampToValueAtTime(0.0008, now + long);
  source.connect(filter).connect(gain).connect(panner);
  source.start(now, Math.random() * 0.5);
  source.stop(now + long + 0.02);
  source.onended = () => panner.disconnect();
}

function drum(sound, at, kind, force) {
  if (kind === 'stor') { tone(sound, at, { from: 130, to: 44, long: 0.42, level: 1.3 * force }); noise(sound, at, { type: 'lowpass', pitch: 900, long: 0.05, level: 0.4 * force }); }
  if (kind === 'skarp') { tone(sound, at, { type: 'triangle', from: 240, to: 160, long: 0.14, level: 0.5 * force }); noise(sound, at, { type: 'highpass', pitch: 1500, long: 0.2, level: 0.6 * force }); }
  if (kind === 'dyp') tone(sound, at, { from: 170, to: 80, long: 0.4, level: 1.1 * force });
  if (kind === 'fat') { noise(sound, at, { type: 'highpass', pitch: 5500, long: 1.1, level: 0.42 * force }); tone(sound, at, { type: 'square', from: 3300, to: 3100, long: 0.25, level: 0.03 * force }); }
  if (kind === 'bjelle') { tone(sound, at, { from: 2100, to: 2096, long: 1.2, level: 0.4 * force }); tone(sound, at, { from: 5650, to: 5640, long: 0.5, level: 0.13 * force }); }
}
