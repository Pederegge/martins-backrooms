// Smelteverket: den andre hemmelige verdenen, der gulvet er lava. Du må holde deg på det som stikker opp.
// Steinsøyler synker når du står på dem, plater glir fram og tilbake, og det slår flammer opp av risten på broen.
import * as THREE from 'three';
import * as look from './flater.js';
import { shared } from './flater.js';
import { Height, Secret, finish, sign } from './hemmelig.js';
import { DUSTY, MOODS, Pile, air, falling, grit, gritMany, picture } from './ruinlys.js';

const [WIDE, LONG] = [60, 72];
const START = { x: 13, y: 31, turn: 0 };

// Lyset kommer nedenfra, fra lavaen.
MOODS.lava = { low: [0.13, 0.05, 0.035], glow: [0.42, 0.15, 0.06], high: [0.035, 0.026, 0.034], sun: [2.6, 0.85, 0.22], soft: [0.36, 0.3, 0.31], way: [0.12, -0.96, -0.2], thick: 0.012 };

// Platene: x0, x1, z0, z1 og høyden over lavaen.
const DECKS = [
  [22, 32, 58, 68, 5],      // der du kommer
  [22, 32, 32, 40, 5],      // midten, der alle veiene møtes
  [44, 52, 32, 40, 4],      // øst
  [42, 52, 10, 18, 5],      // nordøst
  [22, 32, 8, 18, 5],       // nord, med portalen hjem
  [8, 16, 32, 40, 5],       // vest, med kassene
  [8, 16, 11, 28, 5],       // foten av tårnet
  [43.6, 46, 28.8, 31.2, 3.4], [43.2, 45.6, 25.4, 27.8, 2.8], [46.2, 49.8, 23, 26, 2.3], // den gjemte stien under broen
  [32, 42, 11, 13, 5, 'rør'], // luftekanalen
];
const BRIDGE = [46, 50, 18, 32, 5, 4]; // broen med flammer: høyden i nord og i sør
// Tårnet og kassene, som er tette: x0, x1, z0, z1, toppen og hva det er.
const BLOCKS = [
  [10, 14, 22, 26, 9.4, 'tårn'], [11, 13.2, 23, 25.2, 13.4, 'tårn'],
  [8.6, 10, 33, 34.4, 6.4, 'kasse', '6'], [10.1, 11.5, 33, 34.4, 6.4, 'kasse', '7'], [8.6, 10, 34.5, 35.9, 5.9, 'kasse', '8'], [9.3, 10.7, 33.05, 34.35, 7.8, 'kasse', '9'],
];
// Søylene som synker når du står på dem: midten, størrelsen, høyden og hvor fort.
const SINKS = [[27, 55.2, 2.3, 5, 0.5], [24.6, 52, 2.3, 5, 0.55], [27.8, 48.8, 2.3, 5, 0.6], [25, 45.6, 2.3, 5, 0.65], [27.4, 42.3, 2.3, 5, 0.7], [31.4, 48.2, 2, 5.2, 1.3]];
// Platene som glir: midten, størrelsen, høyden, hvor langt til hver side og når på runden de begynner.
const SLIDES = [[27, 29.5, 2.9, 5, 2.2, 0], [27, 25.2, 2.9, 5, 2.2, 1.8], [27, 20.9, 2.9, 5, 2.2, 3.6]];
const PACE = 0.5;        // så fort de glir, i radianer i sekundet
// Radene med flammer på broen: hvor de står, og når på runden de tennes.
const HOLD = 0.8;         // sekunder en søyle tåler deg før den begynner å synke
const JETS = [[29.4, 0], [25.6, 1.6], [21.6, 0.7]];
const [ROUND, BURN, WARN] = [3.2, 1.15, 0.6]; // sekunder på en runde, hvor lenge det brenner, og hvor lenge det bare ryker først

const NUGGETS = [
  { at: [31.4, 6.1, 48.2] },  // på søylen som synker fort
  { at: [36.6, 5.7, 12] },    // i luftekanalen
  { at: [12.1, 14.2, 24.1] }, // på toppen av tårnet
  { at: [10, 8.5, 33.7] },    // øverst på kassene
  { at: [48, 3.1, 24.2] },    // under broen
];

const CHAINS = [
  { x: 19, y: 11.6, z: 36, long: 6.45, wide: 2.8, way: [1, 0], phase: 1, thick: 0.05 },
  { x: 12, y: 11.4, z: 30, long: 5.7, wide: 1.6, way: [0, 1], phase: 2, thick: 0.05 },
  { x: 19, y: 11.6, z: 14, long: 6.45, wide: 2.8, way: [1, 0], phase: 3, thick: 0.05 },
  // Taubanene: over til øst, og fra toppen av tårnet og helt ned.
  { x: 32.3, y: 8.6, z: 36, long: 2.5, rail: [45, 8, 36], thick: 0.05 },
  { x: 13.5, y: 17, z: 23.6, long: 2.5, rail: [23.2, 8.6, 14], thick: 0.05 },
];

const roll = (n) => { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };

export function map() {
  const deck = ([x0, x1, z0, z1, h]) => ({ x0, x1, z0, z1, h0: h, h1: h, along: 'x', solid: false });
  const square = ([x, z, s, h]) => ({ x0: x - s / 2, x1: x + s / 2, z0: z - s / 2, z1: z + s / 2, h0: h, h1: h, along: 'x', moves: true });
  const sinks = SINKS.map((s) => ({ ...square(s), solid: true, rest: s[3], speed: s[4] }));
  const slides = SLIDES.map((s) => ({ ...square(s), solid: false, middle: s[0], wide: s[2] / 2, far: s[4], phase: s[5] }));
  const [bx0, bx1, bz0, bz1, b0, b1] = BRIDGE;
  const bane = new Height({
    name: 'The lava works', key: 'lava', wide: WIDE / 2, long: LONG / 2, kill: 1.1, roof: 19, open: [[2, 2, WIDE - 2, LONG - 2]], start: START,
    pieces: [...DECKS.map(deck), { x0: bx0, x1: bx1, z0: bz0, z1: bz1, h0: b0, h1: b1, along: 'z', solid: false, moves: true },
      ...BLOCKS.map(([x0, x1, z0, z1, h, kind]) => ({ x0, x1, z0, z1, h0: h, h1: h, along: 'x', solid: true, thick: kind === 'kasse' ? 1.4 : 50 })),
      { x0: 32, x1: 42, z0: 10.8, z1: 13.2, h0: 6.5, h1: 6.5, along: 'x', solid: false, thick: 0.2 }, // taket på luftekanalen
      ...sinks, ...slides],
    walls: [[32, 10.95, 42, 10.95, 6.4], [32, 13.05, 42, 13.05, 6.4]],
    things: [{ type: 'portal', x: 13, y: 33, turn: 0, colour: 'varm', to: 'romskip' }, { type: 'portal', x: 13, y: 4, turn: 2, colour: 'varm', to: 'romskip' }],
  });
  Object.assign(bane, { sinks, slides, air: 'smelte' });
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new Secret(quest, { hello: 'The floor is lava!', nuggets: NUGGETS, slings: { list: CHAINS, ...bane.chains }, tick, setup: (secret) => { bane.clock = () => secret.time; } });
  return bane;
}

// Hvor langt på runden er flammene i denne raden? Fra 0 til ROUND.
const turnOf = (time, [, from]) => (time + from) % ROUND;

function tick({ game, bane, secret, delta, under }) {
  const { head } = game;
  for (const p of bane.sinks) {
    const before = p.h0;
    p.borne = under === p ? (p.borne ?? 0) + delta : 0;
    p.h0 = p.h1 = under === p ? Math.max(-1, p.h0 - (p.borne > HOLD ? p.speed : 0) * delta) : Math.min(p.rest, p.h0 + 0.9 * delta);
    if (p.borne === delta && delta) game.sound.from('steinklakk', [p.x0 + 1, before, p.z0 + 1], { level: 0.8, rate: 0.7, reach: 3 });
  }
  for (const p of bane.slides) {
    const x = p.middle + p.far * Math.sin(secret.time * PACE + p.phase);
    const step = x - (p.x0 + p.wide);
    p.x0 += step;
    p.x1 += step;
    if (under === p) game.body.position.x += step; // du blir med
  }
  for (const [i, jet] of JETS.entries()) {
    const at = turnOf(secret.time, jet);
    const [z] = jet;
    const hot = at > WARN && at < WARN + BURN;
    const near = Math.abs(head.z - z) < 12 && Math.abs(head.x - 48) < 12;
    if (hot && !bane.lit?.[i] && near) game.sound.from('ild', [48, 5, z], { level: 0.9, rate: 1.5, reach: 5 });
    (bane.lit ??= [])[i] = hot;
    if (hot && at > WARN + 0.12 && Math.abs(head.z - z) < 0.5 && head.x > 45.6 && head.x < 50.4 && head.y > 4.4 && head.y < 7.6) { game.shudder(0.8, 200); secret.fall('Too hot!'); }
  }
}

// Lavaen: en mørk skorpe som driver, med gløden i sprekkene.
function lavaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise },
    vertexShader: 'varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vP;
      ${DUSTY}
      void main() {
        vec2 q = vP.xz * 0.035;
        vec2 bend = texture2D(uNoise, q * 0.7 + uTime * vec2(0.004, 0.0026)).rg - 0.5;
        float a = texture2D(uNoise, q + bend * 0.35 + uTime * vec2(0.006, -0.004)).r;
        float b = texture2D(uNoise, q * 2.7 - bend * 0.5 - uTime * vec2(0.005, 0.007)).g;
        float crack = 1.0 - smoothstep(0.0, 0.16, abs(a * 0.65 + b * 0.35 - 0.5));
        float pool = smoothstep(0.54, 0.72, a);
        float heat = clamp(crack * 0.85 + pool, 0.0, 1.3) * (0.85 + 0.15 * sin(uTime * 0.8 + a * 20.0));
        float rough = texture2D(uNoise, vP.xz * 0.31 + bend).g * 0.6 + texture2D(uNoise, vP.xz * 1.1).r * 0.4; // skorpa er sprukket og ujevn
        vec3 c = mix(vec3(0.075, 0.018, 0.01) * (0.15 + 1.9 * smoothstep(0.3, 0.75, rough)), vec3(1.5, 0.22, 0.02), smoothstep(0.05, 0.6, heat));
        c = mix(c, vec3(2.6, 1.05, 0.2), smoothstep(0.6, 1.25, heat));
        gl_FragColor = vec4(tone(mix(airAt(normalize(vP - cameraPosition)), c, exp(-distance(vP, cameraPosition) * uThick * 0.8))), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Hulen rundt: en ujevn vegg av stein som lukker seg øverst. Lyset fra lavaen rekker ikke helt opp.
function cave() {
  const [rows, cols] = [22, 72];
  const [position, uv, tint, index] = [[], [], [], []];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const a = (i / cols) * Math.PI * 2;
    const t = j / rows;
    const n = (i % cols) + j * 101;
    const bump = 2.2 * Math.sin(a * 5 + j * 0.5) * Math.sin(a * 3 - j * 0.31 + 1) + 1.7 * roll(n) + 1.3 * Math.sin(a * 13 + j);
    const r = (41 - bump * 1.2) * Math.max(0, Math.cos(Math.max(0, t - 0.15) * 1.84)) ** 0.8;
    const y = -2 + 30 * Math.sin(t * 1.5) - (t > 0.5 ? 3 * roll(n + 7) : 0);
    position.push(30 + Math.sin(a) * r, y, 36 + Math.cos(a) * r * 1.1);
    uv.push((i / cols) * 40, y * 0.17 + t * 6);
    const k = (0.8 + 0.3 * roll(n * 3)) * (0.1 + 1.05 * Math.exp(-Math.max(0, y) * 0.13));
    tint.push(k, k * 0.9, k * 0.88);
    if (i < cols && j < rows) { const q = j * (cols + 1) + i; index.push(q, q + cols + 1, q + 1, q + 1, q + cols + 1, q + cols + 2); }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['uv', uv, 2], ['tint', tint, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// En sekskantet basaltsøyle, med toppen i null.
function basalt(size, deep, seed) {
  const pile = new Pile();
  const g = new THREE.CylinderGeometry(size * 0.19, size * 0.2, 1, 6);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const low = Math.abs(i) + Math.abs(j) === 2 ? 0.12 * roll(seed + i * 3 + j) : 0.03 * roll(seed + i + j * 5);
    pile.add(g, new THREE.Matrix4().makeScale(1, deep, 1).setPosition(i * size * 0.33 + (j % 2) * size * 0.04, -deep / 2 - low, j * size * 0.33), new Array(3).fill(0.62 + 0.3 * roll(seed + i * 7 + j * 3)), 0.5);
  }
  return pile.geometry();
}

// En kantete stein. Hver flate er for seg, så den fanger lyset ulikt.
function boulder() {
  const g = new THREE.DodecahedronGeometry(1, 1);
  const { position, uv } = g.attributes;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const [x, y, z] = p.toArray().map((v) => Math.round(v * 50)); // samme hjørne flyttes likt i alle flatene
    p.multiplyScalar(0.74 + 0.42 * roll(x * 1.3 + y * 7.1 + z * 3.7));
    position.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  const { normal } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [normal.getX(i), normal.getY(i), normal.getZ(i)].map(Math.abs);
    if (y > x && y > z) uv.setXY(i, position.getX(i) * 1.4, position.getZ(i) * 1.4);
    else uv.setXY(i, (x > z ? position.getZ(i) : position.getX(i)) * 1.4, position.getY(i) * 1.4);
  }
  return g;
}

// Det som står nær lavaen, gløder nederst og på undersiden.
function heated(material) {
  material.fragmentShader = material.fragmentShader.replace('gl_FragColor =', `vec3 raw = texture2D(uMap, vUv).rgb * vTint;
        c += raw * vec3(9.0, 1.7, 0.2) * exp(-max(vP.y, 0.0) * 0.62) * (0.6 - 0.4 * n.y) * (0.9 + 0.1 * sin(uTime * 0.8 + vP.x * 0.3 + vP.z * 0.2));
        gl_FragColor =`);
  return material;
}

async function build(bane, renderer) {
  const [floor, rust, stone, concrete] = await Promise.all([picture('romskip-gulv', { renderer, along: 4 }), picture('metall-vegg', { renderer }), picture('by-grus', { renderer }), picture('by-betong', { renderer })]);
  const group = new THREE.Group();
  const mats = {
    floor: heated(grit(floor, { pale: 0.2, bright: 2.6, wet: 0.2 })), rust: heated(grit(rust, { pale: 0.3, bright: 1.5 })), stone: heated(grit(stone, { pale: 0.6, bright: 1.7 })), concrete: heated(grit(concrete, { pale: 0.5, bright: 1.7 })),
  };
  const [plate, iron, rock, block] = [new Pile(), new Pile(), new Pile(), new Pile()];
  const lamps = [];
  const steel = [0.75, 0.74, 0.76];
  for (const [n, [x0, x1, z0, z1, h, kind]] of DECKS.entries()) {
    const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
    plate.box([cx, h - 0.06, cz], [w, 0.12, d], { tint: [1, 1, 1], scale: 0.25 });
    for (const [x, z, a, b] of [[cx, z0, w, 0.16], [cx, z1, w, 0.16], [x0, cz, 0.16, d], [x1, cz, 0.16, d]]) iron.box([x, h - 0.2, z], [a, 0.3, b], { tint: steel, scale: 0.4 });
    if (kind) continue;
    const thin = Math.min(w, d) < 4;
    for (const [a, b] of thin ? [[0, 0]] : [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [x, z] = [cx + a * (w / 2 - 0.9), cz + b * (d / 2 - 0.9)];
      block.box([x, (h - 3.2) / 2, z], [0.8, h + 2.6, 0.8], { tint: [0.8, 0.78, 0.76], under: false, skew: 0.02, seed: n });
      block.box([x, h - 0.65, z], [1.15, 0.4, 1.15], { tint: [0.7, 0.68, 0.66] });
    }
    if (!thin) for (const s of [-1, 1]) {
      iron.rod([cx - w / 2 + 0.9, h - 2.4, cz + s * (d / 2 - 0.9)], [cx + w / 2 - 0.9, h - 0.4, cz + s * (d / 2 - 0.9)], 0.07, steel, 5);
      iron.rod([cx + s * (w / 2 - 0.9), h - 2.4, cz - d / 2 + 0.9], [cx + s * (w / 2 - 0.9), h - 0.4, cz + d / 2 - 0.9], 0.07, steel, 5);
    }
    // En lampe på en stolpe i to av hjørnene.
    if (!thin) for (const s of [-1, 1]) {
      const [x, z] = [cx + s * (w / 2 - 0.15), cz + s * (d / 2 - 0.15)];
      iron.rod([x, h, z], [x, h + 2.2, z], 0.05, steel, 6);
      lamps.push([x, h + 2.3, z]);
    }
  }
  // Broen: smale plater med rister der flammene kommer.
  {
    const [x0, x1, z0, z1, h0, h1] = BRIDGE;
    const h = (z) => h0 + ((h1 - h0) * (z - z0)) / (z1 - z0);
    for (let z = z0; z < z1; z += 2) plate.quad([x0, h(z + 2), z + 2], [x1, h(z + 2), z + 2], [x1, h(z), z], [x0, h(z), z], [1, 1, 1], null, 0.25);
    plate.quad([x1, h(z1) - 0.12, z1], [x0, h(z1) - 0.12, z1], [x0, h(z0) - 0.12, z0], [x1, h(z0) - 0.12, z0], [0.7, 0.7, 0.7], null, 0.25);
    for (const x of [x0, x1]) { iron.rod([x, h0 - 0.12, z0], [x, h1 - 0.12, z1], 0.13, steel, 6); iron.rod([x, h0 - 1.6, z0], [x, h1 - 1.4, z1], 0.08, steel, 5); for (let z = z0; z < z1; z += 2) iron.rod([x, h(z) - 1.5, z], [x, h(z + 2) - 0.15, z + 2], 0.05, steel, 4); }
    for (const [z] of JETS) for (let k = 0; k < 5; k++) iron.add(new THREE.CylinderGeometry(0.2, 0.26, 0.12, 10), new THREE.Matrix4().makeTranslation(46.5 + k * 0.75, h(z) + 0.05, z), [0.35, 0.3, 0.3], 0.5);
    for (const [z] of JETS) iron.rod([45.4, h(z) - 0.45, z], [50.6, h(z) - 0.45, z], 0.17, [0.95, 0.7, 0.6], 8);
  }
  // Tårnet og kassene.
  for (const [n, [x0, x1, z0, z1, h, kind, mark]] of BLOCKS.entries()) {
    const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
    if (kind === 'tårn') {
      const low = n ? BLOCKS[0][4] : 5;
      block.box([cx, (h + low) / 2, cz], [w, h - low, d], { tint: [0.85, 0.82, 0.8], scale: 0.3 });
      for (let y = low + 0.5; y < h; y += 0.62) for (const [x, z, a, b] of [[cx, z1 + 0.03, w * 0.5, 0.1], [x1 + 0.03, cz, 0.1, d * 0.5], [cx, z0 - 0.03, w * 0.5, 0.1], [x0 - 0.03, cz, 0.1, d * 0.5]]) iron.box([x, y, z], [a, 0.07, b], { tint: [1.1, 0.9, 0.75] });
      iron.box([cx, h - 0.06, cz], [w + 0.16, 0.14, d + 0.16], { tint: steel, scale: 0.4 });
      continue;
    }
    iron.box([cx, h - 0.7, cz], [w, 1.4, d], { tint: [0.95, 0.8, 0.66], scale: 0.5 });
    for (const y of [h - 0.07, h - 1.33]) iron.box([cx, y, cz], [w + 0.05, 0.12, d + 0.05], { tint: [0.6, 0.6, 0.62] });
    if (n === 5) continue;
    const label = sign([mark], { wide: 0.8, high: 0.8, board: '#5a4a3c', ink: '#f0dcb0' });
    label.position.set(cx, h - 0.7, z1 + 0.01);
    group.add(label);
  }
  // Luftekanalen.
  for (const [y, z, a, b] of [[6.4, 12, 0.2, 2.4], [5.7, 10.9, 1.5, 0.12], [5.7, 13.1, 1.5, 0.12]]) iron.box([37, y, z], [10, a, b], { tint: [0.9, 0.92, 0.95], scale: 0.4 });
  for (let x = 32.2; x < 42; x += 1.92) for (const z of [10.8, 13.2]) iron.box([x, 5.7, z], [0.12, 1.6, 0.14], { tint: [0.7, 0.72, 0.75] });
  for (const x of [32.6, 41.4]) block.box([x, 2, 12], [0.7, 5.7, 0.7], { tint: [0.8, 0.78, 0.76], under: false });
  // Kranbjelkene kjettingene henger i.
  for (const s of CHAINS) {
    if (s.rail) {
      iron.rod([s.x, s.y + 0.12, s.z], [s.rail[0], s.rail[1] + 0.12, s.rail[2]], 0.05, steel, 5);
      for (const [x, y, z] of [[s.x, s.y, s.z], s.rail]) iron.rod([x, y, z], [x, 30, z], 0.035, steel, 4);
      continue;
    }
    const [a, b] = s.way[0] ? [0.3, 22] : [22, 0.3];
    iron.box([s.x, s.y + 0.3, s.z], [a, 0.5, b], { tint: steel, scale: 0.4 });
    for (const k of [-1, 1]) iron.rod([s.x + k * a * 0.4, s.y + 0.3, s.z + k * b * 0.4], [s.x + k * a * 0.4, 30, s.z + k * b * 0.4], 0.06, steel, 5);
  }
  // Steiner som stikker opp av lavaen, og søyler langs veggen.
  const lump = boulder();
  for (let i = 0; i < 70; i++) {
    const a = roll(i * 1.7) * 6.28;
    const far = i < 44 ? 27 + 9 * roll(i * 2.3) : 6 + 22 * roll(i * 2.3);
    const [x, z] = [30 + Math.sin(a) * far, 36 + Math.cos(a) * far * 1.1];
    const s = i < 44 ? 1.4 + 2.6 * roll(i * 3) : 0.5 + 0.6 * roll(i);
    if (i % 2 && i < 60) { // dryppstein fra taket
      const long = 3 + 6 * roll(i * 5);
      rock.add(new THREE.ConeGeometry(0.5 + long * 0.13, long, 7), new THREE.Matrix4().makeRotationX(Math.PI).setPosition(30 + Math.sin(a) * far * 0.8, 24 - long / 2 - (far > 26 ? 6 : 0), 36 + Math.cos(a) * far * 0.85), [0.24, 0.21, 0.2], 0.3);
    }
    rock.add(lump, new THREE.Matrix4().compose(new THREE.Vector3(x, s * 0.1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 2, i)), new THREE.Vector3(s, s * (i < 44 ? 1.6 : 0.6), s)), [0.5, 0.45, 0.45], 1);
  }
  group.add(plate.mesh(mats.floor), iron.mesh(mats.rust), new THREE.Mesh(cave(), mats.stone), rock.mesh(mats.stone), block.mesh(mats.concrete));
  const lava = new THREE.Mesh(new THREE.PlaneGeometry(110, 110).rotateX(-Math.PI / 2).translate(30, 0, 36), lavaMaterial());
  group.add(lava);
  group.add(look.billboards(lamps.map((at) => ({ place: [...at, 0], size: [1.7, 1.7], tint: [1.5, 0.85, 0.4, 0] })), look.halo()));
  const bulbs = new Pile();
  for (const at of lamps) bulbs.add(new THREE.SphereGeometry(0.11, 10, 8), new THREE.Matrix4().makeTranslation(...at));
  group.add(bulbs.mesh(new THREE.MeshBasicMaterial({ color: '#ffd9a0' })));

  const stones = bane.sinks.map((p, i) => { const m = new THREE.Mesh(basalt(p.x1 - p.x0, 8, i * 9), mats.stone); m.position.set((p.x0 + p.x1) / 2, p.h0, (p.z0 + p.z1) / 2); group.add(m); return [p, m]; });
  const trays = bane.slides.map((p) => {
    const pile = new Pile();
    const s = p.wide * 2;
    pile.box([0, -0.07, 0], [s, 0.14, s], { scale: 0.385 });
    const m = pile.mesh(mats.floor);
    const under = new Pile();
    for (const k of [-1, 1]) { under.box([0, -0.24, k * (s / 2 - 0.1)], [s, 0.22, 0.16], { tint: steel }); under.box([k * (s / 2 - 0.1), -0.24, 0], [0.16, 0.22, s], { tint: steel }); }
    under.add(new THREE.CylinderGeometry(0.4, 0.55, 0.4, 12), new THREE.Matrix4().makeTranslation(0, -0.45, 0), [0.8, 0.8, 0.8], 0.4);
    m.add(under.mesh(mats.rust));
    group.add(m);
    return [p, m];
  });
  // Skinnene platene går på.
  const rails = new Pile();
  for (const p of bane.slides) { const z = (p.z0 + p.z1) / 2; rails.rod([p.middle - 5, 4.3, z], [p.middle + 5, 4.3, z], 0.12, steel, 7); for (const k of [-1, 1]) rails.box([p.middle + k * 5, 1.2, z], [0.5, 6.4, 0.5], { tint: [0.8, 0.7, 0.66] }); }
  group.add(rails.mesh(mats.rust));

  const fires = look.billboards(JETS.flatMap(([z]) => [0, 1, 2, 3, 4].map((k) => ({ place: [46.5 + k * 0.75, 5, z, roll(k + z)], size: [1, 1] }))), look.flame());
  fires.renderOrder = 11;
  group.add(fires, look.billboards(Array.from({ length: 60 }, (_, i) => ({ place: [8 + 46 * roll(i * 1.3), 0.2 + 4 * roll(i * 3), 6 + 60 * roll(i * 2.1), roll(i)], size: [0.07, 0.07] })), look.embers()), falling(130, { speed: 0.25, wide: 15, size: 0.02, tint: [1, 0.5, 0.25], alpha: 0.8, wind: [0.2, -1.8] }));

  const words = [
    [sign(['THE FLOOR', 'IS LAVA'], { wide: 1.8, high: 0.95, board: '#4b2a1e', ink: '#ffb45a' }), [29.6, 6.1, 58.4], 0, 5],
    [sign(['SUS?'], { wide: 0.9, high: 0.5, board: '#444a50', ink: '#e8e4da', tilt: -0.06 }), [42.12, 6.75, 12], Math.PI / 2, null],
    [sign(['GET GOOD'], { wide: 1.6, high: 0.6, board: '#3c3632', ink: '#ffcf80' }), [12, 7.6, 26.1], 0, null],
    [sign(["DON'T WALK.", 'GO APE!'], { wide: 1.6, high: 0.85, board: '#4b3a2c', ink: '#f0dcb0' }), [44.8, 5.1, 32.3], 0, 4],
  ];
  const posts = new Pile();
  for (const [mesh, [x, y, z], turn, low] of words) {
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    group.add(mesh);
    if (low !== null) posts.box([x, (y + low) / 2, z - 0.07], [0.09, y - low + 0.5, 0.09], { tint: steel });
  }
  group.add(posts.mesh(mats.rust));

  const ring = new THREE.TorusGeometry(0.13, 0.028, 8, 18).translate(0, -0.1, 0);
  ring.setAttribute('tint', new THREE.Float32BufferAttribute(new Float32Array(ring.attributes.position.count * 3).fill(1.2), 3));
  bane.chains = { rope: grit(rust, { pale: 0.7, bright: 1.7, wet: 0.4 }), grip: { geometry: ring, material: gritMany(rust, { pale: 0.6, bright: 2, wet: 0.5 }) } };

  return finish(bane, renderer, group, { mood: 'lava', fog: [0.16, 0.07, 0.045], sky: false, update: () => {
    for (const [p, m] of stones) m.position.y = p.h0;
    for (const [p, m] of trays) m.position.set(p.x0 + p.wide, p.h0, (p.z0 + p.z1) / 2);
    const time = bane.clock?.() ?? 0;
    const { place, size } = fires.geometry.attributes;
    for (const [i, jet] of JETS.entries()) {
      const at = turnOf(time, jet);
      const big = at < WARN ? 0.22 * Math.min(1, at / 0.2) : at < WARN + BURN ? Math.min(1, 0.22 + (at - WARN) * 7) : Math.max(0, 1 - (at - WARN - BURN) * 5);
      const base = BRIDGE[4] + ((BRIDGE[5] - BRIDGE[4]) * (jet[0] - BRIDGE[2])) / (BRIDGE[3] - BRIDGE[2]);
      for (let k = 0; k < 5; k++) { size.setXY(i * 5 + k, 1.1 * (0.3 + 0.7 * big) * (big > 0.01), 2.2 * big); place.setY(i * 5 + k, base + 1.08 * big); }
    }
    size.needsUpdate = place.needsUpdate = true;
  } });
}
