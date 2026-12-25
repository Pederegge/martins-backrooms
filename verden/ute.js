// Alt som bare finnes ute på bum-kartet: gressbakkene, husene, himmelen og kraftfeltet rundt.
import * as THREE from 'three';
import { CELL, GRASS, HEIGHT, SIZE } from './bane.js';
import { dusk } from './lys.js';
import * as look from './flater.js';

const FENCE = 7;        // høyden på kraftfeltet ytterst
const EAVES = 0.4;      // så langt stikker taket ut over veggen
const TUFTS = 2300;
const FLOWERS = 700;
const BANKS = { many: 46, size: (r) => [7 + 5 * r, 1.7 + 1.3 * r], lift: 0.75 };
const WAITING = { many: 16, size: (r) => [1, 2.3 + 0.5 * r], lift: 0 };
const PETALS = [[1, 0.95, 0.9], [1, 0.25, 0.45], [1, 0.8, 0.1], [0.55, 0.35, 1], [1, 0.45, 0.1]];

// Like tall hver gang, så gresset står på samme sted.
const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

// Fargene husene er malt i om dagen, i samme rekkefølge som i flater.js.
export const HOUSE_COLOURS = ['yellow', 'red', 'blue', 'pink'];

export function buildOutdoors(parts, bane, set) {
  parts.base = 0;
  const meshes = [];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (bane.outdoorsAt(x, y)) grassCell(parts, bane, x, y);
  for (const hill of bane.hills) if (hill.ghost) ghostHill(parts, hill);
  for (const t of bane.things) if (t.type === 'hus') house(parts, bane, t);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), look.sky());
  sky.frustumCulled = false;
  sky.renderOrder = 10; // etter alt som er tett, så brillene slipper å regne ut skyer bak hus og bakker
  meshes.push(sky, look.billboards(grassTufts(bane, parts.light), set.tufts), look.billboards(meadow(bane), set.flowers), look.billboards(scatter(bane, BANKS, 3), look.banks()), look.billboards(scatter(bane, WAITING, 11), look.standing()));
  const fence = panes(bane, (x, y) => bane.outdoorsAt(x, y), (x, y) => !bane.floorAt(x, y), FENCE);
  if (fence) meshes.push(new THREE.Mesh(fence, look.field([0.12, 0.7, 0.35], 0.16)));
  return meshes;
}

function normalAt(bane, x, z) {
  const e = 0.2;
  const n = new THREE.Vector3(bane.groundAt(x - e, z) - bane.groundAt(x + e, z), 2 * e, bane.groundAt(x, z - e) - bane.groundAt(x, z + e)).normalize();
  return [n.x, n.y, n.z];
}

// Hvor langt det er til nærmeste hus.
const away = (light, x, z) => Math.min(...light.houses.map((h) => Math.hypot(Math.max(h.x0 - x, 0, x - h.x1), Math.max(h.z0 - z, 0, z - h.z1))), 9);

function grassCell(parts, bane, x, y) {
  const part = parts.get(`floor${GRASS}`, x, y);
  const steps = 4;
  const first = part.position.length / 3;
  for (let j = 0; j <= steps; j++) {
    for (let i = 0; i <= steps; i++) {
      const px = (x + i / steps) * CELL;
      const pz = (y + j / steps) * CELL;
      const h = bane.groundAt(px, pz);
      // Lyset måles inne i ruta, så ikke husveggen kommer i veien.
      const lx = (x + Math.min(0.92, Math.max(0.08, i / steps))) * CELL;
      const lz = (y + Math.min(0.92, Math.max(0.08, j / steps))) * CELL;
      parts.point(part, [px, h, pz], [px / 2.6, pz / 2.6], parts.light.at(lx, h + 0.05, lz, ...normalAt(bane, px, pz)), 0.5 + 0.5 * THREE.MathUtils.smoothstep(away(parts.light, px, pz), 0, 0.9)); // mørkere inntil husene
    }
  }
  stitch(part, first, steps, steps, true);
}

function stitch(part, first, columns, rows, flip) {
  const n = columns + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const k = first + j * n + i;
      if (flip) part.index.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
      else part.index.push(k, k + 1, k + n, k + 1, k + n + 1, k + n);
    }
  }
}

// En bakke man kan gå rett gjennom. Den synes både utenfra og innenfra.
function ghostHill(parts, hill) {
  const part = parts.get(`floor${GRASS}`, Math.floor(hill.x / CELL), Math.floor(hill.z / CELL));
  const [around, up] = [28, 9];
  for (const inside of [false, true]) {
    const first = part.position.length / 3;
    for (let j = 0; j <= up; j++) {
      const a = (j / up) * Math.PI / 2;
      for (let i = 0; i <= around; i++) {
        const b = (i / around) * Math.PI * 2;
        const n = [Math.cos(b) * Math.cos(a), Math.sin(a), Math.sin(b) * Math.cos(a)];
        const p = [hill.x + n[0] * hill.foot, n[1] * hill.h - 0.05, hill.z + n[2] * hill.foot];
        const light = new Float32Array(10);
        light.set(dusk(...n));
        parts.point(part, p, [(p[0] + p[1]) / 2.6, (p[2] + p[1]) / 2.6], light, inside ? 0.35 : 0.9);
      }
    }
    stitch(part, first, around, up, !inside);
  }
}

// Skallet på et hus: veggene over første etasje, og taket. Første etasje er vanlige vegger på kartet.
// Et spøkelseshus har ikke rom inni. Det står skjevt, halvveis nede i bakken, og man går rett gjennom det.
function house(parts, bane, t) {
  const ghost = !bane.floorAt(t.x, t.y) || bane.outdoorsAt(t.x, t.y);
  const w = t.w * CELL;
  const d = t.h * CELL;
  const cx = t.x * CELL + w / 2;
  const cz = t.y * CELL + d / 2;
  const ground = bane.groundAt(cx, cz);
  const bottom = ghost ? -1.1 : HEIGHT;
  const top = t.floors * HEIGHT - (ghost ? 1.1 : 0);
  const lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(t.lean * 0.35, t.lean * 0.5, t.lean * 0.45));
  lean.setPosition(cx, ground + (ghost ? 0 : HEIGHT), cz);
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const quad = (material, corners, uvs, n, shade = 1) => {
    const part = parts.get(material, t.x, t.y);
    normal.set(...n).transformDirection(lean);
    const light = new Float32Array(10);
    light.set(dusk(normal.x, normal.y, normal.z));
    // Begge sider tegnes, for i et spøkelseshus kan man stå inni.
    for (const side of [0, 1]) {
      const ids = corners.map((c, i) => {
        point.set(c[0], c[1] - (ghost ? 0 : HEIGHT), c[2]).applyMatrix4(lean);
        return parts.point(part, [point.x, point.y, point.z], uvs[i], light, side ? shade * 0.5 : shade);
      });
      const order = side ? [0, 2, 1] : [0, 1, 2];
      part.index.push(...order.map((i) => ids[i]));
      if (ids.length > 3) part.index.push(...(side ? [0, 3, 2] : [0, 2, 3]).map((i) => ids[i]));
    }
  };
  const [x, z] = [w / 2, d / 2];
  if (top > bottom) {
    const [v0, v1] = [(bottom + (ghost ? 1.1 : 0)) / HEIGHT, t.floors];
    quad(`wall${GRASS}`, [[-x, bottom, z], [x, bottom, z], [x, top, z], [-x, top, z]], [[0, v0], [t.w, v0], [t.w, v1], [0, v1]], [0, 0, 1]);
    quad(`wall${GRASS}`, [[x, bottom, -z], [-x, bottom, -z], [-x, top, -z], [x, top, -z]], [[0, v0], [t.w, v0], [t.w, v1], [0, v1]], [0, 0, -1]);
    quad(`wall${GRASS}`, [[x, bottom, z], [x, bottom, -z], [x, top, -z], [x, top, z]], [[0, v0], [t.h, v0], [t.h, v1], [0, v1]], [1, 0, 0]);
    quad(`wall${GRASS}`, [[-x, bottom, -z], [-x, bottom, z], [-x, top, z], [-x, top, -z]], [[0, v0], [t.h, v0], [t.h, v1], [0, v1]], [-1, 0, 0]);
  }
  // Saltak med mønet på langs av huset.
  const long = w >= d;
  const [half, reach] = long ? [z, x] : [x, z];
  const rise = 0.55 * half + 0.7;
  const drop = (EAVES * rise) / half;
  const roof = (a, h, b) => (long ? [b, top + h, a] : [a, top + h, b]);
  const out = reach + EAVES;
  for (const s of [-1, 1]) {
    const slope = Math.hypot(half + EAVES, rise + drop);
    const corners = [roof(s * (half + EAVES), -drop, -out), roof(s * (half + EAVES), -drop, out), roof(0, rise, out), roof(0, rise, -out)];
    const n = long ? [0, half, s * rise] : [s * rise, half, 0];
    const length = Math.hypot(...n);
    const flipped = long ? s > 0 : s < 0;
    const uv = [[0, 0], [out, 0], [out, slope / 2], [0, slope / 2]];
    quad(`roof${GRASS}`, flipped ? corners : [...corners].reverse(), flipped ? uv : [...uv].reverse(), n.map((c) => c / length));
    const gable = [roof(-half, 0, s * reach), roof(half, 0, s * reach), roof(0, rise, s * reach)];
    const guv = [[0.02, 0.08], [0.24, 0.08], [0.13, 0.2]]; // bare panel, uten vindu
    const forward = long ? s < 0 : s > 0;
    quad(`wall${GRASS}`, forward ? gable : [gable[1], gable[0], gable[2]], guv, long ? [s, 0, 0] : [0, 0, s]);
  }
}

// Loddrette ruter på alle kanter mellom det som er innenfor og det som er utenfor.
export function panes(bane, inside, outside, height, low = -0.3) {
  const position = [];
  const uv = [];
  const index = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (!inside(x, y)) continue;
      for (const [dx, dy, ax, ay, bx, by] of [[1, 0, 1, 0, 1, 1], [-1, 0, 0, 0, 0, 1], [0, 1, 0, 1, 1, 1], [0, -1, 0, 0, 1, 0]]) {
        if (!outside(x + dx, y + dy, x, y)) continue;
        const k = position.length / 3;
        for (const [ex, ey, h] of [[ax, ay, 0], [bx, by, 0], [bx, by, 1], [ax, ay, 1]]) {
          const [px, pz] = [(x + ex) * CELL, (y + ey) * CELL];
          position.push(px, bane.groundAt(px, pz) + (h ? height : low), pz);
          uv.push(dx ? pz : px, h);
        }
        index.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    }
  }
  if (!index.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

// Sprer noe ut over gresset.
function scatter(bane, { many, size, lift }, seed) {
  const out = [];
  for (let i = 0; i < many * 4 && out.length < many; i++) {
    const [x, z] = [roll(i * 2 + seed + 0.3), roll(i * 2 + seed + 1.6)].map((r) => r * SIZE * CELL);
    if (!bane.outdoorsAt(Math.floor(x / CELL), Math.floor(z / CELL))) continue;
    const r = roll(i + seed + 0.77);
    out.push({ place: [x, bane.groundAt(x, z) + lift, z, roll(i + seed + 0.41)], size: size(r) });
  }
  return out;
}

// Blomster i små flokker.
function meadow(bane) {
  const out = [];
  for (let i = 0; i < FLOWERS; i++) {
    const flock = Math.floor(i / 7);
    const x = roll(flock * 3 + 0.21) * SIZE * CELL + (roll(i * 5 + 0.4) - 0.5) * 3;
    const z = roll(flock * 3 + 1.13) * SIZE * CELL + (roll(i * 5 + 2.6) - 0.5) * 3;
    if (!bane.outdoorsAt(Math.floor(x / CELL), Math.floor(z / CELL))) continue;
    const size = 0.2 + 0.14 * roll(i + 0.77);
    out.push({ place: [x, bane.groundAt(x, z) - 0.02, z, roll(i + 0.31)], size: [size, size * 1.7], tint: [...PETALS[flock % PETALS.length], 0] });
  }
  return out;
}

function grassTufts(bane, light) {
  const out = [];
  for (let i = 0; i < TUFTS * 3 && out.length < TUFTS; i++) {
    // Annenhver står i en klynge, så noen steder er gresset tett og andre steder er det tynt.
    const clump = i % 2 ? Math.floor(i / 16) : i + 9000;
    const x = roll(clump * 2 + 0.3) * SIZE * CELL + (i % 2 ? (roll(i * 3 + 0.6) - 0.5) * 2.6 : 0);
    const z = roll(clump * 2 + 1.7) * SIZE * CELL + (i % 2 ? (roll(i * 3 + 2.2) - 0.5) * 2.6 : 0);
    // Hele tufsen må stå ute, ellers kommer strå opp gjennom gulvet inne i husene.
    if (![[0, 0], [0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]].every(([a, b]) => bane.outdoorsAt(Math.floor((x + a) / CELL), Math.floor((z + b) / CELL)))) continue;
    const size = 0.26 + 0.34 * roll(i + 0.5);
    out.push({ place: [x, bane.groundAt(x, z) - 0.04, z, roll(i + 0.9)], size: [size * 1.9, size], tint: [...dusk(...normalAt(bane, x, z), light.open(x, bane.groundAt(x, z) + 0.2, z)), 0] });
  }
  return out;
}
