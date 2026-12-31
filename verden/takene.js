// Takene: en hemmelig verden over skyene ved solnedgang. Bare de høyeste husene stikker opp. Portalen står øverst på parkeringshuset i ruinbyen.
// Du svinger i krokene fra kranene, kjører heisen til vindusvaskeren, balanserer på en kranarm og blir blåst opp av en vifte.
import * as THREE from 'three';
import * as look from './flater.js';
import { Height, Secret, finish, disc, fling, pin, plate } from './hemmelig.js';
import { sign } from './skilt.js';
import { MOODS, Pile, grit, gritMany, picture } from './ruinlys.js';
import { Shade, leafy, mist, rich } from './dagslys.js';
import { Bits, Parrots, loadBeasts } from './dyr.js';
import { grounded } from './underskygge.js';
import { painted } from './maling.js';
import { rounded } from './treklosser.js';
import { rollB as roll, smooth } from './smaatt.js';
import * as dress from './takpynt.js';

const [WIDE, LONG] = [64, 82];
const START = { x: 16, y: 33, turn: 0 };

// Sola står rett over skyene i vest, og alt blir oransje og rosa.
MOODS.tak = { low: [0.5, 0.2, 0.18], glow: [1.25, 0.42, 0.12], high: [0.1, 0.13, 0.36], sun: [3.1, 1.75, 0.95], soft: [0.46, 0.42, 0.58], way: [-0.8, 0.34, -0.5], thick: 0.0016 };

// Husene du kan stå på: x0, x1, z0, z1, høyden på taket, hvor tykt det er, og hva det er.
const PLACES = [
  [24, 40, 60, 77, 14, 40, 'hus'],
  [24, 40, 38, 54, 14, 40, 'hus'],
  [6, 18, 40, 54, 12.6, 40, 'hus'],
  [46, 58, 40, 56, 17, 40, 'hus'],
  [25, 40, 20, 32, 19, 40, 'hus'],
  [27, 37, 7, 16, 26, 40, 'hus'],
  [6, 18, 20, 32, 16, 40, 'hus'],
  // Vanntårnet på det første taket, med kassene opp til det.
  [35.6, 37.2, 64, 65.6, 15.1, 1.1, 'kasse'], [37.4, 39, 63, 64.6, 16.2, 2.2, 'kasse'], [35.4, 39.2, 60.6, 62.8, 17.4, 0.4, 'hylle'],
  // Dueslaget.
  [8, 10, 46, 48, 13.7, 1.1, 'kasse'], [7, 11, 41.6, 45.4, 15, 2.4, 'slag'],
  [30, 34, 44.6, 47.2, 15.1, 1.1, 'luft'],
  [51, 54.6, 50, 53, 18.2, 1.2, 'luft'],
  // Takvinduer og plantekasser. De er lave, så du kan hoppe opp på dem.
  [27.2, 29.8, 71.6, 73.8, 14.45, 0.45, 'lys'], [35.4, 38, 41.2, 43.8, 14.45, 0.45, 'lys'], [9, 11.6, 50.2, 52.8, 13.05, 0.45, 'lys'], [7.4, 9.8, 28.6, 31, 16.45, 0.45, 'lys'],
  [38.4, 39.7, 67.6, 70.6, 14.6, 0.6, 'bed'], [38.4, 39.7, 71.4, 74.4, 14.6, 0.6, 'bed'], [24.4, 27, 52.4, 53.7, 14.6, 0.6, 'bed'], [56.4, 57.7, 45, 48.6, 17.6, 0.6, 'bed'], [34.4, 37.6, 30.5, 31.7, 19.6, 0.6, 'bed'],
  // Kranarmen fra hustaket i øst og nordover, og den korte armen over til neste tak.
  [49, 50.1, 13, 40.4, 17.5, 0.7, 'arm'],
  [39.6, 49.4, 26, 27.1, 18.6, 0.7, 'arm'],
];
// Pipene: midten og høyden på taket de står på.
const CHIMNEYS = [[25.4, 74.6, 14], [26.8, 74.8, 14], [38.6, 52.6, 14], [56.6, 41.6, 17], [38.4, 21.4, 19]];
// Lufterør, paraboler, parasoller og stolpene til lyslenkene: midten og høyden på taket.
const VENTS = [[27.2, 61.8, 14], [38.8, 65.9, 14], [25.4, 40.2, 14], [17, 53, 12.6], [47.4, 54.6, 17], [26.4, 21.4, 19], [16.8, 21.2, 16], [36.2, 14.8, 26]];
const DISHES = [[25.2, 62.4, 14, 0.5], [57, 54.4, 17, 2.4], [39, 31.4, 19, -0.8]];
const PARASOLS = [[26.6, 68.6, 14], [48.6, 48.4, 17]];
const LOUNGERS = [[25.8, 14, 67.4, -1.9], [25.9, 14, 69.8, -1.4], [47.6, 17, 47.4, 2.4], [29.4, 26, 13.6, -0.6]]; // solstolene: midten, høyden og hvilken vei de står
const POLES = [[24.4, 76.6, 14], [39.6, 76.6, 14], [24.4, 60.4, 14], [27.3, 7.3, 26], [36.7, 7.3, 26], [36.7, 15.7, 26], [27.3, 15.7, 26]];
const PLANK = { x0: 17.7, x1: 24.3, z0: 45.6, z1: 46.8, h0: 12.65, h1: 14.05, along: 'x', solid: false, thick: 0.2 };
const STAIR = { x0: 12.6, x1: 14.2, z0: 31.8, z1: 40.2, h0: 16.05, h1: 12.65, along: 'z', solid: false, thick: 0.2 };
// Stolpene i rekkverket, på hver side av trappa: x, z og høyden på trinnet.
const RAILS = [STAIR.x0, STAIR.x1].map((x) => Array.from({ length: 7 }, (_, i) => [x, STAIR.z0 + 0.05 + (i / 6) * (STAIR.z1 - STAIR.z0 - 0.1), STAIR.h0 + (i / 6) * (STAIR.h1 - STAIR.h0)]));
const LIFT = { x: 43, z: 48, wide: 3.6, deep: 5, low: 13.9, high: 17.1 };
const FAN = { x: 32, z: 22.4, r: 1.5, up: 14.2 };

const NUGGETS = [
  { at: [37.3, 18.2, 61.6], hint: 'Climb up under\nthe water tower!' },  // under vanntårnet
  { at: [9, 15.8, 43], hint: 'Climb the pigeon house!' },       // oppå dueslaget
  { at: [49.5, 18.3, 14.4], hint: 'Follow the crane arm\nto the tip.' },  // ytterst på kranarmen
  { at: [32, 27.1, 9.4], hint: 'Use the big fan!\nIt blows us up.', via: (bane, { head }) => (head.y < 26 ? [FAN.x, 20, FAN.z] : null) },     // øverst av alt
  { at: [8, 16.8, 22], hint: 'Look behind\nthe big sign.' },       // bak reklametavla
];
const ROPES = [
  { x: 29, y: 21.2, z: 57, long: 7.2, wide: 2.6, way: [0, 1], phase: 0, thick: 0.03 },
  { x: 33, y: 21.2, z: 57, long: 7.2, wide: 2.6, way: [0, 1], phase: 1.7, thick: 0.03 },
  { x: 35.4, y: 29.6, z: 14, long: 2.5, rail: [35.4, 18.8, 66], thick: 0.03 },
  { x: 27, y: 22.6, z: 27.5, long: 2.5, rail: [13, 20.6, 27.5], thick: 0.03 },
];

const flat = ([x0, x1, z0, z1, h, thick, kind]) => ({ x0, x1, z0, z1, h0: h, h1: h, along: 'x', solid: true, thick, kind });

export function map() {
  const lift = { ...flat([LIFT.x - LIFT.wide / 2, LIFT.x + LIFT.wide / 2, LIFT.z - LIFT.deep / 2, LIFT.z + LIFT.deep / 2, LIFT.low, 0.4, 'heis']), moves: true };
  const bane = new Height({
    name: 'The rooftops', key: 'takene', wide: WIDE / 2, long: LONG / 2, kill: 6, roof: 44, open: [[4, 4, WIDE - 4, LONG - 4]], start: START,
    pieces: [...PLACES.map(flat), ...CHIMNEYS.map(([x, z, h]) => flat([x - 0.45, x + 0.45, z - 0.45, z + 0.45, h + 1.8, 1.9, 'pipe'])),
      ...disc(37.3, 61.7, 1.85, 23.6, 3.1, 'tank').map(flat), ...PARASOLS.flatMap(([x, z, h]) => disc(x + 0.12, z, 1.3, h + 2.4, 0.5, 'duk').map(flat)), PLANK, STAIR, lift],
    trunks: [
      ...CHIMNEYS.map(([x, z, h]) => ({ x, z, r: 0.28, low: h + 1.7, top: h + 2.25, stand: true })),
      ...PLACES.filter((p) => p[6] === 'bed').flatMap((p) => dress.stems(p, p[0]).filter((s) => s.high).map(({ x, z, high }) => ({ x, z, r: 0.08, low: p[4] - 0.1, top: p[4] + high - 0.1 }))),
      ...DISHES.map(([x, z, h]) => ({ x, z, r: 0.5, low: h + 0.65, top: h + 1.45, stand: true })),
      // Solstolene: setet og ryggen.
      ...LOUNGERS.flatMap(([x, h, z, turn]) => [[0.25, 0.34, 0.3], [-0.6, 0.36, 0.9]].map(([out, r, top]) => ({ x: x + Math.sin(turn) * out, z: z + Math.cos(turn) * out, r, low: h, top: h + top, stand: true }))),
    ],
    things: [{ type: 'portal', x: 16, y: 37, turn: 0, colour: 'varm', to: 'ruinbyen' }, { type: 'portal', x: 14, y: 4, turn: 2, colour: 'varm', to: 'ruinbyen' }],
  });
  // Stolper, rør og beina under vanntårnet. Høyere enn et hode når de du ikke skal klatre i.
  const post = (x, z, h) => pin(x, z, h - 0.2, h + 2.6);
  bane.plates.push(
    ...RAILS.flatMap((line) => line.slice(1).map(([x, z, y], i) => plate([line[i][0], line[i][1]], [x, z], y - 0.1, line[i][2] + 0.95))),
    ...[[35.6, 60.8], [39, 60.8], [39, 62.6], [35.6, 62.6]].map(([x, z]) => pin(x, z, 13.8, 20.6)),
    ...[[22.4 + 0.07, 60.5], [39.6 + 0.07, 60.5], [24.2, 61.8], [37.8, 61.8], [35.4, 66.6], [36, 67.2], [25, 66], [25, 73.4], [39, 40]].map(([x, z]) => post(x, z, 14)),
    ...[...VENTS, ...DISHES, ...PARASOLS, ...POLES].map(([x, z, h]) => post(x, z, h)),
    post(35.4, 14.2, 26), post(28, 8.2, 26), post(27, 27.5, 19), post(26.4, 30.6, 19), post(12.6, 27.5, 16), post(16.6, 52.6, 12.6), post(56.6, 54.6, 17),
    ...[7.4, 12, 16.6].flatMap((x) => [post(x, 24.4, 16), post(x, 22.8, 16)]),
    ...[[51.4, 42.4, 53, 42.4], [53, 42.4, 53, 44], [53, 44, 51.4, 44], [51.4, 44, 51.4, 42.4]].map(([a, b, c, d]) => plate([a, b], [c, d], 16.8, 27)),
  );
  Object.assign(bane, { lift, air: 'tak' });
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new Secret(quest, { hello: 'We are above\nthe clouds!', nuggets: NUGGETS, chest: { at: [30.6, 62.9], turn: 0.5 }, slings: { list: ROPES, ...bane.hooks }, tick, setup: (secret) => { bane.clock = () => secret.time; } });
  return bane;
}

function tick({ game, bane, secret, delta, under }) {
  const { head } = game;
  // Heisen går opp og ned, og venter litt i hver ende.
  const p = bane.lift;
  const wave = 0.5 - 0.5 * Math.cos(secret.time * 0.62);
  p.h0 = p.h1 = LIFT.low + (LIFT.high - LIFT.low) * smooth(0.12, 0.88, wave);
  // Vifta: gå ut på risten, så blåser den deg opp til det høyeste taket.
  bane.blown = Math.max(0, (bane.blown ?? 0) - delta);
  if (!bane.blown && under?.kind === 'hus' && Math.hypot(head.x - FAN.x, head.z - FAN.z) < FAN.r) {
    bane.blown = 1;
    fling(game, [(32 - head.x) / 2.1, FAN.up, (11.8 - head.z) / 2.1]);
    game.sound.from('fallvind', [FAN.x, 19, FAN.z], { level: 1.2, reach: 8 });
    game.shudder(0.8, 200);
  }
}

const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const lathe = (points, sides = 32) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);

// Husene lenger borte, som bare stikker toppen opp av skyene.
const FAR = [[-34, 60, 16, 14, 17], [-22, 18, 12, 14, 24], [-52, 24, 20, 18, 13], [-40, -18, 16, 16, 30], [-8, -34, 18, 14, 21], [22, -46, 14, 14, 36], [48, -28, 18, 18, 24], [78, 0, 16, 20, 29], [92, 40, 20, 18, 18], [82, 74, 16, 16, 25], [60, 104, 18, 14, 16], [20, 116, 20, 16, 22], [-16, 98, 14, 16, 28], [-70, 78, 18, 18, 26], [-88, -10, 22, 18, 22], [118, -36, 22, 20, 34], [-60, -64, 20, 20, 22], [76, -84, 24, 22, 28]];

// Skyene: en myk, bulkete flate som driver. Toppene fanger sola, og dalene er blå.
function clouds() {
  const g = new THREE.PlaneGeometry(1, 1, 190, 190).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { // tettest i midten
    const [a, b] = [p.getX(i) * 2, p.getZ(i) * 2];
    p.setXYZ(i, WIDE / 2 + (a * 0.35 + 0.65 * a ** 3) * 240, 0, LONG / 2 + (b * 0.35 + 0.65 * b ** 3) * 240);
  }
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uWay: { value: new THREE.Vector3(...MOODS.tak.way).normalize() } },
    vertexShader: /* glsl */`
      uniform float uTime; uniform vec3 uWay; varying vec3 vP; varying float vH, vLit;
      float ball(vec2 q, float s) { // runde topper side om side
        q *= s; vec2 c = floor(q), f = fract(q); float h = 0.0;
        for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) {
          vec2 o = vec2(i, j); vec2 r = fract(sin(vec2(dot(c + o, vec2(12.7, 31.1)), dot(c + o, vec2(26.9, 18.3)))) * 4375.85);
          float d = length(o + 0.2 + r * 0.6 - f); h = max(h, sqrt(max(0.0, 1.0 - d * d)) * (0.5 + 0.5 * r.x));
        }
        return h;
      }
      float high(vec2 q) { q += uTime * vec2(0.35, 0.12); return ball(q, 0.05) * 4.2 + ball(q + 9.0, 0.13) * 2.6 + ball(q, 0.3) * 1.0; }
      void main() {
        vec3 p = position; float h = high(p.xz), e = 1.6;
        vec3 n = normalize(vec3(h - high(p.xz + vec2(e, 0.0)), e * 0.55, h - high(p.xz + vec2(0.0, e))));
        vLit = dot(n, uWay); vH = h; p.y += h; vP = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uWay; varying vec3 vP; varying float vH, vLit;
      void main() {
        float far = length(vP.xz - cameraPosition.xz), lit = smoothstep(-0.1, 0.8, vLit), top = smoothstep(2.6, 7.2, vH);
        vec3 c = mix(vec3(0.05, 0.035, 0.14), vec3(0.42, 0.13, 0.2), top * 0.85 + 0.1);
        c = mix(c, vec3(1.0, 0.42, 0.18), lit * (0.25 + 0.75 * top));
        vec3 v = normalize(vP - cameraPosition); float sun = pow(max(dot(normalize(vec3(v.x, 0.0, v.z)), normalize(vec3(uWay.x, 0.0, uWay.z))), 0.0), 3.0);
        c = mix(c, mix(vec3(0.42, 0.17, 0.2), vec3(1.0, 0.45, 0.17), sun), smoothstep(70.0, 230.0, far) * 0.9);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.position.y = 0;
  mesh.frustumCulled = false;
  return mesh;
}

async function build(bane, renderer) {
  const [plaster, paper, rust, planks, leaves, beasts] = await Promise.all([painted(), picture('by-betong', { renderer, along: 4 }), picture('by-rust', { renderer }), picture('tinghus-tre', { renderer, along: 4 }), picture('jungel-blader', { repeat: false, renderer }), loadBeasts()]);
  const group = new THREE.Group();
  const [walls, roofs, iron, wood, gloss, glass, green] = Array.from({ length: 7 }, () => new Pile());
  const [shadows, lit] = [[], []];
  const piles = { wood, gloss, glass, green };
  const mats = {
    walls: rich(grit(plaster, { pale: 0, bright: 1.25 }), { relief: 0.004, worn: 0.12 }), roofs: rich(grit(paper, { pale: 0.8, bright: 1.45 }), { relief: 0.012, worn: 0.2 }),
    iron: rich(grit(rust, { pale: 0.8, bright: 1.5, wet: 0.2 }), { relief: 0.01, worn: 0.15 }), wood: rich(grit(planks, { pale: 0, bright: 1.15 }), { relief: 0.02, worn: 0.12 }),
    gloss: rich(grit(painted(), { pale: 0, bright: 1.1, wet: 0.5 }), { relief: 0, worn: 0.1 }),
  };
  const [white, red, yellow, dark, rusty, teal] = [[0.95, 0.92, 0.88], [0.85, 0.2, 0.13], [1, 0.66, 0.1], [0.2, 0.21, 0.26], [0.5, 0.26, 0.2], [0.3, 0.6, 0.6]];
  // Et hus med vinduer på alle sidene. Noen har lys inne.
  const house = ([x0, x1, z0, z1, h], tint, seed, { deep = 16, near = true } = {}) => {
    const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
    walls.box([cx, h - deep / 2 - 0.02, cz], [w, deep, d], { tint, under: false, scale: 0.12 });
    if (near) dress.felt(roofs, shadows, [x0, x1, z0, z1, h], felts[seed - 1], seed);
    else roofs.quad([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], [0.9, 0.76, 0.72], null, 0.3);
    walls.box([cx, h - 1.05, cz], [w + 0.5, 0.35, d + 0.5], { tint: tint.map((c) => c * 1.15), scale: 0.12 });
    for (const [ax, az, long, nx, nz] of [[cx, z1, w, 0, 1], [cx, z0, w, 0, -1], [x1, cz, d, 1, 0], [x0, cz, d, -1, 0]]) {
      const many = Math.round(long / 2.6);
      for (let row = 0; row < Math.floor(deep / 3.1); row++) for (let k = 0; k < many; k++) {
        const s = (k + 0.5) * (long / many) - long / 2;
        const y = h - 2.9 - row * 3.1;
        if (y < 1.5) continue;
        const [x, z] = [ax + (nx ? 0 : s), az + (nz ? 0 : s)];
        const r = roll(seed * 7 + k * 3.7 + row * 11.3 + nx * 5 + nz * 9);
        const pane = [r > 0.6 ? 1 : 0, roll(r * 91), 0];
        const [hw, hh] = [0.62, 0.95];
        const q = (a, b, o) => [x + nx * o + (nz ? a * nz : 0), y + b, z + nz * o + (nx ? -a * nx : 0)];
        if (near) walls.box(q(0, 0, 0), nx ? [0.24, hh * 2 + 0.3, hw * 2 + 0.3] : [hw * 2 + 0.3, hh * 2 + 0.3, 0.24], { tint: tint.map((c) => c * 1.2), scale: 0.12 });
        glass.quad(q(-hw, -hh, 0.14), q(hw, -hh, 0.14), q(hw, hh, 0.14), q(-hw, hh, 0.14), pane, [[0, 0], [1, 0], [1, 1], [0, 1]]);
        if (near) walls.box(q(0, -hh - 0.2, 0.12), nx ? [0.4, 0.12, hw * 2 + 0.5] : [hw * 2 + 0.5, 0.12, 0.4], { tint: tint.map((c) => c * 1.3), scale: 0.12 });
      }
    }
  };
  const felts = [[0.98, 0.8, 0.74], [0.74, 0.86, 0.84], [1.02, 0.74, 0.6], [0.78, 0.76, 0.86], [0.96, 0.84, 0.66], [0.82, 0.72, 0.72], [0.74, 0.82, 0.74]];
  const paints = [[0.86, 0.5, 0.36], [0.9, 0.78, 0.56], [0.52, 0.6, 0.62], [0.82, 0.62, 0.5], [0.62, 0.42, 0.4], [0.9, 0.84, 0.74], [0.5, 0.56, 0.5]];
  PLACES.filter((p) => p[6] === 'hus').forEach((p, i) => {
    house(p, paints[i], i + 1);
    // En lav kant på hjørnene, ikke der du skal hoppe.
    const [x0, x1, z0, z1, h] = p;
    for (const [a, b] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) walls.box([a + (a === x0 ? 0.3 : -0.3), h + 0.22, b + (b === z0 ? 0.3 : -0.3)], [0.6, 0.45, 0.6], { tint: paints[i].map((c) => c * 1.2), scale: 0.12 });
  });
  FAR.forEach(([x, z, w, d, h], i) => {
    house([x - w / 2, x + w / 2, z - d / 2, z + d / 2, h], paints[(i * 3) % 7].map((c) => c * 0.8), i + 40, { deep: h, near: false });
    if (i % 3 === 0) gloss.tube([x, h, z], [x, h + 9, z], 0.16, dark, 5);
    else if (i % 3 === 1) { dress.tank(piles, [x - 2, h + 2.4, z + 1], 1.7, 2.6, i); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) gloss.rod([x - 2 + a * 1.2, h, z + 1 + b * 1.2], [x - 2 + a * 1.2, h + 2.5, z + 1 + b * 1.2], 0.1, dark, 4); }
    else walls.box([x + 2, h + 1.4, z - 1], [w * 0.4, 2.8, d * 0.4], { tint: paints[i % 7].map((c) => c * 0.75), scale: 0.12 });
  });
  const slab = (pile, [x0, x1, z0, z1, h, thick], tint, more) => pile.box([(x0 + x1) / 2, h - thick / 2, (z0 + z1) / 2], [x1 - x0, thick, z1 - z0], { tint, ...more });
  // En fagverksbjelke: fire rør og kryss mellom dem.
  const truss = (a, b, w, high, tint) => {
    const along = Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]);
    const steps = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.3);
    const p = (t, s, y) => { const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t]; q[along ? 2 : 0] += (s * w) / 2; return q; };
    for (const s of [-1, 1]) for (const y of [0, high]) gloss.tube(p(0, s, y), p(1, s, y), 0.06, tint, 12);
    for (let i = 0; i < steps; i++) { const [t, u] = [i / steps, (i + 1) / steps]; for (const s of [-1, 1]) gloss.rod(p(t, s, i % 2 ? 0 : high), p(u, s, i % 2 ? high : 0), 0.035, tint, 6); gloss.rod(p(t, -1, high), p(t, 1, high), 0.035, tint, 6); }
  };
  for (const p of PLACES) {
    const [x0, x1, z0, z1, h, thick, kind] = p;
    const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
    if (kind === 'kasse') dress.crate(wood, shadows, p, x0);
    if (kind === 'lys') dress.skylight(piles, shadows, p, x0);
    if (kind === 'bed') dress.bed(piles, shadows, p, x0);
    if (kind === 'luft') {
      gloss.add(rounded(w, thick, d, { round: 0.07 }), at(cx, h - thick / 2, cz), [0.8, 0.82, 0.82]);
      shadows.push({ at: [cx, h - thick, cz], wide: [w / 2, d / 2], soft: 0.45, much: 0.65 });
      for (let k = 0; k < 7; k++) gloss.box([cx, h - thick + 0.18 + k * 0.12, z1 + 0.02], [w * 0.8, 0.05, 0.06], { tint: [0.4, 0.42, 0.44] });
      gloss.add(new THREE.TorusGeometry(0.75, 0.08, 8, 28).rotateX(Math.PI / 2), at(cx, h + 0.01, cz), dark);
      for (let k = 0; k < 4; k++) gloss.box([cx, h - 0.01, cz], [1.4, 0.04, 0.16], { tint: dark, turn: new THREE.Matrix4().makeRotationY((k * Math.PI) / 4) });
    }
    if (kind === 'arm') { const along = w > d; const lo = h - thick; truss(along ? [x0, lo, cz] : [cx, lo, z1], along ? [x1, lo, cz] : [cx, lo, z0], along ? d : w, thick - 0.06, yellow); slab(iron, [x0, x1, z0, z1, h, 0.07], [0.95, 0.8, 0.5], { scale: 0.9 }); }
    if (kind === 'hylle') {
      // Vanntårnet: hylla du når, og tønna over deg.
      dress.boards(wood, p, [0.7, 0.56, 0.44], 5);
      for (const [a, b] of [[x0 + 0.2, z0 + 0.2], [x1 - 0.2, z0 + 0.2], [x1 - 0.2, z1 - 0.2], [x0 + 0.2, z1 - 0.2]]) gloss.tube([a, 14, b], [a, 20.6, b], 0.09, rusty, 14); for (const [a, b] of [[x0 + 0.2, z0 + 0.2], [x1 - 0.2, z0 + 0.2], [x1 - 0.2, z1 - 0.2], [x0 + 0.2, z1 - 0.2]]) { gloss.box([a, 14.03, b], [0.42, 0.06, 0.42], { tint: rusty }); shadows.push({ at: [a, 14, b], wide: [0.2, 0.2], soft: 0.25 }); };
      for (const s of [-1, 1]) { gloss.tube([cx + s * 1.7, 20.45, z0 + 0.1], [cx + s * 1.7, 20.45, z1 - 0.1], 0.1, rusty, 12); gloss.rod([cx + s * 1.7, 17.6, z0 + 0.2], [cx + s * 1.7, 20.4, z1 - 0.2], 0.04, rusty, 6); }
      dress.tank(piles, [cx, 20.5, cz], 1.8, 3, 3);
    }
    if (kind === 'slag') {
      slab(wood, [x0, x1, z0, z1, h - 0.2, 0.9], teal);
      dress.boards(wood, p.with(5, 0.2), [0.75, 0.62, 0.5], 9);
      for (let k = 0; k < 5; k++) for (const y of [h - 1.3, h - 1.95]) { wood.box([x0 + 0.4 + k * 0.8, y, z1 - 0.4], [0.72, 0.58, 0.7], { tint: k % 2 ? teal : [1, 0.85, 0.66] }); gloss.add(new THREE.CircleGeometry(0.2, 16), at(x0 + 0.4 + k * 0.8, y, z1 - 0.04), dark); }
      slab(wood, [x0 + 0.2, x1 - 0.2, z0 + 0.2, z1 - 0.8, h - 1, 1.4], [0.7, 0.5, 0.36]);
    }
  }
  // Planken og branntrappa.
  wood.box([21, 13.27, 46.2], [6.75, 0.16, 1.15], { tint: [1, 0.76, 0.5], turn: new THREE.Matrix4().makeRotationZ(Math.atan2(1.4, 6.6)) });
  const down = Math.atan2(3.4, 8.4);
  iron.box([13.4, 14.27, 36], [1.6, 0.12, 9.06], { tint: [0.7, 0.5, 0.42], turn: new THREE.Matrix4().makeRotationX(down) });
  for (let k = 0; k < 17; k++) iron.box([13.4, 16.05 - k * 0.2125, 31.9 + k * 0.52], [1.6, 0.07, 0.22], { tint: [0.95, 0.7, 0.5] });
  // Rekkverket står på stolper, med en stang til midt på.
  for (const [x, z, y] of RAILS.flat()) gloss.rod([x, y - 0.12, z], [x, y + 0.98, z], 0.035, dark, 6);
  for (const line of RAILS) for (const up of [0.5, 0.95]) gloss.rod([line[0][0], line[0][2] + up, line[0][1]], [line.at(-1)[0], line.at(-1)[2] + up, line.at(-1)[1]], up > 0.9 ? 0.04 : 0.025, dark, 6);
  // Krana på hustaket i øst: tårn, førerhus, motvekt og vaiere. Den andre bærer krokene over den første gata.
  truss([52.2, 17, 44], [52.2, 17.01, 45.4], 1.4, 0.1, yellow);
  for (const [a, b] of [[51.4, 42.4], [53, 42.4], [53, 44], [51.4, 44]]) gloss.tube([a, 17, b], [a, 27, b], 0.09, yellow, 12);
  for (let k = 0; k < 8; k++) for (const [a, b] of [[[51.4, 42.4], [53, 42.4]], [[53, 42.4], [53, 44]], [[53, 44], [51.4, 44]], [[51.4, 44], [51.4, 42.4]]]) gloss.rod([a[0], 17 + k * 1.25, a[1]], [b[0], 18.25 + k * 1.25, b[1]], 0.04, yellow, 6);
  gloss.box([52.2, 27.8, 43.2], [2, 1.7, 2], { tint: yellow });
  glass.quad([53, 27.4, 42.18], [51.4, 27.4, 42.18], [51.4, 28.5, 42.18], [53, 28.5, 42.18], [1, 0.82, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  for (const z of [14, 24, 34]) gloss.rod([52.2, 28.6, 43.2], [49.55, 17.5, z], 0.035, dark, 6);
  truss([22, 21.4, 57], [40, 21.4, 57], 0.9, 0.8, red);
  for (const x of [22.4, 39.6]) { truss([x, 21.4, 57], [x, 21.41, 59.9], 0.9, 0.8, red); gloss.tube([x, 14, 60.6], [x, 22.2, 59.6], 0.12, red, 12); gloss.tube([x + (x < 30 ? 2 : -2), 14, 62], [x, 22.2, 59.6], 0.08, red, 12); }
  // Stolpene til vaierne du suser i.
  for (const [x, y, z, foot] of [[35.4, 29.6, 14.2, 26], [35.4, 18.8, 66.6, 14], [27, 22.6, 27.5, 19], [12.6, 20.6, 27.5, 16]]) { gloss.tube([x, foot, z], [x, y + 0.25, z], 0.09, dark, 12); gloss.tube([x, y - 0.2, z], [x + 0.7, foot, z + 0.7], 0.05, dark, 12); }
  // Vifta i taket, med rist.
  gloss.add(new THREE.TorusGeometry(FAN.r + 0.1, 0.16, 10, 40).rotateX(Math.PI / 2), at(FAN.x, 19.04, FAN.z), red);
  gloss.add(new THREE.CircleGeometry(FAN.r, 32).rotateX(-Math.PI / 2), at(FAN.x, 19.015, FAN.z), [0.05, 0.05, 0.07]);
  for (let k = -3; k <= 3; k++) iron.rod([FAN.x + k * 0.42, 19.05, FAN.z - Math.sqrt(FAN.r ** 2 - (k * 0.42) ** 2)], [FAN.x + k * 0.42, 19.05, FAN.z + Math.sqrt(FAN.r ** 2 - (k * 0.42) ** 2)], 0.025, [0.8, 0.8, 0.8], 5);
  // Stillaset til reklametavla.
  for (const x of [7.4, 12, 16.6]) { gloss.tube([x, 16, 24.4], [x, 23.4, 24.4], 0.09, dark, 12); gloss.tube([x, 16, 22.6], [x, 21.5, 24.3], 0.06, dark, 12); }
  // En pipe murt av stein, med en krage på toppen.
  const bricks = (x, h, z) => {
    walls.box([x, h + 0.85, z], [0.82, 1.7, 0.82], { tint: [0.5, 0.4, 0.36], under: false });
    for (let r = 0; r < 8; r++) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
      const [y, o] = [h + 0.11 + r * 0.205, (k - 0.5) * 0.44 + (r % 2 ? 0.1 : -0.1)];
      const c = [0.78, 0.36, 0.25].map((v) => v * (0.8 + 0.4 * roll(x * 3 + r * 7 + k * 3 + s)));
      walls.box([x + o, y, z + s * 0.41], [0.41, 0.18, 0.08], { tint: c, scale: 0.4 });
      walls.box([x + s * 0.41, y, z - o], [0.08, 0.18, 0.41], { tint: c.map((v) => v * 0.95), scale: 0.4 });
    }
    walls.box([x, h + 1.74, z], [1.04, 0.14, 1.04], { tint: [0.8, 0.7, 0.62], scale: 0.3 });
  };
  // Stolpene til de to små skiltene.
  for (const [x, y0, y1, z] of [[34.5, 19, 20.4, 21.36], [35.9, 19, 20.4, 21.36]]) gloss.tube([x, y0, z], [x, y1, z], 0.045, dark, 12);
  wood.tube([12, 12.6, 44.93], [12, 13.7, 44.93], 0.05, [0.7, 0.52, 0.38], 12);
  // Alt det små apene har satt opp for å ha det fint.
  for (const [x, z, h] of VENTS) dress.vent(piles, shadows, [x, h, z], 1);
  for (const [x, z, h, turn] of DISHES) dress.dish(piles, shadows, [x, h, z], turn);
  for (const [k, [x, z, h]] of PARASOLS.entries()) dress.parasol(piles, shadows, [x, h, z], k ? teal : red);
  for (const [k, [x, y, z, turn]] of LOUNGERS.entries()) dress.lounger(piles, shadows, [x, y, z], turn, [red, teal, red, yellow][k]);
  for (const [x, z, h] of POLES) { gloss.tube([x, h, z], [x, h + 3.1, z], 0.05, dark, 12); gloss.add(new THREE.SphereGeometry(0.08, 12, 8), at(x, h + 3.12, z), yellow); shadows.push({ at: [x, h, z], wide: [0.06, 0.06], round: 1, soft: 0.2 }); }
  for (const [a, b, sag] of [[[24.4, 17, 76.6], [39.6, 17, 76.6], 0.8], [[39.6, 17, 76.6], [39.02, 19.4, 62.6], 1.2], [[24.4, 17, 76.6], [24.4, 17, 60.4], 0.8], [[27.3, 29, 15.7], [27.3, 29, 7.3], 0.5], [[27.3, 29, 7.3], [36.7, 29, 7.3], 0.6], [[36.7, 29, 7.3], [36.7, 29, 15.7], 0.5]]) lit.push(...dress.bulbs(gloss, a, b, sag));
  // Antenner, piper og tøy på snor.
  for (const [x, z, h] of [[39, 40, 14], [56.6, 54.6, 17], [26.4, 30.6, 19], [28, 8.2, 26], [16.6, 52.6, 12.6]]) { gloss.rod([x, h, z], [x, h + 2.6, z], 0.035, dark, 6); for (let k = 0; k < 4; k++) gloss.rod([x - 0.6 + k * 0.1, h + 1.6 + k * 0.28, z], [x + 0.6 - k * 0.1, h + 1.6 + k * 0.28, z], 0.02, dark, 6); }
  for (const [x, z, h] of CHIMNEYS) { bricks(x, h, z); shadows.push({ at: [x, h, z], wide: [0.45, 0.45], soft: 0.3 }); gloss.add(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 14), at(x, h + 2, z), [0.7, 0.36, 0.24]); }
  gloss.rod([25, 16.4, 66], [25, 16.4, 73.4], 0.015, white, 6);
  for (const z of [66, 73.4]) gloss.tube([25, 14, z], [25, 16.5, z], 0.05, white, 12);
  [[1, 0.5, 0.3], [0.95, 0.9, 0.8], [0.35, 0.6, 0.75], [1, 0.78, 0.3], [0.85, 0.3, 0.35]].forEach((c, k) => { const z = 66.6 + k * 1.35; for (let j = 0; j < 4; j++) gloss.box([25 + 0.05 * Math.sin(k + j * 2), 15.75, z + j * 0.27], [0.03, 1.2 - 0.1 * (k % 2), 0.28], { tint: c.map((v) => v * (0.88 + 0.12 * (j % 2))) }); });

  const meshes = { walls: walls.mesh(mats.walls), roofs: roofs.mesh(mats.roofs), iron: iron.mesh(mats.iron), wood: wood.mesh(mats.wood), gloss: gloss.mesh(mats.gloss) };
  const plants = green.mesh(leafy(leaves, { bright: 1.7, sway: 0.8 }));
  dress.shine(group, lit);
  const sea = clouds();
  group.add(...Object.values(meshes), glass.mesh(dress.panes(MOODS.tak.way)), plants, grounded(shadows), sea, mist(7.2, [WIDE / 2, LONG / 2], 130, [0.7, 0.32, 0.3], 0.12));
  // Heisen til vindusvaskeren: en kurv i to vaiere.
  const basket = new Pile();
  basket.box([0, -0.12, 0], [LIFT.wide, 0.2, LIFT.deep], { tint: [0.75, 0.75, 0.78] });
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) basket.rod([(a * LIFT.wide) / 2 - a * 0.1, 0, (b * LIFT.deep) / 2], [(a * LIFT.wide) / 2 - a * 0.1, 1.05, (b * LIFT.deep) / 2], 0.05, red, 6);
  for (const b of [-1, 1]) { for (const y of [0.55, 1.05]) basket.rod([-LIFT.wide / 2, y, (b * LIFT.deep) / 2], [LIFT.wide / 2, y, (b * LIFT.deep) / 2], 0.04, red, 6); basket.rod([0, 1, (b * LIFT.deep) / 2], [0, 14, (b * LIFT.deep) / 2], 0.025, dark, 5); }
  basket.add(lathe([[0, 0], [0.2, 0], [0.26, 0.42], [0.23, 0.42], [0.18, 0.05], [0, 0.05]], 20), at(1.2, 0, 1.9), teal);
  const lift = basket.mesh(mats.gloss);
  group.add(lift);
  const blades = new Pile();
  for (let k = 0; k < 5; k++) blades.box([0, 0, 0], [2.6, 0.03, 0.34], { tint: [0.6, 0.62, 0.66], turn: new THREE.Matrix4().makeRotationY((k * Math.PI) / 5).multiply(new THREE.Matrix4().makeRotationX(0.3)) });
  const fan = blades.mesh(mats.gloss);
  fan.position.set(FAN.x, 19.03, FAN.z);
  group.add(fan);
  const put = (lines, more, [x, y, z], turn = 0) => { const s = sign(lines, more); s.position.set(x, y, z); s.rotation.y = turn; group.add(s); };
  put(['BANANAS', 'NOW WITH', 'MORE BANANA'], { kind: 'metall', wide: 10.4, high: 4.6, board: '#f2b51d', ink: '#6b2b12', bright: 0.95 }, [12, 20.9, 24.55]);
  put(['HOLD ON', 'TO YOUR HAT'], { kind: 'metall', wide: 2, high: 0.9, board: '#b3261c', ink: '#fff0d8', bright: 0.9 }, [35.2, 20, 21.4], 0);
  put(['PIGEONS', 'ONLY'], { wide: 1.5, high: 0.7, board: '#e9dcc0', ink: '#3c5a5a', bright: 0.9 }, [12, 13.5, 45], 0.2);
  put(['HOTEL APE'], { kind: 'lys', wide: 7, high: 1.4, board: '#2a2340', ink: '#ff9d5c', bright: 1.1 }, [32, 24.2, 16.14]);
  // Sola, stor og lav over skyene.
  const [sx, sy, sz] = new THREE.Vector3(...MOODS.tak.way).setY(0.16).normalize().multiplyScalar(225).toArray();
  for (const [size, tint] of [[230, [0.55, 0.22, 0.07]], [62, [1.5, 0.75, 0.3]], [26, [3, 2.2, 1.2]]]) {
    const sun = look.billboards([{ place: [WIDE / 2 + sx, sy, LONG / 2 + sz, 0], size: [size, size], tint: [...tint, 0] }], look.halo());
    sun.renderOrder = 11; // etter himmelen
    group.add(sun);
  }
  // Lamper på kantene og de røde lysene på antennene.
  const glow = (spots, tint, size) => group.add(look.billboards(spots.map((p) => ({ place: [...p, 0], size: [size, size], tint: [...tint, 0] })), look.halo()));
  glow([[35.4, 30, 14.2], [52.2, 29.2, 43.2], ...FAR.filter((_, i) => i % 3 === 0).map(([x, z, , , h]) => [x, h + 9, z])], [1.6, 0.16, 0.08], 2.2);
  const birds = new Parrots(beasts, [[8.2, 15, 42.4], [10.4, 15, 44.6], [13, 12.6, 42], [24.6, 14, 39], [39.4, 14, 60.6], [47, 17, 55], [57, 17, 41], [26, 19, 21], [17, 16, 31], [36, 26, 8], [49.55, 17.5, 20], [33, 14, 40]], 7, { coat: 'due', call: 'vinger', size: 0.8 });
  group.add(birds.group);
  const bits = new Bits([[0.6, 0.55, 0.5], [0.4, 0.38, 0.36]], { size: 0.03 });
  group.add(bits.mesh);
  // Kroken nederst i vaierne: en rød blokk og en krok du holder i.
  const hook = new Pile();
  hook.add(new THREE.SphereGeometry(0.15, 16, 12).scale(1, 1.15, 1), at(0, 0.1, 0), red);
  hook.add(new THREE.TorusGeometry(0.152, 0.03, 8, 22).rotateX(Math.PI / 2), at(0, 0.1, 0), yellow);
  hook.add(new THREE.TorusGeometry(0.15, 0.036, 8, 22, 4.4), at(0, -0.2, 0).multiply(new THREE.Matrix4().makeRotationZ(1.57 - 4.4)), [0.8, 0.8, 0.84]);
  bane.hooks = { rope: grit(painted(), { pale: 0, bright: 0.45 }), grip: { geometry: hook.geometry(), material: gritMany(painted(), { pale: 0, bright: 1.1 }) } };
  bane.shed = (q, many, wide) => bits.burst(q, many, 1.4, wide);

  const shade = renderer ? new Shade(renderer, Object.values(meshes).map((m) => ({ geometry: m.geometry })), new THREE.Vector3(32, 16, 42), MOODS.tak.way, 50) : null;
  const world = await finish(bane, renderer, group, { mood: 'tak', fog: [0.6, 0.36, 0.34], dispose: () => shade?.dispose(), update: (delta) => {
    sea.material.uniforms.uTime.value += delta;
    birds.update(delta, bane.game);
    fan.rotation.y += delta * 14;
    lift.position.set(LIFT.x, bane.lift.h0, LIFT.z);
    if (Math.random() < delta * 5) world.puffs.puff(FAN.x + (Math.random() - 0.5) * 2, 19.3, FAN.z + (Math.random() - 0.5) * 2, 0.5, 1.1, 0, 7, 0);
  } });
  const { use } = world;
  world.use = () => { use.call(world); shade?.use(); };
  return world;
}
