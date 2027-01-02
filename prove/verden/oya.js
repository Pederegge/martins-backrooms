// Øya bak stormen. Vaktene passer på portalen, og kokosnøttene ligger oppe i palmene.
import * as THREE from 'three';
import { RICH } from './svake.js';
import { beams, lighthouse } from './fyr.js';
import { CELL, LAMP_COLOURS } from './bane.js';
import { Terrain, bumps } from './terreng.js';
import * as look from './flater.js';
import { shared } from './flater.js';
import { opening, pool, rays, shineAround, specks } from './portaler.js';
import { loadMaterials } from './verden.js';
import { place } from './ruinby.js';
import { boatModel } from './baat.js';
import { loadFoam } from './bolger.js';
import { Sea, boat, wet, wild } from './sjo.js';
import { ACROSS, buildWalls, spikes, THICK, wallsOf } from './leir.js';
import { CAGE } from './bur.js';
import { Fires } from './bakkelys.js';
import { sacks } from './raavirke.js';
import { Things, footing, loadThings, plant } from './uteting.js';
import { Pile, Puffs, cards, falling, grit, gritMany, picture, skyDome, tuftsOfPalm } from './ruinlys.js';
import { moonrise, volcano } from './landemerker.js';
import { rollB as roll, smooth } from './smaatt.js';

const [WIDE, LONG] = [64, 72];
export const START = { x: 16, y: 26, turn: 0 };
export const GATEWAY = { x: 20, y: 25 }; // ruta med portalen. Den står på en høyde langt nede på stranden, så du ser utover når vaktene kommer, og du må ut av leiren igjen med vennen din
const KNOLL = { x: 39, z: 52, top: 3.8, foot: 6.7, high: 1.9, blunt: 1.25 }; // høyden: midten, hvor stort det er flatt oppå, hvor langt ut den går, hvor høyt det er, i meter, og hvor mye brattere den er mot nord, der lastebilen skal forbi
const BLOCKS = [[0.35, 0.8], [0.62, 0.5], [2.5, 0.7], [2.75, 0.45], [5.9, 0.6]]; // steinblokkene langs kanten av den: retningen fra midten, og størrelsen
export const CONSOLE = [36.8, 52.2]; // og pulten der den stilles inn
const OLD_BOAT = [48.2, 51];       // båten som ligger på stranden fra før
// Rundene vaktene går, i meter. De begynner forfra på det første stedet, så hver vakt går rundt sitt hus.
export const ROUTES = [
  [[21.4, 39.9], [21.4, 31.9], [32.7, 31.9], [32.7, 39.9]],
  [[45.4, 39.5], [45.4, 31.9], [35.9, 31.9], [35.9, 39.5]],
  [[17.8, 28.6], [28.3, 28.6], [28.3, 21.6], [17.8, 21.6]],
  [[33.4, 21.4], [44.3, 21.4], [44.3, 28.6], [46.2, 28.7], [33.4, 28.6]],
  [[22.5, 17.7], [33, 15.6], [43.5, 17.7], [33, 15.6]],
  [[20.4, 43.5], [31.5, 43.6], [44.6, 43.8], [31.5, 43.6]], // utenfor gjerdet, fram og tilbake forbi begge portene
];
// Lyskasterne: der tårnet står, og stedene lyset går mellom.
export const LAMPS = [
  { at: [32, 41.2], path: [[23, 46.5], [33, 48], [44, 46]] },
  { at: [34.3, 33], path: [[20, 40.4], [33.6, 40.2], [46.8, 40], [47.5, 32.4]] },
  { at: [30.6, 21.6], path: [[17.6, 28.4], [31.2, 28.6], [45.4, 28.5], [45.2, 21.8]] },
];
// Piggtråden mellom stranden og leiren. Gjennom den ser du hvor vaktene går før du sniker deg inn. gaps er åpningene, i meter.
export const FENCES = [{ z: 42, gaps: [[18, 22], [42, 46]] }];
export const FRONT = [22, 42]; // stykket midt foran høyden. Det velter i den siste kampen, se falls() i build() og holdut.js
// Murene og piggtråden med låste porter i, fra stranden og oppover. high er hvor høye portene er.
const WIRES = [0.35, 0.75, 1.15, 1.55, 1.95, 2.3]; // trådene i gjerdet, i meter over bakken
export const LINES = [{ ...FENCES[0], high: 2.7 }, ...ACROSS.map((a) => ({ ...a, high: 3.2 }))];
// Høyt gress du kan gjemme deg i: x, z og radius. Og kasser det går an å stå bak.
export const GRASS = [[27, 47, 2.1], [48.4, 45.4, 1.6], [17.4, 36.4, 1.7], [49.6, 39, 1.8], [49.4, 32.8, 1.7], [18, 32.2, 1.5], [15.2, 22.2, 1.5], [49.6, 27.8, 1.7], [12.6, 28, 1.6], [20, 14.4, 1.8], [45.6, 14, 1.8]];
const CRATES = [[25.4, 41.1], [41.4, 41], [32.6, 26.7], [30.4, 18.6], [36.2, 18.6], [33, 18.3], [41.6, 34.8], [24.4, 24.2], [25, 50.6], [46.8, 47]]; // de to siste står på stranden, så du kan vente bak dem til vakten har gått forbi
// Palmene man kan klatre i: x, z, høyde.
export const PALMS = [[24, 45, 3.6], [26.6, 49.8, 3.9], [19.2, 34.6, 4.2], [51, 36, 4.0], [11.8, 25.6, 4.1], [50.4, 24.6, 4.3], [32.2, 23.6, 4.0], [19.4, 16.4, 3.8]];
// Buret med vennen din står ett av disse stedene, innerst i leiren: x, z og veien døra vender.
const CAGES = [[26, 14, Math.PI / 2], [33, 10.6, 0], [40, 13.5, -Math.PI / 2]]; // det siste står litt lenger fra muren, så du kommer til platen
const ROCKS = [[14, 48, 1.3, 1.2], [50, 47, 1.5, 1.5], [12.4, 35, 1.2, 1.3], [53, 30.6, 1.2, 1.3], [11.6, 21.6, 1.3, 1.4], [50, 17.5, 1.5, 1.6], [27.6, 10, 1.1, 1.8], [38.4, 10, 1.1, 1.8]];
// Bål i leiren: x, z og hva det brenner i. Hvert hus har sitt, så du ser lys i døra. De to siste står innerst.
const FIRES = [[27.6, 36.2, 'baal'], [40.4, 35.7, 'ovn'], [22.6, 24.6, 'ovn'], [38.6, 25.4, 'baal'], [30, 14.3, 'ovn'], [36, 14.3, 'ovn']];
// Lykter på stolper ved åpningene i piggtråden og murene, så du ser hvor det går an å komme gjennom.
const LANTERNS = [[22.5, 41.6], [41.5, 41.6], [31.5, 29.4], [46.1, 29.4], [23.9, 19.4], [42.5, 19.4]];
// Tømmer og drivved på stranden, og steinene i vannkanten.
const DRIFT = [['stokk', 25.6, 52.4, 0.5], ['rot', 22.6, 51.6, 2.2], ['gren', 34.6, 48.6, 1.2], ['stokk', 48.6, 44.4, 1.9], ['gren', 21.6, 48.2, 2.6], ['rot', 18.2, 45.4, 0.7]];

// Sandsekkene i en bue rundt pulten, fra strek til strek: x og z. De er så lave at du skyter over dem, og Pip sitter i ly bak dem.
const COVER = [[37.1, 50.95], [35.9, 50.75], [35.05, 51.35], [34.8, 52.6]];

// Øya er rund, med en slak bakke opp mot buret.
const away = (x, z) => Math.hypot((x - 32) / 27, (z - 29) / 30);
const ground = bumps(WIDE, LONG, 2, (x, z) => {
  const r = away(x, z);
  const wave = 0.14 * Math.sin(x * 0.5 + 1) + 0.12 * Math.sin(z * 0.43 + x * 0.21);
  const beach = (1.5 * smooth(46, 12, z) + 0.35 + wave) * smooth(1.02, 0.7, r) - 1.6 * smooth(0.86, 1.12, r) - 0.35 * smooth(50, 58, z);
  return THREE.MathUtils.lerp(beach, KNOLL.high, smooth(KNOLL.foot, KNOLL.top, Math.hypot(x - KNOLL.x, (z - KNOLL.z) * (z < KNOLL.z ? KNOLL.blunt : 1))));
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
    ...[-1, 1].map((s) => ({ x: (GATEWAY.x + 0.5) * CELL + s * 1.75, z: (GATEWAY.y + 0.5) * CELL - 0.2, r: 0.42, top: 9 })), // stolpene i porten
    ...[-1.9, -1, 0, 1, 1.9].map((t) => ({ x: OLD_BOAT[0] + Math.sin(0.35) * t, z: OLD_BOAT[1] + Math.cos(0.35) * t, r: Math.abs(t) > 1.5 ? 0.75 : 0.9, top: ground.at(...OLD_BOAT) + 0.95, stand: true })), // båten på stranden
    ...FIRES.map(([x, z, kind]) => ({ x, z, r: kind === 'baal' ? 0.6 : 0.34, top: ground.at(x, z) + (kind === 'baal' ? 0.5 : 0.95) })),
    ...LANTERNS.map(([x, z]) => ({ x, z, r: 0.12, top: ground.at(x, z) + 1.9 })),
    ...COVER.slice(1).flatMap(([x, z], i) => [0.17, 0.5, 0.83].map((t) => { const [a, b] = COVER[i]; const at = [a + (x - a) * t, b + (z - b) * t]; return { x: at[0], z: at[1], r: 0.24, top: ground.at(...at) + 0.48, stand: true }; })), // sandsekkene
    { x: CONSOLE[0], z: CONSOLE[1], r: 0.3, top: ground.at(...CONSOLE) + 0.95 },
    ...BLOCKS.filter(([, big]) => big > 0.6).map(([w, big]) => { const [x, z] = [KNOLL.x + (KNOLL.top + 0.5) * Math.cos(w), KNOLL.z + (KNOLL.top + 0.5) * Math.sin(w)]; return { x, z, r: big * 0.52, top: ground.at(x, z) + 0.4 * big, stand: true }; }),
    { x: cx, z: cz, r: CAGE, top: ground.at(cx, cz) + 1.45, stand: true },
  ];
  // Steinene, drivveden og det som står i husene. Kassene og bålene over tar plassen til det som er stablet der.
  const set = [];
  furnish({ add: (name, at, how) => { if (!how.tilt && !how.roll) set.push(...footing(name, at, how, ground.at)); } });
  const shades = [...trunks, ...ROCKS.map(([x, z, r]) => ({ x, z, r })), ...DRIFT.filter(([kind]) => kind !== 'gren').flatMap(([, x, z, turn]) => [-0.9, 0, 0.9].map((t) => ({ x: x + Math.cos(turn) * t, z: z - Math.sin(turn) * t, r: 0.5 })))]; // det som er mørkt rundt, og der det ikke gror
  trunks.push(...set.filter((t) => !trunks.some((k) => Math.hypot(k.x - t.x, k.z - t.z) < k.r && k.top > t.top - 0.5)));
  const bane = new Terrain({
    name: 'The island', key: 'oya', wide: WIDE / CELL, long: LONG / CELL, ground: ground.at, open, start: START, trunks,
    walls: wallsOf(ground.at, away, WIDE),
    things: [{ type: 'portal', ...GATEWAY, turn: 2, colour: 'gronn', to: 'kopiene', locked: true }],
  });
  // Piggtråden er vegg mellom rutene, unntatt i åpningene.
  for (const f of FENCES) for (let x = 0; x < WIDE / CELL; x++) if (!f.gaps.some(([a, b]) => x * CELL >= a && x * CELL < b)) bane.shut.add(`h ${x} ${f.z / CELL}`);
  bane.air = 'oy';
  bane.shades = shades;
  bane.cage = { x: cx, z: cz, heading };
  bane.wallThick = THICK; // flekkene på murene legges etter dette
  bane.build = (renderer) => build(bane, renderer);
  bane.chapter = (quest) => new Island(quest);
  return bane;
}

async function build(bane, renderer) {
  const foam = loadFoam(renderer);
  const things = loadThings(renderer);
  const [, sandMap, wallMap, cardMap, concreteMap, barkMap, boardMap, palmMap] = await Promise.all([loadMaterials(renderer), picture('sand', { renderer }), picture('ruin-vegg', { renderer }), picture('planter', { repeat: false, renderer }), picture('by-betong', { renderer, along: 4 }), picture('bark', { renderer }), picture('hus-kledning', { renderer, along: 4 }), picture('palme', { repeat: false, renderer })]);
  wild.value = 0.16;
  wet.value = 0.8;
  boat.value.set(0, 0, 0, 0);
  const group = new THREE.Group();
  const mats = {
    sand: grit(sandMap, { pale: 0.42, bright: 1.25, side: THREE.FrontSide, relief: 0.05, ground: true }),
    wall: grit(wallMap, { pale: 0.5, bright: 1.9 }),
    concrete: grit(concreteMap, { pale: 0.35, bright: 1.7, side: THREE.FrontSide, relief: 0.03 }),
    wood: grit(barkMap, { pale: 0.3, bright: 5 }),
    boards: grit(boardMap, { pale: 0.45, bright: 1.7, side: THREE.FrontSide, relief: 0.02 }),
    chips: gritMany(wallMap, { pale: 0.5, bright: 2 }),
    palm: cards(palmMap, { sway: 1.1, bright: 1.0, pale: 0.1 }),
    leaf: grit(barkMap, { pale: 0.35, bright: 3.4, relief: 0.05 }),
    iron: grit(wallMap, { pale: 0.9, bright: 0.75, wet: 0.35 }),
    cards: cards(cardMap, { sway: 0.7, bright: 1.15, pale: 0.15 }),
    things: grit((await things).map, { pale: 0.15, bright: 1.9, relief: 0.03 }),
  };
  const sand = new Pile();
  for (let z = 0; z < LONG; z++) for (let x = 0; x < WIDE; x++) {
    if (away(x + 0.5, z + 0.5) > 1.28) continue;
    const shade = (a, b) => { const wet = smooth(-0.1, 0.3, ground.at(a, b)); return [1, 0.97, 0.93].map((c) => c * (0.5 + 0.5 * wet) * (0.94 + 0.1 * roll(a + b * 3))); };
    const corners = [[x, z + 1], [x + 1, z + 1], [x + 1, z], [x, z]];
    sand.quad(...corners.map(([a, b]) => [a, ground.at(a, b), b]), corners.map(([a, b]) => shade(a, b)), null, 1 / 2.8);
  }
  const beach = sand.mesh(mats.sand);
  beach.renderOrder = -2;
  group.add(beach);
  // Palmene. De du kan klatre i, er rette og har kokosnøtter. Resten står tett langs kanten.
  const [trees, fronds] = [new Pile(), new Pile()];
  for (const [n, [x, z, h]] of PALMS.entries()) tuftsOfPalm(trees, new THREE.Vector3(x, ground.at(x, z) - 0.1, z), h + 0.1, n * 3 + 1, { lean: 0, leaves: 13, sides: 8, fronds, bark: [1.1, 0.86, 0.62] });
  for (const [x, z, i] of EDGE) {
    tuftsOfPalm(trees, new THREE.Vector3(x, ground.at(x, z) - 0.2, z), 5 + 3 * roll(i + 4), i + 50, { lean: 2.2, leaves: 9, sides: 5, fronds });
  }
  group.add(trees.mesh(mats.leaf), fronds.mesh(mats.palm));
  const stones = new Pile();
  gateway(stones);
  group.add(stones.mesh(mats.concrete));
  if (RICH) { const tower = new Pile(); lighthouse(tower); group.add(tower.mesh(mats.concrete), beams()); }
  const camp = new Pile();
  const timber = new Pile();
  const front = new Pile();
  camps(camp, timber, front);
  // Skjulet der Pip sitter og hacker: sekker av grov strie.
  const canvas = { as: () => ({ add: (g, m, tint, scale) => timber.add(g, m, tint.map((c, i) => c * [0.98, 0.82, 0.62][i]), scale * 1.6) }) };
  for (let i = 1; i < COVER.length; i++) sacks(canvas, COVER[i - 1], COVER[i], 3, ground.at, i * 7);
  const concrete = new Pile();
  buildWalls(concrete, camp, bane.walls, ground.at);
  group.add(concrete.mesh(mats.concrete));
  group.add(camp.mesh(mats.iron));
  group.add(timber.mesh(mats.boards));
  // Gjerdet midt foran høyden er for seg selv, for det kan velte utover stranden.
  const foot = ground.at((FRONT[0] + FRONT[1]) / 2, FENCES[0].z);
  const fence = front.mesh(mats.boards);
  fence.geometry.translate(0, -foot, -FENCES[0].z);
  fence.position.set(0, foot, FENCES[0].z);
  group.add(fence);
  const plants = new Pile();
  green(plants, bane);
  group.add(plants.mesh(mats.cards));
  // Båten ligger på land der du kom inn.
  const wreck = boatModel(mats);
  wreck.root.position.set(OLD_BOAT[0], ground.at(...OLD_BOAT) + 0.28, OLD_BOAT[1]);
  wreck.root.rotation.set(-0.06, 0.35, 0.16);
  wreck.cord();
  const old = new Pile();
  old.swallow(wreck.root);
  group.add(old.mesh(mats.iron));
  const props = new Things((await things).shapes, { piece: 12, gone: 30 }); // små biter, så det som er langt unna, tegnes grovt, og det bak alle murene ikke i det hele tatt
  const fires = new Fires(group, furnish(props), { wide: WIDE, long: LONG, walls: bane.walls, blocks: bane.shades, paths: ROUTES });
  group.add(props.meshes(mats.things));

  const sea = new Sea(shared.uNoise, { depth: '(length((vP.xz - vec2(32.0, 29.0)) / vec2(27.0, 30.0)) - 0.915) * 7.0', shore: 14 });
  await foam;
  const sky = skyDome(shared.uNoise);
  const puffs = new Puffs(shared.uNoise, 40, [0.75, 0.66, 0.55]);
  const rain = falling(420, { speed: 11, wide: 17, size: 0.013, long: 26, tint: [0.7, 0.8, 0.86], alpha: 0.55, wind: [0.2, 0.25] });
  group.add(moonrise([0.62, 0.42, -0.78]));
  group.add(sky, volcano(), sea.mesh, puffs.mesh, rain);

  // Portalen, i samme drakt som de andre i spillet.
  const [t] = bane.things;
  const [x, z] = [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL];
  const at = [x, ground.at(x, z) + 1.3, z];
  const { rgb } = LAMP_COLOURS[t.colour];
  const set = { portal: opening({ to: [t.to] }), rays: rays(), specks: specks(), pool: pool() };
  const door = look.billboards([{ place: [...at, set.portal.seed(t.to)], size: [2.3, 3.1], tint: [...rgb, 1] }], set.portal);
  door.renderOrder = 3; // etter sjøen, ellers tegnes den over
  group.add(door);
  let halo = null;
  let shut = 1;
  const paint = () => { door.geometry.attributes.tint.setW(0, shut); door.geometry.attributes.tint.needsUpdate = true; };
  const world = place(group, { mats, puffs, sky, sea, mood: 'oy', dispose() { fires.dispose(); }, update(delta, head) {
    sea.update(32, 40);
    fires.update(shared.uTime.value, head);
    if (halo?.parent && shut > 0) { shut = Math.max(0, shut - delta / 2); paint(); }
  } });
  world.falls = (much) => { fence.rotation.x = 1.5 * much; }; // fra 0, som er oppreist, til 1
  Object.assign(world, { fires, door });
  world.openPortal = () => { halo ??= shineAround(at, at[1] - 1.24, rgb, set); halo.children.forEach((m) => { m.renderOrder = 3; }); group.add(halo); };
  world.tunePortal = (much) => { shut = much; paint(); }; // fra 1, som er stengt, til 0
  world.closePortal = () => { halo?.removeFromParent(); shut = 1; paint(); };
  return world;
}

// Leiren til vaktene: piggtråd, tårn med lyskastere og kasser.
function camps(pile, timber, front) {
  const [iron, posts] = [pile, timber];
  const [wood, wire] = [[0.62, 0.5, 0.4], [1.5, 1.45, 1.4]];
  const y = (x, z) => ground.at(x, z);
  for (const f of FENCES) {
    let last = null;
    for (let x = 0; x <= WIDE; x += 2) {
      const loose = x > FRONT[0] && x <= FRONT[1];
      const [pile, timber] = loose ? [front, front] : [iron, posts];
      const open = (a) => away(a, f.z) < 1 && !f.gaps.some(([p, q]) => a > p && a < q);
      const post = open(x + 0.01) || open(x - 0.01);
      if (!post) { last = null; continue; }
      const lean = 0.08 * Math.sin(x * 3 + f.z);
      timber.box([x, y(x, f.z) + 1.2, f.z], [0.12, 2.7, 0.12], { tint: wood, skew: 0.1, seed: x, turn: new THREE.Matrix4().makeRotationZ(lean) });
      if (last !== null && open(x - 1)) {
        for (const h of WIRES) {
          const [a, m, b] = [[last, y(last, f.z) + h, f.z], [x - 1, y(x - 1, f.z) + h - 0.05, f.z + 0.03], [x, y(x, f.z) + h, f.z]];
          pile.rod(a, m, 0.012, wire, 3);
          pile.rod(m, b, 0.012, wire, 3);
          for (let k = 0; k < 4; k++) { const [px, py] = [last + 0.25 + k * 0.5, (k < 2 ? a[1] + (m[1] - a[1]) * (0.25 + 0.5 * k) : m[1] + (b[1] - m[1]) * (0.25 + 0.5 * (k - 2)))]; pile.rod([px - 0.05, py - 0.06, f.z - 0.05], [px + 0.05, py + 0.06, f.z + 0.05], 0.009, wire, 3); }
        }
        const top = (y(last, f.z) + y(x, f.z)) / 2 + WIRES.at(-1);
        pile.rod([last, y(last, f.z) + WIRES.at(-1), f.z], [x, y(x, f.z) + WIRES.at(-1), f.z], 0.022, wire, 4);
        spikes(pile, last, x, f.z, top, x);
      }
      last = x;
    }
  }
  // Stolpene portene henger i. På den til venstre står lampa, se porter.js.
  for (const { z, gaps, high } of LINES) for (const [a, b] of gaps) for (const [x, s] of [[a, -1], [b, 1]]) {
    const b0 = Math.min(y(a, z), y(b, z), y((a + b) / 2, z));
    pile.tube([x + s * 0.1, b0 - 0.2, z], [x + s * 0.1, b0 + high + 0.2, z], 0.07, [1.5, 1.0, 0.7], 10);
    pile.tube([x + s * 0.1, b0 + high + 0.2, z], [x + s * 0.1, b0 + high + (s > 0 ? 0.6 : 0.26), z], 0.07, [1.5, 1.0, 0.7], 10, s > 0 ? 0.004 : 0.09);
  }
  for (const { at: [x, z] } of LAMPS) {
    const b = y(x, z);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) timber.rod([x + i * 0.5, b - 0.2, z + j * 0.5], [x + i * 0.28, b + 5.1, z + j * 0.28], 0.06, wood, 5);
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const [w, v] = [0.48 - k * 0.05, b + 0.3 + k * 1.2]; timber.rod([x - w, v, z + s * w], [x + w, v + 1.1, z + s * w], 0.03, wood, 4); timber.rod([x + s * w, v, z - w], [x + s * w, v + 1.1, z + w], 0.03, wood, 4); }
    timber.box([x, b + 5.12, z], [0.95, 0.1, 0.95], { tint: wood });
    pile.rod([x, b + 5.4, z], [x, b + 5.75, z], 0.24, [0.5, 0.5, 0.52], 10);
  }
}

// Alt som står rundt i leiren og på stranden. Svarer med bålene og lyktene, som er lyset i banen.
function furnish(props) {
  const put = (name, x, z, more = {}) => props.add(name, [x, ground.at(x, z) + (more.up ?? 0) - 0.03, z], { floor: more.up ? null : ground.at, ...more });
  const lights = [];
  // Kassene du kan stå bak. De er stablet på tre måter.
  for (const [n, [x, z]] of CRATES.entries()) {
    const turn = n * 1.3 + 0.3;
    const at = (a, b) => [x + Math.cos(turn) * a + Math.sin(turn) * b, z - Math.sin(turn) * a + Math.cos(turn) * b];
    if (n % 3 === 0) {
      put('vaapenkasse', ...at(0, -0.3), { turn, tint: 0.9 }); put('vaapenkasse', ...at(0.04, 0.3), { turn: turn + 0.05 });
      put('vaapenkasse', ...at(-0.05, -0.16), { turn: turn - 0.12, up: 0.45 }); put('duk', ...at(0.08, 0.32), { turn: turn + 0.2, up: 0.45 });
      put('ammo', ...at(0.3, -0.2), { turn: turn + 1.2, up: 0.9 });
    } else if (n % 3 === 1) {
      for (const [k, [a, b]] of [[-0.36, -0.3], [0.38, -0.28], [0.02, 0.36]].entries()) put(k === 1 ? 'rusttonne' : 'tonne', ...at(a, b), { turn: turn + k * 2, size: 1.1, tint: [0.62, 0.66, 0.6] });
      put('kanne', ...at(-0.62, 0.42), { turn: turn + 0.6 });
    } else {
      for (const s of [-1, 1]) { put('kasse', ...at(s * 0.3, 0), { turn: turn + s * 0.04 }); put('kasse', ...at(s * 0.27, 0.03), { turn: turn + s * 0.08, up: 0.42 }); }
      put('botte', ...at(0.75, 0.3), { turn });
    }
  }
  // Steinene.
  for (const [n, [x, z, r, h]] of ROCKS.entries()) {
    const [name, wide, tall] = [['mose', 2.7, 1.48], ['blokk', 2.5, 1.88], ['mose2', 2.05, 1.76], ['stein', 2.3, 1.22]][n % 4];
    put(name, x, z, { turn: n * 2.1, size: Math.max((r * 2.1) / wide, (h + 0.12) / tall), up: -0.12, floor: ground.at, tint: 0.85 });
  }
  // Vannkanten: store steiner, småstein og skjell.
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + 0.05 * Math.sin(i * 5);
    const r = 0.93 + 0.1 * roll(i * 3.3);
    const [x, z] = [32 + 27 * r * Math.sin(a), 29 + 30 * r * Math.cos(a)];
    if (z > 50 && Math.abs(x - 34) < 10) continue; // her kom du i land
    if (i % 3 === 0) put('strandstein', x, z, { turn: i * 1.7, size: 0.7 + 0.5 * roll(i), up: -0.25, tint: 0.75 });
    else if (i % 3 === 1) put('smaastein', x, z, { turn: i * 2.3, size: 0.8 + 0.4 * roll(i), up: -0.12, tint: 0.8 });
    else put(['flis', 'blokk'][i % 2], x, z, { turn: i, size: 0.5 + 0.5 * roll(i * 2), up: -0.3, tint: 0.7 });
  }
  for (const [n, [x, z]] of [[29, 52.6], [24.4, 49], [46.6, 47.6], [16.6, 41], [47.2, 41.4], [13.4, 31.6], [19.6, 12.6], [44, 11.6]].entries()) put('smaastein', x, z, { turn: n * 2, size: 0.62 + 0.3 * roll(n), up: -0.2, tint: 0.85 });
  for (let i = 0; i < 12; i++) { const [x, z] = [23 + 21 * roll(i * 7.1), 47.5 + 6 * roll(i * 3.7)]; put('skjell', x, z, { turn: i * 1.9, size: 1 + 0.6 * roll(i), floor: null, up: 0.02 }); }
  for (const [name, x, z, turn] of DRIFT) put(name, x, z, { turn, up: name === 'rot' ? -0.22 : -0.1, floor: ground.at, tint: 0.95 });
  // Livbøyen ligger flatt i skråningen, med toppen oppover bakken.
  const [bx, bz] = [34.6, 55];
  const [sx, sz] = [ground.at(bx + 0.4, bz) - ground.at(bx - 0.4, bz), ground.at(bx, bz + 0.4) - ground.at(bx, bz - 0.4)].map((d) => d / 0.8);
  put('livboye', bx, bz, { turn: Math.atan2(-sx, -sz), tilt: Math.atan(Math.hypot(sx, sz)) - Math.PI / 2, up: 0.075, floor: null }); // skyggen ville ligget ved kanten og ikke under midten, og da ser den ut til å sveve
  put('botte', 37.4, 54.2, { turn: 2, tilt: 1.5, up: 0.16, floor: ground.at });
  // Bålene. Ovnene er gamle fat det brenner i.
  for (const [n, [x, z, kind]] of FIRES.entries()) {
    put(kind, x, z, { turn: n * 1.4, up: kind === 'ovn' ? 0 : -0.07, floor: ground.at, size: kind === 'ovn' ? 1.08 : 0.86, tint: kind === 'ovn' ? 1.3 : 1 });
    lights.push({ at: [x, ground.at(x, z) + (kind === 'ovn' ? 0.88 : 0.16), z], flame: kind === 'ovn' ? 0.62 : 0.85, reach: 8.5, tint: [3.1, 1.36, 0.42] });
  }
  for (const [x, z] of LANTERNS) {
    const y = ground.at(x, z);
    put('gren', x, z, { up: 0.83, tilt: 0, roll: Math.PI / 2, size: 0.62, floor: ground.at, wide: 0.2 });
    put('lykt', x + 0.17, z, { up: 1.32, turn: 0.4 });
    lights.push({ at: [x + 0.17, y + 1.48, z], reach: 6, tint: [1.35, 0.78, 0.34] });
  }
  // Lykta på pulten i kommandoplassen, se kommandoplass.js.
  put('lykt', 41.52, 24.2, { up: 0.79, turn: 1.2 });
  lights.push({ at: [41.35, ground.at(41.4, 24.3) + 1.0, 24.3], reach: 5.5, tint: [1.7, 1.0, 0.46] });
  // Livet i husene: senger, bord og det vaktene har slitt med seg.
  const rooms = [
    [['seng', 24.2, 37.3, 1.57], ['vaapenkasse', 30.3, 34.2, 1.6], ['krakk', 26.6, 35.4, 0.8], ['krakk', 28.7, 37.2, 2.6], ['tretonne', 23.7, 34.2, 0], ['soppel', 30.4, 37.9, 1]],
    [['bord', 38.4, 36.9, 0], ['radio', 38.4, 36.9, 0.3, 0.82], ['krakk', 38.5, 36, 0.4], ['seng', 42.8, 34.7, 0], ['kanne', 41.2, 34, 0.6], ['tonne', 43, 37.2, 0]],
    [['seng', 20.2, 26, 0], ['bord', 24.9, 23.6, 0.1], ['botte', 24.9, 23.6, 1, 0.8], ['krakk', 23.8, 23.9, 1], ['duk', 20.2, 23.6, 1.5], ['dekk', 25.6, 26.8, 0.3]],
    [['aggregat', 35.8, 26.6, 0.2], ['kanne', 36.7, 26.8, 0.8], ['kanne', 37.05, 26.7, 1.3], ['krakk', 41.8, 23.35, 0.5], ['radio', 41.5, 25.6, -1.2, 0.76], ['kasse', 41.7, 26.7, 1.5]],
    [['benk', 16.4, 40.3, 1.45], ['tralle', 31.4, 38.7, 0.2], ['stige', 31.35, 34.4, 1.57], ['tretonne', 33.9, 34.9, 0], ['tretonne', 33.8, 35.7, 1], ['rusttonne', 47.2, 35.2, 0], ['dekk', 47.3, 36.6, 1], ['dekk', 47.35, 36.6, 1.4, 0.17],
      ['tretonne', 30.2, 23.8, 0.6], ['kasse', 14.8, 24.6, 0], ['kasse', 14.85, 24.7, 0.1, 0.44], ['duk', 46.6, 23.4, 1.6], ['tonne', 46.5, 24.4, 0], ['vaapenkasse', 26, 14.9, 0], ['tretonne', 38.6, 14.9, 0], ['tretonne', 39.5, 15, 2]],
  ];
  for (const [name, x, z, turn, up] of rooms.flat()) put(name, x, z, { turn, up: up ?? 0, ...(name === 'dekk' ? { tilt: Math.PI / 2, up: (up ?? 0) + 0.12, floor: up ? null : ground.at } : {}), ...(name === 'stige' ? { tilt: 0.16 } : {}) });
  // Et skip som gikk på grunn før deg.
  props.add('skute', [4, -2.6, 69], { turn: 0.95, tilt: 0.09, roll: 0.34, tint: [0.7, 0.72, 0.74], size: 0.86 });
  return lights;
}

// Gress, bregner og kratt. Det høye gresset er tett nok til å gjemme seg i.
function green(pile, bane) {
  // I Gun Ape er det ryddet rundt der man starter, så det ikke gror foran tavlene.
  const { start, sign } = bane.duel ?? {};
  const bare = (x, z) => start && Math.min(Math.hypot(x - start.x, z - start.z), Math.hypot(x - sign.x, z - sign.z)) < 4.2;
  const dim = (c, k) => c.map((v) => v * k);
  for (let i = 0, n = 0; i < 1500 && n < 300; i++) {
    const [x, z] = [6 + 52 * roll(i * 1.9), 3 + 46 * roll(i * 3.1 + 2)];
    const edge = away(x, z);
    if (edge > 0.9 || Math.hypot(x - 33, z - 13) < 4 || Math.hypot(x - KNOLL.x, z - KNOLL.z) < KNOLL.top + 0.4) continue;
    if (edge < 0.7 && Math.sin(x * 0.4) + Math.sin(z * 0.33 + 1) < 0.35) continue;
    if (!bane.clearAt(x, z, 0.45) || bane.shades.some((t) => t.r > 0.3 && Math.hypot(t.x - x, t.z - z) < t.r + 0.2) || onPath(x, z) || bare(x, z)) continue;
    const kind = edge > 0.76 ? ['kratt', 'busk', 'bregne'][n % 3] : ['gress', 'gress', 'bregne', 'gress'][n % 4];
    const wide = { kratt: 1.7, busk: 1.6, bregne: 1.15, gress: 0.95 }[kind] * (0.75 + 0.5 * roll(i));
    plant(pile, kind, [x, ground.at(x, z) - 0.04, z], wide, i, dim([0.8, 0.95, 0.7], 0.65 + 0.4 * roll(i + 3)));
    n++;
  }
  // Blader foran sandsekkene, så pulten ikke synes fra leiren.
  if (!start) for (const [n, [a, b]] of [[37.0, 50.45], [36.3, 50.3], [35.5, 50.4], [34.85, 50.85], [34.5, 51.5], [34.3, 52.3], [34.4, 53]].entries()) {
    plant(pile, ['busk', 'bregne', 'gress'][n % 3], [a, ground.at(a, b) - 0.06, b], 1.05 + 0.12 * (n % 3), n * 3 + 7, dim([0.85, 1, 0.72], 0.8));
  }
  // Tørre strå inntil murene.
  for (const [n, [ax, az, bx, bz]] of bane.walls.entries()) for (let k = 0; k < Math.hypot(bx - ax, bz - az) / 1.1; k++) {
    if (roll(n * 5 + k * 3) < 0.45) continue;
    const t = roll(n * 3 + k);
    const s = roll(n + k * 7) > 0.5 ? 1 : -1;
    const across = Math.abs(bx - ax) > Math.abs(bz - az);
    const [x, z] = [ax + (bx - ax) * t + (across ? 0 : s * 0.36), az + (bz - az) * t + (across ? s * 0.36 : 0)];
    if (away(x, z) < 0.88 && !bare(x, z)) plant(pile, roll(n + k) > 0.75 ? 'bregne' : 'gress', [x, ground.at(x, z) - 0.04, z], 0.55 + 0.35 * roll(k + n), n * 9 + k, dim([0.9, 0.9, 0.68], 0.6 + 0.35 * roll(k)));
  }
  for (const [n, [cx, cz, wide]] of GRASS.entries()) for (let i = 0; i < 24; i++) {
    const [a, r] = [roll(n * 31 + i) * 6.28, wide * Math.sqrt(roll(n * 17 + i * 1.7))];
    const [x, z] = [cx + Math.sin(a) * r, cz + Math.cos(a) * r];
    const kind = i % 6 === 0 ? 'busk' : 'gress';
    if (!bare(x, z)) plant(pile, kind, [x, ground.at(x, z) - 0.05, z], kind === 'busk' ? 1.7 : 2.6 + 0.6 * roll(i + n), i + n * 40, dim([0.72, 0.95, 0.6], 0.7 + 0.45 * roll(i + n * 3)));
  }
}

// Der vaktene går, vokser det ingenting.
function onPath(x, z) {
  return ROUTES.some((p) => p.some(([ax, az], i) => {
    const [bx, bz] = p[(i + 1) % p.length];
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(ax + dx * t - x, az + dz * t - z) < 0.7;
  }));
}

// Steinporten rundt portalen, med hauger av skaller og spyd på hver side.
function gateway(pile) {
  const [x, z] = [(GATEWAY.x + 0.5) * CELL, (GATEWAY.y + 0.5) * CELL];
  const y = ground.at(x, z);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) pile.box([x + s * (1.75 + 0.06 * Math.sin(i * 3)), y + 0.45 + i * 0.95, z - 0.2], [0.95 - i * 0.07, 0.98, 0.9], { tint: [0.52, 0.5, 0.56].map((c) => c * (0.85 + 0.1 * i)), skew: 0.12, seed: i + s, scale: 0.4, turn: new THREE.Matrix4().makeRotationY(0.12 * Math.sin(i * 2 + s)) });
    pile.box([x + s * 1.75, y + 4.3, z - 0.2], [0.5, 0.9, 0.5], { tint: [0.4, 0.3, 0.52], skew: 0.5, seed: 4, scale: 0.4 });
  }
  pile.box([x, y + 3.95, z - 0.2], [4.6, 0.55, 1.0], { tint: [0.5, 0.48, 0.55], skew: 0.06, scale: 0.4 });
  // Den står på et gammelt gulv av stein, og rundt kanten av høyden stikker det opp noen blokker.
  for (let i = -2; i <= 2; i++) for (let j = -1; j <= 2; j++) {
    const [a, b] = [x + i * 0.98 + 0.12 * Math.sin(j * 5), z + j * 0.98 - 0.2];
    pile.box([a, ground.at(a, b) + 0.03 + 0.02 * Math.sin(i * 7 + j * 3), b], [0.94, 0.14, 0.94], { tint: [0.46, 0.44, 0.5].map((c) => c * (0.8 + 0.2 * roll(i * 3 + j * 7 + 20))), skew: 0.03, seed: i * 5 + j + 20, scale: 0.4 });
  }
  for (const [w, big] of BLOCKS) {
    const [a, b] = [KNOLL.x + (KNOLL.top + 0.5) * Math.cos(w), KNOLL.z + (KNOLL.top + 0.5) * Math.sin(w)];
    pile.box([a, ground.at(a, b) + 0.1 * big, b], [big, 0.6 * big, 0.8 * big], { turn: new THREE.Matrix4().makeRotationY(w * 2.3), tint: [0.5, 0.48, 0.53], skew: 0.16, seed: Math.round(w * 9), scale: 0.4 });
  }
}

export { ground };
