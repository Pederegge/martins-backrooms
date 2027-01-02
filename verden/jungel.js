// Jungelen i starten. Den er en ordentlig bane, så du går, hopper og klatrer med de samme armene som ellers i spillet.
import * as THREE from 'three';
import { Bane, CELL, GRASS, cellIndex } from './bane.js';
import { mushrooms } from './sopp.js';
import * as look from './flater.js';
import { GLOWING } from './kosmos.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { roll } from './smaatt.js';
import { RICH } from './svake.js';
import { growth, litter, trimmed } from './aapningsvekst.js';

export const START = { x: 15, y: 25, turn: 0 };
const MIDDLE = 31;         // stien går nordover langs x = 31
const ROOM = { x: 9, y: 7, w: 13, h: 21 }; // rutene man kan gå i
export const LOG = 38;     // z der stokken ligger over stien
export const CURTAIN = 33.4; // og der løvet henger tett over den. Bak det er den store jungelen
export const STUMP = { x: MIDDLE, z: 29.5, r: 0.62, top: 3.2 }; // stubben man klatrer opp på
export const TREE = { x: MIDDLE, z: STUMP.z, r: 0.7, top: 30, tree: true }; // i starten står et høyt tre der i stedet, bak løvet

// Stedet slik apene i apeliv.js ser det. Brukes i introen og i minnene.
export function wood(bane, home) {
  const trees = bane.trunks.filter((t) => t.tree);
  return {
    home, pals: [], perches: trees,
    ground: (x, z) => bane.earthAt(x, z) + (bane.trunks.some((t) => t.log && Math.hypot(x - t.x, z - t.z) < 0.5) ? 0.42 : 0),
    free: (x, z) => bane.isInside(x, z) && !bane.trunks.some((t) => !t.log && Math.hypot(x - t.x, z - t.z) < t.r + 0.2),
  };
}

const TALL = 30;
const TABLE = 0.46;        // så brede er stubbene på skytebanen
const STUMPED = { roots: 0.75, seed: 0.37 }; // røttene på stubben
const KNEE = 0.45;         // og er de høyere enn dette, er de i veien
const ROOTS = 2.6;         // så langt ut røttene når, ganger tykkelsen på stammen
const WIDE = 84;           // så mye av terrenget lages, i meter
const FALLS = 5;           // z der fossen faller
export const roarAt = [MIDDLE, 3, FALLS]; // og stedet lyden av den kommer fra

// Skytebanen: her står det ingenting mellom deg og blinkene. Bare de små plantene på bakken er igjen.
const LANE = { x0: 25.6, x1: 40.4, z0: 13, z1: 47.5 };
const FUNGI = 13; // soppene lenger unna enn dette er bare prikker derfra

// Med tree er det starten av spillet. range er skytebanen: hvor den lave stokken man kaster bak ligger, eller stubbene våpnene ligger på.
export function jungleMap({ tree = false, range = null } = {}) {
  const bane = new Bane();
  bane.name = 'The jungle';
  for (let y = ROOM.y; y < ROOM.y + ROOM.h; y++) for (let x = ROOM.x; x < ROOM.x + ROOM.w; x++) bane.floor[cellIndex(x, y)] = GRASS;
  // Bakken er litt ujevn, med noen større hauger på sidene.
  for (const [x, z, h, top, foot] of [[22, 46, 1.3, 1, 6], [41, 42, 1.6, 1.5, 6.5], [21, 33, 2.1, 2, 7], [42, 29, 1.9, 1, 7], [26, 24, 0.7, 1, 4.5], [37, 22, 1.1, 1, 5], [34.5, 50, 0.35, 0.4, 3], [27.5, 41, 0.4, 0.3, 3]]) bane.hills.push({ x, z, h, top, foot });
  bane.trunks = range ? [] : [tree ? TREE : STUMP];
  bane.log = range ? range.log : { z: LOG, y: 0.1, thick: 1, lean: 0.05 };
  bane.range = range;
  // Den veltede stokken: korte stolper tett i tett, så hendene får tak oppå den.
  if (!range) for (let x = 26.2; x < 36; x += 0.42) bane.trunks.push({ x, z: LOG + 0.05 * (x - MIDDLE), r: 0.34, top: 0.42, log: true });
  if (range?.log) for (let x = range.log.x - 5.4; x < range.log.x + 5.5; x += 0.42) bane.trunks.push({ x, z: range.log.z, r: 0.25, top: 0.42, log: true });
  for (const t of range?.tables ?? []) bane.trunks.push({ ...t, r: TABLE, top: range.high, log: true });
  // Trærne inne på plassen. De er for høye til å komme helt opp i.
  const trees = range ? [[25.4, 48.5, 0.6], [40.6, 46.8, 0.7], [23.4, 37.6, 0.75], [41.2, 35.6, 0.6], [23, 30.4, 0.65], [40.6, 27.2, 0.8], [24.6, 17.6, 0.7], [23.2, 22.6, 0.6], [41, 19.5, 0.7]] // litt lenger ut, så ingen står foran en blink
    : [[25.4, 48.5, 0.6], [37.2, 46.4, 0.7], [24.2, 37.6, 0.75], [38.4, 35.2, 0.6], [25.9, 30.8, 0.65], [36.6, 27.6, 0.8], [25.2, 17.6, 0.7], [23.6, 22.6, 0.6], [40.5, 19.5, 0.7]];
  for (const [x, z, r] of trees) bane.trunks.push({ x, z, r, top: TALL, tree: true });
  const ground = bane.groundAt.bind(bane);
  bane.eyes = () => 0; // høyden på øynene dine
  // Er du oppe over kanten? Når du først står der, må du et stykke ned før du faller av.
  bane.above = (t) => bane.eyes() - t.top > (t === bane.on || (t.log && bane.on?.log) ? 0.25 : 0.5);
  // Står du over toppen av en stubbe, er den gulvet ditt.
  bane.earthAt = ground;
  bane.groundAt = (x, z) => {
    for (const k of bane.trunks) {
      if (k.tree || Math.abs(x - k.x) > k.r + 0.1 || Math.hypot(x - k.x, z - k.z) >= k.r + 0.1 || !bane.above(k)) continue;
      return Math.max(ground(x, z), k.top);
    }
    return Math.max(ground(x, z), 0);
  };
  bane.headroomAt = () => 9;
  bane.freeze();
  return bane;
}

// Alle røttene det er mulig å gå på, på trærne og stubben. Trærne vokser fra jorda, og stubben fra null.
export const rootsIn = (bane) => bane.trunks.filter((t) => t.tree || t === STUMP).flatMap((t) => rootBoxes(t.tree ? { ...t, roots: t.r * ROOTS, seed: roll(t.x) } : { ...t, ...STUMPED }, t.tree ? bane.earthAt : () => 0));

// Bladene, barken og skogbunnen er laget i Blender med verktoy/jungel.py. De er tomme til de er lastet.
const maps = { leaves: { value: null }, bark: { value: null }, ground: { value: null } };
let loading;
export function loadJungle(renderer) {
  loading ??= Promise.all([['leaves', 'jungel-blader'], ['bark', 'bark'], ['ground', 'jungel-bunn']].map(async ([key, name]) => {
    const map = await new THREE.TextureLoader().loadAsync(new URL(`./bilder/${name}.webp`, import.meta.url).href);
    map.colorSpace = THREE.SRGBColorSpace;
    if (key === 'ground') map.anisotropy = 2; // bakken ses på skrå. Mer enn dette koster for mye på Quest 2
    if (key !== 'leaves') map.wrapS = map.wrapT = THREE.RepeatWrapping;
    maps[key].value = map;
    renderer.initTexture(map);
  })).catch((error) => { loading = null; console.error(error); });
  return loading;
}

// Skjermkortet får plassen tilbake når filmen er over. Bildene lastes opp igjen av seg selv hvis de vises en gang til.
export function restJungle() { for (const { value } of Object.values(maps)) value?.dispose(); }

// Hvor på arket hvert blad ligger: hjørnet nede til venstre og størrelsen.
const TILE = { branch: [0, 0.5, 0.5, 0.5], fern: [0.5, 0.5, 0.25, 0.5], broad: [0.75, 0.5, 0.25, 0.5], vine: [0, 0, 0.25, 0.5], flower: [0.25, 0, 0.25, 0.5] };
const SUN = new THREE.Vector3(-0.5, 0.5, -0.62).normalize();
const vec = (v) => `vec${v.length}(${v.map((n) => n.toFixed(4)).join(', ')})`;

// Lyset: lav, gyllen sol gjennom løvet, som blir til kaldt mørke når skipet kommer. uSpot er der strålen treffer bakken.
// uShade er skyggene på bakken: løvet i rødt, stammene i grønt og mørket inntil røttene i blått.
export const LIGHT = /* glsl */`
  uniform float uTime, uStorm, uBeam, uGlow, uDusk; uniform vec2 uSpot; uniform sampler2D uShade, uNoise;
  varying vec3 vP, vN, vLight; varying vec2 vUv; varying float vSeed; varying vec4 vFog;
  const vec3 SUN = ${vec(SUN.toArray())};
  vec3 shadeAt(vec3 p) {
    // Følg solstrålen ned til bakken. Da faller den samme skyggen riktig på alt den går gjennom.
    vec2 q = p.xz - SUN.xz * (p.y / SUN.y);
    vec2 a = texture2D(uShade, (q - vec2(${MIDDLE.toFixed(1)}, 35.0)) / ${WIDE.toFixed(1)} + 0.5).rg;
    float close = texture2D(uShade, (p.xz - vec2(${MIDDLE.toFixed(1)}, 35.0)) / ${WIDE.toFixed(1)} + 0.5).b;
    return vec3(a, mix(1.0, close, smoothstep(1.1, 0.0, p.y)));
  }
  vec3 lit(vec3 c, vec3 p, vec3 n, float through, float shine, vec2 shade, float close) {
    vec3 v = normalize(cameraPosition - p);
    float face = max(dot(n, SUN), 0.0), back = through * max(-dot(n, SUN), 0.0);
    // Løvet lyser gulgrønt når sola står bak det.
    float glow = through * pow(max(dot(-v, SUN), 0.0), 3.0) * 1.3;
    float sun = shade.x * shade.y;
    vec3 warm = vec3(3.5, 2.35, 1.12) * sun * face + vec3(2.0, 2.05, 0.5) * (back + glow) * (0.3 + 0.7 * sun)
      + (vec3(0.21, 0.37, 0.4) * (0.6 + 0.4 * n.y) + vec3(0.17, 0.17, 0.05) * (0.5 - 0.5 * n.y)) * close;
    warm += vec3(3.2, 2.3, 1.2) * sun * shine * pow(max(dot(reflect(-SUN, n), v), 0.0), 26.0) / max(max(c.r, c.g), 0.08);
    vec3 moon = normalize(vec3(0.5, 0.7, 0.4));
    vec3 cold = (vec3(0.02, 0.04, 0.062) * (0.5 + 0.5 * n.y) + vec3(0.045, 0.075, 0.11) * max(dot(n, moon), 0.0)) * close;
    vec3 light = mix(warm, cold, uDusk);
    if (uGlow + uBeam <= 0.0) return c * light;
    float r = distance(p.xz, uSpot);
    vec3 down = vec3(0.35, 1.0, 0.72);
    light += down * uBeam * (2.4 * smoothstep(2.7, 1.5, r) * (0.35 + 0.65 * max(n.y, 0.0)) + 0.6 * exp(-r * 0.2) * close * (0.4 + 0.6 * max(dot(n, normalize(vec3(uSpot.x - p.x, 3.0, uSpot.y - p.z))), 0.0)));
    light += down * uGlow * 0.1 * exp(-r * 0.05) * (0.6 + 0.4 * n.y) * close;
    return c * light;
  }
  // Disen er myk, så den regnes ut i hjørnene og ikke i hvert punkt. Det sparer mye på Quest 2.
  vec4 fog(vec3 p, float thick) {
    float d = distance(p, cameraPosition);
    vec3 way = (p - cameraPosition) / max(d, 0.01);
    float toSun = max(dot(way, normalize(vec3(-0.5, 0.26, -0.62))), 0.0);
    float r = distance(p.xz, uSpot);
    vec3 warm = mix(vec3(0.12, 0.25, 0.25), vec3(0.42, 0.44, 0.27), pow(toSun, 2.0)) + vec3(0.85, 0.52, 0.16) * pow(toSun, 9.0);
    vec3 cold = vec3(0.005, 0.012, 0.019) + vec3(0.03, 0.1, 0.07) * (0.45 * uBeam + 0.35 * uGlow) * exp(-r * 0.05);
    float low = 1.0 + 0.8 * exp(-max(p.y, 0.0) * 0.5) * (0.4 + 1.2 * texture2D(uNoise, p.xz * 0.02 + vec2(uTime * 0.004, 0.0)).r);
    return vec4(mix(warm, cold, uDusk), 1.0 - exp(-pow(d * thick * low * mix(0.0235, 0.033, uDusk), 1.5)));
  }
  vec3 haze(vec3 c) {
    c = mix(c, vFog.rgb, vFog.a);
    return c * (1.0 + 0.12 * c) / (1.0 + 0.42 * c);
  }`;

// Furene i barken går oppover, så lyset bøyes bare til siden.
const HEAD = /* glsl */`
  uniform sampler2D uLeaves, uBark, uGround;
  vec3 groove(vec2 at, vec3 n, float h) {
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), n) + 1e-4);
    return normalize(n + side * (h - texture2D(uBark, at + vec2(0.004, 0.0)).a) * 2.6 * smoothstep(14.0, 4.0, distance(vP, cameraPosition)));
  }`;
const DONE = 'gl_FragColor = vec4(haze(c), 1.0);\n#include <colorspace_fragment>';
// Kanten på bladene glattes av skjermkortet, så de ikke blir hakkete.
const EDGE = 'float a = (t.a - 0.42) / max(fwidth(t.a), 0.0001) + 0.5; if (a < 0.05) discard; a = min(a, 1.0);';
const LEAFY = `gl_FragColor = vec4(haze(c), a);\n#include <colorspace_fragment>`;
const CUT = { side: THREE.DoubleSide, alphaToCoverage: true };

const inRoom = (x, z, edge = 0) => x > ROOM.x * CELL + edge && x < (ROOM.x + ROOM.w) * CELL - edge && z > ROOM.y * CELL + edge && z < (ROOM.y + ROOM.h) * CELL - edge;
const winding = (z) => 1.4 * Math.sin(z * 0.16);

function instanced(base, places, material, more = null) {
  // Det nærmeste stien tegnes først. Da slipper skjermkortet å regne ut mye av det som står bak.
  const far = (p) => Math.hypot(p[0] - MIDDLE, p[2] - 40);
  const order = places.map((_, i) => i).sort((a, b) => far(places[a]) - far(places[b]));
  [places, more] = [order.map((i) => places[i]), more && order.map((i) => more[i])];
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(places.flat()), 4)); // sted og et tilfeldig tall
  if (more) g.setAttribute('extra', new THREE.InstancedBufferAttribute(new Float32Array(more.flat()), 4));
  g.instanceCount = places.length;
  return new THREE.Mesh(g, material);
}

// Brettrøttene på en stamme: hvilken vei de går, og hvor langt ut de når ved bakken.
export const finsOf = ({ roots, seed }) => {
  const count = roots ? 4 + Math.floor(roll(seed) * 3) : 0;
  return Array.from({ length: count }, (_, k) => ({ a: ((k + 0.7 * (roll(seed + k) - 0.5)) / count) * Math.PI * 2, long: roots * (0.6 + 0.8 * roll(seed + k + 0.4)) }));
};

// Røttene som er høye nok til at man ikke bare skritter over dem, som bokser til moebler.js. ground er høyden på bakken.
export function rootBoxes({ x, z, r, roots, seed }, ground) {
  const y = ground(x, z);
  return finsOf({ roots, seed }).map(({ a, long }) => {
    const turn = a + 0.25 * Math.sin(KNEE * 1.5 + long); // røttene vrir seg litt oppover
    const far = r + 0.9 * long * Math.exp(-KNEE * 1.35);
    return { x: x + Math.cos(turn) * far / 2, z: z + Math.sin(turn) * far / 2, turn: -turn, wide: far, deep: 0.62, high: y + 1.4 };
  });
}

// En stamme med brettrøtter som brer seg ut over bakken. Røttene er skarpe nederst og går i ett med stammen lenger oppe.
export function trunkShape({ x, y, z, r, tall, sides, rows, roots, seed, broken = 0 }) {
  const at = [];
  const uv = [];
  const ao = [];
  const index = [];
  const fins = finsOf({ roots, seed });
  const count = fins.length;
  const wraps = Math.max(2, Math.round(r * 4));
  for (let j = 0; j <= rows; j++) {
    const h = -0.35 + (tall + 0.35) * (j / rows) ** 2.3;
    const up = Math.max(0, h);
    const lean = [Math.sin(seed * 20) * 0.0022 * up * up, Math.cos(seed * 33) * 0.0022 * up * up];
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      let out = r * (1 + 0.08 * Math.sin(a * 3 + seed * 9 + h * 0.5) + 0.05 * Math.sin(a * 5 - h * 0.8)) * (broken ? 1 : 1 - 0.45 * (h / tall));
      let fin = 0;
      for (const f of fins) {
        const near = Math.max(0, Math.cos(a - f.a - 0.25 * Math.sin(up * 1.5 + f.long))) ** 16;
        out += near * f.long * Math.exp(-Math.max(-0.1, h) * 1.35);
        fin = Math.max(fin, near);
      }
      at.push(x + lean[0] + Math.cos(a) * out, y + h, z + lean[1] + Math.sin(a) * out);
      uv.push((i / sides) * wraps, h / 1.7 + seed);
      ao.push(count ? 1 - 0.62 * (1 - fin) * Math.exp(-up * 1.1) : 1);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) { const k = j * (sides + 1) + i; index.push(k, k + sides + 1, k + 1, k + 1, k + sides + 1, k + sides + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  // Der stammen møter seg selv, skal lyset gå rett over.
  const n = g.attributes.normal;
  for (let j = 0; j <= rows; j++) {
    const [a, b] = [j * (sides + 1), j * (sides + 1) + sides];
    const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

// En tykk grein ut fra stammen.
function limbShape(from, turn, long, r, seed) {
  const pts = Array.from({ length: 5 }, (_, k) => new THREE.Vector3(from.x + Math.cos(turn + 0.12 * k) * long * k / 4, from.y + long * (0.16 * k + 0.05 * k * k * 0.5) * 0.5 + 0.3 * Math.sin(k * 2 + seed), from.z + Math.sin(turn + 0.12 * k) * long * k / 4));
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, 6, r, 6);
  const at = g.attributes.position;
  const uv = g.attributes.uv;
  const v = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    const u = Math.floor(i / 7) / 6;
    const mid = curve.getPointAt(u);
    v.fromBufferAttribute(at, i).sub(mid).multiplyScalar(1 - 0.75 * u).add(mid);
    at.setXYZ(i, v.x, v.y, v.z);
    uv.setXY(i, uv.getY(i), uv.getX(i) * long / 1.7);
  }
  g.setAttribute('ao', new THREE.Float32BufferAttribute(new Float32Array(at.count).fill(1), 1));
  return [g, pts[4]];
}

export class Jungle {
  constructor(bane) {
    this.bane = bane;
    this.group = new THREE.Group();
    this.uniforms = {
      uBeam: { value: 0 }, uGlow: { value: 0 }, uDusk: { value: 0 }, uStorm: { value: 0 }, uFlee: { value: 0 },
      uSpot: { value: new THREE.Vector2(MIDDLE, 0) }, uShade: { value: null }, uLeaves: maps.leaves, uBark: maps.bark, uGround: maps.ground,
    };
    this.roots = []; // der det blir mørkt inntil bakken: { x, z, r }
    this.trees();
    this.leaves();
    this.shade();
    this.floor();
    this.falls();
    this.air();
    this.life();
    this.log();
    if (this.wild) this.add(growth(this, MIDDLE));
  }

  // Det ekstra som vokser til Quest 3. Ikke på skytebanen, den er nesten full fra før.
  get wild() { return RICH && !this.bane.range && !this.bane.stubs; }

  add(m, order = 0) { m.frustumCulled = false; m.renderOrder = order; this.group.add(m); return m; }

  // Løvet får lyset regnet ut i hjørnene. fade er hvor tykk disen er, og light er lyset på et blad.
  make(vertexShader, fragment, { fade = 1, light = '', ...more } = {}) {
    return new THREE.ShaderMaterial({
      uniforms: { ...look.shared, ...this.uniforms },
      vertexShader: `${LIGHT}\n${vertexShader.replace(/\}\s*$/, `  vFog = ${fade ? `fog(vP, ${fade.toFixed(2)})` : 'vec4(0.0)'}; vLight = vec3(1.0); ${light}\n}`)}`,
      fragmentShader: `${LIGHT}\n${HEAD}\n${fragment}`, ...more,
    });
  }

  // Grå stein med sprekker, lav og mose der regnet samler seg. Følger med når steinen løftes.
  stone() {
    return this.make('varying vec3 vIn, vUp; void main() { vUv = uv; vSeed = 0.0; vIn = position; vUp = normal; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', `varying vec3 vIn, vUp; void main() {
      vec3 k = abs(normalize(vUp)); vec2 q = k.y > max(k.x, k.z) ? vIn.xz : k.x > k.z ? vIn.zy : vIn.xy;
      vec4 t = texture2D(uBark, q.yx * 0.55 + 0.2), f = texture2D(uBark, q * 1.3);
      float big = texture2D(uNoise, q * 0.35).r, fine = texture2D(uNoise, q * 2.3).b, fur = mix(texture2D(uNoise, q * 4.1).g, texture2D(uNoise, q * 13.0 + 0.2).b, 0.45);
      float h = 0.6 * t.a + 0.4 * f.a;
      vec3 c = mix(vec3(0.085, 0.088, 0.085), vec3(0.19, 0.187, 0.165), h) * (0.55 + 0.6 * big + 0.5 * fine);
      c = mix(c, vec3(0.3, 0.32, 0.22), 0.55 * smoothstep(0.58, 0.66, fine * 0.6 + big * 0.5)); // lav
      c *= mix(0.4, 1.0, smoothstep(0.15, 0.3, h)); // sprekker
      float moss = smoothstep(0.3, 0.72, vUp.y * 0.75 + 0.7 * (big - 0.35) + 0.6 * (fur - 0.4) + 0.3 * (fine - 0.5));
      c = mix(c, mix(vec3(0.022, 0.042, 0.009), vec3(0.085, 0.145, 0.026), clamp(2.2 * (fur - 0.3) + 0.9 * (fine - 0.3), 0.0, 1.0)), moss);
      vec3 n = normalize(vN + (1.0 - moss) * 0.5 * vec3(t.a - 0.45, f.a - 0.45, t.a - f.a) + moss * 0.5 * vec3(fur - 0.45, 0.1, fine - 0.45));
      vec3 s = shadeAt(vP);
      c = lit(c * 1.3, vP, n, 0.0, 0.015, vec2(s.x, mix(s.y, 1.0, 0.3)), mix(0.4, 1.0, smoothstep(-0.5, 0.25, vIn.y))); ${DONE} }`);
  }

  trees() {
    const near = [];
    const far = [];
    const limbs = [];
    this.tips = []; // der løvet henger
    this.crowns = [];
    for (const t of this.bane.trunks) if (t.tree) {
      const seed = roll(t.x);
      const y = this.bane.earthAt(t.x, t.z);
      near.push(trunkShape({ x: t.x, y, z: t.z, r: t.r, tall: TALL, sides: 34, rows: 13, roots: t.r * ROOTS, seed }));
      this.roots.push({ x: t.x, z: t.z, r: t.r * 3.4, trunk: t.r });
      this.crowns.push([t.x, t.z]);
      for (let k = 0; k < 4; k++) {
        const turn = seed * 9 + k * 1.75;
        const [g, tip] = limbShape(new THREE.Vector3(t.x, y + 6.5 + 2.6 * k + 2 * roll(seed + k), t.z), turn, 3.6 + 2.4 * roll(seed + k * 2), t.r * 0.3, seed + k);
        limbs.push(g);
        this.tips.push(tip);
      }
    }
    for (let i = 0; i < 84; i++) {
      const a = roll(i + 0.2) * Math.PI * 2;
      const r = 14 + 22 * roll(i + 0.7);
      const [x, z] = [MIDDLE + Math.cos(a) * r * 0.95, 35 + Math.sin(a) * r * 1.2];
      // Åpent mot fossen i enden av stien.
      if (inRoom(x, z, -1.4) || (Math.abs(x - MIDDLE) < 8.5 && z < 20) || z < FALLS + 4) continue;
      const wide = 0.42 + 0.75 * roll(i + 0.9) ** 2;
      const close = r < 24;
      far.push(trunkShape({ x, y: 0.1, z, r: wide, tall: TALL, sides: close ? 18 : 9, rows: close ? 8 : 5, roots: close ? wide * 2.2 : 0, seed: roll(i + 0.4) }));
      this.crowns.push([x, z]);
      this.roots.push({ x, z, r: wide * 2.5, trunk: wide });
    }
    const cut = this.bane.trunks.includes(STUMP);
    const stump = cut && trunkShape({ x: STUMP.x, y: 0, z: STUMP.z, r: STUMP.r, tall: STUMP.top, sides: 30, rows: 10, ...STUMPED, broken: 1 });
    if (cut) this.roots.push({ x: STUMP.x, z: STUMP.z, r: 1.7, trunk: STUMP.r });
    const tables = (this.bane.range?.tables ?? []).map(({ x, z }, i) => ({ x, z, y: this.bane.earthAt(x, z), seed: 0.13 + 0.31 * i, r: TABLE, high: this.bane.range.high, roots: 0.12 }));
    // Avsagde stammer å stå bak, bare i Gun Ape PvP.
    for (const [i, t] of (this.bane.stubs ?? []).entries()) tables.push({ ...t, y: this.bane.earthAt(t.x, t.z), seed: 0.21 + 0.37 * i, roots: 0.5 });
    for (const { x, z, r } of tables) this.roots.push(r === TABLE ? { x, z, r: 0.95, soft: true } : { x, z, r: r * 2.4, trunk: r });
    const low = tables.map((t) => trunkShape({ ...t, r: t.r * 0.9, tall: t.high, sides: 20, rows: t.high > 1 ? 7 : 5, broken: 1 }));
    const extra = this.wild ? litter(this.bane, MIDDLE) : null;
    if (extra) { this.add(new THREE.Mesh(mergeGeometries(extra.stones), this.stone())); this.roots.push(...extra.spots); }
    const g = mergeGeometries([...near, ...far, ...limbs, ...(cut ? [stump] : []), ...low, ...(extra?.roots ?? [])]);
    this.barkCode = `
      vec4 t = texture2D(uBark, vUv), big = texture2D(uBark, vUv * 0.31 + 0.4);
      float h = t.a * 0.75 + big.a * 0.25;
      vec3 n = groove(vUv, normalize(vN), t.a);
      vec3 c = t.rgb * (0.55 + 0.9 * big.a) * 1.15;
      // Mosen vokser i furene, nederst og på den siden som vender fra sola.
      float grow = texture2D(uNoise, vec2(vUv.x * 0.21, vP.y * 0.13)).a + 0.32 * exp(-max(vP.y, 0.0) * 0.4) + 0.2 * dot(vN, vec3(0.5, 0.5, 0.6)) - 0.24 * h - 0.42 * step(1.01, vSeed);
      float moss = smoothstep(0.42, 0.62, grow), fuzz = 0.75 * texture2D(uNoise, vUv.yx * 2.9 + 0.2 * t.a).b + 0.25 * big.a;
      // Helt inntil ser du at mosen er små dotter, og at barken er ru.
      float near = smoothstep(5.0, 1.0, distance(vP, cameraPosition));
      if (near > 0.0) {
        vec2 q = abs(vN.x) > abs(vN.z) ? vP.zy : vP.xy;
        float tuft = texture2D(uNoise, q * 1.6).b, leaf = texture2D(uNoise, q * 4.3 + tuft * 0.1).g;
        fuzz = mix(fuzz, clamp(fuzz * 0.6 + 1.5 * (tuft - 0.32) * (0.5 + leaf), 0.0, 1.4), near);
        c *= 1.0 + near * 0.7 * (leaf - 0.5);
      }
      c = mix(c, vec3(0.075, 0.105, 0.018) * (0.3 + 1.7 * fuzz) * (0.6 + 0.7 * h), moss * 0.88);
      n = normalize(n + moss * 0.35 * vec3(fuzz - 0.5, 0.2, 0.5 - fuzz));`;
    this.add(new THREE.Mesh(g, this.make('attribute float ao; void main() { vUv = uv; vSeed = ao; vN = normal; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `void main() {
      ${this.barkCode}
      vec3 s = shadeAt(vP);
      c = lit(c, vP, n, 0.0, 0.1 * (1.0 - moss), vec2(s.x, 1.0), min(vSeed, 1.0) * (vSeed > 1.01 ? 0.45 + 0.55 * max(n.y, 0.0) : 1.0)); ${DONE} }`)));
    const flat = (r) => new THREE.CircleGeometry(r * 1.05, 28).rotateX(-Math.PI / 2);
    const lids = tables.map((t) => flat(t.r * 0.94).rotateY(t.seed * 9).translate(t.x, t.y + t.high, t.z));
    if (cut || !lids.length) lids.push(flat(STUMP.r).translate(STUMP.x, STUMP.top, STUMP.z));
    const tops = mergeGeometries(lids);
    const top = new THREE.Mesh(tops, this.make('void main() { vUv = uv; vN = vec3(0.0, 1.0, 0.0); vSeed = 0.0; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', `void main() {
      vec2 q = vUv * 2.0 - 1.0; float r = length(q + 0.05 * (texture2D(uNoise, q * 0.4).rg - 0.5));
      float ring = 0.5 + 0.5 * sin(r * 62.0 + 3.0 * texture2D(uNoise, q * 0.3).g), fine = texture2D(uNoise, q * 1.7).b;
      vec3 c = mix(vec3(0.3, 0.18, 0.085), vec3(0.13, 0.075, 0.04), ring * 0.7) * (0.5 + fine);
      float crack = smoothstep(0.03, 0.0, abs(sin(atan(q.y, q.x) * 2.5 + 2.0 * r))) * r; c *= 1.0 - 0.7 * crack;
      float moss = smoothstep(0.5, 0.68, texture2D(uNoise, q * 0.5 + 0.3).g + 0.25 * r);
      c = mix(c, vec3(0.13, 0.2, 0.025) * (0.35 + 1.5 * fine), moss);
      c = lit(c, vP, vN, 0.0, 0.05, vec2(shadeAt(vP).x, 1.0), 1.0); ${DONE} }`));
    if (cut || tables.length) this.add(top); else { top.geometry.dispose(); top.material.dispose(); }
    this.fungi = mushrooms(this, [...this.bane.trunks.filter((t) => t.tree), ...(cut ? [{ x: STUMP.x, z: STUMP.z, r: STUMP.r }] : []), ...this.roots.slice(0, 60).filter((t) => t.trunk && Math.hypot(t.x - MIDDLE, t.z - 38) < 21).map((t) => ({ x: t.x, z: t.z, r: t.trunk }))].filter((t, i, all) => all.findIndex((o) => o.x === t.x && o.z === t.z) === i && (!this.bane.range || t.z > LANE.z1 - FUNGI)), instanced, DONE, this.bane.range?.log);
  }

  leaves() {
    const { bane } = this;
    const ahead = RICH ? trimmed : (m) => m; // bare det foran deg
    // Løvet: tre greiner på kryss i hver klase.
    const cards = [0, 1.05, 2.1].map((a, i) => new THREE.PlaneGeometry(1, 1).rotateZ(0.5 * (i - 1)).rotateX(i === 1 ? 0.9 : -0.35).rotateY(a));
    const bunch = mergeGeometries(cards);
    const places = [];
    const extra = [];
    const hang = (x, y, z, size, seed) => { places.push([x, y, z, roll(seed)]); extra.push([size, roll(seed + 0.3) * 6.28, 0, 0]); };
    this.tips.forEach((t, i) => { for (let k = 0; k < 3; k++) { const [ox, oz] = [(roll(i + k * 3.1) - 0.5) * 2.6, (roll(i + k * 5.3) - 0.5) * 2.6]; if (Math.abs(t.x + ox - MIDDLE) < 3.2 && t.z > 17) continue; hang(t.x + ox, t.y - 0.2 + (roll(i + k) - 0.4) * 1.6, t.z + oz, 3 + 1.8 * roll(i + k * 1.7), i * 3 + k); } });
    for (let i = 0; i < 330; i++) {
      const [tx, tz] = this.crowns[i % this.crowns.length];
      const [x, z] = [tx + (roll(i + 0.15) - 0.5) * 9, tz + (roll(i + 0.65) - 0.5) * 9];
      // Rett over stien er det en åpning, så du ser det som kommer.
      if (Math.abs(x - MIDDLE) < 5 && z > 8) continue;
      hang(x, 8 + 15 * roll(i + 0.35) ** 0.8, z, 4.6 + 3.6 * roll(i + 0.55), i + 500);
    }
    // I starten går dere rett gjennom løvet her.
    if (bane.trunks.includes(TREE)) for (let i = 0; i < 150; i++) hang(MIDDLE + (roll(i + 0.2) - 0.5) * 15, 0.1 + 5.4 * roll(i + 0.4), CURTAIN - 0.9 - 1.3 * roll(i + 0.8), 1.5 + 1.1 * roll(i + 0.7), i + 900);
    const at = (tile, v = 'uv') => `vUv = ${vec(TILE[tile].slice(0, 2))} + ${v} * ${vec(TILE[tile].slice(2))};`;
    this.add(ahead(instanced(bunch, places, this.make(`attribute vec4 place, extra; uniform float uRich;
      void main() {
        ${at('branch')} vSeed = place.w;
        float s = sin(extra.y), c = cos(extra.y);
        mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
        vec3 p = turn * position;
        vec3 w = place.xyz + p * extra.x;
        float blow = (0.05 + 0.5 * uStorm) * length(position);
        w += blow * vec3(sin(uTime * (0.9 + 2.2 * uStorm) + place.x + p.y * 2.0), 0.5 * sin(uTime * 1.3 + place.z), cos(uTime * (0.8 + 2.0 * uStorm) + place.z + p.x));
        vN = normalize(p * 1.3 + vec3(0.0, 0.45, 0.0)); vP = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(w, 1.0);
      }`, `void main() {
        vec4 t = texture2D(uLeaves, vUv); ${EDGE}
        vec3 c = t.rgb * mix(vec3(0.8, 0.95, 0.7), vec3(1.25, 1.1, 0.75), vSeed);
        c *= vLight; ${LEAFY} }`, { ...CUT, light: `float sun = smoothstep(0.35, 0.6, texture2D(uNoise, vP.xz * 0.05 + vP.y * 0.03).r + 0.12);
        float deep = mix(1.0, 0.24 + 1.0 * smoothstep(0.12, 0.62, length(position)) + 0.12 * vN.y, uRich); // mørkt inne i klasen, lyst ytterst
        vLight = deep * lit(vec3(1.0), vP, vN, 0.9, 0.0, vec2(sun, 1.0), 0.75 + 0.25 * sun);` }), extra)));

    // Et blad: en bue ut fra midten av planten. position.z er hvilket blad det er, og uv er stedet på det.
    const plant = (many, rows = 5) => {
      const p = []; const uv = []; const index = [];
      for (let b = 0; b < many; b++) {
        const first = p.length / 3;
        for (let j = 0; j <= rows; j++) for (const x of [-1, 0, 1]) { p.push(x, j / rows, b / many); uv.push((x + 1) / 2, j / rows); }
        for (let j = 0; j < rows; j++) for (const i of [0, 1]) { const k = first + j * 3 + i; index.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      return g;
    };
    const grow = (many, seed, near, big, small = 0.7) => {
      const spots = [];
      const sizes = [];
      let bare = 0; // de som ville stått foran blinkene
      for (let i = 0; i < many * 8 && spots.length + bare < many; i++) {
        const [x, z] = [MIDDLE + (roll(i + seed) - 0.5) * 36, 11 + roll(i + seed + 0.6) * 48];
        const path = Math.abs(x - MIDDLE - winding(z));
        if (path < near || Math.hypot(x - STUMP.x, z - STUMP.z) < 2.2 || (z < 15 && path < 6)) continue;
        if (bane.range && near > 1 && x > LANE.x0 && x < LANE.x1 && z > LANE.z0 && z < LANE.z1) { bare++; continue; }
        // Tett inntil stien og ute i kantene, tynnere der imellom.
        const wild = inRoom(x, z, 1) ? 0 : 1;
        if (!wild && path > 4.5 && roll(i + seed + 0.9) < 0.45) continue;
        const size = (small + big * roll(i + seed + 0.45)) * (1 + 0.8 * wild);
        spots.push([x, bane.earthAt(x, z) + (wild ? 0.2 : -0.03), z, roll(i + seed + 0.3)]);
        sizes.push([size, 0, 0, 0]);
        if (size > 0.7) this.roots.push({ x, z, r: size * 0.85, soft: true });
      }
      return [spots, sizes];
    };
    const BLADE = (tile, wide, long, droop) => `attribute vec4 place, extra;
      void main() {
        ${at(tile)} vSeed = place.w;
        float turn = (position.z + place.w * 3.0) * 6.2832 + 0.7 * sin(position.z * 40.0), k = position.y, size = extra.x * (0.7 + 0.6 * fract(position.z * 7.3 + place.w));
        float rise = ${long.toFixed(2)} * (0.5 + 0.6 * fract(position.z * 3.7 + place.w * 5.0));
        vec2 way = vec2(cos(turn), sin(turn));
        float sway = (0.03 + 0.28 * uStorm) * sin(uTime * (1.1 + 2.0 * uStorm) + place.x * 2.0 + position.z * 9.0) * k;
        vec3 at = vec3(way.x * k * size, (rise * k - ${droop.toFixed(2)} * k * k) * size, way.y * k * size);
        float w = ${wide.toFixed(2)} * size, arch = cos(position.x * 1.2);
        at += vec3(-way.y, 0.0, way.x) * (position.x * w + sway) + vec3(0.0, (arch - 1.0) * 0.55 * w, 0.0);
        vN = normalize(vec3(-way.x * (rise - ${(2 * droop).toFixed(2)} * k), 1.0, -way.y * (rise - ${(2 * droop).toFixed(2)} * k)) + vec3(-way.y, 0.0, way.x) * position.x * 0.6);
        at += place.xyz; vP = at;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`;
    const LEAF = (shine) => ({ ...CUT, light: `
      vec3 n = dot(vN, cameraPosition - vP) < 0.0 ? -vN : vN, s = shadeAt(vP);
      vLight = lit(vec3(0.12), vP, n, 0.75, ${shine}, vec2(s.x, mix(s.y, 1.0, 0.25)), mix(0.35, 1.0, smoothstep(-0.05, 0.75, vP.y))) / 0.12;` });
    const leaf = (tint) => `void main() {
      vec4 t = texture2D(uLeaves, vUv); ${EDGE}
      vec3 c = t.rgb * ${tint};
      c *= vLight; ${LEAFY} }`;
    const bends = bane.range ? 3 : 5; // på skytebanen står plantene så langt unna at bladene klarer seg med færre knekk
    this.add(ahead(instanced(plant(8, bends), ...swap(grow(190, 10.5, 1.3, 0.75), this.make(BLADE('fern', 0.34, 1.45, 1.4), leaf('mix(vec3(0.65, 0.75, 0.5), vec3(1.1, 0.98, 0.62), vSeed)'), LEAF('0.05'))))));
    this.add(ahead(instanced(plant(6, bends), ...swap(grow(105, 31.5, 1.9, 0.9), this.make(BLADE('broad', 0.36, 1.85, 1.2), leaf('mix(vec3(0.55, 0.72, 0.6), vec3(0.95, 0.9, 0.6), vSeed)'), LEAF('0.22'))))));
    // Små planter som dekker bunnen, og blomster langs stien.
    const low = grow(420, 57.5, 0.95, 0.24, 0.2);
    if (bane.range?.log) for (let i = 0; i < 26; i++) { // små bregner som vokser inntil stokken
      const x = bane.range.log.x - 5 + 10 * ((i * 0.618 + 0.2) % 1);
      const z = bane.range.log.z + (i % 3 ? -1 : 1) * (0.27 + 0.12 * roll(i + 3.3));
      low[0].push([x, bane.earthAt(x, z) - 0.02, z, roll(i + 8.8)]);
      low[1].push([0.2 + 0.2 * roll(i * 1.9), 0, 0, 0]);
    }
    this.add(ahead(instanced(plant(5, 2), ...swap(low, this.make(BLADE('fern', 0.36, 1.2, 1.1), leaf('vec3(0.8, 0.82, 0.5)'), LEAF('0.0'))))));
    const cross = mergeGeometries([0, 1.57].map((a) => new THREE.PlaneGeometry(0.5, 1).translate(0, 0.48, 0).rotateY(a)));
    this.add(instanced(cross, ...swap(grow(46, 83.5, 1.5, 0.5, 0.95), this.make(`attribute vec4 place, extra;
      void main() {
        ${at('flower')} vSeed = place.w;
        float a = place.w * 6.28, k = position.y;
        vec3 p = vec3(cos(a) * position.x + sin(a) * position.z, k, cos(a) * position.z - sin(a) * position.x) * extra.x;
        p.xz += (0.04 + 0.3 * uStorm) * k * k * vec2(sin(uTime + place.x), cos(uTime * 0.8 + place.z)) + 0.18 * k * k * vec2(cos(a), sin(a));
        vN = normalize(vec3(0.5 * sin(a), 0.6, 0.5 * cos(a))); vP = p + place.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
      }`, leaf('vec3(1.25)'), LEAF('0.1')))));

    // Lianer med blader, som henger rett ned eller i en bue bort til neste tre.
    const vines = [];
    const shape = [];
    for (let i = 0; i < 76; i++) {
      // De henger fra greinene, så ingen av dem starter i løse lufta.
      const t = this.tips[i % this.tips.length];
      const [x, z] = [t.x + (roll(i + 1.1) - 0.5) * 1.2, t.z + (roll(i + 2.3) - 0.5) * 1.2];
      if (Math.abs(x - MIDDLE) < 1.6 && z > 22) continue;
      vines.push([x, 0, z, roll(i + 3.7)]);
      shape.push([2.2 + (t.y - 4) * 0.7 * roll(i + 4.1), t.y + 0.3, roll(i + 5.2) < 0.4 ? 2 + 3 * roll(i + 6.6) : 0, roll(i + 7.7) * 6.28]);
    }
    this.add(instanced(new THREE.PlaneGeometry(1, 1, 1, 12).translate(0, 0.5, 0), vines, this.make(`attribute vec4 place, extra;
      void main() {
        vUv = uv; vSeed = place.w;
        float k = position.y, h = mix(extra.x, extra.y, k), low = 1.0 - k;
        vec3 at = vec3(place.x, h, place.z);
        at.xz += vec2(cos(extra.w), sin(extra.w)) * extra.z * (1.0 - k * k);
        at.y += extra.z > 0.0 ? 4.0 * low * low : 0.0;
        at.xz += vec2(sin(uTime * 0.6 + place.x), cos(uTime * 0.5 + place.z)) * (0.12 + 0.9 * uStorm) * low * low;
        vec3 way = normalize(vec3(at.x - cameraPosition.x, 0.0, at.z - cameraPosition.z) + 1e-4);
        at += vec3(-way.z, 0.0, way.x) * position.x * (0.4 + 0.5 * place.w);
        vN = -way; vP = at;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`, `void main() {
        // Bildet av lianen gjentas oppover. Skarpheten velges av høyden, ellers blir det en strek i skjøten.
        vec2 q = vec2(vUv.x, fract(vP.y * 0.62 + vSeed * 7.0));
        vec2 dx = vec2(dFdx(vUv.x), dFdx(vP.y) * 0.62) * vec2(0.25, 0.5), dy = vec2(dFdy(vUv.x), dFdy(vP.y) * 0.62) * vec2(0.25, 0.5);
        vec4 t = textureGrad(uLeaves, q * vec2(0.25, 0.5), dx, dy); ${EDGE}
        a *= step(0.0, vUv.y);
        vec3 c = t.rgb * mix(vec3(0.75, 0.9, 0.7), vec3(1.2, 1.1, 0.8), fract(vSeed * 5.0));
        c *= vLight; ${LEAFY} }`, { ...CUT, light: 'vLight = lit(vec3(1.0), vP, normalize(vN + vec3(uv.x - 0.5, 0.3, 0.0)), 0.8, 0.0, vec2(shadeAt(vP).x, 1.0), 0.9);' }), shape));
  }

  // Tegner skyggene på bakken én gang: løvet, stammene og mørket inntil røttene.
  shade() {
    const size = 1024;
    const k = size / WIDE;
    const at = (x, z) => [(x - MIDDLE + WIDE / 2) * k, (z - 35 + WIDE / 2) * k];
    const slope = [-SUN.x / SUN.y, -SUN.z / SUN.y]; // så langt går skyggen for hver meter opp
    const draw = (paint) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
      const pen = canvas.getContext('2d', { willReadFrequently: true });
      pen.fillStyle = '#fff';
      pen.fillRect(0, 0, size, size);
      paint(pen);
      return pen.getImageData(0, 0, size, size).data;
    };
    const roof = draw((pen) => {
      // Små løvklaser, med flekker av sol imellom.
      for (let i = 0; i < 2600; i++) {
        const [x, y] = [roll(i + 0.11) * size, roll(i + 0.37) * size];
        if (Math.sin(x * 0.021 + 1) * Math.sin(y * 0.017 + 2) + 0.9 * roll(i + 0.77) < 0.25) continue;
        pen.fillStyle = `rgba(0, 0, 0, ${0.35 + 0.4 * roll(i + 0.5)})`;
        for (let j = 0; j < 5; j++) {
          pen.beginPath();
          pen.ellipse(x + (roll(i + j * 2.3) - 0.5) * 26, y + (roll(i + j * 3.1) - 0.5) * 26, 3 + 7 * roll(i + j), 1.5 + 4 * roll(i + j * 1.3), roll(i + j * 1.7) * 3, 0, 7);
          pen.fill();
        }
      }
    });
    const stems = draw((pen) => {
      for (const r of this.roots) {
        if (!r.trunk) continue;
        const [x, z] = at(r.x, r.z);
        const g = pen.createLinearGradient(x, z, x + slope[0] * 22 * k, z + slope[1] * 22 * k);
        g.addColorStop(0, 'rgba(0,0,0,.95)');
        g.addColorStop(0.35, 'rgba(0,0,0,.7)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        pen.strokeStyle = g;
        pen.lineWidth = r.trunk * 2 * k;
        pen.beginPath();
        pen.moveTo(x, z);
        pen.lineTo(x + slope[0] * (r.trunk === STUMP.r ? STUMP.top : 22) * k, z + slope[1] * (r.trunk === STUMP.r ? STUMP.top : 22) * k);
        pen.stroke();
      }
    });
    const close = draw((pen) => {
      for (const r of this.roots) {
        const [x, z] = at(r.x, r.z);
        const g = pen.createRadialGradient(x, z, 0, x, z, r.r * k);
        g.addColorStop(0, `rgba(0,0,0,${r.soft ? 0.6 : 0.85})`);
        g.addColorStop(0.45, `rgba(0,0,0,${r.soft ? 0.35 : 0.5})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        pen.fillStyle = g;
        pen.fillRect(x - r.r * k, z - r.r * k, 2 * r.r * k, 2 * r.r * k);
      }
      const [x, z] = at(MIDDLE, LOG);
      pen.fillStyle = 'rgba(0,0,0,.3)';
      for (const w of [1.7, 1.3, 0.9]) pen.fillRect(x - 5.6 * k, z - (w / 2) * k, 11.2 * k, w * k);
    });
    const data = new Uint8Array(size * size * 4);
    for (let i = 0; i < data.length; i += 4) { data[i] = roof[i]; data[i + 1] = stems[i]; data[i + 2] = close[i]; data[i + 3] = 255; }
    const map = new THREE.DataTexture(data, size, size);
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    this.uniforms.uShade.value = map;
  }

  floor() {
    const n = 64;
    const g = new THREE.PlaneGeometry(WIDE, WIDE, n, n).rotateX(-Math.PI / 2).translate(MIDDLE, 0, 35);
    const at = g.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const [x, z] = [at.getX(i), at.getZ(i)];
      // Utenfor plassen stiger terrenget, så jungelen lukker seg rundt deg. Mot fossen er det flatt.
      const out = Math.max(ROOM.x * CELL - x, x - (ROOM.x + ROOM.w) * CELL, ROOM.y * CELL - z, z - (ROOM.y + ROOM.h) * CELL, 0);
      const open = THREE.MathUtils.smoothstep(Math.abs(x - MIDDLE), 5, 13);
      at.setY(i, this.bane.earthAt(x, z) + 0.16 * out * (z < ROOM.y * CELL ? open : 1));
    }
    g.computeVertexNormals();
    this.add(new THREE.Mesh(g, this.make('void main() { vN = normal; vUv = uv; vSeed = 0.0; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `uniform float uRich; void main() {
      vec2 w = vP.xz;
      vec2 turned = mat2(0.79, -0.61, 0.61, 0.79) * w;
      vec4 a = texture2D(uGround, w * 0.62), b = texture2D(uGround, turned * 0.41 + 0.31);
      float big = texture2D(uNoise, w * 0.05).r, mid = texture2D(uNoise, w * 0.27).g, fine = b.r * 1.6;
      // To utgaver av bunnen flettes i hverandre etter høyden, så mønsteret ikke gjentar seg.
      float k = smoothstep(-0.12, 0.12, a.a - b.a + 1.6 * (mid - 0.5));
      vec3 c = mix(b.rgb, a.rgb, k);
      float h = mix(b.a, a.a, k);
      vec3 tilt = vec3(0.0); float mossed = 0.0;
      float path = smoothstep(1.75, 0.55, abs(w.x - ${MIDDLE.toFixed(1)} - 1.4 * sin(w.y * 0.16)) + 1.3 * (mid - 0.5));
      // Stien er tråkket jord, med noen få blader som ligger igjen.
      float gray = dot(c, vec3(0.3, 0.6, 0.1));
      vec3 mud = vec3(0.24, 0.155, 0.09) * (0.35 + 0.65 * fine + 0.5 * mid);
      float keep = smoothstep(0.62, 0.8, h + 0.35 * (big - 0.4));
      c = mix(c, mix(mud, c, keep), path * 0.9);
      h = mix(h, mix(0.35 + 0.35 * fine, h, keep), path * 0.9);
      c = mix(c, vec3(0.1, 0.17, 0.02) * (0.4 + 1.4 * fine), (1.0 - path) * smoothstep(0.5, 0.62, big) * (1.0 - 0.8 * smoothstep(0.45, 0.7, h)) * 0.85);
      if (uRich > 0.0) {
        float away = distance(vP, cameraPosition), close = smoothstep(9.0, 2.0, away) * uRich;
        // Mosen ligger i puter: mørk mellom dem, lys og lodden på toppen.
        vec2 cell = w * 2.3 + 0.6 * (texture2D(uNoise, w * 0.31).rg - 0.5), at = fract(cell) - 0.5; vec2 id = floor(cell);
        float pad = 1.0 - smoothstep(0.1, 0.62, length(at + 0.25 * (fract(sin(vec2(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1)))) * 437.5) - 0.5)));
        float drift = sin(w.x * 0.55 + 1.3 * sin(w.y * 0.37)) * sin(w.y * 0.48 + 1.1 * sin(w.x * 0.41 + 2.0));
        float moss = (1.0 - path) * smoothstep(-0.35, 0.1, drift + 1.1 * (mid - 0.5) - 0.5 * (h - 0.5)) * uRich, fur = texture2D(uNoise, w * 3.1).b;
        c = mix(c, mix(vec3(0.03, 0.06, 0.006), vec3(0.2, 0.3, 0.03), pad * 0.5 + 0.6 * fur), moss * 0.95);
        h = mix(h, 0.35 + 0.4 * pad, moss); mossed = moss;
        // Småstein og humper i den tråkkede jorda.
        vec2 pc = w * 9.0, pi = floor(pc), pa = fract(pc) - 0.5; float luck = fract(sin(dot(pi, vec2(12.98, 78.23))) * 43758.5);
        float grit = step(0.8, luck) * path * smoothstep(0.34, 0.2, length(pa + 0.3 * (vec2(luck, fract(luck * 7.0)) - 0.5)) + 0.25 * fract(luck * 13.0)) * close;
        c = mix(c, vec3(0.2, 0.19, 0.17) * (0.6 + 0.8 * fract(luck * 31.0)), grit);
        // Ekte relieff: høyden måles litt til siden i stedet for å gjettes.
        float hx = texture2D(uGround, (w + vec2(0.02, 0.0)) * 0.62).a - a.a, hz = texture2D(uGround, (w + vec2(0.0, 0.02)) * 0.62).a - a.a;
        tilt = close * (1.0 - 0.8 * moss) * vec3(-hx, 0.0, -hz) * 2.2 + moss * close * 0.9 * pad * vec3(at.x, 0.0, at.y) + grit * vec3(pa.x, 0.0, pa.y) * 1.6;
        c *= mix(1.0, 0.45 + 0.95 * smoothstep(0.1, 0.75, h), 0.8 * uRich);
      }
      // Våt jord der stien ligger lavest. Der speiler lyset seg.
      vec3 n = normalize(vN + mix(0.5, 0.15, uRich) * vec3(a.a - 0.45, 0.0, b.a - 0.45) + tilt);
      float wet = path * smoothstep(0.5, 0.36, h) * smoothstep(0.4, 0.55, big);
      c *= 1.0 - 0.55 * wet; n = normalize(mix(n, vec3(0.0, 1.0, 0.0), wet * 0.9));
      vec3 s = texture2D(uShade, (w - vec2(${MIDDLE.toFixed(1)}, 35.0)) / ${WIDE.toFixed(1)} + 0.5).rgb;
      vec3 v = normalize(vP - cameraPosition);
      c = lit(mix(vec3(gray), c, mix(0.72, 1.0, mossed)) * (0.25 + 1.4 * gray), vP, n, 0.0, 0.04 + 0.4 * wet, s.xy, s.z * (0.6 + 0.4 * h));
      c += 0.45 * wet * pow(1.0 - max(-v.y, 0.0), 3.0) * mix(vec3(0.75, 0.62, 0.38), vec3(0.02, 0.05, 0.05) + vec3(0.05, 0.3, 0.2) * (uGlow * 0.3 + uBeam), uDusk) * s.y;
      ${DONE}
    }`)), -4); // først av alt, så pytten kan skjære hull i den
  }

  // Fossen i enden av stien, ned en mosegrodd fjellvegg.
  falls() {
    const g = new THREE.PlaneGeometry(1, 1, 44, 14);
    const at = g.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const [u, v] = [at.getX(i) + 0.5, at.getY(i) + 0.5];
      const a = (u - 0.5) * 2.4;
      const rough = 1.5 * (roll(Math.round(u * 44) + 0.3) - 0.5) + 1.1 * (roll(Math.round(u * 44) * 0.37 + Math.floor(v * 14 / 3)) - 0.5);
      const gap = Math.exp(-(((u - 0.5) * 44 / 3.4) ** 2)); // renna der vannet går
      at.setXYZ(i, MIDDLE + Math.sin(a) * 23, -1 + v * THREE.MathUtils.lerp(20 + 4 * Math.sin(u * 9) + 3 * roll(Math.round(u * 44)), 17.5, gap), FALLS + 19 - Math.cos(a) * 21 + rough * (1 - gap) - 1.4 * gap - 2.5 * v);
    }
    g.computeVertexNormals();
    this.add(new THREE.Mesh(g, this.make('void main() { vUv = uv; vN = normal; vP = position; vSeed = 0.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `void main() {
      vec2 q = vec2(vP.x + vP.z, vP.y);
      vec4 t = texture2D(uBark, q.yx * 0.09), f = texture2D(uBark, q * 0.21);
      vec3 rock = mix(vec3(0.16, 0.18, 0.17), vec3(0.36, 0.36, 0.31), t.a) * (0.4 + 0.9 * f.a);
      float moss = smoothstep(0.46, 0.6, texture2D(uNoise, q * 0.06).r + 0.25 * vN.y + 0.1);
      rock = mix(rock, texture2D(uGround, q * 0.2).rgb * vec3(0.55, 1.0, 0.4), moss);
      float wet = exp(-abs(vP.x - ${MIDDLE.toFixed(1)}) * 0.35); rock *= 1.0 - 0.45 * wet;
      vec3 n = normalize(vN + 0.7 * vec3(t.a - 0.5, f.a - 0.3, 0.0));
      vec3 c = lit(rock * 1.25, vP, n, 0.25, 0.25 * wet, vec2(0.75, 1.0), 0.9);
      gl_FragColor = vec4(haze(c), 1.0);
      #include <colorspace_fragment>
    }`, { fade: 0.72, side: THREE.DoubleSide })));
    const head = this.bane.stubs?.length ? this.bane.head : null; // i Gun Ape renner den ut av en steinmunn, se stoneHead() i banemerker.js
    if (head) this.add(new THREE.Mesh(head.stoneHead(MIDDLE, FALLS - 4.2), this.make('void main() { vUv = uv; vN = normal; vP = position; vSeed = 0.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `void main() {
      vec2 q = vec2(vP.x + vP.z * 0.7, vP.y); vec4 t = texture2D(uBark, q.yx * 0.09), f = texture2D(uBark, q * 0.21); float big = texture2D(uNoise, q * 0.06).r;
      vec3 rock = mix(vec3(0.3, 0.29, 0.23), vec3(0.6, 0.57, 0.45), t.a) * (0.55 + 0.7 * f.a);
      rock = mix(rock, texture2D(uGround, q * 0.2).rgb * vec3(0.55, 1.0, 0.4), smoothstep(0.52, 0.68, big + 0.42 * vN.y));
      float wet = exp(-abs(vP.x - ${MIDDLE.toFixed(1)}) * 0.5) * smoothstep(9.0, 5.0, vP.y); rock *= (1.0 - 0.5 * wet) * vUv.x * (0.72 + 0.6 * max(vN.y, -0.4));
      vec3 c = lit(rock * 1.3, vP, normalize(vN + 0.5 * vec3(t.a - 0.5, f.a - 0.3, 0.0)), 0.25, 0.25 * wet, vec2(0.75, 1.0), 0.9);
      c = mix(c, vec3(1.15, 0.66, 0.12) * (0.75 + 0.5 * f.a), smoothstep(1.0, 0.85, vUv.y));
      gl_FragColor = vec4(haze(c), 1.0);
      #include <colorspace_fragment>
    }`, { fade: 0.5, side: THREE.DoubleSide })));
    const water = this.make('void main() { vUv = uv; vN = normal; vP = (modelMatrix * vec4(position, 1.0)).xyz; vSeed = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `void main() {
      float fall = vP.y * 0.055 + uTime * 0.42 + 0.05 * vP.y * vP.y * 0.05;
      float a = texture2D(uNoise, vec2(vUv.x * 1.7, fall)).r, b = texture2D(uNoise, vec2(vUv.x * 4.3 + 0.3, fall * 1.7)).g, d = texture2D(uNoise, vec2(vUv.x * 9.0, fall * 0.8)).b;
      float side = 1.0 - pow(abs(vUv.x * 2.0 - 1.0), 2.5);
      float body = smoothstep(0.25, 0.75, 0.55 * a + 0.45 * b + 0.25 * side);
      float alpha = clamp(side * 1.6, 0.0, 1.0) * smoothstep(0.18, 0.55, body + 0.3 * d) * ${head ? `smoothstep(${head.SPOUT.toFixed(1)}, ${(head.SPOUT - 0.7).toFixed(1)}, vP.y + 0.5 * a)` : 'smoothstep(16.5, 15.6, vP.y + 0.8 * a)'};
      vec3 c = mix(vec3(0.24, 0.42, 0.42), vec3(1.25, 1.22, 1.08), body * (0.6 + 0.6 * d));
      c *= mix(vec3(1.0), vec3(0.05, 0.085, 0.1) + vec3(0.1, 0.4, 0.28) * (uGlow * 0.5 + 0.2 * uBeam), uDusk);
      gl_FragColor = vec4(haze(c), alpha);
      #include <colorspace_fragment>
    }`, { fade: 0.6, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const curtain = new THREE.PlaneGeometry(5.6, 17.4, 4, 10).translate(0, 7.8, 0);
    const c = curtain.attributes.position;
    for (let i = 0; i < c.count; i++) c.setZ(i, 1.9 * (1 - (c.getY(i) + 0.9) / 17.4) ** 2);
    const m = this.add(new THREE.Mesh(curtain, water), 1);
    m.position.set(MIDDLE, 0, FALLS - (head ? -1.3 : 3.6));
    // Bassenget under, og vanndampen som driver ut over stien.
    this.add(new THREE.Mesh(new THREE.CircleGeometry(6.5, 32).rotateX(-Math.PI / 2).scale(1.25, 1, 0.8).translate(MIDDLE, 0.14, FALLS + 2.2), this.make('void main() { vUv = uv; vN = vec3(0.0, 1.0, 0.0); vP = position; vSeed = 0.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `void main() {
      vec2 w = vP.xz; vec3 v = normalize(vP - cameraPosition);
      float a = texture2D(uNoise, w * 0.22 + uTime * vec2(0.0, 0.03)).r, b = texture2D(uNoise, w * 0.5 - uTime * vec2(0.02, 0.04)).g;
      float foam = smoothstep(4.5, 0.5, distance(w, vec2(${MIDDLE.toFixed(1)}, ${(FALLS - 1.6).toFixed(1)}))) * smoothstep(0.35, 0.6, a + 0.2 * b);
      float edge = smoothstep(1.0, 0.86, length(vUv * 2.0 - 1.0) + 0.16 * (a - 0.5));
      vec3 day = mix(vec3(0.05, 0.2, 0.17), vec3(0.75, 0.78, 0.6), pow(1.0 - max(-v.y, 0.0), 4.0) * (0.5 + 0.9 * (a - b) + 0.3)) + foam;
      vec3 c = mix(day, day * vec3(0.03, 0.06, 0.08) + vec3(0.02, 0.1, 0.07) * (uGlow + 0.5 * uBeam * (0.6 + 0.8 * a)), uDusk);
      gl_FragColor = vec4(haze(c), edge * 0.94);
      #include <colorspace_fragment>
    }`, { fade: 0.7, transparent: true, depthWrite: false })), 1);
    const puffs = Array.from({ length: 12 }, (_, i) => [MIDDLE + (roll(i + 0.2) - 0.5) * 11, 0.6 + 2.6 * roll(i + 0.5), FALLS - 1 + 5 * roll(i + 0.8), roll(i)]);
    this.add(instanced(new THREE.PlaneGeometry(1, 1), puffs, this.make(`attribute vec4 place;
      void main() {
        vUv = uv; vSeed = place.w; vN = vec3(0.0);
        vec3 c = place.xyz + vec3(0.8 * sin(uTime * 0.15 + place.w * 20.0), 0.3 * sin(uTime * 0.2 + place.x), 0.0);
        vec3 way = normalize(c - cameraPosition), right = normalize(cross(way, vec3(0.0, 1.0, 0.0)));
        vP = c + (right * position.x + vec3(0.0, position.y, 0.0)) * (6.0 + 5.0 * place.w);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
      }`, `void main() {
        float r = length(vUv * 2.0 - 1.0);
        float a = smoothstep(1.0, 0.1, r) * (0.25 + 0.9 * texture2D(uNoise, vUv * 0.5 + vSeed + uTime * 0.01).r) * 0.34;
        gl_FragColor = vec4(mix(vec3(0.72, 0.78, 0.68), vec3(0.02, 0.05, 0.05) + vec3(0.02, 0.08, 0.06) * uGlow, uDusk), a);
        #include <colorspace_fragment>
      }`, { fade: 0, transparent: true, depthWrite: false })), 2);
  }

  // Himmelen, lysstripene, pollenet og den fjerne jungelen bakerst.
  air() {
    this.add(new THREE.Mesh(new THREE.SphereGeometry(260, 32, 20).translate(MIDDLE, 0, 35), this.make('void main() { vUv = uv; vN = normal; vP = position; vSeed = 0.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `uniform float uRich; void main() {
      vec3 w = normalize(vP - cameraPosition);
      float up = max(w.y, 0.0), toSun = max(dot(w, SUN), 0.0);
      vec3 day = mix(vec3(0.6, 0.68, 0.52), vec3(0.16, 0.42, 0.62), smoothstep(0.05, 0.75, up)) + vec3(1.0, 0.62, 0.22) * (0.75 * pow(toSun, 6.0) + 1.6 * pow(toSun, 60.0));
      vec2 flat_ = w.xz / (0.35 + up); vec2 q = flat_ * 60.0; vec2 id = floor(q); float r = fract(sin(dot(id, vec2(12.98, 78.23))) * 43758.5);
      vec3 night = mix(vec3(0.02, 0.035, 0.05), vec3(0.004, 0.008, 0.02), smoothstep(0.0, 0.6, up)) + vec3(0.8, 0.9, 1.0) * step(0.96, r) * smoothstep(0.16, 0.0, length(fract(q) - 0.5)) * fract(r * 91.0) * smoothstep(0.1, 0.4, up);
      float puff = texture2D(uNoise, flat_ * 0.12 + uTime * 0.003).r + 0.35 * (texture2D(uNoise, flat_ * 0.41 + uTime * 0.004).g - 0.5);
      float cloud = smoothstep(0.45, 0.72, puff);
      day = mix(day, vec3(1.02, 0.86, 0.62) * (0.75 + 0.5 * smoothstep(0.8, 0.5, puff)), cloud * 0.75); night = mix(night, vec3(0.012, 0.02, 0.026) + vec3(0.03, 0.1, 0.075) * uGlow, cloud * 0.85);
      // To rekker med trekroner i det fjerne.
      float turn = atan(w.z, w.x) / 6.2832;
      float far = 0.36 + 0.2 * (texture2D(uNoise, vec2(turn * 5.0, 0.2)).r - 0.5) + 0.09 * (texture2D(uNoise, vec2(turn * 27.0, w.y * 1.5)).g - 0.5);
      float close = 0.25 + 0.3 * (texture2D(uNoise, vec2(turn * 8.0, 0.7)).b - 0.5) + 0.1 * (texture2D(uNoise, vec2(turn * 40.0, w.y * 3.0)).r - 0.5);
      vec3 mist = vec3(0.12, 0.25, 0.25) + vec3(0.5, 0.36, 0.1) * pow(toSun, 3.0);
      day = mix(day, mist * 1.5, smoothstep(0.012, -0.012, w.y - far));
      day = mix(day, mist * 0.95, smoothstep(0.012, -0.012, w.y - close));
      night = mix(night, vec3(0.012, 0.022, 0.03), smoothstep(0.012, -0.012, w.y - far));
      if (uRich > 0.0) { // ordentlig skog innover: tre rekker stammer med løv over, blekere jo lenger unna
        vec3 seen = mix(day, mist * 1.5, 0.75 * smoothstep(0.55, 0.2, w.y));
        for (int i = 0; i < 3; i++) {
          float k = float(i), many = 190.0 - 55.0 * k, q = turn * many + k * 0.37, id = floor(q), luck = fract(sin(id * 12.98 + k * 7.7) * 43758.5);
          float bend = 0.1 * sin(w.y * 7.0 + luck * 20.0), wide = 0.07 + 0.13 * luck * luck + 0.02 * k;
          float stem = smoothstep(wide + 0.03, wide, abs(fract(q) - 0.5 - 0.5 * (luck - 0.5) - bend)) * step(0.25, luck);
          float leaf = texture2D(uNoise, vec2(turn * (26.0 - 6.0 * k), w.y * (2.6 - 0.5 * k)) + k * 0.31).g, big = texture2D(uNoise, vec2(turn * (7.0 - k), w.y * 0.5 + k * 0.17)).r;
          float roof = smoothstep(0.06, -0.02, abs(w.y - 0.36 - 0.05 * k - 0.2 * (big - 0.5)) - 0.2 * (leaf + big * 0.7) + 0.03), bush = smoothstep(0.02, -0.02, w.y - 0.02 - 0.16 * leaf * big * 2.0);
          vec3 tone = mist * (1.5 - 0.36 * k) * (0.85 + 0.5 * leaf * max(roof, bush)) + vec3(0.5, 0.42, 0.1) * 0.35 * pow(toSun, 2.0) * leaf * roof;
          seen = mix(seen, tone, max(max(stem * smoothstep(0.6, 0.45, w.y), roof), bush) * (0.72 + 0.1 * k));
        }
        day = mix(day, seen, uRich);
      }
      vec3 c = mix(day, night, uDusk);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`, { fade: 0, side: THREE.BackSide, depthWrite: false })), 0.5); // etter alt det andre, så bare det som synes blir regnet ut
    const rays = [];
    for (let i = 0; i < 60 && rays.length < 15; i++) {
      const [x, z] = [MIDDLE + (roll(i + 0.4) - 0.5) * 17, 18 + 34 * roll(i + 0.8)];
      // Stripene går klar av stammene. Ellers blir det en hard strek der de møtes.
      if (this.bane.trunks.some((t) => !t.log && [0, 2, 4, 6, 9, 12].some((h) => Math.hypot(x + (SUN.x / SUN.y) * h - t.x, z + (SUN.z / SUN.y) * h - t.z) < t.r + 1.3))) continue;
      rays.push([x, 0, z, roll(i + 0.1)]);
    }
    this.add(instanced(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), rays, this.make(`attribute vec4 place;
      void main() {
        vUv = uv; vSeed = place.w; vN = vec3(0.0);
        vec3 sun = ${vec(SUN.toArray())};
        vec3 way = normalize(place.xyz - cameraPosition), side = normalize(cross(sun, way) + 1e-4);
        vec3 at = place.xyz + sun * position.y * 19.0 + side * position.x * (0.8 + 1.8 * place.w); vP = at;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`, `void main() {
        float x = abs(vUv.x - 0.5) * 2.0;
        float beam = pow(1.0 - x, 1.5) * smoothstep(0.25, 0.75, texture2D(uNoise, vec2(vUv.x * 0.9 + vSeed * 5.0, uTime * 0.012)).r) * (0.6 + 0.8 * texture2D(uNoise, vP.xy * 0.13 + uTime * 0.02).g) * smoothstep(0.7, 3.2, vP.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        gl_FragColor = vec4(vec3(1.0, 0.8, 0.42) * beam * (0.12 + 0.2 * vSeed) * (1.0 - uDusk) * smoothstep(1.5, 7.0, distance(vP, cameraPosition)), 1.0);
        #include <colorspace_fragment>
      }`, { fade: 0, ...GLOWING, side: THREE.DoubleSide })), 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 300 * 3 }, (_, i) => roll(i + 0.7) * 16), 3));
    this.add(new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { ...look.shared, ...this.uniforms }, ...GLOWING,
      vertexShader: `uniform float uTime, uDusk; varying vec3 vC;
        void main() {
          vec3 p = position + vec3(sin(uTime * 0.3 + position.z), 0.4 * sin(uTime * 0.23 + position.x * 3.0), cos(uTime * 0.26 + position.y));
          vec3 at = cameraPosition + mod(p - cameraPosition, 16.0) - 8.0; float d = distance(at, cameraPosition);
          float fly = step(0.72, fract(position.x * 5.3)); // noen er ildfluer
          float lit = 0.35 + 0.65 * pow(max(dot(normalize(at - cameraPosition), ${vec(SUN.toArray())}), 0.0), 2.0);
          vC = mix(vec3(1.0, 0.8, 0.45) * 0.55 * lit * (1.0 - uDusk), vec3(0.7, 1.0, 0.3) * (0.15 + 0.85 * uDusk) * pow(0.5 + 0.5 * sin(uTime * 1.3 + position.y * 9.0), 3.0), fly) * smoothstep(8.0, 5.0, d) * smoothstep(0.3, 1.0, d);
          gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0); gl_PointSize = min(14.0, (8.0 + 18.0 * fly) / d);
        }`,
      fragmentShader: `varying vec3 vC; void main() { gl_FragColor = vec4(vC * smoothstep(0.5, 0.0, distance(gl_PointCoord, vec2(0.5))), 1.0);\n#include <colorspace_fragment>\n}`,
    })), 3);
  }

  // Araer i flokk over stien og blå sommerfugler mellom bregnene. uFlee går til 1 når skipet kommer, og da flykter de.
  life() {
    // Kropp og hale langs z, og to vinger. uv.x er hvor langt ute på vingen, og uv.y er 0 på kroppen, 1 på vingene og 2 på halen.
    const tri = [];
    const uv = [];
    const face = (...p) => { for (const [x, y, z, a, b] of p) { tri.push(x, y, z); uv.push(a, b); } };
    for (const s of [-1, 1]) {
      face([0, 0, -0.28, 0, 0], [s * 0.07, 0, 0, 0.2, 0], [0, 0.07, 0.02, 0, 0]);
      face([0, 0.07, 0.02, 0, 0], [s * 0.07, 0, 0, 0.2, 0], [0, 0, 0.3, 0, 0]);
      face([0, -0.07, 0, 0, 0], [s * 0.07, 0, 0, 0.2, 0], [0, 0, -0.28, 0, 0]);
      face([0, 0, 0.2, 0, 2], [s * 0.05, 0, 0.3, 0.2, 2], [0, 0, 0.95, 1, 2]);
      face([0, 0.02, -0.16, 0, 1], [s * 0.42, 0.02, -0.2, 0.5, 1], [0, 0.02, 0.16, 0, 1]);
      face([s * 0.42, 0.02, -0.2, 0.5, 1], [s * 0.4, 0.02, 0.18, 0.5, 1], [0, 0.02, 0.16, 0, 1]);
      face([s * 0.42, 0.02, -0.2, 0.5, 1], [s * 0.95, 0.02, 0.1, 1, 1], [s * 0.4, 0.02, 0.18, 0.5, 1]);
    }
    const base = new THREE.BufferGeometry();
    base.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
    base.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const places = [];
    const extra = [];
    for (let i = 0; i < 9; i++) { places.push([MIDDLE + 5 * (roll(i) - 0.5), 8.5 + 4 * roll(i + 0.3), 27 + 7 * roll(i + 0.6), roll(i + 0.8)]); extra.push([0.75, 0, 11, 0]); }
    for (let i = 0; i < 16; i++) { const z = 24 + 26 * roll(i + 0.35); places.push([MIDDLE + winding(z) + (roll(i + 0.15) - 0.5) * 6, 0.75 + 0.8 * roll(i + 0.55), z, roll(i + 0.9)]); extra.push([0.11, 1, 1.3, 0]); }
    this.add(instanced(base, places, this.make(`attribute vec4 place, extra; uniform float uFlee;
      vec3 way(float t) {
        if (extra.y > 0.5) return vec3(sin(t * 0.7 + place.w * 40.0) + 0.4 * sin(t * 1.9), 0.25 * sin(t * 2.3 + place.w * 9.0), cos(t * 0.5 + place.w * 30.0) + 0.4 * cos(t * 2.1)) * extra.z;
        float a = t * 0.34 + place.w * 0.5;
        return vec3(cos(a) * extra.z, 1.2 * sin(a * 2.0), sin(a) * extra.z * 1.25);
      }
      void main() {
        vUv = uv; vSeed = extra.y + 0.999 * place.w * (1.0 - extra.y) * 0.5;
        float t = uTime + place.w * 3.0;
        vec3 c = place.xyz + way(t), f = normalize(way(t + 0.08) - way(t));
        vec3 off = vec3(sin(place.w * 50.0), 0.55, 1.1) ;
        c += off * uFlee * uFlee * 45.0; f = normalize(mix(f, normalize(off), min(uFlee * 3.0, 1.0)));
        vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), -f)), u = cross(-f, r);
        float beat = extra.y > 0.5 ? 9.0 + 5.0 * place.w : 6.0 + 9.0 * uFlee;
        float flap = extra.y > 0.5 ? 0.15 + 1.1 * (0.5 + 0.5 * sin(uTime * beat + place.w * 9.0)) : 0.65 * sin(uTime * beat + place.w * 20.0) * (0.35 + 0.65 * smoothstep(-0.2, 0.5, sin(uTime * 0.8 + place.w * 9.0) + uFlee * 2.0));
        vec3 p = position * (extra.y > 0.5 ? smoothstep(0.45, 1.1, distance(c, cameraPosition)) : 1.0); float on = step(0.5, uv.y) * step(uv.y, 1.5); // sommerfuglene flyr aldri opp i øynene
        if (extra.y > 0.5) { p.z *= on > 0.5 ? 2.6 : 0.7; if (uv.y > 1.5) p *= 0.0; }
        p.y += on * abs(p.x) * sin(flap) * (1.0 + 0.5 * uv.x); p.x *= mix(1.0, cos(flap), on);
        vP = c + (r * p.x + u * p.y - f * p.z) * extra.x;
        vN = normalize(u + r * sign(position.x) * -sin(flap) * on);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
      }`, `void main() {
        vec3 c;
        if (vSeed > 0.9) {
          c = mix(vec3(0.03, 0.32, 0.95), vec3(0.005, 0.01, 0.03), smoothstep(0.5, 0.85, vUv.x));
          if (vUv.y < 0.5) c = vec3(0.01);
        } else {
          c = vec3(0.7, 0.03, 0.02);
          if (vUv.y > 0.5 && vUv.y < 1.5) c = mix(c, mix(vec3(0.85, 0.55, 0.03), vec3(0.02, 0.12, 0.6), smoothstep(0.45, 0.6, vUv.x)), smoothstep(0.2, 0.32, vUv.x));
          if (vUv.y > 1.5) c = mix(c, vec3(0.03, 0.1, 0.55), smoothstep(0.4, 1.0, vUv.x));
        }
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        c = lit(c, vP, n, 0.6, 0.15, vec2(0.85, 1.0), 1.0); ${DONE} }`, { side: THREE.DoubleSide }), extra));
  }

  // Stokken over stien.
  log() {
    const { log: lies } = this.bane;
    if (!lies) return;
    const near = Boolean(this.bane.range); // der man står rett bak den og kaster, har den greinstubber og puter av mose
    let g = new THREE.CylinderGeometry(0.32, 0.36, 11, near ? 22 : 20, near ? 26 : 14).rotateZ(Math.PI / 2);
    const at = g.attributes.position;
    for (let i = 0; i < at.count; i++) { // litt bulkete, og ikke helt rund
      const a = Math.atan2(at.getY(i), at.getZ(i));
      const k = 1 + 0.07 * Math.sin(a * 3 + at.getX(i) * 0.9) + 0.05 * Math.sin(a * 2 - at.getX(i) * 1.7);
      at.setY(i, at.getY(i) * k);
      at.setZ(i, at.getZ(i) * k);
    }
    g.computeVertexNormals();
    const mossy = (part, much) => part.setAttribute('moss', new THREE.Float32BufferAttribute(new Float32Array(part.attributes.position.count).fill(much), 1));
    if (near) {
      const parts = [mossy(g, 0)];
      for (const [x, turn, long] of [[-3.1, 0.5, 0.34], [-0.9, -0.7, 0.24], [1.7, 0.75, 0.3], [3.9, -0.4, 0.36]]) parts.push(mossy(new THREE.CylinderGeometry(0.055, 0.1, long, 10, 3).translate(0, 0.27 + long / 2, 0).rotateZ(-0.35 * Math.sign(turn)).rotateX(turn).translate(x, 0, 0), 0));
      for (let i = 0; i < 22; i++) {
        const cushion = new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2);
        const p = cushion.attributes.position;
        for (let k = 0; k < p.count; k++) { const s = 1 + 0.16 * Math.sin(p.getX(k) * 5 + i) * Math.cos(p.getZ(k) * 6 + i * 2); p.setXYZ(k, p.getX(k) * s, p.getY(k) * s, p.getZ(k) * s); }
        cushion.scale(0.14 + 0.24 * roll(i + 0.3), 0.045 + 0.05 * roll(i + 0.7), 0.1 + 0.1 * roll(i + 1.1)).translate(0, 0.3, 0).rotateX((roll(i + 2.2) - 0.4) * 1.5).translate(-5 + 10 * ((i * 0.618) % 1), 0, 0);
        cushion.computeVertexNormals();
        parts.push(mossy(cushion, 1));
      }
      g = mergeGeometries(parts);
    } else mossy(g, 0);
    const m = this.add(new THREE.Mesh(g, this.make('attribute float moss; void main() { vSeed = moss; vec4 w = modelMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * normal; vP = w.xyz; vUv = vec2(atan(position.y, -position.z) * 0.32 + 0.5, position.x / 1.7); gl_Position = projectionMatrix * viewMatrix * w; }', `void main() {
      ${this.barkCode.replace('texture2D(uNoise, vec2(vUv.x * 0.21, vP.y * 0.13)).a', this.bane.range ? '0.42 * vN.y - 0.2 + vSeed * 0.5 + 0.75 * texture2D(uNoise, vec2(vP.x * 0.31, vUv.x * 0.7)).a' : '0.3 * vN.y + texture2D(uNoise, vP.xz * 0.23).a')}
      ${this.bane.range ? 'c *= mix(vec3(2.1, 1.75, 1.5), vec3(1.15), moss);' : ''}
      vec3 s = shadeAt(vP);
      c = lit(c, vP, n, 0.0, 0.06, s.xy, smoothstep(-0.05, 0.3, vP.y) * 0.75 + 0.25); ${DONE} }`)));
    m.position.set(lies.x ?? MIDDLE, lies.y, lies.z);
    m.rotation.y = -lies.lean;
    m.scale.set(1, lies.thick, lies.thick);
  }
}

// Gir stedene, materialet og størrelsene i den rekkefølgen instanced vil ha dem.
function swap([places, sizes], material) { return [places, material, sizes]; }
