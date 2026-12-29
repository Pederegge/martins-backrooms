// Lyktebyen i den store jungelen: runde trehus med lys i vinduene, porter av bøyde greiner over stiene, et lysthus ved leiren, lykter i snor,
// høye fjellvegger med fosser bak lagunen, og den tette underskogen mellom trærne.
// Husene legges i haugene resten av jungelen tegnes med. Underskogen tegnes bare rundt deg, så den koster det samme hvor stor skogen enn er.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { pour } from './dyr.js';
import { DECK, GATES, HATCH, HIGH, PAVILION, WALL, built, corner } from './lyktekart.js';
import { Pile, falling } from './ruinlys.js';
import { LEAF, leaf } from './tretopp.js';
import { bent, boulder, bush } from './villbygg.js';
import { leaves } from './svingkart.js';
import { Around } from './naert.js';
import { CAMP, FORT, GLADE, LONG, PIECES, RUIN, TEMPLE, TOWN, TREES, WIDE, crafts, ground, lagoonAt, roll, taken, toPath } from './villmark.js';
import { growths } from './villsanking.js';
import { sprouts } from './villstoff.js';

const V = (...a) => new THREE.Vector3(...a);
const { cos, sin, hypot, PI } = Math;
const [WOOD, PALE, THATCH] = [[1.3, 0.95, 0.6], [2.1, 1.5, 0.88], [0.95, 1.0, 0.42]];
const VINE = [0.8, 1, 0.5];
const LIGHT = [1.35, 0.72, 0.24];  // det lyktene kaster på det som er rundt dem
const GOLDEN = [1.7, 0.95, 0.35];  // høstfargen noen av kronene har

// Noen av trærne har gyllent løv.
export const crown = (seed, tint) => (roll(seed * 1.3 + 5) < 0.25 ? GOLDEN : tint);

export const curve = (list, n) => new THREE.CatmullRomCurve3(list.map((p) => V(...p))).getPoints(n).map((p) => p.toArray());
export const line = (pile, points, r, tint, sides = 6) => { for (let i = 1; i < points.length; i++) pile.rod(points[i - 1], points[i], r, tint, sides); };

// --- Husene ---

export class Lamps {
  constructor() { this.list = []; this.glows = []; }

  add(at, size, reach = 0) { this.list.push([...at, size]); if (reach) this.glows.push({ at, tint: LIGHT, reach, flame: 0, always: true }); }

  string(a, b, n, sag = 0.8) { for (let i = 1; i < n; i++) { const t = i / n; this.add([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], 0.07); } }

  // Alle lyktene er én tegning, og glansen rundt dem en til.
  meshes() {
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.55, 0.17) }), this.list.length);
    const m = new THREE.Matrix4();
    this.list.forEach(([x, y, z, s], i) => bulbs.setMatrixAt(i, m.makeScale(s, s * 1.2, s).setPosition(x, y, z)));
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const pen = c.getContext('2d');
    const soft = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [t, tone] of [[0, 'rgba(255,190,95,.7)'], [0.25, 'rgba(255,160,60,.26)'], [1, 'rgba(255,130,40,0)']]) soft.addColorStop(t, tone);
    pen.fillStyle = soft;
    pen.fillRect(0, 0, 64, 64);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(this.list.flatMap(([x, y, z]) => [x, y, z]), 3));
    const halo = new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 1.7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    bulbs.frustumCulled = halo.frustumCulled = false;
    return [bulbs, halo];
  }
}

// En flate av bord som sees fra begge sider.
export const both = (pile, a, b, c, d, tint) => { pile.quad(a, b, c, d, tint); pile.quad(d, c, b, a, tint.map((k) => k * 0.8)); };

function house(chunks, lamps, n) {
  const { x, z, r, h, y: low, door, seed } = n;
  const [wood, bark, green] = ['wood', 'bark', 'leaf'].map((k) => chunks.of(k, x, z));
  const at = (far, i, up) => { const [a, b] = corner(x, z, far, i); return [a, h + up, b]; };
  // Gulvet er bord på tvers, med en luke ved stammen der du klatrer opp.
  const wide = 2 * DECK / 14;
  for (let k = 0; k < 14; k++) {
    const mid = -DECK + (k + 0.5) * wide;
    const reach = Math.min(DECK, DECK * Math.SQRT2 - Math.abs(mid));
    const tint = WOOD.map((c) => c * (0.85 + 0.35 * roll(seed + k * 3)));
    const cut = Math.abs(mid) < HATCH[2];
    for (const [a, b] of cut ? [[-reach, r + HATCH[0]], [r + HATCH[1], reach]] : [[-reach, reach]]) wood.box([x + (a + b) / 2, h - 0.06, z + mid], [b - a, 0.12, wide * 0.96], { tint });
  }
  for (let i = 0; i < 8; i++) {
    const [a, b] = [at(DECK, i, -0.06), at(DECK, i + 1, -0.06)];
    bark.rod(a, b, 0.09, WOOD, 5);
    const back = cos((i - 0.5) * PI / 4), side = sin((i - 0.5) * PI / 4);
    bark.rod([x + r * 0.8 * back, h - 1.7, z + r * 0.8 * side], [x + 2.5 * back, h - 0.12, z + 2.5 * side], 0.1, WOOD, 5); // skråstiverne under
    // Rekkverket, med åpning foran døra.
    const post = at(DECK - 0.08, i, 0);
    bark.rod(post, [post[0], h + 0.62, post[2]], 0.055, WOOD, 5);
    if (i === door) continue;
    const next = at(DECK - 0.08, i + 1, 0.6);
    const middle = [(post[0] + next[0]) / 2, h + 0.5, (post[2] + next[2]) / 2];
    if (!leaves(middle[0], middle[2])) line(bark, curve([at(DECK - 0.08, i, 0.6), middle, next], 3), 0.04, WOOD, 5);
    // Veggen, med et rundt vindu i annenhver.
    const [p, q] = [at(WALL, i, 0), at(WALL, i + 1, 0)];
    const lift = ([a1, , c1]) => [a1, h + HIGH, c1];
    both(wood, q, p, lift(p), lift(q), PALE.map((c) => c * (0.62 + 0.14 * roll(seed + i))));
    bark.rod(p, lift(p), 0.07, WOOD, 5);
    if ((i + door) % 2) {
      const out = V((p[0] + q[0]) / 2 - x, 0, (p[2] + q[2]) / 2 - z).normalize();
      const mid = [(p[0] + q[0]) / 2, h + 1.0, (p[2] + q[2]) / 2];
      const along = V(-out.z, 0, out.x);
      lamps.add([mid[0] - out.x * 0.08, mid[1], mid[2] - out.z * 0.08], 0.27);
      line(bark, Array.from({ length: 8 }, (_, k) => { const t = k / 7 * 2 * PI; return [mid[0] + along.x * 0.3 * cos(t) + out.x * 0.05, mid[1] + 0.36 * sin(t), mid[2] + along.z * 0.3 * cos(t) + out.z * 0.05]; }), 0.045, PALE, 4);
    }
  }
  const last = at(WALL, door, 0);
  bark.rod(last, [last[0], h + HIGH, last[2]], 0.07, WOOD, 5);
  bark.rod(at(WALL, door, HIGH), at(WALL, door + 1, HIGH), 0.07, WOOD, 5);
  // Taket av strå og blader i to lag, og løv langs kanten.
  for (const [far, up, near, top, dim] of [[WALL + 0.75, HIGH - 0.18, 1.25, HIGH + 0.95, 1], [1.6, HIGH + 0.75, r * 0.8, HIGH + 2.1, 1.15]]) for (let i = 0; i < 8; i++) both(wood, at(far, i + 1, up), at(far, i, up), at(near, i, top), at(near, i + 1, top), THATCH.map((c) => c * dim * (0.85 + 0.3 * roll(i + seed))));
  for (let i = 0; i < 8; i++) {
    const [a, , b] = at(WALL + 0.55, i, 0);
    bush(green, [a, h + HIGH + 0.12, b], 0.8, 3, seed + i * 5, 1, i % 3 ? VINE : GOLDEN);
    if (i !== door && i !== door + 1) leaf(green, 'vine', at(DECK - 0.03, i, -0.02), [0.02, -1, 0.01], 1 + 0.9 * roll(seed + i * 7), VINE, i);
  }
  // Inne: en lykt i taket, to puter og en stabel med frukt.
  const back = (door + 4) * PI / 4;
  const inside = (turn, far, up) => [x + cos(back + turn) * far, h + up, z + sin(back + turn) * far];
  lamps.add(inside(0, WALL - 0.12, 1.5), 0.1, 7);
  for (const [turn, tint] of [[0.5, [2.6, 0.7, 0.35]], [-0.5, [0.45, 1.3, 1.9]]]) wood.tube(inside(turn, 1.75, 0.0), inside(turn, 1.75, 0.13), 0.3, tint, 10, 0.24);
  for (let k = 0; k < 3; k++) wood.add(new THREE.IcosahedronGeometry(0.09, 1), new THREE.Matrix4().setPosition(...inside(0.12 * (k - 1), 1.95, 0.09)), k === 1 ? [2.8, 1.9, 0.4] : [2.6, 0.9, 0.3]);
  // Trinn å se etter på stammen, og en lykt under gulvet, så du finner opp.
  for (let k = 0; k < (h - low) / 0.42 - 1; k++) { const t = k % 2 ? 0.28 : -0.28; bark.rod([x + r * 0.9, low + 0.5 + k * 0.42, z + t], [x + r + 0.2, low + 0.52 + k * 0.42, z + t * 1.3], 0.04, PALE, 4); }
  lamps.add([x + r + 0.45, h - 0.75, z + 1.15], 0.1);
}

function bridge(chunks, lamps, { x, z0, z1, h0, h1 }) {
  const [wood, bark] = [chunks.of('wood', x, z0), chunks.of('bark', x, z0)];
  const many = Math.round((z1 - z0) / 0.34);
  const up = (t) => h0 + (h1 - h0) * t;
  for (let i = 0; i < many; i++) { const t = (i + 0.5) / many; wood.box([x, up(t) - 0.05, z0 + (z1 - z0) * t], [1.5, 0.09, 0.29], { tint: WOOD.map((c) => c * (0.85 + 0.35 * roll(i * 3 + x))) }); }
  for (const s of [-0.78, 0.78]) {
    line(bark, Array.from({ length: 7 }, (_, i) => { const t = i / 6; return [x + s, up(t) + 0.62 - 0.35 * t * (1 - t), z0 + (z1 - z0) * t]; }), 0.045, PALE, 4);
    line(bark, Array.from({ length: 7 }, (_, i) => { const t = i / 6; return [x + s * 0.9, up(t) - 0.12 - 2.2 * (2 * t - 1) ** 4 * 0.4, z0 + (z1 - z0) * t]; }), 0.08, WOOD, 5);
    for (let i = 0; i <= 4; i++) { const t = i / 4; bark.rod([x + s, up(t) - 0.05, z0 + (z1 - z0) * t], [x + s, up(t) + 0.6, z0 + (z1 - z0) * t], 0.035, WOOD, 5); }
  }
  lamps.string([x - 0.78, h0 + 1.5, z0], [x - 0.78, h1 + 1.5, z1], 6, 0.35);
}

// To par greiner som bøyer seg over stien og krysser hverandre øverst, med en lykt i midten.
function gate(chunks, lamps, { x, z, turn, wide, tall }) {
  const [bark, green] = [chunks.of('bark', x, z), chunks.of('leaf', x, z)];
  const low = ground.at(x, z);
  const at = (u, v, w = 0) => [x + u * cos(turn) - w * sin(turn), low + v, z + u * sin(turn) + w * cos(turn)];
  for (const e of [-1, 1]) {
    for (const [o, r] of [[0, 0.13], [0.34, 0.08]]) line(bark, curve([at(e * (wide + o), -0.4), at(e * (wide + 0.15 + o), tall * 0.35), at(e * (wide * 0.8 + o * 0.7), tall * 0.72, o * 0.4), at(e * 0.35, tall * (0.97 + o * 0.25), o * 0.3), at(-e * 0.55, tall * (1.08 + o * 0.4))], 12), r, PALE, 7);
    line(bark, Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * 5.2 + 0.4; const r = 0.55 * (1 - i / 14); return at(e * (wide * 0.66 + r * cos(a) * 0.9), tall * 0.72 + r * sin(a) + 0.35); }), 0.045, PALE, 4);
    bush(green, at(e * (wide + 0.25), 0.35), 1, 6, x + e * 3, 0.9, VINE);
    for (let k = 0; k < 5; k++) leaf(green, 'vine', at(e * wide * (1 - 0.16 * k), tall * (0.7 + 0.075 * k)), [0.03, -1, 0.02], 0.8 + 0.6 * roll(k + x), VINE, k);
  }
  bark.rod(at(0, tall * 0.98), at(0, tall * 0.98 - 0.45), 0.02, WOOD, 4);
  lamps.add(at(0, tall * 0.98 - 0.65), 0.2, 9);
}

function pavilion(chunks, lamps) {
  const { x, z, r, up } = PAVILION;
  const low = ground.at(x, z) + up;
  const [wood, bark, green] = ['wood', 'bark', 'leaf'].map((k) => chunks.of(k, x, z));
  const at = (a, far, h) => [x + cos(a) * far, low + h, z + sin(a) * far];
  wood.tube([x, low - 1.1, z], [x, low, z], r + 0.12, WOOD, 20);
  const many = 7;
  for (let i = 0; i < many; i++) {
    const [a, b] = [(i / many) * 2 * PI, ((i + 1) / many) * 2 * PI];
    const m = (a + b) / 2;
    line(bark, curve([at(a, r, -0.2), at(a, r + 0.12, 1.5), at(a, r, 2.7), at(a, r * 0.62, 3.7), at(a, 0.12, 4.6), at(a, 0.02, 5.3)], 9), 0.08, PALE, 6);
    line(bark, curve([at(a, r, 2.1), at(m, r * 0.97, 2.95), at(b, r, 2.1)], 6), 0.05, PALE, 4);
    line(bark, curve([at(a, r * 0.72, 3.45), at(m, r * 0.55, 3.75), at(b, r * 0.72, 3.45)], 4), 0.035, PALE, 4);
    if (i > 1) bark.tube(at(a, r - 0.45, 0.24), at(b, r - 0.45, 0.24), 0.15, WOOD, 8);
    bush(green, at(a, r * 0.8, 3.3), 0.9, 4, i * 7, 1, i % 2 ? VINE : GOLDEN);
    leaf(green, 'vine', at(a, r + 0.1, 2.9), [0.02, -1, 0], 1.2, VINE, i);
  }
  bark.rod(at(0, 0, 4.6), at(0, 0, 3.4), 0.02, WOOD, 4);
  lamps.add(at(0, 0, 3.2), 0.2, 9);
}

// --- Fjellet bak lagunen ---

// Hver blokk: x fra og til, z fra og til, hvor høy den er, og hvor fossen renner ut.
const PEAKS = [[38, 50, 5, 12, 13], [46, 58, 3, 10.5, 19, 53], [56, 66, 1, 8.5, 25, 61.5], [64, 71, 3, 9.5, 17], [70, 81, 0, 8, 22, 76], [79, 86, 3, 10, 16], [84, 95, 1, 9, 27, 90], [93, 103, 4, 11, 19, 98], [101, 110, 5, 12, 13]];
const LANDS = 7.4; // så høyt forsvinner fossene bak kanten foran

function mountain(chunks) {
  const falls = [];
  for (const [x0, x1, z0, z1, top, fx] of PEAKS) {
    boulder(chunks.of('stone', (x0 + x1) / 2, z1), { x0, x1, z0, z1 }, top, 4, x0, { step: 2.7, rough: 1.5, flat: false, tint: [1.2, 1.12, 0.98] });
    for (let i = 0; i < 9; i++) bush(chunks.of('leaf', x0, z1), [x0 + (x1 - x0) * roll(i + x0), top + 0.4 - (i % 3 ? 0 : (top - 9) * roll(i * 3)), z1 - 0.4 + 1.1 * roll(i)], 2.9, 6, i * 11 + x0, 0.9, i % 3 === 0 ? GOLDEN : VINE);
    if (fx) falls.push(pour([fx, top - 0.55, z1 + 0.8], { wide: 2.6, out: 2.2, fall: top - LANDS }));
  }
  const mesh = new THREE.Mesh(mergeGeometries(falls.map((m) => m.geometry)), falls[0].material);
  for (const m of falls) { m.geometry.dispose(); if (m.material !== mesh.material) m.material.dispose(); }
  return mesh;
}

// --- Underskogen ---

const [BUSH, YOUNG, FERN, BROAD, CLIMB, SWAG] = [0, 1, 2, 3, 4, 5];
const MOST = [140, 54, 44, 96, 60, 34]; // så mange av hver tegnes på en gang
const REACH = 36;
const BROWN = [2.3, 0.62, 1.1]; // gjør det grønne i bladbildet brunt som bark

// En stilk i bladbildet: midt i det store bladet er det helt tett, så der hentes fargen.
function stalk(pile, from, to, r, tint) {
  const at = pile.uv.length;
  pile.rod(from, to, r, tint, 5);
  const [u, v, w, h] = LEAF.banana;
  for (let i = at; i < pile.uv.length; i += 2) { pile.uv[i] = u + w * (0.44 + 0.02 * (i % 4)); pile.uv[i + 1] = v + h * 0.5; }
}

function shapes() {
  const list = MOST.map(() => new Pile());
  for (let k = 0; k < 3; k++) bush(list[BUSH], [0.42 * cos(k * 2.1), 0.3 + 0.3 * k, 0.42 * sin(k * 2.1)], 0.92, 7, 17 + k * 5, 0.8 + 0.12 * k, [0.85, 1.02, 0.5]);
  // Et ungt tre: tre tynne, krumme stammer med løv hele veien opp.
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + 0.4;
    const at = (t) => [(0.03 + 0.17 * t * t) * cos(a) + 0.03 * sin(t * 5 + k), t * (1 - 0.13 * k), (0.03 + 0.17 * t * t) * sin(a)];
    for (let i = 0; i < 3; i++) stalk(list[YOUNG], at(i / 3 - 0.02), at((i + 1) / 3), 0.0085 - 0.0018 * i, BROWN);
    bush(list[YOUNG], at(0.3 + 0.12 * k), 0.2, 4, 71 + k * 7, 0.8, [0.85, 1.02, 0.5]);
  }
  for (let k = 0; k < 4; k++) { const t = 0.48 + 0.17 * k; bush(list[YOUNG], [0.12 * t + 0.13 * cos(k * 2.4), t, 0.08 * t + 0.13 * sin(k * 2.4)], 0.32, 6, 31 + k * 9, 0.95, [0.85, 1.02, 0.5]); }
  stalk(list[FERN], [0, -0.05, 0], [0, 0.72, 0], 0.035, BROWN);
  for (let k = 0; k < 5; k++) bent(list[FERN], 'fern', [0, 0.02, 0], [cos(k * 1.26), 0.75, sin(k * 1.26)], 0.42, [0.7, 0.98, 0.5], { parts: 2, droop: 1.4 });
  for (let k = 0; k < 9; k++) { const a = (k / 9) * 2 * PI; bent(list[FERN], 'fern', [0, 0.72, 0], [cos(a), 0.7 + 0.3 * (k % 2), sin(a)], 0.72, [0.78, 1.05, 0.55], { parts: 3, droop: 1.7 }); }
  for (let k = 0; k < 8; k++) { const a = k * 2.4; bent(list[BROAD], k % 3 ? 'monstera' : 'banana', [0.05 * cos(a), 0, 0.05 * sin(a)], [cos(a) * 0.75, 1.15 + 0.5 * (k % 2), sin(a) * 0.75], 1, [0.82, 1, 0.65], { parts: 3, droop: 1.5 }); }
  // Det som vokser på stammene: bregner ved røttene, blader som klatrer, og ranker som henger. Stammen er én tykk her, og bredere nederst.
  const skin = (y) => 1 + 0.5 * Math.max(0, 1 - y / 9) ** 3;
  for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.2; bent(list[CLIMB], k % 3 ? 'fern' : 'monstera', [cos(a) * 1.35, 0.02, sin(a) * 1.35], [cos(a), 0.9 + 0.5 * (k % 2), sin(a)], 1.5, [0.78, 1.02, 0.52], { parts: 2, droop: 1.5 }); }
  for (let k = 0; k < 15; k++) {
    const [a, y] = [k * 2.4 * 0.42 + 0.7 * sin(k * 1.7), 0.7 + 0.3 * k];
    bent(list[CLIMB], k % 4 === 3 ? 'fern' : 'monstera', [cos(a) * skin(y) * 0.97, y, sin(a) * skin(y) * 0.97], [cos(a + 0.5 * sin(k * 3)), 0.75, sin(a + 0.5 * sin(k * 3))], 0.95 - 0.02 * k, [0.8, 1.02, 0.55], { parts: 2, droop: 1.9 });
  }
  for (let k = 0; k < 7; k++) { const [a, y] = [k * 0.9 + 2, 4.4 + 1.6 * sin(k * 2.7)]; leaf(list[CLIMB], 'vine', [cos(a) * skin(y) * 1.06, y + 0.8, sin(a) * skin(y) * 1.06], [cos(a) * 0.05, -1, sin(a) * 0.05], 2.4, [0.8, 0.98, 0.5], PI / 2 - a); }
  // En ranke i bue mellom to stammer. Den er én lang, og henger på 1.
  const swag = (t) => [t - 0.5, 1 - 0.75 * t * (1 - t), 0];
  for (let k = 0; k < 6; k++) stalk(list[SWAG], swag(k / 6), swag((k + 1) / 6), 0.004, BROWN);
  for (let k = 0; k < 15; k++) { const t = (k + 0.5) / 15; leaf(list[SWAG], 'vine', swag(t), [0.05 * sin(k * 3), -1, 0.08 * cos(k * 2)], 0.13 + 0.12 * roll(k * 3 + 1), [0.8, 0.98, 0.5], k * 1.3); }
  return list.map((p) => p.geometry());
}

// Hvor langt det er til tempelet. Foran trappen og inngangene til gangen skal det være åpent.
const [SIDE, STAIR] = [Math.max(...TEMPLE.filter((p) => p.kind === 'ruin').map((p) => p.x1 - RUIN.x)), TEMPLE.find((p) => p.kind === 'trapp')];
const temple = (x, z) => {
  const [dx, dz] = [Math.abs(x - RUIN.x), Math.abs(z - RUIN.z)];
  if ((dz < 2.6 && dx < SIDE + 7) || (dx < 3.2 && z < RUIN.z && z > STAIR.z0 - 6)) return 0;
  return hypot(Math.max(0, dx - SIDE), Math.max(0, dz - SIDE));
};

const hard = (x, z, far) => PIECES.some((p) => p.solid && x > p.x0 - far && x < p.x1 + far && z > p.z0 - far && z < p.z1 + far);

// Hvor plantene står: { kind, x, y, z, size, turn, hue, tone, tall }.
function undergrowth() {
  const list = [];
  const kept = growths();
  const cells = new Map();
  const crowded = (x, z, far) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const p of cells.get((Math.floor(z / 3) + j) * 100 + Math.floor(x / 3) + i) ?? []) if (hypot(p.x - x, p.z - z) < far) return true; return false; };
  const keep = (plant) => {
    list.push(plant);
    const key = Math.floor(plant.z / 3) * 100 + Math.floor(plant.x / 3);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(plant);
  };
  for (let i = 0; i < 14000; i++) {
    const [x, z] = [4 + (WIDE - 8) * roll(i * 1.71 + 3), 4 + (LONG - 8) * roll(i * 2.61 + 8)];
    const path = toPath(x, z);
    if (path < 2.1 || lagoonAt(x, z) < 1.3 || hypot(x - CAMP.x, z - CAMP.z) < 9 || temple(x, z) < 0.9 || built(x, z, 0.3) || hypot(x - FORT.x - 1, z - FORT.z - 0.7) < FORT.room || crowded(x, z, hypot(x - CAMP.x, z - CAMP.z) > 34 ? (path < 5 ? 1.8 : 2.1) : path < 5 ? 2.2 : 2.8) || hard(x, z, 0.8) || crafts(x, z)) continue;
    if (x > GLADE.x - 1.5 && x < GLADE.x + 25.5 && z > GLADE.z - 1.5 && z < GLADE.z + 25.5) continue;
    if (TREES.some((t) => hypot(t.x - x, t.z - z) < t.r + 0.5) || kept.some((n) => hypot(n.x - x, n.z - z) < 1.5)) continue;
    const free = path > 3 && !taken(x, z, 1); // her er det plass til noe høyt
    const [pick, h] = [roll(i * 5.3), roll(i * 3.9)];
    const kind = free && pick < 0.3 ? YOUNG : free && pick < 0.48 ? FERN : pick < 0.68 ? BROAD : BUSH;
    const size = [free ? 1.75 : 1.15, 3.4 + 3.6 * roll(i * 9.1), 2 + 1.3 * h, (free ? 1.75 : 1.15) * (0.8 + 0.4 * h)][kind];
    const plant = { kind, x, y: ground.at(x, z), z, size, turn: roll(i) * 6.28, hue: kind < 2 && roll(i * 7.7) < 0.14 ? 1 : 0.7 * h, tone: 0.75 + 0.4 * roll(i * 6.1), tall: 0.85 + 0.3 * roll(i * 8.3) };
    keep(plant);
  }
  // Tett rundt tempelet: store blader inntil steinen, og busker og bregner utenfor.
  for (let i = 0; i < 1500; i++) {
    const [x, z] = [RUIN.x + (roll(i * 3.17) - 0.5) * (2 * SIDE + 15), RUIN.z + (roll(i * 5.41 + 2) - 0.5) * (2 * SIDE + 15)];
    const far = temple(x, z);
    if (far < 0.35 || far > 7 || toPath(x, z) < 1.9 || crowded(x, z, far < 2 ? 1.25 : 1.7) || TREES.some((t) => hypot(t.x - x, t.z - z) < t.r + 0.5)) continue;
    const pick = roll(i * 7.7);
    const kind = far < 1.6 ? (pick < 0.7 ? BROAD : BUSH) : pick < 0.34 ? BUSH : pick < 0.52 ? FERN : BROAD;
    keep({ kind, x, y: ground.at(x, z), z, size: [1.5, 1, 2.2, 1.6][kind] * (0.75 + 0.5 * roll(i * 1.9)), turn: roll(i) * 6.28, hue: kind === BUSH && roll(i * 2.3) < 0.2 ? 1 : 0.6 * roll(i * 4.1), tone: 0.8 + 0.4 * roll(i * 6.1), tall: 0.85 + 0.35 * roll(i * 8.3) });
  }
  // Det som vokser på trærne, og rankene mellom dem.
  const stems = TREES.filter((t) => !t.ring);
  for (const t of stems) if (roll(t.seed * 4.3) < 0.8) list.push({ kind: CLIMB, x: t.x, y: ground.at(t.x, t.z), z: t.z, size: t.r, turn: t.seed, hue: 0.6 * roll(t.seed), tone: 0.8 + 0.3 * roll(t.seed * 2), tall: 0.8 + 0.7 * roll(t.seed * 6.1) });
  for (const [i, t] of stems.entries()) for (const o of stems.slice(i + 1)) {
    const [dx, dz] = [o.x - t.x, o.z - t.z];
    const far = hypot(dx, dz);
    const [x, z] = [t.x + dx / 2, t.z + dz / 2];
    if (far < 4 || far > 8.5 || roll(t.seed + o.seed * 3) > 0.42 || built(x, z, 1.5) || taken(x, z, 1.5) || lagoonAt(x, z) < 1.3) continue;
    list.push({ kind: SWAG, x, y: ground.at(x, z) + 5 + 2.4 * roll(o.seed) - far, z, size: far, turn: Math.atan2(-dz, dx), hue: 0.3, tone: 0.95, tall: 1 });
  }
  return list;
}

// Underskogen rundt deg. Den vokser fram i kanten og byttes ut etter hvert som du går.
export class Thicket {
  constructor(leaves) {
    this.group = new THREE.Group();
    this.plants = undergrowth();
    const material = sprouts(leaves, { reach: REACH, gold: GOLDEN });
    this.kinds = shapes().map((base, k) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index;
      for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
      for (const name of ['place', 'other']) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(MOST[k] * 4), 4).setUsage(THREE.DynamicDrawUsage));
      g.instanceCount = 0;
      const mesh = new THREE.Mesh(g, material);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    });
  }

  update(head, eye) {
    this.around ??= new Around(this.kinds, (at) => this.pick(at), (kind, i, p) => {
      const { place, other } = this.kinds[kind].geometry.attributes;
      place.setXYZW(i, p.x, p.y - 0.04, p.z, p.size);
      other.setXYZW(i, p.turn, p.tone, p.tall, p.hue);
    });
    this.around.update(head, eye);
  }

  // De nærmeste, og aldri flere enn det er plass til.
  pick(head) {
    const count = MOST.map(() => 0);
    return this.plants.map((p) => [hypot(p.x - head.x, p.z - head.z), p]).filter(([far]) => far < REACH + 3).sort((a, b) => a[0] - b[0]).map(([, p]) => p).filter((p) => count[p.kind]++ < MOST[p.kind]);
  }
}

// --- Alt sammen ---

// Legger husene og fjellet i haugene. Det som tegnes for seg selv, kommer tilbake: { meshes, glows }.
export function buildTown(chunks, race) {
  const meshes = [mountain(chunks), falling(130, { speed: 0.28, wide: 20, size: 0.07, tint: [1.5, 0.85, 0.2], alpha: 0.95, wind: [0.5, 0.25] })];
  if (!race) return { meshes, glows: [] };
  const lamps = new Lamps();
  for (const n of TOWN.houses) house(chunks, lamps, n);
  for (const b of TOWN.bridges) bridge(chunks, lamps, b);
  for (const g of GATES) gate(chunks, lamps, g);
  pavilion(chunks, lamps);
  const top = (x, z, up) => [x, ground.at(x, z) + up, z];
  for (const [a, b, n] of [[top(66, 74, 3.6), top(72.6, 67.2, 3.9), 9], [top(70.8, 77.6, 3.1), top(66.6, 78.6, 3), 6], [top(69.5, 86.6, 3.1), top(61, 83, 3.4), 11]]) lamps.string(a, b, n);
  meshes.push(...lamps.meshes());
  return { meshes, glows: lamps.glows };
}
