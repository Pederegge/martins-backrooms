// Månen: en hemmelig verden der du nesten ikke veier noe. Portalen står i det skjulte rommet hos kopiene.
// Et hopp varer i flere sekunder, steinene svever, og kratrene som ryker, blåser deg høyt opp. Jorda henger over fjellene.
import * as THREE from 'three';
import * as look from './flater.js';
import { Height, Secret, finish, fling, plate, slant } from './hemmelig.js';
import { grounded } from './underskygge.js';
import * as built from './maanepynt.js';
import { POCKED } from './langtned.js';
import { crystals, nebula, saucer, wreckage } from './landemerker.js';
import { sign } from './skilt.js';
import { MOODS, Pile, grit, picture } from './ruinlys.js';
import { Shade, rich } from './dagslys.js';
import { Bits } from './dyr.js';
import { painted } from './maling.js';
import { rollB as roll, smooth } from './smaatt.js';

const [WIDE, LONG] = [84, 88];
const START = { x: 20, y: 36, turn: 0 };
const PULL = 0.145;      // så hardt drar månen i deg, mot 1 hjemme

// Hard, hvit sol lavt på himmelen, helt svart himmel, og bare litt lys tilbake fra bakken.
MOODS.maane = { low: [0.012, 0.014, 0.02], glow: [0.02, 0.022, 0.03], high: [0.002, 0.003, 0.008], sun: [2.3, 2.2, 2.05], soft: [0.12, 0.135, 0.18], way: [0.72, 0.42, 0.34], thick: 0.0006 };

// Kratrene: midten, hvor brede og hvor dype.
const CRATERS = [[24, 40, 9, 3.2], [58, 62, 8, 2.8], [46, 26, 11, 4.6], [16, 66, 5, 1.6], [64, 38, 5.5, 2], [30, 18, 5, 1.7], [38, 56, 3.4, 1], [70, 74, 4, 1.4], [50, 78, 3.6, 1.1], [12, 24, 4, 1.4], [70, 16, 5, 1.8]];
function ground(x, z) {
  let h = 0.7 * Math.sin(x * 0.11 + 1) * Math.cos(z * 0.09) + 0.28 * Math.sin(x * 0.31 - z * 0.23) + 0.1 * Math.sin(x * 0.83 + z * 0.61);
  for (const [cx, cz, r, deep] of CRATERS) {
    const d = Math.hypot(x - cx, z - cz) / r;
    if (d < 1.7) h += d < 1 ? -deep * (1 - d * d) + deep * 0.28 * smooth(0.7, 1, d) : deep * 0.28 * (1 - smooth(1, 1.7, d));
  }
  const edge = Math.min(x - 4, WIDE - 4 - x, z - 4, LONG - 4 - z);
  return h + 13 * smooth(3, -14, edge) * (0.55 + 0.45 * Math.sin(x * 0.21 + z * 0.17) ** 2) + 1.6 * smooth(4, -2, edge);
}

// Steinsøylene du kan stå på: midten, bredden og høyden over null. De blir høyere og høyere.
const STACKS = [[34, 40, 3, 3.2], [38, 33.5, 2.8, 6.2], [53, 34, 2.8, 9.6], [57, 26, 2.8, 13], [50, 17, 3, 16.4]];
// Steinene som svever: midten, bredden, høyden, hvor langt de driver og når på runden de begynner.
const FLOATS = [[44, 13, 2.8, 19.2, 1.6, 0], [36, 14, 2.6, 22, 1.8, 2], [30.5, 18.4, 2.8, 23.8, 1.4, 4]];
const ISLAND = [15, 25, 24, 33, 27]; // øya som svever høyest, der nuggeten og den ene portalen er
// Kratrene som ryker, og blåser deg opp: midten og farten som [x, opp, z].
const VENTS = [[58, 62, [0, 6.6, 0]], [16, 66, [0.7, 6, -2]], [64, 38, [-1, 7, -1.2]]];
const PUFFS = 1.4;       // sekunder du må stå der før det smeller
// Månelanderen: beina, dekket og kapselen på toppen.
const LANDER = { x: 60, z: 74 };
const LAND = [[-2.6, 2.6, -2.6, 2.6, 3.4, 1.4], [-1.7, 1.7, -1.7, 1.7, 6.4, 3]];

const NUGGETS = [
  { at: [LANDER.x, 7.6, LANDER.z], hint: 'Climb the moon lander!' }, // oppå månelanderen
  { at: [46, -2.6, 26], hint: 'Look in the dark crater.' },            // på bunnen av det dypeste krateret, i skyggen
  { at: [58, 13.6, 62], hint: 'Use the smoking hole!\nIt blows us up.', via: (bane, { head }) => (head.y < 6 ? [58, ground(58, 62) + 1, 62] : null) },            // rett over krateret som blåser
  { at: [57, 13.7, 26], hint: 'Climb the tall rocks!' },            // på den nest høyeste søylen
  { at: [17, 27.8, 26], hint: 'Get to\nthe floating island!' },            // på øya som svever
];

const HOUSE = { x: 26.5, z: 58, r: 3 }; // veksthuset
const HELPER = [[31.5, 60], [33.4, 64.5], [32, 69], [27, 68.6], [24, 64.5], [28, 63.6]]; // runden til roboten

// De løse steinene på bakken: midten og størrelsen.
const LOOSE = Array.from({ length: 150 }, (_, i) => ({ i, x: 5 + (WIDE - 10) * roll(i * 1.3), z: 5 + (LONG - 10) * roll(i * 2.9), s: 0.12 + 0.75 * roll(i * 5.1) ** 4 }))
  .filter(({ x, z }) => Math.hypot(x - 41, z - 76) >= 6 && Math.hypot(x - HOUSE.x, z - HOUSE.z) >= 5 && HELPER.every(([a, b]) => Math.hypot(a - x, b - z) >= 2.4) && VENTS.every(([a, b]) => Math.hypot(a - x, b - z) >= 2));
const ROVER = { x: 49, z: 68 };
const WRECK = [[75, 10, -5], 15, { turn: -0.35, tilt: 0.62, roll: 0.16 }]; // romskipet som styrtet i fjellet mot nord
const FLAG = { x: 36, z: 66 };

// Søylene er bredere nederst enn der du står, så veggen følger steinen utover et stykke om gangen.
const feet = STACKS.flatMap(([x, z, w, h]) => {
  const deep = h - ground(x, z) + 1.5;
  return Array.from({ length: 12 }, (_, i) => (i + 0.5) / 12).flatMap((t) => {
    const r = (w / 2) * (1 + 0.35 * t ** 1.3) * 1.1 - 0.2;
    const y = h - 0.01 - t * deep;
    const [low, high] = [y - deep / 24 + 0.1, y + deep / 24 - 0.35];
    return r < w / 2 ? [] : [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]].map(([a, b, c, d]) => plate([x + a * r, z + b * r], [x + c * r, z + d * r], low, high));
  });
});

// Det som er til å gå på eller støte mot: steinene, beina og motoren på landeren, flaggstanga og parabolen på bilen.
function solids() {
  const { x: lx, z: lz } = LANDER;
  const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => {
    const [x, z] = [lx + a * 3.7, lz + b * 3.7];
    const y = ground(x, z);
    return [...slant([x, y + 0.2, z], [lx + a * 2.4, 3, lz + b * 2.4], 0.12), ...slant([x, y + 0.9, z], [lx + a * 1.4, 2.1, lz + b * 2.4], 0.07), ...slant([x, y + 0.9, z], [lx + a * 2.4, 2.1, lz + b * 1.4], 0.07)];
  });
  const cy = ground(ROVER.x, ROVER.z);
  return [
    ...LOOSE.filter(({ s }) => s > 0.3).map(({ x, z, s }) => ({ x, z, r: s * 1.1, top: ground(x, z) + s * 0.9 - 0.01, stand: true })),
    ...legs, { x: lx, z: lz, r: 0.95, top: 2.1 },
    // Slusen inn til veksthuset, og kuppelen i trinn, så du kan hoppe opp på den.
    ...[3, 3.5].map((far) => ({ x: HOUSE.x + Math.sin(0.75) * far, z: HOUSE.z + Math.cos(0.75) * far, r: 0.75, top: ground(HOUSE.x, HOUSE.z) + 1.5, stand: true })),
    ...[[3.1, 1.3], [2.75, 2.15], [2.2, 2.85], [1.4, 3.35], [0.55, 3.65]].map(([r, top]) => ({ x: HOUSE.x, z: HOUSE.z, r, top: ground(HOUSE.x, HOUSE.z) + top, stand: true })),
    { x: FLAG.x, z: FLAG.z, r: 0.05, top: ground(FLAG.x, FLAG.z) + 3.2 },
    { x: ROVER.x, z: ROVER.z - 1.2, r: 0.05, low: cy, top: cy + 2.2 }, { x: ROVER.x, z: ROVER.z - 1.2, r: 0.7, low: cy + 1.9, top: cy + 2.3 },
  ];
}

// Månebilen: lasteplanet med hjulene, setene og ryggene.
function rover() {
  const { x, z } = ROVER;
  const y = ground(x, z);
  const box = (x0, x1, z0, z1, h, thick) => ({ x0: x + x0, x1: x + x1, z0: z + z0, z1: z + z1, h0: y + h, h1: y + h, along: 'x', solid: true, thick });
  return [box(-1.15, 1.15, -1.65, 1.65, 0.83, 1.6), box(-0.73, 0.73, -0.1, 0.57, 1.11, 0.3), box(-0.73, 0.73, 0.45, 0.6, 1.75, 1), box(-0.7, 0.7, 0.8, 1.5, 1.25, 0.5)];
}

const flat = (x, z, w, h, thick, more = {}) => ({ x0: x - w / 2, x1: x + w / 2, z0: z - w / 2, z1: z + w / 2, h0: h, h1: h, along: 'x', solid: true, thick, ...more });

export function map() {
  const floats = FLOATS.map(([x, z, w, h, far, phase]) => flat(x, z, w, h, 1.6, { moves: true, middle: [x, z], half: w / 2, far, phase }));
  const [ix0, ix1, iz0, iz1, ih] = ISLAND;
  const { hull, stones } = wreckage(ground, ...WRECK, 4);
  const helper = { x: HELPER[0][0], z: HELPER[0][1], r: 0.42, top: 1.6 }; // følger roboten rundt
  const bane = new Height({
    name: 'The moon', key: 'maane', wide: WIDE / 2, long: LONG / 2, kill: -40, roof: 60, ground, open: [[6, 6, WIDE - 6, LONG - 6]], start: START,
    pieces: [
      ...STACKS.map(([x, z, w, h]) => flat(x, z, w, h, 30)), ...floats,
      { x0: ix0, x1: ix1, z0: iz0, z1: iz1, h0: ih, h1: ih, along: 'x', solid: true, thick: 3 },
      ...LAND.map(([x0, x1, z0, z1, h, thick]) => ({ x0: LANDER.x + x0, x1: LANDER.x + x1, z0: LANDER.z + z0, z1: LANDER.z + z1, h0: h, h1: h, along: 'x', solid: true, thick })), ...rover(), ...hull,
    ],
    trunks: [...solids(), ...stones, helper],
    things: [{ type: 'portal', x: 20, y: 39, turn: 0, colour: 'varm', to: 'kopiene' }, { type: 'portal', x: 11, y: 14, turn: 2, colour: 'varm', to: 'kopiene' }],
  });
  bane.plates.push(...feet);
  Object.assign(bane, { floats, helper, air: 'maane' });
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new Moon(quest);
  return bane;
}

class Moon extends Secret {
  constructor(quest) {
    super(quest, { hello: 'Jump! We weigh\nalmost nothing here.', nuggets: NUGGETS, chest: { at: [38.8, 68], turn: 0.42 }, tick });
    this.bane.clock = () => this.time;
    this.game.arms.pull = PULL;
  }

  leave() {
    this.game.arms.pull = 1;
    super.leave();
  }
}

function tick({ game, bane, secret, delta, under }) {
  const { head } = game;
  const { time } = secret;
  for (const p of bane.floats) {
    const [x, z] = [p.middle[0] + p.far * Math.sin(time * 0.35 + p.phase), p.middle[1] + 0.6 * p.far * Math.cos(time * 0.27 + p.phase)];
    const [dx, dz] = [x - p.half - p.x0, z - p.half - p.z0];
    p.x0 += dx; p.x1 += dx; p.z0 += dz; p.z1 += dz;
    if (under === p) { game.body.position.x += dx; game.body.position.z += dz; }
  }
  // Støv når du lander på bakken etter et langt hopp.
  const low = bane.groundAt(head.x, head.z);
  const down = Math.abs(game.low - game.baseAt(head.x, head.z)) < 0.08;
  if (down && bane.aloft > 0.8 && !under && !game.trip) { game.world.puffs.ring(head.x, low, head.z, 1, { many: 9, size: 0.6, seconds: 2.4, up: 0.35 }); game.sound.from('steg', [head.x, low, head.z], { level: 0.7, rate: 0.6, reach: 3 }); game.shudder(0.3, 90); }
  bane.aloft = down ? 0 : (bane.aloft ?? 0) + delta;
  // Kraterne som blåser. Det ryker mer og mer, og så går det.
  let on = -1;
  for (const [i, [x, z]] of VENTS.entries()) if (down && !under && Math.hypot(head.x - x, head.z - z) < 1.7) on = i;
  bane.heat = on >= 0 && on === bane.vent ? (bane.heat ?? 0) + delta : 0;
  if (on >= 0 && on !== bane.vent) game.sound.from('ras', [head.x, low, head.z], { level: 0.7, rate: 0.7, reach: 4 });
  bane.vent = on;
  if (on >= 0) game.shudder(0.1 + 0.3 * Math.min(1, bane.heat / PUFFS), 40);
  if (bane.heat > PUFFS) {
    const [x, z, way] = VENTS[on];
    bane.heat = 0;
    fling(game, way);
    for (let i = 0; i < 14; i++) game.world.puffs.puff(x + (Math.random() - 0.5), low + 0.2 + i * 0.35, z + (Math.random() - 0.5), 1.2, 2.6, (Math.random() - 0.5) * 1.5, 4, (Math.random() - 0.5) * 1.5);
    game.sound.from('fallvind', [x, low, z], { level: 1.2, reach: 8 });
    game.shudder(1, 260);
  }
}

// Krystallene: sted, størrelse og farge. Alle står utenfor der du kan gå.
const [BLUE, PALE] = [[0.05, 0.2, 0.42], [0.16, 0.24, 0.36]];
const CRYSTALS = [[2.5, 58, 5.5, BLUE], [3.5, 46, 3.6, PALE], [1.5, 30, 6.5, PALE], [14, 2, 5, BLUE], [30, 1.5, 4.2, PALE], [58, 1.5, 6, BLUE], [81.5, 26, 5, PALE], [82, 46, 6.5, BLUE], [80.8, 54, 3.4, PALE], [82, 68, 5, PALE], [70, 85.5, 5.5, BLUE], [28, 85, 6, PALE], [10, 84, 4.6, BLUE]];

const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

// En kantete stein som fyller flaten den har på toppen, og smalner av nedover.
function rock(pile, x, z, w, top, deep, seed, tint, taper = 0.75, sides = 24, round = false) {
  const rows = Math.max(3, Math.min(20, Math.round(deep / 0.55)));
  const g = new THREE.CylinderGeometry(1, 1, 1, sides, rows);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = 0.5 - p.getY(i);
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const far = Math.hypot(p.getX(i), p.getZ(i));
    const col = Math.round((a / 6.2832) * sides + sides) % sides;
    const row = Math.round(t * rows);
    // Store sprekker nedover, lag på tvers og små hakk.
    const crack = roll(seed + Math.floor(col / 3) * 5.7) - 0.5;
    const bump = 1 + (t > 0.01 ? 0.13 * crack * Math.min(1, t * rows * 0.5) + 0.07 * (roll(seed + row * 3.3) - 0.5) + 0.1 * (roll(seed + col * 3.1 + row * 7.7) - 0.5) : -0.05);
    const square = round ? 1 + 0.25 * (roll(seed + col) - 0.5) : 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))); // nesten firkantet, så du ikke står i lufta i hjørnene
    const r = (w / 2) * (0.35 + 0.65 * square) * (1 - (1 - taper) * t ** 1.3) * bump * 1.06;
    p.setXYZ(i, Math.sin(a) * far * r, top - 0.01 - t * deep, Math.cos(a) * far * r);
  }
  // Bruddene er skarpe, men hver flate er litt rund.
  const cut = g.toNonIndexed();
  g.computeVertexNormals();
  const [soft, order] = [g.attributes.normal, g.index];
  cut.computeVertexNormals();
  const n = cut.attributes.normal;
  for (let i = 0; i < n.count; i++) { const k = order.getX(i); n.setXYZ(i, n.getX(i) * 0.45 + soft.getX(k) * 0.55, n.getY(i) * 0.45 + soft.getY(k) * 0.55, n.getZ(i) * 0.45 + soft.getZ(k) * 0.55); }
  pile.add(cut, at(x, 0, z), tint, 0.24);
}

function stars() {
  const place = [];
  const tint = [];
  for (let i = 0; i < 1500; i++) {
    const [a, y] = [roll(i * 1.7) * 6.2832, -0.1 + 1.1 * roll(i * 3.3)];
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    place.push(Math.sin(a) * r * 230 + WIDE / 2, y * 230, Math.cos(a) * r * 230 + LONG / 2);
    const k = Math.sin(a) * r * 0.866 + y * 0.383 - Math.cos(a) * r * 0.319 > 0.978 ? 0 : 0.25 + 0.75 * roll(i * 5.9) ** 4; // ingen stjerner foran planeten
    tint.push(k, k * (0.9 + 0.1 * roll(i)), k * (0.85 + 0.3 * roll(i * 2)));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false }));
}

// Jorda, med dag og natt etter den samme sola som skinner på månen.
function earth(map) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(24, 48, 32), new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uWay: { value: new THREE.Vector3(...MOODS.maane.way).normalize() } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vP; void main() { vUv = uv; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform vec3 uWay; varying vec2 vUv; varying vec3 vN, vP;
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
        float day = smoothstep(-0.12, 0.5, dot(n, uWay)), rim = pow(1.0 - max(dot(n, v), 0.0), 2.6);
        vec3 c = texture2D(uMap, vUv).rgb * 1.5 * day + vec3(0.25, 0.5, 1.0) * rim * (0.15 + 1.1 * day);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.position.set(8, 66, -120);
  mesh.rotation.set(0.35, 1.2, 0.3);
  return mesh;
}

async function build(bane, renderer) {
  const [dust, globe, leaves] = await Promise.all([picture('by-betong', { renderer, along: 4 }), picture('jorda', { renderer }), picture('jungel-blader', { repeat: false, renderer })]);
  const group = new THREE.Group();
  const coat = painted();
  const mats = {
    dust: rich(grit(dust, { pale: 0.94, bright: 1.55 }), { relief: 0.002, worn: 0.25, warm: 0.02, more: POCKED }),
    stone: rich(grit(dust, { pale: 0.9, bright: 1.35 }), { relief: 0.006, worn: 0.35, warm: 0.02 }),
    gloss: rich(grit(coat, { pale: 0, bright: 1.1, wet: 0.7 }), { relief: 0, worn: 0.1, warm: 0.03 }),
  };
  // Bakken, og fjellene rundt.
  const [step, far] = [1.2, 40];
  const [cols, rows] = [Math.round((WIDE + far * 2) / step / 1.6), Math.round((LONG + far * 2) / step / 1.6)];
  const land = new THREE.PlaneGeometry(1, 1, cols, rows).rotateX(-Math.PI / 2);
  const p = land.attributes.position;
  const tint = [];
  // Tettest der du kan gå, og grovere utover.
  const spread = (t, long) => long / 2 + (Math.sign(t) * (Math.abs(t) * 0.62 + 1.5 * Math.abs(t) ** 3)) * (long + far * 2) * 0.88;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [spread(p.getX(i), WIDE), spread(p.getZ(i), LONG)];
    const away = Math.max(0, -Math.min(x, WIDE - x, z, LONG - z));
    p.setXYZ(i, x, ground(x, z) + (away > 6 ? 5 * smooth(6, 30, away) * roll(Math.round(x / 4) * 3.1 + Math.round(z / 4) * 7.7) : 0) - 9 * smooth(26, 46, away), z);
    land.attributes.uv.setXY(i, x * 0.21, z * 0.21);
    let k = 0.9 + 0.12 * Math.sin(x * 0.09) * Math.sin(z * 0.12 + 1);
    for (const [cx, cz, r] of CRATERS) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 1.9) k += 0.16 * Math.exp(-((d - 1.05) ** 2) * 14) - 0.14 * (1 - smooth(0.2, 0.9, d)); }
    for (const [vx, vz] of VENTS) k *= 1 - 0.55 * Math.exp(-((x - vx) ** 2 + (z - vz) ** 2) * 0.5);
    // Støvet er grått, litt varmere i noen felter, og bunnen av kratrene er mørkere og kaldere.
    const warm = smooth(-0.35, 0.55, Math.sin(x * 0.085 + 0.6) * Math.cos(z * 0.07 - 0.4) + 0.35 * Math.sin(x * 0.19 - z * 0.15)); let blue = 0;
    for (const [cx, cz, r] of CRATERS) blue = Math.max(blue, 1 - smooth(0.25, 0.85, Math.hypot(x - cx, z - cz) / r));
    const base = [0.86 + 0.1 * warm, 0.88 + 0.05 * warm, 0.95 - 0.05 * warm], pool = [0.5, 0.6, 0.78];
    tint.push(...base.map((c, n) => k * (c + (pool[n] - c) * blue * 0.8)));
  }
  land.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
  land.computeVertexNormals();
  const rocks = new Pile();
  const grey = (seed) => { const k = 0.72 + 0.25 * roll(seed); return [k, k * 0.98, k * 0.95]; };
  for (const [i, [x, z, w, h]] of STACKS.entries()) rock(rocks, x, z, w, h, h - ground(x, z) + 1.5, i * 13 + 2, grey(i), 1.35);
  for (const [x0, x1, z0, z1, h] of [ISLAND]) { rock(rocks, (x0 + x1) / 2, (z0 + z1) / 2, 9.6, h, 7, 77, grey(3), 0.12, 34); }
  for (const { i, x, z, s } of LOOSE) rock(rocks, x, z, s * 2, ground(x, z) + s * 0.9, s * 1.6, i, grey(i), 1.1, s > 0.3 ? 14 : 8, true);
  // Landeren, månebilen og veksthuset er bygd av aper, se maanepynt.js.
  const [kit, gold, glows, green] = Array.from({ length: 4 }, () => new Pile());
  const piles = { kit, gold, glow: glows, green };
  const [signs, white] = [[], [0.95, 0.95, 0.95]];
  // Romskipet som styrtet i fjellet mot nord, og krystallene som vokser i kanten rundt.
  saucer({ hull: kit, glow: glows, rocks, ground }, ...WRECK);
  for (const [i, [x, z, size, tint]] of CRYSTALS.entries()) crystals(glows, ground, [x, z], size, tint, i * 17 + 3);
  const radar = built.base(piles, ground, mats.gloss);
  const { x: lx, z: lz } = LANDER;
  built.lander(piles, LANDER, ground, signs);
  // Flagget med bananen, stivet av med en stang, og månebilen.
  const { x: fx, z: fz } = FLAG;
  const fy = ground(fx, fz);
  kit.tube([fx, fy, fz], [fx, fy + 3.2, fz], 0.045, white, 14);
  kit.tube([fx, fy + 3.15, fz], [fx + 1.9, fy + 3.15, fz], 0.025, white, 10);
  kit.add(new THREE.SphereGeometry(0.09, 16, 12), at(fx, fy + 3.24, fz), [1, 0.7, 0.15]);
  const { x: cx, z: cz } = ROVER;
  const cy = ground(cx, cz);
  built.rover(piles, ROVER, cy);
  built.greenhouse(piles, group, HOUSE, ground(HOUSE.x, HOUSE.z));
  // Hjulspor bak bilen, og fotspor etter aper mellom alt de har bygd. Hvert spor er en mørk grop i støvet.
  const prints = [];
  const walk = (points, seed) => {
    const line = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const many = Math.round(line.getLength() / 0.72);
    for (let k = 0; k <= many; k++) {
      const [q, w] = [line.getPointAt(k / many), line.getTangentAt(k / many)];
      const [s, turn] = [k % 2 ? 1 : -1, Math.atan2(w.x, w.z) + 0.2 * (roll(seed + k) - 0.5)];
      const [x, z] = [q.x + w.z * s * 0.19, q.z - w.x * s * 0.19];
      const y = ground(x, z) + 0.012;
      prints.push({ at: [x, y, z], wide: [0.085, 0.14], round: 1, soft: 0.06, much: 0.62, turn });
      for (let t = -1; t < 2; t++) { const [a, b] = [t * 0.065 + (t === s * -1 ? s * -0.05 : 0), 0.19 - 0.03 * Math.abs(t)]; prints.push({ at: [x + Math.cos(turn) * a + Math.sin(turn) * b, y, z - Math.sin(turn) * a + Math.cos(turn) * b], wide: [0.024, 0.045], round: 1, soft: 0.03, much: 0.6, turn }); }
    }
  };
  walk([[60, 70.2], [55, 69], [51.4, 68.6]], 1); walk([[47.4, 68.4], [42, 66.4], [36.8, 66.8]], 2); walk([[36, 65], [33, 62], [30.2, 61.2]], 3); walk([[40, 73], [39.6, 71], [39.2, 69.6]], 4);
  for (const s of [-1.05, 1.05]) for (let k = 0; k < 44; k++) { const [x, z] = [cx + s + 1.6 * (k / 44) ** 2 * 3, cz + 1.9 + k * 0.26]; if (z < LONG - 7) prints.push({ at: [x, ground(x, z) + 0.012, z], wide: [0.14, 0.05], soft: 0.05, much: 0.5 }); }
  const meshes = { land: new THREE.Mesh(land, mats.dust), rocks: rocks.mesh(mats.stone), kit: kit.mesh(mats.gloss), gold: gold.mesh(built.foil()) };
  const helper = new built.Helper(HELPER, ground, mats.gloss);
  group.add(...Object.values(meshes), glows.mesh(built.lit()), green.mesh(built.grown(leaves)), grounded(prints), helper.group, radar, nebula([0.95, 0.42, -0.35], MOODS.maane.way), stars(), earth(globe));
  for (const [lines, more, [x, y, z], turn] of signs) { const s = sign(lines, more); s.position.set(x, y, z); s.rotation.y = turn; group.add(s); }
  const flag = sign(['APES', 'WERE HERE'], { kind: 'duk', wide: 1.8, high: 1.1, board: '#e9b52f', ink: '#4a2f16', bright: 1 });
  flag.position.set(fx + 0.95, fy + 2.58, fz);
  const cheese = sign(['NOT CHEESE.', 'WE CHECKED.'], { kind: 'metall', wide: 1.7, high: 0.85, board: '#d8d8dc', ink: '#2b2d34', bright: 0.95 });
  cheese.position.set(29.6, ground(29.6, 50) + 1.1, 50);
  const jump = sign(['STAND HERE', 'AND WAIT'], { kind: 'metall', wide: 1.6, high: 0.8, board: '#c2481e', ink: '#fff2dc', bright: 0.95 });
  jump.position.set(55.6, ground(55.6, 60) + 1.1, 60);
  group.add(flag, cheese, jump);
  // Støvet som siver opp av kratrene som blåser.
  const glow = look.billboards(VENTS.map(([x, z]) => ({ place: [x, ground(x, z) + 0.1, z, 0], size: [2.6, 2.6], tint: [0.9, 0.42, 0.16, 0] })).concat(
    [-1, 1].flatMap((s) => [{ place: [lx + s * 2.15, 3.7, lz - 2.5, 0], size: [1.5, 1.5], tint: [0.7, 0.66, 0.55, 0] }, { place: [cx + s * 0.55, cy + 0.92, cz - 1.7, 0], size: [0.9, 0.9], tint: [0.7, 0.66, 0.55, 0] }]), // lyktene
    { place: [lx + 1.9, 8.62, lz + 1.4, 0], size: [1.3, 1.3], tint: [1.2, 0.16, 0.05, 0] },
  ), look.halo());
  group.add(glow);
  const floats = bane.floats.map((f, i) => { const pile = new Pile(); rock(pile, 0, 0, f.half * 2, 0, 3.2, i * 31 + 5, grey(i + 7), 0.2); const m = pile.mesh(mats.stone); group.add(m); return [f, m]; });
  const bits = new Bits([[0.8, 0.78, 0.75], [0.5, 0.5, 0.5]], { size: 0.03, fall: 0.25 });
  group.add(bits.mesh);
  bane.shed = (q, many, wide) => bits.burst(q, many, 1.4, wide);

  const shade = renderer ? new Shade(renderer, Object.values(meshes).map((m) => ({ geometry: m.geometry })), new THREE.Vector3(WIDE / 2, 6, LONG / 2), MOODS.maane.way, 62) : null;
  const world = await finish(bane, renderer, group, { mood: 'maane', fog: [0.01, 0.012, 0.02], sky: false, dispose: () => shade?.dispose(), update: (delta) => {
    radar.rotation.y += delta * 0.25;
    helper.update(delta, bane.game?.head, bane.game?.sound);
    Object.assign(bane.helper, { x: helper.group.position.x, z: helper.group.position.z, low: helper.group.position.y, top: helper.group.position.y + 1.5 });
    for (const [f, m] of floats) m.position.set((f.x0 + f.x1) / 2, f.h0, (f.z0 + f.z1) / 2);
    for (const [i, [x, z]] of VENTS.entries()) if (Math.random() < delta * (bane.vent === i ? 14 : 2.2)) world.puffs.puff(x + (Math.random() - 0.5) * 1.4, ground(x, z) + 0.2, z + (Math.random() - 0.5) * 1.4, 0.7, 3, 0, bane.vent === i ? 2.4 : 0.9, 0);
  } });
  const { use } = world;
  world.use = () => { use.call(world); shade?.use(); };
  return world;
}
