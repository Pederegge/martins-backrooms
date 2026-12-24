// Jungelen i starten. Den er en ordentlig bane, så du går, hopper og klatrer med de samme armene som ellers i spillet.
import * as THREE from 'three';
import { Bane, CELL, GRASS, cellIndex } from './bane.js';
import * as look from './flater.js';
import { GLOWING } from './kosmos.js';

export const START = { x: 15, y: 25, turn: 0 };
const MIDDLE = 31;         // stien går nordover langs x = 31
const ROOM = { x: 9, y: 7, w: 13, h: 21 }; // rutene man kan gå i
export const LOG = 38;     // z der stokken ligger over stien
export const STUMP = { x: MIDDLE, z: 29.5, r: 0.62, top: 3.2 }; // stubben man klatrer opp på
const TALL = 32;

const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

export function jungleMap() {
  const bane = new Bane();
  bane.name = 'The jungle';
  for (let y = ROOM.y; y < ROOM.y + ROOM.h; y++) for (let x = ROOM.x; x < ROOM.x + ROOM.w; x++) bane.floor[cellIndex(x, y)] = GRASS;
  // Bakken er litt ujevn, med noen større hauger på sidene.
  for (const [x, z, h, top, foot] of [[22, 46, 1.3, 1, 6], [41, 42, 1.6, 1.5, 6.5], [21, 33, 2.1, 2, 7], [42, 29, 1.9, 1, 7], [26, 24, 0.7, 1, 4.5], [37, 22, 1.1, 1, 5], [34.5, 50, 0.35, 0.4, 3], [27.5, 41, 0.4, 0.3, 3]]) bane.hills.push({ x, z, h, top, foot });
  bane.trunks = [STUMP];
  // Den veltede stokken: korte stolper tett i tett, så hendene får tak oppå den.
  for (let x = 26.2; x < 36; x += 0.42) bane.trunks.push({ x, z: LOG + 0.05 * (x - MIDDLE), r: 0.36, top: 0.62, log: true });
  // Trærne inne på plassen. De er for høye til å komme helt opp i.
  for (const [x, z, r] of [[25.4, 48.5, 0.6], [37.2, 46.4, 0.7], [24.2, 37.6, 0.75], [38.4, 35.2, 0.6], [25.9, 30.8, 0.65], [36.6, 27.6, 0.8], [30.0, 20.4, 0.7], [23.6, 22.6, 0.6], [40.5, 19.5, 0.7]]) bane.trunks.push({ x, z, r, top: TALL, tree: true });
  const ground = bane.groundAt.bind(bane);
  bane.eyes = () => 0; // høyden på øynene dine
  // Er du oppe over kanten? Når du først står der, må du et stykke ned før du faller av.
  bane.above = (t) => bane.eyes() - t.top > (t === bane.on || (t.log && bane.on?.log) ? 0.25 : 0.5);
  // Står du over toppen av en stubbe, er den gulvet ditt.
  bane.earthAt = ground;
  bane.groundAt = (x, z) => {
    const t = bane.trunks.find((k) => !k.tree && Math.hypot(x - k.x, z - k.z) < k.r + 0.1 && bane.above(k));
    return Math.max(ground(x, z), t?.top ?? 0);
  };
  bane.headroomAt = () => 9;
  bane.freeze();
  return bane;
}

// Lyset: lav, gyllen sol gjennom løvet, som blir til kaldt mørke når skipet kommer. uSpot er der strålen treffer bakken.
export const LIGHT = /* glsl */`
  uniform float uBeam, uGlow, uDusk; uniform vec2 uSpot;
  vec3 lit(vec3 c, vec3 p, vec3 n, float through) {
    vec3 sun = normalize(vec3(-0.55, 0.5, -0.67));
    float patches = smoothstep(0.42, 0.66, texture2D(uNoise, p.xz * 0.045 + p.y * vec2(0.035, 0.05)).r + 0.12);
    float face = max(dot(n, sun), 0.0) + through * max(-dot(n, sun), 0.0);
    vec3 warm = vec3(1.9, 1.15, 0.5) * face * patches + vec3(0.2, 0.3, 0.24) * (0.55 + 0.45 * n.y) + vec3(0.12, 0.1, 0.04);
    vec3 cold = vec3(0.02, 0.036, 0.06) * (0.5 + 0.5 * n.y) + vec3(0.03, 0.05, 0.075) * max(dot(n, normalize(vec3(0.5, 0.7, 0.4))), 0.0);
    vec3 light = mix(warm, cold, uDusk);
    float r = distance(p.xz, uSpot);
    vec3 down = vec3(0.35, 1.0, 0.72);
    light += down * uBeam * (2.4 * smoothstep(2.7, 1.5, r) * (0.35 + 0.65 * max(n.y, 0.0)) + 0.55 * exp(-r * 0.22));
    light += down * uGlow * 0.09 * exp(-r * 0.05) * (0.6 + 0.4 * n.y);
    return c * light;
  }
  vec3 haze(vec3 c, vec3 p) {
    float d = distance(p, cameraPosition);
    vec3 way = (p - cameraPosition) / max(d, 0.01);
    float toSun = pow(max(dot(way, normalize(vec3(-0.55, 0.3, -0.67))), 0.0), 3.0);
    float r = distance(p.xz, uSpot);
    vec3 warm = mix(vec3(0.16, 0.25, 0.16), vec3(0.95, 0.66, 0.3), toSun);
    vec3 cold = vec3(0.005, 0.011, 0.018) + vec3(0.03, 0.1, 0.07) * (0.45 * uBeam + 0.35 * uGlow) * exp(-r * 0.05);
    return mix(c, mix(warm, cold, uDusk), 1.0 - exp(-pow(d * mix(0.03, 0.045, uDusk), 1.4)));
  }`;

const HEAD = `uniform sampler2D uNoise; uniform float uTime, uStorm; varying vec3 vP, vN; varying vec2 vUv; varying float vSeed;`;
const make = (uniforms, vertexShader, fragment, more = {}) => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, ...uniforms },
  vertexShader: `uniform float uTime, uStorm; varying vec3 vP, vN; varying vec2 vUv; varying float vSeed;\n${vertexShader}`,
  fragmentShader: `${HEAD}\n${LIGHT}\n${fragment}`, ...more,
});
const DONE = 'gl_FragColor = vec4(haze(c, vP), 1.0);\n#include <colorspace_fragment>';

function instanced(base, places, material, more = null) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(places.flat()), 4)); // sted og et tilfeldig tall
  if (more) g.setAttribute('extra', new THREE.InstancedBufferAttribute(new Float32Array(more.flat()), 4));
  g.instanceCount = places.length;
  const m = new THREE.Mesh(g, material);
  m.frustumCulled = false;
  return m;
}

const inRoom = (x, z, edge = 0) => x > ROOM.x * CELL + edge && x < (ROOM.x + ROOM.w) * CELL - edge && z > ROOM.y * CELL + edge && z < (ROOM.y + ROOM.h) * CELL - edge;

export class Jungle {
  constructor(bane) {
    this.bane = bane;
    this.group = new THREE.Group();
    this.uniforms = { uBeam: { value: 0 }, uGlow: { value: 0 }, uDusk: { value: 0 }, uStorm: { value: 0 }, uSpot: { value: new THREE.Vector2(MIDDLE, 0) } };
    this.floor();
    this.trees();
    this.leaves();
    this.air();
    this.log();
  }

  add(m) { m.frustumCulled = false; this.group.add(m); return m; }

  floor() {
    const n = 64;
    const g = new THREE.PlaneGeometry(84, 84, n, n).rotateX(-Math.PI / 2).translate(MIDDLE, 0, 35);
    const at = g.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const [x, z] = [at.getX(i), at.getZ(i)];
      // Utenfor plassen stiger terrenget, så jungelen lukker seg rundt deg.
      const out = Math.max(ROOM.x * CELL - x, x - (ROOM.x + ROOM.w) * CELL, ROOM.y * CELL - z, z - (ROOM.y + ROOM.h) * CELL, 0);
      at.setY(i, this.bane.earthAt(x, z) + 0.16 * out);
    }
    g.computeVertexNormals();
    this.add(new THREE.Mesh(g, make(this.uniforms, `void main() { vP = position; vN = normal; vUv = uv; vSeed = 0.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vP = (modelMatrix * vec4(position, 1.0)).xyz; }`, `void main() {
      vec2 w = vP.xz;
      float big = texture2D(uNoise, w * 0.05).r, mid = texture2D(uNoise, w * 0.27).g, fine = texture2D(uNoise, w * 1.35).b, tiny = texture2D(uNoise, w * 4.1).a;
      float path = smoothstep(1.9, 0.5, abs(w.x - ${MIDDLE.toFixed(1)} - 1.4 * sin(w.y * 0.16)) + 1.5 * (mid - 0.5));
      vec3 moss = mix(vec3(0.12, 0.2, 0.05), vec3(0.24, 0.32, 0.08), mid) * (0.45 + 0.9 * fine);
      vec3 mud = vec3(0.27, 0.18, 0.1) * (0.4 + 0.8 * fine + 0.4 * tiny);
      vec3 c = mix(moss, mud, max(path, smoothstep(0.52, 0.62, big) * 0.7));
      // Visne blader.
      vec2 q = w * 2.6 + 0.5 * mid; vec2 id = floor(q); vec2 f = fract(q) - 0.5;
      float r = fract(sin(dot(id, vec2(12.98, 78.23))) * 43758.5);
      float a = r * 6.283; f = mat2(cos(a), -sin(a), sin(a), cos(a)) * (f + 0.25 * (vec2(fract(r * 7.0), fract(r * 13.0)) - 0.5));
      float leaf = smoothstep(0.02, -0.02, length(f * vec2(1.0, 2.3 + 2.0 * abs(f.x))) - 0.24) * step(0.35, r);
      c = mix(c, mix(vec3(0.42, 0.22, 0.07), vec3(0.3, 0.33, 0.08), fract(r * 31.0)) * (0.7 + 0.6 * smoothstep(0.03, 0.0, abs(f.y))), leaf * 0.85);
      vec3 n = normalize(vN + 0.5 * vec3(fine - 0.5, 0.0, tiny - 0.5));
      c = lit(c, vP, n, 0.0);
      ${DONE}
    }`)));
  }

  trees() {
    const places = [];
    const extra = [];
    for (const t of this.bane.trunks) if (t.tree) { places.push([t.x, this.bane.earthAt(t.x, t.z), t.z, roll(t.x)]); extra.push([t.r, TALL, 0, 0]); }
    for (let i = 0; i < 90; i++) {
      const a = roll(i + 0.2) * Math.PI * 2;
      const r = 14 + 24 * roll(i + 0.7);
      const [x, z] = [MIDDLE + Math.cos(a) * r * 0.95, 35 + Math.sin(a) * r * 1.25];
      if (inRoom(x, z, -1.2)) continue;
      places.push([x, -0.4, z, roll(i + 0.4)]);
      extra.push([0.45 + 0.75 * roll(i + 0.9) ** 2, TALL, 0, 0]);
    }
    // Stubben: brukket av, med flat topp.
    places.push([STUMP.x, -0.35, STUMP.z, 0.37]);
    extra.push([STUMP.r, STUMP.top + 0.35, 1, 0]);
    this.treePlaces = places;
    const bark = make(this.uniforms, `attribute vec4 place, extra;
      void main() {
        vUv = uv; vSeed = place.w;
        float h = position.y * extra.y, a = atan(position.z, position.x);
        // Røttene brer seg ut som finner nederst.
        float fin = pow(0.5 + 0.5 * cos(a * 5.0 + place.w * 30.0), 3.0);
        float r = extra.x * (1.0 + (0.5 + 1.5 * fin) * exp(-h * mix(1.5, 5.0, extra.z)) * (extra.z > 0.5 ? 0.35 : 1.0) - 0.35 * position.y * (1.0 - extra.z) + 0.05 * sin(a * 3.0 + h * 0.8));
        vec3 bend = vec3(sin(h * 0.12 + place.w * 20.0), 0.0, cos(h * 0.1 + place.w * 33.0)) * 0.035 * h * step(5.0, h) * (h - 5.0) * 0.2;
        vP = place.xyz + vec3(position.x * r, h, position.z * r) + bend;
        vN = normalize(vec3(position.x, 0.0, position.z));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
        vP = (modelMatrix * vec4(vP, 1.0)).xyz;
      }`, `void main() {
        float a = vUv.x * 6.0, y = vP.y;
        float bark = texture2D(uNoise, vec2(a * 0.5 + vSeed, y * 0.07)).r, crack = texture2D(uNoise, vec2(a * 1.3, y * 0.12 + vSeed)).g, fine = texture2D(uNoise, vec2(a * 2.5, y * 0.9)).b;
        vec3 c = mix(vec3(0.2, 0.14, 0.09), vec3(0.42, 0.33, 0.22), bark) * (0.35 + 0.9 * smoothstep(0.32, 0.62, crack)) * (0.6 + 0.7 * fine);
        float moss = smoothstep(0.45, 0.7, texture2D(uNoise, vec2(a * 0.35, y * 0.16 + vSeed * 3.0)).a + 0.25 * exp(-y * 0.5) + 0.12 * vN.x);
        c = mix(c, vec3(0.16, 0.26, 0.06) * (0.5 + fine), moss * 0.85);
        vec3 n = normalize(vN + 0.7 * vec3(bark - 0.5, 0.0, crack - 0.5));
        c = lit(c, vP, n, 0.0);
        ${DONE}
      }`);
    this.add(instanced(new THREE.CylinderGeometry(1, 1, 1, 13, 9, true).translate(0, 0.5, 0), places, bark, extra));
    // Toppen av stubben, med årringer.
    const top = new THREE.Mesh(new THREE.CircleGeometry(STUMP.r * 1.04, 24).rotateX(-Math.PI / 2), this.wood = make(this.uniforms, `void main() { vUv = uv; vN = vec3(0.0, 1.0, 0.0); vSeed = 0.0; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `void main() {
      vec2 q = vUv * 2.0 - 1.0; float r = length(q + 0.05 * (texture2D(uNoise, q * 0.4).rg - 0.5));
      vec3 c = mix(vec3(0.55, 0.38, 0.2), vec3(0.34, 0.2, 0.1), smoothstep(0.3, 0.7, fract(r * 9.0))) * (0.6 + 0.6 * texture2D(uNoise, q).b);
      c = mix(c, vec3(0.18, 0.28, 0.07), smoothstep(0.55, 0.75, texture2D(uNoise, q * 0.5 + 0.3).g + 0.25 * r));
      c = lit(c, vP, vN, 0.0); ${DONE} }`));
    top.position.set(STUMP.x, STUMP.top, STUMP.z);
    this.add(top);
    // Lianer som henger mellom trærne, og ned langs dem.
    const vines = [];
    const shape = [];
    for (let i = 0; i < 70; i++) {
      const [x, z] = [MIDDLE + (roll(i + 1.1) - 0.5) * 30, 18 + roll(i + 2.3) * 38];
      if (Math.abs(x - MIDDLE) < 1.6 && z > 26) continue;
      vines.push([x, 0, z, roll(i + 3.7)]);
      shape.push([2.0 + 4.5 * roll(i + 4.1), 17, roll(i + 5.2) < 0.35 ? 2 + 3 * roll(i + 6.6) : 0, roll(i + 7.7) * 6.28]);
    }
    this.add(instanced(new THREE.PlaneGeometry(1, 1, 1, 14).translate(0, 0.5, 0), vines, make(this.uniforms, `attribute vec4 place, extra;
      void main() {
        vUv = uv; vSeed = place.w;
        float k = position.y, h = mix(extra.x, extra.y, k), low = 1.0 - k;
        vec3 at = vec3(place.x, h, place.z);
        // Noen henger i en bue bort til neste tre.
        at.xz += vec2(cos(extra.w), sin(extra.w)) * extra.z * (1.0 - k * k);
        at.y += extra.z > 0.0 ? 4.0 * low * low : 0.0;
        at.xz += vec2(sin(uTime * 0.6 + place.x), cos(uTime * 0.5 + place.z)) * (0.12 + 0.9 * uStorm) * low * low;
        vec3 way = normalize(vec3(at.x - cameraPosition.x, 0.0, at.z - cameraPosition.z) + 1e-4);
        at += vec3(-way.z, 0.0, way.x) * position.x * (0.045 + 0.05 * place.w + 0.16 * step(0.6, place.w));
        vN = -way; vP = (modelMatrix * vec4(at, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`, `void main() {
        float x = abs(vUv.x - 0.5) * 2.0;
        if (vSeed > 0.6) { float n = fract(vP.y * 3.2 + step(0.5, vUv.x) * 0.5); if (x > 0.22 + 0.75 * sin(n * 3.14) * step(0.12, x)) discard; }
        vec3 c = (vSeed > 0.6 ? vec3(0.13, 0.24, 0.05) : vec3(0.23, 0.17, 0.1)) * (0.5 + 0.8 * texture2D(uNoise, vP.xy * vec2(2.0, 1.1)).r) * (1.1 - 0.5 * x);
        c = lit(c, vP, normalize(vN), 0.7); ${DONE} }`, { side: THREE.DoubleSide }), shape));
  }

  leaves() {
    const { bane } = this;
    // Et blad: en bue ut fra midten av planten. position.z er hvilket blad det er, og uv er stedet på det.
    const plant = (many) => {
      const at = []; const uv = []; const index = [];
      for (let b = 0; b < many; b++) {
        const first = at.length / 3;
        for (let j = 0; j <= 6; j++) for (const x of [-1, 0, 1]) { at.push(x, j / 6, b / many); uv.push((x + 1) / 2, j / 6); }
        for (let j = 0; j < 6; j++) for (const i of [0, 1]) { const k = first + j * 3 + i; index.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      return g;
    };
    const grow = (many, seed, near) => {
      const places = [];
      const extra = [];
      for (let i = 0; i < many * 6 && places.length < many; i++) {
        const [x, z] = [MIDDLE + (roll(i + seed) - 0.5) * 34, 12 + roll(i + seed + 0.6) * 47];
        const path = Math.abs(x - MIDDLE - 1.4 * Math.sin(z * 0.16));
        if (path < near || Math.hypot(x - STUMP.x, z - STUMP.z) < 2.4) continue;
        const wild = inRoom(x, z, 1) ? 0 : 1;
        if (!wild && roll(i + seed + 0.9) < 0.3) continue;
        places.push([x, bane.earthAt(x, z) + (wild ? 0.2 : -0.03), z, roll(i + seed + 0.3)]);
        extra.push([(0.7 + 0.8 * roll(i + seed + 0.45)) * (1 + 0.9 * wild), 0, 0, 0]);
      }
      return [places, extra];
    };
    const BLADE = (wide, long, droop) => `attribute vec4 place, extra;
      void main() {
        vUv = uv; vSeed = place.w;
        float turn = (position.z + place.w * 3.0) * 6.2832 + 0.7 * sin(position.z * 40.0), k = position.y, size = extra.x * (0.75 + 0.5 * fract(position.z * 7.3 + place.w));
        float rise = ${long.toFixed(2)} * (0.55 + 0.45 * fract(position.z * 3.7 + place.w * 5.0));
        vec2 way = vec2(cos(turn), sin(turn));
        float sway = (0.03 + 0.28 * uStorm) * sin(uTime * (1.1 + 2.0 * uStorm) + place.x * 2.0 + position.z * 9.0) * k;
        vec3 at = vec3(way.x * k * size, (rise * k - ${droop.toFixed(2)} * k * k + 0.03 * abs(position.x)) * size, way.y * k * size);
        float w = ${wide.toFixed(2)} * size * sin(3.1416 * pow(k * 0.94 + 0.03, 0.75));
        at += vec3(-way.y, 0.0, way.x) * (position.x * w + sway) + vec3(0.0, 0.25 * w * abs(position.x), 0.0);
        vN = normalize(vec3(-way.x * (rise - ${(2 * droop).toFixed(2)} * k), 1.0, -way.y * (rise - ${(2 * droop).toFixed(2)} * k)) + vec3(-way.y, 0.0, way.x) * position.x * 0.35);
        at += place.xyz; vP = (modelMatrix * vec4(at, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`;
    const [ferns, a] = grow(210, 10.5, 1.25);
    this.add(instanced(plant(9), ferns, make(this.uniforms, BLADE(0.24, 1.5, 1.45), `void main() {
      float x = abs(vUv.x - 0.5) * 2.0, slant = vUv.y * 26.0 - x * 2.2;
      if (x > 0.07 && abs(fract(slant) - 0.5) > 0.36 - 0.16 * x) discard;
      vec3 c = mix(vec3(0.1, 0.2, 0.04), vec3(0.3, 0.42, 0.1), vUv.y) * (0.75 + 0.5 * vSeed) * (1.0 - 0.35 * smoothstep(0.1, 0.0, x));
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      c = lit(c, vP, n, 0.8); ${DONE} }`, { side: THREE.DoubleSide }), a));
    const [broad, b] = grow(130, 31.5, 1.8);
    this.add(instanced(plant(8), broad, make(this.uniforms, BLADE(0.32, 1.9, 1.25), `void main() {
      float x = abs(vUv.x - 0.5) * 2.0, vein = vUv.y * 13.0 - x * 1.6;
      float cut = fract(vein * 0.5 + vSeed);
      if (vSeed > 0.45 && x > 0.45 && cut > 0.62 && cut < 0.62 + 0.3 * (x - 0.35)) discard;
      float lines = smoothstep(0.1, 0.02, abs(fract(vein) - 0.5)) + 1.6 * smoothstep(0.05, 0.02, x);
      vec3 c = mix(vec3(0.04, 0.14, 0.04), vec3(0.16, 0.32, 0.07), 0.6 * vUv.y + 0.4 * vSeed) * (0.85 + 0.35 * texture2D(uNoise, vP.xz * 0.8).r) + vec3(0.09, 0.12, 0.03) * lines * 0.7;
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      c = lit(c, vP, n, 0.9);
      float gloss = pow(max(dot(reflect(normalize(vP - cameraPosition), n), normalize(vec3(-0.55, 0.5, -0.67))), 0.0), 14.0);
      c += vec3(1.0, 0.8, 0.5) * gloss * 0.35 * (1.0 - uDusk); ${DONE} }`, { side: THREE.DoubleSide }), b));
    // Løvtaket høyt oppe: store klaser av blader som snur seg mot deg.
    const roof = [];
    const wide = [];
    for (let i = 0; i < 230; i++) {
      const t = this.treePlaces[i % (this.treePlaces.length - 1)];
      const [ox, oz] = [(roll(i + 0.15) - 0.5) * 9, (roll(i + 0.65) - 0.5) * 9];
      const y = 8.5 + 15 * roll(i + 0.35);
      // Rett over stien er det en åpning, så du ser det som kommer.
      if (Math.abs(t[0] + ox - MIDDLE) < 5.2 && t[2] + oz > 14) continue;
      roof.push([t[0] + ox, y, t[2] + oz, roll(i + 0.85)]);
      wide.push([6 + 5 * roll(i + 0.55), 0, 0, 0]);
    }
    this.add(instanced(new THREE.PlaneGeometry(1, 1), roof, make(this.uniforms, `attribute vec4 place, extra;
      void main() {
        vUv = uv; vSeed = place.w;
        vec3 way = normalize(place.xyz - cameraPosition), right = normalize(cross(way, vec3(0.0, 1.0, 0.0)) + vec3(1e-4)), up = cross(right, way);
        vec3 at = place.xyz + (right * position.x + up * position.y * 0.62) * extra.x;
        at.xz += (0.08 + 0.7 * uStorm) * vec2(sin(uTime * (0.8 + 2.0 * uStorm) + place.x), cos(uTime * (0.7 + 2.0 * uStorm) + place.z));
        vN = normalize(vec3(position.x, 0.5 + position.y, 0.0) - way * 0.4); vP = (modelMatrix * vec4(at, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`, `void main() {
        vec2 p = vUv * 2.0 - 1.0;
        // Hver rute har ett blad, og to lag fyller igjen hullene.
        float best = 0.0, shade = 0.0;
        for (int k = 0; k < 3; k++) {
          float turn = 0.6 + float(k) * 1.1;
          vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * (p + vSeed * 9.0) * (4.2 + 1.3 * float(k)) + float(k) * 3.7;
          vec2 id = floor(q); float r = fract(sin(dot(id, vec2(12.98, 78.23)) + float(k)) * 43758.5);
          vec2 f = fract(q) - 0.5 + 0.2 * (vec2(fract(r * 17.0), fract(r * 41.0)) - 0.5); float a = r * 6.283; f = mat2(cos(a), -sin(a), sin(a), cos(a)) * f;
          float leaf = step(length(f * vec2(1.0, 1.7 + 1.9 * abs(f.x))), 0.42);
          if (leaf > best) { best = leaf; shade = (0.4 + 0.8 * fract(r * 7.0)) * (1.0 - 0.28 * float(k)) * (0.75 + 0.5 * smoothstep(-0.02, 0.02, f.y)); }
        }
        float edge = length(p * vec2(1.0, 1.15)) + 0.8 * (texture2D(uNoise, p * 0.21 + vSeed).r - 0.5) * 2.0;
        if (best < 0.5 || edge > 0.84) discard;
        vec3 c = mix(vec3(0.07, 0.15, 0.03), vec3(0.25, 0.34, 0.08), shade) * shade;
        c = lit(c, vP, normalize(vN), 1.0); ${DONE} }`, { side: THREE.DoubleSide }), wide));
  }

  // Lysstriper, pollen og den fjerne jungelen bakerst.
  air() {
    this.add(new THREE.Mesh(new THREE.SphereGeometry(260, 32, 20).translate(MIDDLE, 0, 35), make(this.uniforms, `void main() { vUv = uv; vN = normal; vP = position; vSeed = 0.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, `void main() {
      vec3 w = normalize(-vN * sign(dot(-vN, vP - cameraPosition)) * -1.0); w = normalize(vP - cameraPosition);
      float up = max(w.y, 0.0), toSun = max(dot(w, normalize(vec3(-0.55, 0.3, -0.67))), 0.0);
      vec3 day = mix(vec3(1.0, 0.7, 0.38), vec3(0.3, 0.5, 0.68), smoothstep(0.0, 0.7, up)) + vec3(1.0, 0.6, 0.25) * pow(toSun, 5.0) * 0.8;
      vec2 flat_ = w.xz / (0.35 + up); vec2 q = flat_ * 60.0; vec2 id = floor(q); float r = fract(sin(dot(id, vec2(12.98, 78.23))) * 43758.5);
      vec3 night = mix(vec3(0.02, 0.035, 0.05), vec3(0.004, 0.008, 0.02), smoothstep(0.0, 0.6, up)) + vec3(0.8, 0.9, 1.0) * step(0.96, r) * smoothstep(0.16, 0.0, length(fract(q) - 0.5)) * fract(r * 91.0) * smoothstep(0.1, 0.4, up);
      float cloud = smoothstep(0.42, 0.72, texture2D(uNoise, flat_ * 0.12 + uTime * 0.003).r);
      day = mix(day, vec3(1.15, 0.78, 0.5), cloud * 0.6); night = mix(night, vec3(0.012, 0.02, 0.026) + vec3(0.03, 0.1, 0.075) * uGlow, cloud * 0.85);
      // To rekker med trekroner i det fjerne.
      float turn = atan(w.z, w.x) / 6.2832;
      float far = 0.34 + 0.2 * (texture2D(uNoise, vec2(turn * 5.0, 0.2)).r - 0.5) + 0.12 * (texture2D(uNoise, vec2(turn * 27.0, 0.6)).g - 0.5);
      float close = 0.24 + 0.3 * (texture2D(uNoise, vec2(turn * 8.0, 0.7)).b - 0.5) + 0.1 * (texture2D(uNoise, vec2(turn * 40.0, 0.1)).r - 0.5);
      day = mix(day, vec3(0.42, 0.42, 0.25) + vec3(0.5, 0.25, 0.05) * pow(toSun, 3.0), smoothstep(0.012, -0.012, w.y - far));
      day = mix(day, vec3(0.17, 0.24, 0.14) + vec3(0.4, 0.22, 0.05) * pow(toSun, 3.0), smoothstep(0.012, -0.012, w.y - close));
      night = mix(night, vec3(0.012, 0.022, 0.03), smoothstep(0.012, -0.012, w.y - far)); 
      gl_FragColor = vec4(mix(day, night, uDusk), 1.0);
      #include <colorspace_fragment>
    }`, { side: THREE.BackSide, depthWrite: false }))).renderOrder = -20;
    const rays = [];
    for (let i = 0; i < 13; i++) rays.push([MIDDLE + (roll(i + 0.4) - 0.5) * 17, 0, 20 + 34 * roll(i + 0.8), roll(i + 0.1)]);
    this.add(instanced(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), rays, make(this.uniforms, `attribute vec4 place;
      void main() {
        vUv = uv; vSeed = place.w; vN = vec3(0.0);
        vec3 sun = normalize(vec3(-0.55, 0.62, -0.67));
        vec3 way = normalize(place.xyz - cameraPosition), side = normalize(cross(sun, way) + 1e-4);
        vec3 at = place.xyz + sun * position.y * 17.0 + side * position.x * (0.7 + 1.5 * place.w); vP = at;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`, `void main() {
        float x = abs(vUv.x - 0.5) * 2.0;
        float beam = pow(1.0 - x, 1.5) * (0.5 + 0.7 * texture2D(uNoise, vec2(vUv.x * 1.4 + vSeed * 5.0, uTime * 0.012)).r) * smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
        gl_FragColor = vec4(vec3(1.0, 0.72, 0.36) * beam * (0.05 + 0.13 * vSeed) * (1.0 - uDusk) * smoothstep(1.0, 5.0, distance(vP, cameraPosition)), 1.0);
        #include <colorspace_fragment>
      }`, { ...GLOWING, side: THREE.DoubleSide })));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 260 * 3 }, (_, i) => roll(i + 0.7) * 16), 3));
    this.add(new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { ...look.shared, ...this.uniforms }, ...GLOWING,
      vertexShader: `uniform float uTime, uDusk; varying vec3 vC;
        void main() {
          vec3 p = position + vec3(sin(uTime * 0.3 + position.z), 0.4 * sin(uTime * 0.23 + position.x * 3.0), cos(uTime * 0.26 + position.y));
          vec3 at = cameraPosition + mod(p - cameraPosition, 16.0) - 8.0; float d = distance(at, cameraPosition);
          float fly = step(0.72, fract(position.x * 5.3)); // noen er ildfluer
          vC = mix(vec3(1.0, 0.8, 0.45) * 0.3 * (1.0 - uDusk), vec3(0.7, 1.0, 0.3) * (0.35 + 0.65 * uDusk) * pow(0.5 + 0.5 * sin(uTime * 1.3 + position.y * 9.0), 3.0), fly) * smoothstep(8.0, 5.0, d) * smoothstep(0.3, 1.0, d);
          gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0); gl_PointSize = min(14.0, (10.0 + 16.0 * fly) / d);
        }`,
      fragmentShader: `varying vec3 vC; void main() { gl_FragColor = vec4(vC * smoothstep(0.5, 0.0, distance(gl_PointCoord, vec2(0.5))), 1.0);\n#include <colorspace_fragment>\n}`,
    })));
  }

  // Stokken over stien.
  log() {
    const g = new THREE.CylinderGeometry(0.36, 0.4, 11, 14, 10).rotateZ(Math.PI / 2);
    const m = this.add(new THREE.Mesh(g, make(this.uniforms, `void main() { vUv = uv; vSeed = 0.4; vec4 w = modelMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * normal; vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `void main() {
      float a = atan(vP.y - 0.24, vP.z - 38.0) * 0.8;
      float bark = texture2D(uNoise, vec2(a, vP.x * 0.1)).r, crack = texture2D(uNoise, vec2(a * 2.4, vP.x * 0.13)).g, fine = texture2D(uNoise, vec2(a * 3.0, vP.x)).b;
      vec3 c = mix(vec3(0.19, 0.13, 0.08), vec3(0.4, 0.3, 0.19), bark) * (0.4 + 0.9 * smoothstep(0.3, 0.6, crack)) * (0.6 + 0.7 * fine);
      c = mix(c, vec3(0.18, 0.3, 0.07) * (0.5 + fine), smoothstep(0.35, 0.8, vN.y * 0.6 + bark * 0.6));
      c = lit(c, vP, normalize(vN + 0.6 * vec3(0.0, bark - 0.5, crack - 0.5)), 0.0); ${DONE} }`)));
    m.position.set(MIDDLE, 0.24, LOG);
    m.rotation.y = -0.05;
  }
}
