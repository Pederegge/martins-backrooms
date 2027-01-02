// Alt som bare finnes ute på bum-kartet: gressbakkene, husene, himmelen og kraftfeltet rundt.
import * as THREE from 'three';
import { CELL, GRASS, SIZE } from './bane.js';
import { dusk } from './lys.js';
import * as look from './flater.js';
import { House, lid, windows } from './hus.js';
import { RICH } from './svake.js';
import { giantHouse } from './kjempehus.js';
import { country, heightAt, trees } from './utenfor.js';
import { farmland } from './landemerker.js';
import { buildMeadow, lanterns } from './eng.js';
import { roll } from './smaatt.js';

const FENCE = 7;        // høyden på kraftfeltet ytterst
const TUFTS = 2300;
const BANKS = { many: 46, size: (r) => [7 + 5 * r, 1.7 + 1.3 * r], lift: 0.75 };
const WAITING = { many: 16, size: (r) => [1, 2.3 + 0.5 * r], lift: 0 };

// Like tall hver gang, så gresset står på samme sted.

// Fargene husene er malt i om dagen, i samme rekkefølge som i flater.js.
export const HOUSE_COLOURS = ['yellow', 'red', 'blue', 'pink'];

export function buildOutdoors(parts, bane, set) {
  parts.base = 0;
  const lamps = lanterns(bane, parts.light);
  const meshes = [];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (bane.outdoorsAt(x, y)) grassCell(parts, bane, x, y);
  for (const hill of bane.hills) if (hill.ghost) ghostHill(parts, bane, hill);
  const glass = [];
  for (const [i, t] of bane.things.filter((thing) => thing.type === 'hus').entries()) new House(parts, bane, t, i, glass);
  if (RICH && bane.key === 'bum') giantHouse(parts, bane, glass);
  bane.glass = glass; // vinduene, for den som skal sitte i et av dem
  if (glass.length) meshes.push(windows(glass, set.rooms));
  // Et lite, flatt tak over ruter med hus der ingen har satt et hus.
  const roofed = (x, y) => bane.things.some((t) => t.type === 'hus' && x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (bane.floorAt(x, y) && !bane.outdoorsAt(x, y) && !roofed(x, y)) lid(parts, bane, x, y);
  country(parts, bane, `floor${GRASS}`);
  meshes.push(trees(bane, set.tree), farmland((x, z) => heightAt(bane, x, z)));
  const life = buildMeadow(parts, bane, set, lamps);
  bane.ground = life.ground;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), look.sky());
  sky.frustumCulled = false;
  sky.renderOrder = 10; // etter alt som er tett, så brillene slipper å regne ut skyer bak hus og bakker
  meshes.push(sky, look.billboards(grassTufts(bane, parts.light), set.tufts), ...life.meshes, look.billboards(scatter(bane, BANKS, 3), look.banks()), look.billboards(scatter(bane, WAITING, 11), look.standing()));
  if (bane.extra) meshes.push(bane.extra()); // det Gun Ape PvP har satt ut for å gjemme seg bak
  const fence = panes(bane, (x, y) => bane.outdoorsAt(x, y), (x, y) => !bane.floorAt(x, y), FENCE);
  if (fence) meshes.push(new THREE.Mesh(fence, look.field([0.12, 0.7, 0.35], 0.16, { open: true })));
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

// Hvor høy bakken ser ut til å være. Spøkelsesbakkene har samme form som de ekte, men man går rett gjennom dem.
const rise = (hill, far) => hill.h * THREE.MathUtils.smoothstep((hill.foot - far) / (hill.foot - hill.top), 0, 1);
const seenAt = (bane, x, z) => bane.hills.reduce((high, b) => (b.ghost ? Math.max(high, rise(b, Math.hypot(x - b.x, z - b.z))) : high), bane.groundAt(x, z));

// En bakke man kan gå rett gjennom. Den synes både utenfra og innenfra.
function ghostHill(parts, bane, hill) {
  const part = parts.get(`floor${GRASS}`, Math.floor(hill.x / CELL), Math.floor(hill.z / CELL));
  const [around, up] = [36, 12];
  for (const inside of [false, true]) {
    const first = part.position.length / 3;
    for (let j = 0; j <= up; j++) {
      const far = hill.foot * (1 - j / up);
      const steep = (rise(hill, far - 0.05) - rise(hill, far + 0.05)) / 0.1;
      const long = Math.hypot(steep, 1);
      for (let i = 0; i <= around; i++) {
        const b = (i / around) * Math.PI * 2;
        const [x, z] = [hill.x + Math.cos(b) * far, hill.z + Math.sin(b) * far];
        // Kanten ligger så vidt over gresset, så den går i ett med det.
        const p = [x, Math.max(rise(hill, far) + 0.012, bane.groundAt(x, z) + 0.012), z];
        const n = [Math.cos(b) * steep / long, 1 / long, Math.sin(b) * steep / long];
        parts.point(part, p, [x / 2.6, z / 2.6], dusk(...n, parts.light.open(x, p[1] + 0.2, z)).concat(0, 0, 0, 0, 0, 0, 0), inside ? 0.35 : 1);
      }
    }
    stitch(part, first, around, up, !inside);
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
    const seen = seenAt(bane, x, z);
    const up = seen > bane.groundAt(x, z) + 0.05 ? seen + 0.03 : seen - 0.04; // røttene skal ikke synes inne i en spøkelsesbakke
    out.push({ place: [x, up, z, roll(i + 0.9)], size: [size * 1.9, size], tint: [...dusk(...normalAt(bane, x, z), light.open(x, bane.groundAt(x, z) + 0.2, z)), 0] });
  }
  return out;
}
