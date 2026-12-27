// Banene ute i Gun Ape PvP: øya, ruinbyen og jungelen. De er laget i kode og ikke tegnet i rombyggeren, så her gjøres de om til det duellbaner.js trenger:
// rutene man kan gå i, høyden på bakken, og alt som er i veien. Selve utseendet er det samme som i historien.
import * as THREE from 'three';
import { Bane, CELL, GRASS, LAMP_COLOURS, SIZE, cellIndex } from './bane.js';
import * as look from './flater.js';
import { Terrain } from './terreng.js';
import { opening, pool, rays, shineAround, specks } from './portaler.js';
import { Puffs, picture } from './ruinlys.js';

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
const slab = ([ax, az, bx, bz, top]) => ({ x: (ax + bx) / 2, z: (az + bz) / 2, turn: Math.atan2(az - bz, bx - ax), wide: Math.hypot(bx - ax, bz - az) + WALL * 0.5, deep: WALL, high: top });

// Portalen hjem, og den videre i Sandbox, der banen ikke har noen fra før.
function portal(bane, group) {
  const set = { portal: opening(), rays: rays(), specks: specks(), pool: pool() };
  for (const t of bane.things.filter((o) => o.type === 'portal')) {
    const [x, z] = [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL];
    const at = [x, bane.groundAt(x, z) + 1.3, z];
    const { rgb } = LAMP_COLOURS[t.colour];
    const door = look.billboards([{ place: [...at, 0.4], size: [2.3, 3.1], tint: [...rgb, 0] }], set.portal);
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
  // Asfalten slutter litt over kanten av kanalen. En planke dekker sprekken.
  const lip = Math.max(...[42.2, 44, 45.8].map((x) => land.earth(x, CANAL.z0))) + 0.03;
  const shelter = new THREE.Vector3();
  return {
    all, earth, air: 'by', mood: 'by', fences, slopes: [UP, { x0: CANAL.x0, x1: CANAL.x1, z0: CANAL.z0 - 0.35, z1: CANAL.z0 + 0.45, h0: lip, h1: lip }], walls: [],
    posts: land.trunks.filter((t) => t.z > 34 && t.z < 65 && !BLOCKS.some((b) => within({ x0: b.x0 - 0.4, x1: b.x1 + 0.4, z0: b.z0 - 0.4, z1: b.z1 + 0.4 }, t.x, t.z))).map(post),
    roof(x, z) { land.eyes = () => shelter.y; shelter.y = earth(x, z) + 1; return land.ceilingAt(x, z); },
    async build(renderer, bane) {
      const world = await land.build(renderer);
      world.sea.mesh.removeFromParent(); // stranden er bak muren, og sjøen ville ellers ligget som et lokk over kanalen
      portal(bane, world.group);
      return world;
    },
  };
}

async function jungle() {
  const { Jungle, jungleMap, loadJungle, restJungle, rootsIn } = await import('./jungel.js');
  const all = jungleMap();
  const { earthAt } = all;
  const { place } = await import('./ruinby.js');
  const day = { at: (x, y, z, nx, ny) => new Float32Array(10).map((_, i) => (i < 3 ? [0.05, 0.08, 0.1][i] + [0.5, 0.42, 0.26][i] * (0.55 + 0.45 * ny) : 0)) };
  return {
    all: cut(GRASS, (x, z) => all.floorAt(Math.floor(x / CELL), Math.floor(z / CELL)) > 0), earth: (x, z) => Math.max(0, earthAt(x, z)), air: 'dag', mood: 'by', walls: [],
    // Stokken over stien er lav, og resten er stammer.
    posts: [...all.trunks.map((t) => post({ ...t, top: t.top + (t.log ? earthAt(t.x, t.z) : 0) })), ...rootsIn(all)],
    async build(renderer, bane) {
      await Promise.all([loadJungle(renderer), picture('sand', { renderer })]);
      const jungle = new Jungle(all);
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

export const LANDS = { oya: island, ruinbyen: city, jungelen: jungle };
