// Øya bak stormen. Vaktene passer på portalen, og kokosnøttene ligger oppe i palmene.
import * as THREE from 'three';
import { CELL, LAMP_COLOURS } from './bane.js';
import { Terrain, bumps } from './terreng.js';
import * as look from './flater.js';
import { shared } from './flater.js';
import { opening, pool, rays, shineAround, specks } from './portaler.js';
import { loadMaterials } from './verden.js';
import { place } from './ruinby.js';
import { boatModel } from './baat.js';
import { Sea, boat, wild } from './sjo.js';
import { Pile, Puffs, cards, falling, grit, gritMany, picture, skyDome, tuftsOfPalm } from './ruinlys.js';

const [WIDE, LONG] = [64, 72];
export const START = { x: 16, y: 26, turn: 0 };
export const GATEWAY = { x: 16, y: 6 }; // ruta med portalen
// Der vaktene går. De står mellom deg og portalen.
export const POSTS = [[27, 26], [37, 25], [24, 17], [40, 17], [32, 20]];
// Palmene man kan klatre i: x, z, høyde.
export const PALMS = [[24, 45, 3.6], [38, 43, 3.9], [31, 36, 4.2], [18, 35, 4.0], [45, 33, 4.1], [20, 25, 4.3], [44, 24, 4.0], [32, 29, 3.8]];
const ROCKS = [[14, 48, 1.3, 1.2], [50, 47, 1.5, 1.5], [27, 40.5, 0.9, 0.95], [41, 37, 1, 1], [24, 30.5, 0.95, 0.95], [38, 30, 1, 1], [15, 20, 1.4, 1.5], [49, 18, 1.5, 1.6], [27, 11, 1.1, 1.8], [37, 11, 1.1, 1.8]];

const roll = (n) => { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Øya er rund, med en slak bakke opp mot portalen.
const away = (x, z) => Math.hypot((x - 32) / 27, (z - 29) / 30);
const ground = bumps(WIDE, LONG, 2, (x, z) => {
  const r = away(x, z);
  const wave = 0.14 * Math.sin(x * 0.5 + 1) + 0.12 * Math.sin(z * 0.43 + x * 0.21);
  return (1.5 * smooth(46, 12, z) + 0.35 + wave) * smooth(1.02, 0.7, r) - 1.6 * smooth(0.86, 1.12, r) - 0.35 * smooth(50, 58, z);
});

export async function map() {
  const { Island } = await import('./oykapittel.js');
  const open = [];
  for (let y = 0; y < LONG / CELL; y++) for (let x = 0; x < WIDE / CELL; x++) if (away(x * 2 + 1, y * 2 + 1) < 0.86) open.push([x * 2, y * 2, x * 2 + 2, y * 2 + 2]);
  const trunks = [
    ...PALMS.map(([x, z, h]) => ({ x, z, r: 0.3, top: ground.at(x, z) + h, stand: true, wide: 0.5 })),
    ...ROCKS.map(([x, z, r, h]) => ({ x, z, r, top: ground.at(x, z) + h, stand: true })),
  ];
  const bane = new Terrain({
    name: 'The island', key: 'oya', wide: WIDE / CELL, long: LONG / CELL, ground: ground.at, open, start: START, trunks,
    things: [{ type: 'portal', ...GATEWAY, turn: 2, colour: 'gronn', to: 'bum', locked: true }],
  });
  bane.air = 'oy';
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new Island(quest);
  return bane;
}

async function build(bane, renderer) {
  const [, sandMap, wallMap, cardMap] = await Promise.all([loadMaterials(renderer), picture('sand', { renderer }), picture('ruin-vegg', { renderer }), picture('ruin-kort', { repeat: false, renderer })]);
  wild.value = 0.16;
  boat.value.set(0, 0, 0, 0);
  const group = new THREE.Group();
  const mats = {
    sand: grit(sandMap, { pale: 0.3, bright: 1.3, side: THREE.FrontSide }),
    wall: grit(wallMap, { pale: 0.5, bright: 1.9 }),
    chips: gritMany(wallMap, { pale: 0.5, bright: 2 }),
    leaf: grit(wallMap, { pale: 0.9, bright: 1.9, wet: 0.25 }),
    iron: grit(wallMap, { pale: 0.9, bright: 0.75, wet: 0.35 }),
    cards: cards(cardMap, { sway: 0.7, bright: 0.55, pale: 0.1 }),
  };
  const sand = new Pile();
  for (let j = 0; j < LONG / 2; j++) for (let i = 0; i < WIDE / 2; i++) {
    const [x, z] = [i * 2, j * 2];
    if (away(x + 1, z + 1) > 1.28) continue;
    const shade = (a, b) => { const wet = smooth(-0.1, 0.3, ground.at(a, b)); return [1, 0.97, 0.93].map((c) => c * (0.5 + 0.5 * wet) * (0.94 + 0.1 * roll(a + b * 3))); };
    const corners = [[x, z + 2], [x + 2, z + 2], [x + 2, z], [x, z]];
    sand.quad(...corners.map(([a, b]) => [a, ground.at(a, b), b]), corners.map(([a, b]) => shade(a, b)), null, 1 / 2.8);
  }
  group.add(sand.mesh(mats.sand));
  // Palmene. De du kan klatre i, er rette og har kokosnøtter. Resten står tett langs kanten.
  const trees = new Pile();
  for (const [n, [x, z, h]] of PALMS.entries()) tuftsOfPalm(trees, new THREE.Vector3(x, ground.at(x, z) - 0.1, z), h + 0.1, n * 3 + 1, { lean: 0, leaves: 10, sides: 8, bark: [1.1, 0.86, 0.62] });
  for (let i = 0, n = 0; i < 200 && n < 26; i++) {
    const [x, z] = [4 + 56 * roll(i * 1.3), 2 + 50 * roll(i * 2.7 + 1)];
    const r = away(x, z);
    if (r < 0.8 || r > 0.93 || (z > 46 && Math.abs(x - 32) < 14)) continue;
    tuftsOfPalm(trees, new THREE.Vector3(x, ground.at(x, z) - 0.2, z), 5 + 3 * roll(i + 4), i + 50, { lean: 2.2, leaves: 8, sides: 5 });
    n++;
  }
  group.add(trees.mesh(mats.leaf));
  const stones = new Pile();
  const rock = new THREE.DodecahedronGeometry(1, 1);
  for (const [n, [x, z, r, h]] of ROCKS.entries()) stones.add(rock, new THREE.Matrix4().compose(new THREE.Vector3(x, ground.at(x, z) + h * 0.3, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(n, n * 2, n)), new THREE.Vector3(r, h * 0.78, r)), [0.5, 0.5, 0.52], 0.3);
  gateway(stones);
  group.add(stones.mesh(mats.wall));
  const plants = new Pile();
  for (let i = 0, n = 0; i < 900 && n < 170; i++) {
    const [x, z] = [6 + 52 * roll(i * 1.9), 3 + 46 * roll(i * 3.1 + 2)];
    if (away(x, z) > 0.84 || Math.sin(x * 0.4) + Math.sin(z * 0.33 + 1) < 0.35 || Math.hypot(x - 33, z - 13) < 4) continue;
    const s = 0.34 * (0.7 + 0.7 * roll(i));
    const y = ground.at(x, z) - 0.03;
    const tone = [0.62, 0.85, 0.42].map((c) => c * (0.6 + 0.5 * roll(i + 3)));
    for (const a of [i, i + 1.57]) {
      const [c, d] = [Math.cos(a) * s, Math.sin(a) * s];
      const k = i % 2;
      plants.quad([x - c, y, z - d], [x + c, y, z + d], [x + c, y + 2 * s, z + d], [x - c, y + 2 * s, z - d], tone, [[k / 4 + 0.004, 0], [(k + 1) / 4 - 0.004, 0], [(k + 1) / 4 - 0.004, 1], [k / 4 + 0.004, 1]]);
    }
    n++;
  }
  group.add(plants.mesh(mats.cards));
  // Båten ligger på land der du kom inn.
  const wreck = boatModel(mats);
  wreck.root.position.set(37.5, ground.at(37.5, 55) + 0.28, 55);
  wreck.root.rotation.set(-0.06, 0.35, 0.16);
  group.add(wreck.root);
  wreck.cord();

  const sea = new Sea(shared.uNoise);
  const sky = skyDome(shared.uNoise);
  const puffs = new Puffs(shared.uNoise, 40, [0.75, 0.66, 0.55]);
  const dust = falling(120, { speed: 0.12, tint: [0.9, 0.75, 0.5], alpha: 0.5, size: 0.016 });
  group.add(sky, sea.mesh, puffs.mesh, dust);

  // Portalen, i samme drakt som de andre i spillet.
  const [t] = bane.things;
  const [x, z] = [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL];
  const at = [x, ground.at(x, z) + 1.3, z];
  const { rgb } = LAMP_COLOURS[t.colour];
  const set = { portal: opening(), rays: rays(), specks: specks(), pool: pool() };
  const door = look.billboards([{ place: [...at, 0.4], size: [2.3, 3.1], tint: [...rgb, 1] }], set.portal);
  door.renderOrder = 3; // etter sjøen, ellers tegnes den over
  group.add(door);
  let halo = null;
  let shut = 1;
  const paint = () => { door.geometry.attributes.tint.setW(0, shut); door.geometry.attributes.tint.needsUpdate = true; };
  const world = place(group, { mats, puffs, sky, sea, mood: 'oy', update(delta) {
    sea.update(32, 40);
    if (halo?.parent && shut > 0) { shut = Math.max(0, shut - delta / 2); paint(); }
  } });
  world.openPortal = () => { halo ??= shineAround(at, at[1] - 1.24, rgb, set); halo.children.forEach((m) => { m.renderOrder = 3; }); group.add(halo); };
  world.closePortal = () => { halo?.removeFromParent(); shut = 1; paint(); };
  return world;
}

// Steinporten rundt portalen, med hauger av skaller og spyd på hver side.
function gateway(pile) {
  const [x, z] = [(GATEWAY.x + 0.5) * CELL, (GATEWAY.y + 0.5) * CELL];
  const y = ground.at(x, z);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) pile.box([x + s * (1.75 + 0.06 * Math.sin(i * 3)), y + 0.45 + i * 0.95, z - 0.2], [0.95 - i * 0.07, 0.98, 0.9], { tint: [0.52, 0.5, 0.56].map((c) => c * (0.85 + 0.1 * i)), skew: 0.12, seed: i + s, turn: new THREE.Matrix4().makeRotationY(0.12 * Math.sin(i * 2 + s)) });
    pile.box([x + s * 1.75, y + 4.3, z - 0.2], [0.5, 0.9, 0.5], { tint: [0.4, 0.3, 0.52], skew: 0.5, seed: 4 });
  }
  pile.box([x, y + 3.95, z - 0.2], [4.6, 0.55, 1.0], { tint: [0.5, 0.48, 0.55], skew: 0.06 });
}

export { ground };
