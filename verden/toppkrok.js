// Krokene på toppen av jungelen: et lite bål i en steinskål, saccosekker rundt, et teppe og lyslenker over. Det er en på hvert av de store dekkene.
// Her står bare hvor alt er og hvordan det ser ut. Det man kan gjøre der, står i toppleker.js.
import * as THREE from 'three';
import { CLAY, CLOTH, FRUIT, METAL, PLAIN, ROCK, air } from './ruinlys.js';
import { bag, seat } from './sitteplass.js';
import { DECKS, FIRE } from './toppkart.js';
import { night } from './villstoff.js';

const { sin, cos } = Math;
const HIGH = DECKS[1][4];
const RED = [3, 0.75, 0.42];
const GOLD = [3.1, 1.75, 0.35];
const TEAL = [0.4, 1.7, 1.75];
const BLUE = [0.5, 1.4, 3.1];
const PINK = [3.1, 1.0, 1.6];
const LIME = [1.3, 2.3, 0.5];
const CREAM = [3.1, 2.6, 1.9];

// deck er nummeret i toppkart.js. open er veien ut mot utsikten, i grader fra nord, og der sitter ingen. tints er sekkene og teppet.
export const NOOKS = [
  { deck: 0, x: 53.7, z: 85.8, open: 235, tints: [GOLD, TEAL, PINK] },
  { deck: 2, x: 22.7, z: 60.7, open: 260, tints: [BLUE, RED, GOLD] },
  { deck: 3, x: 22.8, z: 24.8, open: 315, tints: [PINK, LIME, BLUE] },
  { deck: 5, x: 89.3, z: 25.2, open: 45, tints: [TEAL, GOLD, RED] },
  { deck: 6, x: 89.4, z: 60.6, open: 100, tints: [LIME, PINK, TEAL] },
  { deck: 9, x: 25, z: 75.3, open: 215, tints: [RED, BLUE, LIME] },
].map((n) => ({ ...n, h: DECKS[n.deck][4], open: (n.open * Math.PI) / 180 }));
const [OUT, FAN] = [1.32, 1.05];         // så langt fra ilden de sitter, og vinkelen mellom dem
const BOWL = 0.34;                       // høyden på steinskåla
export const HEARTHS = [...NOOKS.map((n) => ({ x: n.x, z: n.z, y: n.h + BOWL, flame: 0.42 })), { x: FIRE.x, z: FIRE.z, y: HIGH + 0.1, flame: 0.85, kept: true }];

// Trommene rundt det store bålet: midten, høyden, hvor vid den er, og tonen.
export const DRUMS = [[1.3, 0.5, 0.26, 0.55], [2.9, 0.43, 0.21, 0.74], [5.95, 0.36, 0.17, 1]].map(([a, high, r, rate]) => ({ x: FIRE.x + cos(a) * 2.35, z: FIRE.z + sin(a) * 2.35, y: HIGH + high, high, r, rate }));

// Kafeen på dekket i sør, rett ved der løftelianen fra leiren setter deg av. Du står i øst og selger, og gjestene kommer fra vest.
export const CAFE = { x: 59.1, z: 85.6, h: DECKS[0][4], top: 0.5, long: 2.5 };
export const CUPS = [-0.75, -0.4, -0.05].map((k, i) => ({ x: CAFE.x + 0.05, y: CAFE.h + CAFE.top + 0.05, z: CAFE.z + k, taste: i }));
export const BELL = { x: CAFE.x - 0.05, y: CAFE.h + CAFE.top + 0.06, z: CAFE.z + 0.85 };

// Stativene med himmellykter: et ved bålet på midten, og et i paviljongens skygge på reiret øverst.
export const RACKS = [{ x: 59.6, z: 50.3, h: HIGH }, { x: 88.9, z: 10.6, h: DECKS[7][4] }];
// Krukkene med pinner å grille på står mellom sekkene, så du når dem mens du sitter.
export const JARS = [...NOOKS.flatMap((n) => [-1, 1].map((k) => ({ x: n.x + sin(n.open + Math.PI + k * FAN / 2) * 1.36, z: n.z - cos(n.open + Math.PI + k * FAN / 2) * 1.36, h: n.h }))), { x: FIRE.x + 1.35, z: FIRE.z - 1.1, h: HIGH }];

const around = (n, a, r) => ({ x: n.x + sin(a) * r, z: n.z - cos(a) * r });
const bagsOf = (n) => [-1, 0, 1].map((k) => { const a = n.open + Math.PI + k * FAN; return { ...around(n, a, OUT), a, k }; });

// Alle stedene man kan sette seg: midten, høyden på setet og den det er plass til å se på.
export const SITS = [
  ...NOOKS.flatMap((n) => bagsOf(n).map(({ x, z }) => ({ x, z, y: n.h + 0.17, to: n }))),
  ...[0.5, 2.1, 3.7, 5.2].map((a) => ({ x: FIRE.x + cos(a) * 2.5, z: FIRE.z + sin(a) * 2.5, y: HIGH + 0.4, to: FIRE })),
  { ...seat('me'), y: DECKS[4][4] + 0.17, to: null },
  ...[-0.6, 0.6].map((k) => ({ x: CAFE.x - 0.85, z: CAFE.z + k, y: CAFE.h + 0.28, to: CAFE })),
];

// Et tau med små lys på, som henger litt ned på midten. Svarer med hvor lysene er.
function string(wood, a, b, sag, bulbs) {
  const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  const many = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.36));
  for (let i = 0; i < many; i++) wood.rod(at(i / many), at((i + 1) / many), 0.011, [0.75, 0.6, 0.42], 3);
  for (let i = 1; i < many; i++) { const [x, y, z] = at(i / many); bulbs.push([x, y - 0.06, z, (i * 0.618 + a[0]) % 1]); }
}

function nook(n, wood, bark, bulbs) {
  const { x, z, h } = n;
  const spot = (a, r, y) => { const p = around(n, a, r); return [p.x, h + y, p.z]; };
  // Teppet er rundt, med ringer i to farger.
  const SIDES = 22;
  for (const [r0, r1, tint] of [[0.5, 1.02, CREAM], [1.02, 1.2, n.tints[0]], [1.2, 1.72, CREAM], [1.72, 1.86, n.tints[1]]]) for (let i = 0; i < SIDES; i++) {
    const [a, b] = [(i / SIDES) * 6.2832, ((i + 1) / SIDES) * 6.2832];
    wood.as(CLOTH).quad(spot(a, r0, 0.016), spot(b, r0, 0.016), spot(b, r1, 0.016), spot(a, r1, 0.016), tint);
  }
  for (const { x: bx, z: bz, a, k } of bagsOf(n)) bag(wood, k ? 0.46 : 0.52, false, new THREE.Matrix4().makeRotationY(Math.atan2(x - bx, z - bz)).setPosition(bx, h + 0.02, bz), n.tints[k + 1], { around: 18, rings: 11, sewn: false });
  // Skåla: en flat stein under, en krans av steiner, og ved i midten.
  bark.tube([x, h, z], [x, h + 0.07, z], 0.44, [0.6, 0.6, 0.63], 16, 0.42);
  bark.tube([x, h + 0.05, z], [x, h + BOWL - 0.04, z], 0.2, [0.55, 0.55, 0.58], 14, 0.38);
  for (let i = 0; i < 10; i++) { const a = i * 0.628; wood.as(ROCK).add(new THREE.IcosahedronGeometry(0.11, 1), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i, i * 2, i)).setPosition(x + cos(a) * 0.35, h + BOWL - 0.02, z + sin(a) * 0.35), [0.72, 0.72, 0.75], 0.5); }
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; bark.rod([x + cos(a) * 0.24, h + BOWL - 0.03, z + sin(a) * 0.24], [x - cos(a) * 0.05, h + BOWL + 0.15, z - sin(a) * 0.05], 0.035, [0.4, 0.32, 0.25], 6); }
  // Tre stolper bak, med lyslenker imellom og ut mot de to siste.
  const posts = [-2, -1, 1, 2].map((k) => spot(n.open + Math.PI + k * 0.72, 1.95, 0));
  for (const p of posts) { bark.rod([p[0], h - 0.1, p[2]], [p[0], h + 2.15, p[2]], 0.045, [1.05, 0.9, 0.68], 7); bark.add(new THREE.SphereGeometry(0.075, 6, 4), new THREE.Matrix4().makeTranslation(p[0], h + 2.17, p[2]), [1.4, 1.1, 0.7], 0.3); }
  const top = (p) => [p[0], h + 2.08, p[2]];
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [0, 3], [0, 2], [1, 3]]) string(wood, top(posts[a]), top(posts[b]), 0.24, bulbs);
}

export function drum(wood, bark, { x, y, z, high, r }) {
  const h = y - high;
  const plain = wood.as(PLAIN);
  plain.tube([x, h, z], [x, h + high * 0.45, z], r * 0.72, [1.5, 0.72, 0.42], 18, r * 0.66);
  plain.tube([x, h + high * 0.45, z], [x, y - 0.01, z], r * 0.66, [1.5, 0.72, 0.42], 18, r);
  wood.as(CLOTH).tube([x, y - 0.012, z], [x, y, z], r * 0.97, [3, 2.6, 2.0], 18);
  for (const k of [0.9, 0.52]) wood.as(METAL).tube([x, h + high * k - 0.02, z], [x, h + high * k + 0.02, z], r * (k > 0.8 ? 0.97 : 0.7) + 0.012, GOLD, 18);
  for (let i = 0; i < 10; i++) { const [a, b] = [i * 0.628, (i + 0.5) * 0.628]; for (const c of [b, b - 0.628]) wood.as(CLOTH).rod([x + cos(a) * r * 0.99, h + high * 0.9, z + sin(a) * r * 0.99], [x + cos(c) * r * 0.71, h + high * 0.53, z + sin(c) * r * 0.71], 0.007, CREAM, 3); }
}

// Et kokosnøttskall med noe godt i, sugerør og en skive frukt. taste -1 er et tomt skall.
export const TASTES = [{ name: 'Mango', tint: [3.4, 1.7, 0.2] }, { name: 'Berry', tint: [3.2, 0.5, 1.1] }, { name: 'Lime', tint: [1.4, 3, 0.4] }];
export function cup(wood, [x, y, z], taste) {
  const [pile, shell] = [wood.as(FRUIT), wood.as(PLAIN)];
  shell.add(new THREE.SphereGeometry(0.075, 16, 9, 0, 6.2832, 1.35, 1.8), new THREE.Matrix4().makeTranslation(x, y + 0.03, z), [0.78, 0.48, 0.28], 0.3);
  pile.tube([x, y + 0.036, z], [x, y + 0.05, z], 0.076, [3.3, 3, 2.5], 16, 0.074);
  pile.tube([x, y + 0.03, z], [x, y + 0.053, z], 0.062, TASTES[taste]?.tint ?? [0.5, 0.32, 0.2], 14);
  pile.rod([x - 0.02, y + 0.03, z + 0.02], [x - 0.055, y + 0.16, z + 0.03], 0.006, [3.2, 0.8, 0.8], 6);
  if (taste >= 0) pile.add(new THREE.CylinderGeometry(0.034, 0.034, 0.008, 14), new THREE.Matrix4().makeRotationX(1.4).setPosition(x + 0.055, y + 0.075, z), TASTES[(taste + 2) % 3].tint, 0.3);
}

function cafe(wood, bark, green, bulbs) {
  const { x, z, h, top, long } = CAFE;
  const [a, b] = [z - long / 2, z + long / 2];
  const [cloth, plain] = [wood.as(CLOTH), wood.as(PLAIN)];
  plain.box([x, h + top, z], [0.62, 0.07, long + 0.16], { tint: [1.7, 1.2, 0.7] });
  for (let i = 0; i < 12; i++) wood.tube([x - 0.2, h, a + (i + 0.5) * (long / 12)], [x - 0.2, h + top - 0.03, a + (i + 0.5) * (long / 12)], 0.1, i % 2 ? [1.6, 1.5, 0.6] : [1.3, 1.3, 0.5], 10);
  for (const c of [a, b]) bark.rod([x - 0.2, h, c], [x - 0.2, h + 2.35, c], 0.055, [1.05, 0.9, 0.68], 8);
  for (const c of [a, b]) bark.rod([x + 0.75, h, c], [x + 0.75, h + 2.05, c], 0.055, [1.05, 0.9, 0.68], 8);
  // Taket av palmestrå, i striper.
  for (let i = 0; i < 9; i++) {
    const [p, q] = [a - 0.25 + i * ((long + 0.5) / 9), a - 0.25 + (i + 1) * ((long + 0.5) / 9)];
    const c = i % 2 ? CREAM : [2.9, 0.8, 0.45];
    const [e, f] = [[x - 0.62, h + 2.3], [x + 0.95, h + 2.06]];
    cloth.quad([e[0], e[1], q], [f[0], f[1], q], [f[0], f[1], p], [e[0], e[1], p], c);
    cloth.quad([e[0], e[1], p], [f[0], f[1], p], [f[0], f[1], q], [e[0], e[1], q], c.map((k) => k * 0.7));
    cloth.quad([e[0], e[1], p], [e[0], e[1] - 0.2, (p + q) / 2], [e[0], e[1] - 0.2, (p + q) / 2], [e[0], e[1], q], c);
  }
  for (const c of CUPS) cup(wood, [c.x, c.y - 0.035, c.z], c.taste);
  wood.box([x + 0.84, h, z + 0.15], [0.46, 0.2, 0.52], { tint: [1.5, 1.1, 0.65] }); // kassa Pip står på når han mikser
  // Krakker foran, bjella, og en kurv med kokosnøtter.
  for (const k of [-0.6, 0.6]) { bark.tube([x - 0.85, h, z + k], [x - 0.85, h + 0.24, z + k], 0.17, [1.1, 0.95, 0.75], 14, 0.19); cloth.tube([x - 0.85, h + 0.24, z + k], [x - 0.85, h + 0.28, z + k], 0.2, k < 0 ? TEAL : PINK, 16); }
  plain.tube([BELL.x, BELL.y - 0.02, BELL.z], [BELL.x, BELL.y, BELL.z], 0.075, [0.8, 0.5, 0.3], 14);
  wood.as(METAL).add(new THREE.SphereGeometry(0.06, 14, 8, 0, 6.2832, 0, 1.5708), new THREE.Matrix4().makeTranslation(BELL.x, BELL.y, BELL.z), [3.4, 2.2, 0.6], 0.3);
  wood.as(METAL).add(new THREE.SphereGeometry(0.014, 8, 6), new THREE.Matrix4().makeTranslation(BELL.x, BELL.y + 0.068, BELL.z), CREAM, 0.3);
  for (let i = 0; i < 9; i++) { const c = i * 2.4; const e = i < 6 ? 0.17 : 0.07; plain.add(new THREE.SphereGeometry(0.1, 8, 6), new THREE.Matrix4().makeTranslation(x + 0.6 + cos(c) * e, h + (i < 6 ? 0.36 : 0.5), a + 0.35 + sin(c) * e), [0.75, 0.48, 0.28], 0.3); }
  bark.tube([x + 0.6, h, a + 0.35], [x + 0.6, h + 0.32, a + 0.35], 0.2, [1.5, 1.1, 0.6], 14, 0.27);
  string(wood, [x - 0.62, h + 2.25, a - 0.2], [x - 0.62, h + 2.25, b + 0.2], 0.14, bulbs);
  string(wood, [x - 0.2, h + 2.3, a], [53, h + 2.6, 80.2], 0.4, bulbs);
}

function rack(wood, bark, { x, z, h }) {
  for (const s of [-1, 1]) bark.rod([x + s * 0.55, h, z], [x + s * 0.55, h + 1.35, z], 0.04, [1.05, 0.9, 0.68], 7);
  bark.rod([x - 0.66, h + 1.32, z], [x + 0.66, h + 1.32, z], 0.035, [1.05, 0.9, 0.68], 7);
}

export function jar(wood, bark, { x, z, h }) {
  wood.as(CLAY).tube([x, h, z], [x, h + 0.24, z], 0.085, [2.4, 1.05, 0.55], 14, 0.11);
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + x; const tip = [x + cos(a) * 0.11, h + 0.58, z + sin(a) * 0.11]; wood.rod([x + cos(a) * 0.03, h + 0.1, z + sin(a) * 0.03], tip, 0.008, [1.4, 1.1, 0.75], 5); wood.as(CLOTH).add(new THREE.CapsuleGeometry(0.026, 0.06, 2, 6), new THREE.Matrix4().makeTranslation(tip[0], tip[1] - 0.02, tip[2]), [3.4, 2.8, 1.3], 0.3); }
}

// Lysene i lenkene: en liten, varm kjerne og et svakt skinn. De kommer fram når det skumrer, og er ett tegnekall for alle.
function glowing(list) {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4));
  g.instanceCount = list.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNight: night }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 spot; uniform float uTime, uNight; varying vec2 vAt; varying vec3 vTint;
      void main() {
        vec3 view = spot.xyz - cameraPosition; float d = length(view); view /= d;
        vec3 right = normalize(cross(view, vec3(0.0, 1.0, 0.0)) + 1e-5), up = cross(right, view);
        vAt = position.xy * 2.0;
        vTint = mix(vec3(1.0, 0.55, 0.16), vec3(1.0, 0.32, 0.22), step(0.72, spot.w)) * (0.12 + 0.88 * uNight) * (0.88 + 0.12 * sin(uTime * 1.3 + spot.w * 40.0));
        vec3 at = spot.xyz + (right * position.x + up * position.y) * (0.2 + 0.006 * d) - view * 0.05;
        gl_Position = d < 60.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uDim; varying vec2 vAt; varying vec3 vTint;
      void main() {
        float r = length(vAt);
        gl_FragColor = vec4((vTint * pow(max(0.0, 1.0 - r), 2.4) * 0.5 + (vTint + 0.25) * smoothstep(0.24, 0.14, r)) * uDim, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

// Legger alt i haugene toppen allerede tegner. Svarer med lysene i lenkene, som er det eneste som koster et eget kall.
export function cosy(wood, bark, green) {
  const bulbs = [];
  for (const n of NOOKS) nook(n, wood, bark, bulbs);
  for (const d of DRUMS) drum(wood, bark, d);
  cafe(wood, bark, green, bulbs);
  for (const r of RACKS) rack(wood, bark, r);
  for (const j of JARS) jar(wood, bark, j);
  // Rundt det store bålet henger lysene mellom stolpene som alt står i hjørnene.
  for (const [a, b] of [[[48.3, 49.3], [63.7, 49.3]], [[48.3, 49.3], [48.3, 64.7]]]) string(wood, [a[0], HIGH + 3.3, a[1]], [b[0], HIGH + 3.3, b[1]], 0.7, bulbs);
  return glowing(bulbs);
}
