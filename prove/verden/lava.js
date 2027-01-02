// Smelteverket: den andre hemmelige verdenen, der gulvet er lava. Du må holde deg på det som stikker opp.
// Steinsøyler synker når du står på dem, plater glir fram og tilbake, og det slår flammer opp av risten på broen.
import * as THREE from 'three';
import * as look from './flater.js';
import { shared } from './flater.js';
import { Height, Secret, finish, pin } from './hemmelig.js';
import { sign } from './skilt.js';
import { DUSTY, MOODS, Pile, air, falling, grit, gritMany, picture } from './ruinlys.js';
import { lamplit, rich } from './dagslys.js';
import { Bits, Salamanders, Spurts, Steady, idol, loadBeasts, pour } from './dyr.js';
import { crag, ladle, lavafalls } from './landemerker.js';
import { RICH } from './svake.js';
import { LIP, embers, face } from './lavakjempe.js';
import { gears } from './langtned.js';
import { peel } from './tretopp.js';
import { rollB as roll, smooth } from './smaatt.js';

const [WIDE, LONG] = [60, 72];
const START = { x: 13, y: 31, turn: 0 };

// Lyset kommer nedenfra, fra lavaen.
MOODS.lava = { low: [0.1, 0.034, 0.024], glow: [0.32, 0.1, 0.04], high: [0.022, 0.016, 0.02], sun: [2.5, 0.78, 0.2], soft: [0.29, 0.24, 0.25], way: [0.12, -0.96, -0.2], thick: 0.0065 };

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
// Apekongen i jern på nordveggen, med lava ut av munnen. Han brøler med jevne mellomrom.
const KING = { at: [27, 15, -1.2], size: 7, kind: 'jern', tilt: 0.42 };
const ROAR = 34;          // sekunder mellom hvert brøl
// Fossene av lava ned hulveggen: hvilken vei fra midten, hvor høyt de begynner og hvor brede de er.
const FALLS = [[Math.PI - 0.62, 17, 5.5], [Math.PI + 0.66, 15, 4.2], [Math.PI / 2 + 0.42, 16, 6], [Math.PI / 2 - 0.5, 12, 3.4], [-Math.PI / 2 - 0.25, 17, 6.5], [-Math.PI / 2 + 0.6, 13, 3.6], [0.35, 15, 4.5]];
const PACE = 0.5;        // så fort de glir, i radianer i sekundet
// Radene med flammer på broen: hvor de står, og når på runden de tennes.
const HOLD = 0.8;         // sekunder en søyle tåler deg før den begynner å synke
const JETS = [[29.4, 0], [25.6, 1.6], [21.6, 0.7]];
const [ROUND, BURN, WARN] = [3.2, 1.15, 0.6]; // sekunder på en runde, hvor lenge det brenner, og hvor lenge det bare ryker først

const NUGGETS = [
  { at: [31.4, 6.1, 48.2], hint: 'Grab it fast!\nThat one sinks.' },  // på søylen som synker fort
  { at: [36.6, 5.7, 12], hint: 'Look in the pipe.' },    // i luftekanalen
  { at: [12.1, 14.2, 24.1], hint: 'Climb the tower!' }, // på toppen av tårnet
  { at: [10, 8.5, 33.7], hint: 'Climb the crates!' },    // øverst på kassene
  { at: [48, 3.1, 24.2], hint: 'Look under the bridge.' },    // under broen
];

const CHAINS = [
  { x: 19, y: 11.6, z: 36, long: 6.45, wide: 2.8, way: [1, 0], phase: 1, thick: 0.05 },
  { x: 12, y: 11.4, z: 30, long: 5.7, wide: 1.6, way: [0, 1], phase: 2, thick: 0.05 },
  { x: 19, y: 11.6, z: 14, long: 6.45, wide: 2.8, way: [1, 0], phase: 3, thick: 0.05 },
  // Taubanene: over til øst, og fra toppen av tårnet og helt ned.
  { x: 32.3, y: 8.6, z: 36, long: 2.5, rail: [45, 8, 36], thick: 0.05 },
  { x: 13.5, y: 17, z: 23.6, long: 2.5, rail: [23.2, 8.6, 14], thick: 0.05 },
];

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
  bane.trunks.push(...BARRELS.map(([x, h, z]) => ({ x, z, r: 0.35, top: h + 0.95, stand: true })));
  Object.assign(bane, { sinks, slides, air: 'smelte' });
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new Secret(quest, { hello: 'The floor is lava!', nuggets: NUGGETS, chest: { at: [24.5, 59], turn: 0.55 }, slings: { list: CHAINS, ...bane.chains }, tick, setup: (secret) => { bane.clock = () => secret.time; } });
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

// Hulen rundt: en ujevn vegg av stein i lag, som lukker seg øverst. Lyset fra lavaen rekker ikke helt opp.
function cave() {
  const [rows, cols] = [46, 150];
  const [position, uv, tint, index] = [[], [], [], []];
  // Bildet legges fra siden på veggene og ovenfra i taket. Raden de møtes i, står to ganger.
  const turn = 21;
  for (let row = 0; row <= rows + 1; row++) for (let i = 0; i <= cols; i++) {
    const above = row > turn;
    const j = above ? row - 1 : row;
    const a = (i / cols) * Math.PI * 2;
    const t = j / rows;
    const n = (i % cols) + j * 211;
    const layer = t * 13 + 0.8 * Math.sin(a * 3) + 0.4 * Math.sin(a * 7 + 1);
    const ledge = (layer % 1) ** 3 * Math.max(0, 1 - t * 1.7); // hvert lag stikker litt lenger ut enn det under
    const bump = 2.4 * Math.sin(a * 5 + t * 9) * Math.sin(a * 3 - t * 6 + 1) + (1.1 * Math.sin(a * 13 + t * 17) + 0.4 * Math.sin(a * 29 - t * 31)) * Math.max(0.1, 1 - t * 1.4) + 1.8 * ledge + (1.2 - 0.9 * t) * roll(n);
    const r = (41 - bump * 1.2) * Math.max(0, Math.cos(Math.max(0, t - 0.15) * 1.84)) ** 0.8;
    const y = -2 + 30 * Math.sin(t * 1.5) - (t > 0.5 ? 0.7 * Math.min(1, r / 30) ** 2 * roll(n + 7) + 0.9 * Math.min(1, r / 30) ** 2 * Math.sin(a * 5 + t * 12) * Math.sin(a * 3 - t * 19) : 0);
    position.push(30 + Math.sin(a) * r, y, 36 + Math.cos(a) * r * 1.1);
    if (above) uv.push(Math.sin(a) * r * 0.21, Math.cos(a) * r * 0.23); else uv.push((i / cols) * 56, y * 0.22);
    const k = (0.8 + 0.3 * roll(n * 3)) * (0.04 + 1.05 * Math.exp(-Math.max(0, y) * 0.17)) * (1 - 0.88 * Math.min(1, Math.max(0, t - 0.3) * 2.5)) * (1.15 - 0.6 * ledge) * (0.12 + 0.88 * THREE.MathUtils.smoothstep(r, 4, 24));
    tint.push(k, k * 0.9, k * 0.88);
    if (i < cols && row <= rows && row !== turn) { const q = row * (cols + 1) + i; index.push(q, q + cols + 1, q + 1, q + 1, q + cols + 1, q + cols + 2); }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['uv', uv, 2], ['tint', tint, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(index);
  g.computeVertexNormals();
  // Der veggen møter seg selv, skal lyset gå jevnt over skjøten.
  const { normal } = g.attributes;
  for (let i = 0; i < normal.count; i += cols + 1) {
    const n = [0, 1, 2].map((c) => normal.array[i * 3 + c] + normal.array[(i + cols) * 3 + c]);
    const l = Math.hypot(...n) || 1;
    for (const k of [i, i + cols]) normal.setXYZ(k, n[0] / l, n[1] / l, n[2] / l);
  }
  // Oppe i taket er buktene svakere i lyset, ellers ser fjellet ut som tøy.
  const v = new THREE.Vector3();
  for (let i = 0; i < normal.count; i++) {
    const [x, y, z] = position.slice(i * 3, i * 3 + 3);
    const much = 0.72 * THREE.MathUtils.smoothstep(y, 8, 20);
    v.fromBufferAttribute(normal, i).multiplyScalar(1 - much).addScaledVector(new THREE.Vector3(30 - x, 4 - y, 36 - z).normalize(), much).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

// En dryppstein med ringer, med roten i null og spissen ned.
function dripstone(seed) {
  const line = Array.from({ length: 9 }, (_, i) => new THREE.Vector2(Math.max(0.01, (1 - i / 8) ** 1.5 * (1 + 0.22 * Math.sin(i * 2.6 + seed))), -i / 8));
  return new THREE.LatheGeometry(line.reverse(), 9);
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

// Fjellknausen en lavafoss renner over: et hakk øverst der lavaen kommer, en kant av stein på hver side, og sprekker og hyller nedover.
// Fossen er wide bred og begynner i høyden y. Innover i fjellet er +z.
function brink(wide, y, seed) {
  const [cols, rows, over] = [26, 13, 3], half = wide / 2 + 5.2, p = [], uv = [], index = [];
  for (let j = 0; j <= rows + over; j++) for (let i = 0; i <= cols; i++) {
    const u = (i / cols) * 2 - 1, t = Math.min(1, j / rows), back = Math.max(0, j - rows), aside = Math.abs(u) * half;
    const lip = smooth(wide / 2 - 0.5, wide / 2 + 0.7, aside), chunk = roll(seed + Math.floor(i / 3) * 5.7), grain = roll(seed + i * 3.1 + j * 7.7) - 0.5;
    const top = y - 0.35 + lip * (1.1 + 2.2 * chunk) - 5 * smooth(wide / 2 + 2.6, half, aside);
    const ledge = 0.9 * (Math.ceil(t * 4 + chunk) - t * 4 - chunk); // hyllene
    const wave = 1 + 0.16 * (1 - t) + 0.03 * grain;
    p.push(u * half * wave, -1 + t * (top + 1) - back * back * 0.55 + 0.35 * grain * Math.min(1, j), 0.9 - lip * (2.6 + 1.5 * chunk) + 1.7 * t * lip - ledge * 0.6 + 0.6 * grain + 6 * Math.abs(u) ** 5 + back * 1.9);
    uv.push(u * half * 1.4 / 1.6, (t * y + back * 2) * 1.4 / 1.6);
    if (i < cols && j < rows + over) { const k = j * (cols + 1) + i, m = k + cols + 1; index.push(k, m, k + 1, k + 1, m, m + 1); }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index); g.computeVertexNormals();
  const cut = g.toNonIndexed(), soft = cut.attributes.normal.array.slice(), n = cut.attributes.normal;
  cut.computeVertexNormals();
  for (let i = 0; i < soft.length; i++) n.array[i] = n.array[i] * 0.4 + soft[i] * 0.6; // skarpe brudd, runde flater
  return cut;
}

// Det som står nær lavaen, gløder nederst og på undersiden.
function heated(material) {
  material.fragmentShader = material.fragmentShader.replace('gl_FragColor =', `vec3 raw = texture2D(uMap, vUv).rgb * vTint;
        c += raw * vec3(9.0, 1.7, 0.2) * exp(-max(vP.y, 0.0) * 0.62) * (0.6 - 0.4 * n.y) * (0.9 + 0.1 * sin(uTime * 0.8 + vP.x * 0.3 + vP.z * 0.2));
        gl_FragColor =`);
  return material;
}

// Glødende sprekker i fjellet. De er bare nederst mot lavaen, få og mørkerøde, så hulen er mørk oppover.
function veined(material) {
  material.fragmentShader = material.fragmentShader.replace('gl_FragColor =', `vec2 rock_ = abs(n.y) > 0.7 ? vP.xz : vec2(abs(n.x) > abs(n.z) ? vP.z : vP.x, vP.y);
        vec2 bent_ = rock_ + 3.2 * (texture2D(uNoise, rock_ * 0.045).rg - 0.5);
        float crack_ = abs(texture2D(uNoise, bent_ * 0.034 + 0.3).r - 0.5), fine_ = abs(texture2D(uNoise, bent_ * 0.083 + 0.7).g - 0.5);
        float reach_ = smoothstep(11.0, -1.0, vP.y) * smoothstep(0.5, 0.64, texture2D(uNoise, rock_ * 0.021 + 0.5).b + 0.06);
        float vein_ = (smoothstep(0.02, 0.004, crack_) + 0.6 * smoothstep(0.014, 0.002, fine_)) * reach_, halo_ = exp(-crack_ * 26.0) * reach_;
        float pulse_ = 0.55 + 0.75 * texture2D(uNoise, rock_ * 0.05 - uTime * 0.012).r;
        c += (vec3(1.1, 0.17, 0.015) * vein_ + vec3(0.2, 0.02, 0.002) * halo_) * pulse_;
        gl_FragColor =`);
  return material;
}

async function build(bane, renderer) {
  const [floor, rust, stone, concrete, beasts] = await Promise.all([picture('romskip-gulv', { renderer, along: 4 }), picture('metall-vegg', { renderer }), picture('by-grus', { renderer }), picture('by-betong', { renderer }), loadBeasts()]);
  const group = new THREE.Group();
  const [plate, iron, rock, block] = [new Pile(), new Pile(), new Pile(), new Pile()];
  const lamps = DECKS.flatMap(([x0, x1, z0, z1, h, kind]) => (kind || Math.min(x1 - x0, z1 - z0) < 4 ? [] : [-1, 1].map((s) => [(x0 + x1) / 2 + s * ((x1 - x0) / 2 - 0.15), h + 2.3, (z0 + z1) / 2 + s * ((z1 - z0) / 2 - 0.15)])));
  const deep = (map, more, how) => heated(lamplit(rich(grit(map, more), { shade: false, ...how }), lamps));
  const mats = {
    floor: deep(floor, { pale: 0.2, bright: 2.5, wet: 0.5 }, { relief: 0.02, worn: 0.55 }), rust: deep(rust, { pale: 0.3, bright: 1.5, wet: 0.3 }, { relief: 0.015, worn: 0.4 }), concrete: deep(concrete, { pale: 0.5, bright: 1.7 }, { relief: 0.02, worn: 0.5 }),
    stone: veined(heated(rich(grit(stone, { pale: 0.6, bright: 1.7, wet: 0.2 }), { shade: false, relief: 0.05, worn: 0.45 }))),
    step: heated(rich(grit(stone, { pale: 0.6, bright: 1.7, wet: 0.2 }), { shade: false, relief: 0.05, worn: 0.45 })), // steinene du hopper på har ingen sprekker, ellers ser trygg grunn ut som lava
  };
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
      bane.plates.push(pin(x, z, h, h + 2.2));
      iron.add(new THREE.CylinderGeometry(0.05, 0.24, 0.16, 10), new THREE.Matrix4().makeTranslation(x, h + 2.46, z), steel, 0.4);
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
    const label = sign([mark], { kind: 'metall', wide: 0.8, high: 0.8, board: '#5a4a3c', ink: '#f0dcb0' });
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
  const lump = crag(3);
  for (let i = 0; i < 70; i++) {
    const a = roll(i * 1.7) * 6.28;
    const far = i < 44 ? 27 + 9 * roll(i * 2.3) : 6 + 22 * roll(i * 2.3);
    const [x, z] = [30 + Math.sin(a) * far, 36 + Math.cos(a) * far * 1.1];
    const s = i < 44 ? 1.4 + 2.6 * roll(i * 3) : 0.5 + 0.6 * roll(i);
    if (i % 2 && i < 60) { // dryppstein fra taket
      const long = 3 + 6 * roll(i * 5);
      const wide = 0.5 + long * 0.13;
      if (Math.abs(30 + Math.sin(a) * far * 0.8 - 27) > 6.5 || Math.cos(a) > 0)      for (const [k, dx, dz] of [[1, 0, 0], [0.55, wide * 1.3, 0.4], [0.4, -wide, wide]]) rock.add(dripstone(i + dx), new THREE.Matrix4().makeScale(wide * k, long * k * 1.15, wide * k).setPosition(30 + Math.sin(a) * far * 0.8 + dx, 25 - (far > 26 ? 6 : 0), 36 + Math.cos(a) * far * 0.85 + dz), [0.3, 0.25, 0.24], 0.3);
    }
    rock.add(lump, new THREE.Matrix4().compose(new THREE.Vector3(x, s * 0.1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 2, i)), new THREE.Vector3(s, s * (i < 44 ? 1.6 : 0.6), s)), [0.5, 0.45, 0.45], 1);
  }
  // Basaltsøyler i klynger langs veggen, høyest innerst.
  const pillar = new THREE.CylinderGeometry(1, 1.04, 1, 6);
  for (let i = 0; i < 210; i++) {
    const a = Math.floor(roll(i * 1.9) * 15) / 15 * 6.28 + 0.26 * (roll(i * 3.3) - 0.5);
    const far = 30 + 8 * roll(i * 4.7);
    const [x, z, w] = [30 + Math.sin(a) * far, 36 + Math.cos(a) * far * 1.1, 0.55 + 0.35 * roll(i * 5)];
    if (z < 9 && Math.abs(x - 27) < (RICH ? 17 : 11)) continue; // der sitter kongen
    const high = 1.5 + (far - 29) * (0.6 + 1.1 * roll(i * 7.7));
    const k = 0.42 + 0.22 * roll(i);
    rock.add(pillar, new THREE.Matrix4().makeRotationY(0.5).scale(new THREE.Vector3(w, high + 2, w)).setPosition(x, high / 2 - 1, z), [k, k * 0.92, k * 0.92], 0.4);
  }
  // Kongen er støpt inn i fjellet, med to store rør inn fra sidene. På Quest 3 er hele fjellveggen et ansikt i stedet, se lavakjempe.js.
  const [kx, ky, kz] = KING.at;
  if (RICH) face(rock);
  else for (let i = 0; i < 16; i++) {
    const a = (i / 15) * Math.PI * 1.25 - 0.4;
    const s = 2.6 + 1.6 * roll(i * 3);
    rock.add(lump, new THREE.Matrix4().compose(new THREE.Vector3(kx + Math.cos(a) * 7.8, ky + 0.5 + Math.sin(a) * 7.4, kz - 3.4), new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 2, i)), new THREE.Vector3(s, s, s)), [0.4, 0.35, 0.35], 0.5);
  }
  if (!RICH) for (const s of [-1, 1]) {
    for (const [from, to, w] of [[[kx + s * 5.2, ky + 1.5, kz + 0.4], [kx + s * 17, ky + 3.4, kz + 2.5], 0.75], [[kx + s * 5, ky - 2.6, kz + 0.6], [kx + s * 18, ky - 6.8, kz + 4], 0.5]]) {
      iron.rod(from, to, w, [0.6, 0.5, 0.46], 14);
      for (let k = 0.12; k < 1; k += 0.2) iron.rod(from.map((c, n) => c + (to[n] - c) * k), from.map((c, n) => c + (to[n] - c) * (k + 0.03)), w * 1.22, [0.8, 0.6, 0.5], 14);
    }
  }
  const king = RICH ? embers() : idol(beasts, KING);
  const stream = RICH ? pour(LIP, { wide: 9, out: 3.4, fall: 7.5, hot: true }) : pour([kx, ky - KING.size * 0.9, kz + KING.size * 0.44], { wide: 4.8, out: 2.4, fall: 11, hot: true });
  const spurts = new Spurts();
  const lizards = new Salamanders(beasts, [
    { at: [24.4, 5.01, 65.6], x: 1.6, z: 1.4 }, { at: [30.6, 5.01, 34], x: 1, z: 1.4 }, { at: [46, 4.01, 38], x: 1.4, z: 1.4 }, { at: [50.4, 5.01, 12.6], x: 1, z: 1.6 },
    { at: [24, 5.01, 11], x: 1.4, z: 1.6 }, { at: [13.8, 5.01, 38], x: 1.4, z: 1.2 }, { at: [9.4, 5.01, 17], x: 0.9, z: 3 }, { at: [37, 6.52, 12], x: 4, z: 0.8 },
  ]);
  group.add(king, stream, spurts.mesh, lizards.mesh);
  const rumble = new Steady('lavaelv', [kx, 4, 5], { level: 0.7, reach: 6 });
  belongings(iron, plate);
  // Fossene, og støpeøsa som henger over lavaen og heller.
  const spout = ladle(iron, [38.5, 13.5, 47], 2.5, 28);
  const falls = FALLS.map(([a, y, wide]) => [30 + Math.sin(a) * 37.5, y, 36 + Math.cos(a) * 37.5 * 1.1, a + Math.PI, wide, 5, y]);
  for (const [n, [x, y, z, , wide]] of falls.entries()) rock.add(brink(wide, y, n * 13 + 5), new THREE.Matrix4().makeRotationY(FALLS[n][0]).setPosition(x, 0, z), [0.66, 0.55, 0.52], 0.5);
  group.add(lavafalls([...falls, [...spout, Math.PI / 2, 1.1, 1.1, spout[1]]]));
  const lava = new THREE.Mesh(new THREE.PlaneGeometry(110, 110).rotateX(-Math.PI / 2).translate(30, 0, 36), lavaMaterial());
  group.add(lava);
  const splashes = [...falls.map(([x, , z, turn, wide]) => [x + Math.sin(turn) * 5.6, 1.4, z + Math.cos(turn) * 5.6, wide]), [spout[0] + 1.2, 0.8, spout[2], 1.6]]; // skjæret der de treffer
  group.add(look.billboards([...lamps.map((at) => ({ place: [...at, 0], size: [1.7, 1.7], tint: [1.5, 0.85, 0.4, 0] })), ...splashes.map(([x, y, z, wide]) => ({ place: [x, y, z, 0], size: [wide * 2.6, wide * 1.7], tint: [1.5, 0.5, 0.1, 0] }))], look.halo()));
  const bulbs = new Pile();
  for (const at of lamps) bulbs.add(new THREE.SphereGeometry(0.11, 10, 8), new THREE.Matrix4().makeTranslation(...at));
  group.add(bulbs.mesh(new THREE.MeshBasicMaterial({ color: '#ffd9a0' })));

  const stones = bane.sinks.map((p, i) => { const m = new THREE.Mesh(basalt(p.x1 - p.x0, 8, i * 9), mats.step); m.position.set((p.x0 + p.x1) / 2, p.h0, (p.z0 + p.z1) / 2); group.add(m); return [p, m]; });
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
  for (const p of bane.slides) { const z = (p.z0 + p.z1) / 2; iron.rod([p.middle - 5, 4.3, z], [p.middle + 5, 4.3, z], 0.12, steel, 7); for (const k of [-1, 1]) iron.box([p.middle + k * 5, 1.2, z], [0.5, 6.4, 0.5], { tint: [0.8, 0.7, 0.66] }); }

  const fires = look.billboards(JETS.flatMap(([z]) => [0, 1, 2, 3, 4].map((k) => ({ place: [46.5 + k * 0.75, 5, z, roll(k + z)], size: [1, 1] }))), look.flame());
  fires.renderOrder = 11;
  group.add(fires, look.billboards(Array.from({ length: 60 }, (_, i) => ({ place: [8 + 46 * roll(i * 1.3), 0.2 + 4 * roll(i * 3), 6 + 60 * roll(i * 2.1), roll(i)], size: [0.07, 0.07] })), look.embers()), falling(130, { speed: 0.25, wide: 15, size: 0.02, tint: [1, 0.5, 0.25], alpha: 0.8, wind: [0.2, -1.8] }));

  const words = [
    [sign(['THE FLOOR', 'IS LAVA'], { kind: 'metall', wide: 1.8, high: 0.95, board: '#8a2412', ink: '#ffc46a' }), [29.6, 6.1, 58.4], 0, 5],
    [sign(['SUS?'], { kind: 'metall', wide: 0.9, high: 0.5, board: '#c78a1e', ink: '#26140a', tilt: -0.06 }), [42.12, 6.75, 12], Math.PI / 2, null],
    [sign(['GET GOOD'], { kind: 'metall', wide: 1.6, high: 0.6, board: '#2f3a40', ink: '#ffcf80' }), [12, 7.6, 26.1], 0, null],
    [sign(["DON'T WALK.", 'SWING!'], { wide: 1.6, high: 0.85, board: '#4b3a2c', ink: '#f0dcb0' }), [44.8, 5.1, 32.3], 0, 4],
  ];
  for (const [mesh, [x, y, z], turn, low] of words) {
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    group.add(mesh);
    if (low !== null) iron.box([x, (y + low) / 2, z - 0.07], [0.09, y - low + 0.5, 0.09], { tint: steel });
  }
  // Hulen og steinene, og alt jernet, tegnes i én omgang hver.
  const wall = cave();
  const first = rock.position.length / 3;
  for (const name of ['position', 'normal', 'uv', 'tint']) for (const v of wall.attributes[name].array) rock[name].push(v);
  for (const v of wall.index.array) rock.index.push(v + first);
  group.add(plate.mesh(mats.floor), iron.mesh(mats.rust), rock.mesh(mats.stone), block.mesh(mats.concrete));

  const ring = new THREE.TorusGeometry(0.13, 0.028, 8, 18).translate(0, -0.1, 0);
  ring.setAttribute('tint', new THREE.Float32BufferAttribute(new Float32Array(ring.attributes.position.count * 3).fill(1.2), 3));
  // Gnister når du griper en kjetting eller lander på jernet.
  const bits = new Bits([[3, 1.5, 0.4], [2.6, 0.9, 0.15], [2.4, 0.6, 0.08]], { size: 0.022, fall: 1.4, glow: true });
  group.add(bits.mesh);
  bane.shed = (at, many, wide) => bits.burst(at, many, 1.6, wide);
  bane.chains = { links: true, grabbed: (at, sling, hard) => bits.burst(at, 8 + Math.round(12 * hard), 1.3, 0.05), rope: grit(rust, { pale: 0.7, bright: 1.7, wet: 0.4 }), grip: { geometry: ring, material: gritMany(rust, { pale: 0.6, bright: 2, wet: 0.5 }) } };

  const awake = king.material.uniforms.uAwake;
  let [splash, breath] = [2, 0];
  const mill = gears(mats.rust);
  group.add(...mill.wheels);
  const world = await finish(bane, renderer, group, { mood: 'lava', fog: [0.16, 0.07, 0.045], sky: false, dispose: () => rumble.dispose(), update: (delta) => {
    mill.update(delta);
    const { game } = bane;
    if (game) {
      const { head } = game;
      lizards.update(delta, game);
      rumble.update(game);
      // Brølet: øynene tennes sakte, så rister alt, og det spruter rundt munnen.
      bane.next = (bane.next ?? 9) - delta;
      bane.wake = Math.max(0, (bane.wake ?? 0) - delta);
      const roar = bane.next < 0 ? Math.min(1, -bane.next / 0.5) * Math.min(1, (3.4 + bane.next) / 0.8) : 0;
      if (bane.next < 0 && !bane.roars) { bane.roars = true; game.sound?.from('steinape', [kx, ky, kz + 6], { level: 1.2, reach: 26 }); game.shudder(0.6, 900); }
      if (bane.next < -3.4) { bane.roars = false; bane.next = ROAR; }
      const goal = Math.max(0.42, roar, bane.next < 2 ? 1 - Math.max(0, bane.next) / 2 : 0, bane.wake > 0 ? 0.9 : 0);
      awake.value += (goal - awake.value) * Math.min(1, delta * 4);
      stream.material.uniforms.uMore.value = awake.value;
      king.position.y = (RICH ? 0 : ky) + 0.05 * roar * Math.sin(air.uTime.value * 17);
      breath -= delta;
      if (breath < 0) { breath = roar ? 0.07 : 0.5; world.puffs.puff(kx + (Math.random() - 0.5) * 4, roar ? ky - 6.4 : 1, roar ? kz + 7 : 6, 3, roar ? 4.5 : 2.6, (Math.random() - 0.5) * 2, roar ? 0.1 : 1.8, roar ? 4 : 0.6); if (roar) spurts.burst(kx + (Math.random() - 0.5) * 6, 0, 5.4, 2, 1.3); }
      // Lavaen bobler og spruter et stykke unna deg, aldri der du står.
      splash -= delta;
      if (splash < 0) {
        splash = 2.6 + 3.4 * Math.random();
        const turn = Math.random() * 6.28;
        const far = 7 + 9 * Math.random();
        const [x, z] = [head.x + Math.sin(turn) * far, head.z + Math.cos(turn) * far];
        const roofed = bane.pieces.some((p) => x > p.x0 - 1.2 && x < p.x1 + 1.2 && z > p.z0 - 1.2 && z < p.z1 + 1.2);
        if (!roofed && x > 0 && x < WIDE && z > 6 && z < LONG) { spurts.burst(x, 0, z, 7); game.sound?.from('lavasprut', [x, 0.5, z], { level: 0.8, rate: 0.85 + 0.3 * Math.random(), reach: 5 }); if (far < 9) game.shudder(0.15, 80); }
      }
    }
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
  return world;
}

const BARRELS = [[31.3, 5, 59], [31.2, 5, 59.9], [22.8, 5, 33], [51.2, 4, 39.2], [50.4, 4, 39.3], [43, 5, 17.2], [8.8, 5, 12], [9.7, 5, 11.8], [31.2, 5, 17.2]];

// Det arbeiderne lot stå igjen: tønner, bøtter, spader og det de spiste.
function belongings(iron, plate) {
  const barrel = (x, h, z, k = 1) => {
    iron.add(new THREE.CylinderGeometry(0.34 * k, 0.34 * k, 0.95 * k, 16), new THREE.Matrix4().makeTranslation(x, h + 0.475 * k, z), [0.75, 0.45, 0.32], 0.5);
    for (const y of [0.03, 0.33, 0.63, 0.93]) iron.add(new THREE.TorusGeometry(0.345 * k, 0.022, 6, 18).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(x, h + y * k, z), [0.95, 0.85, 0.8], 0.5);
  };
  for (const [x, h, z] of BARRELS) barrel(x, h, z);
  for (const [x, h, z, turn] of [[23, 5, 64, 0.4], [14.6, 5, 33.4, 2], [43.4, 5, 11.4, 1]]) {
    iron.add(new THREE.CylinderGeometry(0.2, 0.15, 0.32, 12, 1, true), new THREE.Matrix4().makeTranslation(x, h + 0.16, z), [0.9, 0.9, 0.95], 0.5);
    // En spade ligger ved siden av.
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    iron.rod([x + 0.4, h + 0.04, z], [x + 0.4 + c * 1.1, h + 0.04, z + s * 1.1], 0.022, [1.1, 0.8, 0.5], 6);
    iron.box([x + 0.4 + c * 1.27, h + 0.03, z + s * 1.27], [0.34, 0.02, 0.24], { turn: new THREE.Matrix4().makeRotationY(-turn), tint: [1, 1, 1.05] });
  }
  for (const [x, h, z] of [[25.2, 5, 61.4], [29.8, 5, 38.6], [47, 4, 34.2], [11, 5, 36.8], [30.4, 5, 10]]) plate.add(peel(), new THREE.Matrix4().makeRotationY(x * 3).setPosition(x, h + 0.015, z), [2.6, 1.9, 0.3], 0.02);
}
