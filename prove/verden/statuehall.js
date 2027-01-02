// Statuehallen i Be a statue: en rund hall under en kuppel, fire åpne ganger rundt den og en sal i hvert hjørne, med en liten inngang i sør der du kommer inn.
// Formene og lyset er regnet ut på forhånd av verktoy/statuehall.py, etter planen i rom/statuehall.json. Statuene settes ut i statuer.js.
// Lyset kan slås av og på med lights(). Da er det bare månen gjennom takvinduene igjen.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { Bane, CELL, HOUSE, LAMP_COLOURS, cellIndex, edgeIndex } from './bane.js';
import * as look from './flater.js';
import { DOME, opened, panes, upper } from './kuppelsal.js';
import { FLICKER_A, Light, STEADY } from './lys.js';
import { Furniture } from './moebler.js';
import { opening, pool, rays, shineAround, specks } from './portaler.js';
import { sameJson } from './samme.js';
import { stepsFrom } from './steder.js';
import { RICH } from './svake.js';
import { Motes } from './stov.js';
import { loadMaterials } from './verden.js';

const here = (path) => new URL(path, import.meta.url).href;
const { shared } = look;
const BRIGHT = 1.5;                                   // hvor mye lyset fra bildene styrkes
const MOON = new THREE.Vector3(-0.34, 1, 0.24).normalize(); // veien mot månen, som i statuehall.py
const PALE = [0.42, 0.6, 1];                          // fargen på måneskinnet
const AIR = [0.2, 0.17, 0.15];
const [HOLE, OPEN, TOP] = [0.7, 1.5, 6.5];             // takvinduene og det runde vinduet i kuppelen
const NIGHT = 0.02;                                   // så mye er igjen av lampene når de er av
export const GLOBE = { y: 4.42, r: 0.3 };              // kula som den store apen holder

// Hvor blank og ujevn hver flate er.
const LOOKS = {
  gulv: { relief: 0.25, shine: 1.5, gloss: 0.5 }, parkett: { relief: 0.5, shine: 1.1 }, stein: { relief: 0.6, shine: 0.2 }, marmor: { relief: 0.15, shine: 0.9 },
  rod: { relief: 0.25, shine: 0.25 }, bla: { relief: 0.25, shine: 0.25 }, ting: { shine: 0.5 },
};
const PICTURES = { parkett: 'tinghus-parkett' };

export async function hall() {
  const plan = await sameJson(here('./rom/statuehall.json'));
  const bane = new Bane();
  const [ax, ay] = plan.at;
  const { rows } = plan;
  const room = (x, y) => { const r = rows[y]?.[x]; return r && r !== '.' ? r : null; };
  const open = new Set();
  for (const [kind, x, y, many] of plan.doors) for (let i = 0; i < many; i++) open.add(kind === 'v' ? `v${x},${y + i}` : `h${x + i},${y}`);
  const inside = [];
  rows.forEach((row, y) => [...row].forEach((r, x) => {
    if (r === '.') return;
    bane.floor[cellIndex(ax + x, ay + y)] = HOUSE;
    if (r !== 'E') inside.push({ x: ax + x, y: ay + y, room: r });
    if (room(x - 1, y) && room(x - 1, y) !== r && !open.has(`v${x},${y}`)) bane.wallV[edgeIndex(ax + x, ay + y)] = 1;
    if (room(x, y - 1) && room(x, y - 1) !== r && !open.has(`h${x},${y}`)) bane.wallH[edgeIndex(ax + x, ay + y)] = 1;
  }));
  for (const [kind, x, y, many] of plan.screens) for (let i = 0; i < many; i++) if (kind === 'v') bane.wallV[edgeIndex(ax + x, ay + y + i)] = 1; else bane.wallH[edgeIndex(ax + x + i, ay + y)] = 1;
  const [ox, oz] = [ax * CELL, ay * CELL];
  const den = { x: ax + 5, y: ay + 11 };
  const start = { x: den.x, y: den.y + 1, turn: 0 };
  bane.things.push({ type: 'start', ...start }, { type: 'portal', x: den.x + 1, y: den.y + 1, colour: 'bla', turn: 3, to: 'martins-kart' });
  const steps = stepsFrom(bane, start);
  for (const c of inside) c.far = steps[cellIndex(c.x, c.y)];
  const [mx, mz] = [plan.middle[0] + ox, plan.middle[1] + oz];
  const block = (x, z, wide, high, more = {}) => ({ x, z, turn: 0, wide, deep: wide, high, ...more });
  const ring = Array.from({ length: plan.columns }, (_, k) => { const a = (k + 0.5) / plan.columns * 2 * Math.PI; return block(mx + (plan.ring + 0.14) * Math.cos(a), mz + (plan.ring + 0.14) * Math.sin(a), 0.48, 3.4, { turn: -a, slim: true }); });
  bane.furniture = new Furniture([
    ...ring, block(mx, mz, 2.3, 4), ...[0, 1].map((k) => ({ ...block(mx, mz, 3.5, 0.9), turn: k * Math.PI / 4, open: true })),
    ...[[3, 3], [19, 3], [3, 19], [19, 19]].map(([x, z]) => block(x + ox, z + oz, 1.42, 0.9)),
    ...plan.palms.map(([x, z]) => block(x + ox, z + oz, 0.62, 1.2)), ...plan.pedestals.map(([x, z]) => block(x + ox, z + oz, 0.44, 0.94)),
  ]);
  const placed = (list) => list.map(([x, z]) => ({ x: x + ox, z: z + oz }));
  Object.assign(bane, { den, inside, spots: [], corners: [], friendly: true, middle: { x: mx, z: mz, r: 2.3 }, lamps: placed(plan.lamps), skylights: placed(plan.skylights), pedestals: placed(plan.pedestals) });
  bane.build = (renderer) => build(bane, renderer, [ox, oz]);
  return bane;
}

const attribute = (geometry, name, values, size) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
const flat = 'varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';

// Nattehimmelen i takvinduene. Den ligger uendelig langt unna, så månen står stille når du går.
function sky(bane) {
  const [at, index] = [[], []];
  const quad = (points) => { const n = at.length / 3; for (const p of points) at.push(...p); for (let i = 1; i < points.length - 1; i++) index.push(n, n + i, n + i + 1); };
  if (RICH) panes(bane.middle, at, index);
  else for (const { x, z } of bane.skylights) quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + u * HOLE, 3.78, z + v * HOLE]));
  if (!RICH) quad(Array.from({ length: 40 }, (_, i) => [bane.middle.x + OPEN * Math.cos(i / 20 * Math.PI), TOP + 0.33, bane.middle.z + OPEN * Math.sin(i / 20 * Math.PI)]));
  const g = new THREE.BufferGeometry();
  attribute(g, 'position', at, 3);
  g.setIndex(index);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...shared, uMoonAt: { value: MOON } }, side: THREE.DoubleSide, vertexShader: flat,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uMoonAt; uniform vec4 uLevels; uniform float uGain; varying vec3 vWorld;
      ${look.FINISH}
      void main() {
        vec3 w = normalize(vWorld - cameraPosition);
        float near = max(dot(w, uMoonAt), 0.0), off = acos(min(near, 1.0));
        vec3 c = mix(vec3(0.03, 0.06, 0.16), vec3(0.012, 0.022, 0.075), smoothstep(0.3, 1.0, w.y));
        vec2 q = w.xz / (abs(w.y) + 0.2);
        vec2 cell = floor(q * 26.0), in_ = fract(q * 26.0) - 0.5;
        float r = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5);
        c += vec3(0.9, 0.95, 1.1) * step(0.86, r) * smoothstep(0.13 * r, 0.0, length(in_ - 0.5 * vec2(fract(r * 91.0) - 0.5, fract(r * 57.0) - 0.5))) * (0.75 + 0.25 * sin(uTime * 1.7 + r * 60.0));
        float cloud = smoothstep(0.45, 0.8, texture2D(uNoise, q * 0.16 + uTime * 0.0016).r * 0.7 + texture2D(uNoise, q * 0.45 - uTime * 0.001).g * 0.35);
        c = mix(c, vec3(0.07, 0.1, 0.19) + vec3(0.4, 0.45, 0.55) * pow(near, 14.0), 0.8 * cloud);
        float disc = smoothstep(0.105, 0.098, off);
        c = mix(c, vec3(1.25, 1.25, 1.12) * (0.72 + 0.4 * texture2D(uNoise, q * 2.6).g), disc * (1.0 - 0.5 * cloud));
        c += vec3(0.35, 0.45, 0.7) * (0.4 * exp(-off * 11.0) + 0.05 * exp(-off * 3.0));
        gl_FragColor = vec4(finish(c * (0.35 + 0.65 * uLevels.y) * min(uGain, 1.0)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}

// Måneskinnet i støvet under takvinduene. Synes bare når lampene er av.
function beams(bane) {
  const [at, edge, index] = [[], [], []];
  const shaft = (x, y, z, half, many, top = y) => {
    [x, z, y] = [x + MOON.x / MOON.y * (top - y), z + MOON.z / MOON.y * (top - y), top]; // lyset treffer gulvet på samme sted, selv om det kommer høyere fra
    for (let k = 0; k < 2; k++) for (let i = 0; i < many; i++) {
      const u = ((i + 0.5) / many - 0.5) * 2 * half;
      const n = at.length / 3;
      const long = (y - 0.02) / MOON.y;
      const wide = half === OPEN ? Math.sqrt(OPEN * OPEN - u * u) : half;
      for (const [v, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
        const [px, pz] = k ? [u, v * wide] : [v * wide, u];
        at.push(x + px - MOON.x * long * t, y - MOON.y * long * t, z + pz - MOON.z * long * t);
        edge.push(v * 0.5 + 0.5, t, x * 0.13 + z * 0.31 + i * 0.2 + k * 0.4);
      }
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  };
  for (const { x, z } of bane.skylights) shaft(x, 3.6, z, HOLE, 2, RICH ? 8.6 : 3.6);
  shaft(bane.middle.x, TOP, bane.middle.z, OPEN, 3, RICH ? DOME.y + 2 : TOP);
  const g = new THREE.BufferGeometry();
  attribute(g, 'position', at, 3);
  attribute(g, 'edge', edge, 3);
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 edge; varying vec3 vEdge, vWorld; void main() { vEdge = edge; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime, uGain; uniform vec4 uLevels; varying vec3 vEdge, vWorld;
      void main() {
        float across = smoothstep(0.0, 0.3, vEdge.x) * smoothstep(1.0, 0.7, vEdge.x), along = (1.0 - 0.75 * vEdge.y) * smoothstep(0.0, 0.16, vEdge.y) * smoothstep(0.92, 0.6, abs(normalize(vWorld - cameraPosition).y));
        float dust = 0.45 + 0.9 * texture2D(uNoise, vWorld.xy * 0.2 + vWorld.z * 0.17 + uTime * vec2(0.005, -0.008)).r;
        float close = smoothstep(0.3, 1.4, distance(vWorld, cameraPosition));
        gl_FragColor = vec4(vec3(0.42, 0.6, 1.0) * 0.075 * across * along * dust * close * max(0.0, uLevels.y - 0.5) * 2.0 * min(uGain, 1.0), 1.0);
      }`,
  }));
  mesh.renderOrder = 6;
  return mesh;
}

// Kula som den store apen holder. Den er den sterkeste lampa her, og slukner sammen med de andre.
function globe({ x, z }) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(GLOBE.r, 32, 20).translate(x, GLOBE.y, z), new THREE.ShaderMaterial({
    uniforms: shared, vertexShader: flat.replace('varying vec3 vWorld;', 'varying vec3 vWorld, vN;').replace('vWorld = position;', 'vWorld = position; vN = normal;'),
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec4 uLevels; uniform float uGain; varying vec3 vWorld, vN;
      ${look.FINISH}
      void main() {
        vec3 eye = normalize(cameraPosition - vWorld), n = normalize(vN);
        float face = max(dot(n, eye), 0.0), edge = 1.0 - face;
        float swirl = texture2D(uNoise, vec2(atan(n.x, n.z) * 0.32 + uTime * 0.006, n.y * 0.55)).r;
        vec3 on = mix(vec3(1.3, 0.8, 0.36), vec3(1.7, 1.42, 0.95), smoothstep(0.1, 0.9, face)) * (0.86 + 0.3 * swirl);
        vec3 off = vec3(0.03, 0.05, 0.09) + vec3(0.25, 0.4, 0.7) * edge * edge * edge + 0.05 * swirl + vec3(0.6, 0.7, 0.9) * pow(max(dot(reflect(-eye, n), normalize(vec3(-0.34, 1.0, 0.24))), 0.0), 60.0);
        gl_FragColor = vec4(finish(mix(off, on, smoothstep(0.0, 1.0, uLevels.x)) * min(uGain, 1.0)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  return mesh;
}

let files = null;
function load(renderer) {
  files ??= (async () => {
    const loader = new THREE.TextureLoader();
    const picture = async (name) => {
      const map = await loader.loadAsync(here(`./bilder/${PICTURES[name] ?? `statuehall-${name}`}.webp`));
      const baked = name === 'lys' || name === 'blink';
      Object.assign(map, { flipY: false, colorSpace: baked ? THREE.NoColorSpace : THREE.SRGBColorSpace });
      // Lysbildene trenger ikke mindre utgaver av seg selv, og da smitter ikke lyset mellom flatene.
      if (baked) Object.assign(map, { generateMipmaps: false, minFilter: THREE.LinearFilter });
      else map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      if (!baked && name !== 'ting') map.wrapS = map.wrapT = THREE.RepeatWrapping;
      return [name, map];
    };
    const [gltf, ...maps] = await Promise.all([new GLTFLoader().loadAsync(here('./modeller/statuehall.glb')), ...[...Object.keys(LOOKS), 'lys', 'blink'].map(picture)]);
    return { gltf, maps: Object.fromEntries(maps) };
  })();
  files.catch(() => { files = null; });
  return files;
}

async function build(bane, renderer, [ox, oz]) {
  const [{ gltf, maps }] = await Promise.all([load(renderer), loadMaterials(renderer)]);
  for (const map of Object.values(maps)) { renderer.initTexture(map); await new Promise((next) => setTimeout(next)); } // ett om gangen, så det ikke hakker
  bane.freeze();
  const group = new THREE.Group();
  const shell = new THREE.Group();
  shell.position.set(ox, 0, oz);
  group.add(shell);
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const { name } = o.material;
    const g = RICH ? opened(o.geometry.clone(), bane.middle, [ox, oz]) : o.geometry.clone();
    const many = g.attributes.position.count;
    for (const which of ['tintA', 'tintB']) g.setAttribute(which, new THREE.BufferAttribute(new Uint8Array(many * 3).map((_, i) => PALE[i % 3] * 255), 3, true));
    const mesh = new THREE.Mesh(g, look.surface(maps[name], { baked: [maps.lys, maps.blink], tinted: true, dirt: 0.06, ...LOOKS[name] }));
    mesh.name = name;
    shell.add(mesh);
  });
  const shafts = beams(bane);
  group.add(sky(bane), shafts, globe(bane.middle));
  if (RICH) group.add(upper(bane.middle));

  // Portalen hjem.
  const set = { portal: opening({ to: ['martins-kart'] }), rays: rays(), specks: specks(), pool: pool() };
  const home = bane.things.find((t) => t.type === 'portal');
  const [px, pz] = [(home.x + 0.5) * CELL, (home.y + 0.5) * CELL];
  const { rgb } = LAMP_COLOURS[home.colour];
  const door = look.billboards([{ place: [px, 1.3, pz, set.portal.seed(home.to)], size: [2.3, 3.1], tint: [...rgb, 0] }], set.portal);
  const halo = shineAround([px, 1.3, pz], 0.02, rgb, set);
  for (const m of [door, ...halo.children]) m.renderOrder = 12;
  group.add(door, halo);

  // Det apene og statuene får lys av: lampene og kula, og månen gjennom takvinduene.
  const light = new Light(bane);
  const lamp = { down: null, corners: [[0, 0]] };
  for (const { x, z } of bane.lamps) light.sources.push({ ...lamp, x, z, y: 2.4, rgb: [1, 0.76, 0.48], group: STEADY, power: 5.6, soft: 2, reach: 8 });
  light.sources.push({ ...lamp, x: bane.middle.x, z: bane.middle.z, y: GLOBE.y, rgb: [1, 0.84, 0.58], group: STEADY, power: 14, soft: 3, reach: 11 });
  for (const { x, z } of bane.skylights) light.sources.push({ ...lamp, x: x - MOON.x * 1.2, z: z - MOON.z * 1.2, y: 2.6, rgb: PALE, group: FLICKER_A, power: 2.6, soft: 1.8, reach: 7 });
  light.sources.push({ ...lamp, x: bane.middle.x - MOON.x * 2, z: bane.middle.z - MOON.z * 2, y: 4.6, rgb: PALE, group: FLICKER_A, power: 9, soft: 4, reach: 10 });

  const motes = new Motes(bane, group);
  const dry = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); // ikke noe vann her
  dry.needsUpdate = true;
  let [safe, dim, on, want] = [false, 0, 1, 1];
  return {
    group, light, sun: { day: 0, low: 1, night: 0, update() {}, use() {}, reset() {} }, murk: null, arena: null, night: 0, path: [], alarm: 0,
    setAlarm() {}, setPower() {}, showWay() {}, setSafe(is) { safe = is; }, setDim(much) { dim = much; }, openPortal() {}, closePortal() {}, morning() {},
    // Lampene av eller på. now er med en gang.
    lights(lit, now = false) { want = lit ? 1 : 0; if (now) on = want; },
    get lit() { return on; },
    use() {
      Object.assign(shared.uPools, { value: dry });
      shared.uGround.value = null;
      shared.uFogColour.value.setRGB(...AIR, THREE.LinearSRGBColorSpace);
      shared.uShade.value.set(0.98, 0.99, 1.05);
      shared.uGrade.value.set(1.03, 1, 0.96);
      for (const name of ['uDay', 'uMoon', 'uDeep', 'uSunOn']) shared[name].value = 0;
    },
    update(time, delta, head) {
      shared.uTime.value = time;
      on += Math.max(-delta * 2.2, Math.min(delta * 3.2, want - on)); // de blekner fort ut, og tennes fortere
      if (head) { shared.uHead.value.copy(head); motes.update(delta, head, 0, !safe && dim < 0.5); }
      shafts.visible = on < 0.5;
      const lit = NIGHT + (1 - NIGHT) * on * on;
      const moon = 1.9 - 1.6 * on; // øynene venner seg til mørket
      shared.uFog.value = safe ? 0 : 0.012;
      shared.uAmbient.value.setRGB(0.03 + 0.07 * on, 0.045 + 0.045 * on, 0.1 - 0.025 * on, THREE.LinearSRGBColorSpace).multiplyScalar((safe ? 2.4 : 1) * (1 - dim));
      shared.uGain.value = BRIGHT * (1 - dim);
      shared.uLevels.value.set(lit, moon, moon, 0);
    },
    dispose() {
      group.traverse((o) => { o.geometry?.dispose(); if (o.parent === shell) o.material.dispose(); });
      dry.dispose();
      for (const map of Object.values(maps)) map.dispose();
      bane.thaw();
    },
  };
}
