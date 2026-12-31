// Slik veiene oppe i trærne ser ut: dekkene, lianene, soppene og kjempetreet med planken. Hvor alt står, er i villferd.js.
import * as THREE from 'three';
import { trunk } from './dagslys.js';
import { leaf } from './tretopp.js';
import { Mushrooms, bush, planks, pole } from './villbygg.js';
import { GIANTS, PIECES, TREES, ground, roll, towerRoots } from './villmark.js';
import { log as swingLog } from './svingbygg.js';
import { Terrain } from './terreng.js';
import { CAPS, PLANK, STANDS, TOWER, VINES } from './villferd.js';
import { HIGHWAYS, SKIDS, WAYS } from './svingkart.js';

const REACHES = 3.4; // lenger unna enn dette holder ikke treet dekket
const BARK = [0.92, 0.87, 0.78];
const DARK = [0.45, 0.36, 0.28];
const V = (...a) => new THREE.Vector3(...a);

// Treet som er nærmest, av dem man kan feste noe i.
export const nearest = (x, z) => [...TREES.filter((t) => !t.ring), ...GIANTS.map(([gx, gz, , r]) => ({ x: gx, z: gz, r })), TOWER].reduce((a, t) => (Math.hypot(t.x - x, t.z - z) - t.r < Math.hypot(a.x - x, a.z - z) - a.r ? t : a));

function tower(of) {
  const { x, z, r, low, high, top } = TOWER;
  const [bark, green, wood] = [of('bark', x, z), of('leaf', x, z), of('wood', x, z)];
  const base = ground.at(x, z);
  trunk(bark, x, z, r, base - 0.5, top, 77, { sides: 14 });
  for (const [a, b, thick] of towerRoots()) bark.rod(a, b, thick, BARK, 5);
  // Greiner på vei oppover, og kronen over utkikken. Mot vannet er det åpent.
  for (let k = 0; k < 11; k++) {
    const a = 0.25 + (k * 2.4) % 2.65;           // bare på landsiden
    const y = k < 5 ? 9 + k * 2.3 : high + 4.6 + 2.6 * roll(k);
    const far = k < 5 ? 2.4 + 2.2 * roll(k * 3) : 1.5; // høyere oppe går trappa rundt stammen, og der er kronen liten så du ser den. Resten av løvet er i toppbygg.js
    const to = [x + Math.cos(a) * far, y, z + Math.sin(a) * far];
    if (k < 5 && Math.hypot(to[0] - 58.9, to[2] - 60.9) < 2.4) continue; // lianen skal ha plass
    bark.rod([x, y - 1.8, z], to, 0.2, BARK, 6);
    bush(green, to, k < 5 ? 2 : 1.1, k < 5 ? 6 : 8, k * 17 + 4100, 0.95);
  }
  for (const s of [-1, 1]) bush(green, [x + s * 1.4, high + 6.2, z - 0.8], 1.1, 7, 4400 + s, 1);
  bush(green, [x, top + 0.6, z], 1.7, 9, 4470, 1);
  // Stag under dekkene, og bjelken planken hviler på.
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bark.rod([x + a * r * 0.5, high - 3.6, z + b * r * 0.5], [x + a * 3.6, high - 0.2, z + b * 3.6 + 0.5], 0.17, BARK, 5);
  for (const a of [-1, 1]) bark.rod([x + a * 0.7, low - 2.4, z + r * 0.6], [57.6 + a * 2.6, low - 0.2, 61.6], 0.15, BARK, 5);
  bark.rod([x, high - 0.3, 53.6], [x, high - 0.28, PLANK.z0 + 0.3], 0.16, BARK, 6);
  bark.rod([x, high - 4.6, z - r * 0.7], [x, high - 0.35, 49.4], 0.15, BARK, 5);
  // Rekkverk på sidene. Foran planken og ved luka er det åpent.
  const fence = (list) => list.forEach(([px, pz], i) => {
    wood.rod([px, high - 0.2, pz], [px, high + 0.95, pz], 0.06, [0.95, 0.8, 0.6], 7);
    if (i) for (const y of [0.45, 0.85]) wood.rod([list[i - 1][0], high + y, list[i - 1][1]], [px, high + y - 0.03, pz], 0.022, [1.2, 1, 0.7], 5);
  });
  fence([[54.6, 53.1], [52.1, 53.1], [52.1, 57.5], [52.1, 61.9], [57.8, 61.9]]);
  fence([[59.9, 56.6], [60.8, 59.9], [60.8, 61.9]]); // og mot rutsjebanen og løftelianen, se lekekart.js
  // Røde vimpler ytterst, så du ser planken nedenfra.
  for (const s of [-1, 1]) wood.box([x + s * 0.72, high + 0.06, PLANK.z0 + 0.35], [0.12, 0.05, 0.6], { tint: [2.2, 0.5, 0.35] });
}

// En vei høyt oppe: en tykk liane fra tre til tre, som de andre henger i. Greinene midtveis henger i den.
function highway(of, way, n) {
  const legs = HIGHWAYS[n];
  const [first, last] = [way[0], way.at(-1)];
  const post = ([x, z], y) => { const t = nearest(x, z); return V(t.x, y + 0.9, t.z); };
  const points = [post(first, legs[0][0].y), ...legs.flat().map((s) => V(s.x, s.y + 0.12, s.z)), post(last.slice(3), legs.at(-1).at(-1).y)];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const [bark, green] = [of('bark', a.x, a.z), of('leaf', a.x, a.z)];
    let was = a;
    for (let k = 1; k <= 3; k++) {
      const t = k / 3;
      const now = a.clone().lerp(b, t).add(V(0, (k < 3 ? 0.32 : 0) + 0.1 * roll(n * 7 + i * 3 + k), 0));
      bark.rod(was.toArray(), now.toArray(), 0.13, BARK, 5);
      leaf(green, 'vine', [now.x, now.y, now.z], [0.05, -1, 0.03], 0.9 + 0.9 * roll(n + i * 5 + k), [0.8, 0.95, 0.5], k + i);
      was = now;
    }
    if (i < points.length - 1) bush(green, [b.x, b.y + 0.25, b.z], 0.9, 5, n * 70 + i * 17 + 6100, 1);
  }
  if (way.length < 2) return;
  const p = SKIDS[WAYS.filter((w) => w.length > 1).indexOf(way)];
  const [x, z] = [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2];
  const [bark, green] = [of('bark', x, z), of('leaf', x, z)];
  swingLog(bark, green, p, n);
  const top = Math.min(legs[0].at(-1).y, legs[1][0].y);
  for (const [ex, ez] of [[way[0][3], way[0][4]], [way[1][0], way[1][1]]]) {
    const [hx, hz] = [x + (ex - x) * 0.75, z + (ez - z) * 0.75];
const [ox, oz] = p.along === 'z' ? [1, 0] : [0, 1];
    const [tx, tz] = [x + (ex - x) * 0.6, z + (ez - z) * 0.6];
    // Tauene går opp på hver sin side, så det er åpent mellom dem der man svinger seg inn.
    for (const s of [-1, 1]) bark.rod([hx + ox * s * 0.74, p.h0 - 0.5, hz + oz * s * 0.74], [tx + ox * s * 0.95, top + 0.35, tz + oz * s * 0.95], 0.055, BARK, 4);
    bark.rod([tx - ox * 1.2, top + 0.35, tz - oz * 1.2], [tx + ox * 1.2, top + 0.35, tz + oz * 1.2], 0.09, BARK, 5);
  }
}

// chunks er haugene resten av jungelen tegnes i, så dette ikke koster noen flere tegnekall.
export function buildFerd(chunks) {
  const of = (kind, x, z) => chunks.of(kind, x, z);
  tower(of);
  WAYS.forEach((way, n) => highway(of, way, n));
  for (const [n, p] of STANDS.entries()) {
    if (p.toy) continue; // tegnes i lekebygg.js
    const [cx, cz] = [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2];
    const [wood, bark, green] = [of('wood', cx, cz), of('bark', cx, cz), of('leaf', cx, cz)];
    planks(wood, p, n * 9 + 610, { tone: 1.08, board: 0.55 });
    if (p.kind === 'bro' || p.plank) continue;
    const h = p.h0;
    for (const z of [p.z0 + 0.1, p.z1 - 0.1]) wood.box([cx, h - 0.22, z], [p.x1 - p.x0, 0.24, 0.2], { tint: DARK });
    for (const x of [p.x0 + 0.1, p.x1 - 0.1]) wood.box([x, h - 0.22, cz], [0.2, 0.24, p.z1 - p.z0], { tint: DARK });
    const near = p.nest && nearest(cx, cz);
    // Er treet det hang i, borte, står dekket på stolper. Ellers går støttene fra treet tvers over stien.
    if (p.poles || (near && Math.hypot(near.x - cx, near.z - cz) > REACHES)) for (const x of [p.x0 + 0.3, p.x1 - 0.3]) for (const z of [p.z0 + 0.3, p.z1 - 0.3]) pole(bark, [x, ground.at(x, z) - 0.3, z], [x, h - 0.2, z], 0.16, BARK, 7);
    else if (p.nest) {
      for (const x of [p.x0 + 0.3, p.x1 - 0.3]) for (const z of [p.z0 + 0.3, p.z1 - 0.3]) bark.rod([near.x, Math.max(h - 2.4, ground.at(near.x, near.z) + 0.2), near.z], [x, h - 0.25, z], 0.1, BARK, 5);
    }
    for (let k = 0; k < 4; k++) { const a = k * 1.571 + n; bush(green, [cx + Math.cos(a) * (p.x1 - p.x0) * 0.46, h - 0.7 - 0.4 * roll(n + k), cz + Math.sin(a) * (p.z1 - p.z0) * 0.46], 0.8, 4, n * 90 + k * 7 + 5000, 0.85); }
  }
  for (const [n, s] of VINES.entries()) {
    if (s.toy) continue;
    const [bark, green] = [of('bark', s.x, s.z), of('leaf', s.x, s.z)];
    if (s.lift) { // greina over luka, og et løvkledd hjul lianen går over
      const [x, y, z] = s.rail;
      bark.rod([TOWER.x, y - 0.6, TOWER.z], [x + 0.3, y + 0.35, z + 0.4], 0.22, BARK, 6);
      bush(green, [x + 0.2, y + 0.9, z], 1.3, 6, 5400, 1);
      for (let i = 0; i < 6; i++) leaf(green, 'vine', [x, s.y + 1 + i * 3, z + 0.4], [0.03, -1, 0.02], 1.6, [0.8, 0.95, 0.5], i);
      continue;
    }
    if (s.rail) {
      const way = V(...s.rail).sub(V(s.x, s.y, s.z)).normalize();
      const [a, b] = [V(s.x, s.y + 0.25, s.z).addScaledVector(way, -2), V(...s.rail).addScaledVector(way, s.over).add(V(0, 0.2, 0))];
      bark.rod(a.toArray(), b.toArray(), 0.03, [1.3, 1.1, 0.75], 6);
      for (const p of [a, b]) {
        const low = Math.max(ground.at(p.x, p.z), ...PIECES.filter((q) => p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1).map((q) => Terrain.heightOf(q, p.x, p.z)));
        pole(bark, [p.x, low - 0.3, p.z], [p.x, p.y + 0.25, p.z], 0.13, BARK, 6);
      }
      continue;
    }
    const t = s.root ? { x: s.root[0], z: s.root[2] } : nearest(s.x, s.z);
    const out = V(s.x - t.x, 0, s.z - t.z).normalize();
    const [from, to] = [[t.x, s.root?.[1] ?? s.y - 0.7, t.z], [s.x + out.x * 1.2, s.y + 0.25, s.z + out.z * 1.2]];
    bark.rod(from, to, 0.2, BARK, 6);
    for (let i = 0; i < 3; i++) { const k = 0.5 + 0.25 * i; bush(green, [from[0] + (to[0] - from[0]) * k, s.y + 0.8 + 0.4 * roll(i + n), from[2] + (to[2] - from[2]) * k], 1.5, 6, n * 60 + i * 19 + 5600); }
  }
  return new Mushrooms(CAPS.map(([x, z, r, top]) => [x, z, r, top - ground.at(x, z)]), 0, new THREE.Sphere(new THREE.Vector3(78, 4, 86), 58), 18);
}
