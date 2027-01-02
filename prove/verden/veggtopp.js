// Toppen av veggene på Martins kart. I fila fra Blender slutter de med en rett kant, og over den er det bare mørke der romvesenene kikker ned.
// Her fortsetter veggene opp og forsvinner i mørket (CROWN i flater.js), og i de gule gangene henger rester av himlingen igjen langs dem.
// Det nye legges i de samme formene som før, så det blir ikke flere ting å tegne.
import * as THREE from 'three';
import { RICH } from './svake.js';

export const TOPS = { gulerom: 2.7, kjeller: 3.6 }; // så høye er veggene i de to filene, i meter
const PIECE = 0.24;       // så brede er taggene øverst
const [UP, TEETH] = RICH ? [1.85, 0] : [1.5, 0.75]; // så langt opp veggen går videre, og hvor ujevn kanten er. Er stålet over labyrinten på, må kanten være rett, ellers ser man løse biter av det
const INTO = 0.06;        // lyset hentes så langt under den gamle kanten, så det ikke blir en stripe

const roll = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// Samme sted gir samme høyde, så de to sidene av en vegg passer sammen.
const jagged = (x, z) => UP + TEETH * roll(Math.round(x / PIECE) * 3.17 + Math.round(z / PIECE) * 7.93);

function reader(geometry) {
  const { position: p, uv, uv1 } = geometry.attributes;
  const read = (a, i, n) => Array.from({ length: n }, (_, k) => a.getComponent(i, k));
  return (i) => ({ at: read(p, i, 3), uv: read(uv, i, 2), uv1: read(uv1, i, 2) });
}

// Lager en ny form av den gamle og trekantene i more, tre og tre punkter.
export function rebuilt(geometry, more, keep = null) {
  const old = geometry.index;
  const count = geometry.attributes.position.count;
  const index = [];
  for (let i = 0; i < old.count; i += 3) if (!keep || keep(i / 3)) index.push(old.getX(i), old.getX(i + 1), old.getX(i + 2));
  const out = new THREE.BufferGeometry();
  for (const [name, key, size] of [['position', 'at', 3], ['uv', 'uv', 2], ['uv1', 'uv1', 2]]) {
    const from = geometry.attributes[name];
    const all = new Float32Array((count + more.length) * size);
    for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) all[i * size + k] = from.getComponent(i, k);
    more.forEach((v, i) => all.set(v[key], (count + i) * size));
    out.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  more.forEach((_, i) => index.push(count + i));
  out.setIndex(index);
  return out;
}

// Veggene videre opp. Bildet på veggen fortsetter, og lyset er det samme som øverst på den gamle veggen.
export function taller(geometry, top) {
  const get = reader(geometry);
  const { index } = geometry;
  const more = [];
  for (let i = 0; i < index.count; i += 3) {
    const v = [0, 1, 2].map((k) => get(index.getX(i + k)));
    const low = v.findIndex((q) => q.at[1] < top - 0.3);
    if (low < 0 || v.filter((q) => q.at[1] > top - 0.03).length !== 2) continue;
    const [c, a, b] = [v[low], v[(low + 1) % 3], v[(low + 2) % 3]];
    const along = [b.at[0] - a.at[0], b.at[2] - a.at[2]];
    const wide = Math.hypot(...along);
    if (wide < 0.01) continue;
    // Rett over c på kanten. Derfra vet vi hvordan bildene endrer seg oppover.
    const s = ((c.at[0] - a.at[0]) * along[0] + (c.at[2] - a.at[2]) * along[1]) / wide ** 2;
    const tall = top - c.at[1];
    const rise = mix(a.uv, b.uv, s).map((q, k) => (q - c.uv[k]) / tall);
    const lit = mix(a.uv1, b.uv1, s).map((q, k) => ((q - c.uv1[k]) / tall) * INTO);
    const point = (t, up) => {
      const at = mix(a.at, b.at, t);
      const h = up ? jagged(at[0], at[2]) : 0;
      return { at: [at[0], top + h, at[2]], uv: mix(a.uv, b.uv, t).map((q, k) => q + rise[k] * h), uv1: mix(a.uv1, b.uv1, t).map((q, k) => q - lit[k]) };
    };
    const many = Math.max(1, Math.round(wide / PIECE));
    for (let n = 0; n < many; n++) {
      const [p, q, P, Q] = [point(n / many), point((n + 1) / many), point(n / many, true), point((n + 1) / many, true)];
      more.push(q, p, P, q, P, Q);
    }
  }
  return rebuilt(geometry, more);
}

const TILE = 0.6;        // himlingsplatene er 60 centimeter
const PATCH = 3;         // så mange plater henger omtrent sammen
const LEFT = 0.6;       // så stor del av kanten har plater igjen
const WIRES = 0.3;       // så ofte henger det en kabel

// Restene av himlingen langs veggene i de gule gangene: plater som sitter fast innerst, og noen som henger eller er knekt. Skinnene og kablene kommer i bars.
export function remains(geometry, top) {
  const get = reader(geometry);
  const { index } = geometry;
  const [tiles, bars] = [[], []];
  const a3 = new THREE.Vector3();
  for (let i = 0; i < index.count; i += 3) {
    const v = [0, 1, 2].map((k) => get(index.getX(i + k)));
    const low = v.findIndex((q) => q.at[1] < top - 0.3);
    if (low < 0 || v.filter((q) => q.at[1] > top - 0.03).length !== 2) continue;
    const [c, a, b] = [v[low], v[(low + 1) % 3], v[(low + 2) % 3]];
    const way = [b.at[0] - a.at[0], b.at[2] - a.at[2]];
    const wide = Math.hypot(...way);
    if (wide < TILE) continue;
    const [dx, dz] = way.map((d) => d / wide);
    a3.fromArray(b.at).sub({ x: a.at[0], y: a.at[1], z: a.at[2] }).cross({ x: c.at[0] - a.at[0], y: c.at[1] - a.at[1], z: c.at[2] - a.at[2] }).normalize();
    const [ox, oz] = [a3.x, a3.z]; // ut fra veggen
    const base = top - 0.03 - (Math.abs(ox) > 0.5 ? 0.006 : 0); // litt ulik høyde, så to plater i et hjørne ikke ligger i hverandre
    const spot = (s, out, y) => ({ at: [a.at[0] + dx * s + ox * out, y, a.at[2] + dz * s + oz * out] });
    const lit = (s) => mix(mix(a.uv1, b.uv1, s / wide), c.uv1, 0.1);
    const put = (list, s, corners) => {
      const uv1 = lit(Math.min(wide, Math.max(0, s)));
      const q = corners.map(([along, out, y]) => { const p = spot(along, out, y); return { ...p, uv: [(p.at[0] + y) / 2, (p.at[2] + y) / 2], uv1 }; });
      list.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    };
    // En tynn skinne eller kabel, sett fra to sider.
    const rod = (s, p, q, w) => {
      const flat = Math.abs(p[2] - q[2]) < 0.6;
      const side = Math.abs(p[1] - q[1]) > Math.abs(p[0] - q[0]);
      const [u, o] = side ? [w, 0] : [0, w];
      put(bars, s, [[p[0] - u, p[1] - o, p[2]], [q[0] - u, q[1] - o, q[2]], [q[0] + u, q[1] + o, q[2]], [p[0] + u, p[1] + o, p[2]]]);
      if (flat) put(bars, s, [[p[0], p[1], p[2] - w * 1.6], [q[0], q[1], q[2] - w * 1.6], [q[0], q[1], q[2] + w * 1.6], [p[0], p[1], p[2] + w * 1.6]]);
      else put(bars, s, [[p[0], p[1] - w, p[2]], [q[0], q[1] - w, q[2]], [q[0], q[1] + w, q[2]], [p[0], p[1] + w, p[2]]]);
    };
    const many = Math.floor(wide / TILE);
    const slack = (wide - many * TILE) / 2;
    for (let n = 0; n < many; n++) {
      const s = slack + n * TILE;
      const seed = Math.round((a.at[0] + dx * s) * 5) * 1.31 + Math.round((a.at[2] + dz * s) * 5) * 2.77 + ox * 3 + oz * 5;
      const patch = roll(Math.floor(((a.at[0] + dx * s) * Math.abs(dx) + (a.at[2] + dz * s) * Math.abs(dz)) / (TILE * PATCH)) * 4.7 + Math.round(a.at[0] * ox * ox + a.at[2] * oz * oz) * 9.1 + ox + oz * 2);
      const e = s + TILE;
      if (roll(seed + 0.9) < WIRES) {
        const [x, out, end] = [s + TILE * roll(seed + 0.2), 0.12 + 0.6 * roll(seed + 0.4), top - 0.25 - 0.75 * roll(seed + 0.6) ** 2];
        const bent = 0.14 * (roll(seed + 0.7) - 0.5);
        rod(s, [x, out, top + 0.9], [x + bent, out, (top + end) / 2], 0.006);
        rod(s, [x + bent, out, (top + end) / 2], [x + bent * 0.2, out + 0.05, end], 0.006);
      }
      if (patch > LEFT || roll(seed + 0.1) < 0.12) continue;
      const kind = roll(seed + 0.3);
      const drop = kind > 0.72 ? 0.12 + 0.3 * roll(seed + 0.5) : 0;
      if (kind < 0.45 || drop) {
        const skew = drop * 0.35 * (roll(seed + 0.8) - 0.5);
        const reach = Math.sqrt(TILE ** 2 - drop ** 2);
        put(tiles, s, [[s, 0, base], [e, 0, base], [e, reach, base - drop - skew], [s, reach, base - drop + skew]]);
        if (!drop) {
          rod(s, [s, TILE, base - 0.004], [e, TILE, base - 0.004], 0.012);
          if (roll(seed + 0.55) < 0.4) put(tiles, s, [[s, TILE, base], [e, TILE, base], [e, TILE * (1.2 + 0.7 * roll(seed + 1.1)), base], [s, TILE * (1.2 + 0.7 * roll(seed + 1.3)), base]]);
        }
      } else {
        // Knekt: bare biten nærmest veggen er igjen, med en skrå og ujevn kant.
        const k = [0, 1, 2, 3].map((q) => TILE * (0.15 + 0.7 * roll(seed + q * 1.7)));
        for (let q = 0; q < 3; q++) put(tiles, s, [[s + (TILE * q) / 3, 0, base], [s + (TILE * (q + 1)) / 3, 0, base], [s + (TILE * (q + 1)) / 3, k[q + 1], base], [s + (TILE * q) / 3, k[q], base]]);
      }
      if (roll(seed + 0.65) < 0.7) rod(s, [s, 0, base - 0.004], [s, TILE * (0.7 + 0.8 * roll(seed + 0.75)), base - 0.004 - (roll(seed + 0.85) < 0.3 ? 0.18 : 0)], 0.012);
    }
  }
  return { tiles: rebuilt(geometry, tiles, () => false), bars };
}
