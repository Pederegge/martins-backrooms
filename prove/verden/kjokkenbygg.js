// Alt man ser på kjøkkenet: rommet, bordet, benkene og maten. Hvor det står og hva det gjør, er i kjokken.js, og overflatene er i kjokkenflater.js.
import * as THREE from 'three';
import * as look from './flater.js';
import { sleepingCat } from './langtned.js';
import { Shade, rich, shafts } from './dagslys.js';
import { Bits } from './dyr.js';
import { finish } from './hemmelig.js';
import { BAGS, BENCH, BOWL, CAKE, DUCK, HOOD, JAR, JARS, MUG, PLACES, PLATES, SHAKERS, SHELF, SPOON, TABLE, TAP, TEA, TOAST, WATER, YOLK } from './kjokken.js';
import { BIG, bigWindow, outside } from './kjempevindu.js';
import { glazes } from './kjokkenflater.js';
import { outdoors, prints, spotOf } from './kjokkentrykk.js';
import { painted } from './maling.js';
import { Ants } from './maur.js';
import { MOODS, Pile, falling, grit, gritMany, picture } from './ruinlys.js';
import { sign } from './skilt.js';
import { rollB as roll } from './smaatt.js';
import { RICH } from './svake.js';
import { rounded } from './treklosser.js';
import { grounded } from './underskygge.js';

const [X0, X1, Z0, Z1, TOP] = [1.5, 58.5, 3.6, 62, 36]; // rommet
const PANE = RICH ? BIG : [22, 46, 14, 31];             // vinduet: z0, z1, y0, y1
const TRAIL = [[36.2, 47.3], [38.4, 46.9], [41, 47.6], [42.2, 50], [41.6, 53.2], [39.4, 54.6], [37.7, 53], [37.3, 50.6], [35.7, 49]]; // maurene på bordet

const M = () => new THREE.Matrix4();
const at = (x, y, z) => M().makeTranslation(x, y, z);
const lathe = (points, sides = 36) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);
const turned = (y) => M().makeRotationY(y);

// Normaler uten skjøt der formen møter seg selv.
function smooth(g) {
  g.computeVertexNormals();
  const [p, n, same] = [g.attributes.position, g.attributes.normal, new Map()];
  const key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1000)).join();
  for (let i = 0; i < p.count; i++) { const k = key(i); const sum = same.get(k) ?? same.set(k, new THREE.Vector3()).get(k); sum.x += n.getX(i); sum.y += n.getY(i); sum.z += n.getZ(i); }
  for (const v of same.values()) v.normalize();
  for (let i = 0; i < p.count; i++) { const v = same.get(key(i)); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

// En banan: tykkest på midten, med en liten stilk.
function banana(long, thick) {
  const [rows, sides] = [14, 10];
  const g = new THREE.CylinderGeometry(1, 1, 1, sides, rows);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5;
    const r = thick * (t > 0.92 ? 0.22 : Math.min(1, 0.25 + 3.2 * Math.sin(Math.PI * Math.min(1, t / 0.94)) ** 0.8 * 0.4));
    const a = (t - 0.5) * 1.7;
    const [x, z] = [p.getX(i) * r, p.getZ(i) * r];
    const R = long / 1.7;
    p.setXYZ(i, Math.sin(a) * (R + x), R - Math.cos(a) * (R + x), z);
  }
  return smooth(g);
}

// Keramikk som er dreid for hånd. uv sier hva glasuren skal tegne: kind er 1 for koppen, 2 for hank og innside og 3 for bøssene, og så kommer veien rundt og høyden over bordet.
function clay(g, kind, up = 0) {
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, kind * 100 + uv.getX(i), p.getY(i) + up);
  return g;
}

// En myk kurve gjennom punktene, til det som er dreid.
const bend = (points, many) => new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(many).map((p) => [Math.max(0, p.x), p.y]);

// Skjea i ett stykke. rows er [x, y, halv bredde, hvor dypt den er hul].
function spoon(rows, thick, sides = 20) {
  const [at, uv, index] = [[], [], []];
  rows.forEach(([x, y, wide, dip], i) => {
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const [s, up] = [Math.cos(a), Math.sin(a)];
      at.push(x, y + thick * Math.sign(up) * Math.abs(up) ** 0.6 - dip * (1 - s * s), wide * s);
      uv.push(k / sides, i / rows.length);
      if (i && k) { const [b, c] = [i * (sides + 1) + k, (i - 1) * (sides + 1) + k]; index.push(c - 1, c, b, c - 1, b, b - 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return smooth(g);
}

export async function build(bane, renderer) {
  const [woodMap, paperMap, floorMap] = await Promise.all([picture('tinghus-tre', { renderer, along: 4 }), picture('tinghus-kjokken', { renderer, along: 4 }), picture('tinghus-fliser', { renderer, along: 4 })]);
  const group = new THREE.Group();
  const [wood, gloss, steel, baked, matt, wall, floor, print] = Array.from({ length: 8 }, () => new Pile());
  const coat = painted();
  const { glaze, steel: shiny, baked: crust } = glazes([X0, X1, Z0, Z1, TOP], PANE, TABLE - 0.5);
  const mats = {
    wood: rich(grit(woodMap, { pale: 0, bright: 1.05, wet: 0.35 }), { relief: 0.03, worn: 0.12 }), gloss: glaze, steel: shiny, baked: crust,
    matt: rich(grit(coat, { pale: 0, bright: 1.3 }), { relief: 0, worn: 0.05 }), print: rich(grit(prints(), { pale: 0, bright: 1.12, wet: 0.15 }), { relief: 0, worn: 0.05 }),
    wall: rich(grit(paperMap, { pale: 0, bright: 1.0 }), { relief: 0.01, worn: 0.1 }), floor: rich(grit(floorMap, { pale: 0, bright: 0.9, wet: 0.5 }), { relief: 0.02, worn: 0.18 }),
  };
  const [cream, chrome, red, mint, white, gold, black] = [[1, 0.94, 0.8], [0.98, 1, 1.04], [0.8, 0.12, 0.07], [0.42, 0.7, 0.6], [1, 1.02, 1.08], [1, 0.74, 0.3], [0.05, 0.045, 0.045]];
  const [oak, door] = [[0.95, 0.72, 0.5], [0.5, 0.79, 0.68]];
  const shadows = [];
  const under = (x, y, z, wide, more) => shadows.push({ at: [x, y, z], wide, ...more });

  // En boks med runde kanter. scale legger bildet likt på alle sidene.
  const soft = (pile, [x, y, z], [w, h, d], tint, { round = 0.12, scale = 0.09, turn = null } = {}) => pile.add(rounded(w, h, d, { round }), at(x, y, z).multiply(turn ?? M()), tint, scale);
  const slab = (pile, [x0, x1, z0, z1, h, thick], tint, more) => soft(pile, [(x0 + x1) / 2, h - thick / 2, (z0 + z1) / 2], [x1 - x0, thick, z1 - z0], tint, more);
  // Et trykk fra arket, på en flate som ser mot turn.
  const show = (name, [x, y, z], wide, high, turn = 0, tilt = 0) => {
    const [u0, v0, u1, v1] = spotOf(name);
    const m = at(x, y, z).multiply(turned(turn)).multiply(M().makeRotationZ(tilt));
    const q = (a, b) => new THREE.Vector3((a * wide) / 2, (b * high) / 2, 0).applyMatrix4(m).toArray();
    print.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), [1, 1, 1], [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]);
  };

  // Rommet: rutete gulv, tapet med appelsiner, lister og et vindu mot vest.
  floor.quad([X0, 0, Z1], [X1, 0, Z1], [X1, 0, Z0], [X0, 0, Z0], [1, 1, 1], null, 1 / 14);
  const paper = (a, b) => wall.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], TOP, b[1]], [a[0], TOP, a[1]], [1, 1, 1], [[0, 0], [Math.hypot(b[0] - a[0], b[1] - a[1]) / 11, 0], [Math.hypot(b[0] - a[0], b[1] - a[1]) / 11, TOP / 11], [0, TOP / 11]]);
  paper([X0, Z0], [X1, Z0]); paper([X1, Z0], [X1, Z1]); paper([X1, Z1], [X0, Z1]);
  // Veggen med vinduet er delt i fire, så sola kommer gjennom hullet.
  const [wz0, wz1, wy0, wy1] = PANE;
  const west = (z0, z1, y0, y1) => wall.quad([X0, y0, z1], [X0, y0, z0], [X0, y1, z0], [X0, y1, z1], [1, 1, 1], [[z1 / 11, y0 / 11], [z0 / 11, y0 / 11], [z0 / 11, y1 / 11], [z1 / 11, y1 / 11]]);
  if (RICH) bigWindow({ wall, gloss, matt, wood, soft, at, x: X0, walls: [Z0, Z1, TOP], tints: { white, oak, gold } });
  else {
    west(Z0, wz0, 0, TOP); west(wz1, Z1, 0, TOP); west(wz0, wz1, 0, wy0); west(wz0, wz1, wy1, TOP);
    for (const [y, z, h, d] of [[wy0, 34, 0.8, 26], [wy1, 34, 0.8, 26], [22.5, wz0, 17.8, 0.8], [22.5, wz1, 17.8, 0.8], [22.5, 34, 17, 0.45], [22.5, 34, 0.45, 24]]) soft(gloss, [X0, y, z], [1.1, h, d], white);
    soft(gloss, [X0 + 0.8, wy0 - 0.2, 34], [2.6, 0.5, 27], white, { round: 0.2 });
  }
  for (const [x, z, w, d] of [[30, Z0 + 0.15, 57, 0.4], [X1 - 0.15, 33, 0.4, 59], [X0 + 0.15, 33, 0.4, 59], [30, Z1 - 0.15, 57, 0.4]]) { soft(gloss, [x, 1.1, z], [w, 2.2, d], white); soft(gloss, [x, TOP - 0.5, z], [w + 0.4, 1, d + 0.4], white, { round: 0.3 }); }
  matt.quad([X0, TOP, Z0], [X1, TOP, Z0], [X1, TOP, Z1], [X0, TOP, Z1], [0.92, 0.88, 0.8]);
  // Hvite fliser bak benken, opp til hylla.
  gloss.quad([X0, BENCH, Z0 + 0.03], [X1, BENCH, Z0 + 0.03], [X1, SHELF - 1.2, Z0 + 0.03], [X0, SHELF - 1.2, Z0 + 0.03], [0.5, 0.47, 0.42]); // fugene
  for (let y = BENCH + 0.02, row = 0; y < SHELF - 1.4; y += 1.5, row++) for (let x = X0 - (row % 2) * 1.5; x < X1; x += 3) {
    const [a, b] = [Math.max(X0, x + 0.05), Math.min(X1, x + 2.95)];
    if (b > a) gloss.box([(a + b) / 2, y + 0.75, Z0 + 0.07], [b - a, 1.4, 0.14], { tint: [0.93, 0.95, 0.9].map((c) => c * (0.93 + 0.09 * roll(x * 3 + row))), under: false });
  }
  soft(wood, [30, SHELF - 1.25, Z0 + 0.2], [57, 0.3, 0.4], oak);
  // Gardinene henger i folder på hver side.
  if (!RICH) for (const z of [wz0 - 1.2, wz1 + 1.2]) for (let i = 0; i < 7; i++) matt.add(new THREE.CylinderGeometry(0.42, 0.55, 19, 12), at(X0 + 1.5 + 0.25 * (i % 2), 21.8, z + (i - 3) * 0.62), i % 2 ? [0.95, 0.52, 0.3] : [1, 0.62, 0.36]);
  if (!RICH) wood.tube([X0 + 1.6, 31.6, 18], [X0 + 1.6, 31.6, 50], 0.28, oak);
  if (!RICH) for (const z of [18, 50]) gloss.add(new THREE.SphereGeometry(0.5, 16, 12), at(X0 + 1.6, 31.6, z), gold);

  // Et skap eller en skuff: en ramme med et felt inni, og en knott.
  const front = (x, y, z, w, h, knob) => {
    soft(gloss, [x, y, z], [w, h, 0.3], door, { round: 0.1 });
    soft(gloss, [x, y, z + 0.1], [w - 1, h - 0.9, 0.24], door.map((c) => c * 1.1), { round: 0.1 });
    for (const [a, b, c, d] of [[0, (h - 0.9) / 2 + 0.05, w - 0.9, 0.05], [0, -(h - 0.9) / 2 - 0.05, w - 0.9, 0.05], [(w - 1) / 2 + 0.05, 0, 0.05, h - 0.8], [-(w - 1) / 2 - 0.05, 0, 0.05, h - 0.8]]) gloss.box([x + a, y + b, z + 0.15], [c, d, 0.04], { tint: door.map((k) => k * 0.45) });
    steel.add(lathe([[0, 0.42], [0.2, 0.4], [0.32, 0.25], [0.28, 0.12], [0.14, 0.05], [0.18, 0]], 20).rotateX(Math.PI / 2), at(x, y + knob, z + 0.22), gold);
  };

  for (const p of PLACES) {
    const [x0, x1, z0, z1, h, thick, kind] = p;
    const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
    if (kind === 'bord' || kind === 'krakk') {
      const tone = kind === 'bord' ? [1.1, 0.86, 0.62] : [0.9, 0.5, 0.34];
      slab(wood, p, tone, { round: 0.3 });
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const leg = lathe([[0.42, 0], [0.5, 0.4], [0.62, 1.2], [0.45, 1.7], [0.72, 2.2], [0.58, 5], [0.8, 6.4], [0.55, 6.8], [0.8, 7.2], [0.8, h - thick]], 18);
        wood.add(leg, at(cx + a * (w / 2 - 1.2), 0, cz + b * (d / 2 - 1.2)), kind === 'bord' ? oak : [0.8, 0.44, 0.3], 0.09);
        under(cx + a * (w / 2 - 1.2), 0, cz + b * (d / 2 - 1.2), [0.7, 0.7], { round: 1, soft: 1.6 });
      }
      if (kind === 'bord') for (const s of [-1, 1]) { soft(wood, [cx, h - 1.6, cz + s * (d / 2 - 1.1)], [w - 2, 1.5, 0.4], oak); soft(wood, [cx + s * (w / 2 - 1.1), h - 1.6, cz], [0.4, 1.5, d - 2], oak); }
      // Bordet er limt av brede planker.
      const many = kind === 'bord' ? 6 : 3;
      for (let k = 1; k < many; k++) under(cx, h, z0 + (k * d) / many, [w / 2 - 0.35, 0.012], { soft: 0.05, much: 0.75 });
    }
    if (kind === 'fat') {
      gloss.add(lathe([[0, 0.1], [2.3, 0.1], [2.62, 0.16], [3.5, 0.42], [3.62, 0.36], [2.7, 0], [0, 0]], 64), at(cx, TABLE + 0.02, cz), white);
      gloss.add(new THREE.TorusGeometry(3.3, 0.07, 8, 64).rotateX(Math.PI / 2), at(cx, TABLE + 0.4, cz), [0.12, 0.28, 0.62]);
      gloss.add(new THREE.TorusGeometry(2.75, 0.03, 6, 64).rotateX(Math.PI / 2), at(cx, TABLE + 0.23, cz), [0.12, 0.28, 0.62]);
      under(cx, TABLE, cz, [3.2, 3.2], { round: 1, soft: 0.9 });
      under(cx, TABLE + 0.12, cz, [1.1, 1.1], { round: 1, soft: 0.8, much: 0.45 });
    }
    if (kind === 'kjeks') {
      // Ujevn i kanten og litt sprukket på toppen, med sjokoladebiter som stikker opp.
      const edge = [[0, 0.36], [0.4, 0.365], [0.8, 0.36], [1.1, 0.34], [1.35, 0.28], [1.52, 0.18], [1.62, 0.06], [1.66, -0.06], [1.63, -0.18], [1.54, -0.29], [1.35, -0.36], [0, -0.36]];
      const along = edge.map((_, i) => edge.slice(1, i + 1).reduce((sum, [x, y], k) => sum + Math.hypot(x - edge[k][0], y - edge[k][1]), 0)); // hvor langt det er fra midten, målt på skorpa
      const g = lathe(edge, 72);
      const q = g.attributes.position;
      for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getX(i), q.getZ(i)); const far = Math.hypot(q.getX(i), q.getZ(i)); const k = 1 + (0.025 * Math.sin(a * 5 + h) + 0.02 * Math.sin(a * 9 + h * 3)) * far; q.setXYZ(i, q.getX(i) * k, q.getY(i) + (q.getY(i) > 0.2 ? 0.03 * Math.sin(a * 4 + far * 5 + h) * Math.min(1, far) : 0), q.getZ(i) * k); }
      smooth(g);
      for (let i = 0; i < q.count; i++) { const [x, z] = [q.getX(i), q.getZ(i)]; const k = along[Math.round(g.attributes.uv.getY(i) * (along.length - 1))] / (Math.hypot(x, z) + 1e-5); g.attributes.uv.setXY(i, x * k + h, z * k - h); } // målt fra midten og ut over kanten
      baked.add(g, at(cx, h - 0.38, cz), [0.92, 0.6, 0.3]);
      for (let i = 0; i < 15; i++) { const [a, r] = [i * 2.4 + h, 0.25 + 1.15 * Math.sqrt(roll(i + h))]; gloss.add(new THREE.IcosahedronGeometry(0.13 + 0.09 * roll(i * 3), 1).scale(1.15, 0.7, 1), at(cx + Math.sin(a) * r, h - 0.05, cz + Math.cos(a) * r).multiply(turned(i)), [0.13, 0.045, 0.02]); }
      for (let i = 0; i < 12; i++) { const a = i * 0.55 + h; gloss.add(new THREE.IcosahedronGeometry(0.15, 1).scale(1, 0.8, 0.6), at(cx + Math.sin(a) * 1.6, h - 0.45 + 0.2 * (roll(i) - 0.5), cz + Math.cos(a) * 1.6).multiply(turned(a)), [0.13, 0.045, 0.02]); }
      under(cx, h - 0.02, cz, [1.2, 1.2], { round: 1, soft: 0.4, much: h > 12 ? 0 : 0.7 });
    }
    if (kind === 'sukker') {
      // Sukkerbiten er presset av korn, og hjørnene er litt slitt.
      const g = rounded(w - 0.02, thick - 0.02, d - 0.02, { round: 0.16 });
      const { position: q, normal: m, uv } = g.attributes;
      for (let i = 0; i < q.count; i++) { const [a, b, c] = [m.getX(i), m.getY(i), m.getZ(i)].map(Math.abs); uv.setXY(i, 100 + cx + (a > b && a > c ? q.getZ(i) : q.getX(i)), cz + h + (b > a && b > c ? q.getZ(i) : q.getY(i))); }
      baked.add(g, at(cx, h - thick / 2, cz), [1.08, 1.05, 1]); under(cx, h - thick, cz, [w / 2 - 0.05, d / 2 - 0.05], { soft: 0.5, much: h > 12 ? 0.4 : 0.6 }); }
    if (kind === 'benk') {
      slab(wood, p, [1.2, 1, 0.78], { round: 0.25 });
      if (d < 6) continue;
      gloss.box([cx, (h - 1 + 1.4) / 2, cz - 0.4], [w - 0.4, h - 2.4, d - 0.8], { tint: mint });
      const many = Math.round(w / 6);
      for (let k = 0; k < many; k++) { const x = x0 + (k + 0.5) * (w / many); front(x, 9.9, z1 - 0.7, w / many - 0.5, 2.2, 0); front(x, 5.1, z1 - 0.7, w / many - 0.5, 6.8, 2.6); }
      under(cx, 0, cz, [w / 2 - 0.3, d / 2 - 0.5], { soft: 1.6 });
    }
    if (kind === 'skuff') {
      // Skuffen står åpen, med kluter i.
      for (const [a, y, b, sw, sh, sd] of [[x0 + 0.15, h - 1.05, cz, 0.3, 2.1, d], [x1 - 0.15, h - 1.05, cz, 0.3, 2.1, d]]) soft(gloss, [a, y, b], [sw, sh, sd], door);
      front(cx, h - 1.05, z1 - 0.15, w, 2.1, 0);
      const [u0, v0, u1, v1] = spotOf('klut');
      for (const [k, a] of [x0 + 0.35, cx + 0.05].entries()) { const b = a + w / 2 - 0.45; soft(matt, [(a + b) / 2, h - 0.2, cz - 0.4], [b - a, 0.4, d - 0.6], k ? [0.95, 0.9, 0.8] : [0.9, 0.85, 0.75], { round: 0.16 }); print.quad([a + 0.12, h + 0.008, z1 - 0.42], [b - 0.12, h + 0.008, z1 - 0.42], [b - 0.12, h + 0.008, z0 + 0.1], [a + 0.12, h + 0.008, z0 + 0.1], k ? [1, 1, 1] : [0.75, 0.95, 1.1], [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]); }
    }
    if (kind === 'boks') { slab(gloss, p, [0.1, 0.27, 0.6]); slab(gloss, [x0 - 0.06, x1 + 0.06, z0 - 0.06, z1 + 0.06, h + 0.01, 0.34], [0.9, 0.85, 0.7], { round: 0.1 }); show('te', [cx, h - 0.75, z1 + 0.012], 1.5, 0.75); under(cx, h - thick, cz, [w / 2, d / 2]); }
    if (kind === 'smor') {
      slab(gloss, [x0 - 0.4, x1 + 0.4, z0 - 0.4, z1 + 0.4, BENCH + 0.18, 0.18], white, { round: 0.08 });
      slab(gloss, [x0, x1, z0, z1, h, h - BENCH - 0.16], [1, 0.78, 0.26], { round: 0.14 });
      gloss.add(new THREE.CylinderGeometry(0.17, 0.17, d * 0.9, 18, 1, false, 0, 4.6).rotateX(Math.PI / 2), at(x1 - 0.4, h + 0.1, cz), [1, 0.82, 0.36]); // en krøll der noen har skåret
      steel.add(rounded(0.5, 0.1, 4.4, { round: 0.05 }), at(x1 + 0.9, BENCH + 0.12, cz - 0.2).multiply(turned(0.15)), chrome);
      soft(wood, [x1 + 1.28, BENCH + 0.2, cz + 2.9], [0.5, 0.4, 2], [0.6, 0.3, 0.16], { round: 0.18, turn: turned(0.15) });
      under(cx, BENCH, cz, [w / 2 + 0.4, d / 2 + 0.4], { soft: 0.5 });
    }
    if (kind === 'brod') {
      for (const [y, k] of [[BENCH + 0.95, 1], [h - 1.02, 1.08]]) baked.add(rounded(w * k, y > 14 ? 2.04 : 1.9, d * k, { round: 0.8 }), at(cx, y, cz), [0.86, 0.48, 0.2], 1);
      for (let k = 0; k < 4; k++) baked.add(new THREE.SphereGeometry(1, 16, 8).scale(1.05, 0.1, 0.2), at(cx, h - 0.03, z0 + 0.9 + k * 0.95).multiply(turned(0.35)), [1.1, 0.88, 0.6], 1);
      soft(wood, [cx, BENCH + 0.02, cz], [w + 1.2, 0.2, d + 1.4], [0.8, 0.52, 0.32], { round: 0.09 });
      under(cx, BENCH, cz, [w / 2 + 0.6, d / 2 + 0.7], { soft: 0.7 });
    }
    if (kind === 'rister') {
      const body = lathe([[0, 0], [1.9, 0], [2.08, 0.25], [2.1, 3.3], [1.9, 3.9], [1.6, 4.05], [0, 4.05]], 36);
      for (const s of [-1, 1]) gloss.add(body, at(cx + s * 1.2, BENCH + 0.02, cz), red);
      slab(gloss, [cx - 1.2, cx + 1.2, z0, z1, h - 0.14, 3.7], red, { round: 0.2 });
      slab(steel, [cx - 1.2, cx + 1.2, z0 + 0.45, z1 - 0.45, h - 0.02, 0.2], chrome, { round: 0.05 });
      for (const s of [-1, 1]) {
        gloss.box([cx, h - 0.01, cz + s * 0.85], [4.4, 0.03, 0.75], { tint: black });
        for (let k = -4; k <= 4; k++) steel.rod([cx + k * 0.5, h + 0.02, cz + s * 0.85 - 0.36], [cx + k * 0.5, h + 0.02, cz + s * 0.85 + 0.36], 0.02, chrome, 5);
      }
      // En stripe av krom rundt, spaken og bryterne.
      for (const y of [0.55, 3.2]) { for (const s of [-1, 1]) steel.add(new THREE.CylinderGeometry(2.115, 2.115, 0.12, 36, 1, true), at(cx + s * 1.2, BENCH + y, cz), chrome); steel.box([cx, BENCH + y, cz], [2.4, 0.12, z1 - z0 + 0.04], { tint: chrome }); }
      soft(gloss, [x1 + 0.12, BENCH + 2.7, cz], [0.7, 0.35, 0.9], black);
      for (let k = 0; k < 3; k++) { steel.add(new THREE.CylinderGeometry(0.34, 0.36, 0.1, 22).rotateX(Math.PI / 2), at(cx - 1.4 + k * 1.4, BENCH + 1.2, z1 + 0.05), chrome); gloss.add(new THREE.CylinderGeometry(0.24, 0.27, 0.26, 20).rotateX(Math.PI / 2), at(cx - 1.4 + k * 1.4, BENCH + 1.2, z1 + 0.16), k === 1 ? cream : black); }
      under(cx, BENCH, cz, [w / 2 - 0.1, 2], { round: 0.4, soft: 0.8 });
    }
    if (kind === 'hylle') { slab(wood, p, oak, { round: 0.15 }); for (const x of [x0 + 2, cx, x1 - 2]) { soft(wood, [x, h - 1.6, z0 + 0.6], [0.5, 2.4, 0.4], oak); soft(wood, [x, h - 0.75, z0 + 1.5], [0.5, 0.5, 2.4], oak); } }
    if (kind === 'komfyr') {
      slab(gloss, p, black, { round: 0.12 });
      soft(gloss, [cx, 6.5, 14.9], [w, 10.4, 1.7], white, { round: 0.25 });
      soft(gloss, [cx, 5.6, 15.8], [w - 2, 5, 0.2], black);
      steel.tube([cx - 3, 9, 16.4], [cx + 3, 9, 16.4], 0.24, chrome);
      for (const s of [-1, 1]) steel.tube([cx + s * 2.8, 9, 15.7], [cx + s * 2.8, 9, 16.4], 0.16, chrome);
      for (let k = 0; k < 5; k++) { steel.add(new THREE.CylinderGeometry(0.55, 0.58, 0.12, 22).rotateX(Math.PI / 2), at(x0 + 1.4 + k * 1.55, 11, 15.8), chrome); gloss.add(new THREE.CylinderGeometry(0.4, 0.44, 0.5, 20).rotateX(Math.PI / 2), at(x0 + 1.4 + k * 1.55, 11, 16), k === 2 ? red : black); }
      for (const a of [0, 1.05, 2.1]) steel.box([YOLK.x + 0.5, BENCH + 0.62, 9.5], [9, 0.14, 0.24], { tint: [0.2, 0.2, 0.21], turn: turned(a) }); // rista panna står på
      steel.add(lathe([[0, 0.3], [2.4, 0.3], [2.6, 0.1], [2.6, 0]], 32), at(YOLK.x + 0.5, BENCH + 0.35, 9.5), [0.3, 0.29, 0.28]);
    }
    if (kind === 'panne') {
      gloss.add(lathe([[0, 0], [3.7, 0], [4.3, 1.1], [4.45, 1.12], [4.5, 1.04], [3.85, -0.15], [0, -0.15]], 60), at(cx, h - 0.4 + 0.16, cz), black);
      gloss.tube([cx - 4.1, h + 0.4, cz + 1.2], [cx - 9.6, h + 1.3, cz + 3], 0.36, black, 18, 0.44);
      gloss.add(new THREE.SphereGeometry(0.44, 16, 10), at(cx - 9.6, h + 1.3, cz + 3), black);
      steel.tube([cx - 3.9, h + 0.36, cz + 1.12], [cx - 5.2, h + 0.58, cz + 1.56], 0.4, chrome, 16, 0.4);
      // Speilegget: tykkest inntil plommen, og brunt i kanten.
      const egg = lathe([[0, 0.12], [0.4, 0.12], [0.75, 0.07], [0.92, 0.045], [1, 0]], 56);
      const q = egg.attributes.position;
      for (const [k, tint, y] of [[1.04, [0.85, 0.5, 0.2], -0.02], [1, white, 0]]) {
        const g = egg.clone();
        const s = g.attributes.position;
        for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getX(i), q.getZ(i)); const r = Math.hypot(q.getX(i), q.getZ(i)); const wide = k * (2.7 + 0.35 * Math.sin(a * 3 + 1) + 0.2 * Math.sin(a * 5)); s.setXYZ(i, Math.sin(a) * r * wide, q.getY(i) + 0.04 * Math.sin(a * 7 + r * 6) * r, Math.cos(a) * r * wide); }
        smooth(g);
        gloss.add(g, at(YOLK.x, h + 0.02 + y, YOLK.z), tint);
      }
    }
    if (kind === 'vifte') {
      slab(steel, p, chrome, { round: 0.12 });
      const hood = new THREE.CylinderGeometry(1.15, HOOD.wide * Math.SQRT2, 5, 4, 1).toNonIndexed().rotateY(Math.PI / 4).scale(1, 1, HOOD.deep / HOOD.wide);
      hood.computeVertexNormals();
      steel.add(hood, at(HOOD.x, h + 2.4, HOOD.z), chrome);
      soft(steel, [cx, h + 10, Z0 + 1.2], [1.6, 13, 1.9], chrome);
    }
  }
  // Vasken, kranen og vannet.
  for (const [x, y, z, w, h, d] of [[24.15, 10.9, 9.9, 0.3, 3.2, 9], [32.85, 10.9, 9.9, 0.3, 3.2, 9], [28.5, 10.9, 5.5, 9, 3.2, 0.3], [28.5, 10.9, 14.3, 9, 3.2, 0.3], [28.5, 9.2, 9.9, 9, 0.3, 9]]) soft(steel, [x, y, z], [w, h, d], chrome);
  for (const [x, z, w, d] of [[24.1, 9.9, 0.5, 9.4], [32.9, 9.9, 0.5, 9.4], [28.5, 5.45, 9.3, 0.5], [28.5, 14.35, 9.3, 0.5]]) soft(steel, [x, BENCH + 0.03, z], [w, 0.12, d], chrome, { round: 0.05 });
  gloss.box([28.5, 5.5, 15.2], [9, 11, 0.8], { tint: mint });
  for (const s of [-1, 1]) front(28.5 + s * 2.2, 5.6, 15.7, 4.1, 7.6, 2.6);
  steel.tube([28.5, BENCH, TAP.z], [28.5, 17.6, TAP.z], 0.38, chrome, 24);
  for (const y of [BENCH + 0.1, 16.9]) steel.add(new THREE.TorusGeometry(0.42, 0.12, 10, 26).rotateX(Math.PI / 2), at(28.5, y, TAP.z), chrome);
  steel.add(new THREE.TorusGeometry(1.5, 0.36, 16, 32, Math.PI).rotateY(Math.PI / 2), at(28.5, 17.6, TAP.z + 1.5), chrome);
  steel.tube([28.5, 17.6, TAP.z + 3], [28.5, 16.4, TAP.z + 3], 0.38, chrome, 24, 0.46);
  for (const s of [-1, 1]) {
    steel.tube([28.5 + s * 2, BENCH, TAP.z], [28.5 + s * 2, 13.2, TAP.z], 0.3, chrome);
    for (let k = 0; k < 4; k++) gloss.add(new THREE.SphereGeometry(0.24, 14, 10).scale(1.5, 0.8, 0.8), at(28.5 + s * 2, 13.35, TAP.z).multiply(turned((k * Math.PI) / 2)).multiply(at(0.42, 0, 0)), white);
    gloss.add(new THREE.SphereGeometry(0.26, 16, 10).scale(1, 0.6, 1), at(28.5 + s * 2, 13.5, TAP.z), s > 0 ? [0.12, 0.3, 0.75] : red);
  }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 8.6).rotateX(-Math.PI / 2).translate(28.5, WATER, 9.9), suds());

  // Koppen med kakao, og skjea opp til kanten.
  const { x: mx, z: mz, r, rim, cocoa } = MUG;
  const deep = rim - TABLE;
  const blue = [0.16, 0.42, 0.62];
  gloss.add(clay(lathe([[0, 0], [r - 0.42, 0], [r - 0.34, 0.03], [r - 0.3, 0.12], [r - 0.2, 0.2], [r - 0.07, 0.42], [r - 0.01, 0.8], [r, 1.2], [r - 0.02, deep / 2], [r, deep - 0.4], [r + 0.04, deep - 0.12], [r + 0.02, deep], [r - 0.08, deep + 0.05], [r - 0.18, deep + 0.05]], 72), 1), at(mx, TABLE + 0.01, mz), blue);
  gloss.add(clay(lathe([[r - 0.18, deep + 0.05], [r - 0.3, deep], [r - 0.38, deep - 0.15], [r - 0.4, 0.8], [0, 0.7]], 56), 2), at(mx, TABLE + 0.01, mz), blue);
  // En rad med bananer malt på, med en brun strek rundt.
  for (let k = 0; k < 11; k++) {
    const on = at(mx, TABLE + deep / 2 + 0.05, mz).multiply(turned((k / 11) * Math.PI * 2 + 0.25)).multiply(at(0, 0, r - 0.03));
    gloss.add(banana(1.22, 0.225).translate(0, -0.365, 0), on.clone().multiply(M().makeScale(1, 1, 0.2)), [0.3, 0.13, 0.04]);
    gloss.add(banana(1.15, 0.17).translate(0, -0.35, 0), on.multiply(M().makeScale(1, 1, 0.4)), [1, 0.7, 0.1]);
  }
  gloss.add(clay(new THREE.TorusGeometry(1.15, 0.3, 16, 36, Math.PI * 1.1).rotateZ(Math.PI / 2 - 0.15).scale(1, 1, 1.25), 2, deep / 2), at(mx - r + 0.1, TABLE + deep / 2, mz), blue);
  gloss.add(lathe([[0, 0], [1.5, 0.01], [r - 0.55, 0.03], [r - 0.38, 0.1]], 48), at(mx, cocoa, mz), [0.24, 0.085, 0.035]);
  for (let k = 0; k < 26; k++) { const [a, q] = [k * 2.4, (r - 0.62) * Math.sqrt(0.35 + 0.65 * roll(k * 3))]; gloss.add(new THREE.SphereGeometry(0.05 + 0.09 * roll(k), 10, 6, 0, 7, 0, 1.57), at(mx + Math.sin(a) * q, cocoa + 0.02, mz + Math.cos(a) * q), [0.5, 0.27, 0.14]); } // bobler
  under(mx, TABLE, mz, [r - 0.2, r - 0.2], { round: 1, soft: 1.5, much: 0.75 });
  under(mx, TABLE, mz, [r - 0.42, r - 0.42], { round: 1, soft: 0.3, much: 0.8 }); // mørkest helt inntil
  const [sx0, sx1, sz0, sz1] = SPOON;
  const steep = Math.atan2(rim + 0.1 - TABLE - 0.25, sx1 - sx0);
  const slope = (x) => (rim + TABLE + 0.35) / 2 - 0.12 + ((sx0 + sx1) / 2 - x) * Math.tan(steep);
  const [bend0, mid, long] = [sx1 - 1.1, sx1 + 1, 1.6]; // der skaftet går over i skjebladet, og midten og halve lengden på bladet
  const rows = [];
  for (let i = 0; i <= 56; i++) {
    const x = i < 30 ? sx0 - 0.35 + (mid - long - sx0 + 0.35) * (i / 30) : mid - long * Math.cos(((i - 30) / 26) * Math.PI); // tettest der bladet er rundest
    const down = THREE.MathUtils.smoothstep(x, bend0, mid - 0.4);
    const oval = Math.sqrt(Math.max(0, 1 - ((x - mid) / long) ** 2));
    const end = Math.sqrt(THREE.MathUtils.clamp((x - sx0 + 0.35) / 0.5, 0, 1)); // rund i enden
    const shaft = (0.54 - 0.15 * THREE.MathUtils.smoothstep(x, sx0 + 1, bend0)) * end;
    rows.push([x, THREE.MathUtils.lerp(slope(Math.min(x, sx1)), TABLE + 0.5, down), Math.hypot(x < mid ? shaft * (1 - THREE.MathUtils.smoothstep(x, mid - long, mid - 0.2)) : 0, 1.05 * oval), 0.4 * oval * oval]);
  }
  const metal = spoon(rows, 0.085);
  const dim = rows.flatMap(([, , , dip]) => Array.from({ length: 21 }, (_, k) => { const a = (k / 20) * Math.PI * 2; const deep_ = Math.sin(a) > 0 ? dip * (1 - Math.cos(a) ** 2) : 0; return chrome.map((c) => c * (1 - 1.35 * deep_)); }).flat()); // mørkere nede i skjebladet
  steel.add(metal, at(0, 0, (sz0 + sz1) / 2), dim);
  under(sx1 + 1, TABLE, (sz0 + sz1) / 2, [1.1, 0.7], { round: 1, soft: 0.6 });
  under((sx0 + sx1) / 2 + 1.6, TABLE, (sz0 + sz1) / 2, [1.8, 0.3], { soft: 0.7, much: 0.35 });

  // Frokostblandingen: en eske med trykk på alle sider.
  const [bx, bz] = [40.1, 39.9];
  slab(matt, [38.42, 41.78, 38.22, 41.58, 14.6, 4.6], [0.93, 0.6, 0.14], { round: 0.05 });
  for (const [name, x, z, turn] of [['eske', 0, 1.692, 0], ['eske', 0, -1.692, Math.PI], ['side', 1.692, 0, Math.PI / 2], ['side', -1.692, 0, -Math.PI / 2]]) show(name, [bx + x, 12.3, bz + z], 3.36, 4.56, turn);
  matt.box([bx, 14.61, bz], [3.2, 0.03, 0.05], { tint: [0.6, 0.36, 0.08] });
  under(bx, TABLE, bz, [1.7, 1.7], { soft: 1.1, much: 0.7 });
  for (let k = 0; k < 9; k++) baked.add(new THREE.TorusGeometry(0.22, 0.09, 8, 16).rotateX(Math.PI / 2 + 0.3 * (roll(k) - 0.5)), at(37.4 + 1.5 * roll(k * 3), TABLE + 0.09, 39.2 + 2.4 * roll(k * 5)), [1, 0.72, 0.26], 1);

  // Glass med syltetøy, saltet og pepperen, og alt det andre som står framme.
  const jar = (x, y, z, size, tint, lid, name) => {
    const big = at(x, y, z).scale(new THREE.Vector3(size, size, size));
    gloss.add(lathe([[0, 0], [0.86, 0], [0.98, 0.1], [1, 0.3], [1, 1.6], [0.9, 1.85], [0.74, 2], [0.72, 2.12], [0, 2.12]], 32), big, tint);
    gloss.add(lathe([[0, 0.36], [0.72, 0.36], [0.82, 0.28], [0.84, 0], [0.8, 0]], 32), at(x, y + 2.08 * size, z).scale(new THREE.Vector3(size, size, size)), lid);
    // Lappen følger rundingen.
    const label = new THREE.CylinderGeometry(1.012, 1.012, 0.95, 14, 1, true, -0.75, 1.5);
    const [u0, v0, u1, v1] = spotOf(name);
    for (let i = 0; i < label.attributes.uv.count; i++) label.attributes.uv.setXY(i, u0 + (u1 - u0) * label.attributes.uv.getX(i), v1 + (v0 - v1) * label.attributes.uv.getY(i));
    print.add(label, at(x, y + 0.92 * size, z).scale(new THREE.Vector3(size, size, size)));
    under(x, y, z, [size, size], { round: 1, soft: 0.4 });
  };
  for (const [i, [x, size]] of JARS.entries()) jar(x, SHELF, JAR, size, [[0.6, 0.05, 0.07], [0.95, 0.5, 0.05], [0.25, 0.42, 0.1], [0.32, 0.08, 0.3]][i], i % 2 ? gold : white, `glass${i}`);
  for (const [x, z, tint, holes] of [[...SHAKERS[0], white, 5], [...SHAKERS[1], [0.09, 0.08, 0.085], 3]]) {
    gloss.add(clay(lathe([[0, 0], [0.7, 0], [0.77, 0.04], ...bend([[0.8, 0.12], [0.8, 0.26], [0.7, 0.7], [0.6, 1.3], [0.53, 1.9], [0.5, 2.25]], 16)], 40), 3), at(x, TABLE, z), tint);
    steel.add(lathe(bend([[0.5, 2.36], [0.56, 2.5], [0.565, 2.7], [0.5, 2.94], [0.34, 3.11], [0.16, 3.18], [0, 3.2]], 22), 40), at(x, TABLE, z), chrome);
    for (const [y, wide, thick] of [[2.23, 0.53, 0.045], [2.34, 0.545, 0.03]]) steel.add(new THREE.TorusGeometry(wide, thick, 10, 44).rotateX(Math.PI / 2), at(x, TABLE + y, z), chrome); // skrukanten
    for (let k = 0; k < 30; k++) steel.add(new THREE.CapsuleGeometry(0.02, 0.08, 2, 6), at(x, TABLE + 2.47, z).multiply(turned((k / 30) * 6.283)).multiply(at(0, 0, 0.548)), chrome);
    for (let k = 0; k < holes; k++) gloss.add(new THREE.SphereGeometry(0.05, 8, 6), at(x + 0.2 * Math.sin((k / holes) * 6.283), TABLE + 3.16, z + 0.2 * Math.cos((k / holes) * 6.283)), black);
    under(x, TABLE, z, [0.72, 0.72], { round: 1, soft: 0.8, much: 0.8 });
  }
  // Teesken nuggeten er gjemt bak, og kokebøkene.
  slab(matt, TEA, [0.72, 0.24, 0.13], { round: 0.06 });
  show('teeske', [31, SHELF + 1.8, 7.012], 2.76, 3.56);
  under(31, SHELF, 5.8, [1.4, 1.2], { soft: 0.4 });
  for (const s of [0, 1]) steel.tube([12.7 + s * 0.02, SHELF, 5.7], [12.7 + s * 0.02, SHELF + 0.05, 5.7], 0.4, chrome);
  for (let k = 0; k < 5; k++) gloss.add(lathe([[0, 0], [1.3, 0.05], [1.9, 0.5], [2, 0.5], [1.4, -0.03], [0, -0.05]], 48), at(PLATES.x, BENCH + 0.05 + k * 0.2, PLATES.z), k % 2 ? white : [0.3, 0.55, 0.68]);
  // Kaka på et fat, og en bolle med frukt. Kaka mangler et stykke.
  const { x: cakeX, z: cakeZ } = CAKE;
  baked.add(new THREE.CylinderGeometry(1.6, 1.66, 1.15, 48, 1, false, 0.9, 5.3), at(cakeX, BENCH + 0.75, cakeZ), [0.92, 0.62, 0.3], 1);
  for (const a of [0.9, 0.9 + 5.3]) { const m = at(cakeX, BENCH + 0.75, cakeZ).multiply(turned(a - Math.PI / 2)); const q = (x, y) => new THREE.Vector3(x, y, 0).applyMatrix4(m).toArray(); for (const [y0, y1, c] of [[-0.57, -0.1, [1, 0.76, 0.4]], [-0.1, 0.08, [1, 0.95, 0.82]], [0.08, 0.57, [1, 0.76, 0.4]]]) baked.quad(q(0, y0), q(1.62, y0), q(1.6, y1), q(0, y1), c, null, 1); }
  gloss.add(new THREE.CylinderGeometry(1.66, 1.68, 0.2, 48, 1, false, 0.9, 5.3), at(cakeX, BENCH + 1.38, cakeZ), [1, 0.5, 0.58]);
  for (let k = 0; k < 15; k++) { const a = 1.05 + (k / 15) * 5.1; gloss.add(new THREE.CapsuleGeometry(0.13, 0.25 + 0.4 * roll(k * 3), 4, 10), at(cakeX + Math.sin(a) * 1.63, BENCH + 1.2 - 0.2 * roll(k * 3), cakeZ + Math.cos(a) * 1.63), [1, 0.5, 0.58]); if (k % 2) gloss.add(new THREE.SphereGeometry(0.2, 16, 12), at(cakeX + Math.sin(a) * 1.25, BENCH + 1.6, cakeZ + Math.cos(a) * 1.25), [0.75, 0.03, 0.05]); }
  gloss.add(lathe([[0, 0.14], [1.9, 0.14], [2.15, 0.24], [2.2, 0.18], [1.9, 0], [0, 0]], 48), at(cakeX, BENCH + 0.02, cakeZ), white);
  under(cakeX, BENCH, cakeZ, [1.9, 1.9], { round: 1, soft: 0.6 });
  const { x: fx, z: fz } = BOWL;
  gloss.add(lathe([[0, 0.08], [0.8, 0.08], [0.95, 0], [1.05, 0.05], [1.0, 0.25], [1.6, 0.8], [1.95, 1.5], [1.86, 1.52], [1.5, 0.9], [0.9, 0.36], [0, 0.3]], 48), at(fx, BENCH, fz), [0.95, 0.9, 0.8]);
  gloss.add(new THREE.TorusGeometry(1.9, 0.05, 8, 48).rotateX(Math.PI / 2), at(fx, BENCH + 1.5, fz), [0.12, 0.28, 0.62]);
  for (const [x, y, z, s, tint] of [[-0.7, 0.98, -0.5, 0.72, [1, 0.38, 0.03]], [0.55, 0.96, -0.75, 0.7, [1, 0.42, 0.04]], [0.78, 1.02, 0.5, 0.66, [0.62, 0.03, 0.03]], [-0.5, 1, 0.75, 0.68, [0.4, 0.6, 0.08]]]) { gloss.add(new THREE.SphereGeometry(s, 26, 18).scale(1, 0.92, 1), at(fx + x, BENCH + y, fz + z), tint); wood.tube([fx + x, BENCH + y + s * 0.86, fz + z], [fx + x + 0.06, BENCH + y + s * 1.1, fz + z], 0.05, [0.4, 0.28, 0.16], 6); }
  for (let k = 0; k < 4; k++) gloss.add(banana(2.7, 0.33), at(fx - 0.1, BENCH + 1.32 + 0.05 * k, fz - 0.55 + k * 0.42).multiply(M().makeRotationX(0.25 * (k - 1.5))).multiply(turned(0.1 * k)), [1, 0.72, 0.08]);
  under(PLATES.x, BENCH, PLATES.z, [1.3, 1.3], { round: 1, soft: 0.8 });
  under(fx, BENCH, fz, [1.1, 1.1], { round: 1, soft: 1.2 });
  // Kobbergryter og redskaper på rekke over kaka.
  steel.tube([34.6, 19.4, 4.1], [43, 19.4, 4.1], 0.12, chrome, 12);
  const hang = (x) => steel.add(new THREE.TorusGeometry(0.2, 0.045, 8, 18, 4.4).rotateY(Math.PI / 2), at(x, 19.25, 4.15), chrome);
  for (const [x, s] of [[35.7, 1], [38, 0.8]]) { hang(x); steel.box([x, 18.2, 4.15], [0.24 * s, 1.8, 0.1], { tint: [0.95, 0.5, 0.28] }); steel.add(lathe([[0, 0], [1.05, 0], [1.1, 0.1], [1.12, 0.75], [1.16, 0.75], [1.16, 0], [1.08, -0.06], [0, -0.06]], 36).rotateX(-Math.PI / 2).scale(s, s, s), at(x, 17.4 - s * 1.1, 4.9), [0.98, 0.5, 0.28]); }
  hang(40); steel.box([40, 17.7, 4.15], [0.14, 3, 0.06], { tint: chrome }); steel.add(new THREE.SphereGeometry(0.62, 24, 12, 0, 7, 1.57, 1.57), at(40, 16.2, 4.75), chrome);
  hang(41.6); soft(wood, [41.6, 18.3, 4.15], [0.22, 1.7, 0.22], oak, { round: 0.1 }); for (let k = 0; k < 6; k++) steel.add(new THREE.TorusGeometry(0.62, 0.025, 6, 26).scale(0.62, 1.35, 1), at(41.6, 16.6, 4.4).multiply(turned((k * Math.PI) / 6)), chrome);
  // Gaffel og kniv ved fatet, og en rutete serviett.
  const fork = (x, y, z) => { soft(steel, [x, y, z], [0.4, 0.12, 3.8], chrome, { round: 0.06 }); soft(steel, [x, y, z - 2.4], [1.02, 0.12, 1.2], chrome, { round: 0.06 }); for (let k = 0; k < 4; k++) soft(steel, [x - 0.4 + k * 0.268, y, z - 3.8], [0.14, 0.1, 1.9], chrome, { round: 0.05 }); under(x, TABLE, z - 0.5, [0.25, 2.6], { soft: 0.3, much: 0.45 }); };
  fork(21, TABLE + 0.07, 45);
  slab(matt, [30.4, 34.6, 41, 47, TABLE + 0.06, 0.06], [0.95, 0.88, 0.8], { round: 0.02 });
  { const [u0, v0, u1, v1] = spotOf('klut'); print.quad([30.42, TABLE + 0.066, 46.98], [34.58, TABLE + 0.066, 46.98], [34.58, TABLE + 0.066, 41.02], [30.42, TABLE + 0.066, 41.02], [1, 1, 1], [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]); }
  under(32.5, TABLE, 44, [2.05, 2.95], { soft: 0.25, much: 0.5 });
  soft(steel, [31.15, TABLE + 0.14, 42.6], [0.62, 0.12, 3], chrome, { round: 0.06 });
  soft(gloss, [31.15, TABLE + 0.17, 45.1], [0.5, 0.2, 2.2], [0.5, 0.05, 0.04], { round: 0.09 });
  // Smuler på bordet.
  for (let i = 0; i < 46; i++) { const s = 0.05 + 0.12 * roll(i * 3); baked.add(smooth(new THREE.IcosahedronGeometry(s, 1)).scale(1, 0.75, 0.9), at(20 + 22 * roll(i * 1.7), TABLE + s * 0.5, 37 + 18 * roll(i * 2.3)).multiply(turned(i)), [0.95, 0.64, 0.32], 1); }
  // Lampa over bordet, og stanga tepose-snorene henger i.
  gloss.add(lathe([[0.5, 3], [0.8, 2.9], [2, 2.2], [3.2, 1.1], [3.8, 0.3], [4, 0], [3.8, 0.05], [3, 1], [0.6, 2.7]], 56), at(31, 26, 46), red);
  steel.add(new THREE.TorusGeometry(3.94, 0.09, 8, 56).rotateX(Math.PI / 2), at(31, 26.02, 46), gold);
  gloss.tube([31, 29, 46], [31, TOP, 46], 0.1, black);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14).translate(31, 26.6, 46), new THREE.MeshBasicMaterial({ color: '#fff0c8' }));
  for (const s of BAGS) {
    if (s.rail) { matt.rod([s.x, s.y + 0.1, s.z], [s.rail[0], s.rail[1] + 0.1, s.rail[2]], 0.05, white, 6); steel.tube([s.rail[0], TABLE, s.rail[2]], [s.rail[0], s.rail[1] + 0.4, s.rail[2]], 0.18, chrome); continue; }
    wood.tube([s.x - 3, s.y + 0.15, s.z], [s.x + 3, s.y + 0.15, s.z], 0.2, oak);
    for (const k of [-1, 1]) { gloss.add(new THREE.SphereGeometry(0.34, 14, 10), at(s.x + k * 3, s.y + 0.15, s.z), red); matt.rod([s.x + k * 2.6, s.y + 0.2, s.z], [s.x + k * 2.6, TOP, s.z], 0.05, white, 5); }
  }
  // Hagen utenfor vinduet.
  const garden = RICH ? outside() : new THREE.Mesh(new THREE.PlaneGeometry(90, 45).rotateY(Math.PI / 2).translate(-14, 22, 34), new THREE.MeshBasicMaterial({ map: outdoors() }));
  // Kjøleskapet i øst, med magneter og en tegning. Klokka henger ved siden av.
  soft(gloss, [55.8, 9.6, 34], [5.4, 18.8, 15], [0.9, 0.84, 0.68], { round: 0.9 });
  soft(gloss, [55.8, 23.7, 34], [5.4, 9, 15], [0.9, 0.84, 0.68], { round: 0.9 });
  for (const [a, b] of [[20.6, 24.2], [12.8, 17.4]]) { steel.tube([52.5, a, 39.8], [52.5, b, 39.8], 0.26, chrome); for (const y of [a, b]) { steel.add(new THREE.SphereGeometry(0.3, 14, 10), at(52.5, y, 39.8), chrome); steel.tube([52.5, y, 39.8], [53.3, y, 39.8], 0.18, chrome); } }
  steel.box([53.06, 27, 38.6], [0.1, 0.5, 2.6], { tint: chrome });
  show('tegning', [53.06, 23.4, 34.2], 4.4, 3.45, -Math.PI / 2, -0.04);
  const magnet = (y, z, tint, sides) => gloss.add(new THREE.CylinderGeometry(0.34, 0.4, 0.2, sides).rotateZ(Math.PI / 2), at(53, y, z), tint);
  magnet(25, 34.3, red, 24); magnet(25.4, 30.4, gold, 6); magnet(22.6, 37.4, [0.12, 0.36, 0.75], 24); magnet(15, 31.6, [0.25, 0.55, 0.15], 5);
  const face = new THREE.CircleGeometry(2.5, 48);
  const [u0, v0, u1, v1] = spotOf('klokke');
  for (let i = 0, q = face.attributes.uv; i < q.count; i++) q.setXY(i, u0 + (u1 - u0) * q.getX(i), v1 + (v0 - v1) * q.getY(i));
  print.add(face, at(X1 - 0.24, 24, 16.5).multiply(turned(-Math.PI / 2)));
  gloss.add(new THREE.TorusGeometry(2.55, 0.26, 14, 56).rotateY(Math.PI / 2), at(X1 - 0.24, 24, 16.5), red);

  const cat = await sleepingCat(group, { gloss, matt }, shadows);
  const meshes = Object.fromEntries(Object.entries({ wood, gloss, steel, baked, matt, print, wall, floor }).map(([name, pile]) => [name, pile.mesh(mats[name])]));
  const ants = new Ants(TRAIL, TABLE);
  group.add(...Object.values(meshes), water, bulb, garden, grounded(shadows), ants.group);

  // Alt som rører på seg.
  const loose = (make, mat = mats.gloss) => { const p = new Pile(); make(p); const m = p.mesh(mat); group.add(m); return m; };
  const mallows = bane.mallows.map((p, i) => [p, loose((l) => l.add(lathe([[0, 0], [0.38, 0], [0.5, -0.05], [0.58, -0.16], [0.62, -0.45], [0.58, -0.84], [0.48, -0.96], [0, -1]], 32), at(0, 0, 0), i % 2 ? [1.05, 0.74, 0.8] : [1.1, 1.08, 1.05]), mats.matt)]);
  const duck = loose((l) => {
    const yellow = [1, 0.7, 0.05];
    // Kroppen smalner av bak og ender i en liten hale som peker opp.
    const body = new THREE.SphereGeometry(1, 40, 24);
    const q = body.attributes.position;
    for (let i = 0; i < q.count; i++) { const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)]; const back = Math.max(0, -z); q.setXYZ(i, x * 1.22 * (1 - 0.35 * back ** 2), y * 0.84 * (1 - 0.3 * back ** 2) + 0.75 * back ** 3, z * 1.6); }
    smooth(body);
    l.add(body, at(0, -0.75, 0), yellow);
    l.add(new THREE.SphereGeometry(0.8, 32, 22), at(0, 0.62, 1.12), yellow);
    l.add(new THREE.SphereGeometry(0.62, 24, 12).scale(1.05, 0.6, 1), at(0, 0.02, 0.95), yellow);
    for (const [y, s, tilt] of [[0.56, 1, -0.22], [0.42, 0.85, 0.16]]) l.add(new THREE.SphereGeometry(0.36, 24, 10).scale(1.2, 0.26, 1.15).scale(s, s, s).rotateX(tilt), at(0, y, 1.96), [1, 0.27, 0.02]);
    for (const s of [-1, 1]) {
      l.add(new THREE.SphereGeometry(0.17, 18, 12).scale(1, 1.25, 0.6), at(s * 0.36, 0.86, 1.74).multiply(turned(s * 0.5)), white);
      l.add(new THREE.SphereGeometry(0.11, 16, 10).scale(1, 1.25, 0.6), at(s * 0.37, 0.85, 1.82).multiply(turned(s * 0.5)), black);
      l.add(new THREE.SphereGeometry(0.62, 24, 14).scale(0.28, 0.62, 1.25).rotateX(-0.3), at(s * 1.13, -0.5, -0.25), [1, 0.62, 0.03]);
    }
  });
  const toast = loose((l) => { for (const s of [-1, 1]) { l.add(rounded(3.9, 1.75, 0.55, { round: 0.25 }), at(0, -0.7, s * 0.85), [0.8, 0.42, 0.16], 1); l.add(rounded(3.45, 1.4, 0.6, { round: 0.2 }), at(0, -0.7, s * 0.85), [1.08, 0.82, 0.5], 1); } }, mats.baked);
  toast.position.set(TOAST.x, TOAST.h, TOAST.z);
  const yolk = loose((l) => l.add(new THREE.SphereGeometry(YOLK.r, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1), at(0, 0, 0), [1, 0.44, 0.01]));
  yolk.position.set(YOLK.x, 13.62, YOLK.z);
  // Gassflammene under panna.
  const fires = look.billboards(Array.from({ length: 14 }, (_, i) => ({ place: [YOLK.x + 0.5 + Math.sin(i * 0.449) * 4.1, BENCH + 0.75, 9.5 + Math.cos(i * 0.449) * 4.1, roll(i)], size: [0.5, 0.8] })), look.flame());
  fires.renderOrder = 11;
  // Støv i sola, og stråler gjennom vinduet.
  group.add(fires, falling(120, { speed: 0.05, wide: 18, size: 0.02, tint: [1, 0.88, 0.6], alpha: 0.6, wind: [0.08, 0.05] }));
  const { way } = MOODS.kjokken;
  group.add(shafts([[12, 28], [18, 36], [24, 42], [8, 40]].map(([x, z]) => ({ at: [x, 0, z], wide: 2.6, long: 34 })), way, [1, 0.8, 0.5], RICH ? 0.075 : 0.12));

  for (const [lines, [x, y, z], turn, more] of [
    [['WHO ATE', 'MY COOKIE?'], [53.0, 23.2, 29.4], -Math.PI / 2, { kind: 'papir', wide: 3.4, high: 2.5, board: '#fbf3c8', ink: '#4a3a2a', tilt: 0.05 }],
    [['SMALL APE,', 'BIG SNACK'], [31.2, 11.2, 39.6], 0, { wide: 2, high: 1, board: '#7a5230' }],
    [['STAND ON', 'THE TOAST'], [9.9, 15.1, 11.62], 0, { kind: 'papir', wide: 2.2, high: 1.3, board: '#fff3b0', ink: '#8a2418', tilt: -0.04 }],
  ]) { const m = sign(lines, { bright: 0.9, ...more }); m.position.set(x, y, z); m.rotation.y = turn; group.add(m); if (y === 11.2) { const post = loose((l) => l.rod([x, TABLE, z - 0.08], [x, 11.5, z - 0.08], 0.06, oak, 8), mats.wood); post.name = 'stolpe'; } }

  const bits = new Bits([[1, 0.8, 0.45], [0.8, 0.5, 0.25]], { size: 0.03, fall: 1.2 });
  group.add(bits.mesh);
  bane.shed = (p, many, wide) => bits.burst(p, many, 1.4, wide);
  // Teposen er det man holder i nederst.
  const bag = new Pile();
  bag.add(rounded(0.42, 0.55, 0.18, { round: 0.07 }), at(0, -0.28, 0), [0.95, 0.82, 0.56]);
  bag.box([0, -0.03, 0], [0.24, 0.1, 0.08], { tint: [0.9, 0.86, 0.78] });
  bag.box([0, -0.28, 0.092], [0.2, 0.2, 0.004], { tint: red });
  bane.bags = { rope: grit(coat, { pale: 0, bright: 1.3 }), grip: { geometry: bag.geometry(), material: gritMany(coat, { pale: 0, bright: 1.1 }) }, grabbed: (p) => bits.burst(p, 8, 1.1, 0.05) };

  const shade = renderer ? new Shade(renderer, [meshes.wood, meshes.gloss, meshes.steel, meshes.baked, meshes.matt, meshes.wall].map((m) => ({ geometry: m.geometry })), new THREE.Vector3(30, 12, 30), way, 46) : null;
  const world = await finish(bane, renderer, group, { mood: 'kjokken', fog: [0.6, 0.5, 0.38], sky: false, dispose: () => shade?.dispose(), update: (delta) => {
    cat(delta);
    const time = bane.clock?.() ?? 0;
    for (const [p, m] of mallows) m.position.set((p.x0 + p.x1) / 2, p.h0, (p.z0 + p.z1) / 2);
    const d = bane.duck;
    duck.position.set((d.x0 + d.x1) / 2, DUCK.top + 0.04 * Math.sin(time * 1.8), (d.z0 + d.z1) / 2);
    duck.rotation.set(0.04 * Math.sin(time * 1.4), bane.swims ?? 0, 0.05 * Math.sin(time * 1.1));
    water.material.uniforms.uDuck.value.set(duck.position.x, duck.position.z);
    const since = (what) => (bane.sprung?.[0] === what ? time - bane.sprung[1] : 9);
    const up = since('toast');
    toast.position.y = TOAST.h + (up < 0.6 ? 2 * Math.sin((up / 0.6) * Math.PI) : -0.35 * Math.min(1, bane.warms ?? 0));
    const wob = since('yolk');
    yolk.scale.y = 1 + 0.5 * Math.exp(-wob * 3) * Math.sin(wob * 18);
    if (bane.game) ants.update(delta, bane.game.head);
    if (Math.random() < delta * 2.5) world.puffs.puff(MUG.x + (Math.random() - 0.5) * 2, MUG.cocoa + 0.5, MUG.z + (Math.random() - 0.5) * 2, 0.7, 2.4, 0.1, 0.9, 0);
  } });
  const { use } = world;
  world.use = () => { use.call(world); shade?.use(); };
  return world;
}

// Oppvaskvannet: blått og blankt, med ringer rundt anda og skum i hjørnene.
function suds() {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uDuck: { value: new THREE.Vector2(DUCK.x, DUCK.z) } },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime; uniform vec2 uDuck; varying vec3 vP;
      void main() {
        vec2 q = vP.xz; float d = distance(q, uDuck);
        float ring = sin(d * 7.0 - uTime * 3.2) * exp(-d * 0.55) * smoothstep(0.9, 1.6, d);
        vec2 wave = (texture2D(uNoise, q * 0.12 + uTime * 0.012).rg + texture2D(uNoise, q * 0.27 - uTime * 0.017).gb - 1.0) * 0.5 + normalize(q - uDuck + 0.001) * ring * 0.35;
        vec3 n = normalize(vec3(wave.x, 1.0, wave.y)), v = normalize(cameraPosition - vP), r = reflect(-v, n);
        float edge = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        vec3 c = mix(vec3(0.05, 0.34, 0.42), vec3(0.16, 0.55, 0.6), 0.5 + wave.x + wave.y);
        c = mix(c, mix(vec3(0.42, 0.32, 0.2), vec3(1.3, 1.35, 1.3), smoothstep(-0.2, -0.75, r.x)), 0.12 + 0.6 * edge);
        // Skummet samler seg langs kantene, som mange små bobler.
        vec2 side = 4.25 - abs(q - vec2(28.5, 9.9));
        float foam = smoothstep(1.5, 0.1, min(side.x, side.y) + 2.4 * texture2D(uNoise, q * 0.16 + uTime * 0.004).r - 0.9);
        // Hver boble ligger litt skjevt i ruta si, og den nærmeste vinner.
        float near = 1.0; vec2 grid = floor(q * 3.4);
        for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 g = grid + vec2(i, j); near = min(near, distance(q * 3.4, g + 0.5 + 0.8 * (fract(sin(vec2(dot(g, vec2(127.1, 311.7)), dot(g, vec2(269.5, 183.3)))) * 43758.5) - 0.5))); }
        float bubble = smoothstep(0.75, 0.05, near);
        c = mix(c, vec3(0.95, 0.97, 1.0) * (0.62 + 0.38 * bubble), foam * (0.72 + 0.28 * bubble));
        gl_FragColor = vec4(c * 0.92, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
