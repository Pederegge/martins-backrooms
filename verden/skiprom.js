// Rommene om bord i introen: rommet med det store vinduet, og operasjonsrommet.
// Formene er fra verktoy/skiprom.py og verktoy/ombord.py. Alt fra samme fil slås sammen, så hvert rom er fire tegnekall.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import * as look from './flater.js';
import { LIT, baked, loadBaked } from './metall.js';

const FILES = ['skiprom', 'ombord2'];

// Hentes når ufoen kommer, så alt er klart når du kommer om bord.
export const loadRooms = (renderer) => Promise.all(FILES.map((name) => loadBaked(name, renderer, true)));

// places er [navn, x, y, z, vridning, størrelse]. lights er GLSL, se baked i metall.js. uCab er rommet, og uDim hvor mye de små lampene lyser.
function furnish(files, places, uniforms, lights) {
  const root = new THREE.Group();
  for (const { parts, maps, text } of files) {
    const [solid, words] = [[], []];
    for (const [name, x, y, z, turn = 0, size = 1] of places) for (const [list, key] of [[solid, name], [words, `${name}-skilt`]]) {
      if (!parts[key]) continue;
      const g = parts[key].geometry.clone();
      for (const extra of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(extra)) g.deleteAttribute(extra);
      if (!g.attributes.normal) g.computeVertexNormals();
      // Retningen på flatene ligger i bildet og følger ikke med når formen vris. Derfor sier turned hvor mye den er vridd.
      g.setAttribute('turned', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2).map((_, i) => (i % 2 ? Math.sin(turn) : Math.cos(turn))), 2));
      list.push(g.scale(size, size, size).rotateY(turn).translate(x, y, z));
    }
    if (solid.length) root.add(new THREE.Mesh(mergeGeometries(solid), turnable(baked(maps, uniforms, lights, { frame: true, glow: 'c += paint * data.r * 1.7 * uDim;' }))));
    if (words.length) root.add(new THREE.Mesh(mergeGeometries(words), print(text, uniforms, lights)));
  }
  for (const mesh of root.children) mesh.frustumCulled = false;
  return root;
}

function turnable(material) {
  material.vertexShader = material.vertexShader.replace('void main() {', 'attribute vec2 turned; void main() {')
    .replace('vTurn = mat3(m);', 'vTurn = mat3(m) * mat3(turned.x, 0.0, -turned.y, 0.0, 1.0, 0.0, turned.y, 0.0, turned.x);');
  return material;
}

const print = (text, uniforms, lights) => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uSigns: { value: text }, ...uniforms }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  vertexShader: 'uniform mat4 uCab; varying vec2 vUv; varying vec3 vP, vV, vN; void main() { vUv = uv; mat4 m = uCab * modelMatrix; vP = (m * vec4(position, 1.0)).xyz; vN = mat3(m) * normal; vV = (uCab * vec4(cameraPosition, 1.0)).xyz - vP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D uSigns; varying vec2 vUv; varying vec3 vP, vV, vN;
    ${look.FINISH}
    ${LIT}
    ${lights}
    void main() {
      vec4 c = texture2D(uSigns, vUv);
      gl_FragColor = vec4(finish(light(vP, normalize(vN), normalize(vV), c.rgb, vec3(0.03), 0.7)), c.a * 0.9);
      #include <colorspace_fragment>
    }`,
});

// Mørket bak veggene, så du ikke ser stjernene gjennom sprekkene.
function shell(x, low, high, front, back) {
  const wall = (w, h, turn, at) => new THREE.PlaneGeometry(w, h).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn))).translate(...at);
  const [deep, mid, tall] = [back - front, (front + back) / 2, high - low];
  const mesh = new THREE.Mesh(mergeGeometries([
    wall(deep, tall, [0, Math.PI / 2, 0], [-x, (low + high) / 2, mid]), wall(deep, tall, [0, -Math.PI / 2, 0], [x, (low + high) / 2, mid]),
    wall(2 * x, deep, [Math.PI / 2, 0, 0], [0, high, mid]), wall(2 * x, deep, [-Math.PI / 2, 0, 0], [0, low, mid]), wall(2 * x, tall, [0, Math.PI, 0], [0, (low + high) / 2, back]),
  ]), new THREE.MeshBasicMaterial({ color: '#020303' }));
  mesh.frustumCulled = false;
  return mesh;
}

const [LEFT, RIGHT] = [Math.PI / 2, -Math.PI / 2];
const rows = (n, first, step) => Array.from({ length: n }, (_, i) => first + i * step);

// --- Rommet med vinduet. Origo er øynene dine, og vinduet er rett fram ---

const DECK = -1.5;
const BAY = [
  ['port', 0, 0.12, -2.6],
  ...rows(5, -1.85, 1.5).flatMap((z, i) => [['dekk', 0, DECK, z], [i % 2 ? 'skott-b' : 'skott-a', -2.72, DECK, z, LEFT], [i % 2 ? 'skott-a' : 'skott-b', 2.72, DECK, z, RIGHT]]),
  ...rows(4, -1.5, 2).flatMap((z, i) => [-2, 0, 2].map((x) => [(i + x / 2) % 2 ? 'tak-a' : 'tak-b', x, 1.78, z])),
  ['konsoll', -2.4, DECK, 0.4, LEFT], ['skap', 2.45, DECK, 1.9, RIGHT], ['skap', 2.45, DECK, 2.7, RIGHT], ['flasker', -2.4, DECK, 2.7, LEFT], ['arm', 1.3, 1.78, 1.7, 0.6],
];
// Lyset kommer inn gjennom vinduet, fra de lange stripene i veggene og opp gjennom risten.
const BAYLIGHT = /* glsl */`
  uniform vec3 uOut; uniform float uDim;
  vec3 light(vec3 at, vec3 n, vec3 v, vec3 base, vec3 f0, float rough) {
    vec3 cold = vec3(0.42, 0.8, 0.76) * uDim;
    vec3 c = base * (0.035 + 0.05 * uDim * (0.6 + 0.4 * n.y)) * vec3(0.8, 1.0, 1.05);
    c += spill(vec3(0.0, 0.5, -2.95) - at, uOut * 3.2, 0.16, n, v, base, f0, rough);
    c += spill(vec3(0.9 * sign(at.x), 1.5, clamp(at.z, -2.0, 3.0) + 0.5) - at, cold * 0.75, 0.5, n, v, base, f0, rough);
    c += spill(vec3(0.0, -1.62, clamp(at.z, -1.9, 4.0)) - at, cold * 0.5, 0.7, n, v, base, f0, rough);
    // Det blanke speiler vinduet når det peker dit.
    vec3 r = reflect(-v, n);
    float hit = smoothstep(2.4, 0.9, length(at.xy + r.xy * max(-2.6 - at.z, 0.0) / min(r.z, -0.05))) * step(r.z, -0.05);
    c += f0 * (1.0 - 0.8 * rough) * (uOut * hit * 1.6 + cold * 0.12);
    return c * mix(1.0, 0.12, smoothstep(1.5, 5.0, at.z)); // innover i skipet blir det mørkt
  }`;

export class Bay {
  constructor(room, renderer) {
    this.uniforms = { uCab: { value: new THREE.Matrix4() }, uOut: { value: new THREE.Vector3() }, uDim: { value: 1 } };
    this.room = room;
    room.add(shell(3.05, -1.75, 2.35, -2.62, 5.9));
    loadRooms(renderer).then((files) => { if (!this.over) room.add(furnish(files, BAY, this.uniforms, BAYLIGHT)); }).catch(() => {}).finally(() => { this.ready = true; });
  }

  // out er lyset fra det som er utenfor: r, g og b. dim er strømmen om bord.
  update(out, dim) {
    this.room.updateWorldMatrix(true, false);
    this.uniforms.uCab.value.copy(this.room.matrixWorld).invert();
    this.uniforms.uOut.value.set(...out);
    this.uniforms.uDim.value = dim;
  }
}

// --- Operasjonsrommet. Origo er øynene dine, og du ser rett på det matte glasset ---

const FLOOR = -1.9;
const THEATRE = [
  ...rows(4, -2.75, 1.8).flatMap((z, i) => [['skott-b', -3.3, FLOOR, z, LEFT, 1.2], [i % 2 ? 'skott-b' : 'skott-a', 3.3, FLOOR, z, RIGHT, 1.2]]),
  ...rows(4, -2.6, 1.8).map((z) => ['dekk', 0, FLOOR, z, 0, 1.2]),
  ...rows(4, -2.7, 2).flatMap((z, i) => [-2, 0, 2].map((x) => [(i + x / 2) % 2 ? 'tak-a' : 'tak-b', x, 2.55, z])),
  ['skap', -2.9, FLOOR, -2.6, LEFT], ['skap', -2.9, FLOOR, -1.8, LEFT], ['konsoll', 2.75, FLOOR, -2.5, RIGHT], ['flasker', 2.85, FLOOR, -1.1, RIGHT], ['flasker', -2.85, FLOOR, -0.5, LEFT],
];
const THEATRELIGHT = /* glsl */`
  uniform float uLamp, uBack, uHot, uDim; uniform vec3 uSpot;
  vec3 light(vec3 at, vec3 n, vec3 v, vec3 base, vec3 f0, float rough) {
    vec3 warm = vec3(1.0, 0.95, 0.82) * uLamp, cold = vec3(0.25, 0.9, 0.72) * uBack;
    vec3 c = base * (0.006 + warm * 0.018 * (0.7 - 0.5 * n.y) + cold * 0.02);
    c += spill(vec3(0.0, -0.45, -0.9) - at, warm * 0.5, 0.35, n, v, base, f0, rough);    // det som spretter i benken
    c += spill(vec3(0.0, 0.5, -3.3) - at, cold * 0.55, 0.22, n, v, base, f0, rough);
    c += spill(uSpot - at, vec3(1.0, 0.1, 0.04) * uHot * 0.5, 2.0, n, v, base, f0, rough);
    return c;
  }`;

// Setter inn veggene, taket og det som står langs veggene. uniforms er de operasjonen har fra før.
export function theatreRoom(root, renderer, uniforms, alive) {
  const own = { uCab: uniforms.uRoom, uLamp: uniforms.uLamp, uBack: uniforms.uBack, uHot: uniforms.uHot, uSpot: uniforms.uSpot, uDim: { value: 0.55 } };
  loadRooms(renderer).then((files) => { if (alive()) root.add(furnish(files, THEATRE, own, THEATRELIGHT)); }).catch(() => {});
}
