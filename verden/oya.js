// Øya bak stormen. Vaktene passer på portalen, og kokosnøttene ligger oppe i palmene.
import * as THREE from 'three';
import { CELL, LAMP_COLOURS } from './bane.js';
import { Terrain, bumps } from './terreng.js';
import * as look from './flater.js';
import { shared } from './flater.js';
import { opening, pool, rays, shineAround, specks } from './portaler.js';
import { loadMaterials } from './verden.js';
import { place } from './ruinby.js';
import { lump } from './ruinhus.js';
import { boatModel } from './baat.js';
import { loadFoam } from './bolger.js';
import { Sea, boat, wet, wild } from './sjo.js';
import { buildWalls, wallsOf } from './leir.js';
import { CAGE } from './bur.js';
import { Pile, Puffs, cards, falling, grit, gritMany, picture, skyDome, tuftsOfPalm } from './ruinlys.js';

const [WIDE, LONG] = [64, 72];
export const START = { x: 16, y: 26, turn: 0 };
export const GATEWAY = { x: 16, y: 6 }; // ruta med portalen
// Rundene vaktene går, i meter. De begynner forfra på det første stedet, så hver vakt går rundt sitt hus.
export const ROUTES = [
  [[21.4, 39.9], [21.4, 31.9], [32.7, 31.9], [32.7, 39.9]],
  [[45.4, 39.5], [45.4, 31.9], [35.9, 31.9], [35.9, 39.5]],
  [[17.8, 28.6], [28.3, 28.6], [28.3, 21.6], [17.8, 21.6]],
  [[33.4, 21.4], [44.3, 21.4], [44.3, 28.6], [33.4, 28.6]],
  [[22.5, 17.7], [33, 15.6], [43.5, 17.7], [33, 15.6]],
];
// Lyskasterne: der tårnet står, og stedene lyset går mellom.
export const LAMPS = [
  { at: [32, 41.2], path: [[23, 46.5], [33, 48], [44, 46]] },
  { at: [34.3, 33], path: [[20, 40.4], [33.6, 40.2], [46.8, 40], [47.5, 32.4]] },
  { at: [30.6, 21.6], path: [[17.6, 28.4], [31.2, 28.6], [45.4, 28.5], [45.2, 21.8]] },
];
// Piggtråden mellom stranden og leiren. Gjennom den ser du hvor vaktene går før du sniker deg inn. gaps er åpningene, i meter.
export const FENCES = [{ z: 42, gaps: [[18, 22], [42, 46]] }];
// Høyt gress du kan gjemme deg i: x, z og radius. Og kasser det går an å stå bak.
export const GRASS = [[27, 47, 2.1], [41, 45, 1.7], [17.4, 36.4, 1.7], [49.6, 39, 1.8], [49.4, 32.8, 1.7], [18, 32.2, 1.5], [15.2, 22.2, 1.5], [49.6, 27.8, 1.7], [12.6, 28, 1.6], [20, 14.4, 1.8], [45.6, 14, 1.8]];
const CRATES = [[25.4, 41.1], [41.4, 41], [32.6, 26.7], [30.4, 18.6], [36.2, 18.6], [33, 18.3], [41.6, 34.8], [24.4, 24.2]];
// Palmene man kan klatre i: x, z, høyde.
export const PALMS = [[24, 45, 3.6], [38, 44, 3.9], [19.2, 34.6, 4.2], [51, 36, 4.0], [11.8, 25.6, 4.1], [50.4, 24.6, 4.3], [32.2, 23.6, 4.0], [19.4, 16.4, 3.8]];
// Buret med vennen din står ett av disse stedene, oppe ved porten: x, z og veien døra vender.
const CAGES = [[26, 14, Math.PI / 2], [40, 13.5, -Math.PI / 2]]; // det siste står litt lenger fra muren, så du kommer til platen
const ROCKS = [[14, 48, 1.3, 1.2], [50, 47, 1.5, 1.5], [12.4, 35, 1.2, 1.3], [53, 30.6, 1.2, 1.3], [11.6, 21.6, 1.3, 1.4], [50, 17.5, 1.5, 1.6], [27.6, 10, 1.1, 1.8], [38.4, 10, 1.1, 1.8]];

const roll = (n) => { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Øya er rund, med en slak bakke opp mot portalen.
const away = (x, z) => Math.hypot((x - 32) / 27, (z - 29) / 30);
const ground = bumps(WIDE, LONG, 2, (x, z) => {
  const r = away(x, z);
  const wave = 0.14 * Math.sin(x * 0.5 + 1) + 0.12 * Math.sin(z * 0.43 + x * 0.21);
  return (1.5 * smooth(46, 12, z) + 0.35 + wave) * smooth(1.02, 0.7, r) - 1.6 * smooth(0.86, 1.12, r) - 0.35 * smooth(50, 58, z);
});

// Palmene langs kanten: x, z og et frø.
const EDGE = Array.from({ length: 200 }, (_, i) => [4 + 56 * roll(i * 1.3), 2 + 50 * roll(i * 2.7 + 1), i])
  .filter(([x, z]) => away(x, z) >= 0.8 && away(x, z) <= 0.93 && !(z > 46 && Math.abs(x - 32) < 14)).slice(0, 26);

export async function map() {
  const { Island } = await import('./oykapittel.js');
  const [cx, cz, heading] = CAGES[Math.floor(Math.random() * CAGES.length)];
  const open = [];
  for (let y = 0; y < LONG / CELL; y++) for (let x = 0; x < WIDE / CELL; x++) if (ground.at(x * 2 + 1, y * 2 + 1) > -0.7) open.push([x * 2, y * 2, x * 2 + 2, y * 2 + 2]);
  const trunks = [
    ...PALMS.map(([x, z, h]) => ({ x, z, r: 0.3, top: ground.at(x, z) + h, stand: true, wide: 0.5 })),
    ...EDGE.map(([x, z]) => ({ x, z, r: 0.24, top: ground.at(x, z) + 4 })),
    ...CRATES.map(([x, z]) => ({ x, z, r: 0.72, top: ground.at(x, z) + 1.12, stand: true })),
    ...LAMPS.map(({ at: [x, z] }) => ({ x, z, r: 0.45, top: ground.at(x, z) + 6 })),
    ...ROCKS.map(([x, z, r, h]) => ({ x, z, r, top: ground.at(x, z) + h, stand: true })),
    ...[-1, 1].map((s) => ({ x: (GATEWAY.x + 0.5) * CELL + s * 1.75, z: (GATEWAY.y + 0.5) * CELL - 0.2, r: 0.42, top: 9 })), // stolpene i porten
    ...[-1.7, -0.6, 0.6, 1.7].map((t) => ({ x: 37.5 + Math.sin(0.35) * t, z: 55 + Math.cos(0.35) * t, r: 0.6, top: ground.at(37.5, 55) + 0.95, stand: true })), // båten på stranden
    { x: cx, z: cz, r: CAGE, top: ground.at(cx, cz) + 1.45, stand: true },
  ];
  const bane = new Terrain({
    name: 'The island', key: 'oya', wide: WIDE / CELL, long: LONG / CELL, ground: ground.at, open, start: START, trunks,
    walls: wallsOf(ground.at, away, WIDE),
    things: [{ type: 'portal', ...GATEWAY, turn: 2, colour: 'gronn', to: 'kopiene', locked: true }],
  });
  // Piggtråden er vegg mellom rutene, unntatt i åpningene.
  for (const f of FENCES) for (let x = 0; x < WIDE / CELL; x++) if (!f.gaps.some(([a, b]) => x * CELL >= a && x * CELL < b)) bane.shut.add(`h ${x} ${f.z / CELL}`);
  bane.air = 'oy';
  bane.cage = { x: cx, z: cz, heading };
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new Island(quest);
  return bane;
}

async function build(bane, renderer) {
  const foam = loadFoam(renderer);
  const [, sandMap, wallMap, cardMap, concreteMap, barkMap, boardMap] = await Promise.all([loadMaterials(renderer), picture('sand', { renderer }), picture('ruin-vegg', { renderer }), picture('ruin-kort', { repeat: false, renderer }), picture('by-betong', { renderer, along: 4 }), picture('bark', { renderer }), picture('hus-kledning', { renderer, along: 4 })]);
  wild.value = 0.16;
  wet.value = 0.8;
  boat.value.set(0, 0, 0, 0);
  const group = new THREE.Group();
  const mats = {
    sand: grit(sandMap, { pale: 0.3, bright: 1.3, side: THREE.FrontSide }),
    wall: grit(wallMap, { pale: 0.5, bright: 1.9 }),
    concrete: grit(concreteMap, { pale: 0.45, bright: 1.9, side: THREE.FrontSide }),
    wood: grit(barkMap, { pale: 0.3, bright: 5 }),
    rock: grit(concreteMap, { pale: 0.8, bright: 1.7 }), // grovkornet stein
    boards: grit(boardMap, { pale: 0.45, bright: 1.7, side: THREE.FrontSide }),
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
  for (const [x, z, i] of EDGE) {
    tuftsOfPalm(trees, new THREE.Vector3(x, ground.at(x, z) - 0.2, z), 5 + 3 * roll(i + 4), i + 50, { lean: 2.2, leaves: 8, sides: 5 });
  }
  group.add(trees.mesh(mats.leaf));
  const stones = new Pile();
  const boulders = new Pile();
  for (const [n, [x, z, r, h]] of ROCKS.entries()) boulders.add(lump(n * 7 + 3, 3), new THREE.Matrix4().compose(new THREE.Vector3(x, ground.at(x, z) + h * 0.3, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, n * 2, 0)), new THREE.Vector3(r * 1.15, h * 0.95, r * 1.15)), [0.6, 0.6, 0.6], 0.3);
  group.add(boulders.mesh(mats.rock));
  gateway(stones);
  group.add(stones.mesh(mats.wall));
  const camp = new Pile();
  const timber = new Pile();
  camps(camp, timber);
  const concrete = new Pile();
  buildWalls(concrete, camp, bane.walls, ground.at);
  group.add(concrete.mesh(mats.concrete));
  group.add(camp.mesh(mats.iron));
  group.add(timber.mesh(mats.boards));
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
  // Det høye gresset, tett nok til å gjemme seg i.
  for (const [n, [cx, cz, wide]] of GRASS.entries()) for (let i = 0; i < 26; i++) {
    const [a, r] = [roll(n * 31 + i) * 6.28, wide * Math.sqrt(roll(n * 17 + i * 1.7))];
    const [x, z] = [cx + Math.sin(a) * r, cz + Math.cos(a) * r];
    const y = ground.at(x, z) - 0.05;
    const [s, h] = [0.55 + 0.2 * roll(i), 1.15 + 0.4 * roll(i + n)];
    const [c, d] = [Math.cos(a * 3 + i) * s, Math.sin(a * 3 + i) * s];
    const tone = [0.5, 0.78, 0.36].map((v) => v * (0.7 + 0.5 * roll(i + n * 3)));
    const k = i % 2;
    plants.quad([x - c, y, z - d], [x + c, y, z + d], [x + c, y + h, z + d], [x - c, y + h, z - d], tone, [[k / 4 + 0.004, 0], [(k + 1) / 4 - 0.004, 0], [(k + 1) / 4 - 0.004, 1], [k / 4 + 0.004, 1]]);
  }
  group.add(plants.mesh(mats.cards));
  // Båten ligger på land der du kom inn.
  const wreck = boatModel(mats);
  wreck.root.position.set(37.5, ground.at(37.5, 55) + 0.28, 55);
  wreck.root.rotation.set(-0.06, 0.35, 0.16);
  group.add(wreck.root);
  wreck.cord();

  const sea = new Sea(shared.uNoise, { depth: '(length((vP.xz - vec2(32.0, 29.0)) / vec2(27.0, 30.0)) - 0.915) * 7.0', shore: 14 });
  await foam;
  const sky = skyDome(shared.uNoise);
  const puffs = new Puffs(shared.uNoise, 40, [0.75, 0.66, 0.55]);
  const rain = falling(420, { speed: 11, wide: 17, size: 0.013, long: 26, tint: [0.7, 0.8, 0.86], alpha: 0.55, wind: [0.2, 0.25] });
  group.add(sky, sea.mesh, puffs.mesh, rain);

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

// Leiren til vaktene: piggtråd, tårn med lyskastere og kasser.
function camps(pile, timber) {
  const [wood, wire] = [[0.62, 0.5, 0.4], [1.5, 1.45, 1.4]];
  const y = (x, z) => ground.at(x, z);
  for (const f of FENCES) {
    let last = null;
    for (let x = 0; x <= WIDE; x += 2) {
      const open = (a) => away(a, f.z) < 1 && !f.gaps.some(([p, q]) => a > p && a < q);
      const post = open(x + 0.01) || open(x - 0.01);
      if (!post) { last = null; continue; }
      const lean = 0.08 * Math.sin(x * 3 + f.z);
      timber.box([x, y(x, f.z) + 0.6, f.z], [0.1, 1.5, 0.1], { tint: wood, skew: 0.1, seed: x, turn: new THREE.Matrix4().makeRotationZ(lean) });
      if (last !== null && open(x - 1)) {
        for (const h of [0.35, 0.75, 1.15]) {
          const [a, m, b] = [[last, y(last, f.z) + h, f.z], [x - 1, y(x - 1, f.z) + h - 0.05, f.z + 0.03], [x, y(x, f.z) + h, f.z]];
          pile.rod(a, m, 0.012, wire, 3);
          pile.rod(m, b, 0.012, wire, 3);
          for (let k = 0; k < 4; k++) { const [px, py] = [last + 0.25 + k * 0.5, (k < 2 ? a[1] + (m[1] - a[1]) * (0.25 + 0.5 * k) : m[1] + (b[1] - m[1]) * (0.25 + 0.5 * (k - 2)))]; pile.rod([px - 0.05, py - 0.06, f.z - 0.05], [px + 0.05, py + 0.06, f.z + 0.05], 0.009, wire, 3); }
        }
        // En løs spiral på toppen.
        let p = null;
        for (let k = 0; k <= 14; k++) { const a = (k / 14) * Math.PI * 4; const q = [last + (k / 7), y(last + k / 7, f.z) + 1.42 + 0.17 * Math.cos(a), f.z + 0.17 * Math.sin(a)]; if (p) pile.rod(p, q, 0.01, wire, 3); p = q; }
      }
      last = x;
    }
  }
  for (const { at: [x, z] } of LAMPS) {
    const b = y(x, z);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) timber.rod([x + i * 0.5, b - 0.2, z + j * 0.5], [x + i * 0.28, b + 5.1, z + j * 0.28], 0.06, wood, 5);
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const [w, v] = [0.48 - k * 0.05, b + 0.3 + k * 1.2]; timber.rod([x - w, v, z + s * w], [x + w, v + 1.1, z + s * w], 0.03, wood, 4); timber.rod([x + s * w, v, z - w], [x + s * w, v + 1.1, z + w], 0.03, wood, 4); }
    timber.box([x, b + 5.12, z], [0.95, 0.1, 0.95], { tint: wood });
    pile.rod([x, b + 5.4, z], [x, b + 5.75, z], 0.24, [0.5, 0.5, 0.52], 10);
  }
  // Kassene er spikret av bord, med lister rundt kantene.
  for (const [n, [x, z]] of CRATES.entries()) {
    const b = y(x, z) - 0.06;
    const turn = new THREE.Matrix4().makeRotationY(n * 1.3);
    const at = (a, h, c) => { const v = new THREE.Vector3(a, h, c).applyMatrix4(turn); return [x + v.x, b + v.y, z + v.z]; };
    const tone = (k) => [0.8, 0.68, 0.52].map((c) => c * (0.8 + 0.35 * roll(k + n * 9)));
    timber.box(at(0, 0.55, 0), [0.98, 1.06, 0.98], { tint: [0.12, 0.1, 0.08], turn });
    for (let i = 0; i < 6; i++) {
      const h = 0.09 + i * 0.185;
      for (const s of [-1, 1]) {
        timber.box(at(0, h, s * 0.5), [1.02, 0.165, 0.04], { tint: tone(i + s), turn, seed: i, scale: 0.6 });
        timber.box(at(s * 0.5, h, 0), [0.04, 0.165, 1.02], { tint: tone(i + s * 3), turn, seed: i, scale: 0.6 });
      }
      timber.box(at(-0.465 + i * 0.186, 1.1, 0), [0.17, 0.04, 1.08], { tint: tone(i + 5), turn, scale: 0.6 });
    }
    for (const i of [-1, 1]) for (const j of [-1, 1]) timber.box(at(i * 0.5, 0.55, j * 0.5), [0.11, 1.12, 0.11], { tint: [0.52, 0.43, 0.33], turn, scale: 0.6 });
  }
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
