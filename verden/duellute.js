// Banene ute i Gun Ape PvP: øya, ruinbyen og jungelen. De er laget i kode og ikke tegnet i rombyggeren, så her gjøres de om til det duellbaner.js trenger:
// rutene man kan gå i, høyden på bakken, og alt som er i veien. Selve utseendet er det samme som i historien.
import * as THREE from 'three';
import { Bane, CELL, GRASS, LAMP_COLOURS, SIZE, cellIndex } from './bane.js';
import * as look from './flater.js';
import { Terrain } from './terreng.js';
import { opening, pool, rays, shineAround, specks } from './portaler.js';
import { Puffs, picture } from './ruinlys.js';
import { RICH } from './svake.js';

const WALL = 0.34;   // så tykke er murene på øya
const OPEN = 1.5;    // øynene må være under dette for at tak og dekk over deg ikke skal bli gulv
const FENCE = 42;    // z for piggtråden på øya. Stranden utenfor er ikke med
const SKY = 75;      // så langt unna er himmelen i jungelen
const STREET = 0.42; // rekkverket langs kanalen og rampen i byen

// De samme rutene som i et vanlig rom, der inside sier hvilke som er med.
function cut(style, inside) {
  const bane = new Bane();
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (inside((x + 0.5) * CELL, (y + 0.5) * CELL)) bane.floor[cellIndex(x, y)] = style;
  return bane;
}

// Stolper, trær og steiner er firkanter her, akkurat store nok til at du ikke går gjennom dem.
const post = ({ x, z, r, top }) => ({ x, z, turn: 0, wide: r * 1.8, deep: r * 1.8, high: top });
const slab = ([ax, az, bx, bz, top]) => {
  const turn = Math.atan2(az - bz, bx - ax); // cos og sin må med, ellers ser botene tvers gjennom muren
  return { x: (ax + bx) / 2, z: (az + bz) / 2, turn, cos: Math.cos(turn), sin: Math.sin(turn), wide: Math.hypot(bx - ax, bz - az) + WALL * 0.5, deep: WALL, high: top };
};

// Et helt hus. Veggene på kartet går langs rutene, og huset stikker litt utenfor dem. Muren er FACE tykk utenfor målene.
const FACE = 0.22;
const house = ({ x0, x1, z0, z1, high }) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, turn: 0, wide: x1 - x0 + 2 * FACE, deep: z1 - z0 + 2 * FACE, high });

// Portalen hjem, og den videre i Sandbox, der banen ikke har noen fra før.
export function portal(bane, group) {
  const set = { portal: opening({ to: bane.things.filter((o) => o.type === 'portal').map((o) => o.to) }), rays: rays(), specks: specks(), pool: pool() };
  for (const t of bane.things.filter((o) => o.type === 'portal')) {
    const [x, z] = [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL];
    const at = [x, bane.groundAt(x, z) + 1.3, z];
    const { rgb } = LAMP_COLOURS[t.colour];
    const door = look.billboards([{ place: [...at, set.portal.seed(t.to)], size: [2.3, 3.1], tint: [...rgb, 0] }], set.portal);
    const halo = shineAround(at, at[1] - 1.24, rgb, set);
    for (const m of [door, ...halo.children]) m.renderOrder = 3;
    group.add(door, halo);
  }
}

async function island() {
  const { map } = await import('./oya.js');
  const land = await map();
  const { earth } = land;
  const out = (x, z) => Math.hypot((x - 32) / 27, (z - 29) / 30);
  return {
    all: cut(3, (x, z) => z < FENCE && out(x, z) < 0.88 && earth(x, z) > -0.05),
    earth, open: true, air: 'oy', mood: 'by',
    walls: land.walls.map(slab),
    // Buret er ikke her, og det som står på stranden, er utenfor.
    posts: land.trunks.filter((t) => t.z < FENCE && Math.hypot(t.x - land.cage.x, t.z - land.cage.z) > 0.1).map(post),
    async build(renderer, bane) {
      const home = bane.things.find((t) => t.type === 'portal');
      land.things = [{ ...home }];
      land.duel = bane.duel; // så det ikke gror foran tavlene
      const world = await land.build(renderer);
      world.tunePortal(0);
      world.openPortal();
      return world;
    },
  };
}

// Byen rett innenfor den store porten: plassen foran muren, bunnen av parkeringshuset, kanalen og begynnelsen på motorveien.
async function city() {
  const { BLOCKS, map } = await import('./ruinby.js');
  const { buildWalls, wallBoxes } = await import('./duellby.js');
  const land = await map();
  const [CANAL, UP] = [{ x0: 42, x1: 46, z0: 44, z1: 58 }, { x0: 42, x1: 46, z0: 56, z1: 58, h0: -2.2, h1: 0, along: 'x' }];
  const ramp = land.pieces.find((p) => p.kind === 'vei' && p.z1 === 70);
  const low = Object.assign(Object.create(land), { trunks: [], pieces: [...land.pieces, { ...UP, solid: true, dug: true }] });
  const earth = (x, z) => low.floorFor(x, z, OPEN + Math.min(0, low.earth(x, z)));
  const within = (p, x, z) => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1;
  const all = cut(3, (x, z) => z > 34 && x > 2 && x < 62 && !BLOCKS.some((b) => within(b, x, z)) && !(x > CANAL.x0 && x < CANAL.x1 && z > CANAL.z1));
  const fences = [];
  const rail = (x, z, high) => fences.push({ x, z, turn: 0, wide: 0.16, deep: 2, low: high - 0.7, high: high + STREET, rail: true });
  for (let z = CANAL.z0 + 1; z < CANAL.z1; z += 2) { rail(CANAL.x0, z, 0.05); if (z < UP.z0) rail(CANAL.x1, z, 0.05); }
  for (let z = ramp.z0 + 3; z < SIZE * CELL; z += 2) for (const x of [ramp.x0, ramp.x1]) rail(x, z, Terrain.heightOf(ramp, x, z + 0.6));
  // Siden av rampene stopper deg nede på bakken. Ellers ble du løftet rett opp på dem.
  const sides = [];
  for (let x = UP.x0 + 0.25; x < UP.x1; x += 0.5) sides.push({ x, z: UP.z0 + 0.06, turn: 0, wide: 0.5, deep: 0.1, high: Terrain.heightOf(UP, x, UP.z0 + 1) - 0.05 });
  for (let z = ramp.z0 + 0.75; z < ramp.z0 + 2; z += 0.5) for (const [x, s] of [[ramp.x0, 1], [ramp.x1, -1]]) sides.push({ x: x + s * 0.06, z, turn: 0, wide: 0.1, deep: 0.5, high: Terrain.heightOf(ramp, x, z) - 0.05 });
  // Asfalten slutter litt over kanten av kanalen. En planke dekker sprekken.
  const lip = Math.max(...[42.2, 44, 45.8].map((x) => land.earth(x, CANAL.z0))) + 0.03;
  const shelter = new THREE.Vector3();
  return {
    all, earth, air: 'by', mood: 'by', fences, slopes: [UP, { x0: CANAL.x0, x1: CANAL.x1, z0: CANAL.z0 - 0.35, z1: CANAL.z0 + 0.45, h0: lip, h1: lip }], walls: [],
    posts: [...land.trunks.filter((t) => t.z > 34 && t.z < 65 && !BLOCKS.some((b) => within({ x0: b.x0 - 0.4, x1: b.x1 + 0.4, z0: b.z0 - 0.4, z1: b.z1 + 0.4 }, t.x, t.z))).map(post), ...sides, ...BLOCKS.filter((b) => b.z1 > 34 && b.z0 < SIZE * CELL).map(house), ...wallBoxes(earth)],
    roof(x, z) { land.eyes = () => shelter.y; shelter.y = earth(x, z) + 1; return land.ceilingAt(x, z); },
    async build(renderer, bane) {
      const world = await land.build(renderer);
      world.sea.mesh.removeFromParent(); // stranden er bak muren, og sjøen ville ellers ligget som et lokk over kanalen
      world.group.add(...buildWalls(world.mats, earth));
      if (RICH) world.group.add((await import('./banemerker.js')).fallen());
      portal(bane, world.group);
      return world;
    },
  };
}

// Avsagde stammer i den åpne delen av jungelen: x, z, tykkelse og høyde i meter. Høye nok til at en ape er helt skjult.
const STUBS = [[24.9, 40.9, 0.85, 1.45], [32.8, 40.4, 0.75, 1.6], [28.9, 44.6, 0.95, 1.4], [36.8, 47.6, 0.8, 1.5], [36.9, 39, 0.8, 1.35], [28.6, 51.2, 0.85, 1.55], [35, 53, 0.75, 1.4], [24.8, 34.9, 0.7, 1.6], [31.4, 24.9, 0.8, 1.45]].map(([x, z, r, high]) => ({ x, z, r, high }));

async function jungle({ range }) {
  const { Jungle, jungleMap, loadJungle, restJungle, rootsIn } = await import('./jungel.js');
  const all = jungleMap({ range });
  const { earthAt } = all;
  all.stubs = range ? [] : STUBS;
  const { place } = await import('./ruinby.js');
  const day = { at: (x, y, z, nx, ny) => new Float32Array(10).map((_, i) => (i < 3 ? [0.05, 0.08, 0.1][i] + [0.5, 0.42, 0.26][i] * (0.55 + 0.45 * ny) : 0)) };
  return {
    all: cut(GRASS, (x, z) => all.floorAt(Math.floor(x / CELL), Math.floor(z / CELL)) > 0), earth: (x, z) => Math.max(0, earthAt(x, z)), air: 'dag', mood: 'by', walls: [],
    // Stokken over stien er lav, og resten er stammer.
    posts: [...all.trunks.map((t) => post({ ...t, top: t.top + (t.log ? earthAt(t.x, t.z) : 0) })), ...rootsIn(all), ...all.stubs.map((t) => post({ ...t, top: earthAt(t.x, t.z) + t.high }))],
    async build(renderer, bane) {
      await Promise.all([loadJungle(renderer), picture('sand', { renderer })]);
      if (RICH && all.stubs.length) all.head = await import('./banemerker.js');
      const jungle = new Jungle(all);
      if (RICH && range) { const { fair } = await import('./tivoli.js'); fair(jungle); } // kveldstivoliet på skytebanen og i mesterskapet
      // Himmelen er laget for filmene, som ser lenger enn spillet gjør. Den er like fin når den er nærmere.
      const sky = jungle.group.children.find((m) => m.geometry.type === 'SphereGeometry' && m.geometry.parameters.radius > 200);
      sky?.geometry.translate(-31, 0, -35).scale(SKY / 260, SKY / 260, SKY / 260).translate(31, 0, 35);
      const group = new THREE.Group();
      const puffs = new Puffs(look.shared.uNoise, 20, [0.7, 0.72, 0.6]);
      group.add(jungle.group, puffs.mesh);
      portal(bane, group);
      return place(group, { mood: 'by', puffs, light: day, dispose() { jungle.uniforms.uShade.value?.dispose(); restJungle(); } });
    },
  };
}

export const LANDS = { oya: island, ruinbyen: city, jungelen: jungle, romning: async () => (await import('./romningsoy.js')).island() };
