// Det store dypet: svermene av glassmaneter, det kjempestore som ligger på bunnen, og fallet ned i vannet.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { coarse } from './grovt.js';
import { CELL, SEA, SIZE } from './bane.js';
import * as look from './flater.js';
import { Massive } from './massiv.js';
import { SeaDoor } from './sjodor.js';
import { rollC as roll } from './smaatt.js';

export const DROP = 25;       // så høyt over vannet du slippes, i meter

// Skjelettet, apehodet, det havarerte skipet og porten. colour er lyset der, og reach er hvor langt det når.
const FAR = 24; // meter unna før de store tingene på bunnen tegnes med færre flater
const WHALE = { colour: [0.12, 0.75, 0.95], reach: 13 };
const IDOL = { colour: [0.95, 0.34, 0.75], reach: 21, lamp: [-1.2, 4.2, 2.6] };
const WRECK = { colour: [0.35, 1, 0.6], reach: 13 };
const GATE = { colour: [0.2, 1, 0.45], reach: 10 };

// relics er stedene til skjelettet, hodet og vraket. Perlene har hver sin farge, og ligger ved et av dem eller for seg selv, se sinkPearls.
function places(bane) {
  const at = (t) => { const [x, z] = [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL]; return new THREE.Vector3(x, -bane.deepAt(x, z), z); };
  const pearls = bane.things.filter((t) => t.type === 'perle' && !t.borne).map((t, i) => ({ kind: { colour: glowOf(i) }, at: at(t) }));
  const gate = bane.things.find((t) => t.type === 'portal');
  const relics = bane.relics?.map(at) ?? pearls.map((p) => p.at);
  return { pearls, relics, gate: gate && { kind: GATE, at: at(gate) } };
}

// --- Svermene ---

function swarmShape() {
  const bell = new THREE.SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const threads = [0, 1, 2].map((i) => new THREE.PlaneGeometry(0.1, 3, 1, 3).translate(0, -1.4, 0).rotateY((i / 3) * Math.PI).translate(0.3 * Math.cos(i * 2.1), 0, 0.3 * Math.sin(i * 2.1)));
  return mergeGeometries([bell, ...threads]);
}

// Hvor mye manetene lyser. De slukner når en ål våkner.
export const hush = { value: 1 };

// Hver sverm driver samlet, og hver manet pulserer for seg selv. Kommer du nær, viker de unna.
const swarmLook = () => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uHush: hush }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`
    uniform float uTime, uFog, uHush;
    attribute vec4 place, off; attribute vec3 tint;
    varying vec3 vLight;
    void main() {
      float s = off.w, t = uTime * (0.8 + 0.4 * fract(s * 3.0)) + s * 40.0;
      vec3 p = position;
      float squeeze = sin(t * 2.0 + p.y * 0.6);
      p.xz *= 1.0 + 0.2 * squeeze * smoothstep(0.9, 0.0, p.y);
      p.xz += max(0.0, -p.y) * 0.22 * vec2(sin(t * 0.9 + p.y * 1.4), cos(t * 0.7 + p.y * 1.2));
      float drift = uTime * 0.05 + place.w * 6.283;
      vec3 heart = place.xyz + vec3(sin(drift) * 3.0, sin(drift * 1.7) * 1.1, cos(drift * 0.8) * 3.0);
      float turn = uTime * 0.07 + s * 0.6;
      vec3 o = vec3(off.x * cos(turn) - off.z * sin(turn), off.y + 0.35 * sin(t * 0.33) + 0.05 * squeeze, off.x * sin(turn) + off.z * cos(turn));
      vec3 centre = heart + o;
      vec3 away = centre - cameraPosition;
      float d = length(away);
      centre += away / max(d, 0.01) * 1.6 * smoothstep(2.6, 0.3, d);
      vec3 at = centre + p * (0.05 + 0.09 * fract(s * 11.0)) * uHush;
      vec3 n = normalize(normal);
      float rim = 1.0 - abs(dot(n, normalize(at - cameraPosition)));
      float bell = step(-0.2, position.y);
      // De lyser lenger enn vannet ellers slipper gjennom, så du ser svermene som stjerner langt der borte.
      float reach = exp(-pow(d * uFog * 0.6, 1.3));
      float pulse = 0.7 + 0.3 * sin(uTime * 0.8 + place.w * 20.0 + off.y);
      vLight = tint * (bell * (0.25 + 0.95 * rim * rim) + (1.0 - bell) * 0.3 * smoothstep(-3.0, 0.0, position.y)) * reach * pulse * smoothstep(0.25, 0.8, d) * mix(0.25, 1.0, smoothstep(0.8, 4.0, d)) * uHush; // tett på er de tynne som glass
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vLight;
    void main() {
      gl_FragColor = vec4(vLight, 1.0);
      #include <colorspace_fragment>
    }`,
});

// Et lite lysskjær per manet, så en sverm langt unna blir en tåke av lys.
const glowLook = () => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uHush: hush }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`
    uniform float uTime, uFog, uHush;
    attribute vec4 off; attribute vec4 place2; attribute vec3 tint;
    varying vec3 vLight;
    void main() {
      float s = off.w, drift = uTime * 0.05 + place2.w * 6.283, turn = uTime * 0.07 + s * 0.6;
      vec3 heart = place2.xyz + vec3(sin(drift) * 3.0, sin(drift * 1.7) * 1.1, cos(drift * 0.8) * 3.0);
      vec3 at = heart + vec3(off.x * cos(turn) - off.z * sin(turn), off.y, off.x * sin(turn) + off.z * cos(turn));
      float d = distance(at, cameraPosition);
      vLight = uHush * tint * 0.32 * exp(-pow(d * uFog * 0.6, 1.3)) * smoothstep(2.0, 6.0, d);
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      gl_PointSize = clamp(420.0 / d, 3.0, 60.0);
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vLight;
    void main() {
      float r = distance(gl_PointCoord, vec2(0.5));
      gl_FragColor = vec4(vLight * (smoothstep(0.5, 0.0, r) * 0.35 + smoothstep(0.12, 0.0, r)), 1.0);
      #include <colorspace_fragment>
    }`,
});

function swarms(bane, { pearls, gate }) {
  const start = bane.start();
  const from = new THREE.Vector3((start.x + 0.5) * CELL, -5, (start.y + 0.5) * CELL);
  const hearts = [];
  // Svermene ligger som en sti av lys fra der du faller i, og ned til hver perle.
  for (const { kind, at } of pearls) for (const k of [0.36, 0.72, 0.98]) hearts.push({ at: from.clone().lerp(at.clone().setY(at.y + (k > 0.9 ? 5.5 : 4)), k), rgb: kind.colour, many: k > 0.9 ? 26 : 14, wide: k > 0.9 ? 4.5 : 2.6 });
  hearts.push({ at: from.clone().setY(-7), rgb: [0.4, 0.7, 1], many: 30, wide: 5 });
  const [place, off, tint] = [[], [], []];
  let n = 5;
  for (const h of hearts) {
    const phase = roll(n++);
    for (let i = 0; i < h.many; i++) {
      const a = roll(n++) * Math.PI * 2;
      const r = h.wide * Math.sqrt(roll(n++));
      place.push(h.at.x, h.at.y, h.at.z, phase);
      off.push(Math.cos(a) * r, (roll(n++) - 0.5) * h.wide, Math.sin(a) * r, roll(n++));
      const pale = 0.25 * roll(n++);
      tint.push(...h.rgb.map((c) => c * (1 - pale) + pale));
    }
  }
  const count = off.length / 4;
  const shape = swarmShape();
  const g = new THREE.InstancedBufferGeometry();
  g.index = shape.index;
  for (const name of ['position', 'normal']) g.setAttribute(name, shape.attributes[name]);
  for (const [name, data, size] of [['place', place, 4], ['off', off, 4], ['tint', tint, 3]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(data), size));
  g.instanceCount = count;
  const p = new THREE.BufferGeometry();
  p.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
  for (const [name, data, size] of [['place2', place, 4], ['off', off, 4], ['tint', tint, 3]]) p.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  return [new THREE.Mesh(g, swarmLook()), new THREE.Points(p, glowLook())].map((m) => { m.frustumCulled = false; m.name = 'sverm'; return m; });
}

// --- Det som ligger på bunnen ---
// Formene er laget på forhånd av verktoy/dypet.py. Fargen i hjørnene sier hvor lyst det er, hvor mye lys som slipper til,
// hva det er laget av, og hvor mye det lyser av seg selv.

let files;
export function loadDeep() {
  return (files ??= (async () => {
    const loader = new THREE.TextureLoader();
    const picture = async (path) => Object.assign(await loader.loadAsync(new URL(path, import.meta.url).href), { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
    const [gltf, stone, rust, bone] = await Promise.all([new GLTFLoader().loadAsync(new URL('./modeller/dypet.glb', import.meta.url).href), ...['by-betong', 'by-rust', 'by-puss'].map((name) => picture(`./bilder/${name}.webp`))]);
    const shapes = Object.fromEntries(gltf.scene.children.map((mesh) => [mesh.name, mesh.geometry]));
    return { shapes, stone, rust, bone };
  })().catch((error) => { files = null; throw error; }));
}

// size er hvor mange meter bildet dekker, og blocks er høyden på steinblokkene det er murt av.
const relic = (kind, at, { map, size = 2, colour = [1, 1, 1], blocks = 0, metal = false, grown = 1, eyes = false }) => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uMap: { value: map }, uSize: { value: 1 / size }, uGrown: { value: grown }, uTint: { value: new THREE.Vector3(...colour) }, uGlow: { value: new THREE.Vector3(...kind.colour) }, uFrom: { value: at }, uReach: { value: kind.reach } },
  defines: { ...(blocks && { BLOCKS: blocks.toFixed(2) }), ...(metal && { METAL: '' }), ...(eyes && { EYES: '' }) },
  side: metal ? THREE.DoubleSide : THREE.FrontSide,
  vertexShader: /* glsl */`
    attribute vec4 color;
    varying vec4 vMade; varying vec3 vWorld, vN, vAt, vFlat;
    void main() { vMade = color; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vAt = position; vFlat = normal; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise, uMap; uniform vec3 uGlow, uFrom, uTint; uniform float uReach, uSize, uFine, uGrown;
    varying vec4 vMade; varying vec3 vWorld, vN, vAt, vFlat;
    ${look.FINISH}
    ${look.AROUND}
    void main() {
      vec3 n = normalize(vN); vec3 view = vWorld - cameraPosition; float d = length(view); view /= d;
      if (!gl_FrontFacing) n = -n;
      // Bildet legges på fra tre kanter, så det ikke trekkes ut noe sted.
      vec3 side = pow(abs(normalize(vFlat)), vec3(4.0)); side /= side.x + side.y + side.z;
      vec3 skin = texture2D(uMap, vAt.zy * uSize).rgb * side.x + texture2D(uMap, vAt.xz * uSize).rgb * side.y + texture2D(uMap, vAt.xy * uSize).rgb * side.z;
      vec4 big = texture2D(uNoise, vAt.xz * 0.085 + vAt.y * vec2(0.11, 0.06));
      vec4 small = texture2D(uNoise, vAt.xy * 0.31 + vAt.zz * vec2(0.23, 0.17));
      float grey = dot(skin, vec3(0.333)), open = vMade.g * vMade.g, bulge = grey * 0.022 + small.g * 0.05, joint = 0.0;
      #ifdef BLOCKS // fugene mellom steinblokkene, forskjøvet for hver rad
        float row = vAt.y / BLOCKS + 0.12 * big.r, line = floor(row);
        vec2 wall = side.x > side.z ? vAt.zy : vAt.xy;
        float across = wall.x / (BLOCKS * 1.7) + 0.5 * mod(line, 2.0) + 0.06 * small.r;
        float gap = min(abs(fract(row + 0.5) - 0.5) * BLOCKS, abs(fract(across + 0.5) - 0.5) * BLOCKS * 1.7 + side.y);
        joint = smoothstep(0.045, 0.012, gap) * (1.0 - vMade.b);
        bulge -= joint * 0.05;
        grey *= 0.88 + 0.24 * fract(sin(line * 7.3 + floor(across) * 3.1) * 43.7);
      #endif
      #ifdef METAL // plater rundt hele skroget
        float out_ = length(vAt.xz), ring = out_ / 1.25, turn = atan(vAt.z, vAt.x) * (out_ > 5.6 ? 7.003 : 3.5014);
        float seam = min(abs(fract(ring) - 0.5) * 1.25, abs(fract(turn / 3.14159 + 0.25 * mod(floor(ring + 0.5), 2.0)) - 0.5) * out_ * (out_ > 5.6 ? 0.449 : 0.897));
        joint = smoothstep(0.03, 0.008, seam) * step(vMade.b, 0.75);
        bulge -= joint * 0.03;
        float plate = fract(sin(floor(ring + 0.5) * 5.1 + floor(turn / 3.14159 + 0.25 * mod(floor(ring + 0.5), 2.0)) * 2.7) * 91.3);
      #endif
      // Ujevnhetene i bildet vrir flaten, så lyset fester seg i dem.
      float close = smoothstep(11.0, 4.0, d) * uFine * step(vMade.b, 0.75);
      if (close > 0.0) {
        vec3 px = dFdx(vWorld), py = dFdy(vWorld), r1 = cross(py, n), r2 = cross(n, px);
        float det = dot(px, r1);
        vec3 slope = (dFdx(bulge) * r1 + dFdy(bulge) * r2) * sign(det) / max(abs(det), 1e-7);
        n = normalize(n - clamp(slope, -1.4, 1.4) * close);
      }
      vec3 base = skin / max(dot(skin, vec3(0.333)), 0.04) * mix(0.16, grey, 0.8) * uTint * vMade.r * 1.5;
      // Alger og avleiringer der lyset kommer til ovenfra, og små koraller i flekker.
      float top = smoothstep(-0.1, 0.75, n.y), grown = smoothstep(0.42, 0.62, big.g + 0.22 * top + 0.12 * small.r - 0.05) * (1.0 - step(0.2, vMade.a)) * uGrown;
      base = mix(base, vec3(0.055, 0.095, 0.04) * (0.6 + 1.3 * small.g), 0.8 * grown);
      base = mix(base, vec3(0.3, 0.11, 0.09) * (0.5 + small.g), 0.75 * smoothstep(0.6, 0.68, texture2D(uNoise, vAt.zx * 0.19 + vAt.y * 0.27).r) * (1.0 - grown));
      base = mix(base, vec3(0.2, 0.18, 0.13) * (0.7 + 0.5 * small.g), 0.6 * smoothstep(0.7, 0.95, n.y) * smoothstep(0.4, 0.6, big.b + 0.1));
      base *= 1.0 - 0.75 * joint;
      vec3 to = uFrom - vWorld; float far = length(to); to /= far;
      float fall = pow(max(1.0 - far / uReach, 0.0), 1.5);
      float light = (0.16 + 0.95 * max(dot(n, to), 0.0)) * fall * 2.6;
      // Alt du er helt inntil, ser du litt av, og kantene fanger lyset ovenfra.
      float facing = max(dot(n, -view), 0.0), mine = 0.3 * facing / (1.0 + 0.1 * d * d), rim = pow(1.0 - facing, 3.0);
      vec2 w = vWorld.xz * 0.17 + vWorld.y * vec2(0.19, 0.12);
      float net = texture2D(uNoise, w + uTime * vec2(0.013, 0.009)).r - texture2D(uNoise, w.yx * 1.3 - uTime * vec2(0.011, 0.015)).g;
      float dance = pow(max(1.0 - abs(net) * 6.0, 0.0), 2.0) * max(n.y, 0.0);
      vec3 c = base * open * (uGlow * light * (1.0 + 0.9 * dance) + vec3(0.7, 0.9, 1.0) * mine + vec3(0.05, 0.13, 0.17) * (1.0 + uDeep) * (0.25 + max(n.y, 0.0)) * (1.0 + 2.0 * dance));
      c += uGlow * rim * open * (0.012 + 0.1 * fall) * (0.3 + small.g);
      #ifdef METAL
        float bare = (1.0 - grown) * (0.35 + 0.65 * plate) * open, rough = 0.3 + 0.5 * small.g;
        if (vMade.b > 0.75) { c *= 0.25; bare = open; rough = 0.1; }
        c += bare * (0.06 + 0.3 * rim) * (min(around(reflect(view, n), rough), 1.0) * 0.8 + uGlow * pow(max(dot(reflect(view, n), to), 0.0), 14.0) * fall * 1.6);
      #endif
      c += uGlow * smoothstep(0.35, 0.75, vMade.a) * (0.9 + 0.4 * sin(uTime * 0.9 + vWorld.x));
      #ifdef EYES // to kuler dypt inne i hodet, med smale pupiller
        vec3 eye = vec3(abs(vAt.x) - 1.16, vAt.y - 5.46, vAt.z - 2.08);
        float pupil = smoothstep(0.75, 1.15, length(eye.xy / vec2(0.09, 0.3)));
        c += uGlow * smoothstep(0.56, 0.5, length(eye)) * pupil * (0.35 + 0.9 * exp(-dot(eye.xy, eye.xy) * 9.0)) * (1.0 + 0.2 * sin(uTime * 0.9));
      #endif
      c *= exp(-pow(d * uFog * 0.72, 1.35));
      gl_FragColor = vec4(finish(inSea(c, vWorld)), 1.0);
      #include <colorspace_fragment>
    }`,
});

// Steiner på bunnen, samlet i ett stykke.
function rocks(bane, shapes) {
  const bed = (x, z) => SEA + (bane.abyss?.extra(x, z) ?? 0); // også utenfor kartet
  const cells = [...bane.things.filter((t) => ['perle', 'portal', 'bobler'].includes(t.type)), ...(bane.relics ?? [])];
  const out = [];
  for (let i = 0; i < 90; i++) {
    const [x, y] = [2 + 28 * roll(i + 0.1), 2 + 28 * roll(i + 0.7)];
    if (!bane.floorAt(Math.floor(x), Math.floor(y)) || cells.some((t) => Math.hypot(t.x + 0.5 - x, t.y + 0.5 - y) < 2.4) || (bane.sleeper && Math.hypot(bane.sleeper.x + 0.5 - x, bane.sleeper.y + 0.5 - y) < 6)) continue;
    const size = 0.35 + 2.1 * roll(i + 0.4) ** 3;
    out.push(shapes[`stein${i % 4}`].clone().scale(size * 1.15, size * 0.85, size).rotateY(roll(i) * 6).translate(x * CELL, size * 0.15 - bed(x * CELL, y * CELL), y * CELL));
  }
  // Noen i stupene også. Selve fjellet er i grop.js.
  for (let i = 0; bane.abyss && i < 70; i++) {
    const [x, y] = [1.5 + 29 * roll(i + 0.17), 5 + 20 * roll(i + 0.57)];
    if (bane.abyss.flat(x * CELL, y * CELL, 1.6)) continue;
    const size = 0.5 + 1.5 * roll(i + 0.37) ** 2;
    out.push(shapes[`stein${i % 4}`].clone().scale(size * 1.3, size * 0.7, size).rotateY(roll(i) * 6).translate(x * CELL, -size * 0.1 - bed(x * CELL, y * CELL), y * CELL));
  }
  // Noen store utenfor kartet, så bunnen ikke ser ut til å ta slutt.
  for (let i = 0; i < 34; i++) {
    const [x, y] = [-7 + 46 * roll(i + 0.23), -7 + 46 * roll(i + 0.83)];
    if (bane.floorAt(Math.floor(x), Math.floor(y))) continue;
    const size = 0.8 + 3.2 * roll(i + 0.43) ** 2;
    out.push(shapes[`stein${i % 4}`].clone().scale(size * 1.15, size * 0.85, size).rotateY(roll(i) * 6).translate(x * CELL, size * 0.15 - bed(x * CELL, y * CELL), y * CELL));
  }
  return out;
}

export function buildDeep(bane, { shapes, stone, rust, bone }) {
  const all = places(bane);
  const out = [];
  const set = (kind, shape, made, at, turn, { shift = [0, 0], tilt = [0, 0], lift = 0 } = {}) => {
    const mesh = new THREE.Mesh(shapes[shape], relic(kind, at.clone().add(new THREE.Vector3(...(kind.lamp ?? [0, 1.8, 0]))), made));
    mesh.position.set(at.x + shift[0], at.y + lift, at.z + shift[1]);
    mesh.rotation.set(tilt[0], turn, tilt[1], 'YXZ');
    out.push(mesh);
  };
  const [a, b, c] = all.relics;
  if (a) set(WHALE, 'hval', { map: bone, size: 1.3, colour: [1.75, 1.65, 1.35], grown: 0.35 }, a, 0.5);
  // Hodet ser mot der du kommer fra, og det er plass til en perle foran munnen.
  if (b) {
    const from = bane.start();
    const turn = Math.atan2((from.x + 0.5) * CELL - b.x, (from.y + 0.5) * CELL - b.z);
    set(IDOL, 'hode', { map: stone, size: 2.6, blocks: 1.25, eyes: true }, b, turn, { shift: [Math.sin(turn) * -6.6, Math.cos(turn) * -6.6], tilt: [0.03, 0.07] });
  }
  if (c) set(WRECK, 'vrak', { map: rust, size: 2.2, metal: true, colour: [1.3, 1.3, 1.3], grown: 0.5 }, c, 2.4, { shift: [-3.2, -4.4], tilt: [0.12, 0.44], lift: 3.1 });
  if (all.gate) set(GATE, 'port', { map: stone, size: 1.8 }, all.gate.at, 0, { shift: [0, -0.6] });
  const stones = rocks(bane, shapes);
  const cliffs = bane.abyss?.cliffs(SEA, 0, SIZE * CELL) ?? [];
  const rocky = relic(WHALE, new THREE.Vector3(0, 900, 0), { map: stone, size: 2, colour: [0.8, 0.85, 0.85] });
  if (stones.length) out.push(new THREE.Mesh(mergeGeometries(stones), rocky));
  // Alt som ligger på bunnen, er fast. Hendene stopper også mot det.
  bane.massive = new Massive(out, cliffs.map((g) => new THREE.Mesh(g)));
  // Langt unna tar vannet detaljene, så da er vraket, skjelettet, hodet og porten lettere å tegne.
  for (const [i, mesh] of out.entries()) {
    if (!(mesh.geometry.index?.count > 40000) || mesh.material === rocky) continue; // steinene ligger overalt
    const far = new THREE.LOD();
    far.position.copy(mesh.position);
    far.quaternion.copy(mesh.quaternion);
    mesh.position.set(0, 0, 0);
    mesh.rotation.set(0, 0, 0);
    far.addLevel(mesh, 0).addLevel(new THREE.Mesh(coarse(mesh.geometry, 2), mesh.material), FAR, 0.05);
    out[i] = far;
  }
  if (cliffs.length) out.push(new THREE.Mesh(mergeGeometries(cliffs), rocky));
  bane.solidAt = (x, y, z) => bane.massive.touches(x, y, z, 0.05);
  if (all.gate) {
    bane.seaDoor = new SeaDoor(all.gate.at, relic(GATE, all.gate.at.clone().add(new THREE.Vector3(0, 2.6, 2.4)), { map: rust, size: 1.6, colour: [1.5, 1.2, 0.8], grown: 0.5 }), bane.things.filter((t) => t.type === 'perle').map((_, i) => glowOf(i)));
    out.push(bane.seaDoor.group);
  }
  out.push(...swarms(bane, all), moon());
  return out;
}

// Månen over havet, bak drivende skyer. Den er alt du har å styre etter der oppe.
function moon() {
  const at = new THREE.Vector3(...look.MOON).normalize().multiplyScalar(70);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0;
      gl_Position = cameraPosition.y > -0.07 ? projectionMatrix * viewMatrix * vec4(mat3(modelMatrix) * position + cameraPosition + vec3(${at.toArray().map((c) => c.toFixed(2)).join(', ')}), 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec2 vUv;
      void main() {
        float r = length(vUv);
        float cloud = texture2D(uNoise, vUv * vec2(0.35, 0.7) + vec2(uTime * 0.004, 0.0)).r * 0.65 + texture2D(uNoise, vUv * vec2(0.9, 1.7) - vec2(uTime * 0.006, 0.0)).g * 0.35;
        float disc = smoothstep(0.158, 0.15, r) * (0.65 + 0.5 * texture2D(uNoise, vUv * 1.3 + 0.2).b);
        float halo = 0.2 * pow(max(1.0 - r, 0.0), 2.6);
        vec3 c = vec3(0.62, 0.74, 0.8) * (disc * (0.35 + 0.65 * smoothstep(0.66, 0.45, cloud)) + halo * (0.35 + 1.2 * smoothstep(0.35, 0.7, cloud)));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.lookAt(at.negate());
  mesh.frustumCulled = false;
  return mesh;
}

// --- Fallet ---

// Regn og skyer du faller forbi, så du kjenner farten i magen.
export class Plunge {
  constructor(scene, at) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.position.copy(at);
    const lines = [];
    for (let i = 0; i < 260; i++) {
      const a = roll(i) * Math.PI * 2;
      const r = 0.9 + 6 * roll(i + 0.3) ** 1.4;
      const y = roll(i + 0.6) * (DROP + 6);
      const long = 0.25 + 0.7 * roll(i + 0.8);
      lines.push(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a) * r, y + long, Math.sin(a) * r);
    }
    this.rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)), new THREE.LineBasicMaterial({ color: 0x8fc4d8, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    const clouds = [];
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const r = 2.6 + 4.5 * roll(i + 0.2);
      clouds.push({ place: [Math.cos(a) * r, 2 + (i / 26) * DROP, Math.sin(a) * r, roll(i)], size: [7, 3.2], tint: [0.16, 0.22, 0.26, 0] });
    }
    this.clouds = look.billboards(clouds.map((c) => ({ ...c, place: [c.place[0] + at.x, c.place[1] + at.y, c.place[2] + at.z, c.place[3]] })), cloudLook());
    this.clouds.position.copy(at).negate();
    // Boblene rundt deg når du slår gjennom flaten.
    const seeds = Array.from({ length: 200 * 3 }, () => Math.random());
    this.foam = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(seeds, 3)), new THREE.ShaderMaterial({
      uniforms: { uAge: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        uniform float uAge; varying float vA;
        void main() {
          float a = position.x * 6.283, r = 0.35 + 2.4 * position.y * (0.4 + uAge * 0.5);
          vec3 p = cameraPosition + vec3(cos(a + uAge) * r, (position.z - 0.65) * 3.5 + uAge * (1.0 + 2.2 * fract(position.x * 9.0)), sin(a + uAge) * r);
          vA = smoothstep(2.6, 0.6, uAge) * smoothstep(0.0, 0.1, uAge) * smoothstep(0.25, 0.7, distance(p, cameraPosition));
          vec4 v = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * v;
          gl_PointSize = clamp((14.0 + 30.0 * fract(position.y * 13.0)) / max(-v.z, 0.3), 2.0, 60.0);
        }`,
      fragmentShader: /* glsl */`
        varying float vA;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p);
          if (r > 1.0) discard;
          gl_FragColor = vec4(vec3(0.5, 0.85, 0.95) * (0.08 + 0.7 * pow(r, 5.0) + 0.8 * smoothstep(0.3, 0.0, distance(p, vec2(-0.35)))) * vA * 0.7, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.clouds.renderOrder = this.rain.renderOrder = 2; // over havflaten, ellers skjærer kanten av den gjennom skyene
    this.foam.frustumCulled = this.rain.frustumCulled = false;
    this.foam.visible = false;
    this.group.add(this.rain, this.clouds, this.foam);
    scene.add(this.group);
  }

  // age er sekunder siden du traff vannet, eller under 0 mens du faller.
  update(age, height) {
    this.rain.visible = this.clouds.visible = age < 0;
    this.rain.material.opacity = 0.4 * Math.min(1, height / 5);
    this.foam.visible = age >= 0;
    this.foam.material.uniforms.uAge.value = Math.max(0, age);
  }

  dispose() {
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.scene.remove(this.group);
  }
}

// Skyer med eget, svakt lys. Røyken ellers i spillet tar fargen fra tåka, og den er nesten svart her.
export const cloudLook = () => new THREE.ShaderMaterial({
  uniforms: look.shared, transparent: true, depthWrite: false,
  vertexShader: /* glsl */`
    uniform float uTime;
    ${look.BILLBOARD}
    void main() {
      vUv = uv; vSeed = place.w; vTint = tint;
      vec3 at = facing(place.xyz, position.xy * size, true);
      vNear = smoothstep(0.6, 3.0, vDist) * smoothstep(26.0, 12.0, vDist);
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; uniform float uTime; varying vec2 vUv; varying vec4 vTint; varying float vSeed, vNear;
    void main() {
      float n = texture2D(uNoise, vUv * vec2(0.6, 0.35) + vSeed * 7.0 + uTime * 0.01).r;
      float a = smoothstep(0.5, 0.05, distance(vUv, vec2(0.5))) * smoothstep(0.3, 0.75, n) * vNear * 0.8;
      gl_FragColor = vec4(vTint.rgb * (0.4 + n), a);
      #include <colorspace_fragment>
    }`,
});

// En tynn søyle av lys som står opp fra hver perle, så du ser hvor du skal helt fra overflaten.
export function beacon(x, z, rgb, deep = SEA) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.9, deep - 1.5, 14, 1, true).translate(x, -deep / 2 - 0.4, z), new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uTint: { value: new THREE.Vector3(...rgb) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; varying vec3 vWorld, vOut; void main() { vUv = uv; vWorld = position; vOut = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uTint; uniform float uTime, uFog; varying vec2 vUv; varying vec3 vWorld, vOut;
      void main() {
        vec3 to = vWorld - cameraPosition; float d = length(to);
        float thin = pow(abs(dot(normalize(vOut), to / d)), 3.0);
        float ray = 0.35 + texture2D(uNoise, vec2(vUv.x * 2.0, vUv.y * 0.6 - uTime * 0.05)).r;
        gl_FragColor = vec4(uTint * thin * ray * pow(1.0 - vUv.y, 1.2) * smoothstep(0.02, 0.24, vUv.y) * 0.2 * exp(-pow(d * uFog * 0.5, 1.3)) * smoothstep(0.6, 9.0, d), 1.0); // tynn når du er framme, så du ser perlen
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}
const COLOURS = [WHALE.colour, IDOL.colour, WRECK.colour, [1, 0.6, 0.18], [0.6, 0.42, 1]]; // en farge for hver perle
export const glowOf = (i) => COLOURS[i] ?? WHALE.colour;
