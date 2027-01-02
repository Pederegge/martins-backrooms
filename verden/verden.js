// Gjør et kart om til en verden i 3D.
import * as THREE from 'three';
import { deckCell, inWardrobe } from './plantegning.js';
import { SIZE, CELL, HEIGHT, LOFT, HOLE, SEA, LID, GRASS, HOUSE, SAND, SHIP, LOBBY, Bane, LAMP_COLOURS, FOG_COLOURS } from './bane.js';
import { RICH } from './svake.js';
import { lobbyForms } from './lobbyformer.js';
import { Light, lampGroup, FIRE, STEADY } from './lys.js';
import { Motes } from './stov.js';
import * as look from './flater.js';
import { buildOutdoors } from './ute.js';
import { DayAndNight } from './dogn.js';
import { Sunshine } from './sol.js';
import { buildFittings } from './innredning.js';
import { furnish } from './stue.js';
import { loadBelongings, placeBelongings } from './stueting.js';
import { Arena } from './arena.js';
import { loadCrowd } from './publikum.js';
import { loadMonuments } from './monumenter.js';
import { buildShip, holo } from './skip.js';
import { Watchers } from './romvesen.js';
import { buildSea } from './hav.js';
import { seaForms } from './havformer.js';
import { buildDeep, loadDeep } from './dypet.js';
import { buildFar } from './havfjernt.js';
import { Sleeper } from './sovende.js';
import { guide } from './veiviser.js';
import { isMade, madeRooms } from './gulerom.js';
import { overhead } from './labyrintformer.js';
import { opening, pool, rays, shineAround, specks } from './portaler.js';
import { sealed } from './laaser.js';
import { TOWER } from './kjempehus.js';
import { clamp } from './smaatt.js';

const THICK = 0.1;      // halve tykkelsen på veggene inne i rommet
const BLOCK = 8;        // så mange ruter i hver bit. Biter bak deg tegnes ikke.
const WORLD = SIZE * CELL;
const ACROSS = [0, 0.18, 0.55, 1, 1.45, 1.82, 2];
const COARSE = [0, 0.5, 1.5, 2]; // i havet er det flater både over og under
const FINE = [0, 0.33, 0.67, 1, 1.33, 1.67, 2]; // i stupene, så de blir runde
const UP = [0, 0.12, 0.6, 1.2, 1.9, HEIGHT];
const CROWN = [3.2, 3.9]; // uten tak går veggene videre opp og forsvinner i mørket
const SLICE = 7;        // så mange millisekunder bygges det før bildet får slippe til
const OFF = 4;          // gruppe for ødelagte lamper

const here = (path) => new URL(path, import.meta.url).href;

const LOOKS = [
  null,
  { wall: '../room/wallpaper-leaf.webp', floor: '../room/carpet.webp', wallSize: [2.4, 2.7], floorSize: 1.2, trim: 0x8f7a42, relief: [0.35, 0.8], shine: [0.25, 0] },
  { wall: './bilder/flis-vegg.webp', floor: './bilder/flis-gulv.webp', wallSize: [2, 2], floorSize: 2, relief: [0.5, 0.5], shine: [1, 1], gloss: 0.5, ponds: 0.49 },
  { wall: './bilder/betong-vegg-foto.webp', floor: './bilder/betong-gulv-foto.webp', wallSize: [3.6, 3.6], floorSize: 3, dirt: 0.4, bright: 1.5, floorBright: 1.4, relief: [1.1, 1.1], shine: [0.3, 0.9], gloss: 0.45, ponds: 0.51 },
  { wall: './bilder/metall-vegg-foto.webp', floor: './bilder/betong-gulv-foto.webp', wallSize: [2.4, 2.4], floorSize: 3, dirt: 0.4, bright: 1.7, relief: [0.8, 0.8], shine: [0.9, 0.9], gloss: 0.45, ponds: 0.5 },
  { wall: './bilder/romskip-vegg.webp', floor: './bilder/romskip-gulv.webp', wallSize: [4, 4], floorSize: 2, dirt: 0.35, bright: 1.35, relief: [0.5, 0.55], shine: [0.7, 1], gloss: 1, polish: true },
  { wall: './bilder/hus-kledning.webp', floor: './bilder/eng-gress.webp', roof: './bilder/hus-tak.webp', boards: './bilder/hus-list.webp', wallSize: [2, HEIGHT], floorSize: 2.6, dirt: 0.4, bright: 1.3, relief: [0.6, 0], shine: [0.15, 0] },
  { wall: './bilder/hus-kledning.webp', floor: './bilder/hus-gulv.webp', roof: './bilder/hus-inne.webp', boards: './bilder/hus-list.webp', tint: [1.75, 1.2, 0.78], wallSize: [2, 2], floorSize: 2, dirt: 0.6, relief: [0.7, 0.7], shine: [0.2, 0.5], gloss: 0.3 },
  { wall: './bilder/stein-vegg.webp', floor: './bilder/sand.webp', wallSize: [2.7, 2.7], floorSize: 3.2, sand: true, dirt: 0.5, floorBright: 1.7, relief: [1.7, 1.2], shine: [0.15, 0] },
  { wall: './bilder/lobby-vegg.webp', floor: './bilder/lobby-gulv.webp', roof: './bilder/metall-vegg.webp', wallSize: [2, 2], floorSize: 2, dirt: 0.25, bright: 1.7, relief: [0.5, 0.5], shine: [0.7, 0.8], gloss: 0.8 },
];
// relief er hvor dype sprekkene og fugene virker, og shine hvor blankt det er, først for veggen og så for gulvet. gloss er hvor mye lampene speiler seg i gulvet.
// Hemmelige vegger har feil bilde. Det er slik man finner dem.
const WRONG = [0, 3, 1, 1, 2, 1, 6, 3, 3, 9];

// Fargetonen på hver bane: først det mørke i bildet, så det lyse. Rommene Martin bygger selv, har ingen.
const GRADES = {
  egen: [[1, 1, 1], [1, 1, 1]],
  inne: [[0.9, 1.01, 1.08], [1.06, 1.01, 0.93]],
  arena: [[0.88, 0.96, 1.16], [1.06, 1, 0.93]],
  gress: [[0.94, 1, 1.1], [1.03, 1.01, 0.96]],
  sjo: [[0.9, 1, 1.08], [1, 1.02, 1.02]],
};

let materials;

// Laster bildene én gang. Etterpå går det fort å åpne nye baner.
export function loadMaterials(renderer) {
  materials ??= (async () => {
    const loader = new THREE.TextureLoader();
    const cache = {};
    const load = (path) => (cache[path] ??= loader.loadAsync(here(path)).then((texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = Math.min(RICH ? 8 : 4, renderer.capabilities.getMaxAnisotropy());
      return texture;
    }));
    look.shared.uNoise.value = look.makeNoise();
    const set = { lamp: look.lampPanel(await load('../room/lamp.webp')), water: look.water(), flame: look.flame(), embers: look.embers(), halo: look.halo(), beam: look.beam(), mist: look.mist(), rays: rays(), specks: specks(), pool: pool(), tufts: look.tufts(), holo: holo() };
    await Promise.all(LOOKS.map(async (style, i) => {
      if (!style) return;
      const outdoors = i === GRASS;
      set[`wall${i}`] = look.surface(await load(style.wall), { trim: style.trim, dirt: style.dirt, bright: style.bright, lit: style.lit, outdoors, paint: outdoors && 1, house: i === HOUSE, tint: style.tint, relief: style.relief[0], shine: style.shine[0] });
      set[`floor${i}`] = look.surface(await load(style.floor), { dirt: style.dirt, bright: style.floorBright, outdoors, lit: style.lit, relief: style.relief[1], shine: style.shine[1], sand: style.sand, gloss: style.gloss, ponds: style.ponds, polish: style.polish, finer: i === SAND });
      if (style.roof) set[`roof${i}`] = look.surface(await load(style.roof), { dirt: style.dirt, bright: outdoors ? 1.4 : 1, outdoors, paint: outdoors && 2 });
      if (style.boards) set[`trim${i}`] = look.surface(await load(style.boards), { dirt: 0.35, bright: 1.25, outdoors, paint: outdoors && 3 });
    }));
    set.teppe = look.surface(await load('../room/carpet.webp'), { dirt: 0.9, bright: 0.8, tint: [1, 0.42, 0.3] });
    [set.rooms, set.tree] = await Promise.all([load('./bilder/hus-rom.webp'), load('./bilder/tre.webp')]);
    const things = await load('./bilder/stueting.webp');
    things.flipY = false; // koordinatene er regnet fra toppen
    set.stueting = look.surface(things, { dirt: 0.25, bright: 1.8, relief: 0.35 });
    for (const part of ['vegg', 'gulv']) set[`hav${part}`] = look.surface(await load(part === 'vegg' ? './bilder/stein-vegg.webp' : './bilder/sand.webp'), { dirt: 0.8, sea: true, relief: 0.9 });
    return set;
  })();
  return materials;
}

// Samler flater som bruker samme bilde, så de kan tegnes samlet.
export class Parts {
  // block er hvor mange ruter som tegnes sammen. I et åpent rom ser du alt på en gang, og da er én stor bit raskest.
  constructor(light, block = BLOCK) {
    this.light = light;
    this.block = block;
    this.wet = block;  // vannet for seg, for det tegnes to ganger, sett fra begge sider
    this.base = 0; // hvor høyt bakken ligger der det bygges nå
    this.all = new Map();
  }

  get(material, cx, cy) {
    const block = material === 'water' ? this.wet : this.block;
    const key = `${material}|${Math.floor(cx / block)}|${Math.floor(cy / block)}`;
    if (!this.all.has(key)) this.all.set(key, { material, position: [], uv: [], s: [], a: [], b: [], f: [], index: [] });
    return this.all.get(key);
  }

  point(part, p, uv, l, shade) {
    part.position.push(p[0], p[1], p[2]);
    part.uv.push(uv[0], uv[1]);
    part.s.push(l[0], l[1], l[2]);
    part.a.push(l[3], l[4], l[5]);
    part.b.push(l[6], l[7], l[8]);
    part.f.push(l[9], shade);
    return part.position.length / 3 - 1;
  }

  // En flate delt i små biter. place, uv og shade får inn hvor langt vi er kommet bortover og oppover.
  // corner er satt for skrå ruter. Da tegnes bare den halvdelen som er inne i rommet.
  sheet(part, us, vs, flip, place, uv, sample, normal, shade, corner = 0) {
    const first = part.position.length / 3;
    for (const v of vs) {
      for (const u of us) {
        const at = sample(u, v);
        const p = place(u, v);
        p[1] += this.base;
        this.point(part, p, uv(u, v), this.light.at(at[0], at[1] + this.base, at[2], ...normal), shade(u, v));
      }
    }
    const n = us.length;
    for (let j = 0; j < vs.length - 1; j++) {
      for (let i = 0; i < n - 1; i++) {
        const k = first + j * n + i;
        if (corner) {
          // Del ruta langs skråveggen, og behold trekantene på riktig side.
          const halves = corner % 2
            ? [[[i, j], [i + 1, j], [i, j + 1]], [[i + 1, j], [i + 1, j + 1], [i, j + 1]]]
            : [[[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]];
          for (const half of halves) {
            const middle = [0, 1].map((axis) => half.reduce((sum, p) => sum + (axis ? vs : us)[p[axis]], 0) / 3);
            if (Bane.fromCorner(corner, ...middle) < 0) continue;
            const ids = half.map(([a, b]) => first + b * n + a);
            part.index.push(...(flip ? ids.reverse() : ids));
          }
        } else if (flip) part.index.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
        else part.index.push(k, k + 1, k + n, k + 1, k + n + 1, k + n);
      }
    }
  }

  // Legger det som er av samme slag, inn i en annen samling, så det tegnes i ett med det som er der. Går bare når begge har alt i én stor bit.
  pour(into) {
    if (this.block < SIZE || into.block < SIZE) return;
    for (const [key, part] of this.all) {
      const to = into.all.get(key);
      if (!to) continue;
      const first = to.position.length / 3;
      for (const name of ['position', 'uv', 's', 'a', 'b', 'f']) for (const v of part[name]) to[name].push(v);
      for (const i of part.index) to.index.push(first + i);
      this.all.delete(key);
    }
  }

  meshes(set) {
    return [...this.all.values()].map((part) => {
      const g = new THREE.BufferGeometry();
      const add = (name, data, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
      add('position', part.position, 3);
      add('uv', part.uv, 2);
      add('lightS', part.s, 3);
      add('lightA', part.a, 3);
      add('lightB', part.b, 3);
      add('lightF', part.f, 2);
      g.setIndex(part.index);
      return new THREE.Mesh(g, set[part.material]);
    });
  }
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Soldekket i lobbyen har glass i stedet for vegger, se soldekk.js.
const onDeck = (bane, x, y) => bane.floorAt(x, y) === LOBBY && deckCell(x, y);

function buildFloor(parts, bane, x, y) {
  const done = parts.done?.(x, y);
  if ((done && !bane.waterAt(x, y)) || onDeck(bane, x, y)) return;
  const style = bane.floorAt(x, y);
  const size = LOOKS[style].floorSize;
  const x0 = x * CELL;
  const z0 = y * CELL;
  parts.base = bane.groundAt(x0 + 1, z0 + 1);
  const wet = bane.waterAt(x, y);
  const low = -bane.depthAt(x, y);
  const cut = bane.cornerAt(x, y);
  const gap = (type) => (type === 0 || low === -SEA ? Infinity : type === 3 ? 0 : THICK);
  const [west, east, north, south] = [bane.edge(true, x, y), bane.edge(true, x + 1, y), bane.edge(false, x, y), bane.edge(false, x, y + 1)].map(gap);
  // Det er mørkere inntil veggene, slik det er i ekte rom.
  const corner = (u, v) => Math.min(u - west, CELL - u - east, v - north, CELL - v - south, Bane.fromCorner(cut, u, v));
  const shade = (u, v) => 0.44 + 0.56 * smooth(-0.02, 0.6, corner(u, v));
  // Lyset måles litt inne i ruta, så ikke veggene kommer i veien. Der det er åpent, måles det helt ute i kanten, så naborutene blir enige.
  const near = (wall) => (wall === Infinity ? 0.015 : 0.16);
  const inside = (u, v) => {
    let [a, b] = [clamp(u, near(west), CELL - near(east)), clamp(v, near(north), CELL - near(south))];
    const short = 0.16 - Bane.fromCorner(cut, a, b);
    if (short > 0) {
      const [nx, nz] = AWAY[cut - 1];
      a += nx * short;
      b += nz * short;
    }
    return [a, b];
  };
  const sample = (h) => (u, v) => {
    const [a, b] = inside(u, v);
    return [x0 + a, h, z0 + b];
  };

  function waterSheet() {
    // Du begynner midt i en rute. På havet ligger hjørnene derfor litt ved siden av midten: havner de akkurat i øyets plan, tegnes ikke vannet rett foran deg.
    const steps = low === -SEA && !cut ? [0, 0.93, 2] : [0, 1, 2];
    parts.sheet(parts.get('water', x, y), steps, steps, true, (u, v) => [x0 + u, -0.07, z0 + v], () => [wet - 1, 0], sample(0), [0, 0, 0], () => 1, cut);
  }

  // I ferdige rom er det bare vannet som mangler.
  if (done) { waterSheet(); return; }
  const sea = low === -SEA;
  const bed = (px, pz) => (sea ? low - (bane.abyss?.extra(px, pz) ?? 0) : low);
  const steep = sea && bane.abyss && COARSE.some((u) => COARSE.some((v) => bed(x0 + u, z0 + v) !== bed(x0, z0)));
  const grid = steep ? FINE : sea ? COARSE : ACROSS;
  if (!bane.holeAt(x, y)) parts.sheet(parts.get(sea ? 'havgulv' : `floor${style}`, x, y), grid, grid, true,
    (u, v) => [x0 + u, bed(x0 + u, z0 + v), z0 + v], (u, v) => [(x0 + u) / size, (z0 + v) / size],
    (u, v) => sample(bed(x0 + u, z0 + v) + (bane.abyss && sea ? 0.1 : 0))(u, v), [0, 1, 0], shade, cut);
  if (LOOKS[style].roof) parts.sheet(parts.get(`roof${style}`, x, y), ACROSS, ACROSS, false,
    (u, v) => [x0 + u, bane.tallAt(x, y), z0 + v], (u, v) => [(x0 + u) / 2, (z0 + v) / 2],
    sample(bane.tallAt(x, y)), [0, -1, 0], shade, cut);

  // Lokket over vannet, sett nedenfra.
  if (!bane.airAt(x, y)) parts.sheet(parts.get('havgulv', x, y), COARSE, COARSE, false,
    (u, v) => [x0 + u, LID, z0 + v], (u, v) => [(x0 + u) / size, (z0 + v) / size],
    sample(LID - 0.1), [0, -1, 0], shade, cut);

  if (cut) slantedWall(parts, bane, x, y, cut);
  if (wet && bane.airAt(x, y)) waterSheet();
  // Kanten ned i vannet eller hullet.
  if (low < 0) for (const [vertical, side] of [[true, 0], [true, 1], [false, 0], [false, 1]]) {
    const ex = x + (vertical ? side : 0);
    const ey = y + (vertical ? 0 : side);
    const beside = -(vertical ? bane.depthAt(side ? x + 1 : x - 1, y) : bane.depthAt(x, side ? y + 1 : y - 1));
    const open = bane.openAt(x, y, vertical ? ['west', 'east'][side] : ['north', 'south'][side]);
    if (open && beside > low && !bane.edge(vertical, ex, ey)) wallFace(parts, bane, { vertical, x: ex, y: ey, into: side ? -1 : 1, style, cell: [x, y], offset: 0, rows: [...STEPS.filter((s) => s >= low && s < beside), beside] });
    // Over et lufthull står det vegger der lokket begynner.
    const lid = open && !bane.edge(vertical, ex, ey) && bane.airAt(x, y) && !(vertical ? bane.airAt(side ? x + 1 : x - 1, y) : bane.airAt(x, side ? y + 1 : y - 1));
    if (lid) wallFace(parts, bane, { vertical, x: ex, y: ey, into: side ? -1 : 1, style, cell: [x, y], offset: 0, rows: [LID, ...UP, ...CROWN] });
  }
}

// Skråveggene går fra det første punktet til det andre. AWAY peker inn i rommet.
const ENDS = [[[0, 2], [2, 0]], [[0, 0], [2, 2]], [[2, 0], [0, 2]], [[2, 2], [0, 0]]];
const AWAY = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map((n) => n.map((c) => c * Math.SQRT1_2));

function slantedWall(parts, bane, x, y, cut) {
  const style = bane.floorAt(x, y);
  const { wallSize } = LOOKS[style];
  const [[ax, az], [bx, bz]] = ENDS[cut - 1];
  const [nx, nz] = AWAY[cut - 1];
  const rows = wallRows(bane, x, y);
  const at = (u, v, out = 0) => [x * CELL + ax + (bx - ax) * (u / 2) + nx * out, v, y * CELL + az + (bz - az) * (u / 2) + nz * out];
  parts.sheet(parts.get(`wall${style}`, x, y), ACROSS, rows, false, (u, v) => at(u, v),
    (u, v) => [(u * Math.SQRT2 + (x + y) * CELL * Math.SQRT1_2) / wallSize[0], v / wallSize[1]],
    (u, v) => at(clamp(u, 0.14, CELL - 0.14), v, 0.08), [nx, 0, nz],
    (u, v) => downwards(v, rows) * upwards(v, rows, highAbove(bane, x, y)) * (0.68 + 0.32 * smooth(0, 0.5, v - rows[0])));
}

// Høydene der en vegg deles opp. Den går helt ned til bunnen av vann og hull.
const STEPS = [-SEA, -12, -HOLE, -6, -4, -2.6, -1.9, -1.3, -0.8, -0.38];
// Over havet er det ingen vegger, bare mørke.
const wallRows = (bane, x, y) => (bane.depthAt(x, y) === SEA ? [...STEPS, -0.07] : [...STEPS.filter((s) => s >= -bane.depthAt(x, y) && s < 0), ...(bane.airAt(x, y) ? UP : [LID]), ...(!bane.airAt(x, y) || bane.floorAt(x, y) === LOBBY ? [3.2, LOFT] : [GRASS, HOUSE, SAND].includes(bane.floorAt(x, y)) ? [] : CROWN)]);
// Mørkere øverst: litt under et tak, og helt svart der det ikke er noe tak.
// keep er hvor mye lys som er igjen øverst der det er bygd noe høyt over, se bane.above.
const upwards = (v, rows, keep = 0) => (rows.at(-1) === CROWN[1] ? 1 - (1 - keep) * smooth(1.7, CROWN[1], v) : 0.68 + 0.32 * smooth(0, 0.5, rows.at(-1) - v));
const highAbove = (bane, x, y) => (RICH && bane.tallRoom?.(x, y) ? 0.5 : 0);
// Nede i et hull blir det helt svart.
const downwards = (v, rows) => (rows[0] === -SEA ? 1 : smooth(-1.7, 0.1, v));

// Én side av en vegg.
function wallFace(parts, bane, { vertical, x, y, into, style, cell, offset, rows, from = 0, to = CELL }) {
  if (parts.done?.(...cell) || onDeck(bane, ...cell)) return; // de gule gangene er laget i Blender
  const { wallSize } = LOOKS[style];
  const line = (vertical ? x : y) * CELL + into * offset;
  const begin = (vertical ? y : x) * CELL;
  const us = [from, ...ACROSS.slice(1, -1), to];
  const place = (u, v) => (vertical ? [line, v, begin + u] : [begin + u, v, line]);
  const normal = vertical ? [into, 0, 0] : [0, 0, into];
  // Står det en vegg på tvers i hjørnet, blir det mørkere der.
  const [cx, cy] = cell;
  const before = vertical ? bane.edge(false, cx, cy) : bane.edge(true, cx, cy);
  const after = vertical ? bane.edge(false, cx, cy + 1) : bane.edge(true, cx + 1, cy);
  const keep = highAbove(bane, cx, cy);
  const shade = (u, v) => {
    const side = Math.min(before ? u : Infinity, after ? CELL - u : Infinity);
    return downwards(v, rows) * upwards(v, rows, keep) * (0.6 + 0.4 * smooth(0, 0.5, side)) * (0.56 + 0.44 * smooth(0, 0.5, v - rows[0]));
  };
  const lift = line + into * 0.06;
  parts.sheet(parts.get(rows[0] === -SEA ? 'havvegg' : `wall${style}`, cx, cy), us, rows, vertical === into > 0, place,
    (u, v) => [((vertical ? -into : into) * (begin + u)) / wallSize[0], v / wallSize[1]],
    (u, v) => {
      const along = begin + clamp(u, before ? 0.14 : 0.015, CELL - (after ? 0.14 : 0.015)); // der veggen fortsetter, måles det helt ute i kanten, så det ikke blir en skjøt
      return vertical ? [lift, v, along] : [along, v, lift];
    }, normal, shade);
}

// Havet slutter ikke der kartet slutter. Bunnen og flaten fortsetter utover til mørket tar dem, og det er ingen vegger å se.
const BEYOND = 44; // så langt ut, i meter
const FAR_STEPS = [0, 2, 5, 9, 14, 20, 28, 36, BEYOND];

function openSea(parts, bane) {
  const cells = [...Array(SIZE * SIZE).keys()].filter((i) => bane.depthAt(i % SIZE, Math.floor(i / SIZE)) === SEA);
  const [x0, x1, z0, z1] = [Math.min(...cells.map((i) => i % SIZE)), Math.max(...cells.map((i) => i % SIZE)) + 1, Math.min(...cells.map((i) => Math.floor(i / SIZE))), Math.max(...cells.map((i) => Math.floor(i / SIZE))) + 1].map((n) => n * CELL);
  const size = LOOKS[bane.floorAt(cells[0] % SIZE, Math.floor(cells[0] / SIZE))].floorSize;
  const bed = (x, z) => -SEA - (bane.abyss?.extra(x, z) ?? 0);
  const step = bane.abyss ? 1 : 4; // langs stupene må den være like fin som bunnen på selve kartet
  const along = (from, to) => Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step);
  const [before, after] = [[...FAR_STEPS].reverse().map((s) => -s), FAR_STEPS];
  const [xs, zs] = [[before.map((s) => x0 + s), along(x0, x1), after.map((s) => x1 + s)], [before.map((s) => z0 + s), along(z0, z1), after.map((s) => z1 + s)]];
  parts.base = 0;
  xs.forEach((us, i) => zs.forEach((vs, j) => {
    if (i === 1 && j === 1) return; // selve kartet
    const [cx, cy] = [[x0, (x0 + x1) / 2, x1 - 1][i], [z0, (z0 + z1) / 2, z1 - 1][j]].map((n) => Math.floor(n / CELL));
    const inside = (h) => (u, v) => [clamp(u, x0 + 0.02, x1 - 0.02), h, clamp(v, z0 + 0.02, z1 - 0.02)];
    const out = (u, v) => Math.hypot(Math.max(x0 - u, u - x1, 0), Math.max(z0 - v, v - z1, 0));
    parts.sheet(parts.get('havgulv', cx, cy), us, vs, true, (u, v) => [u, bed(u, v), v], (u, v) => [u / size, v / size], (u, v) => inside(bed(u, v) + 0.1)(u, v), [0, 1, 0], (u, v) => 1 - 0.75 * smooth(0, 26, out(u, v)));
    parts.sheet(parts.get('water', cx, cy), us, vs, true, (u, v) => [u, -0.07, v], () => [3, 0], inside(0), [0, 0, 0], () => 1);
  }));
}

function buildWall(parts, bane, vertical, x, y) {
  const type = bane.edge(vertical, x, y);
  if (type && bane.sea && (vertical ? [[x, y], [x - 1, y]] : [[x, y], [x, y - 1]]).some(([a, b]) => !bane.floorAt(a, b))) return;
  // Åpningen ut av lobbyen er lavere enn taket der inne, så over den er det vegg.
  const [a, b] = vertical ? [bane.floorAt(x, y), bane.floorAt(x - 1, y)] : [bane.floorAt(x, y), bane.floorAt(x, y - 1)];
  const above = !type && a && b && (a === LOBBY) !== (b === LOBBY);
  if (!type && !above) return;
  const mirror = above || bane.things.some((t) => t.type === 'speil' && t.x === x && t.y === y && vertical === (t.turn === 3)); // speilet lages i lobby.js, og over det er det vegg
  const sides = vertical ? [[x, y, 1], [x - 1, y, -1]] : [[x, y, 1], [x, y - 1, -1]];
  // Husveggene følger bakken inne i huset. Ytterst på gresset er det et kraftfelt i stedet for vegg, se ute.js.
  const home = sides.find(([cx, cy]) => bane.floorAt(cx, cy) && !bane.outdoorsAt(cx, cy));
  if (!home) return;
  parts.base = bane.groundAt((home[0] + 0.5) * CELL, (home[1] + 0.5) * CELL);
  const rows = (cx, cy) => (mirror ? [HEIGHT, 3.2, LOFT] : wallRows(bane, cx, cy));
  if (type === 3) {
    for (const [cx, cy, into] of sides) {
      const style = bane.floorAt(cx, cy);
      const side = vertical ? (into > 0 ? 'west' : 'east') : into > 0 ? 'north' : 'south';
      if (bane.openAt(cx, cy, side)) wallFace(parts, bane, { vertical, x, y, into, style, cell: [cx, cy], offset: 0, rows: rows(cx, cy) });
    }
    return;
  }
  const next = (step) => (vertical ? bane.edge(true, x, y + step) : bane.edge(false, x + step, y));
  const from = next(-1) === 0 ? -THICK : 0;
  const to = next(1) === 0 ? CELL + THICK : CELL;
  for (const [cx, cy, into] of sides) {
    const style = bane.floorAt(cx, cy);
    wallFace(parts, bane, { vertical, x, y, into, style: type === 2 ? WRONG[style] : style, cell: [cx, cy], offset: THICK, rows: rows(cx, cy), from, to });
  }
  if (sides.every(([cx, cy]) => parts.done?.(cx, cy))) return;
  // Enden av veggen, der den ikke fortsetter.
  const [cx, cy] = sides[0];
  const style = bane.floorAt(cx, cy);
  const { wallSize } = LOOKS[style];
  const line = (vertical ? x : y) * CELL;
  const begin = (vertical ? y : x) * CELL;
  for (const [step, edge] of [[-1, from], [1, to]]) {
    if (next(step) === 1 || next(step) === 2) continue;
    const at = begin + edge;
    const point = (u, v, out = 0) => (vertical ? [line + u, v, at + step * out] : [at + step * out, v, line + u]);
    parts.sheet(parts.get(bane.depthAt(cx, cy) === SEA ? 'havvegg' : `wall${style}`, cx, cy), [-THICK, THICK], rows(cx, cy), vertical !== step > 0,
      (u, v) => point(u, v), (u, v) => [(line + u) / wallSize[0], v / wallSize[1]],
      (u, v) => point(u, v, 0.06), vertical ? [0, 0, step] : [step, 0, 0], (u, v) => upwards(v, rows(cx, cy)) * (0.75 + 0.25 * smooth(0, 0.5, v)));
  }
}

// En rusten tønne som ilden brenner i.
function buildBarrel(parts, x, y, bottom) {
  const part = parts.get('wall4', x, y);
  const cx = (x + 0.5) * CELL;
  const cz = (y + 0.5) * CELL;
  const turns = Array.from({ length: 17 }, (_, i) => i);
  const ring = (u) => (u / 16) * Math.PI * 2;
  const radius = (v) => 0.29 + (Math.abs(v - 0.3) < 0.02 || Math.abs(v - 0.6) < 0.02 ? 0.015 : 0);
  const first = part.position.length / 3;
  const rows = [0, 0.28, 0.3, 0.32, 0.58, 0.6, 0.62, 0.88];
  for (const v of rows) {
    for (const u of turns) {
      const nx = Math.cos(ring(u));
      const nz = Math.sin(ring(u));
      const l = parts.light.at(cx + nx * 0.35, bottom + v, cz + nz * 0.35, nx, 0, nz);
      // Glør skinner så vidt gjennom rusten øverst.
      l[9] += 0.5 * smooth(0.45, 0.88, v);
      parts.point(part, [cx + nx * radius(v), bottom + v, cz + nz * radius(v)], [u / 16, v / 2], l, 0.35 + 0.5 * smooth(0, 0.3, v));
    }
  }
  for (let j = 0; j < rows.length - 1; j++) {
    for (let i = 0; i < 16; i++) {
      const k = first + j * 17 + i;
      part.index.push(k, k + 17, k + 1, k + 1, k + 17, k + 18);
    }
  }
}

const groupLevel = (t) => (t.mode === 'odelagt' ? OFF : lampGroup(t));
const softened = (rgb) => rgb.map((c) => 0.35 + 0.65 * c);

function buildLamps(bane, set) {
  const position = [];
  const uv = [];
  const glow = [];
  const index = [];
  const halos = [];
  const beams = [];
  const quad = (points, colour, group) => {
    const k = position.length / 3;
    points.forEach((p, i) => {
      position.push(...p);
      uv.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0);
      glow.push(...colour, group);
    });
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  for (const t of bane.things) {
    if (!bane.floorAt(t.x, t.y)) continue;
    const x = (t.x + 0.5) * CELL;
    const z = (t.y + 0.5) * CELL;
    const ground = bane.groundAt(x, z);
    if (t.type === 'lampe') {
      const rgb = LAMP_COLOURS[t.colour].rgb;
      const h = ground + bane.lampAt(t.x, t.y) - 0.012;
      quad([[x - 0.5, h, z - 0.5], [x + 0.5, h, z - 0.5], [x + 0.5, h, z], [x - 0.5, h, z]], softened(rgb), groupLevel(t));
      // Lampa henger i to vaiere som blir borte i mørket.
      const wire = bane.tallAt(t.x, t.y) > HEIGHT ? bane.tallAt(t.x, t.y) - HEIGHT : 2.2;
      if ((wire < 2 || !bane.roofAt(t.x, t.y)) && bane.airAt(t.x, t.y)) for (const s of [-0.42, 0.42]) for (const w of [0.009, -0.009]) quad([[x + s - w, h, z - 0.25], [x + s + w, h, z - 0.25], [x + s + w, h + wire, z - 0.25], [x + s - w, h + wire, z - 0.25]], [0.07, 0.07, 0.07], groupLevel(t));
      if (t.mode !== 'odelagt') halos.push({ place: [x, h - 0.24, z - 0.25, 0], size: [3.4, 2.6], tint: [...rgb, lampGroup(t)] });
      if (t.mode !== 'odelagt' && !bane.sea) beams.push({ place: [x, h - 0.01, z - 0.25, bane.lampAt(t.x, t.y) - 0.1], tint: [...rgb, lampGroup(t)] });
    }
    if (t.type === 'ild') {
      const h = ground - bane.deepAt((t.x + 0.5) * CELL, (t.y + 0.5) * CELL) + 0.8;
      const r = 0.2;
      quad([[x - r, h, z + r], [x + r, h, z + r], [x + r, h, z - r], [x - r, h, z - r]], [1, 0.3, 0.05], FIRE);
      halos.push({ place: [x, h + 0.45, z, 0], size: [3.2, 3.2], tint: [1, 0.42, 0.1, FIRE] });
    }
  }
  const out = [];
  if (index.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 4));
    g.setIndex(index);
    out.push(new THREE.Mesh(g, set.lamp));
  }
  if (halos.length) out.push(look.billboards(halos, set.halo));
  if (beams.length) {
    const mesh = new THREE.Mesh(look.beams(beams), set.beam);
    mesh.frustumCulled = false;
    out.push(mesh);
  }
  return out;
}

const portalPlace = (bane, t) => { const [x, z] = [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL]; return [x, bane.groundAt(x, z) - bane.deepAt(x, z) + middleOf(bane), z - backOf(bane)]; };
// Midten av portalen over gulvet. Under vann er den større, så den fyller porten.
function middleOf(bane) { return bane.sea ? 1.95 : 1.22; }
// I havet står portalen bak dørene og under buen, så den aldri dekker perlene, se sjodor.js.
const backOf = (bane) => (bane.sea ? 1.4 : 0);

// Et kart over lampene i taket. Vannet bruker det til å speile dem.
function lampMap(bane) {
  const size = 1024;
  const data = new Uint8Array(size * size * 4);
  const scale = size / WORLD;
  for (const t of bane.things) {
    if (t.type !== 'lampe' || t.mode === 'odelagt' || !bane.floorAt(t.x, t.y)) continue;
    const rgb = softened(LAMP_COLOURS[t.colour].rgb);
    const code = [255, 200, 100][lampGroup(t)];
    const x = (t.x + 0.5) * CELL;
    const z = (t.y + 0.5) * CELL;
    // Gruppen (code) legges litt utenfor lampen også, så den myke kanten hører til samme lampe.
    for (let j = Math.round((z - 0.7) * scale); j < (z + 0.2) * scale; j++) {
      for (let i = Math.round((x - 0.7) * scale); i < (x + 0.7) * scale; i++) {
        const on = j >= (z - 0.5) * scale && j < z * scale && i >= (x - 0.5) * scale && i < (x + 0.5) * scale;
        data.set([...rgb.map((c) => (on ? c * 255 : 0)), code], (j * size + i) * 4);
      }
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// De samme lampene i et lite og utvisket bilde. Gulvene bruker det, for de er ikke blanke nok til å speile skarpt.
function glowMap(bane) {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const nearest = new Float32Array(size * size).fill(Infinity);
  const scale = size / WORLD;
  for (const t of bane.things) {
    if (t.type !== 'lampe' || t.mode === 'odelagt' || !bane.floorAt(t.x, t.y)) continue;
    const rgb = softened(LAMP_COLOURS[t.colour].rgb);
    const code = [255, 200, 100][lampGroup(t)];
    const [x, z] = [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL - 0.25];
    for (let j = Math.max(0, Math.floor((z - 1.6) * scale)); j < Math.min(size, (z + 1.6) * scale); j++) {
      for (let i = Math.max(0, Math.floor((x - 1.6) * scale)); i < Math.min(size, (x + 1.6) * scale); i++) {
        const [dx, dz] = [Math.max(0, Math.abs((i + 0.5) / scale - x) - 0.35), Math.max(0, Math.abs((j + 0.5) / scale - z) - 0.12)];
        const [k, far] = [j * size + i, Math.hypot(dx, dz)];
        const much = Math.max(0, 1 - far / 1.1) ** 2.5;
        for (let c = 0; c < 3; c++) data[k * 4 + c] = Math.max(data[k * 4 + c], rgb[c] * much * 255);
        if (far < nearest[k]) { nearest[k] = far; data[k * 4 + 3] = code; }
      }
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Hvor det er vann (rødt), og hvor det står vegger (grønt og blått). Vannet leses mykt, så veggene rundt også får litt av lyset fra det.
function poolMap(bane) {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) data.set([!bane.sea && bane.waterAt(x, y) ? 255 : 0, bane.edge(true, x, y) ? 255 : 0, bane.edge(false, x, y) ? 255 : 0], (y * SIZE + x) * 4);
  const texture = new THREE.DataTexture(data, SIZE, SIZE);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// behind er når startmenyen vises først. Da sendes bildene til skjermkortet bak den, se bakmenyen.js.
export async function buildWorld(bane, renderer, behind = false) {
  if (bane.build) return bane.build(renderer);
  const set = await loadMaterials(renderer);
  const group = new THREE.Group();
  const light = new Light(bane);
  // block: 99 slår alt sammen i store biter. Det passer der skjerming.js deler dem opp igjen, som i de trange gangene i Endless halls.
  const parts = new Parts(light, bane.block ?? (bane.floor.includes(SAND) || bane.floor.includes(GRASS) ? 99 : BLOCK));
  if (!bane.glows) parts.wet = 99; // der veggene skjuler det bak seg, må vannet være delt
  // Det meste av Martins kart hentes ferdig, med møbler og lys, se gulerom.js.
  const pictures = LOOKS.map((style, i) => style && { wall: set[`wall${i}`].uniforms.uMap.value, floor: set[`floor${i}`].uniforms.uMap.value });
  const lampsHere = bane.things.filter((t) => t.type === 'lampe' && t.mode !== 'odelagt').map((t) => ({ x: (t.x + 0.5) * CELL, z: (t.y + 0.5) * CELL, rgb: LAMP_COLOURS[t.colour].rgb, group: lampGroup(t) }));
  const rooms = bane.glows ? await Promise.all(['gulerom', 'kjeller'].map((name) => madeRooms(name, renderer, pictures, lampsHere, behind))) : [];
  const made = rooms.length && rooms.every(Boolean) ? rooms : null;
  if (bane.airy) parts.done = (x, y) => bane.airy(x, y); // hallene på romskipet tegnes av jaktmaskin.js
  if (made) {
    parts.done = (x, y) => isMade(bane.floorAt(x, y));
    for (const g of bane.glows) light.sources.push({ ...g, group: STEADY, down: null, reach: g.under ? 6 : 9, soft: 2, corners: [[0, 0]] });
  }
  const arena = bane.floor.includes(SAND) ? new Arena(bane, light) : null; // ildfatene må stå der før lyset regnes ut
  bane.freeze();
  bane.drawn = bane.fast.edges; // veggene som blir tegnet. Glass og kraftfelt som settes inn senere, kan man se gjennom (skjerming.js)
  let began = performance.now();
  for (let y = 0; y <= SIZE; y++) {
    for (let x = 0; x <= SIZE; x++) {
      // Går man gjennom en portal, vises bildet fortsatt mens det neste kartet bygges.
      if (performance.now() - began > SLICE) {
        await new Promise((next) => setTimeout(next));
        began = performance.now();
      }
      if (bane.floorAt(x, y) && !bane.outdoorsAt(x, y)) buildFloor(parts, bane, x, y);
      buildWall(parts, bane, true, x, y);
      buildWall(parts, bane, false, x, y);
    }
  }
  if (bane.sea) openSea(parts, bane);
  const flames = [];
  const feet = []; // der det skal være mørkt på gulvet under noe tungt
  const sparks = [];
  const clouds = [];
  const portals = [];
  const doors = opening({ to: bane.things.filter((t) => t.type === 'portal' && !t.gate).map((t) => t.to) }); // med bilde av stedet de leder til
  const locked = new Map(); // stengte portaler, og hvor stengt hver av dem er
  for (const t of bane.things) {
    if (!bane.floorAt(t.x, t.y)) continue;
    const x = (t.x + 0.5) * CELL;
    const z = (t.y + 0.5) * CELL;
    const low = bane.groundAt(x, z) - bane.deepAt(x, z);
    if (t.type === 'portal' && !t.gate) { // de i hallen tegnes av portalhall.js
      const { rgb } = LAMP_COLOURS[t.colour];
      const item = { place: [x, low + middleOf(bane), z - backOf(bane), doors.seed(t.to, Math.random())], size: bane.sea ? [3.7, 4.0] : [2.3, 3.1], tint: [...rgb, t.locked || sealed(t) ? 1 : 0] };
      if (t.locked || sealed(t)) {
        const mesh = look.billboards([item], doors, 6);
        locked.set(t, { mesh, shut: 1, opening: false });
        group.add(mesh);
      } else {
        portals.push(item);
        group.add(shineAround(item.place, low, rgb, set));
      }
    }
    if (t.type === 'ild') {
      buildBarrel(parts, t.x, t.y, low);
      feet.push({ at: [x, low + 0.012, z], wide: [0.62, 0.62], slope: [(bane.groundAt(x + 0.3, z) - bane.groundAt(x - 0.3, z)) / 0.6, (bane.groundAt(x, z + 0.3) - bane.groundAt(x, z - 0.3)) / 0.6] });
      flames.push({ place: [x, low + 1.32, z, Math.random()], size: [0.95, 1.2] });
      for (let i = 0; i < 12; i++) sparks.push({ place: [x, low + 0.9, z, Math.random()], size: [0.035, 0.035] });
    }
    if (t.type === 'tank') feet.push({ at: [x, low + 0.012, z], wide: [1.25, 1.25] });
    if (t.type === 'hologram') feet.push({ at: [x, low + 0.012, z], wide: [0.95, 0.95] });
    if (t.type === 'take') {
      for (let i = 0; i < 4; i++) {
        const turn = (i / 4) * Math.PI * 2;
        const spot = [x + Math.cos(turn) * 0.8, low + 0.62 + (i % 3) * 0.45, z + Math.sin(turn) * 0.8];
        const l = light.at(clamp(spot[0], x - 0.9, x + 0.9), low + 1, clamp(spot[2], z - 0.9, z + 0.9), 0, 0, 0);
        const tint = [0, 1, 2].map((c) => 0.1 + 1.7 * (l[c] + l[3 + c] + l[6 + c]) + [2.4, 1.1, 0.35][c] * l[9]);
        clouds.push({ place: [...spot, Math.random()], size: [2.6, 1.7], tint: [...tint, 0] });
      }
    }
  }
  const aboard = [bane.key, bane.looks].some((k) => ['romskip', 'kopiene'].includes(k)); // om bord er det lyst
  if (bane.key && !bane.sea && !aboard) {
    // Røyk som kryper langs gulvet. Den er tynn, og bare noen få skyer er nære nok til å bli tegnet samtidig.
    // Foran portalene i lobbyen ville den lagt seg over tavlene med rekordene, og i garderoben over speilet.
    const gates = bane.things.filter((t) => t.gate);
    const free = (x, y) => bane.floorAt(x, y) && !bane.holeAt(x, y) && !bane.cornerAt(x, y) && !gates.some((t) => Math.abs(t.x - x) < 2 && Math.abs(t.y - y) < 2) && !(gates.length && (inWardrobe(x, y) || deckCell(x, y)));
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      if (!free(x, y) || (x * 7 + y * 13 + ((x * y) % 5)) % 9 || (Math.floor(x / 2) + y) % 2) continue;
      const [cx, cz] = [(x + 0.5) * CELL, (y + 0.5) * CELL];
      const low = bane.groundAt(cx, cz) - (bane.waterAt(x, y) ? 0.1 : 0);
      const l = light.at(cx, low + 0.9, cz, 0, 0, 0);
      clouds.push({ place: [cx, low + 0.42, cz, Math.random()], size: [3.8, 1.15], tint: [...[0, 1, 2].map((c) => 0.12 + 1.5 * (l[c] + l[3 + c] + l[6 + c]) + [2, 0.9, 0.3][c] * l[9]), 0] });
    }
  }
  if (bane.floor.includes(GRASS)) { group.add(...buildOutdoors(parts, bane, set)); furnish(parts, bane); if (bane.belongings) group.add(placeBelongings(parts, bane, await loadBelongings())); }
  if (bane.sea) group.add(...buildSea(bane, light), ...buildDeep(bane, await loadDeep()), ...(RICH ? seaForms(bane) : []));
  if (bane.sleeper) { bane.asleep = await Sleeper.make(bane); group.add(bane.asleep.kraken.root, bane.asleep.edge, ...buildFar(bane, (await loadDeep()).shapes)); }
  if (bane.floor.includes(SHIP)) for (const mesh of buildShip(parts, bane, set)) group.add(mesh);
  const fittings = bane.fittings ? await buildFittings(bane, light, renderer) : null;
  if (fittings) group.add(fittings.group);
  if (bane.dressed) group.add(...await bane.dressed.build({ parts: new Parts(light, 99), into: parts, set, renderer })); // se gangrom.js
  const above = RICH && bane.above ? bane.above() : [];
  if (above.length) group.add(...above); // det store som henger over banen, se kopihall.js og duelltak.js
  if (RICH && bane.things.some((t) => t.gate)) group.add(...lobbyForms(parts)); // buene og takvinduene i lobbyen
  if (arena) [set.crowd, set.monuments] = await Promise.all([loadCrowd(), loadMonuments()]);
  if (arena) group.add(...arena.build(parts, set, flames));
  if (arena) group.userData.skip = arena.people.group;
  const surfaces = parts.meshes(set);
  if (arena) {
    const [stone, sand] = [set[`wall${SAND}`], set[`floor${SAND}`]];
    const made = (material) => surfaces.filter((m) => m.material === material);
    arena.prepare(made(stone), stone, made(sand), sand, set[`floor${SHIP}`].uniforms.uMap.value);
  }
  if (made) group.add(...made.flatMap((r) => r.meshes), look.billboards(bane.glows.map((g) => ({ place: [g.x, g.y, g.z, 0], size: g.under ? [1.5, 1.1] : [2.2, 1.8], tint: [...g.rgb, STEADY] })), set.halo));
  if (made && RICH) group.add(...overhead(bane, lampsHere).map((m) => { m.userData.above = true; return m; })); // stillaset og lyskasterne over labyrinten
  const shining = buildLamps(bane, set);
  group.add(...surfaces, ...shining);
  const flying = flames.length ? look.billboards(sparks, set.embers) : null;
  if (arena) { arena.sparks = flying; if (!bane.things.some((t) => t.type === 'lampe')) arena.coals = shining.find((m) => m.material === set.lamp); arena.barrels = bane.things.filter((t) => t.type === 'ild').map((t) => [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL]); for (const at of arena.barrels) arena.cast?.light(...at); }
  if (flying) group.add(arena ? arena.kindle(flames, set.flame) : look.billboards(flames, set.flame), flying);
  if (portals.length) group.add(look.billboards(portals, doors, 6));
  if (feet.length) group.add(look.contacts(feet));
  if (clouds.length) group.add(look.billboards(clouds, set.mist));

  const outside = bane.floor.includes(GRASS);
  const watchers = new Watchers(bane.key ? (outside ? 6 : 5) : Math.min(6, 2 + bane.things.filter((t) => t.type === 'oyne').length), outside ? 1.5 : 1);
  if (!bane.friendly && !bane.sea) group.add(watchers.mesh); // over havet hang de midt på himmelen
  let lamps = null;
  const [glow, pools] = [glowMap(bane), poolMap(bane)];
  if (bane.water.some((w) => w === 1 || w === 2 || w === 4)) lamps = lampMap(bane);
  const { darkness, fog, fogColour } = bane.settings;
  const normal = { ambient: bane.sea ? 0.012 : 0.16 * (1 - darkness) ** 2 + 0.004, gain: 1.7 - 0.9 * darkness, fog: fog ** 1.6 * 0.3 };
  // Kartene i spillet er dystre: lampene når kortere, og det ligger tåke i alle rom. Rommene Martin bygger selv, er som han har satt dem.
  // På skipet er illusjonen falt: alt lyset er på, alarmen går, og et lys viser veien ut.
  const exposed = bane.key === 'romskip';
  const way = exposed ? guide(bane) : null;
  if (way) group.add(way.mesh);
  const alarm = { level: exposed ? 1 : 0, goal: exposed ? 1 : 0 };
  if (bane.key && !bane.sea && !aboard) {
    // Den første banen er lysere enn resten, så man ser hvor man går.
    const first = bane.key === 'martins-kart' || Boolean(bane.dressed);
    normal.ambient *= first ? 1.25 : outside ? 0.4 : 0.46;
    normal.gain *= first ? 1.08 : outside ? 0.62 : 0.7;
    if (!outside) normal.fog = first ? normal.fog : Math.max(normal.fog * 1.6, 0.045);
  }

  const sun = new DayAndNight(outside, bane.friendly);
  // Husene, bakken og trærne kaster skygge når sola er oppe.
  const casts = new Set([`wall${GRASS}`, `trim${GRASS}`, `roof${GRASS}`, `floor${GRASS}`, `roof${HOUSE}`].map((name) => set[name]));
  const shine = outside ? new Sunshine(renderer, [...surfaces.filter((m) => casts.has(m.material)).map((m) => ({ geometry: m.geometry })), ...group.children.filter((m) => m.userData.shadow).map((m) => ({ geometry: m.geometry, material: m.userData.shadow }))], new THREE.Vector3(SIZE * CELL / 2, 1, SIZE * CELL / 2)) : null;

  const motes = new Motes(bane, group);

  let shown = 1; // søylen over utgangen kan slås av mens du har noe annet å gjøre først
  let safe = false;
  let dim = 0;
  let fed = 1; // strømmen til lampene, fra 0 til 1
  // Strømmen går av og til helt. Da er det mørkt et lite øyeblikk, og så kommer lyset tilbake.
  const power = { level: 1, wait: 25 + Math.random() * 40, out: 0 };
  const flicker = [1, 1].map(() => ({ level: 1, target: 1, wait: 0 }));

  return {
    group,
    light,
    sun,
    // Dypet er nesten svart. Veggene er så langt borte at du ikke ser dem.
    murk: bane.sea ? { colour: [0.006, 0.035, 0.05], thick: 0.062, veil: 0x04222c } : null,
    arena,
    fittings,
    // 0 når det er dag ute, og 1 når det er natt. Inne er det alltid natt.
    get night() { return sun.night; },
    get low() { return sun.low; }, // hvor langt sola har gått ned, fra 0 til 1
    // Alarmen, med alt lyset på. I arenaen går den svakere mens Kiki frigjøres og Pip hacker, og for fullt når illusjonen faller. on er ja, nei eller hvor sterk den er.
    setAlarm(on) { alarm.goal = Number(on); if (!on) alarm.level = 0; },
    get alarm() { return alarm.level; },
    // Den korteste veien til utgangen, som punkter { x, z }. Bare på kartene med veiviser.
    path: way?.path ?? [],
    showWay(on) { shown = on ? 1 : 0; },
    // Lysknappen: alt lys på, ingen tåke.
    setSafe(on) { safe = on; },
    // Slukker rommet, fra 0 til 1. Brukes av jumpscarene.
    setDim(much) { dim = much; },
    // Skrur lampene av og på. Brukes i Gjemsel.
    setPower(much) { fed = much; },
    // Portalen våkner i løpet av et par sekunder.
    openPortal(t) {
      const lock = locked.get(t);
      if (!lock || lock.opening) return;
      lock.opening = true;
      lock.halo ??= shineAround(portalPlace(bane, t), portalPlace(bane, t)[1] - middleOf(bane), LAMP_COLOURS[t.colour].rgb, set);
      group.add(lock.halo);
    },
    // Skjuler en stengt portal til den kan brukes.
    hidePortal(t, hidden) { const lock = locked.get(t); if (lock) lock.mesh.visible = !hidden; },
    // Banen begynner på nytt, og portalen er stengt igjen.
    closePortal(t) {
      const lock = locked.get(t);
      if (!lock?.opening) return;
      lock.opening = false;
      lock.shut = 1;
      group.remove(lock.halo);
      lock.mesh.geometry.attributes.tint.setW(0, 1);
      lock.mesh.geometry.attributes.tint.needsUpdate = true;
    },
    use() {
      look.shared.uLamps.value = lamps;
      look.shared.uGleam.value = glow;
      look.shared.uPools.value = pools;
      look.shared.uFogColour.value.setRGB(...(bane.sea ? [0.03, 0.05, 0.065] : FOG_COLOURS[fogColour].rgb));
      sun.use();
      look.shared.uSunOn.value = 0;
      look.shared.uGround.value = bane.ground ?? null;
      shine?.use();
      const [shade, bright] = GRADES[!bane.key ? 'egen' : bane.sea ? 'sjo' : bane.floor.includes(SAND) ? 'arena' : bane.floor.includes(GRASS) ? 'gress' : 'inne'];
      look.shared.uShade.value.set(...shade);
      look.shared.uGrade.value.set(...bright);
      look.shared.uMoon.value = bane.sea ? 1 : 0;
      set.water.depthWrite = !bane.sea; // ellers kutter havflaten skinnet fra ålen og manetene i en rett strek
      const houses = bane.things.filter((t) => t.type === 'hus');
      look.shared.uHouses.value.forEach((v, i) => (houses[i] ? v.set((houses[i].x + houses[i].w / 2) * CELL, (houses[i].y + houses[i].h / 2) * CELL, houses[i].w * CELL / 2, houses[i].h * CELL / 2) : v.set(-1000, -1000, 0, 0)));
      if (RICH && bane.key === 'bum') look.shared.uHouses.value[9].set(TOWER.x, TOWER.z, TOWER.half, TOWER.half); // kjempehuset er rødt
    },
    // Klokka på himmelen begynner forfra.
    morning() { sun.reset(); },
    dusk() { sun.fall(); },
    update(time, delta, head) {
      if (!safe) arena?.update(delta, head);
      sun.update(safe ? 0 : delta); // lyset er pause for sola også
      shine?.update(sun.low);
      if (head) { look.shared.uHead.value.copy(head); for (const m of above) m.userData.hall?.(head); }
      if (head) fittings?.update(time, delta, head);
      if (head) watchers.update(delta, head, 1 - dim, sun.night);
      if (head) motes.update(delta, head, sun.night, !safe && dim < 0.5 && power.level > 0.3);
      look.shared.uTime.value = time;
      for (const lock of locked.values()) {
        if (!lock.opening || lock.shut === 0) continue;
        lock.shut = Math.max(0, lock.shut - delta / 2);
        const { tint } = lock.mesh.geometry.attributes;
        tint.setW(0, lock.shut);
        tint.needsUpdate = true;
      }
      look.shared.uAmbient.value.setRGB(1, 0.92, 0.74).multiplyScalar((safe ? 0.75 : normal.ambient * (outside ? 0.35 + 0.65 * sun.day : 1) + 0.045 * sun.day) * (1 - dim));
      look.shared.uGain.value = (safe ? 0.5 : normal.gain) * (1 - dim);
      const thick = sun.fog(normal.fog, FOG_COLOURS[fogColour].rgb);
      look.shared.uFog.value = safe ? 0 : thick;
      alarm.level += (alarm.goal - alarm.level) * Math.min(1, delta * 0.9);
      way?.set(safe ? 0 : shown * alarm.level * Math.max(0, 1 - dim * 1.5)); // ingenting lyser gjennom når det blir svart
      if (alarm.level > 0.01 && !safe) {
        // Kaldt, hvitt lys over alt, og et rødt som går i bølger. Under ett blink i sekundet, og aldri brått.
        const a = alarm.level * (1 - dim);
        const red = (0.5 - 0.5 * Math.cos(time * 5.2)) ** 2;
        const { uAmbient, uGain, uFog, uFogColour } = look.shared;
        const white = 0.48 * (1 - 0.6 * red);
        uAmbient.value.r += a * (white + 0.5 * red);
        uAmbient.value.g += a * (white * 1.07 + 0.015 * red);
        uAmbient.value.b += a * (white * 1.12 + 0.02 * red);
        uGain.value *= 1 - 0.25 * a;
        uFog.value *= 1 - 0.7 * a;
        const base = FOG_COLOURS[fogColour].rgb;
        const pale = [0.42 + 0.3 * red, 0.5 - 0.36 * red, 0.54 - 0.4 * red];
        if (!sun.outdoors) uFogColour.value.setRGB(...base.map((c, i) => c + (pale[i] - c) * a));
      }
      for (const f of flicker) {
        f.wait -= delta;
        if (f.wait <= 0) {
          // Et blink er av og på igjen. Minst 0,35 sekunder mellom hvert skifte gir under to blink i sekundet.
          const dim = f.target > 0.8 && Math.random() < 0.65;
          f.target = dim ? 0.06 + Math.random() * 0.4 : 0.85 + Math.random() * 0.15;
          f.wait = 0.35 + Math.random() * (dim ? 0.5 : 2.2);
        }
        f.level += (f.target - f.level) * Math.min(1, delta * 18);
      }
      if (this.steady) { power.level = 1; power.out = 0; } // en film er i gang, og da skal ikke strømmen gå på den
      else if (bane.key && alarm.level < 0.1) {
        power.wait -= delta * sun.night;
        if (power.wait <= 0) {
          power.out = 1.2 + Math.random() * 2.2;
          power.wait = 40 + Math.random() * 55;
        }
        power.out -= delta;
        power.level += ((power.out > 0 ? 0.03 : 1) - power.level) * Math.min(1, delta * (power.out > 0 ? 9 : 3));
      }
      this.dark = power.level < 0.3 && !safe;
      const { dimmed = 0 } = this; // entreen i arenaen demper lyset, se entre.js
      if (dimmed > 0.002) look.shared.uAmbient.value.multiplyScalar(1 - 0.75 * dimmed);
      const fire = (1 - 0.84 * dimmed) * (0.88 + 0.07 * Math.sin(time * 5.1) + 0.05 * Math.sin(time * 7.7 + 1));
      look.shared.uLevels.value.set(...(safe ? [1, 1, 1] : [1, flicker[0].level, flicker[1].level].map((l) => l * power.level * fed)), fire);
    },
    dispose() {
      arena?.tracks.dispose();
      arena?.cast?.dispose();
      arena?.spotlights.dispose();
      bane.ground?.dispose();
      group.traverse((o) => o.geometry?.dispose());
      made?.forEach((r) => r.release());
      shine?.dispose();
      watchers.mesh.material.dispose();
      bane.thaw();
      lamps?.dispose();
      glow.dispose();
      pools.dispose();
      doors.pictures.dispose();
    },
  };
}
