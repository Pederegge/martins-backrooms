// Kjøkkenet og scenen i portalhallen, til å leke at dere har restaurant og band. Alt som kan holdes, er leker i leker.js: maten, stekepanna,
// instrumentene og trommestikkene. Trommene, tangentene og bjella lyder når noe treffer dem, og de andre i rommet hører det.
// Scenen og det som står på den, er i scene.js, og lydene i bandlyd.js.
// Målene er lobbyens egne, se plantegning.js. Begge krokene står langs veggen mot stua, med ryggen til den.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { Beat, banana, drum, key, strum, tone } from './bandlyd.js';
import { RACKETS, TABLE, buildTable } from './bordtennis.js';
import { paint } from './formfarge.js';
import { roomPaint } from './hatter.js';
import { HALL } from './plantegning.js';
import { CHROME, EMBER, FOOD, LACQUER, PLASTIC, VINYL, WOOD, block, madeOf } from './stoffer.js';
import { BAND, DRUMKIT, GEAR, MIC, SPEAKER, STAGE, STAGE_BLOCKS, STRINGS, StageLights, buildStage } from './scene.js';
import { PALE as LAMP, SUN as WARN, backdrop, headline, write } from './tavlestil.js';

const WALL = HALL.x[0] + 0.04;
const TOP = 0.5;                                  // høyden på disken. Øynene er 75 cm over gulvet
const DESK = { x: 6.5, z: 9.9, wide: 0.46, long: 2.7 };
const STOVE = { x: WALL + 0.24, z: 9.3, wide: 0.44, long: 1.1 };
const STOOLS = [9, 9.9, 10.8].map((z) => ({ x: 7.12, z }));
const [QUICK, SOFT] = [0.7, 0.3];                  // så fort må noe slå, i meter i sekundet, og det som kan trykkes rolig på
const STRUM = 0.45;                               // så fort må hånda gå over strengene
const SHAKE = 0.9;                                // og så fort må et rytmeegg gå når det snur
const CHEERS = 2.5;                               // sekunder mellom hver gang publikum jubler
const SEES = 2.2;                                 // så nær må du være på skjermen

const cyl = (top, low, high, n = 20) => new THREE.CylinderGeometry(top, low, high, n);
const box = (...size) => new THREE.BoxGeometry(...size);

// --- Det man kan holde. Der du holder, er i midten av formen, og det peker mot z ---

// Salatbladet stikker ut under brødet og bølger i kanten.
function lettuce() {
  const g = new THREE.RingGeometry(0.02, 0.09, 40, 3).rotateX(-Math.PI / 2);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) { const [x, z] = [at.getX(i), at.getZ(i)]; const [r, a] = [Math.hypot(x, z), Math.atan2(z, x)]; at.setY(i, 0.014 + 0.011 * Math.sin(a * 9) * Math.max(0, (r - 0.05) / 0.04)); }
  g.computeVertexNormals();
  return g;
}

const burger = () => [
  paint(new THREE.SphereGeometry(0.075, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1).translate(0, 0.02, 0), '#d98e3c', 0.05, FOOD),
  ...Array.from({ length: 11 }, (_, i) => { const [a, r] = [i * 2.4, 0.012 + 0.015 * Math.sqrt(i)]; return paint(new THREE.SphereGeometry(0.0055, 6, 4).translate(Math.sin(a) * r, 0.02 + 0.056 * Math.sqrt(1 - (r / 0.078) ** 2), Math.cos(a) * r), '#fff0c8', 0); }),
  paint(lettuce(), '#5fae3a', 0.1, FOOD),
  paint(box(0.125, 0.007, 0.125).rotateY(0.4).translate(0, 0.005, 0), '#ffc52e', 0, PLASTIC),
  paint(cyl(0.077, 0.077, 0.022, 20).translate(0, -0.01, 0), '#5a2d17', 0.12, FOOD),
  paint(cyl(0.073, 0.066, 0.026, 20).translate(0, -0.034, 0), '#cf8536', 0.05, FOOD),
];

const shake = () => [
  paint(cyl(0.048, 0.034, 0.12, 20).translate(0, 0, 0), (x, y) => (Math.abs(y) < 0.026 ? '#ff5a86' : '#fff3e4'), 0.03, PLASTIC),
  paint(new THREE.SphereGeometry(0.047, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.9, 1).translate(0, 0.06, 0), '#ffe9f0', 0.04, FOOD),
  paint(new THREE.SphereGeometry(0.014, 10, 8).translate(0.008, 0.108, 0), '#e0243a', 0, PLASTIC),
  paint(cyl(0.006, 0.006, 0.13, 8).rotateZ(-0.25).translate(-0.022, 0.11, 0.012), '#36b7ff', 0, PLASTIC),
];

const cake = () => {
  const slice = new THREE.CylinderGeometry(0.13, 0.13, 0.026, 8, 1, false, -0.35, 0.7);
  const layer = (y, colour, tall = 1) => paint(slice.clone().scale(1, tall, 1).translate(0, y, -0.08), colour, 0.05, FOOD);
  return [layer(-0.04, '#f4c04a'), layer(-0.014, '#fff1d8'), layer(0.012, '#f4c04a'), layer(0.03, '#7a4323', 0.5), paint(new THREE.SphereGeometry(0.018, 12, 8).translate(0, 0.05, 0.01), '#e0243a', 0, PLASTIC)];
};

const pan = () => [
  paint(cyl(0.017, 0.014, 0.17, 10).rotateX(Math.PI / 2), '#23201e', 0.05, VINYL),
  paint(cyl(0.13, 0.112, 0.014, 28).translate(0, 0, 0.2), '#3a3f43', 0.05, LACQUER),
  paint(new THREE.TorusGeometry(0.13, 0.008, 6, 32).rotateX(Math.PI / 2).translate(0, 0.016, 0.2), '#565d62', 0.05, CHROME),
  paint(new THREE.SphereGeometry(0.075, 20, 8).scale(1, 0.09, 0.85).translate(0.01, 0.01, 0.2), '#fdfaf0', 0.02, PLASTIC),   // speilegget
  paint(new THREE.SphereGeometry(0.028, 14, 8).scale(1, 0.55, 1).translate(0.018, 0.018, 0.195), '#ffb81c', 0, PLASTIC),
];

const REACH = 0.3; // fra hånda til tuppen av stikka
const stick = () => [
  paint(cyl(0.008, 0.011, 0.38, 8).rotateX(Math.PI / 2).translate(0, 0, 0.1), '#e2b06a', 0.05, WOOD),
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
  MIC,
  { make: stick, r: 0.02, spring: 0.4, voice: 'pinne', flat: true, stick: true, home: [DRUMKIT[0].x - 0.1, 0.51, DRUMKIT[0].z - 0.06], hangs: true, turn: -Math.PI / 2 },
  { make: stick, r: 0.02, spring: 0.4, voice: 'pinne', flat: true, stick: true, home: [DRUMKIT[0].x - 0.1, 0.51, DRUMKIT[0].z + 0.06], hangs: true, turn: -Math.PI / 2 },
  ...GEAR, // nye ting settes bakerst, for vennene kjenner dem på nummeret
  ...RACKETS,
];

// --- Det man slår på, i den rekkefølgen vennene kjenner dem. Nye settes bakerst ---
const DRUMS = [
  ...DRUMKIT,
  { kind: 'bjelle', x: 6.6, y: on(0.075), z: 11.05, r: 0.075, verb: 'Ring' },
  ...BAND,
];
const indexOf = (kind) => DRUMS.findIndex((d) => d.kind === kind);

// Det som står i veien for deg og lekene: midten, størrelsen og høyden. open stopper kroppen din, men ikke hendene, se moebler.js.
export const BLOCKS = [
  { x: DESK.x, z: DESK.z, wide: DESK.wide, deep: DESK.long, high: TOP, open: true },
  { x: STOVE.x, z: STOVE.z, wide: STOVE.wide, deep: STOVE.long, high: TOP, open: true },
  ...STAGE_BLOCKS,
  TABLE,
];

// Krakkene er 32 cm høye, og scenen 14. Du løftes mykt opp når du går inn på dem. x og z er i lobbyens mål.
const SEAT = 0.3;
export function raised(x, z) {
  let up = STAGE.high * THREE.MathUtils.smoothstep(Math.min(STAGE.wide / 2 - Math.abs(x - STAGE.x), STAGE.long / 2 - Math.abs(z - STAGE.z)), -0.05, 0.1);
  for (const s of STOOLS) up = Math.max(up, SEAT * (1 - THREE.MathUtils.smoothstep(Math.hypot(x - s.x, z - s.z), 0.16, 0.4)));
  return up;
}

// Setet på krakken: putet på toppen, med en søm rundt og en knapp i midten.
const cushion = () => new THREE.LatheGeometry([[0, 0.052], [0.018, 0.054], [0.03, 0.066], [0.09, 0.076], [0.145, 0.07], [0.172, 0.055], [0.18, 0.035], [0.172, 0.012], [0.17, 0]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 30);

function kitchen(put) {
  // Disken: benkeplata er rød, og fronten er rutete som på en ordentlig diner.
  put(block(DESK.wide + 0.08, 0.045, DESK.long + 0.08, 0.014).translate(DESK.x, TOP - 0.022, DESK.z), '#c8362c', 0.04, PLASTIC);
  put(box(DESK.wide + 0.095, 0.018, DESK.long + 0.095).translate(DESK.x, TOP - 0.03, DESK.z), '#d5dade', 0.03);
  put(box(DESK.wide - 0.06, TOP - 0.05, DESK.long - 0.06).translate(DESK.x, (TOP - 0.05) / 2, DESK.z), '#7e8b90', 0.06, LACQUER);
  // Endene er kledd med riflet stål, og langs gulvet går det en mørk sokkel.
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) put(cyl(0.024, 0.024, TOP - 0.11, 8).scale(1, 1, 0.45).translate(DESK.x - 0.18 + i * 0.045, 0.07 + (TOP - 0.11) / 2, DESK.z + s * (DESK.long / 2 - 0.03)), '#c9ced2');
  put(box(DESK.wide - 0.02, 0.05, DESK.long - 0.02).translate(DESK.x, 0.025, DESK.z), '#22292c', 0.04);
  const n = 18, w = (DESK.long - 0.06) / n;
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) put(box(0.012, 0.118, w).translate(DESK.x + DESK.wide / 2 - 0.026, 0.1 + k * 0.118, DESK.z - (DESK.long - 0.06) / 2 + (i + 0.5) * w), (i + k) % 2 ? '#f3ead6' : '#22292c', 0.05, PLASTIC);
  for (const { x, z } of STOOLS) {
    put(cyl(0.15, 0.17, 0.022, 24).translate(x, 0.011, z), '#c9ced2');
    put(cyl(0.03, 0.03, 0.26, 12).translate(x, 0.14, z), '#c9ced2');
    put(cushion().translate(x, 0.26, z), '#c8362c', 0.05, VINYL);
    put(new THREE.TorusGeometry(0.11, 0.007, 6, 26).rotateX(Math.PI / 2).translate(x, 0.12, z), '#c9ced2', 0);
    put(new THREE.TorusGeometry(0.178, 0.012, 6, 30).rotateX(Math.PI / 2).translate(x, 0.275, z), '#e4e8ea', 0.03);
  }
  // Komfyren med to plater, og hylla over med tallerkener og glass.
  put(block(STOVE.wide, TOP - 0.05, STOVE.long, 0.014).translate(STOVE.x, (TOP + 0.01) / 2, STOVE.z), '#dfe3e0', 0.03, PLASTIC);
  put(box(STOVE.wide - 0.05, 0.04, STOVE.long - 0.04).translate(STOVE.x, 0.02, STOVE.z), '#22292c', 0.03);
  put(box(STOVE.wide + 0.02, 0.024, STOVE.long + 0.02).translate(STOVE.x, TOP - 0.012, STOVE.z), '#2c3134', 0.03);
  put(block(0.016, 0.3, 0.7, 0.006).translate(STOVE.x + STOVE.wide / 2 + 0.004, 0.22, STOVE.z), '#eef0ea', 0.02, PLASTIC); // døra, med glødende ovn bak glasset
  put(block(0.012, 0.2, 0.52, 0.004).translate(STOVE.x + STOVE.wide / 2 + 0.012, 0.2, STOVE.z), '#1b1512', 0, PLASTIC);
  for (let i = 0; i < 3; i++) put(box(0.003, 0.006, 0.44).translate(STOVE.x + STOVE.wide / 2 + 0.0185, 0.14 + i * 0.055, STOVE.z), ['#ff7a2a', '#8a3414', '#5a2410'][i], 0, EMBER);
  for (const s of [-1, 1]) put(cyl(0.008, 0.008, 0.035, 8).rotateZ(Math.PI / 2).translate(STOVE.x + STOVE.wide / 2 + 0.022, 0.37, STOVE.z + s * 0.26), '#c9ced2', 0);
  put(cyl(0.012, 0.012, 0.6, 8).rotateX(Math.PI / 2).translate(STOVE.x + STOVE.wide / 2 + 0.03, 0.37, STOVE.z), '#c9ced2', 0);
  for (const s of [-1, 1]) for (const [r, c] of [[0.14, '#4a1c12'], [0.115, '#f0552a'], [0.085, '#4a1c12'], [0.06, '#f0552a'], [0.03, '#4a1c12']]) put(cyl(r, r, 0.006, 24).translate(STOVE.x, TOP + 0.003 + (0.14 - r) * 0.02, STOVE.z + s * 0.3 + 0.04), c, 0, c === '#f0552a' ? EMBER : LACQUER);
  for (let i = 0; i < 4; i++) { const at = [STOVE.x + STOVE.wide / 2, 0.435, STOVE.z - 0.3 + i * 0.2]; put(cyl(0.026, 0.026, 0.006, 16).rotateZ(Math.PI / 2).translate(at[0] + 0.004, at[1], at[2]), '#c9ced2', 0); put(cyl(0.016, 0.02, 0.026, 14).rotateZ(-Math.PI / 2).translate(at[0] + 0.018, at[1], at[2]), '#c8362c', 0, PLASTIC); put(box(0.004, 0.018, 0.004).rotateX(i * 0.8).translate(at[0] + 0.032, at[1], at[2]), '#fff1d8', 0); }
  const sz = 10.75;
  for (const y of [0.55, 0.95]) { put(block(0.24, 0.028, 1.1, 0.006).translate(WALL + 0.12, y, sz), '#8a5c34', 0.15); for (const s of [-1, 1]) { put(box(0.2, 0.014, 0.02).translate(WALL + 0.1, y - 0.02, sz + s * 0.42), '#565d62', 0); put(box(0.014, 0.12, 0.02).translate(WALL + 0.012, y - 0.07, sz + s * 0.42), '#565d62', 0); put(box(0.014, 0.17, 0.016).rotateZ(-0.95).translate(WALL + 0.075, y - 0.065, sz + s * 0.42), '#565d62', 0); } }
  for (let i = 0; i < 6; i++) put(cyl(0.085, 0.05, 0.012, 20).translate(WALL + 0.12, 0.572 + i * 0.014, sz - 0.35), i % 2 ? '#f3ead6' : '#e8dcc0', 0.02, PLASTIC);
  for (let i = 0; i < 4; i++) put(cyl(0.032, 0.026, 0.09, 14).translate(WALL + 0.12, 0.61, sz - 0.1 + i * 0.13), ['#36b7ff', '#ff5a86', '#f2b92e', '#5fd08a'][i], 0.03, PLASTIC);
  for (const [i, c] of ['#d8332a', '#ffcf2a', '#5b8f2f'].entries()) { // flaskene med saus
    put(cyl(0.034, 0.034, 0.12, 14).translate(WALL + 0.12, 1.022, sz - 0.3 + i * 0.12), c, 0.03, PLASTIC);
    put(cyl(0.006, 0.026, 0.05, 12).translate(WALL + 0.12, 1.107, sz - 0.3 + i * 0.12), c, 0.03, PLASTIC);
  }
  for (let i = 0; i < 5; i++) put(new THREE.TorusGeometry(0.075, 0.018, 7, 14, 1.9).rotateY(Math.PI / 2 + i * 0.24 - 0.4).rotateX(0.4).translate(WALL + 0.13, 1.0, sz + 0.28), '#ffcf2a', 0.05, FOOD);
  // Bjella på disken.
  const bell = DRUMS.find((d) => d.kind === 'bjelle');
  put(cyl(0.062, 0.066, 0.014, 24).translate(bell.x, TOP + 0.007, bell.z), '#22292c', 0);
  put(new THREE.SphereGeometry(0.054, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(bell.x, TOP + 0.016, bell.z), '#ffc93a', 0.03);
  put(cyl(0.008, 0.008, 0.016, 8).translate(bell.x, TOP + 0.075, bell.z), '#fff1d8', 0);
}

// Menyen på veggen over komfyren. Det koster bananer.
function menu() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 300 });
  const pen = canvas.getContext('2d');
  backdrop(pen, 512, 300, WARN);
  headline(pen, 'MENU', 256, 44, 56, WARN);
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

const [tip, ahead, mouth, over] = Array.from({ length: 4 }, () => new THREE.Vector3());

export class Corners {
  // toys er lekene i leker.js, og alt ligger i gruppen til lobbyen.
  constructor(toys) {
    const { game, group } = toys;
    Object.assign(this, { toys, game, group, last: {}, wait: 0, ate: new Map(), beat: new Beat(), strums: 0, cheer: 0, swing: {}, pick: {} });
    const parts = [];
    const put = (g, colour, uneven = 0.08, stuff = madeOf(colour)) => parts.push(paint(g, colour, uneven, stuff));
    kitchen(put);
    buildStage(put);
    buildTable(put);
    this.set = new THREE.Mesh(mergeGeometries(parts), roomPaint());
    this.menu = menu();
    group.add(this.set, this.menu);
    this.lights = new StageLights(group);
  }

  // Kalles fra leker.js. palms er håndflatene, og head er hodet.
  update(delta, palms, head) {
    this.wait -= delta;
    this.cheer -= delta;
    this.beat.update();
    const { toys } = this;
    // Fra stua er maten på disken for liten til å ses. bakvegg.js styrer visible, så dette går på laget.
    const near = head.x > WALL - 0.1;
    for (const t of toys.toys) if (t.home) t.mesh.layers.mask = near || t.at.x < WALL + 0.1 ? 1 : 0; else t.mesh.layers.mask = t.at.distanceTo(head) < 10 ? 1 : 0;
    this.menu.layers.mask = near ? 1 : 0;
    this.lights.update(delta, this.beat.on ? this.beat.step : null, near);
    for (const [side, palm] of Object.entries(palms)) {
      const t = toys.held[side];
      tip.copy(palm);
      if (t?.stick) tip.add(ahead.set(0, 0, REACH).applyQuaternion(t.mesh.quaternion));
      this.strike(side, tip, delta, side);
      if (t?.plays === 'gitar') this.strings(side, t, palms, delta);
      else if (t?.plays === 'riste') this.shake(side, t, delta);
    }
    for (const t of toys.toys) if (!t.rest && !toys.holder(t)) this.strike(t.i, t.at, delta); else delete this.last[t.i];
    this.eat(head);
  }

  // Tromma du ser på når du er på skjerm. Du kan slå med tom hånd eller med en stikke.
  aimed(head, ray, held) {
    const off = (d) => ray.distanceToPoint(mouth.set(d.x, d.y, d.z));
    return DRUMS.map((d, i) => ({ ...d, i })).filter((d) => !d.held && (!held || held.stick || d.button) && off(d) < d.r && mouth.distanceTo(head) < SEES).sort((a, b) => off(a) - off(b))[0] ?? null;
  }

  // Går punktet ned gjennom skinnet, er det et slag.
  strike(who, at, delta, side) {
    const was = this.last[who];
    this.last[who] = { x: at.x, y: at.y, z: at.z };
    if (!was) return;
    const fast = (was.y - at.y) / Math.max(delta, 0.001);
    if (fast < SOFT || fast > 30) return;
    const over = (d) => (d.half ? Math.abs(at.x - d.x) < d.half[0] + 0.02 && Math.abs(at.z - d.z) < d.half[1] : Math.hypot(at.x - d.x, at.z - d.z) < d.r + 0.03);
    const i = DRUMS.findIndex((d) => !d.held && was.y > d.y && at.y <= d.y + 0.004 && (d.soft || fast > QUICK) && over(d));
    if (i < 0) return;
    this.hit(i, Math.min(1, (DRUMS[i].soft ? 0.5 : 0.3) + fast / 5), true);
    if (side) this.game.shudder?.(0.35 + 0.1 * Math.min(4, fast), 45, side);
  }

  // Den andre hånda går over strengene. t er gitaren, og side hånda som holder i halsen.
  strings(side, t, palms, delta) {
    const left = side === 'L' ? 1 : 0;
    if ((t.eaten ?? 0) !== left) { t.eaten = left; this.toys.net.touch(t); }
    const hand = palms[side === 'L' ? 'R' : 'L'];
    const was = this.pick[side];
    if (!hand) { this.pick[side] = null; return; }
    over.copy(hand).sub(t.at).applyQuaternion(t.mesh.quaternion.clone().invert());
    if (left) over.x = -over.x;
    this.pick[side] = { y: over.y };
    if (!was || Math.abs(over.x - STRINGS) > 0.2 || Math.abs(over.z) > 0.2 || Math.sign(was.y) === Math.sign(over.y)) return;
    const fast = Math.abs(over.y - was.y) / Math.max(delta, 0.001);
    if (fast < STRUM || fast > 30) return;
    this.play(t, Math.min(1, 0.45 + fast / 5));
    this.game.shudder?.(0.4, 60, side === 'L' ? 'R' : 'L');
  }

  // Et rytmeegg lyder når det snur.
  shake(side, t, delta) {
    const was = this.swing[side];
    const speed = was ? t.at.clone().sub(was.at).divideScalar(Math.max(delta, 0.001)) : new THREE.Vector3();
    const top = Math.max(speed.length(), (was?.top ?? 0) * Math.exp(-delta * 9));
    this.swing[side] = { at: t.at.clone(), speed, top };
    if (!was || was.top < SHAKE || was.top > 30 || speed.dot(was.speed) > 0 || was.speed.lengthSq() < 0.01) return;
    this.swing[side].top = 0;
    this.play(t, Math.min(1, 0.25 + was.top / 5));
    this.game.shudder?.(0.25, 30, side);
  }

  // Spiller på noe du holder.
  play(t, force) { this.hit(indexOf(t.plays), force, true, t); }

  hit(i, force, mine = false, t = null) {
    const d = DRUMS[i];
    if (!d || !(force >= 0 && force <= 1)) return;
    const { game } = this;
    const { sound } = game;
    // Det som holdes, lyder der det er. Hører vi en venn spille, er det den vennen holder.
    const held = d.held && (t ?? this.toys.toys.find((o) => o.plays === d.kind && o.seat !== undefined) ?? this.toys.toys.find((o) => o.plays === d.kind));
    const spot = held ? held.at : mouth.set(d.x, d.y, d.z);
    const at = this.group.localToWorld(over.copy(spot)).toArray();
    if (d.kind === 'takt') force = this.turn(mine ? !this.beat.on : force > 0.5) ? 1 : 0.2;
    else if (d.kind === 'jubel') { if (this.cheer > 0) return; this.applaud(at); }
    else if (d.kind === 'tangent') key(sound, at, d.note, force);
    else if (d.kind === 'banan') banana(sound, at, d.note, force);
    else if (d.kind === 'gitar') strum(sound, at, this.beat.chord ?? Math.floor(this.strums++ / 4), force); // fire slag på hver akkord
    else drum(sound, at, d.kind, force);
    if (mine) this.toys.net.struck(i, force);
    if (!game.inVR && !held) game.marks?.mark('treff', this.group.localToWorld(mouth.set(d.x, d.y + 0.03, d.z)).clone(), { big: 0.7 }); // slaget synes også
  }

  // Slår trommene og bassen på eller av, og svarer med om de er på.
  turn(on) {
    const { sound } = this.game;
    sound?.once('knapp');
    if (on) this.beat.start(sound, this.group.localToWorld(mouth.set(...SPEAKER)).toArray()); else this.beat.stop();
    return on;
  }

  applaud(at) {
    this.cheer = CHEERS;
    const { sound, sparks } = this.game;
    sound?.from('jubel', at, { level: 0.9, reach: 7 });
    for (const s of [-1, 1]) {
      const from = this.group.localToWorld(new THREE.Vector3(STAGE.x + 1.1, STAGE.high + 0.9, STAGE.z + s * 1.6));
      sparks?.burst(26, 0, (d) => {
        d.at.copy(from);
        d.speed.set(Math.random() - 0.5, 0.5 + Math.random(), Math.random() - 0.5).multiplyScalar(4.5);
      });
    }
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
    if (t.racket) return toys.pong.click();
    if (t.plays) { this.play(t, 0.8); return true; }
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
    this.beat.stop();
    this.lights.dispose();
    this.set.geometry.dispose();
    this.menu.geometry.dispose();
    this.menu.material.map.dispose();
    this.menu.material.dispose();
  }
}
