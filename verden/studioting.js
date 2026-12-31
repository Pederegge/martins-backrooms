// Det som står i kontrollrommet og fabrikken på romskipet, se studio.js: skjermveggen, glassene med de seks før deg, hylla med beina og båndet med kosedyrene.
// Alt som står stille, er slått sammen, så hele rommet er rundt ti tegnekall.
import * as THREE from 'three';
import * as look from './flater.js';
import { Chimp, loadApes } from './ape.js';
import { loadFigure } from '../monstre/figur.js';
import { HIGH, LOW, RADIUS, PARTS, asleep, behind, body, foot, glass, instanced, lid, mesh, point } from './tanker.js';
import { BELT, SHELF, TUBES } from './studio.js';

const PICTURE = new URL('./bilder/overvaaking-1.webp', import.meta.url).href;
const FEEDS = [[2, 0], [3, 0], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2], [0, 3], [1, 3], [2, 3]]; // rutene i bildet, fire ganger fire. Gongen er de fire første
const WATER = [0.12, 0.62, 0.55];
const FRONT = 0.2;        // så langt ut fra veggen henger skjermene
const GRAIN = 0.022;      // punkter tettere enn dette slås sammen i kroppene i glassene
const [PLUSH, STEP, PACE] = [0.44, 0.62, 0.22]; // høyden på kosedyrene, meter mellom dem og farten på båndet
const V = (...a) => new THREE.Vector3(...a);
const roll = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };

export function readyStudio() {
  const picture = new THREE.TextureLoader().loadAsync(PICTURE).then((map) => Object.assign(map, { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 }));
  return Promise.all([loadApes(), loadFigure('./figurer/monster.glb'), picture]).then(([apes, monster, map]) => ({ apes, monster, map }));
}

// Fargen fra bildet, lest ut punkt for punkt, så figurer med ulike bilder kan tegnes sammen.
const read = new Map();
function pixels(map) {
  if (!map?.image) return null;
  if (!read.has(map)) {
    const size = 1024;
    const pen = Object.assign(document.createElement('canvas'), { width: size, height: size }).getContext('2d', { willReadFrequently: true });
    let data = null;
    try { pen.drawImage(map.image, 0, 0, size, size); ({ data } = pen.getImageData(0, 0, size, size)); } catch { /* bildet kan ikke leses, da blir figuren grå */ }
    const { flipY } = map;
    const dot = (t) => Math.min(size - 1, Math.floor(t * size));
    read.set(map, { data, at: (u, v) => { const k = 4 * (dot(flipY ? 1 - v : v) * size + dot(u)); return new THREE.Color().setRGB(data[k] / 255, data[k + 1] / 255, data[k + 2] / 255, THREE.SRGBColorSpace).toArray(); } });
  }
  return read.get(map);
}

// Fargen i hvert punkt, hentet litt inne i flatene rundt det. Rett på kanten av et stykke i bildet ligger ofte fargen til et annet stykke.
function blended({ index, attributes: { uv, position, part } }, pictures) {
  const [sums, many] = [new Float32Array(position.count * 3), new Uint8Array(position.count)];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [0, 1, 2].map((k) => index.getX(i + k));
    const [u, v] = ['getX', 'getY'].map((get) => corners.reduce((sum, a) => sum + uv[get](a), 0) / 3);
    for (const a of corners) {
      const rgb = pictures[pictures.length > 1 && part ? Math.round(part.getX(a)) : 0].at(...[[uv.getX(a), u], [uv.getY(a), v]].map(([edge, mid]) => { const t = edge + (mid - edge) * 0.4; return t - Math.floor(t); }));
      for (let k = 0; k < 3; k++) sums[a * 3 + k] += rgb[k];
      many[a]++;
    }
  }
  return Array.from(many, (n, a) => (n ? [0, 1, 2].map((k) => sums[a * 3 + k] / n) : null));
}

// Figuren slik den står nå, som én form med farge i punktene. bones velger bare det som henger på de knoklene, og uten den er alt med.
export function frozen(root, bones = null, grain = GRAIN, rough = false) { // rough: også ansiktet blir grovt, til dem som står langt unna
  root.updateMatrixWorld(true);
  const [position, color, eye, uv, index] = [[], [], [], [], []];
  const [p, c] = [V(), new THREE.Color()];
  root.traverse((o) => {
    if (!o.isMesh || !o.visible || / strek$/.test(o.name)) return;
    const material = o.userData.original?.isMaterial ? o.userData.original : o.material;
    const pictures = (o.userData.sewn?.maps ?? [material.map ?? material.uniforms?.uMap?.value]).map(pixels); // sydd sammen har hver del sitt bilde
    const picture = pictures.every((one) => one?.data);
    const { position: at, uv: spot } = o.geometry.attributes;
    const found = new Map();
    const spots = new Map(); // samme sted for alle fargene i en rute, ellers sprekker huden
    const to = [];
    const plain = material.color ?? c.setRGB(0.4, 0.4, 0.4);
    const flat = [plain.r, plain.g, plain.b];
    const shades = picture && spot ? blended(o.geometry, pictures) : null;
    const fine = !rough && /øyne|Pupill|Tenner|Ansikt/i.test(o.name);
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i);
      if (o.isSkinnedMesh) o.applyBoneTransform(i, p);
      p.applyMatrix4(o.matrixWorld);
      let rgb = flat;
      if (shades) {
        rgb = shades[i] ?? flat;
      }
      const key = fine || !grain ? i : [p.x / grain, p.y / grain, p.z / grain, rgb[0] * 5, rgb[2] * 5].map(Math.round).join();
      if (!found.has(key)) { const cell = fine || !grain ? i : [p.x / grain, p.y / grain, p.z / grain].map(Math.round).join(); if (!spots.has(cell)) spots.set(cell, [p.x, p.y, p.z]); found.set(key, position.length / 3); position.push(...spots.get(cell)); color.push(...rgb); eye.push(0); uv.push(0, 0); }
      to.push(found.get(key));
    }
    const list = o.geometry.index ?? { count: at.count, getX: (i) => i };
    const { skinIndex, skinWeight } = o.geometry.attributes;
    const mine = bones && new Set(o.skeleton?.bones.flatMap((b, i) => (bones.test(b.name.normalize('NFC')) ? [i] : [])));
    const held = (i) => { let sum = 0; for (let k = 0; k < 4; k++) if (mine.has(skinIndex.getComponent(i, k))) sum += skinWeight.getComponent(i, k); return sum > 0.5; };
    for (let i = 0; i < list.count; i += 3) {
      if (mine && !(skinIndex && [0, 1, 2].every((k) => held(list.getX(i + k))))) continue;
      const [a, b, d] = [to[list.getX(i)], to[list.getX(i + 1)], to[list.getX(i + 2)]];
      if (a !== b && b !== d && a !== d) index.push(a, b, d);
    }
  });
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['color', color, 3], ['eye', eye, 1], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const at = new THREE.Vector3();
// Midt i null, og så høy som high.
export function sized(g, high, wide = Infinity) {
  const used = new THREE.Box3();
  for (const i of g.index.array) used.expandByPoint(at.fromBufferAttribute(g.attributes.position, i));
  const { min, max } = used;
  const size = Math.min(high / (max.y - min.y), wide / Math.max(max.x - min.x, max.z - min.z));
  return g.translate(-(min.x + max.x) / 2, -(min.y + max.y) / 2, -(min.z + max.z) / 2).scale(size, size, size);
}

// Slår sammen former med de samme feltene. extra er faste tall per form: { navn: [liste av rader] }.
function together(list, extra = {}) {
  const out = new THREE.BufferGeometry();
  const names = Object.keys(list[0].attributes);
  const index = [];
  let first = 0;
  for (const g of list) { for (const i of g.index.array) index.push(i + first); first += g.attributes.position.count; }
  for (const name of names) {
    const { itemSize } = list[0].attributes[name];
    const data = new Float32Array(first * itemSize);
    let at = 0;
    for (const g of list) { data.set(g.attributes[name].array.subarray(0, g.attributes.position.count * itemSize), at); at += g.attributes.position.count * itemSize; }
    out.setAttribute(name, new THREE.BufferAttribute(data, itemSize));
  }
  for (const [name, rows] of Object.entries(extra)) out.setAttribute(name, new THREE.Float32BufferAttribute(list.flatMap((g, i) => Array.from({ length: g.attributes.position.count }, () => rows[i]).flat()), rows[0].length));
  out.setIndex(index);
  return out;
}

const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
// Lyset i rommet, lagt i punktene. Formen står på plassen sin alt.
function lit(g, light) {
  const [at, n] = [g.attributes.position, g.attributes.normal];
  const near = new Map();
  const out = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const key = [x, y, z].map((v) => Math.round(v / 0.5)).join();
    if (!near.has(key)) near.set(key, SIDES.map((s) => { const l = light.at(x, y, z, ...s); return [0, 1, 2].map((k) => l[k] + l[k + 3] + l[k + 6]); }));
    const six = near.get(key);
    [n.getX(i), n.getY(i), n.getZ(i)].forEach((v, axis) => { const s = six[axis * 2 + (v < 0 ? 1 : 0)]; for (let k = 0; k < 3; k++) out[i * 3 + k] += v * v * s[k]; });
  }
  g.setAttribute('lamp', new THREE.BufferAttribute(out, 3));
  return g;
}

const box = (w, h, d, x, y, z, colour, turn = 0) => tinted(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z), colour);
function tinted(g, colour) {
  const { r, g: green, b } = new THREE.Color(colour);
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [r, green, b]).flat(), 3));
  g.setAttribute('eye', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  return g;
}

// Malt metall, plysj og papp: fargen og lyset ligger i punktene. uMove flytter det som går på båndet.
const solid = (moves = false) => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uAt: { value: 0 }, uShake: { value: 0 }, uDark: { value: 0 } }, defines: moves ? { MOVES: '' } : {},
  vertexShader: /* glsl */`
    attribute vec3 color, lamp; attribute float eye; uniform float uAt, uShake, uTime;
    #ifdef MOVES
      attribute float along;
    #endif
    varying vec3 vColour, vLamp, vN, vWorld, vOwn; varying float vEye;
    void main() {
      vColour = color; vLamp = lamp; vN = normal; vEye = eye; vOwn = position;
      vec3 p = position;
      #ifdef MOVES
        float k = mod(along + uAt, ${((BELT.x[1] - BELT.x[0])).toFixed(3)});
        p.x += k + ${BELT.x[0].toFixed(3)};
      #endif
      p.xz += uShake * 0.012 * vec2(sin(uTime * 41.0 + p.z * 3.0), sin(uTime * 53.0 + p.z * 5.0)) * step(0.5, eye);
      vWorld = p;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; uniform float uDark; varying vec3 vColour, vLamp, vN, vWorld, vOwn; varying float vEye;
    ${look.FINISH}
    void main() {
      #ifdef MOVES
        if (vWorld.x < ${(BELT.x[0] + 0.06).toFixed(3)} || vWorld.x > ${(BELT.x[1] - 0.06).toFixed(3)}) discard;
      #endif
      vec3 away = cameraPosition - vWorld; float far = length(away);
      vec3 n = normalize(vN), v = away / far;
      float fuzz = texture2D(uNoise, vOwn.xy * 3.1 + vOwn.z * 2.3).r, rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      vec3 light = vLamp + vec3(0.035, 0.05, 0.06);
      if (vEye > 1.5) light += vec3(0.3, 0.62, 0.55) * (0.55 + 0.45 * n.x) + vec3(0.2, 0.5, 0.42) * max(-n.y, 0.0) - uDark * 0.9 * (vec3(0.3, 0.62, 0.55) * (0.55 + 0.45 * n.x) + vec3(0.2, 0.5, 0.42) * max(-n.y, 0.0));
      // Skjermene lyser på det som står foran dem.
      light += vec3(0.16, 0.24, 0.27) * smoothstep(13.0, 2.0, 50.0 - vWorld.z + max(0.0, 16.0 - vWorld.x) * 3.0) * max(n.z, 0.0);
      vec3 c = vColour * light * (0.72 + 0.5 * fuzz) * 1.5 + vColour * rim * light * 0.8;
      c = mix(c, uFogColour * (0.25 + vLamp) * 0.6, fogAmount(far));
      gl_FragColor = vec4(finish(c, vWorld, light), 1.0);
      #include <colorspace_fragment>
    }`,
});

// --- Skjermene ---

// Hver skjerm: [x, y, z, vridning, bredde, høyde, rute]. Rute -1 er gongen, som fyller fire ruter i bildet.
function screens() {
  const all = [];
  const add = (x, y, z, turn, wide, feed) => all.push({ x, y, z, turn, wide, high: wide * 9 / 16, feed });
  const [south, east, west] = [50 - FRONT, 26 - FRONT, 16 + FRONT];
  add(20, 2.36, south, Math.PI, 3.96, -1);
  for (const [i, y] of [0.98, 1.86, 2.74].entries()) for (const [k, x] of [16.98, 23.02].entries()) add(x, y, south, Math.PI, 1.44, i * 2 + k);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) add(east, 0.92 + j * 0.98, 38.1 + i * 1.72, -Math.PI / 2, 1.62, (i * 5 + j * 3 + 6) % FEEDS.length);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) add(west, 0.92 + j * 0.98, 39.0 + i * 1.72, Math.PI / 2, 1.62, (i * 4 + j * 7 + 2) % FEEDS.length);
  return all;
}

function wall(list, map) {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index;
  for (const name of ['position', 'uv']) g.setAttribute(name, plane.attributes[name]);
  const put = (name, rows) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(rows.flat()), rows[0].length));
  put('place', list.map((s) => [s.x, s.y, s.z, s.turn]));
  put('size', list.map((s) => [s.wide, s.high]));
  put('own', list.map((s, i) => [s.feed, roll(i)]));
  g.instanceCount = list.length;
  return mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uMap: { value: map }, uFeeds: { value: FEEDS.map(([x, y]) => new THREE.Vector2(x, 3 - y)) } },
    vertexShader: /* glsl */`
      attribute vec4 place; attribute vec2 size, own; varying vec2 vUv, vOwn; varying vec3 vWorld, vN;
      void main() {
        vUv = uv; vOwn = own;
        vec2 p = position.xy * size; float s = sin(place.w), c = cos(place.w);
        vN = vec3(s, 0.0, c);
        vWorld = place.xyz + vec3(p.x * c, p.y, -p.x * s);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap, uNoise; uniform vec2 uFeeds[${FEEDS.length}]; varying vec2 vUv, vOwn; varying vec3 vWorld, vN;
      ${look.FINISH}
      void main() {
        vec2 dx = dFdx(vUv), dy = dFdy(vUv);
        bool big = vOwn.x < -0.5;
        // Skjermene bytter bilde nå og da, hver til sin tid, med litt snø imellom.
        float beat = uTime / (7.0 + 6.0 * vOwn.y) + vOwn.y * 17.0, turn = floor(beat), into = fract(beat) * (7.0 + 6.0 * vOwn.y);
        int feed = big ? 0 : int(mod(vOwn.x + turn * 3.0, ${FEEDS.length}.0));
        vec2 at = vUv;
        float tear = big ? 0.0 : smoothstep(0.35, 0.0, into);
        float roll_ = texture2D(uNoise, vec2(floor(at.y * 40.0) * 0.027, uTime * 1.7 + vOwn.y)).r - 0.5;
        at.x = clamp(at.x + roll_ * (0.004 + 0.5 * tear), 0.004, 0.996);
        at.y = clamp(at.y, 0.006, 0.994);
        vec2 from = big ? vec2(0.0, 2.0) : uFeeds[feed];
        float wide = big ? 2.0 : 1.0;
        vec3 c = textureGrad(uMap, (from + at * wide) / 4.0, dx * wide / 4.0, dy * wide / 4.0).rgb;
        float grey = dot(c, vec3(0.3, 0.55, 0.15));
        c = mix(vec3(grey), c, 0.72) * mix(vec3(1.0), vec3(0.82, 1.06, 1.0), 0.8);
        float close = 1.0 - smoothstep(1.5, 5.0, distance(vWorld, cameraPosition) / (big ? 2.6 : 1.0));
        c *= 1.0 - 0.28 * close * (0.5 + 0.5 * sin(vUv.y * (big ? 900.0 : 420.0)));
        c *= 0.93 + 0.12 * smoothstep(0.12, 0.0, abs(fract(vUv.y + uTime * 0.13 + vOwn.y) - 0.5));
        float snow = fract(sin(dot(floor(vUv * vec2(160.0, 90.0)) + floor(uTime * 24.0), vec2(12.9, 78.2))) * 437.5);
        c = mix(c, vec3(snow * 0.55), tear * 0.8);
        vec2 e = abs(vUv - 0.5) * 2.0;
        c *= 1.0 - 0.35 * dot(e * e * e, e);
        // Opptakslampa.
        vec2 lamp = (vUv - vec2(0.945, 0.9)) * vec2(16.0 / 9.0, 1.0);
        c = mix(c, vec3(1.6, 0.06, 0.04), smoothstep(0.036, 0.026, length(lamp)) * (0.35 + 0.65 * smoothstep(-0.2, 0.3, sin(uTime * 3.0))));
        c *= 1.05 + 0.25 * float(big);
        c *= smoothstep(1.0, 0.985, e.x) * smoothstep(1.0, 0.975, e.y);
        float far = distance(vWorld, cameraPosition);
        c = mix(c, uFogColour * 0.2, 0.55 * fogAmount(far));
        gl_FragColor = vec4(finish(c * step(0.0, dot(vN, cameraPosition - vWorld))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}

// Lyset fra skjermene på gulvet foran dem.
function spill() {
  const g = new THREE.PlaneGeometry(9.8, 13.6).rotateX(-Math.PI / 2).translate(21, 0.016, 43);
  return mesh(g, new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime; varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        float worn = 0.4 + 0.9 * texture2D(uNoise, p * 0.31).r;
        float flick = 0.9 + 0.1 * sin(uTime * 1.9) * sin(uTime * 3.1);
        vec3 c = vec3(0.34, 0.2, 0.07) * exp(-(50.0 - p.y) * 0.55) * smoothstep(5.0, 1.0, abs(p.x - 20.0)) * flick;
        c += vec3(0.05, 0.12, 0.13) * exp(-(26.0 - p.x) * 0.6);
        c += vec3(0.05, 0.12, 0.13) * exp(-(p.x - 16.0) * 0.6) * smoothstep(45.0, 43.0, p.y);
        gl_FragColor = vec4(c * worn * smoothstep(36.2, 37.5, p.y), 1.0);
        #include <colorspace_fragment>
      }`,
  }), 2);
}

// --- Alt sammen ---

export function buildStudio(group, { apes, monster, map }, light) {
  const nowhere = new THREE.Group();
  const spare = [];
  const make = (file, options = {}) => { const c = new Chimp(file, light, nowhere, { x: 0, z: 0, heading: 0, whole: true, ...options }); c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0); c.root.scale.setScalar(1); spare.push(c); return c; };
  const stretch = (chimp, name, ...size) => { chimp.figure.bones[name]?.scale.set(...size); };

  // De seks før deg. Den siste er nesten blitt et monster.
  const two = make(apes, { extra: 'hode' });
  const many = make(apes, { extra: 'armer' });
  const small = make(apes); stretch(small, 'Hode', 1.75, 1.75, 1.75); stretch(small, 'Bryst', 0.7, 0.7, 0.7);
  const long = make(apes); for (const s of ['L', 'R']) { stretch(long, `Overarm${s}`, 1.1, 1.8, 1.1); stretch(long, `Hånd${s}`, 1.7, 1.7, 1.7); }
  const thin = make(apes, { extra: 'arm' }); stretch(thin, 'Rygg', 0.8, 1.55, 0.8); for (const s of ['L', 'R']) stretch(thin, `Underarm${s}`, 0.8, 1.7, 0.8); stretch(thin, 'Hode', 0.75, 0.9, 0.9);
  const last = asleep(monster);
  const skin = pixels(last.map);
  { // monsteret får fargen i punktene, det også
    const { uv, position } = last.geometry.attributes;
    const rgb = Array.from({ length: position.count }, (_, i) => {
      const [u, v] = [uv.getX(i), uv.getY(i)].map((k) => k - Math.floor(k));
      return skin?.data ? skin.at(u, v) : [0.3, 0.3, 0.3];
    }).flat();
    last.geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  }
  const bodies = [two, many, small, long, thin].map((c) => sized(frozen(c.root), 1.25, 0.98));
  bodies.push(last.geometry);
  const items = TUBES.map(([x, z], i) => ({ place: [x, 1.45, z, roll(i + 3)], tint: WATER.map((c, k) => c * (i > 2 ? [1.5, 0.85, 0.5][k] : 1)) }));
  const tube = new THREE.CylinderGeometry(RADIUS, RADIUS, HIGH - LOW, 32, 1);
  const pane = new THREE.CylinderGeometry(RADIUS, RADIUS, HIGH - LOW, 32, 1, true);
  group.add(mesh(instanced(tube, items), behind()));
  group.add(mesh(together(bodies.map((g) => { for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'eye', 'color'].includes(n)) g.deleteAttribute(n); return g; }), { place: items.map((i) => i.place), tint: items.map((i) => i.tint) }), body(null)));

  // Metall: foten og lokket på glassene, rammene, hylla og båndet.
  const metal = [];
  const steel = '#3a4348';
  for (const [x, z] of TUBES) for (const g of [foot(), lid()]) metal.push(tinted(g.translate(x, 0, z), '#4d575c'));
  const list = screens();
  for (const s of list) {
    const [sin, cos] = [Math.sin(s.turn), Math.cos(s.turn)];
    metal.push(box(s.wide + 0.09, s.high + 0.09, 0.09, s.x - sin * 0.055, s.y, s.z - cos * 0.055, s.feed < 0 ? '#5a6468' : steel, s.turn));
  }
  for (let z = 37.24; z < 48; z += 1.72) metal.push(box(0.1, 3.3, 0.08, 25.93, 1.65, z, '#20272a'));
  for (let z = 38.14; z < 44; z += 1.72) metal.push(box(0.1, 3.3, 0.08, 16.07, 1.65, z, '#20272a'));
  for (const x of [16.2, 17.76, 22.24, 23.8]) metal.push(box(0.08, 3.3, 0.1, x, 1.65, 49.93, '#20272a'));
  // Tre stoler. En av dem står halvt snudd, som om noen nettopp gikk.
  for (const [x, z, turn] of [[18.3, 48.3, 0.3], [20.1, 48.2, -0.1], [22.2, 47.5, 2.2]]) {
    const at = (g, colour) => metal.push(tinted(g.rotateY(turn).translate(x, 0, z), colour));
    at(new THREE.CylinderGeometry(0.28, 0.32, 0.05, 20).translate(0, 0.03, 0), steel);
    at(new THREE.CylinderGeometry(0.04, 0.05, 0.46, 12).translate(0, 0.27, 0), '#6a757a');
    at(new THREE.CylinderGeometry(0.27, 0.23, 0.1, 20).translate(0, 0.53, 0), '#26343a');
    at(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 18, 1, true, -0.75, 1.5).translate(0, 1.02, -0.02).rotateY(Math.PI), '#26343a');
    at(new THREE.CylinderGeometry(0.33, 0.33, 0.92, 18, 1, true, -0.77, 1.54).translate(0, 1.02, -0.02).rotateY(Math.PI), '#4d575c');
  }
  // Hylla.
  const [sx, sz, sl] = [SHELF.x, SHELF.z, SHELF.long];
  metal.push(box(0.56, 0.06, sl, sx, 0.6, sz, '#5a6468'), box(0.5, 0.56, sl - 0.1, sx - 0.02, 0.29, sz, '#2a3236'), box(0.56, 0.05, sl, sx, 1.46, sz, steel), box(0.05, 0.9, sl, sx - 0.27, 1.03, sz, '#20272a'));
  // Båndet, og luka i hver ende.
  const [b0, b1] = BELT.x;
  metal.push(box(b1 - b0, 0.1, 0.62, (b0 + b1) / 2, 0.8, BELT.z, '#1a1f22'), box(b1 - b0, 0.16, 0.05, (b0 + b1) / 2, 0.8, BELT.z + 0.34, '#b98a2c'), box(b1 - b0, 0.16, 0.05, (b0 + b1) / 2, 0.8, BELT.z - 0.34, steel));
  for (let x = b0 + 0.3; x < b1; x += 1.1) metal.push(box(0.1, 0.78, 0.5, x, 0.39, BELT.z, steel));
  for (const x of [b0 - 0.1, b1 - 0.1]) metal.push(box(0.36, 0.86, 0.09, x, 1.24, BELT.z + 0.4, '#4d575c'), box(0.36, 0.86, 0.09, x, 1.24, BELT.z - 0.4, '#4d575c'), box(0.36, 0.1, 0.89, x, 1.68, BELT.z, '#b98a2c'), box(0.3, 0.8, 0.72, x + (x < 13 ? -0.06 : 0.1), 1.24, BELT.z, '#050607'));
  const fixed = metal.map((g) => (g.index ? g : (g.setIndex([...Array(g.attributes.position.count).keys()]), g)));

  // Beina i glassene: Ace, Pip, Kiki og Bo. Stoffet er det samme, og eye sier at de rister når noen drar i dem.
  const own = [apes, apes.friends?.[2], apes.friends?.[1], apes.friends?.[0]].map((file) => file ?? apes);
  const jars = own.map((_, i) => [sx + 0.02, 1.03, sz + (i - 1.5) * 0.7]);
  const legs = own.map((file, i) => {
    const { root, figure: { bones } } = make(file, { legs: true });
    root.updateMatrixWorld(true);
    // De henger rett ned, litt fra hverandre.
    for (const [side, k] of [['L', 1], ['R', -1]]) { point(bones, `Lår${side}`, `Legg${side}`, V(0.22 * k, -1, 0.12).normalize()); point(bones, `Legg${side}`, `Fot${side}`, V(0.06 * k, -1, -0.12).normalize()); }
    const g = sized(frozen(root, /^(Lår|Legg|Fot|Tå)/, 0.008), 0.52, 0.46).rotateY(Math.PI / 2).translate(...jars[i]);
    g.attributes.eye.array.fill(2); // over 1.5 lyser det nedenfra, fra lampa i foten
    return g;
  });
  for (const [x, , z] of jars) for (const [y, h] of [[0.67, 0.09], [1.37, 0.07]]) { const g = tinted(new THREE.CylinderGeometry(0.29, 0.29, h, 24).translate(x, y, z), '#77858b'); g.attributes.eye.array.fill(1); fixed.push(g); }
  const still = lit(together([...fixed, ...legs].map(only)), light);
  const stands = mesh(still, solid());
  group.add(stands);
  const jar = { items: jars.map(([x, y, z], i) => ({ place: [x, y, z, roll(i + 20)], tint: [0.16, 0.6, 0.5] })) };
  const cover = new THREE.CylinderGeometry(0.27, 0.27, 0.64, 28, 1, true);

  // Kosedyrene på båndet: oss fire, og ingen av dem har bein. Annenhver ligger i eske.
  const toys = [];
  const along = [];
  const many_ = Math.floor((b1 - b0) / STEP);
  const each = (b1 - b0) / many_;
  const dolls = own.map((file) => sized(frozen(make(file).root, null, 0.03), PLUSH, 0.5));
  for (let i = 0; i < many_; i++) {
    const y = 0.86;
    toys.push(dolls[i % 4].clone().translate(0, y + PLUSH / 2, BELT.z)); along.push([i * each]);
    if (i % 2) for (const g of [box(0.5, 0.56, 0.03, 0, y + 0.28, BELT.z - 0.24, '#e0a01c'), box(0.5, 0.03, 0.46, 0, y + 0.015, BELT.z, '#c2371f'), box(0.03, 0.56, 0.46, -0.25, y + 0.28, BELT.z, '#e0a01c'), box(0.03, 0.56, 0.46, 0.25, y + 0.28, BELT.z, '#e0a01c'), box(0.5, 0.07, 0.03, 0, y + 0.035, BELT.z + 0.24, '#c2371f')]) { toys.push(g); along.push([i * each]); }
  }
  const line = together(toys.map(only), { along });
  { // lyset måles midt på båndet
    const l = SIDES.map((s) => { const r = light.at((b0 + b1) / 2, 1.1, BELT.z + 0.3, ...s); return [0, 1, 2].map((k) => r[k] + r[k + 3] + r[k + 6]); });
    const n = line.attributes.normal;
    const out = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) [n.getX(i), n.getY(i), n.getZ(i)].forEach((v, axis) => { for (let k = 0; k < 3; k++) out[i * 3 + k] += v * v * (0.3 + l[axis * 2 + (v < 0 ? 1 : 0)][k]); });
    line.setAttribute('lamp', new THREE.BufferAttribute(out, 3));
  }
  const belt = mesh(line, solid(true));
  group.add(belt, wall(list, map), spill(), signs(light));
  group.add(mesh(instanced(pane, items), glass(), 1), mesh(instanced(cover, jar.items), glass(), 1));
  for (const c of spare) c.root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton?.dispose?.(); });

  return {
    list,
    update(delta, time, head, { tug = 0, dark = 0 } = {}) {
      belt.material.uniforms.uAt.value = (time * PACE) % (b1 - b0);
      stands.material.uniforms.uShake.value = tug;
      stands.material.uniforms.uDark.value = dark;
    },
    dispose() { group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); map.dispose(); },
  };
}

// Bare det alle formene har.
function only(g) {
  for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'eye'].includes(n)) g.deleteAttribute(n);
  return g;
}

// Skiltene: nummeret på hvert glass, LIVE over den store skjermen, og det som står på esken.
function signs() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 512 });
  const pen = canvas.getContext('2d');
  const [quads, uvs, index, own] = [[], [], [], []];
  const add = (text, row, [x, y, z], turn, wide, colour, back, bright = 0.6) => {
    const [px, py] = [(row % 2) * 256, Math.floor(row / 2) * 64];
    Object.assign(pen, { fillStyle: back }); pen.fillRect(px, py, 256, 64);
    Object.assign(pen, { fillStyle: colour, font: '900 44px ui-monospace, Menlo, monospace', textAlign: 'center', textBaseline: 'middle' });
    pen.fillText(text, px + 128, py + 35, 236);
    const [s, c, w, h, n] = [Math.sin(turn), Math.cos(turn), wide / 2, wide / 8, quads.length / 3];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { quads.push(x + a * w * c, y + b * h, z - a * w * s); uvs.push((px + (a > 0 ? 255 : 1)) / 512, 1 - (py + (b > 0 ? 1 : 63)) / 512); own.push(bright); }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  TUBES.forEach(([x, z], i) => { const turn = i < 3 ? 0 : Math.PI; add(`APE-${i + 1}`, i, [x, 0.2, z + 0.75 * Math.cos(turn)], turn, 0.56, '#7dffb8', '#0c1512'); });
  add('LIVE', 6, [20, 3.36, 49.74], Math.PI, 0.72, '#fff3ec', '#d4140c', 1.5);
  add('LEGS NOT INCLUDED', 7, [(BELT.x[0] + BELT.x[1]) / 2, 0.62, BELT.z + 0.36], 0, 1.7, '#141006', '#f0b429', 0.7);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(quads, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('own', new THREE.Float32BufferAttribute(own, 1));
  g.setIndex(index);
  const map = Object.assign(new THREE.CanvasTexture(canvas), { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
  return mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uMap: { value: map } }, side: THREE.DoubleSide,
    vertexShader: 'attribute float own; varying vec2 vUv; varying float vOwn, vFar; void main() { vUv = uv; vOwn = own; vFar = distance(position, cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; varying vec2 vUv; varying float vOwn, vFar;
      ${look.FINISH}
      void main() { gl_FragColor = vec4(finish(mix(texture2D(uMap, vUv).rgb * vOwn, uFogColour * 0.2, 0.6 * fogAmount(vFar))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}
