// Scenen i portalhallen: trommer, piano, en marimba av bananer, gitar, rytmeegg av kokosnøtter, to mikrofoner og lys.
// På pulten foran er det to knapper: BEAT starter trommer og bass å spille til, med lys og speilkule, og CHEER får publikum til å juble.
// Målene er lobbyens egne, se plantegning.js. Bandet står med ryggen til veggen mot stua og ser ut på benken i hallen.
// Hvordan ting treffes og holdes, står i kroker.js og leker.js, og lydene i bandlyd.js.
import * as THREE from 'three';
import { BANANAS, KEYS } from './bandlyd.js';
import { paint } from './formfarge.js';
import { HALL } from './plantegning.js';
import { CHROME, CLOTH, EMBER, LACQUER, PLASTIC, VELVET, VINYL, WOOD, WOOD_X, block } from './stoffer.js';

const WALL = HALL.x[0] + 0.04;
export const STAGE = { x: WALL + 1.3, z: 13.7, wide: 2.6, long: 3.9, high: 0.14 };
const { z: MID, high: UP } = STAGE;
const [FRONT, LEFT, RIGHT] = [WALL + STAGE.wide, MID - STAGE.long / 2, MID + STAGE.long / 2];
const TRUSS = 2.95;                               // høyden på riggen med lyskasterne
const BALL = { x: WALL + 1.55, y: 2.98, z: MID, r: 0.22 };
export const SPEAKER = [FRONT - 0.3, 0.7, LEFT + 0.25]; // herfra kommer trommene når BEAT er på

const cyl = (top, low, high, n = 20) => new THREE.CylinderGeometry(top, low, high, n);
const box = (...size) => new THREE.BoxGeometry(...size);
const RAINBOW = ['#ff4d5e', '#ff8a34', '#ffd02e', '#6fd44a', '#2fc6a4', '#38a8ff', '#7d6bff', '#e25bd0'];

// --- Det man slår på. y er toppen, og r er hvor bredt det er. half er for det som er firkantet: halve lengden i x og z.
// soft er det man kan trykke rolig på, button det man kan trykke på mens man holder noe, og verb er det som står nederst på skjermen ---
export const DRUMKIT = [
  { kind: 'stor', x: WALL + 1.12, y: 0.48, z: MID - 0.05, r: 0.24 },
  { kind: 'skarp', x: WALL + 0.72, y: 0.44, z: MID - 0.45, r: 0.15 },
  { kind: 'dyp', x: WALL + 0.76, y: 0.42, z: MID + 0.41, r: 0.18 },
  { kind: 'fat', x: WALL + 1.15, y: 0.7, z: MID + 0.45, r: 0.2 },
];
const PIANO = { x: WALL + 1.1, y: UP + 0.48, z: LEFT + 0.66, wide: 0.3, key: 0.118 };
const FRUIT = { x: WALL + 1.1, y: UP + 0.46, z: RIGHT - 0.66, step: 0.165 };
const DESK = { x: FRONT - 0.32, y: UP + 0.5, z: MID + 0.62 };
export const BAND = [
  { kind: 'lys', x: WALL + 1.2, y: 0.6, z: MID - 0.38, r: 0.13 },
  { kind: 'hatt', x: WALL + 0.72, y: 0.62, z: MID - 0.72, r: 0.15 },
  ...KEYS.map((_, i) => ({ kind: 'tangent', note: i, x: PIANO.x, y: PIANO.y, z: PIANO.z + (i - (KEYS.length - 1) / 2) * PIANO.key, r: 0.09, half: [PIANO.wide / 2, PIANO.key / 2], soft: true, verb: 'Play' })),
  ...BANANAS.map((_, i) => ({ kind: 'banan', note: i, x: FRUIT.x, y: FRUIT.y, z: FRUIT.z + (i - (BANANAS.length - 1) / 2) * FRUIT.step, r: 0.1, half: [0.18, FRUIT.step / 2], soft: true, verb: 'Play' })),
  { kind: 'takt', x: DESK.x, y: DESK.y, z: DESK.z - 0.13, r: 0.085, soft: true, button: true, verb: 'Beat' },
  { kind: 'jubel', x: DESK.x, y: DESK.y, z: DESK.z + 0.13, r: 0.085, soft: true, button: true, verb: 'Cheer' },
  // Gitaren og rytmeeggene lyder der de er. De står her så vennene hører dem, og ingen kan slå på dem.
  { kind: 'gitar', held: true }, { kind: 'riste', held: true },
];

// --- Det man kan holde. Der du holder, er i midten av formen ---

const mic = () => [
  paint(cyl(0.022, 0.016, 0.16, 14).rotateX(Math.PI / 2), '#26282c', 0.05, LACQUER),
  paint(cyl(0.026, 0.026, 0.014, 14).rotateX(Math.PI / 2).translate(0, 0, 0.083), '#ffcf3a', 0, CHROME),
  paint(new THREE.SphereGeometry(0.036, 18, 12).translate(0, 0, 0.115), (x, y, z) => (Math.sin(x * 420) * Math.sin(y * 420) * Math.sin(z * 420) > 0 ? '#c3c9ce' : '#878e95'), 0, CHROME),
];

// Banangitaren. Du holder i halsen, og kroppen er til venstre for høyre hånd. I venstre hånd er den speilvendt, se poseOf().
export const STRINGS = 0.43;                      // så langt fra hånda klimprer du
const guitar = () => {
  const side = (z) => [
    paint(cyl(0.036, 0.036, 0.004, 22).rotateX(Math.PI / 2).translate(0.39, 0, z), '#2a1608', 0),
    paint(box(0.4, 0.034, 0.006).translate(0.13, 0, z * 0.62), '#4a2a16', 0.1, WOOD),
    paint(box(0.02, 0.09, 0.01).translate(0.53, 0, z), '#2a1608', 0),
    ...[-0.0105, -0.0035, 0.0035, 0.0105].map((y) => paint(box(0.68, 0.0022, 0.0022).translate(0.2, y, z * 1.15), '#fff6d8', 0)),
  ];
  const lobe = (r, x) => paint(cyl(r, r, 0.056, 30).rotateX(Math.PI / 2).translate(x, 0, 0), (px, py) => (Math.sin(px * 71 + 2) * Math.sin(py * 63 + 1) > 0.86 ? '#a86a1a' : '#ffd02e'), 0.05, PLASTIC);
  return [
    lobe(0.1, 0.36), lobe(0.135, 0.5), paint(box(0.12, 0.17, 0.054).translate(0.42, 0, 0), '#ffd02e', 0.05, PLASTIC),
    paint(cyl(0.02, 0.03, 0.06, 10).rotateZ(Math.PI / 2).translate(0.65, 0, 0), '#6b4a1c', 0.1, WOOD),
    paint(box(0.42, 0.034, 0.028).translate(0.1, 0, 0), '#7a4a26', 0.1, WOOD),
    paint(box(0.12, 0.06, 0.024).translate(-0.16, 0, 0), '#3f7a2c', 0.1, PLASTIC),
    ...[-1, 1].flatMap((s) => [-0.19, -0.13].map((x) => paint(new THREE.SphereGeometry(0.011, 8, 6).translate(x, s * 0.038, 0), '#e4e8ea', 0, CHROME))),
    ...side(0.03), ...side(-0.03),
  ];
};

const shaker = (stripe) => () => [
  paint(cyl(0.012, 0.014, 0.16, 10).rotateX(Math.PI / 2), '#c98f4e', 0.1, WOOD),
  paint(new THREE.SphereGeometry(0.058, 20, 14).scale(1, 1, 1.15).translate(0, 0, 0.125), (x, y, z) => (Math.abs(z - 0.125) < 0.014 ? '#fff1d8' : Math.abs(z - 0.125) < 0.032 ? stripe : '#6b4022'), 0.12, CLOTH),
];

const wood = { r: 0.03, spring: 0.35, voice: 'pinne', flat: true };
export const GEAR = [
  { make: mic, r: 0.03, spring: 0.3, voice: 'mik', flat: true, verb: 'Sing', home: [FRONT - 0.42, 0.72, MID - 0.05], hangs: true, turn: Math.PI / 2 },
  { make: guitar, r: 0.045, spring: 0.2, voice: 'pinne', flat: true, verb: 'Strum', plays: 'gitar', home: [WALL + 1.72, 0.86, LEFT + 1.12], hangs: true, turn: Math.PI / 2, lean: -Math.PI / 2 },
  { make: shaker('#ff4d5e'), ...wood, verb: 'Shake', plays: 'riste', home: [WALL + 1.78, UP + 0.4, RIGHT - 0.95], hangs: true, turn: Math.PI / 2 },
  { make: shaker('#38a8ff'), ...wood, verb: 'Shake', plays: 'riste', home: [WALL + 1.78, UP + 0.4, RIGHT - 1.12], hangs: true, turn: Math.PI / 2 },
];
export const MIC = { make: mic, r: 0.03, spring: 0.3, voice: 'mik', flat: true, verb: 'Sing', home: [FRONT - 0.42, 0.72, MID - 0.55], hangs: true, turn: Math.PI / 2 };

// Hvor langt det er fra et punkt eller en stråle til leken. Gitaren henger i halsen, og man tar gjerne i kroppen.
const [neck, spot] = [new THREE.Vector3(), new THREE.Vector3()];
export function gapTo(t, far) {
  if (!t.lean) return far(t.at);
  neck.set(1, 0, 0).applyQuaternion(t.mesh.quaternion);
  return Math.min(...[0, 0.15, 0.3, 0.45].map((along) => far(spot.copy(t.at).addScaledVector(neck, along))));
}

// Gitaren er speilvendt i venstre hånd, så kroppen er foran deg da også. eaten brukes til å si det til vennene.
export const sizeOf = (t) => (t.plays === 'gitar' ? [t.eaten ? -1 : 1, 1, 1] : [1, 1, 1].map((s) => s - 0.18 * (t.eaten ?? 0)));

// Det som står i veien. open stopper kroppen din, men ikke hendene, se moebler.js.
export const STAGE_BLOCKS = [
  { x: WALL + 1.02, z: MID, wide: 0.6, deep: 1.25, high: 0.44, open: true },
  { x: PIANO.x, z: PIANO.z, wide: PIANO.wide, deep: KEYS.length * PIANO.key + 0.1, high: PIANO.y - 0.02, open: true },
  { x: FRUIT.x, z: FRUIT.z, wide: 0.3, deep: BANANAS.length * FRUIT.step, high: FRUIT.y - 0.06, open: true },
  { x: DESK.x, z: DESK.z, wide: 0.2, deep: 0.48, high: DESK.y - 0.03, open: true },
  ...[LEFT + 0.25, RIGHT - 0.25].map((z) => ({ x: FRONT - 0.26, z, wide: 0.34, deep: 0.36, high: UP + 0.86 })),
];

// Ved siden av scenen, der portalen til Boss rush sto før: kassene bandet frakter utstyret i, og en stor stjerne med lyspærer på veggen over.
export const CASES = [
  { x: WALL + 0.36, z: 16.95, wide: 0.5, deep: 1.06, low: 0.07, high: 0.5, turn: 0.05, colour: '#1f5f8c' },
  { x: WALL + 0.36, z: 17.16, wide: 0.42, deep: 0.56, low: 0.51, high: 0.26, turn: -0.14, colour: '#b8322c' },
];
STAGE_BLOCKS.push({ x: CASES[0].x, z: CASES[0].z, wide: 0.54, deep: 1.1, high: 0.52 });
const STAR = { y: 1.72, z: 16.8, r: 0.56, inner: 0.27 };

function buildBackstage(put) {
  const steel = '#c9ced2', dark = '#22292c';
  for (const { x, z, wide, deep, low, high, turn, colour } of CASES) {
    const add = (g, ...paints) => put(g.rotateY(turn).translate(x, 0, z), ...paints);
    const [w, d, seam] = [wide / 2, deep / 2, low + high * 0.7];
    add(block(wide - 0.016, high, deep - 0.016, 0.012).translate(0, low + high / 2, 0), colour, 0.12, VINYL);
    // Aluminium langs alle kantene, og sprekken der lokket løftes av.
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      add(block(0.032, high + 0.008, 0.032, 0.007).translate(s * (w - 0.014), low + high / 2, t * (d - 0.014)), steel, 0.06);
      add(block(0.032, 0.032, deep, 0.007).translate(s * (w - 0.014), low + high / 2 + t * (high / 2 - 0.012), 0), steel, 0.06);
      add(block(wide, 0.032, 0.032, 0.007).translate(0, low + high / 2 + t * (high / 2 - 0.012), s * (d - 0.014)), steel, 0.06);
      for (const y of [low + 0.012, low + high - 0.012]) add(new THREE.SphereGeometry(0.032, 10, 7).translate(s * (w - 0.018), y, t * (d - 0.018)), steel, 0.03, CHROME);
    }
    for (const t of [-1, 1]) add(box(wide + 0.004, 0.012, deep + 0.004).translate(0, seam + t * 0.009, 0), steel, 0.04);
    add(box(wide + 0.006, 0.005, deep + 0.006).translate(0, seam, 0), '#0c0f11', 0);
    // Vrilåsene og håndtaket foran.
    for (const t of deep > 0.8 ? [-0.36, 0.36] : [-0.19, 0.19]) {
      add(block(0.012, 0.1, 0.09, 0.004).translate(w + 0.001, seam, t), dark, 0);
      add(block(0.014, 0.074, 0.05, 0.005).translate(w + 0.006, seam, t), steel, 0.03, CHROME);
      add(box(0.02, 0.012, 0.042).rotateX(0.5).translate(w + 0.015, seam, t), steel, 0);
    }
    const grip = low + high * 0.36;
    add(block(0.012, 0.11, 0.19, 0.004).translate(w + 0.001, grip, 0), dark, 0);
    for (const t of [-1, 1]) add(cyl(0.009, 0.009, 0.03, 8).rotateZ(Math.PI / 2).translate(w + 0.014, grip + 0.012, t * 0.06), steel, 0);
    add(cyl(0.012, 0.012, 0.13, 10).rotateX(Math.PI / 2).translate(w + 0.028, grip + 0.012, 0), dark, 0.05, VINYL);
    // Et klistremerke med en banan på den ene siden av håndtaket.
    if (deep > 0.8) {
      add(cyl(0.075, 0.075, 0.003, 26).rotateZ(Math.PI / 2).translate(w - 0.004, grip, 0.3), '#fff1d8', 0.05, PLASTIC);
      add(new THREE.TorusGeometry(0.042, 0.011, 6, 12, 2.2).scale(1, 1, 0.3).rotateZ(-2.6).rotateY(Math.PI / 2).translate(w, grip + 0.022, 0.3), '#ffcf2a', 0.03, PLASTIC);
      for (const s of [-1, 1]) for (const t of [-1, 1]) { // hjulene
        add(block(0.07, 0.012, 0.07, 0.003).translate(s * (w - 0.07), low - 0.008, t * (d - 0.09)), steel, 0);
        add(cyl(0.03, 0.03, 0.026, 14).rotateX(Math.PI / 2).translate(s * (w - 0.07), 0.031, t * (d - 0.09)), dark, 0.05, VINYL);
      }
    }
  }
  // En kveilet kabel på den store kassa.
  const [low] = CASES;
  for (let i = 0; i < 4; i++) put(new THREE.TorusGeometry(0.1 + 0.006 * (i % 2), 0.011, 6, 26).rotateX(Math.PI / 2 + 0.05 * (i - 1.5)).translate(low.x + 0.02, low.low + low.high + 0.018 + i * 0.017, low.z - 0.33), i === 2 ? '#e2813a' : dark, 0.05, VINYL);
  // Stjerna: mørk bunn, en hevet gullkant og en pære i hver spiss og hver krok.
  const point = (i, more = 0) => { const [a, r] = [i * Math.PI / 5, (i % 2 ? STAR.inner : STAR.r) + more]; return [Math.sin(a) * r, Math.cos(a) * r]; };
  const star = (more, deep, bevel) => {
    const shape = new THREE.Shape([...Array(10).keys()].map((i) => new THREE.Vector2(...point(i, more))));
    return new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 }).rotateY(Math.PI / 2).translate(WALL + 0.01, STAR.y, STAR.z);
  };
  put(star(0.05, 0.03, 0.014), '#e2b43a', 0.06);
  put(star(-0.03, 0.046, 0.008), '#7d1420', 0.12, LACQUER);
  put(star(-0.2, 0.062, 0.01), '#e2b43a', 0.06);
  for (let i = 0; i < 10; i++) for (const k of [0, 0.5]) {
    const [a, b] = [point(i, -0.065), point(i + 1, -0.065)];
    const [px, py] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    put(cyl(0.024, 0.026, 0.012, 12).rotateZ(-Math.PI / 2).translate(WALL + 0.07, STAR.y + py, STAR.z - px), '#e2b43a', 0);
    put(new THREE.SphereGeometry(0.02, 10, 7).translate(WALL + 0.086, STAR.y + py, STAR.z - px), '#ffe2a0', 0, EMBER);
  }
}

// Ordene på pulten er bygd av små ruter, så de er med i den samme formen. out er 1 mot hallen og -1 mot scenen.
const LETTERS = { B: '110101110101110', E: '111100110100111', A: '010101111101101', T: '111010010010010', C: '111100100100111', H: '101101111101101', R: '110101110101101' };
function spell(put, text, x, y, z, size, colour, out) {
  [...text].forEach((c, i) => [...LETTERS[c]].forEach((on, k) => {
    if (on === '1') put(box(0.004, size, size).translate(x, y - Math.floor(k / 3) * size, z - out * ((i - text.length / 2) * 4 + k % 3 + 1) * size), colour, 0);
  }));
}

export function buildStage(put) {
  const { x, z, wide, long, high } = STAGE;
  const chrome = '#c9ced2', black = '#22292c';
  put(box(wide, high - 0.01, long).translate(x, (high - 0.01) / 2, z), '#1c120b', 0);
  for (let i = 0; i < 16; i++) put(block(wide, 0.02, long / 16 - 0.006, 0.004).translate(x, high - 0.01, LEFT + (i + 0.5) * long / 16), ['#6b4428', '#5d3a22', '#744b2c', '#553420', '#66402a'][(i * 3) % 5], 0.1, WOOD_X);
  put(box(0.03, high + 0.012, long + 0.03).translate(FRONT, high / 2, z), '#ffcf3a', 0.05);
  for (const s of [LEFT, RIGHT]) put(box(wide, high + 0.012, 0.03).translate(x, high / 2, s), '#ffcf3a', 0.05);
  for (let i = 0; i < 14; i++) { put(new THREE.SphereGeometry(0.022, 10, 7).translate(FRONT + 0.02, high * 0.55, LEFT + (i + 0.5) * long / 14), '#ffe2a0', 0, EMBER); put(cyl(0.031, 0.031, 0.008, 12).rotateZ(Math.PI / 2).translate(FRONT + 0.016, high * 0.55, LEFT + (i + 0.5) * long / 14), '#e2b43a', 0); }
  // Forhenget bak: ett stykke fløyel i dype folder, med en gullkant nederst.
  const cloth = new THREE.PlaneGeometry(long, 2.35, 220, 5).rotateY(Math.PI / 2);
  const at = cloth.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const [along, y] = [at.getZ(i), at.getY(i)];
    const a = along * 34 + 0.9 * Math.sin(along * 5.3) + 0.12 * Math.sin(y * 3 + along * 7);
    at.setX(i, 0.05 + (0.042 + 0.012 * Math.sin(along * 9)) * (Math.sin(a) + 0.28 * Math.sin(2 * a + 0.6)) * (0.75 + 0.25 * (1.2 - y) / 2.4));
    at.setZ(i, along + 0.012 * Math.cos(a));
  }
  cloth.computeVertexNormals();
  put(cloth.translate(WALL + 0.075, high + 1.175, z), (px, y) => (y < high + 0.09 && y > high + 0.03 ? '#d9a02c' : '#b4202f'), 0.05, VELVET);
  put(block(0.24, 0.13, long + 0.1, 0.02).translate(WALL + 0.12, high + 2.35, z), '#e2b43a', 0.05);

  const shell = (d, tall, colour, legs = true) => {
    put(cyl(d.r, d.r, tall, 24).translate(d.x, d.y - tall / 2 - 0.004, d.z), colour, 0.04, PLASTIC);
    for (let i = 0; i < 6; i++) { const a = i * 1.047; put(box(0.012, tall * 0.55, 0.016).rotateY(a).translate(d.x + Math.sin(a) * (d.r + 0.007), d.y - tall / 2, d.z + Math.cos(a) * (d.r + 0.007)), chrome, 0); } // strammeskruene
    put(cyl(d.r - 0.008, d.r - 0.008, 0.006, 24).translate(d.x, d.y - 0.002, d.z), '#f6f0e0', 0.02, VINYL);
    for (const y of [d.y - 0.006, d.y - tall]) put(new THREE.TorusGeometry(d.r, 0.01, 4, 24).rotateX(Math.PI / 2).translate(d.x, y, d.z), '#d5dade', 0.02);
    if (legs) for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; put(cyl(0.008, 0.008, d.y - high - 0.02, 6).translate(d.x + Math.sin(a) * d.r, high + (d.y - high) / 2 - 0.02, d.z + Math.cos(a) * d.r), chrome, 0); }
  };
  const [big, snare, deep, plate] = DRUMKIT;
  const [tom, hat] = BAND;
  shell(big, 0.3, '#2b7fd0');
  shell(snare, 0.1, '#ffcf3a');
  shell(deep, 0.2, '#2b7fd0');
  shell(tom, 0.13, '#ff8a34', false);
  put(cyl(0.01, 0.01, 0.12, 8).translate(tom.x, tom.y - 0.17, tom.z + 0.04), chrome, 0);
  for (const d of [plate, hat]) {
    put(cyl(0.008, 0.008, d.y - high, 8).translate(d.x, high + (d.y - high) / 2, d.z), chrome, 0);
    put(cyl(0.03, d.r, 0.022, 30).rotateZ(d === plate ? -0.12 : 0).translate(d.x, d.y - 0.008, d.z), '#e2b43a', 0.05);
  }
  put(cyl(hat.r, 0.03, 0.02, 30).translate(hat.x, hat.y - 0.036, hat.z), '#c99a2e', 0.05);
  put(cyl(0.15, 0.14, 0.06, 22).translate(WALL + 0.36, high + 0.2, MID), black, 0.05, VINYL); // krakken bak trommene
  put(cyl(0.025, 0.1, 0.18, 12).translate(WALL + 0.36, high + 0.09, MID), chrome, 0);

  // Pianoet: regnbuetangenter i en svart kasse.
  const across = KEYS.length * PIANO.key;
  put(block(PIANO.wide + 0.02, 0.1, across + 0.1, 0.012).translate(PIANO.x, PIANO.y - 0.075, PIANO.z), black, 0.04);
  put(block(0.07, 0.17, across + 0.1, 0.014).translate(PIANO.x + PIANO.wide / 2 + 0.03, PIANO.y - 0.03, PIANO.z), black, 0.04);
  for (const s of [-1, 1]) {
    put(box(PIANO.wide + 0.05, 0.14, 0.04).translate(PIANO.x, PIANO.y - 0.05, PIANO.z + s * (across / 2 + 0.03)), black, 0.04);
    for (const t of [-1, 1]) put(box(0.026, 0.66, 0.026).rotateX(t * 0.62).translate(PIANO.x, high + 0.2, PIANO.z + s * 0.27), chrome, 0);
  }
  for (const d of BAND.filter((b) => b.kind === 'tangent')) put(block(PIANO.wide - 0.02, 0.03, PIANO.key - 0.01, 0.007).translate(d.x - 0.005, d.y - 0.015, d.z), RAINBOW[d.note], 0.02, PLASTIC);

  // Marimbaen: en banan for hver tone, på en ramme av tre.
  for (const s of [-1, 1]) {
    put(box(0.03, 0.03, BANANAS.length * FRUIT.step).translate(FRUIT.x + s * 0.08, FRUIT.y - 0.045, FRUIT.z), '#8a5c34', 0.15);
    for (const t of [-1, 1]) put(box(0.03, FRUIT.y - high - 0.04, 0.03).translate(FRUIT.x + s * 0.08, high + (FRUIT.y - high - 0.04) / 2, FRUIT.z + t * 0.44), '#6a4727', 0.15);
  }
  for (const d of BAND.filter((b) => b.kind === 'banan')) {
    const size = 1 - d.note * 0.07;
    const g = new THREE.TorusGeometry(0.17 * size, 0.03, 7, 10, 1.9).rotateZ(Math.PI / 2 - 0.95).rotateX(Math.PI / 2).translate(0, 0, -0.13 * size);
    put(g.translate(d.x, d.y - 0.028, d.z), (px) => (Math.abs(px - d.x) > 0.13 * size ? '#5a4218' : '#ffcf2a'), 0.04, PLASTIC);
  }

  // Pulten med de to knappene.
  put(block(0.2, DESK.y - high - 0.035, 0.48, 0.014).translate(DESK.x, high + (DESK.y - high - 0.035) / 2, DESK.z), black, 0.04);
  for (const [kind, colour, word] of [['takt', '#ff4d5e', 'BEAT'], ['jubel', '#ffd02e', 'CHEER']]) {
    const b = BAND.find((d) => d.kind === kind);
    put(cyl(0.092, 0.096, 0.016, 26).translate(b.x, b.y - 0.03, b.z), chrome, 0);
    put(new THREE.SphereGeometry(0.076, 22, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1).translate(b.x, b.y - 0.026, b.z), colour, 0.02, PLASTIC);
    for (const s of [-1, 1]) spell(put, word, DESK.x + s * 0.101, DESK.y - 0.1, b.z, 0.0098, colour, s);
  }

  // Stativene til mikrofonene, gitaren og rytmeeggene.
  for (const { home: [mx, my, mz] } of [MIC, GEAR[0]]) {
    put(cyl(0.11, 0.12, 0.02, 22).translate(mx - 0.04, high + 0.01, mz), black, 0);
    put(cyl(0.009, 0.009, my - high - 0.02, 8).translate(mx - 0.04, high + (my - high) / 2, mz), chrome, 0);
    put(new THREE.TorusGeometry(0.024, 0.006, 6, 16, 4.4).rotateY(Math.PI / 2).translate(mx - 0.04, my, mz), black, 0);
  }
  const [gx, gy, gz] = GEAR[1].home;
  put(cyl(0.012, 0.012, gy - high + 0.06, 8).translate(gx - 0.06, high + (gy - high + 0.06) / 2, gz), black, 0);
  put(cyl(0.13, 0.14, 0.02, 22).translate(gx - 0.02, high + 0.01, gz), black, 0);
  for (const s of [-1, 1]) put(cyl(0.007, 0.007, 0.09, 6).rotateZ(Math.PI / 2).translate(gx - 0.02, gy + 0.05, gz + s * 0.026), black, 0);
  const [rx, ry, rz] = GEAR[2].home;
  put(box(0.24, ry - high - 0.06, 0.4).translate(rx + 0.04, high + (ry - high - 0.06) / 2, rz - 0.085), '#8a5c34', 0.15);
  for (const y of [0.3, 0.7]) put(box(0.25, 0.02, 0.41).translate(rx + 0.04, high + (ry - high - 0.06) * y, rz - 0.085), '#4c3620', 0.1);

  // Høyttalerne foran på hver side.
  for (const s of [LEFT + 0.25, RIGHT - 0.25]) {
    put(block(0.34, 0.86, 0.36, 0.022).translate(FRONT - 0.26, high + 0.43, s), black, 0.05, VINYL);
    put(block(0.008, 0.78, 0.3, 0.003).translate(FRONT - 0.09, high + 0.43, s), '#121517', 0, CLOTH);
    for (const y of [0.02, 0.84]) for (const t of [-1, 1]) put(block(0.05, 0.05, 0.05, 0.016).translate(FRONT - 0.112, high + y, s + t * 0.16), chrome, 0); // hjørnene
    for (const [y, r] of [[0.24, 0.14], [0.56, 0.11], [0.75, 0.05]]) {
      put(new THREE.TorusGeometry(r, 0.013, 7, 28).rotateY(Math.PI / 2).translate(FRONT - 0.088, high + y, s), '#565d62', 0);
      put(new THREE.LatheGeometry([[0, 0.03], [r * 0.3, 0.022], [r * 0.36, 0.002], [r * 0.8, 0.022], [r * 0.88, 0.032], [r * 0.97, 0.022]].map(([a, h]) => new THREE.Vector2(a, h)).reverse(), 26).rotateZ(-Math.PI / 2).translate(FRONT - 0.105, high + y, s), '#23282b', 0, VINYL);
    }
  }
  // Riggen: to stolper og en stige av rør på tvers, med lyskasterne.
  for (const s of [LEFT - 0.02, RIGHT + 0.02]) put(cyl(0.03, 0.03, TRUSS, 10).translate(FRONT - 0.02, TRUSS / 2, s), '#8d979c', 0);
  for (const y of [TRUSS, TRUSS - 0.16]) put(cyl(0.018, 0.018, long + 0.1, 8).rotateX(Math.PI / 2).translate(FRONT - 0.02, y, z), '#8d979c', 0);
  for (let i = 0; i < 20; i++) put(cyl(0.008, 0.008, 0.24, 6).rotateX(i % 2 ? 0.85 : -0.85).translate(FRONT - 0.02, TRUSS - 0.08, LEFT + (i + 0.5) * long / 20), '#8d979c', 0);
  for (const l of LAMPS) put(cyl(0.05, 0.085, 0.16, 14).rotateZ(-0.5).translate(FRONT - 0.06, TRUSS - 0.24, l.z), black, 0);
  put(cyl(0.004, 0.004, 0.5, 5).translate(BALL.x, BALL.y + BALL.r + 0.25, BALL.z), chrome, 0);
  buildBackstage(put);
}

const LAMPS = [['#ff3d6e', -1.35, -1], ['#38a8ff', -0.45, 0.2], ['#ffc02e', 0.45, -0.2], ['#7dff8a', 1.35, 1]].map(([colour, off, aim]) => ({ colour, z: MID + off, aim: MID + aim }));

// --- Lyset. Lyskjeglene er svake til BEAT er på. Da går de i takt, speilkula snurrer, og prikker av lys går over gulvet ---
export class StageLights {
  constructor(parent) {
    this.uniforms = { uTime: { value: 0 }, uOn: { value: 0 }, uPulse: { value: 0 } };
    const [at, tint, along, face] = [[], [], [], []];
    const c = new THREE.Color();
    for (const [n, l] of LAMPS.entries()) {
      const [from, to] = [new THREE.Vector3(FRONT - 0.1, TRUSS - 0.3, l.z), new THREE.Vector3(WALL + 1, UP + 0.01, l.aim)];
      const way = to.clone().sub(from);
      const g = new THREE.CylinderGeometry(0.07, 0.6, way.length(), 26, 1, true).toNonIndexed();
      g.translate(0, -way.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), way.clone().normalize())).translate(...from);
      const { position: p, normal, uv } = g.attributes;
      c.set(l.colour);
      for (let i = 0; i < p.count; i++) {
        at.push(p.getX(i), Math.max(p.getY(i), UP + 0.005), p.getZ(i));
        face.push(normal.getX(i), normal.getY(i), normal.getZ(i));
        tint.push(c.r, c.g, c.b);
        along.push(uv.getY(i), n);
      }
    }
    const g = new THREE.BufferGeometry();
    for (const [name, list, size] of [['position', at, 3], ['normal', face, 3], ['tint', tint, 3], ['along', along, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    const add = { uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    this.beams = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...add, side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 tint; attribute vec2 along; varying vec3 vTint, vN, vV; varying vec2 vAlong; void main() { vTint = tint; vAlong = along; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: /* glsl */`
        uniform float uTime, uOn, uPulse;
        varying vec3 vTint, vN, vV; varying vec2 vAlong;
        void main() {
          float soft = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
          float turn = mod(vAlong.y + floor(uTime), 2.0); // annenhver lyser sterkt
          float power = mix(0.17, 0.16 + 0.5 * uPulse * (0.35 + 0.65 * turn), uOn);
          gl_FragColor = vec4(vTint * soft * power * vAlong.x * smoothstep(0.0, 0.25, vAlong.x), 1.0);
        }`,
    }));
    // Prikkene fra speilkula, på gulvet rundt scenen.
    this.dots = new THREE.Mesh(new THREE.CircleGeometry(3.4, 40).rotateX(-Math.PI / 2).translate(0, 0, 0), new THREE.ShaderMaterial({
      ...add,
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        uniform float uTime, uOn;
        varying vec2 vAt;
        void main() {
          float r = length(vAt), a = atan(vAt.y, vAt.x) + uTime * 0.16, ring = floor(r * 3.2);
          float many = floor(6.0 + ring * 3.0);
          vec2 q = vec2((fract(a / 6.2831853 * many + ring * 0.37) - 0.5) * 6.2831853 * r / many, (fract(r * 3.2) - 0.5) / 3.2);
          float dot_ = smoothstep(0.055, 0.03, length(q));
          vec3 c = 0.6 + 0.4 * cos(6.2831853 * (fract(ring * 0.31 + floor(a / 6.2831853 * many + ring * 0.37) * 0.17) + vec3(0.0, 0.33, 0.67)));
          gl_FragColor = vec4(c * dot_ * uOn * 0.8 * smoothstep(3.4, 2.2, r), 1.0);
        }`,
    }));
    this.dots.position.set(BALL.x + 0.6, UP + 0.012, BALL.z);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL.r, 28, 18), new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: 'varying vec2 vAt; varying vec3 vN; void main() { vAt = uv; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        uniform float uTime, uOn;
        varying vec2 vAt; varying vec3 vN;
        void main() {
          vec2 grid = vAt * vec2(28.0, 14.0), cell = floor(grid), in_ = fract(grid);
          float gap = step(0.08, in_.x) * step(0.08, in_.y);
          float n = fract(sin(dot(cell, vec2(12.99, 78.2))) * 43758.5);
          float shine = pow(0.5 + 0.5 * sin(n * 40.0 + uTime * (0.6 + 2.4 * uOn)), 6.0);
          vec3 c = vec3(0.16, 0.18, 0.21) * (0.5 + 0.5 * normalize(vN).y) + shine * mix(vec3(0.35), 0.55 + 0.45 * cos(6.28 * (n + vec3(0.0, 0.33, 0.67))), uOn) * (0.35 + uOn);
          gl_FragColor = vec4(c * (0.35 + 0.65 * gap), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.ball.position.set(BALL.x, BALL.y, BALL.z);
    this.meshes = [this.beams, this.dots, this.ball];
    parent.add(...this.meshes);
  }

  // step er hvor langt sangen er kommet, eller null når det er stille.
  update(delta, step, near) {
    const { uTime, uOn, uPulse } = this.uniforms;
    uOn.value += ((step === null ? 0 : 1) - uOn.value) * Math.min(1, delta * 3);
    uTime.value = step === null ? uTime.value + delta : Math.max(0, step) / 2; // ett slag er ett sekund for lyset
    uPulse.value = step === null ? 0 : Math.exp(-3 * ((Math.max(0, step) / 2) % 1));
    for (const m of this.meshes) m.layers.mask = near ? 1 : 0;
    this.dots.visible = uOn.value > 0.03;
    this.ball.rotation.y += delta * (0.15 + 0.9 * uOn.value);
  }

  dispose() { for (const m of this.meshes) { m.geometry.dispose(); m.material.dispose(); } }
}
