// Innredningen i gangene fra ganger.js: tak med hull i, dørkarmer, rør, møbler langs veggene, og det noen har malt og skrapt på veggene før deg.
// dress() kalles når kartet lages, så monstrene vet hva de skal gå rundt. build() kalles av verden.js og svarer med formene.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { CELL, HEIGHT, cellIndex } from './bane.js';
import * as look from './flater.js';
import { forms as shapes, rays } from './gangformer.js';
import { dressShip } from './innredning.js';
import { Furniture } from './moebler.js';
import { picture } from './ruinlys.js';
import { stepsFrom } from './steder.js';
import { placeBelongings } from './stueting.js';
import { RICH } from './svake.js';

const HALF = 0.1;       // halve tykkelsen på veggen
const LINTEL = 2.32;    // så høyt er det under bjelken i en åpning
const HOLES = 0.2;      // så stor del av taket er falt ned
const THICK = 0.11;     // tykkelsen på det som henger under taket

// Møblene i hver stil: bredde, dybde og høyde i meter, hvor stor tingen er, og hvor ofte den velges.
// Alt er så grunt at midten av ruta er fri, for der går monstrene.
const ROOMS = {
  1: { from: 'stueting', roof: 'gangtak', post: 'floor7', pick: {
    kommode: [1.2, 0.58, 1.21, 0.75, 3], nattbord: [0.57, 0.43, 0.7, 0.88, 3], koffert: [1.63, 0.24, 0.57, 0.8, 2], krakk: [0.42, 0.43, 0.44, 0.9, 2], skap: [1.19, 0.62, 1.19, 0.76, 3], sofa: [1.81, 0.82, 0.71, 0.66, 3],
  }, tops: { kommode: ['klokke', 'tv', 'hest'], nattbord: ['tv', 'lampe'], skap: ['klokke', 'hest'] } },
  2: { from: 'uteting', roof: 'wall2', post: 'floor3', pipes: 2, pick: {
    skap: [0.92, 0.43, 1.12, 1, 4], livboye: [0.78, 0.15, 0.84, 0.9, 3, 0.75], botte: [0.35, 0.34, 0.55, 0.8, 2], krakk: [0.53, 0.54, 0.44, 0.9, 2], stige: [0.66, 0.1, 2.13, 1, 2], tonne: [0.5, 0.49, 0.88, 0.9, 1],
  } },
  3: { from: 'uteting', roof: 'floor3', post: 'wall3', pipes: 3, pick: {
    sement: [0.46, 0.7, 0.18, 0.75, 2], stige: [0.66, 0.1, 2.13, 1, 3], tonne: [0.5, 0.49, 0.88, 1, 3], vaapenkasse: [1.24, 0.52, 0.46, 0.95, 2], soppel: [0.52, 0.47, 0.57, 0.95, 3], tralle: [0.59, 0.71, 1.41, 0.72, 2], sperre2: [1.56, 0.45, 1.1, 0.9, 2],
  } },
  4: { from: 'uteting', roof: 'wall4', post: 'wall4', pipes: 4, pick: {
    rusttonne: [0.64, 0.64, 0.93, 0.82, 4], tonne: [0.5, 0.49, 0.88, 1, 2], kanne: [0.36, 0.18, 0.5, 0.95, 2], dekk: [0.6, 0.17, 0.61, 1, 2], aggregat: [0.81, 0.57, 0.58, 0.9, 3], ammo: [0.09, 0.26, 0.18, 1.2, 1], sperre: [1.54, 0.63, 0.83, 0.8, 2],
  } },
};
const SIDES = [[0, -1, 0, 0], [1, 0, -Math.PI / 2, 1], [0, 1, Math.PI, 0], [-1, 0, Math.PI / 2, 1]]; // nord, øst, sør og vest, med veien tingen snur og om veggen går nord og sør

const roll = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
// Så langt stikker veggen inn i ruta. Ytterst står den på streken.
const inset = (bane, x, y, side) => (edge(bane, x, y, side) === 3 ? 0 : HALF);
const edge = (bane, x, y, side) => bane.edge(side % 2 === 1, x + (side === 1), y + (side === 2));

// Noen rom har mange av den samme tingen på rekke og rad. De står der fire ruter møtes, så midten av rutene er fri.
const ROWS = { 1: ['nattbord', 'krakk'], 2: ['botte', 'krakk', 'tonne'], 3: ['tonne', 'sement', 'soppel'], 4: ['rusttonne', 'dekk', 'tonne'] };

// share er hvor mange av plassene langs veggene som blir brukt, og arrows hvor mange piler det er mot goal. rows er { x, y, r }, midten av et område med ting på rekke, tall er rutene uten tak, og outer er share for veggene ytterst. tower er midten av en åpen hall, som får et tårn av møbler og noe lavt å huke seg bak.
export function dress(bane, { tall = null, share = 0.3, arrows = 0, goal = null, rows = null, tower = null, outer = 0, seed = Math.random() * 1000 } = {}) {
  const { inside, spots, den } = bane;
  const style = bane.floorAt(den.x, den.y);
  const used = new Set([...bane.things.filter((t) => ['portal', 'start', 'take'].includes(t.type)), ...spots, goal ?? {}, den].map((c) => cellIndex(c.x ?? 0, c.y ?? 0)));
  bane.dressed = { outer, style, seed, goal, arrows, tall, build: (...a) => build(bane, ...a) };
  if (style === 5) { dressShip(bane, { keep: [...spots, ...[-1, 0, 1].map((d) => ({ x: den.x + d, y: den.y + 1 })), den].map(({ x, y }) => [x, y]), watched: 0.6, bare: 9, roof: 0.6 }); return; }
  const list = [];
  for (const { x, y } of inside) {
    if (used.has(cellIndex(x, y)) || bane.waterAt(x, y)) continue;
    const { pick, from, tops } = ROOMS[bane.floorAt(x, y)];
    const names = Object.keys(pick);
    const total = names.reduce((sum, n) => sum + pick[n][4], 0);
    for (const [side, [dx, dy, turn]] of SIDES.entries()) {
      const n = x * 5.3 + y * 17.1 + side * 3.7 + seed;
      const kind = edge(bane, x, y, side);
      if (kind % 2 !== 1 || roll(n) > (kind === 3 ? outer : share) || list.some((o) => o.cell === cellIndex(x, y))) continue;
      let left = roll(n + 0.3) * total;
      const name = names.find((k) => (left -= pick[k][4]) <= 0) ?? names[0];
      if (list.some((o) => o.name === name && Math.hypot(o.x - (x + 0.5) * CELL, o.z - (y + 0.5) * CELL) < 5)) continue;
      const [w, d, h, size, , up = 0] = pick[name];
      const [wide, deep, high] = [w * size, d * size, h * size];
      const slide = (roll(n + 0.6) - 0.5) * Math.max(0, CELL - 0.5 - wide);
      const off = CELL / 2 - inset(bane, x, y, side) - 0.03 - deep / 2;
      const top = tops?.[name];
      list.push({ name, from, x: (x + 0.5) * CELL + dx * off + (dy ? slide : 0), y: up, z: (y + 0.5) * CELL + dy * off + (dx ? slide : 0), turn: turn + (up ? 0 : (roll(n + 0.8) - 0.5) * 0.08), wide, deep, high, size,
        top: top && roll(n + 0.9) < 0.75 ? top[Math.floor(roll(n + 0.7) * top.length)] : null, cell: cellIndex(x, y), up });
    }
  }
  if (rows) {
    const kind = ROWS[bane.floorAt(rows.x, rows.y)] ?? [];
    const name = kind[Math.floor(roll(seed + 5) * kind.length)];
    for (let y = rows.y - rows.r; name && y <= rows.y + rows.r; y++) for (let x = rows.x - rows.r; x <= rows.x + rows.r; x++) {
      const four = [[x, y], [x - 1, y], [x, y - 1], [x - 1, y - 1]];
      if (!four.every(([a, b]) => bane.floorAt(a, b) === bane.floorAt(rows.x, rows.y) && !used.has(cellIndex(a, b)) && !bane.waterAt(a, b))) continue;
      if ([[true, x, y], [true, x, y - 1], [false, x, y], [false, x - 1, y]].some((e) => bane.edge(...e))) continue;
      const { from, pick, tops } = ROOMS[bane.floorAt(x, y)];
      const [w, d, h, size] = pick[name];
      list.push({ name, from, x: x * CELL, y: 0, z: y * CELL, turn: roll(seed + 6) * 6, wide: w * size, deep: d * size, high: h * size, size, top: tops?.[name] ? 'tv' : null, cell: -1, up: 0 });
    }
  }
  if (tower) list.push(...towers(tower));
  bane.dressed.belongings = list;
  bane.furniture = new Furniture(list.filter((o) => !o.up));
  bane.solidAt = (x, y, z) => bane.furniture.touches(x, y, z);
}

// Tårnet står der fire ruter møtes, så midten av rutene er fri for dem som jager. Det nederste er fast, resten er bare til å se på.
// Rundt det står fire lave koffertstabler og nattbord, høye nok til å skjule en ape som huker seg.
function towers({ x, y }) {
  const [cx, cz] = [x * CELL, y * CELL];
  const put = (name, dx, up, dz, turn, more = {}) => { const [w, d, h, size] = ROOMS[1].pick[name] ?? [0.5, 0.5, 0.5, 0.85]; const s = more.size ?? size; return { name, from: 'stueting', x: cx + dx, y: up, z: cz + dz, turn, wide: w * s, deep: d * s, high: h * s, size: s, top: more.top ?? null, cell: -1, up: up || (more.loose ? 0.001 : 0) }; };
  const base = put('skap', 0, 0, 0.3, 0.06), back = put('skap', 0.04, 0, -0.3, Math.PI + 0.1);
  return [base, back,
    put('kommode', -0.05, base.high, 0.06, 0.5), put('tv', -0.1, base.high + 0.9, 0.05, 0.3), put('sofa', 0.1, base.high + 0.0, -0.35, 2.7, { size: 0.5 }),
    put('kommode', -2.05, 0, 0.1, 1.3, { size: 0.5, top: 'tv' }), put('kommode', 1.95, 0, -0.1, -1.7, { size: 0.5, top: 'lampe' }), put('sofa', 0.1, 0, 2.0, 0.15, { size: 0.68 }), put('sofa', -0.1, 0, -2.0, Math.PI - 0.12, { size: 0.68 })];
}

// --- Formene ---

let forms = {};
async function load(set, from, renderer) {
  const file = (name) => new URL(name, import.meta.url).href;
  forms[from] ??= new GLTFLoader().loadAsync(file(`./modeller/${from}.glb`)).then((gltf) => {
    const out = {};
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => { if (o.isMesh && !o.name.startsWith('fjern')) out[o.name.split('-')[1]] = o.geometry; });
    return out;
  });
  forms[from].catch(() => { delete forms[from]; });
  if (from === 'uteting' && !set.uteting) {
    const map = await picture('uteting', { repeat: false, renderer, along: 4 });
    if (map.flipY) { map.flipY = false; map.anisotropy = 4; map.needsUpdate = true; }
    set.uteting = look.surface(map, { dirt: 0.2, bright: 2.1, relief: 0.35 });
  }
  if (from === 'stueting' && !set.gangtak) {
    const map = await new THREE.TextureLoader().loadAsync(file('../room/ceiling.webp'));
    Object.assign(map, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    set.gangtak = look.surface(map, { dirt: 0.8, bright: 1.05 });
  }
  return forms[from];
}

const steps = (from, to, most) => { const n = Math.max(1, Math.ceil((to - from) / most)); return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n); };

// En boks fra a til b med lys på alle sidene. faces er sidene som tegnes: x, X, y, Y, z og Z. dark er et tall, eller regnes ut fra høyden.
function box(parts, material, a, b, { size = 2, faces = 'xXyYzZ', dark = 1 } = {}) {
  const part = parts.get(material, Math.floor((a[0] + b[0]) / 2 / CELL), Math.floor((a[2] + b[2]) / 2 / CELL));
  for (const [i, face] of [...'xXyYzZ'].entries()) {
    if (!faces.includes(face)) continue;
    const axis = i >> 1;
    const plus = i % 2;
    const [p, q] = [[2, 1], [0, 2], [0, 1]][axis];
    const at = (u, v, out = 0) => { const r = [0, 0, 0]; r[axis] = (plus ? b : a)[axis] + (plus ? out : -out); r[p] = u; r[q] = v; return r; };
    const normal = [0, 0, 0];
    normal[axis] = plus ? 1 : -1;
    parts.sheet(part, steps(a[p], b[p], 0.7), steps(a[q], b[q], 0.7), (axis === 2) !== Boolean(plus), (u, v) => at(u, v), (u, v) => [u / size, v / size], (u, v) => at(u, v, 0.08), normal, axis !== 1 && dark.call ? (u, v) => dark(v) : () => (dark.call ? dark(a[1]) : dark));
  }
}

// Et rør langs x eller z, med muffer der det er skjøtt.
function pipe(parts, material, from, to, r) {
  const along = from[0] === to[0] ? 2 : 0;
  const across = along ? 0 : 2;
  const part = parts.get(material, Math.floor(from[0] / CELL), Math.floor(from[2] / CELL));
  const long = to[along] - from[along];
  const ring = [];
  for (let d = 0; d < long; d += 2) for (const [e, w] of [[0, 1], [0.86, 1], [0.86, 1.35], [0.98, 1.35], [0.98, 1]]) if (d + e < long) ring.push([d + e, w]);
  ring.push([long, 1]);
  const first = part.position.length / 3;
  const [ROUND, SPAN] = [8, 9];
  for (const [d, w] of ring) for (let i = 0; i <= ROUND; i++) {
    const t = (i / ROUND) * Math.PI * 2;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    const p = [0, from[1] + s * r * w, 0];
    p[along] = from[along] + d;
    p[across] = from[across] + c * r * w;
    const n = [0, s, 0];
    n[across] = c;
    parts.point(part, p, [i / ROUND * 0.5, d / 2], parts.light.at(p[0] + n[0] * 0.05, p[1] + s * 0.05, p[2] + n[2] * 0.05, ...n), 0.9);
  }
  for (let j = 0; j < ring.length - 1; j++) for (let i = 0; i < ROUND; i++) {
    const k = first + j * SPAN + i;
    part.index.push(...(along ? [k, k + SPAN, k + 1, k + 1, k + SPAN, k + SPAN + 1] : [k, k + 1, k + SPAN, k + 1, k + SPAN + 1, k + SPAN]));
  }
}

// Taket mangler noen steder. Der henger rammen igjen, og du ser rett opp i mørket.
function roofs(parts, bane) {
  const { seed, tall } = bane.dressed;
  const lamp = new Set(bane.things.filter((t) => t.type === 'lampe').map((t) => cellIndex(t.x, t.y)));
  const all = [...bane.inside, ...bane.cut, ...bane.secrets.flatMap((s) => s.cells), ...bane.spots, ...[-1, 0, 1].flatMap((d) => [0, 1].map((e) => ({ x: bane.den.x + d, y: bane.den.y + e })))];
  // Hullene henger litt sammen, som om noe har kommet ned gjennom dem.
  const open = new Set(all.filter(({ x, y }) => (!lamp.has(cellIndex(x, y)) && 0.6 * roll(Math.floor(x / 2) * 3.1 + Math.floor(y / 2) * 7.7 + seed) + 0.4 * roll(x * 9.1 + y * 4.3 + seed) < HOLES) || tall?.has(cellIndex(x, y))).map(({ x, y }) => cellIndex(x, y)));
  const us = [0, 0.35, 1, 1.65, 2];
  for (const { x, y } of all) {
    const [x0, z0] = [x * CELL, y * CELL];
    if (open.has(cellIndex(x, y))) continue;
    const near = [0, 1, 2, 3].map((side) => edge(bane, x, y, side) > 0);
    const dim = (u, v) => 0.62 + 0.38 * Math.min(1, Math.min(near[0] ? v : 9, near[2] ? CELL - v : 9, near[3] ? u : 9, near[1] ? CELL - u : 9) / 0.5);
    parts.sheet(parts.get(ROOMS[bane.floorAt(x, y)].roof, x, y), us, us, false, (u, v) => [x0 + u, HEIGHT, z0 + v], (u, v) => [(x0 + u) / 2, (z0 + v) / 2],
      (u, v) => [x0 + Math.min(CELL - 0.15, Math.max(0.15, u)), HEIGHT - 0.12, z0 + Math.min(CELL - 0.15, Math.max(0.15, v))], [0, -1, 0], dim, bane.cornerAt(x, y));
    // Kanten rundt hullet.
    for (const [side, [dx, dy]] of SIDES.entries()) {
      if (!open.has(cellIndex(x + dx, y + dy)) || near[side]) continue;
      const [cx, cz] = [x0 + 1 + dx, z0 + 1 + dy];
      const [w, d] = dx ? [0.05, 1] : [1, 0.05];
      box(parts, ROOMS[bane.floorAt(x, y)].post, [cx - w, HEIGHT - 0.06, cz - d], [cx + w, HEIGHT + 0.14, cz + d]);
    }
  }
  return open;
}

// Karmer i åpningene. Der åpningen er én rute bred, ligger det en bjelke over.
function frames(parts, bane) {
  const has = (vertical, x, y) => bane.edge(vertical, x, y) === 1;
  const inHall = (vertical, x, y) => bane.floorAt(x, y) && bane.floorAt(vertical ? x - 1 : x, vertical ? y : y - 1);
  for (const vertical of [true, false]) for (let y = 1; y < 31; y++) for (let x = 1; x < 31; x++) {
    if (has(vertical, x, y) || !inHall(vertical, x, y)) continue;
    const material = ROOMS[bane.floorAt(x, y)].post;
    const before = vertical ? has(true, x, y - 1) : has(false, x - 1, y);
    const after = vertical ? has(true, x, y + 1) : has(false, x + 1, y);
    const crossed = (n) => (vertical ? [x - 1, x].some((k) => has(false, k, y + n)) : [y - 1, y].some((k) => has(true, x + n, k)));
    const [line, begin] = vertical ? [x * CELL, y * CELL] : [y * CELL, x * CELL];
    const put = (from, to, low, high, more) => box(parts, material, vertical ? [line - 0.15, low, from] : [from, low, line - 0.15], vertical ? [line + 0.15, high, to] : [to, high, line + 0.15], more);
    const ends = [before && !crossed(0), after && !crossed(1)];
    if (ends[0]) put(begin + 0.06, begin + 0.2, 0, HEIGHT, { faces: vertical ? 'xXZ' + 'z' : 'zZX' + 'x' });
    if (ends[1]) put(begin + CELL - 0.2, begin + CELL - 0.06, 0, HEIGHT, { faces: 'xXzZ' });
    if ((before || crossed(0)) && (after || crossed(1)) && (ends[0] || ends[1])) put(begin + 0.1, begin + CELL - 0.1, LINTEL, HEIGHT, { faces: vertical ? 'xXy' : 'zZy' });
  }
}

// Rør og kabler under taket. De går tvers gjennom veggene, langs noen av radene.
function pipes(parts, bane, material, many) {
  const { seed } = bane.dressed;
  const [xs, ys] = ['x', 'y'].map((k) => bane.inside.map((c) => c[k]));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  for (let i = 0; i < many * 2; i++) {
    const down = i % 2 === 1;
    const [low, high] = down ? [x0, x1] : [y0, y1];
    const row = low + 1 + Math.floor(roll(i * 3.3 + seed) * (high - low - 1));
    const line = row * CELL + 0.42 + 0.2 * roll(i + seed);
    const [from, to] = down ? [y0, y1] : [x0, x1];
    for (let k = from; k <= to;) {
      const free = (n) => bane.floorAt(...(down ? [row, n] : [n, row]));
      if (!free(k)) { k++; continue; }
      let end = k;
      while (end < to && free(end + 1)) end++;
      for (const [shift, r] of [[0, 0.075], [0.19, 0.045], [0.31, 0.03]]) {
        const y = HEIGHT - THICK - (down ? 0.02 : 0.2);
        const at = (n) => (down ? [line + shift, y, n] : [n, y, line + shift]);
        pipe(parts, material, at(k * CELL), at((end + 1) * CELL), r);
      }
      k = end + 1;
    }
  }
}

// --- Det noen har gjort med veggene og gulvet ---

const MARKS = { pil: 0, streker: 1, klor: 2, hand: 3, flekk: 4, dam: 5, lop: 6, blad: 7 };
let atlas = null;
function drawn() {
  if (atlas) return atlas;
  const S = 256;
  const canvas = Object.assign(document.createElement('canvas'), { width: S * 4, height: S * 2 });
  const pen = canvas.getContext('2d');
  const cell = (name, draw) => { const i = MARKS[name]; pen.save(); pen.translate((i % 4) * S, Math.floor(i / 4) * S); pen.beginPath(); pen.rect(3, 3, S - 6, S - 6); pen.clip(); draw(); pen.restore(); };
  // Et strøk med pensel eller kritt: mange tynne streker ved siden av hverandre, og litt som mangler.
  const stroke = (points, wide, colour, seed = 1, dry = 0.25) => {
    pen.lineCap = 'round';
    for (let k = 0; k < wide; k++) {
      const off = k - wide / 2;
      pen.strokeStyle = colour;
      pen.globalAlpha = roll(k * 3.1 + seed) < dry ? 0.25 : 0.85;
      pen.lineWidth = 1.6;
      pen.beginPath();
      points.forEach(([x, y], i) => {
        const [px, py] = points[Math.max(0, i - 1)];
        const [nx, ny] = points[Math.min(points.length - 1, i + 1)];
        const long = Math.hypot(nx - px, ny - py) || 1;
        const [ox, oy] = [-(ny - py) / long * off + roll(i + k + seed), (nx - px) / long * off + roll(i * 2 + k + seed)];
        if (i) pen.lineTo(x + ox, y + oy); else pen.moveTo(x + ox + 5 * roll(k + seed), y + oy);
      });
      pen.stroke();
    }
    pen.globalAlpha = 1;
  };
  cell('pil', () => { stroke([[34, 132], [90, 124], [150, 130], [214, 126]], 22, '#fff', 1); stroke([[150, 64], [186, 98], [222, 128]], 20, '#fff', 2); stroke([[222, 124], [184, 160], [148, 196]], 20, '#fff', 3); for (const x of [70, 118, 176]) stroke([[x, 138], [x + 1, 150 + 40 * roll(x)]], 4, '#fff', x); });
  cell('streker', () => { for (let g = 0; g < 3; g++) { for (let i = 0; i < 4; i++) stroke([[22 + g * 76 + i * 14, 80 + 8 * roll(g + i)], [20 + g * 76 + i * 14, 168]], 5, '#fff', g * 5 + i); if (g < 2) stroke([[12 + g * 76, 160], [76 + g * 76, 86]], 5, '#fff', g + 9); } });
  cell('klor', () => { for (let i = 0; i < 4; i++) { const x = 46 + i * 44; const g = pen.createLinearGradient(0, 20, 0, 236); g.addColorStop(0, 'rgba(255,255,255,.1)'); g.addColorStop(0.2, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = g; pen.beginPath(); pen.moveTo(x + 14, 22 + 12 * roll(i)); pen.quadraticCurveTo(x + 30, 120, x - 8, 226 - 30 * roll(i + 3)); pen.quadraticCurveTo(x + 10, 120, x + 4, 30); pen.fill(); } });
  cell('hand', () => { pen.fillStyle = '#fff'; pen.globalAlpha = 0.85; pen.beginPath(); pen.ellipse(128, 164, 40, 46, 0, 0, 7); pen.fill(); for (const [x, y, a, l] of [[84, 98, -0.35, 40], [112, 78, -0.1, 48], [142, 78, 0.08, 48], [170, 96, 0.3, 42], [188, 158, 1.05, 32]]) { pen.beginPath(); pen.ellipse(x, y, 12, l, a, 0, 7); pen.fill(); } pen.globalAlpha = 1; pen.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { pen.globalAlpha = 0.6 * roll(i + 7); pen.beginPath(); pen.arc(256 * roll(i), 256 * roll(i + 0.5), 1 + 4 * roll(i + 0.2), 0, 7); pen.fill(); } });
  const blob = (seed, many, soft) => { for (let i = 0; i < many; i++) { const [x, y, r] = [128 + 70 * (roll(i + seed) - 0.5) * 1.4, 128 + 70 * (roll(i * 2 + seed) - 0.5) * 1.4, 22 + 46 * roll(i * 3 + seed)]; const g = pen.createRadialGradient(x, y, r * soft, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = g; pen.fillRect(0, 0, 256, 256); } };
  cell('flekk', () => blob(2, 14, 0.1));
  // Sprut rundt en ujevn flekk, så den ikke ser ut som skyggen av noe.
  cell('dam', () => { blob(31, 9, 0.75); for (let i = 0; i < 46; i++) { const [a, d] = [roll(i + 60) * 6.28, 52 + 66 * roll(i + 90)]; pen.fillStyle = `rgba(255,255,255,${0.35 + 0.4 * roll(i + 7)})`; pen.beginPath(); pen.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 1.5 + 6 * roll(i + 30) ** 3 * 2, 1.5 + 4 * roll(i + 31) ** 2, a, 0, 7); pen.fill(); } });
  // Det renner fra taket: ujevnt øverst, og noen renner er mye lengre enn andre.
  cell('lop', () => { for (let i = 0; i < 26; i++) { const x = 8 + i * 9 + 8 * roll(i); const l = (i % 4 ? 30 + 90 * roll(i + 4) : 110 + 135 * roll(i + 4)) * (0.45 + 0.55 * Math.sin((x / 256) * Math.PI)); const wide = i % 4 ? 12 + 16 * roll(i + 2) : 4 + 7 * roll(i + 2); for (const [w, a] of [[wide, 0.28], [wide * 0.5, 0.35]]) { const g = pen.createLinearGradient(0, 0, 0, l); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.55, `rgba(255,255,255,${a * 0.7})`); g.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = g; pen.beginPath(); pen.ellipse(x, 0, w / 2, l, 0, 0, 7); pen.fill(); } } });
  cell('blad', () => { for (let i = 0; i < 4; i++) { pen.save(); pen.translate(60 + 45 * i, 70 + 110 * roll(i + 1)); pen.rotate(roll(i) * 6); pen.fillStyle = `rgba(255,255,255,${0.75 + 0.2 * roll(i)})`; pen.fillRect(-26, -34, 52, 68); pen.fillStyle = 'rgba(120,120,120,.9)'; for (let l = 0; l < 6; l++) pen.fillRect(-19, -26 + l * 9, 24 + 14 * roll(i + l), 2.5); pen.restore(); } });
  atlas = new THREE.CanvasTexture(canvas);
  atlas.anisotropy = 4;
  return atlas;
}

const paint = () => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uMap: { value: drawn() } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  vertexShader: /* glsl */`
    attribute vec3 lightS, lightA, lightB; attribute vec2 lightF; attribute vec4 tint; uniform vec4 uLevels; uniform float uGain; uniform vec3 uAmbient;
    varying vec2 vUv; varying vec3 vLight, vW; varying vec4 vTint;
    void main() { vUv = uv; vTint = tint; vW = position; vLight = (lightS * uLevels.x + lightA * uLevels.y + lightB * uLevels.z) * uGain + uAmbient; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uMap; varying vec2 vUv; varying vec3 vLight, vW; varying vec4 vTint;
    ${look.FINISH}
    void main() {
      float a = texture2D(uMap, vUv).a;
      float far = distance(vW, cameraPosition);
      // tint.a over 1 er maling som lyser litt av seg selv, så du ser pilene på avstand.
      float own = max(0.0, vTint.a - 1.0);
      gl_FragColor = vec4(finish(vTint.rgb * (vLight * 1.2 + own)), a * min(vTint.a, 1.0) * (1.0 - 0.9 * fogAmount(far)));
      #include <colorspace_fragment>
    }`,
});

function traces(parts, bane) {
  const { seed, goal, arrows, outer } = bane.dressed;
  const [tint, busy] = [[], new Set((bane.dressed.belongings ?? bane.fittings?.boxes ?? []).map((o) => o.cell))];
  const part = parts.get('merker', 0, 0);
  const quad = (name, points, normal, colour) => {
    const i = MARKS[name];
    const first = part.position.length / 3;
    points.forEach((p, k) => {
      const l = parts.light.at(p[0] + normal[0] * 0.08, p[1] + normal[1] * 0.08, p[2] + normal[2] * 0.08, ...normal);
      parts.point(part, p, [((i % 4) + (k === 1 || k === 2 ? 1 : 0)) / 4, 1 - (Math.floor(i / 4) + (k > 1 ? 0 : 1)) / 2], l, 1);
      tint.push(...colour);
    });
    part.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  // På veggen: midten av tegningen er along bortover ruta og up over gulvet. flip snur den.
  const onWall = (name, x, y, side, { along = 1, up = 1.3, wide = 0.8, high = wide, flip = false, colour }) => {
    const [dx, dy] = SIDES[side];
    const out = CELL / 2 - inset(bane, x, y, side) - 0.004;
    const right = [-dy, dx]; // mot høyre når du ser på veggen
    const mid = [(x + 0.5) * CELL + dx * out + right[0] * (along - 1), (y + 0.5) * CELL + dy * out + right[1] * (along - 1)];
    const p = (u, v) => [mid[0] + right[0] * u * wide / 2, up + v * high / 2, mid[1] + right[1] * u * wide / 2];
    const s = flip ? -1 : 1;
    const corners = [p(-s, -1), p(s, -1), p(s, 1), p(-s, 1)];
    quad(name, corners, [-dx, 0, -dy], colour);
    if (flip) { const k = part.index.length; [part.index[k - 5], part.index[k - 4]] = [part.index[k - 4], part.index[k - 5]]; [part.index[k - 2], part.index[k - 1]] = [part.index[k - 1], part.index[k - 2]]; }
  };
  const onFloor = (name, x, y, wide, turn, colour) => {
    const [cx, cz] = [(x + 0.5) * CELL, (y + 0.5) * CELL];
    const p = (u, v) => [cx + (u * Math.cos(turn) - v * Math.sin(turn)) * wide / 2, 0.012, cz + (u * Math.sin(turn) + v * Math.cos(turn)) * wide / 2];
    quad(name, [p(-1, 1), p(1, 1), p(1, -1), p(-1, -1)], [0, 1, 0], colour);
  };
  const walls = (x, y) => [0, 1, 2, 3].filter((s) => edge(bane, x, y, s) === 1 || (outer && edge(bane, x, y, s) === 3));

  // Pilene peker dit du skal gå for å komme til goal. De nærmeste portalen kommer først, og så er det lengre mellom dem.
  if (goal && arrows) {
    const way = stepsFrom(bane, goal);
    const far = Math.max(...bane.inside.map((c) => way[cellIndex(c.x, c.y)]));
    const done = [];
    for (const { x, y } of [...bane.inside].sort((a, b) => roll(a.x * 3.3 + a.y * 8.1 + seed) - roll(b.x * 3.3 + b.y * 8.1 + seed))) {
      if (done.length >= arrows) break;
      const n = way[cellIndex(x, y)];
      if (n < 2 || n > far - 1 || busy.has(cellIndex(x, y)) || done.some((d) => Math.hypot(d.x - x, d.y - y) < 4.5)) continue;
      const to = [0, 1, 2, 3].find((s) => !edge(bane, x, y, s) && way[cellIndex(x + SIDES[s][0], y + SIDES[s][1])] === n - 1);
      const side = to === undefined ? undefined : walls(x, y).find((s) => s % 2 !== to % 2);
      if (side === undefined) continue;
      const [dx, dy] = SIDES[side];
      const right = SIDES[to][0] * -dy + SIDES[to][1] * dx > 0;
      onWall('pil', x, y, side, { up: 1.35, wide: 0.95, high: 0.8, flip: !right, colour: [0.22, 0.95, 0.4, 1.22] });
      done.push({ x, y });
      busy.add(cellIndex(x, y));
    }
  }
  const STAINS = { 1: [0.16, 0.12, 0.05, 0.7], 2: [0.1, 0.14, 0.1, 0.7], 3: [0.05, 0.05, 0.05, 0.7], 4: [0.12, 0.03, 0.02, 0.8], 5: [0.03, 0.04, 0.06, 0.6] };
  // Noen har kjent på de falske veggene før deg.
  for (const { x, y, side } of bane.secrets) for (const k of [0, 1, 2]) onWall('hand', x, y, side, { along: 0.65 + k * 0.33, up: 0.95 + 0.17 * (k % 2), wide: 0.24, high: 0.26, flip: k === 0, colour: [0.24, 0.15, 0.06, 0.9] });
  for (const { x, y } of bane.inside) {
    const [here, DIRT] = [bane.floorAt(x, y), STAINS[bane.floorAt(x, y)]];
    const n = x * 7.7 + y * 3.9 + seed;
    const free = walls(x, y).filter(() => !busy.has(cellIndex(x, y)));
    const wet = bane.waterAt(x, y);
    if (free.length && roll(n + 0.1) < 0.4) {
      const side = free[Math.floor(roll(n + 0.2) * free.length)];
      const r = roll(n + 0.4);
      const along = 0.6 + 0.8 * roll(n + 0.5);
      if (r < 0.3) onWall('klor', x, y, side, { along, up: 1.25, wide: 0.75, high: 1, flip: r < 0.15, colour: [0.02, 0.015, 0.01, 0.9] });
      else if (r < 0.45) onWall('streker', x, y, side, { along, up: 1.0, wide: 0.7, colour: here === 1 ? [0.1, 0.07, 0.04, 0.9] : [0.75, 0.75, 0.7, 0.8] });
      else if (r < 0.62) for (const k of [0, 1]) onWall('hand', x, y, side, { along: along + k * 0.32, up: 1.0 + 0.16 * k, wide: 0.24, high: 0.26, flip: k === 0, colour: [0.24, 0.15, 0.06, 0.85] });
      else onWall('lop', x, y, side, { along: 1, up: 1.9, wide: 1.1 + 0.8 * roll(n + 0.9), high: 1.6, flip: r > 0.8, colour: DIRT });
    }
    if (wet) continue;
    const g = roll(n + 0.7);
    if (g < 0.12) onFloor('dam', x, y, 1.7, g * 60, [DIRT[0] * 0.4, DIRT[1] * 0.4, DIRT[2] * 0.4, 0.5]);
    else if (g < 0.24) onFloor('flekk', x, y, 1.9, g * 60, [...DIRT.slice(0, 3), DIRT[3] * 0.55]);
    else if (g < 0.32 && here !== 4) onFloor('blad', x, y, 1.3, g * 60, [0.75, 0.72, 0.6, 1]);
  }
  return new Float32Array(tint);
}

// parts lager samme slags flater som resten av rommet, men i større biter, så det blir få å tegne.
async function build(bane, { parts, into, set, renderer }) {
  const { style, belongings } = bane.dressed;
  const out = [];
  const room = ROOMS[style];
  if (room) {
    const kinds = [...new Set(belongings.map((o) => o.from))];
    if ([...bane.floor].includes(1)) await load(set, ROOMS[1].from, renderer); // taket hører med dit
    const { seed, tall } = bane.dressed, open = roofs(parts, bane);
    frames(parts, bane);
    if (RICH) { shapes(parts, bane, { open, tall, box, seed }); const light = rays(bane, { open, tall, seed }); if (light) out.push(light); }
    if (room.pipes) pipes(parts, bane, 'wall4', room.pipes);
    for (const from of kinds) out.push(placeBelongings(parts, bane, await load(set, from, renderer), belongings.filter((o) => o.from === from), from));
  }
  const tint = traces(parts, bane);
  set.merker ??= paint();
  parts.pour(into);
  for (const mesh of parts.meshes(set)) {
    if (mesh.material === set.merker) { mesh.geometry.setAttribute('tint', new THREE.BufferAttribute(tint, 4)); mesh.renderOrder = 1; }
    out.push(mesh);
  }
  return out;
}
