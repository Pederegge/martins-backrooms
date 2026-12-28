// Huset i Be a thing: stue med peis, kjøkken, soverom, lekerom, spisestue og verksted rundt en gang, og en liten inngang i sør der du kommer inn.
// Formene og lyset er regnet ut på forhånd av verktoy/tinghus.py, etter planen i rom/tinghus.json. Tingene man kan gjøre seg til, settes ut i ting.js.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { Bane, CELL, HEIGHT, HOUSE, LAMP_COLOURS, cellIndex, edgeIndex } from './bane.js';
import * as look from './flater.js';
import { FLICKER_A, Light, STEADY } from './lys.js';
import { opening, pool, rays, shineAround, specks } from './portaler.js';
import { sameJson } from './samme.js';
import { stepsFrom } from './steder.js';
import { Motes } from './stov.js';
import { loadMaterials } from './verden.js';

const here = (path) => new URL(path, import.meta.url).href;
const { shared } = look;
const BRIGHT = 1.5;                        // hvor mye lyset fra bildene styrkes
const WALL = 0.1;                          // så langt inn i rommet står veggene
const [SILL, HEAD, HALF] = [0.98, 2.12, 0.6]; // vinduene, som i tinghus.py
const SUN = new THREE.Vector3(-0.8, 0.5, 0.62).normalize(); // veien mot sola
const SKY = [0.42, 0.5, 0.66];
const AIR = [0.36, 0.25, 0.16];
const PAPERS = ['stue', 'kjokken', 'soverom', 'lekerom', 'spisestue', 'verksted', 'gang'];
const FIRE = [1, 0.47, 0.16];

// Hvor blank og ujevn hver flate er.
const LOOKS = {
  fliser: { relief: 0.5, shine: 1.1 }, parkett: { relief: 0.5, shine: 1 }, tre: { relief: 0.35, shine: 0.7 }, murstein: { relief: 1.1, shine: 0.15 }, ting: { shine: 0.2 },
  ...Object.fromEntries(PAPERS.map((name) => [name, { relief: 0.25, shine: 0.1 }])),
};

export async function house() {
  const plan = await sameJson(here('./rom/tinghus.json'));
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
  const [ox, oz] = [ax * CELL, ay * CELL];
  const den = { x: ax + 6, y: ay + 9 };
  const start = { x: den.x, y: den.y + 1, turn: 0 };
  bane.things.push({ type: 'start', ...start }, { type: 'portal', x: den.x + 1, y: den.y + 1, colour: 'bla', turn: 3, to: 'martins-kart' });
  const steps = stepsFrom(bane, start);
  for (const c of inside) c.far = steps[cellIndex(c.x, c.y)];
  Object.assign(bane, {
    den, inside, spots: [], corners: [], friendly: true,
    fixed: plan.fixed.map((f) => ({ ...f, x: f.x + ox, z: f.z + oz })),
    windows: plan.windows.map(([kind, x, y]) => {
      const [vertical, before] = [kind === 'v', Boolean(kind === 'v' ? room(x - 1, y) : room(x, y - 1))];
      const into = before ? -1 : 1; // veien inn i huset
      return { x: ox + x * CELL + (vertical ? 0 : 1), z: oz + y * CELL + (vertical ? 1 : 0), into: vertical ? [into, 0] : [0, into] };
    }),
    lamps: plan.lamps.map(([x, z]) => ({ x: x + ox, z: z + oz })),
    fire: { x: plan.fire[0] + ox, z: plan.fire[1] + oz },
  });
  bane.build = (renderer) => build(bane, renderer, [ox, oz]);
  return bane;
}

const attribute = (geometry, name, values, size) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));

// Utsikten gjennom vinduene ligger uendelig langt unna, så den flytter seg riktig når du går forbi.
function view(windows) {
  const g = new THREE.BufferGeometry();
  const [at, index] = [[], []];
  for (const { x, z, into: [dx, dz] } of windows) {
    const [mx, mz, n] = [x - dx * 0.01, z - dz * 0.01, at.length / 3];
    for (const [u, y] of [[-HALF, SILL], [HALF, SILL], [HALF, HEAD], [-HALF, HEAD]]) at.push(mx + dz * u, y, mz - dx * u);
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  attribute(g, 'position', at, 3);
  g.setIndex(index);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...shared, uSun: { value: SUN } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uSun; uniform float uGain; varying vec3 vWorld;
      ${look.FINISH}
      // Åskanten i en retning. Jo lenger unna, jo lavere og blekere.
      float ridge(float a, float seed, float rough) { return (textureLod(uNoise, vec2(a * 0.16 + seed, seed), 2.0).r - 0.5) * 0.5 + (textureLod(uNoise, vec2(a * rough, seed * 1.7), 1.0).g - 0.5) * 0.09; }
      void main() {
        vec3 w = normalize(vWorld - cameraPosition);
        float up = w.y, a = atan(w.x, w.z), near = max(dot(w, uSun), 0.0);
        vec3 c = mix(vec3(1.25, 0.72, 0.4), vec3(0.34, 0.5, 0.86), smoothstep(-0.02, 0.55, up));
        c += vec3(1.5, 0.85, 0.4) * (pow(near, 6.0) * 0.4 + pow(near, 90.0) * 1.6);
        vec2 q = w.xz / (abs(up) + 0.22);
        float cloud = smoothstep(0.5, 0.74, texture2D(uNoise, q * 0.09 + uTime * 0.0012).r * 0.7 + texture2D(uNoise, q * 0.27 - uTime * 0.0008).g * 0.36);
        c = mix(c, vec3(1.35, 0.95, 0.74) * (0.75 + 0.6 * near), 0.75 * cloud * smoothstep(0.02, 0.2, up));
        float far = 0.10 + ridge(a, 0.21, 0.6), mid = 0.03 + ridge(a, 0.57, 1.1), close = -0.06 + ridge(a, 0.83, 2.6);
        c = mix(c, vec3(0.44, 0.38, 0.56), smoothstep(0.004, -0.004, up - far));
        c = mix(c, vec3(0.17, 0.25, 0.2), smoothstep(0.004, -0.004, up - mid));
        c = mix(c, vec3(0.16, 0.22, 0.07) * (0.8 + 0.7 * texture2D(uNoise, vec2(a * 3.0, up * 4.0)).b), smoothstep(0.006, -0.006, up - close));
        gl_FragColor = vec4(finish(c * min(uGain, 1.0)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}

// Sola står lavt i sørvest og skinner inn gjennom vinduene på den siden. Støvet i lufta gjør at man ser det.
function beams(windows) {
  const g = new THREE.BufferGeometry();
  const [at, edge, index] = [[], [], []];
  for (const { x, z, into: [dx, dz] } of windows) {
    if (dx * SUN.x + dz * SUN.z > -0.3) continue;
    for (let i = 0; i < 5; i++) {
      const u = (i / 4 - 0.5) * 2 * (HALF - 0.12);
      const n = at.length / 3;
      for (const [y, t] of [[SILL, 0], [SILL, 1], [HEAD, 1], [HEAD, 0]]) {
        const long = t * 2.9;
        at.push(x + dx * WALL + dz * u - SUN.x * long, y - SUN.y * long, z + dz * WALL - dx * u - SUN.z * long);
        edge.push(t, y === SILL ? 0 : 1, i / 5 + x * 0.13 + z * 0.07);
      }
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  }
  attribute(g, 'position', at, 3);
  attribute(g, 'edge', edge, 3);
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 edge; varying vec3 vEdge, vWorld; void main() { vEdge = edge; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime, uGain; varying vec3 vEdge, vWorld;
      void main() {
        float across = smoothstep(0.0, 0.2, vEdge.y) * smoothstep(1.0, 0.8, vEdge.y), along = smoothstep(0.0, 0.05, vEdge.x) * pow(1.0 - vEdge.x, 1.4);
        float dust = 0.45 + 0.9 * texture2D(uNoise, vWorld.xy * 0.22 + vWorld.z * 0.15 + uTime * vec2(0.006, -0.009)).r;
        float close = smoothstep(0.25, 1.1, distance(vWorld, cameraPosition)) * smoothstep(0.0, 0.05, vWorld.y);
        gl_FragColor = vec4(vec3(1.0, 0.68, 0.36) * 0.05 * across * along * dust * close * min(uGain, 1.0), 1.0);
      }`,
  }));
  mesh.renderOrder = 6;
  return mesh;
}

let files = null;
function load(renderer) {
  files ??= (async () => {
    const loader = new THREE.TextureLoader();
    const picture = async (name) => {
      const map = await loader.loadAsync(here(`./bilder/tinghus-${name}.webp`));
      const baked = name === 'lys' || name === 'blink';
      Object.assign(map, { flipY: false, colorSpace: baked ? THREE.NoColorSpace : THREE.SRGBColorSpace });
      // Lysbildene trenger ikke mindre utgaver av seg selv, og da smitter ikke lyset mellom flatene.
      if (baked) Object.assign(map, { generateMipmaps: false, minFilter: THREE.LinearFilter });
      else map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      if (!baked && name !== 'ting') map.wrapS = map.wrapT = THREE.RepeatWrapping;
      return [name, map];
    };
    const [gltf, ...maps] = await Promise.all([new GLTFLoader().loadAsync(here('./modeller/tinghus.glb')), ...[...Object.keys(LOOKS), 'lys', 'blink'].map(picture)]);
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
    const g = o.geometry.clone();
    // Alt lyset som flakker her, kommer fra peisen.
    const many = g.attributes.position.count;
    for (const which of ['tintA', 'tintB']) g.setAttribute(which, new THREE.BufferAttribute(new Uint8Array(many * 3).map((_, i) => FIRE[i % 3] * 255), 3, true));
    const mesh = new THREE.Mesh(g, look.surface(maps[name], { baked: [maps.lys, maps.blink], tinted: true, dirt: 0.12, ...LOOKS[name] }));
    mesh.name = name;
    shell.add(mesh);
  });
  group.add(view(bane.windows), beams(bane.windows));

  const { fire } = bane;
  const flames = look.billboards([[-0.15, 0.42, 0.5], [0.13, 0.4, 0.46], [0, 0.6, 0.64]].map(([x, wide, high], i) => ({ place: [fire.x + x, 0.13 + high / 2, fire.z - 0.13 + 0.03 * i, 0.17 + i * 0.31], size: [wide, high] })), look.flame());
  flames.renderOrder = 5;
  group.add(flames);

  // Portalen hjem.
  const set = { portal: opening({ to: ['martins-kart'] }), rays: rays(), specks: specks(), pool: pool() };
  const home = bane.things.find((t) => t.type === 'portal');
  const [px, pz] = [(home.x + 0.5) * CELL, (home.y + 0.5) * CELL];
  const { rgb } = LAMP_COLOURS[home.colour];
  const door = look.billboards([{ place: [px, 1.3, pz, set.portal.seed(home.to)], size: [2.3, 3.1], tint: [...rgb, 0] }], set.portal);
  const halo = shineAround([px, 1.3, pz], 0.02, rgb, set);
  for (const m of [door, ...halo.children]) m.renderOrder = 12;
  group.add(door, halo);

  // Det figurene og tingene får lys av: lampene, vinduene og ilden.
  const light = new Light(bane);
  const lamp = { down: null, corners: [[0, 0]] };
  for (const { x, z } of bane.lamps) light.sources.push({ ...lamp, x, z, y: 1.95, rgb: [1, 0.76, 0.48], group: STEADY, power: 5.2, soft: 2.4, reach: 9 });
  for (const { x, z, into: [dx, dz] } of bane.windows) {
    const sunny = dx * SUN.x + dz * SUN.z < -0.3;
    light.sources.push({ ...lamp, x: x + dx * 0.4, z: z + dz * 0.4, y: 1.5, rgb: sunny ? [1, 0.72, 0.42] : SKY, group: STEADY, power: sunny ? 3 : 1.7, soft: 1.6, reach: 6.5 });
  }
  light.sources.push({ ...lamp, x: fire.x, z: fire.z + 0.45, y: 0.5, rgb: FIRE, group: FLICKER_A, power: 3.4, soft: 1.3, reach: 6.5 });

  const motes = new Motes(bane, group);
  const dry = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); // ikke noe vann her
  dry.needsUpdate = true;
  let safe = false;
  let dim = 0;
  return {
    group, light, sun: { day: 0, low: 1, night: 0, update() {}, use() {}, reset() {} }, murk: null, arena: null, night: 0, path: [], alarm: 0,
    setAlarm() {}, setPower() {}, showWay() {}, setSafe(on) { safe = on; }, setDim(much) { dim = much; }, openPortal() {}, closePortal() {}, morning() {},
    use() {
      Object.assign(shared.uPools, { value: dry });
      shared.uGround.value = null;
      shared.uFogColour.value.setRGB(...AIR, THREE.LinearSRGBColorSpace);
      shared.uShade.value.set(1.02, 0.98, 1.02);
      shared.uGrade.value.set(1.03, 1, 0.96);
      for (const name of ['uDay', 'uMoon', 'uDeep', 'uSunOn']) shared[name].value = 0;
    },
    update(time, delta, head) {
      shared.uTime.value = time;
      if (head) { shared.uHead.value.copy(head); motes.update(delta, head, 0, !safe && dim < 0.5); }
      shared.uFog.value = safe ? 0 : 0.012;
      shared.uAmbient.value.setRGB(0.1, 0.085, 0.075, THREE.LinearSRGBColorSpace).multiplyScalar((safe ? 2.4 : 1) * (1 - dim));
      shared.uGain.value = BRIGHT * (1 - dim);
      const fired = 0.86 + 0.09 * Math.sin(time * 5.3) + 0.05 * Math.sin(time * 8.1 + 1); // under to blink i sekundet
      shared.uLevels.value.set(1, fired, fired, fired);
    },
    dispose() {
      group.traverse((o) => { o.geometry?.dispose(); if (o.parent === shell) o.material.dispose(); });
      dry.dispose();
      for (const map of Object.values(maps)) map.dispose();
      bane.thaw();
    },
  };
}
