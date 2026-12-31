// Formene i ruinbyen: hus med tykke vegger og bruddkanter, dekker med armeringsjern, slitte søyler, bilvrak og betongklumper.
import * as THREE from 'three';

export const CLIMB = 3; // så mange etasjer opp kan man klatre i ruinene
export const roll = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const times = (c, k) => c.map((v) => v * k);

// En ujevn bølge, til bruddkanter.
const wave = (x, seed) => { const i = Math.floor(x); return mix(roll(i + seed), roll(i + 1 + seed), smooth(0, 1, x - i)); };

// En plan form med hull. shape og holes er punkter [u, v], og spot(u, v, dybde) gir stedet i verden.
function sheet(pile, shape, holes, spot, { tint = [1, 1, 1], scale = 0.3, depth = 0, flip = false } = {}) {
  const points = [shape, ...holes].map((ring) => ring.map(([u, v]) => new THREE.Vector2(u, v)));
  if (THREE.ShapeUtils.isClockWise(points[0])) points[0].reverse();
  for (const hole of points.slice(1)) if (!THREE.ShapeUtils.isClockWise(hole)) hole.reverse();
  const faces = THREE.ShapeUtils.triangulateShape(points[0], points.slice(1));
  const all = points.flat();
  const [o, a, b] = faces[0].map((i) => new THREE.Vector3(...spot(all[i].x, all[i].y, depth)));
  const n = a.sub(o).cross(b.sub(o)).normalize().multiplyScalar(flip ? -1 : 1);
  const k = pile.position.length / 3;
  for (const { x: u, y: v } of all) {
    pile.position.push(...spot(u, v, depth));
    pile.normal.push(n.x, n.y, n.z);
    pile.uv.push(u * scale, v * scale);
    pile.tint.push(...(typeof tint === 'function' ? tint(u, v) : tint));
  }
  for (const [p, q, r] of faces) pile.index.push(k + p, k + (flip ? r : q), k + (flip ? q : r));
}

// Kanten rundt en form: båndet mellom to dybder.
function rim(pile, ring, spot, from, to, tint, keep = () => true, scale = 0.55) {
  for (let i = 0; i < ring.length; i++) {
    const [p, q] = [ring[i], ring[(i + 1) % ring.length]];
    if (!keep(p, q)) continue;
    pile.quad(spot(...p, from), spot(...p, to), spot(...q, to), spot(...q, from), tint, null, scale);
  }
}

// Armeringsjern som stikker ut av et brudd og henger litt.
export function rebar(iron, at, way, long, seed, sag = 0.5, joints = 2) {
  const tint = [0.75, 0.55, 0.45];
  let last = at;
  for (let i = 1; i <= joints; i++) {
    const t = (i / joints) * long;
    const next = [at[0] + way[0] * t + (roll(seed + i) - 0.5) * 0.35 * t, at[1] + way[1] * t - sag * t * t * 0.6 + (roll(seed + i * 3) - 0.5) * 0.2 * t, at[2] + way[2] * t + (roll(seed + i * 5) - 0.5) * 0.35 * t];
    iron.rod(last, next, 0.014, tint, 3);
    last = next;
  }
}

// Et dekke av betong over x0 til x1 og z0 til z1. broken er sidene som er brukket: vest, øst, nord, sør.
export function slab({ top, edge, iron }, [x0, x1, z0, z1], height, thick, seed, { broken = [1, 1, 1, 1], tint = [1, 1, 1], under = true, bars = 2, scale = 0.3, rough = 0.32, lid = true, step = 0.7, joints = 2 } = {}) {
  const ring = [];
  const cuts = [];
  const outs = [];
  const side = (ax, az, bx, bz, ox, oz, cut) => {
    const long = Math.hypot(bx - ax, bz - az);
    const n = cut ? Math.max(2, Math.round(long / step)) : 1;
    for (let i = 0; i < n; i++) {
      const t = i ? (i + (roll(seed + i * 7 + ox * 3 + oz * 5) - 0.5) * 0.7) / n : 0;
      const d = cut ? rough * (roll(seed + i * 3.1 + ox * 11 + oz * 17 + (i ? 0 : ax + bz)) - 0.62) : 0;
      const [x, z] = [mix(ax, bx, t) + ox * d, mix(az, bz, t) + oz * d];
      ring.push([x, -z]);
      cuts.push(cut);
      if (cut && i) outs.push([x, z, ox, oz]);
    }
  };
  side(x0, z1, x1, z1, 0, 1, broken[3]);
  side(x1, z1, x1, z0, 1, 0, broken[1]);
  side(x1, z0, x0, z0, 0, -1, broken[2]);
  side(x0, z0, x0, z1, -1, 0, broken[0]);
  const spot = (u, v, d) => [u, height(u, -v) + d, -v];
  if (lid) sheet(top, ring, [], spot, { tint, scale, depth: 0.01 });
  if (under) sheet(edge, ring, [], spot, { tint: times(tint, 0.8), depth: -thick, flip: true });
  // Bruddet er skrått, så dekket ser tynnere ut nederst.
  if (broken.some(Boolean)) rim(edge, ring, spot, 0.01, -thick, times(tint, 0.9), (p) => cuts[ring.indexOf(p)]);
  if (bars) outs.forEach(([x, z, ox, oz], i) => { if (roll(seed + i * 9.7) < bars / 4) rebar(iron, [x - ox * 0.05, height(x, z) - thick * 0.5, z - oz * 0.05], [ox, 0, oz], 0.3 + 0.6 * roll(seed + i), seed + i, 0.5, joints); });
}

// En søyle med skårede hjørner og avskallet betong. broken gir en ujevn topp med jern i.
export function column({ wall, iron }, x, z, low, high, r, seed, { tint = [1, 1, 1], broken = false, parts = 3, sides = 8, bars = 4 } = {}) {
  const rows = [];
  for (let i = 0; i <= parts; i++) {
    const t = i / parts;
    const y = mix(low, high, i && i < parts ? t + (roll(seed + i) - 0.5) * 0.22 : t);
    rows.push(Array.from({ length: sides }, (_, k) => {
      const a = (k + 0.5) * Math.PI * 2 / sides;
      const bite = i && i < parts && roll(seed + i * 5 + k) > 0.72 ? 0.8 : 1;
      const size = r * 1.12 * bite * (1 + 0.05 * (roll(seed + i * 11 + k * 3) - 0.5)) * (i === 0 ? 1.06 : 1);
      // Firkantet, med hjørnene slått av.
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const corner = 1 / Math.max(Math.abs(c), Math.abs(s));
      return [x + c * size * corner * 0.88, y + (broken && i === parts ? (roll(seed + k) - 0.7) * r * 2.2 : 0), z + s * size * corner * 0.88];
    }));
  }
  for (let i = 0; i < parts; i++) for (let k = 0; k < sides; k++) {
    const [a, b, c, d] = [rows[i][k], rows[i][(k + 1) % sides], rows[i + 1][(k + 1) % sides], rows[i + 1][k]];
    const w = r * 1.9 / sides;
    wall.quad(b, a, d, c, tint, [[(k + 1) * w, b[1] * 0.3], [k * w, a[1] * 0.3], [k * w, d[1] * 0.3], [(k + 1) * w, c[1] * 0.3]]);
  }
  if (!broken) return;
  const cap = rows[parts];
  for (let k = 1; k < sides - 1; k += 2) wall.quad(cap[0], cap[(k + 2) % sides], cap[k + 1], cap[k], times(tint, 0.9), null, 0.6);
  for (let k = 0; k < bars; k++) rebar(iron, [x + (k & 1 ? 1 : -1) * r * 0.55, high - r, z + (k & 2 ? 1 : -1) * r * 0.55], [(roll(seed + k) - 0.5) * 0.7, 1, (roll(seed + k * 3) - 0.5) * 0.7], r + 0.5 + 0.7 * roll(seed + k * 7), seed + k, 0.25, 1);
}

const FOOT = 0.6; // meter ned i bakken

// Et utbombet hus. Veggene er tykke, vinduene har dype karmer, og toppen er revet av skrått.
// Med solid får du bare vite hva som er i veien, så det du støter mot og klatrer på, er det samme som du ser: walls er [ax, az, bx, bz, lo, hi], der hver bit
// av veggen er tett fra lo til hi, floors er etasjene, og posts er søylene. Taket over den øverste etasjen du kommer til er med, og veggene over det. Høyere regnes det ikke.
export function ruin(piles, x0, z0, x1, z1, floors, seed, { high = 3.3, low = 0, worn = 1, open = [], firm = false } = {}, solid = null) {
  const { wall, concrete, edge, iron, inside } = piles;
  const nx = Math.max(1, Math.round((x1 - x0) / 4));
  const nz = Math.max(1, Math.round((z1 - z0) / 4));
  const [dx, dz] = [(x1 - x0) / nx, (z1 - z0) / nz];
  const [cx, cz] = [roll(seed) * nx, roll(seed + 1) * nz];
  // Hvor mange etasjer som står igjen ved hver søyle. Ett hjørne har rast.
  const tall = (i, j) => floors - worn * (3.4 * floors / 7) * Math.max(0, 1.25 - Math.hypot(i - cx, j - cz) / (0.55 * Math.max(nx, nz) + 0.8)) - 1.3 * roll(seed + i * 7.1 + j * 13.7);
  const at = (i, j) => [x0 + i * dx, z0 + j * dz];
  const hue = 0.86 + 0.28 * roll(seed + 40);
  const shade = (y) => { const s = hue * (0.86 + 0.14 * smooth(-1, 7, y) - 0.1 * roll(seed + Math.round(y))); return [s, s * 0.985, s * 0.96]; };

  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const top = Math.max(0.5, tall(i, j)) * high + low + 0.35;
    if ((i && i < nx && j && j < nz) && top > low + 2 * high) continue; // søylene inne i huset ses nesten ikke
    const [x, z] = at(i, j);
    if (solid) { solid.posts.push({ x, z, r: 0.27, top, low: low || undefined }); continue; }
    column({ wall: concrete, iron }, x, z, low || -FOOT, top, 0.27, seed + i * 3 + j * 17, { tint: shade(3), broken: true, parts: top > 9 ? 1 : 2, sides: 4, bars: top < 8 ? 3 : top < 16 ? 1 : 0 });
  }
  const stands = (i, j, f) => i >= 0 && j >= 0 && i < nx && j < nz && Math.min(tall(i, j), tall(i + 1, j), tall(i, j + 1), tall(i + 1, j + 1)) >= f - 0.6
    && !(i > 0 && j > 0 && i < nx - 1 && j < nz - 1 && f < floors && roll(seed + f + i * 3 + j) > 0.35);
  for (let f = 1; f <= (solid ? Math.min(floors, CLIMB + 1) : floors); f++) {
    const y = low + f * high;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (!stands(i, j, f)) continue;
      const [x, z] = at(i, j);
      const gone = [!stands(i - 1, j, f), !stands(i + 1, j, f), !stands(i, j - 1, f), !stands(i, j + 1, f)];
      // De ytterste ligger så vidt utenfor veggen, som et bånd mellom etasjene.
      const box = [x - (i ? 0 : 0.3), x + dx + (i < nx - 1 ? 0 : 0.3), z - (j ? 0 : 0.3), z + dz + (j < nz - 1 ? 0 : 0.3)];
      const loose = gone.filter(Boolean).length > 1 && roll(seed + f * 3 + i + j * 5) > 0.45;
      const [tx, tz] = loose ? [(roll(seed + f + i) - 0.5) * 0.34, (roll(seed + f + j) - 0.5) * 0.34] : [0, 0];
      const height = (a, b) => y + (a - x - dx / 2) * tx + (b - z - dz / 2) * tz;
      if (solid) { solid.floors.push({ x0: box[0], x1: box[1], z0: box[2], z1: box[3], at: height }); continue; }
      slab({ top: concrete, edge: concrete, iron }, box, height, 0.28, seed + f * 13 + i * 5 + j * 7,
        { broken: gone, tint: shade(y), bars: f < 3 ? 1.3 : f < 5 ? 0.7 : 0, rough: 0.9, lid: y < 7.5 || f <= CLIMB || f === floors, step: f < 3 ? 1.1 : 2, joints: f < 2 ? 2 : 1 });
    }
  }

  const facade = (ax, az, bx, bz, f, k, i0, j0, i1, j1) => {
    const [h0, h1] = [tall(i0, j0), tall(i1, j1)];
    if (Math.max(h0, h1) < f + 0.1) return;
    if (f === 0 && open.some(([ox, oz]) => Math.hypot((ax + bx) / 2 - ox, (az + bz) / 2 - oz) < 3)) return;
    const kind = roll(seed + k * 3.7 + f * 17.3);
    if (kind > 0.93 && !firm) return;
    const long = Math.hypot(bx - ax, bz - az);
    const [ux, uz] = [(bx - ax) / long, (bz - az) / long];
    // d er hvor langt inn i veggen. Utsiden er 0.
    const spot = (u, v, d) => [ax + ux * u + uz * d, v, az + uz * u - ux * d];
    const [y0, y1] = [low + f * high, low + (f + 1) * high - 0.28];
    const tint = shade(y0).map((c, n) => c * (0.9 + 0.2 * roll(seed + k + f * 5)) * [1, 0.99, 0.97][n]);
    // Høyden på det som står igjen, bortover veggen.
    const edgeAt = (u) => low + high * mix(h0, h1, u / long) + 0.9 * (wave(u * 0.8 + k * 5, seed) - 0.5) + 0.7 * (wave(u * 2.6 + k * 9, seed + 7) - 0.5);
    // Nede på gata går veggen et stykke ned i bakken, ellers ser du under den der bakken er lav.
    const planted = f || low ? spot : (u, v, d) => spot(u, v < y0 + 0.01 ? v - FOOT : v, d);
    const sill = y0 + 0.85;
    const lintel = Math.min(y1 - 0.3, y0 + 2.35);
    const wide = kind > 0.62 ? [[long * 0.5 - 0.95, long * 0.5 + 0.95]] : [[long * 0.24 - 0.55, long * 0.24 + 0.55], [long * 0.76 - 0.55, long * 0.76 + 0.55]];
    const shot = kind > 0.8 && !firm; // et stort hull etter en granat
    const door = shot && f === 0 && !low; // nede på gata går det helt ned, så du kan gå inn
    const steps = f < 4 ? 9 : 7;
    const tops = [];
    let whole = true;
    for (let i = 0; i <= steps; i++) {
      const u = (i / steps) * long;
      let v = edgeAt(u);
      // Der bruddet går gjennom et vindu, er det borte helt ned til karmen.
      if (v < lintel + 0.25 && wide.some(([a, b]) => u > a && u < b)) v = Math.min(v, sill + 0.15 * roll(seed + i));
      if (v < y1) whole = false;
      tops.push([u, Math.min(y1, Math.max(y0 + 0.12, v))]);
    }
    const line = [...tops];
    const ring = whole ? [[0, y0], [long, y0], [long, y1], [0, y1]] : [[0, y0], [long, y0], ...tops.reverse()];
    // Hullet du kan gå gjennom.
    const [d0, d1] = [long * (0.24 + 0.1 * roll(k)), long * (0.7 + 0.08 * roll(k + 3))];
    if (door && whole) ring.splice(1, 0, [d0, y0], [d0 - 0.12, y0 + 0.7], [d0 + 0.18, y0 + 1.5], [mix(d0, d1, 0.4), y0 + 2.25], [mix(d0, d1, 0.7), y0 + 2.05], [d1 + 0.1, y0 + 1.3], [d1, y0]);
    if (solid) {
      // Hullene i veggen: vinduene, og det granaten tok.
      const gaps = shot ? (whole && !door ? [[long * (0.35 + 0.3 * roll(k)) - 0.72, long * (0.35 + 0.3 * roll(k)) + 0.72, y0 + 0.76, y0 + 2.2]] : [])
        : wide.filter(([p, q]) => whole || Math.min(edgeAt(p), edgeAt(q), edgeAt((p + q) / 2)) >= lintel + 0.3).map(([p, q]) => [p - 0.15, q + 0.15, sill, lintel]); // litt bredere enn karmen, ellers må du treffe på noen centimeter for å komme inn
      // Karmen er et sted å sette foten, så du kommer inn av vinduet uten å falle ned igjen. ledge er ikke noe tak for den som står under.
      for (const [p, q, y] of gaps) {
        const [from, to] = [spot(p, 0, 0.15), spot(q, 0, 0.15)], out = 0.46;
        solid.floors.push({ x0: Math.min(from[0], to[0]) - Math.abs(uz) * out, x1: Math.max(from[0], to[0]) + Math.abs(uz) * out, z0: Math.min(from[2], to[2]) - Math.abs(ux) * out, z1: Math.max(from[2], to[2]) + Math.abs(ux) * out, at: () => y, ledge: true });
      }
      const cuts = [...new Set([...Array.from({ length: 13 }, (_, i) => (i / 12) * long), ...gaps.flatMap(([p, q]) => [p, q]), ...(door && whole ? [d0, d1] : [])])].sort((p, q) => p - q);
      let last = null;
      for (let i = 1; i < cuts.length; i++) {
        const [p, q] = [cuts[i - 1], cuts[i]];
        const u = (p + q) / 2;
        if (q - p < 0.02 || (door && whole && u > d0 && u < d1)) { last = null; continue; }
        const n = Math.min(steps - 1, Math.floor((u / long) * steps));
        const top = whole ? y1 : Math.round(mix(line[n][1], line[n + 1][1], (u / long) * steps - n) * 10) / 10;
        const hole = gaps.find(([a, b]) => u > a && u < b);
        const parts = hole ? [[y0, Math.min(top, hole[2])], [hole[3], top]] : [[y0, top]];
        const name = parts.flat().join();
        const [from, to] = [spot(p, 0, 0.15), spot(q, 0, 0.15)];
        if (last?.name === name) { for (const w of last.walls) [w[2], w[3]] = [to[0], to[2]]; continue; }
        last = { name, walls: parts.filter(([a, b]) => b > a + 0.1).map(([a, b]) => [from[0], from[2], to[0], to[2], a, b]) };
        solid.walls.push(...last.walls);
      }
      return;
    }
    const holes = [];
    if (door && whole) {
      rim(edge, ring.slice(1, 8), planted, 0, 0.3, tint, (p) => p !== ring[7]);
    } else if (shot && whole) {
      const [u, v, r] = [long * (0.35 + 0.3 * roll(k)), y0 + 1.45, 0.95 + 0.3 * roll(k + f)];
      holes.push(Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * Math.PI * 2; const s = r * (0.72 + 0.5 * roll(seed + k + i * 3)); return [u + Math.cos(a) * s * 1.15, Math.min(y1 - 0.12, Math.max(y0 + 0.12, v + Math.sin(a) * s))]; }));
    } else for (const [n, [a, b]] of wide.entries()) {
      if (!whole && Math.min(edgeAt(a), edgeAt(b), edgeAt((a + b) / 2)) < lintel + 0.3) continue;
      const chip = roll(seed + k * 7 + f * 3 + n);
      const hole = [[a, sill], [b, sill], [b, lintel], [a, lintel]];
      // Noen har mistet et hjørne.
      if (chip > 0.6) hole.splice(3, 1, [mix(a, b, 0.5), lintel + 0.05], [mix(a, b, 0.32), lintel + 0.24 * chip], [a - 0.12 * chip, lintel + 0.1], [a - 0.2 * chip, lintel - 0.35], [a, lintel - 0.6]);
      else if (chip > 0.35) hole.splice(1, 1, [mix(a, b, 0.4), sill - 0.1], [mix(a, b, 0.7), sill - 0.45 * chip], [b + 0.05, sill - 0.3 * chip], [b, sill + 0.3]);
      holes.push(hole);
      // Høyt oppe er huset tomt inni. Der får hullet et rom som bare ses.
      if (f > CLIMB && inside) inside.push({ at: new THREE.Vector3(...spot((a + b) / 2, (sill + lintel) / 2, 0.24)), across: [ux, uz], wide: b - a, high: lintel - sill,
        room: long / wide.length, floor: (sill + lintel) / 2 - y0, roof: y1 - (sill + lintel) / 2, seed: roll(seed + k * 11 + f * 5 + n) * 50 });
    }
    // Mørkere rett under vinduene og nederst, der vannet har rent.
    sheet(wall, ring, holes, planted, { tint, depth: 0 });
    const deep = 0.3;
    if (f < 3) for (const hole of holes) rim(shot ? edge : concrete, THREE.ShapeUtils.isClockWise(hole.map(([u, v]) => new THREE.Vector2(u, v))) ? hole : [...hole].reverse(), spot, 0, deep, times(tint, 0.85));
    if (!whole) rim(edge, ring, spot, 0, deep, tint, (p, q) => Math.min(p[1], q[1]) > y0 + 0.05 && Math.abs(p[0] - q[0]) > 0.01 && Math.min(p[1], q[1]) < y1 - 0.01);
    if (!whole && f < 5) for (let i = 1; i < steps; i += 2) if (roll(seed + k + i * 13) > 0.45 && tops[i][1] < y1 - 0.2) rebar(iron, spot(tops[i][0], tops[i][1] - 0.05, 0.15), [ux * (roll(i + k) - 0.5), 1, uz * (roll(i + k) - 0.5)], 0.35 + 0.6 * roll(k + i), seed + i + k, 0.3, 1);
  };
  // Veggene går slik at utsiden vender ut.
  let k = 0;
  for (let f = 0; f < (solid ? Math.min(floors, CLIMB + 2) : floors); f++) {
    for (let i = 0; i < nx; i++) {
      const [ax] = at(i, 0);
      facade(ax + dx, z0 - 0.2, ax, z0 - 0.2, f, k++, i + 1, 0, i, 0);
      facade(ax, z1 + 0.2, ax + dx, z1 + 0.2, f, k++, i, nz, i + 1, nz);
    }
    for (let j = 0; j < nz; j++) {
      const [, az] = at(0, j);
      facade(x0 - 0.2, az, x0 - 0.2, az + dz, f, k++, 0, j, 0, j + 1);
      facade(x1 + 0.2, az + dz, x1 + 0.2, az, f, k++, nx, j + 1, nx, j);
    }
    // En skillevegg midt i huset, så man ikke ser rett gjennom.
    if (nx > 1 && nz > 1 && !open.length) {
      const m = Math.round(nx / 2);
      for (let j = 0; j < nz; j++) {
        if (Math.min(tall(m, j), tall(m, j + 1)) < f + 0.9 || roll(seed + f * 3 + j * 7) > 0.8) continue;
        const [x, z] = at(m, j);
        const y = low + f * high;
        if (solid) { solid.walls.push([x, z, x, z + dz, y, y + high - 0.28]); continue; }
        const c = times(shade(y), 0.8);
        wall.quad([x, y, z], [x, y, z + dz], [x, y + high - 0.28, z + dz], [x, y + high - 0.28, z], c, null, 0.3);
      }
    }
  }
}

// Grus og murstein som har samlet seg inntil en vegg. Veggen går fra a til b med utsiden til høyre sett fra lufta.
export function drift(pile, ax, az, bx, bz, ground, seed, wide = 1.5, high = 0.7) {
  const long = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / long, (bz - az) / long];
  const n = Math.max(2, Math.round(long / 1.5));
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * long;
    const much = wave(u * 0.45, seed) * smooth(0, 1.5, Math.min(u, long - u) + 0.5);
    rows.push([0, 0.45, 1].map((t, k) => {
      const out = wide * t * (0.55 + 0.6 * much) - 0.1;
      const [x, z] = [ax + ux * u - uz * out + ux * 0.4 * (roll(seed + i * 3 + k) - 0.5), az + uz * u + ux * out + uz * 0.4 * (roll(seed + i * 3 + k) - 0.5)];
      const y = k === 2 ? ground(x, z) - 0.06 : ground(x, z) + high * (0.25 + much) * (1 - t) ** 1.3 * (0.75 + 0.5 * roll(seed + i * 7 + k * 3));
      return [x, y, z];
    }));
  }
  hill(pile, rows, 0.42);
}

// Et rutenett av punkter med myke overganger mellom flatene.
export function hill(pile, rows, scale = 0.3, tint = [1, 1, 1], uvs = null) {
  const [n, m] = [rows.length, rows[0].length];
  const k = pile.position.length / 3;
  const v = (i, j) => rows[Math.min(n - 1, Math.max(0, i))][Math.min(m - 1, Math.max(0, j))];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const [a, b, c, d] = [v(i - 1, j), v(i + 1, j), v(i, j - 1), v(i, j + 1)];
    const p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const q = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    const s = [q[1] * p[2] - q[2] * p[1], q[2] * p[0] - q[0] * p[2], q[0] * p[1] - q[1] * p[0]];
    const l = Math.hypot(...s) || 1;
    pile.position.push(...rows[i][j]);
    pile.normal.push(s[0] / l, s[1] / l, s[2] / l);
    pile.uv.push(...(uvs ? uvs(i, j, rows[i][j]) : [rows[i][j][0] * scale, rows[i][j][2] * scale]));
    pile.tint.push(...(typeof tint === 'function' ? tint(i, j) : tint));
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) {
    const [a, b, c, d] = [k + i * m + j, k + i * m + j + 1, k + (i + 1) * m + j + 1, k + (i + 1) * m + j];
    pile.index.push(a, b, c, a, c, d);
  }
}

// En klump betong, hugget til av skrå snitt. detail -1 og 0 er til småstein, og 2 er til de store.
export function lump(seed, detail = 0, flat = 1) {
  const g = detail < 0 ? new THREE.OctahedronGeometry(1) : new THREE.IcosahedronGeometry(1, detail);
  const cuts = Array.from({ length: detail > 0 ? 9 : 5 }, (_, i) => {
    const [a, h] = [roll(seed + i * 3) * Math.PI * 2, roll(seed + i * 5) * 2 - 1];
    const r = Math.sqrt(1 - h * h);
    return [Math.cos(a) * r, h, Math.sin(a) * r, 0.5 + 0.35 * roll(seed + i * 7)];
  });
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let far = 1;
    for (const [x, y, z, d] of cuts) { const t = v.x * x + v.y * y + v.z * z; if (t > 0) far = Math.min(far, d / t); }
    const bump = detail > 0 ? 1 + 0.07 * (roll(Math.round(v.x * 50) + Math.round(v.y * 50) * 7.3 + Math.round(v.z * 50) * 3.1 + seed) - 0.5) : 1;
    v.multiplyScalar(far * bump);
    p.setXYZ(i, v.x, v.y * flat, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// Et utbrent bilvrak. Karosseriet er trukket over noen tverrsnitt, så det får runde kanter.
export function car(paint, dark, matrix, seed) {
  // langs bilen: x, halv bredde, bunn, skulder, midt på panseret
  const body = [[-2.12, 0.62, 0.42, 0.62, 0.64], [-2.05, 0.76, 0.3, 0.76, 0.8], [-1.5, 0.83, 0.28, 0.84, 0.9], [-0.95, 0.85, 0.24, 0.86, 0.92], [0, 0.86, 0.22, 0.86, 0.9], [0.85, 0.85, 0.24, 0.85, 0.92], [1.45, 0.82, 0.28, 0.78, 0.86], [1.98, 0.74, 0.3, 0.66, 0.72], [2.1, 0.58, 0.42, 0.56, 0.58]];
  const dent = (i, k) => 0.09 * (roll(seed + i * 5 + k * 3) - 0.5);
  const v = new THREE.Vector3();
  const put = (x, y, z) => v.set(x, y, z).applyMatrix4(matrix).toArray();
  const tint = [[1, 0.9, 0.85], [0.8, 0.86, 0.9], [0.9, 0.86, 0.72]][seed % 3];
  const rows = body.map(([x, w, low, belt, top], i) => [[-w * 0.9, low], [-w, mix(low, belt, 0.45)], [-w * 0.97, belt], [-w * 0.72, top - 0.01], [0, top + 0.015], [w * 0.72, top - 0.01], [w * 0.97, belt], [w, mix(low, belt, 0.45)], [w * 0.9, low]].map(([z, y], k) => put(x + dent(i, k), y + dent(i, k + 20), z + dent(i, k + 40) * 0.6)));
  const uv = (i, j) => [body[i][0] * 0.33 + seed * 0.3, j * 0.13 + seed * 0.17];
  // Åpningen der setene var, er en mørk grop i stedet for lakk.
  hill(paint, rows, 1, (i, j) => (i >= 3 && i <= 5 && j >= 3 && j <= 5 ? [0.1, 0.09, 0.08] : tint), uv);
  const roof = [[-0.98, 0.5, 1.27], [-0.5, 0.6, 1.35], [0.1, 0.62, 1.36], [0.42, 0.56, 1.3]];
  const sunk = roll(seed + 2) * 0.16;
  hill(paint, roof.map(([x, w, y], i) => [-1, -0.6, 0, 0.6, 1].map((s, j) => put(x, y - (Math.abs(s) === 1 ? 0.06 : 0) - sunk * (s + 1) * 0.5 + dent(i + 9, j) * 0.6, s * w))), 1, tint, (i, j) => [i * 0.16 + seed, j * 0.1]);
  hill(paint, [...roof].reverse().map(([x, w, y], i) => [-1, 0, 1].map((s) => put(x, y - 0.05 - (Math.abs(s) === 1 ? 0.05 : 0) - sunk * (s + 1) * 0.5, s * w))), 1, times(tint, 0.35), (i, j) => [i * 0.16, j * 0.2]);
  for (const s of [-1, 1]) for (const [a, b, i] of [[-1.42, -0.98, 0], [-0.2, -0.22, 1], [1.02, 0.42, 3]]) {
    paint.rod(put(a, 0.86, s * 0.76), put(b, roof[i][2] - 0.07 - sunk * (s + 1) * 0.5, s * (roof[i][1] + 0.01)), 0.045, tint, 4);
  }
  // Hjulene: bare felgene er igjen på noen.
  for (const [n, [x, z]] of [[-1.36, 0.76], [-1.36, -0.76], [1.32, 0.76], [1.32, -0.76]].entries()) {
    if (roll(seed * 3 + n) < 0.2) continue;
    const r = roll(seed + n * 7) > 0.45 ? 0.32 : 0.22;
    dark.rod(put(x, r - 0.02, z - 0.1), put(x, r - 0.02, z + 0.1), r, [0.32, 0.3, 0.29], 10);
    const s = Math.sign(z);
    const c = (i) => put(x + Math.cos(i * Math.PI / 5) * r * 0.86, r - 0.02 + Math.sin(i * Math.PI / 5) * r * 0.86, z + s * 0.1);
    for (let i = 0; i < 10; i += 2) dark.quad(put(x, r - 0.02, z + s * 0.05), c(i), c(i + 1), c(i + 2), [0.45, 0.42, 0.4]);
  }
}
