// Det du bare aner langt ute i havet: en druknet by med søyler, porter og kjempestore apehoder, store dyr som glir forbi,
// og blikk som åpner seg i mørket og lukker seg når du kommer nær. Du kommer aldri dit ut. Tre tegnekall.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { CELL, SEA, SIZE } from './bane.js';
import * as look from './flater.js';
import { rollC as roll } from './smaatt.js';

const MID = (SIZE * CELL) / 2;
const SONG = [24, 46]; // sekunder mellom hver gang noe stort synger langt der ute
const GAZE = 15;       // så mange par øyne

// Fargen på noe langt unna: nesten svart, med litt lys på det som vender opp. Helt i det fjerne er det vann igjen.
const SHADOW = /* glsl */`
  vec3 shadow(vec3 p, vec3 n, float from, float to, float pale) {
    vec3 way = p - cameraPosition; float d = length(way); way /= d;
    float top = max(n.y, 0.0), edge = pow(1.0 - abs(dot(n, way)), 3.0);
    vec3 water = waterAt(way);
    vec3 c = water * mix(pale, 1.0, smoothstep(from, to, d));
    return c + (water * 0.5 + vec3(0.004, 0.030, 0.036) * uDeep) * (0.8 * top * top + 0.9 * edge * (0.25 + top)) * smoothstep(to, from * 0.6, d);
  }`;

// Slår sammen punkter som ligger i samme terning, så en tung form blir lett nok til å stå langt unna.
function coarse(shape, size) {
  const { position } = shape.attributes;
  const [spots, seen, index] = [[], new Map(), []];
  const own = Array.from({ length: position.count }, (_, i) => {
    const p = [position.getX(i), position.getY(i), position.getZ(i)];
    const key = p.map((v) => Math.round(v / size)).join();
    if (!seen.has(key)) { seen.set(key, seen.size); spots.push([0, 0, 0, 0]); }
    const n = seen.get(key);
    p.forEach((v, k) => { spots[n][k] += v; });
    spots[n][3]++;
    return n;
  });
  const at = (i) => own[shape.index ? shape.index.getX(i) : i];
  for (let i = 0; i < (shape.index?.count ?? position.count); i += 3) {
    const [p, q, r] = [at(i), at(i + 1), at(i + 2)];
    if (p !== q && q !== r && p !== r) index.push(p, q, r);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(spots.flatMap(([x, y, z, n]) => [x / n, y / n, z / n]), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const plain = (g) => { const out = g.index ? g : g.clone(); for (const name of Object.keys(out.attributes)) if (!['position', 'normal'].includes(name)) out.deleteAttribute(name); return out; };

// En brukket søyle med fot. tall er høyden, og broken sier om toppen er borte.
function column(tall, wide, seed, broken) {
  const shaft = new THREE.CylinderGeometry(wide * 0.82, wide, tall, 10, 5).translate(0, tall / 2, 0);
  const { position } = shaft.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    if (broken && y > tall * 0.98) position.setY(i, y - wide * (1.1 + 1.1 * Math.sin(Math.atan2(z, x) + seed * 9) + 0.7 * Math.sin(Math.atan2(z, x) * 3 + seed * 5) * Math.hypot(x, z) / wide)); // bruddet er skrått og ujevnt
  }
  const parts = [shaft, new THREE.BoxGeometry(wide * 2.7, wide * 0.7, wide * 2.7).translate(0, wide * 0.35, 0)];
  if (!broken) parts.push(new THREE.BoxGeometry(wide * 2.6, wide * 0.6, wide * 2.6).translate(0, tall, 0));
  return mergeGeometries(parts.map(plain));
}

function city(bane, shapes) {
  const bed = (x, z) => -SEA - bane.abyss.extra(x, z);
  const { side } = bane.sleeper;
  const out = [];
  const heads = [[MID + side * 45, 2, 3.3, 3, 0.1], [MID - side * 40, 60, 2.7, 13, -0.12]];
  const set = (g, x, z, { lean = [0, 0], turn = 0, sunk = 0.6 } = {}) => {
    out.push(g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, bed(x, z) - sunk, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(lean[0], turn, lean[1], 'YXZ')), new THREE.Vector3(1, 1, 1))));
    // Hvor høyt over bunnen hvert punkt er. Nederst er alt borte i slammet, ellers ser det ut til å sveve.
    const { position } = g.attributes;
    g.setAttribute('foot', new THREE.Float32BufferAttribute(Array.from({ length: position.count }, (_, i) => position.getY(i) - bed(x, z)), 1));
  };
  // Søylene står i rekker ut fra kanten, som gater som forsvinner i mørket.
  for (let i = 0; i < 13; i++) {
    const turn = (i / 13) * Math.PI * 2 + 0.3 * roll(i + 0.2);
    for (let k = 0; k < 3; k++) {
      const s = i * 3 + k;
      const far = 37 + 9 * k + 4 * roll(s + 0.7);
      const [x, z] = [MID + Math.cos(turn) * far, MID + Math.sin(turn) * far];
      if (z < -6 && Math.abs(x - (bane.sleeper.x + 0.5) * CELL) < 24) continue; // der ligger blekkspruten
      if (heads.some(([hx, hz]) => Math.abs(Math.sin(turn - Math.atan2(hz - MID, hx - MID))) < 0.36 && Math.cos(turn - Math.atan2(hz - MID, hx - MID)) > 0)) continue; // hodene skal synes
      const deep = -bed(x, z);
      const tall = Math.min(deep - 2, (0.55 + 0.5 * roll(s + 0.31)) * (deep + 4));
      const fallen = roll(s + 0.9) < 0.16;
      set(column(tall, 1.4 + 1.1 * roll(s + 0.5), s, roll(s + 0.13) < 0.6), x, z, { lean: fallen ? [0.9, 0.3] : [0.16 * (roll(s + 0.4) - 0.5), 0.2 * (roll(s + 0.6) - 0.5)], turn: roll(s) * 6 });
    }
  }
  // To porter og to hoder. Det største hodet står på den siden av bunnen der blekkspruten ikke ligger, og ser på deg.
  const head = coarse(plain(shapes.hode.clone()), 0.62), port = coarse(plain(shapes.port.clone()), 0.5);
  const face = (x, z) => Math.atan2(MID - x, MID - z);
  for (const [x, z, size, sunk, lean] of heads) set(head.clone().scale(size, size, size), x, z, { turn: face(x, z), sunk, lean: [0.05, lean] });
  for (const [x, z, size] of [[MID - side * 46, 24, 2.6], [MID + side * 42, 44, 1.6]]) set(port.clone().scale(size, size, size), x, z, { turn: face(x, z) + 0.4, sunk: 1 });
  const mesh = new THREE.Mesh(mergeGeometries(out), new THREE.ShaderMaterial({
    uniforms: look.shared,
    vertexShader: 'attribute float foot; varying vec3 vWorld, vN; varying float vFoot; void main() { vWorld = position; vN = normal; vFoot = foot; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      varying vec3 vWorld, vN; varying float vFoot; uniform sampler2D uNoise;
      ${look.FINISH}
      ${SHADOW}
      void main() {
        vec3 n = normalize(vN + 0.8 * (vec3(texture2D(uNoise, vWorld.xy * 0.09 + vWorld.z * 0.05).r, texture2D(uNoise, vWorld.zx * 0.08).g, texture2D(uNoise, vWorld.zy * 0.09).r) - 0.5));
        float mud = smoothstep(9.0, 0.5, vFoot + 3.0 * (texture2D(uNoise, vWorld.xz * 0.03 + uTime * 0.004).r - 0.5));
        vec3 c = mix(shadow(vWorld, n, 34.0, 88.0, 0.10), waterAt(normalize(vWorld - cameraPosition)), mud);
        gl_FragColor = vec4(finish(c), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.name = 'druknet by';
  mesh.eyes = heads.map(([x, z, size, sunk]) => {
    const [turn, y] = [face(x, z), bed(x, z) - sunk + 5.46 * size];
    return [-1.16, 1.16].map((w) => new THREE.Vector3(x + (Math.cos(turn) * w + Math.sin(turn) * 3.4) * size, y, z + (-Math.sin(turn) * w + Math.cos(turn) * 3.4) * size));
  });
  return mesh;
}

// De store dyrene. Hver går i sin egen, svære ring. Kroppen peker mot +z, og alt er regnet for hvert punkt i skyggeleggeren.
function whale() {
  const body = new THREE.SphereGeometry(1, 14, 22).rotateX(Math.PI / 2);
  const { position } = body.attributes;
  for (let i = 0; i < position.count; i++) { // tykk foran og smal bak
    const z = position.getZ(i), thin = z < 0 ? 1 - 0.72 * (-z) ** 1.3 : 1 - 0.12 * z;
    position.setXYZ(i, position.getX(i) * 0.24 * thin, position.getY(i) * 0.22 * thin, z);
  }
  const wing = (points) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g; };
  const parts = [plain(body)];
  for (const s of [-1, 1]) {
    parts.push(wing([[0.16 * s, -0.08, 0.42], [0.62 * s, -0.2, 0.12], [0.58 * s, -0.2, 0.0], [0.17 * s, -0.08, 0.2]]));
    parts.push(wing([[0, 0.02, -0.9], [0.34 * s, 0.04, -1.16], [0.3 * s, 0.04, -1.24], [0, 0.02, -1.08]]));
  }
  return mergeGeometries(parts);
}

function ray() {
  const g = new THREE.PlaneGeometry(2, 1, 10, 4).rotateX(-Math.PI / 2);
  const { position } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    const w = Math.abs(x);
    position.setXYZ(i, x, 0.10 * (1 - w) * (1 - Math.abs(z) * 1.6), z * (1 - w) ** 0.8 - 0.25 * w * w);
  }
  const tail = new THREE.BufferGeometry();
  tail.setAttribute('position', new THREE.Float32BufferAttribute([-0.03, 0, -0.45, 0.03, 0, -0.45, 0, 0, -1.7], 3));
  tail.setIndex([0, 1, 2]);
  g.computeVertexNormals();
  tail.computeVertexNormals();
  return mergeGeometries([plain(g), plain(tail)]);
}

function giants() {
  // Ringen: midten i x og z, radius og høyde. Gangen: fart i radianer, hvor i ringen den begynner, størrelse, og 1 for rokke.
  const all = [
    { ring: [MID, MID, 47, -11], go: [0.045, 0.4, 13, 0] }, { ring: [MID, 26, 56, -21], go: [-0.032, 2.6, 18, 0] }, { ring: [MID + 6, 20, 41, -30], go: [0.05, 4.4, 9, 0] },
    ...Array.from({ length: 6 }, (_, i) => ({ ring: [MID + 4 * Math.sin(i * 2.2), MID - 4 + 5 * Math.cos(i * 1.7), 17 + 2.2 * i, -4.5 - 1.6 * (i % 4)], go: [i % 3 ? 0.06 : 0.055, i < 4 ? 0.13 * i : 3 + 0.2 * i, 1.3 + 0.5 * roll(i + 0.4), 1] })),
  ];
  const shapes = [whale(), ray()];
  const g = mergeGeometries(all.map(({ ring, go }) => {
    const shape = shapes[go[3]].clone();
    const fill = (four) => new THREE.Float32BufferAttribute(new Float32Array(shape.attributes.position.count * 4).map((_, i) => four[i % 4]), 4);
    shape.setAttribute('ring', fill(ring));
    shape.setAttribute('go', fill(go));
    return shape;
  }));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: look.shared, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 ring, go; uniform float uTime; varying vec3 vWorld, vN; varying float vRay;
      void main() {
        float turn = go.y * 1.0 + uTime * go.x, way = sign(go.x), beat = uTime * (go.w > 0.5 ? 1.5 : 0.55) + go.y * 7.0;
        vec3 p = position; vRay = go.w;
        // Rokkene slår med vingene, og de store bølger rolig opp og ned med halen.
        p.y += go.w > 0.5 ? 0.42 * p.x * p.x * sin(beat - abs(p.x) * 1.1) : 0.11 * (0.4 - p.z) * (0.4 - p.z) * sin(beat + p.z * 1.8);
        vec3 ahead = vec3(-sin(turn) * way, 0.10 * cos(uTime * 0.11 + go.y), cos(turn) * way), side = normalize(cross(vec3(0.0, 1.0, 0.0), ahead)), up = cross(ahead, side);
        float lean = 0.22 * way; vec3 s2 = side * cos(lean) + up * sin(lean); up = up * cos(lean) - side * sin(lean);
        vec3 at = vec3(ring.x + cos(turn) * ring.z, ring.w + 1.8 * sin(uTime * 0.11 + go.y), ring.y + sin(turn) * ring.z);
        vWorld = at + (s2 * p.x + up * p.y + ahead * p.z) * go.z;
        vN = s2 * normal.x + up * normal.y + ahead * normal.z;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vWorld, vN; varying float vRay;
      ${look.FINISH}
      ${SHADOW}
      void main() {
        vec3 n = normalize(vN); if (dot(n, cameraPosition - vWorld) < 0.0) n = -n;
        gl_FragColor = vec4(finish(shadow(vWorld, n, vRay > 0.5 ? 18.0 : 34.0, vRay > 0.5 ? 55.0 : 86.0, 0.10)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.name = 'store dyr';
  return mesh;
}

// Øynene. De er lukket det meste av tiden, og aldri åpne når du er nær.
function gazes(bane, heads) {
  const [position, own] = [[], []];
  for (const [i, pair] of heads.entries()) for (const e of pair) { position.push(...e.toArray()); own.push(roll(i + 0.77), 4.4, 1); }
  for (let i = 0; i < GAZE; i++) {
    const turn = (i / GAZE) * Math.PI * 2 + 0.3 * roll(i + 0.6), far = 36 + 16 * roll(i + 0.15);
    const [x, z] = [MID + Math.cos(turn) * far, MID + Math.sin(turn) * far];
    const y = -SEA - bane.abyss.extra(x, z) + 1.5 + 9 * roll(i + 0.35) ** 2;
    const wide = 0.28 + 0.5 * roll(i + 0.55);
    for (const s of [-1, 1]) { position.push(x - Math.sin(turn) * wide * s, y, z + Math.cos(turn) * wide * s); own.push(roll(i + 0.05), 0.8 + wide, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('own', new THREE.Float32BufferAttribute(own, 3));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec3 own; uniform float uTime, uDeep; varying float vOpen, vA; varying vec3 vTint;
      void main() {
        float d = distance(position, cameraPosition), t = fract(uTime * (0.022 + 0.018 * fract(own.x * 7.0)) + own.x * 13.0);
        // Åpner seg sakte, ser på deg en stund med et blunk, og lukker seg. Hodene lukker dem nesten aldri.
        float open = smoothstep(0.0, 0.05, t) * smoothstep(0.42, 0.36, t) * (1.0 - smoothstep(0.012, 0.0, abs(t - 0.23)));
        vOpen = mix(open, 0.35 + 0.65 * smoothstep(0.02, 0.05, abs(t - 0.5)), own.z) * smoothstep(17.0, 24.0, d);
        vA = uDeep * exp(-d * mix(0.036, 0.030, own.z)) * smoothstep(80.0, 60.0, d);
        vTint = mix(vec3(0.62, 0.72, 0.42), vec3(0.85, 0.42, 0.12), max(own.z, step(0.75, fract(own.x * 5.0))));
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
        gl_PointSize = vOpen * vA > 0.002 ? clamp(own.y * 260.0 / d, 4.0, 40.0) : 0.0;
      }`,
    fragmentShader: /* glsl */`
      varying float vOpen, vA; varying vec3 vTint;
      void main() {
        vec2 at = gl_PointCoord * 2.0 - 1.0;
        float lid = smoothstep(0.42, 0.30, length(vec2(at.x * 0.8, at.y / max(vOpen, 0.05)))), slit = smoothstep(0.02, 0.12, abs(at.x));
        gl_FragColor = vec4(vTint * vA * (lid * (0.25 + 0.75 * slit) * 1.5 + 0.22 * vOpen * exp(-dot(at, at) * 5.0) * smoothstep(1.0, 0.7, length(at))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  points.name = 'blikk';
  return points;
}

export function buildFar(bane, shapes) {
  const ruins = city(bane, shapes);
  return [ruins, giants(), gazes(bane, ruins.eyes)];
}

// Noe stort synger langt der ute, aldri fra samme kant to ganger på rad.
export class FarSong {
  constructor() { this.left = 12; this.turn = Math.random() * 6; }

  update(delta, { head, sound, under }) {
    if (!under) return;
    this.left -= delta;
    if (this.left > 0) return;
    this.left = SONG[0] + Math.random() * (SONG[1] - SONG[0]);
    this.turn += 1.5 + 3 * Math.random();
    sound.from(Math.random() < 0.5 ? 'blekkbrol' : 'titanloft', [head.x + 34 * Math.cos(this.turn), head.y + 5, head.z + 34 * Math.sin(this.turn)], { level: 0.55, rate: 0.24 + 0.1 * Math.random(), reach: 22 });
  }
}
