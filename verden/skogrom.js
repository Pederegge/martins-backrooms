// Små steder å oppdage ute i skogen, på sidene og rundt tempelet: dammer med vannliljer, porter av røtter, veltede kjempestammer, steinringer, små leirer og blomsterenger.
// De gir øyet noe å gå mot mellom trærne. Hvor de står, er i NOOKS i villmark.js. Hvert sted er noen få tegninger, og hviler når du er langt unna.
import * as THREE from 'three';
import { basket, bench, water } from './landsby.js';
import { Lamps, both, curve, line } from './lyktebyen.js';
import { CLAY, CLOTH, FRUIT, Pile, ROCK, air } from './ruinlys.js';
import { block } from './stoffer.js';
import { leaf } from './tretopp.js';
import { bent, bush, stone } from './villbygg.js';
import { NOOKS, TREES, ground, opening, roll, toPath } from './villmark.js';

const { cos, sin, hypot, PI } = Math;
const V = (...a) => new THREE.Vector3(...a);
const SEEN = 22;             // lenger unna enn dette tegnes de ikke
const [WOOD, PALE, MOSSY] = [[1.3, 0.95, 0.6], [2.1, 1.5, 0.88], [1, 0.95, 0.85]];
const [CREAM, RED, GOLD, TEAL, PINK, LILAC] = [[3.1, 2.6, 1.9], [3, 0.75, 0.42], [3.1, 1.75, 0.35], [0.4, 1.7, 1.75], [3.1, 1, 1.6], [1.7, 1.1, 3]];
const SLATE = [1.5, 1.48, 1.38];
const PETALS = [[1.15, 1.05, 1], [1.2, 0.75, 1.1], [1.25, 1.1, 0.5], [0.95, 0.85, 1.35]];
const GREEN = [0.82, 1.02, 0.55];
const at = (x, z, up = 0) => [x, ground.at(x, z) + up, z];

// En sopp med prikker på hatten.
function toadstool(pile, x, z, size, tint, up = 0) {
  const wood = pile.as(FRUIT);
  const [, y] = at(x, z, up);
  const lean = 0.12 * size * sin(x * 7);
  wood.tube([x, y - 0.05, z], [x + lean, y + size, z], 0.13 * size, CREAM, 8, 0.1 * size);
  const top = new THREE.Matrix4().makeScale(1, 0.62, 1).setPosition(x + lean, y + size * 0.88, z);
  wood.add(new THREE.SphereGeometry(0.52 * size, 18, 8, 0, 2 * PI, 0, PI / 2), top, tint, 0);
  wood.add(new THREE.CircleGeometry(0.52 * size, 18).rotateX(PI / 2), top, CREAM.map((c) => c * 0.6), 0);
  // Prikkene ligger flatt på hatten.
  for (let i = 0; i < 9; i++) {
    const [a, b] = [i * 2.4 + x, i ? 0.5 + 0.75 * ((i * 0.618) % 1) : 0.05];
    const way = V(sin(b) * cos(a), cos(b), sin(b) * sin(a));
    const turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(way.x, way.y / 0.62, way.z).normalize());
    const r = (0.055 + 0.04 * roll(i + x)) * size;
    wood.add(new THREE.SphereGeometry(1, 9, 3, 0, 2 * PI, 0, PI / 2), new THREE.Matrix4().compose(V(x + lean + 0.52 * size * way.x, y + size * 0.88 + 0.322 * size * way.y, z + 0.52 * size * way.z), turn, V(r, r * 0.22, r)), CREAM, 0);
  }
}

// En tue med blomster, og litt bregne under.
export function flowers(green, x, z, seed, big = 0.8, tint = PETALS[seed % 4]) {
  const p = at(x, z);
  for (let k = 0; k < 5; k++) { const a = k * 1.26 + seed; leaf(green, 'flower', [p[0] + 0.16 * cos(a), p[1], p[2] + 0.16 * sin(a)], [cos(a) * 0.32, 1, sin(a) * 0.32], big * (0.8 + 0.4 * roll(seed + k)), tint, a); }
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + seed; leaf(green, 'fern', p, [cos(a), 0.7, sin(a)], big * 0.6, GREEN, a); }
}
export const ferns = (green, x, z, seed, big = 1) => { for (let k = 0; k < 7; k++) { const a = k * 0.9 + seed; bent(green, 'fern', at(x, z), [cos(a), 1.1, sin(a)], big * (0.85 + 0.3 * roll(seed + k)), GREEN, { parts: 2, droop: 1.4 }); } };
export const broad = (green, x, z, seed, big = 1.3) => { for (let k = 0; k < 6; k++) { const a = k * 1.05 + seed; bent(green, (seed + k) % 3 ? 'monstera' : 'banana', at(x, z), [cos(a) * 0.8, 1.2, sin(a) * 0.8], big * (0.85 + 0.35 * roll(seed + k)), GREEN, { parts: 2, droop: 1.5 }); } };

// En lykt på en krokete stolpe.
function lantern({ bark, wood }, lamps, x, z, turn, tall = 1.9) {
  const p = (out, up) => at(x + cos(turn) * out, z + sin(turn) * out).map((v, i) => (i === 1 ? ground.at(x, z) + up : v));
  line(bark, curve([p(0, -0.1), p(-0.08, tall * 0.5), p(0.05, tall), p(0.42, tall + 0.12)], 7), 0.05, WOOD);
  bark.rod(p(0.42, tall + 0.12), p(0.42, tall - 0.12), 0.01, WOOD, 4);
  wood.tube(p(0.42, tall - 0.14), p(0.42, tall - 0.08), 0.11, WOOD, 8, 0.03);
  lamps.add(p(0.42, tall - 0.26), 0.1);
}

const PLACES = {
  // En dam med vannliljer og en stokk å sitte på.
  dam({ wood, bark, green }, { x, z, turn, seed, lamps, solid, extra }) {
    const [, y] = at(x, z);
    const r = 1.75;
    for (let i = 0; i < 22; i++) { const a = (i / 22) * 2 * PI; stone(wood.as(ROCK), [x + cos(a) * r, y + 0.04, z + sin(a) * r], 0.42 + 0.14 * roll(seed + i), seed + i, SLATE); }
    for (let i = 0; i < 15; i++) { const [a, f] = [((i + 0.5) / 15) * 2 * PI, r - 0.36 + 0.14 * roll(seed + i * 5)]; stone(wood.as(ROCK), [x + cos(a) * f, y + 0.02, z + sin(a) * f], 0.2 + 0.1 * roll(seed + i * 2), seed + i + 40, SLATE); } // småstein i vannkanten
    solid.trunks.push(...Array.from({ length: 10 }, (_, i) => ({ x: x + cos(i * 0.628) * r, z: z + sin(i * 0.628) * r, r: 0.42, top: y + 0.3, low: y - 0.3, post: true })));
    extra.push(water(air.uTime, { x, y: y + 0.14, z, r: r - 0.22 }));
    for (let i = 0; i < 6; i++) { const [a, f] = [i * 1.13 + seed, 0.35 + 0.95 * roll(seed + i * 3)]; const c = [x + cos(a) * f, y + 0.155, z + sin(a) * f]; wood.as(FRUIT).tube([c[0], c[1] - 0.012, c[2]], c, 0.21, [0.5, 1.5, 0.45], 14); if (i % 2) for (let k = 0; k < 6; k++) leaf(green, 'flower', [c[0], c[1] - 0.12, c[2]], [cos(k), 1.1, sin(k)], 0.36, PETALS[1], k); }
    for (let i = 0; i < 9; i++) { const a = turn + 1 + i * 0.48; if (i % 3 === 2) flowers(green, x + cos(a) * (r + 0.65), z + sin(a) * (r + 0.65), seed + i); else (i % 3 ? ferns : broad)(green, x + cos(a) * (r + 0.7), z + sin(a) * (r + 0.7), seed + i, i % 3 ? 0.95 : 1.15); }
    bench({ bark }, [x + cos(turn) * (r + 1), z + sin(turn) * (r + 1), PI / 2 - turn]);
    lantern({ bark, wood }, lamps, x + cos(turn + 0.75) * (r + 0.7), z + sin(turn + 0.75) * (r + 0.7), turn + PI + 0.75);
  },
  // Tre tykke røtter som møtes over deg, med lykter og slyngplanter i.
  rot({ wood, bark, green }, { x, z, turn, seed, lamps, solid }) {
    const p = (a, b, up) => at(x + cos(turn) * a - sin(turn) * b, z + sin(turn) * a + cos(turn) * b).map((v, i) => (i === 1 ? ground.at(x, z) + up : v));
    for (const [n, off, wide, tall, thick] of [[0, -0.5, 2, 3.3, 0.3], [1, 0.6, 2.4, 3.8, 0.24], [2, 1.5, 1.8, 2.9, 0.2]]) {
      const arc = curve([p(off - 0.5, -wide - 0.5, -0.3), p(off, -wide, 0.7), p(off + 0.35, -wide * 0.62, tall * 0.78), p(off + 0.1, 0.2 * (n - 1), tall), p(off - 0.3, wide * 0.66, tall * 0.74), p(off, wide, 0.6), p(off + 0.5, wide + 0.5, -0.3)], 20);
      for (let i = 1; i < arc.length; i++) bark.rod(arc[i - 1], arc[i], thick * (1.25 - 0.5 * sin((i / arc.length) * PI)), MOSSY, 8);
      for (const i of [5, 8, 11, 14, 16]) { const [a, b, c] = arc[i]; for (let k = 0; k < 3; k++) leaf(green, 'vine', [a + 0.12 * (k - 1), b, c], [0.12 * sin(i + k), -1, 0.12 * cos(i * 2 + k)], 0.8 + 0.7 * roll(seed + i + k), GREEN, i + k); if (i % 2 === 0) bush(green, [a, b + 0.15, c], 0.8, 5, seed + i, 0.95); }
      if (n < 2) for (const i of [7, 13]) { const [a, b, c] = arc[i]; bark.rod([a, b, c], [a, b - 0.55, c], 0.012, WOOD, 4); lamps.add([a, b - 0.66, c], 0.1); }
      for (const s of [-1, 1]) { const [a, , c] = p(off, s * wide, 0); solid.trunks.push({ x: a, z: c, r: thick * 1.3, top: ground.at(a, c) + 1.4, low: ground.at(a, c) - 0.2, post: true }); }
    }
    for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1; const [a, , c] = p(-1.2 + 0.42 * i, s * (2.5 + 0.5 * roll(seed + i)), 0); if (i % 3 === 0) toadstool(wood, a, c, 0.5 + 0.5 * roll(seed + i), i % 2 ? RED : LILAC); else if (i % 3 === 1) flowers(green, a, c, seed + i); else ferns(green, a, c, seed + i); }
  },
  // En kjempe av et tre som har falt. Du kan gå oppå den. Sopp og bregner vokser på siden.
  stokk({ wood, bark, green }, { x, z, axis, seed, solid }) {
    const along = axis > 0.5 ? 'z' : 'x';
    const p = (a, b, up) => { const [px, pz] = along === 'x' ? [x + a, z + b] : [x + b, z + a]; return [px, ground.at(x, z) + up, pz]; };
    const long = 3.3;
    const r = 0.72;
    for (let i = 0; i < 6; i++) { const [a, b] = [-long + (i * long) / 3, -long + ((i + 1) * long) / 3]; bark.tube(p(a, 0, r * 0.8), p(b, 0, r * 0.8), r * (1.1 - 0.03 * i), MOSSY, 14, r * (1.07 - 0.03 * i)); }
    wood.tube(p(long, 0, r * 0.8), p(long + 0.03, 0, r * 0.8), r * 0.9, PALE, 16);
    for (const [k, t] of [[0.62, WOOD], [0.36, PALE]]) wood.tube(p(long + 0.02, 0, r * 0.8), p(long + 0.03 + 0.01 / k, 0, r * 0.8), r * k, t, 14);
    for (let i = 0; i < 11; i++) { const a = i * 0.571; const far = 1.1 + 0.8 * roll(seed + i); line(bark, curve([p(-long + 0.1, 0.4 * cos(a), r * 0.8 + 0.4 * sin(a)), p(-long - 0.35, far * 0.6 * cos(a), r * 0.8 + far * 0.6 * sin(a)), p(-long - 0.3 - 0.4 * roll(i), far * cos(a + 0.2), Math.max(-0.2, r * 0.8 + far * sin(a + 0.2)))], 5), 0.11, MOSSY); }
    for (let i = 0; i < 12; i++) { const [a, s] = [-long + 0.5 + i * 0.52, i % 2 ? 1 : -1]; const c = p(a, s * (r + 0.28 + 0.2 * roll(seed + i)), 0); if (i % 4 === 0) toadstool(wood, c[0], c[2], 0.35 + 0.35 * roll(seed + i), GOLD); else if (i % 4 === 1) flowers(green, c[0], c[2], seed + i, 0.65); else ferns(green, c[0], c[2], seed + i, 0.85); }
    for (let i = 0; i < 8; i++) { const c = p(-long + 0.7 + 0.75 * i, (i % 2 ? 1 : -1) * r * 0.93, r * 0.9 + 0.2 * roll(i)); const m = new THREE.Matrix4().makeScale(1, 0.3, 1).setPosition(...c); wood.add(new THREE.SphereGeometry(0.2 + 0.08 * roll(seed + i), 10, 5), m, i % 3 ? [2.6, 1.7, 0.9] : [2.9, 1.2, 0.5], 0.3); } // kjuker
    for (let i = 0; i < 5; i++) { const c = p(-long + 0.9 + 1.25 * i, 0.35 * (i % 2 ? 1 : -1), r * 1.72); for (let k = 0; k < 5; k++) leaf(green, 'fern', c, [cos(k * 1.3 + i), 1, sin(k * 1.3 + i)], 0.5, GREEN, k); }
    const top = ground.at(x, z) + r * 1.8;
    const [half, deep] = [long, r * 0.75];
    solid.floors.push(along === 'x' ? { x0: x - half, x1: x + half, z0: z - deep, z1: z + deep, h0: top, h1: top, along, solid: false, kind: 'dekk', thick: 0.6 } : { x0: x - deep, x1: x + deep, z0: z - half, z1: z + half, h0: top, h1: top, along, solid: false, kind: 'dekk', thick: 0.6 });
    for (const s of [-1, 1]) { const [a, b] = [p(-half, s * deep, 0), p(half, s * deep, 0)]; solid.walls.push({ ax: a[0], az: a[2], bx: b[0], bz: b[2], lo: a[1] - 0.5, hi: top - 0.1 }); }
  },
  // Gamle steiner i ring, med en flat stein i midten der noen har lagt frukt og tent lys.
  steiner({ wood, bark, green }, { x, z, turn, seed, lamps, solid }) {
    for (let i = 0; i < 7; i++) {
      const a = turn + 0.5 + i * 0.85;
      const [px, pz] = [x + cos(a) * 2.5, z + sin(a) * 2.5];
      const [, y] = at(px, pz);
      const tall = 1.55 + 1.05 * roll(seed + i);
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.12 * sin(i * 3), -a, 0.14 * cos(i * 5)));
      const g = new THREE.CylinderGeometry(0.3, 0.46, tall, 8, 6);
      const q = g.attributes.position;
      for (let k = 0; k < q.count; k++) { // smal og flat, rund på toppen og høyere på den ene siden
        const h = q.getY(k) / tall + 0.5;
        const top = Math.sqrt(Math.max(0.04, 1 - Math.max(0, (h - 0.62) / 0.4) ** 2));
        q.setXYZ(k, q.getX(k) * (0.55 + 0.1 * sin(h * 7 + i)) * (0.4 + 0.6 * top), q.getY(k) + (h > 0.8 ? q.getZ(k) * 0.35 * (i % 2 ? 1 : -1) : 0), q.getZ(k) * (1.1 + 0.12 * sin(h * 6 + i * 2)) * top);
      }
      g.computeVertexNormals();
      wood.as(ROCK).add(g, m.setPosition(px, y + tall / 2 - 0.12, pz), [1.4, 1.44, 1.38], 0.5);
      solid.trunks.push({ x: px, z: pz, r: 0.34, top: y + tall - 0.1, low: y - 0.2, post: true });
      for (let k = 0; k < 3; k++) leaf(green, 'vine', [px - cos(a) * 0.12, y + tall - 0.1, pz - sin(a) * 0.12 + 0.12 * (k - 1)], [-0.15 * cos(a), -1, -0.15 * sin(a)], 0.6 + 0.6 * roll(seed + i + k), GREEN, k + i);
      if (i % 2) flowers(green, px + cos(a) * 0.55, pz + sin(a) * 0.55, seed + i); else ferns(green, px + cos(a) * 0.6, pz + sin(a) * 0.6, seed + i, 0.9);
    }
    const [, y] = at(x, z);
    stone(wood.as(ROCK), [x, y + 0.12, z], 0.85, seed, SLATE); wood.as(ROCK).tube([x, y + 0.42, z], [x, y + 0.56, z], 0.66, [1.5, 1.5, 1.42], 14, 0.6);
    solid.trunks.push({ x, z, r: 0.7, top: y + 0.56, low: y - 0.2, post: true });
    basket({ wood, bark }, x + 0.1, y + 0.56, z, GOLD, seed, 0.2);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + turn; const c = [x + 0.46 * cos(a), y + 0.56, z + 0.46 * sin(a)]; const tall = 0.1 + 0.08 * roll(i + seed); wood.as(CLAY).tube(c, [c[0], c[1] + tall, c[2]], 0.035, CREAM, 10); lamps.add([c[0], c[1] + tall + 0.045, c[2]], 0.026); }
  },
  // En liten leir: en duk over en grein, en madrass og en lykt.
  leir({ wood, bark, green }, { x, z, turn: open, seed, lamps, solid }) {
    const turn = open + (seed % 2 ? 0.75 : -0.75); // litt på skrå, så du ser duken fra stien
    const p = (a, b, up) => at(x + cos(turn) * a - sin(turn) * b, z + sin(turn) * a + cos(turn) * b).map((v, i) => (i === 1 ? ground.at(x, z) + up : v));
    const tint = [RED, TEAL, GOLD, LILAC][seed % 4];
    for (const a of [-1.2, 1.2]) for (const s of [-1, 1]) bark.rod(p(a, s * 1.25, -0.1), p(a, -s * 0.1, 1.95), 0.045, WOOD, 6);
    bark.rod(p(-1.4, 0, 1.85), p(1.4, 0, 1.85), 0.05, WOOD, 7);
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const [a, b] = [-1.2 + i * 0.3, -0.9 + i * 0.3]; const c = i % 2 ? CREAM : tint; both(wood.as(CLOTH), p(a, s * 0.03, 1.9), p(b, s * 0.03, 1.9), p(b, s * 0.62, 1.02), p(a, s * 0.62, 1.02), c); both(wood.as(CLOTH), p(a, s * 0.62, 1.02), p(b, s * 0.62, 1.02), p(b, s * 1.3, 0.05), p(a, s * 1.3, 0.05), c); }
    solid.walls.push(...[-1, 1].map((s) => { const [a, b] = [p(-1.2, s * 1.1, 0), p(1.2, s * 1.1, 0)]; return { ax: a[0], az: a[2], bx: b[0], bz: b[2], lo: a[1] - 0.4, hi: a[1] + 0.8 }; }));
    const m = new THREE.Matrix4().makeRotationY(-turn);
    const soft = (at_, size, c) => wood.as(CLOTH).add(block(...size, 0.055), m.clone().setPosition(...at_), c, 0.3);
    soft(p(-0.1, 0, 0.09), [1.9, 0.14, 0.95], CREAM); soft(p(-0.3, 0, 0.12), [1.3, 0.15, 1.0], tint);
    wood.as(CLOTH).add(new THREE.SphereGeometry(0.2, 12, 8), m.clone().multiply(new THREE.Matrix4().makeScale(0.75, 0.5, 1.6)).setPosition(...p(0.66, 0, 0.22)), CREAM, 0.3);
    lantern({ bark, wood }, lamps, ...(([a, , c]) => [a, c])(p(1.9, 1.1, 0)), turn + PI, 1.7);
    const s = p(2.3, -0.9, 0); bench({ bark }, [s[0], s[2], -turn + 0.6]);
    const [bx, by, bz] = p(1.7, -1.35, 0); basket({ wood, bark }, bx, ground.at(bx, bz), bz, RED, seed, 0.24);
    for (let i = 0; i < 9; i++) { const a = open + 0.9 + i * 0.55; const [fx, fz] = [x + cos(a) * 2.5, z + sin(a) * 2.5]; if (i % 3 === 0) broad(green, fx, fz, seed + i, 1.25); else if (i % 3 === 1) flowers(green, fx, fz, seed + i); else ferns(green, fx, fz, seed + i); }
  },
  // En åpen flekk full av blomster, med store sopper til å sitte under og en stubbe med kopper.
  eng({ wood, bark, green }, { x, z, turn, seed, solid }) {
    for (let i = 0; i < 26; i++) { const [a, f] = [i * 2.4 + seed, 0.95 + 0.42 * Math.sqrt(i) + 0.3 * roll(seed + i)]; flowers(green, x + cos(a) * f, z + sin(a) * f, seed + i, 0.6 + 0.4 * roll(i + seed), PETALS[(seed + Math.floor(a / 1.3)) % 4]); }
    for (let i = 0; i < 4; i++) { const a = turn + i * 1.5; const size = [1.7, 0.7, 1.15, 0.5][i]; toadstool(wood, x + cos(a) * 2.1, z + sin(a) * 2.1, size, [RED, PINK, GOLD, LILAC][(i + seed) % 4]); if (size > 0.6) solid.trunks.push({ x: x + cos(a) * 2.1, z: z + sin(a) * 2.1, r: size > 1 ? 0.2 : 0.33, top: ground.at(x, z) + size, low: ground.at(x, z) - 0.2, post: true }); }
    const [, y] = at(x, z);
    bark.tube([x, y - 0.1, z], [x, y + 0.48, z], 0.42, MOSSY, 12, 0.36); wood.tube([x, y + 0.48, z], [x, y + 0.5, z], 0.35, PALE, 14);
    solid.trunks.push({ x, z, r: 0.4, top: y + 0.5, low: y - 0.2, post: true });
    for (let i = 0; i < 3; i++) wood.as(CLAY).tube([x + 0.18 * cos(i * 2.1), y + 0.5, z + 0.18 * sin(i * 2.1)], [x + 0.18 * cos(i * 2.1), y + 0.6, z + 0.18 * sin(i * 2.1)], 0.045, [TEAL, PINK, GOLD][i], 9, 0.055);
  },
};

// Kantene: store blader, busker og bregner i ring, så stedet ligger som et rom i skogen. Det er åpent der det vender, og mot stien.
function frame(green, { x, z, turn, seed }) {
  for (let i = 0; i < 17; i++) {
    const a = turn + 0.62 + (i / 16) * 5.04;
    const far = 3.7 + 0.9 * roll(seed + i * 3);
    const [px, pz] = [x + cos(a) * far, z + sin(a) * far];
    if (toPath(px, pz) < 1.6 || TREES.some((t) => hypot(t.x - px, t.z - pz) < t.r + 0.35)) continue;
    const pick = roll(seed + i * 5.7);
    if (pick < 0.3) bush(green, at(px, pz, 0.5), 1.25, 7, seed + i * 9, 0.85, [0.8, 1, 0.5]);
    else if (pick < 0.65) broad(green, px, pz, seed + i, 1.6);
    else ferns(green, px, pz, seed + i, 1.3);
  }
}

export function buildNooks({ bane, group, game }) {
  const { mats } = bane.scenery;
  NOOKS.forEach(([what, x, z, axis], i) => {
    const [c, s] = opening(i);
    const turn = Math.atan2(s, c);
    const piles = { wood: new Pile(), bark: new Pile(), green: new Pile() };
    const [solid, extra, lamps] = [{ walls: [], trunks: [], floors: [] }, [], new Lamps()];
    const about = { x, z, turn, axis, seed: i * 7 + 3, lamps, solid, extra };
    PLACES[what](piles, about);
    frame(piles.green, about);
    const place = new THREE.Group();
    place.name = `skogrom ${what}`;
    place.add(piles.wood.mesh(mats.wood), piles.bark.mesh(mats.bark), piles.green.mesh(mats.leaf), ...extra, ...(lamps.list.length ? lamps.meshes() : []));
    for (const w of solid.walls) bane.raise(w);
    for (const t of solid.trunks) bane.plant(t);
    for (const f of solid.floors) bane.lay(f);
    group.add(place);
    bane.rests.add(place, x, z, i === 1 ? 25 : SEEN); // dammen ved leiren skal ikke koste noe fra startstedet
  });
  game.cold = true;
}
