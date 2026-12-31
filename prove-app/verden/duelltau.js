// Tau å svinge i mens man slåss i Gun Ape PvP. Selve svingingen er i slenge.js, og her velges stedene.
// Inne henger de ned fra mørket. Ute henger tauene i en bukk av tømmer. Der taket er lavt, er det en ring i en skinne som drar deg bortover.
import * as THREE from 'three';
import { CELL, SIZE } from './bane.js';
import { bake, lightAt, lit } from './duellting.js';
import { OVER } from './duellhoyder.js';
import * as look from './flater.js';
import { Furniture } from './moebler.js';
import { Pile, grit, gritMany } from './ruinlys.js';
import { Slings, curl, indoors } from './slenge.js';

const LOW = 0.95;        // så langt over gulvet er enden når det henger rett ned
const DARK = 7;          // inne er de festet så høyt oppe
const BEAM = 6.2;         // og tauene ute i en bjelke så høyt oppe
const CROWN = 8.5;       // og i jungelen oppe i trekronene, uten bukk
const SIDE = 1.5;        // så langt til hver side for tauet står stolpene
const POST = 0.24;
const SWINGS = 1.6;      // så langt svinger det av seg selv
const [REACH, WIDE] = [2.6, 0.75]; // så langt fram og tilbake, og så bredt, må det være fritt
const LEDGE = 1.95;      // så langt fra et loft henger det, så man kan ta det derfra
const APART = 9;         // meter mellom to av dem
const MOST = 5;
// Fra hvert tau går det en rekke videre, så man kan svinge fra det ene til det neste uten å ta i bakken.
const NEXT = [4.8, 6.6];  // meter fra ett tau til det neste. Hånden når fram fra 3,4 til 8,2
const TURNS = 0.55;      // så mye kan rekka svinge fra tau til tau. Dette er cosinus
const CHAIN = 4;         // flest på rekke
const LONGER = 4;        // så mye bedre er en rekke for hvert tau
const TRIED = 40;        // steder som prøves
const ALL = 14;          // og på hele banen
const RAIL = 2.92;       // skinnen under taket på romskipet
const RUN = [7, 13];     // og så lang er den, minst og mest

const DIRS = [[1, 0], [0, 1]];
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Er det tomt i en rett gang fra a til b?
function open(bane, a, b, floor) {
  if (bane.wallsBetween(a.x, a.z, b.x, b.z)) return false;
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const far = Math.hypot(dx, dz);
  const [ox, oz] = [-dz / far * WIDE, dx / far * WIDE];
  for (const s of [-1, 1]) if (bane.wallsBetween(a.x + ox * s, a.z + oz * s, b.x + ox * s, b.z + oz * s)) return false;
  for (let d = 0; d <= far; d += 0.4) {
    const [x, z] = [a.x + dx * d / far, a.z + dz * d / far];
    if (bane.wallsBetween(x - ox, z - oz, x + ox, z + oz)) return false; // en vegg som går midt i gangen
    if (!bane.isInside(x, z) || bane.floorFor(x, z, floor + 0.5) - floor > 0.5 || floor - bane.floorFor(x, z, floor + 0.5) > 1.2 || bane.lofts.at(x, z)) return false; // litt lavere under deg gjør ingenting
  }
  return !bane.furniture.boxes.some((b2) => b2.high > floor + OVER && gap(b2, a) < far + b2.far + 1 && Furniture.crosses(b2, a.x, a.z, b.x, b.z, WIDE));
}

// Finner stedene. vines er sant der de henger fra trærne, sky der det er åpent opp til himmelen, avoid er det som må ha rommet for seg selv, og near er stedene der man slåss.
export function swings(bane, { ship, land, sky, vines, avoid, near, start }) {
  const list = [];
  const fits = (p) => bane.isInside(p.x, p.z) && !bane.roofAt(Math.floor(p.x / CELL), Math.floor(p.z / CELL)) && !bane.lofts.at(p.x, p.z) && !start.some((s) => gap(s, p) < 6) && !avoid.some((s) => gap(s, p) < 1.1);
  const outdoors = (p) => !vines && (Boolean(land) || Boolean(sky) || bane.outdoorsAt(Math.floor(p.x / CELL), Math.floor(p.z / CELL)));
  // Stolpene må stå i fred, og ikke der noen skal gå opp eller plukke opp noe.
  const stands = (p, y, [dx, dz]) => {
    const on = (d, s = 0) => ({ x: p.x + dx * d - dz * s, z: p.z + dz * d + dx * s });
    const legs = [on(0, SIDE), on(0, -SIDE)];
    if (legs.some((q) => !bane.isInside(q.x, q.z) || bane.wallsBetween(p.x, p.z, q.x, q.z) || bane.lofts.at(q.x, q.z) || avoid.some((s) => gap(s, q) < 1) || Math.abs(bane.floorFor(q.x, q.z, -9) - y) > 0.8
      || bane.furniture.boxes.some((o) => gap(o, q) < 3 + o.far && Furniture.distance(o, q.x, q.z) < 0.7) || [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].some(([u, v]) => bane.wallsBetween(q.x, q.z, q.x + u, q.z + v)))) return false;
    return Boolean(sky) || Math.min(...[-2, 0, 2].map((d) => land ? bane.headroomAt(on(d).x, on(d).z) : bane.roofOver(on(d).x, on(d).z, y + 1))) >= y + BEAM + 0.3;
  };
  for (let i = 2; i < SIZE * 2 - 2; i++) for (let j = 2; j < SIZE * 2 - 2; j++) {
    const p = { x: i * CELL / 2, z: j * CELL / 2 };
    if (!fits(p)) continue;
    const y = bane.floorFor(p.x, p.z, -9);
    const outside = outdoors(p);
    for (const [dx, dz] of DIRS) {
      const on = (d, s = 0) => ({ x: p.x + dx * d - dz * s, z: p.z + dz * d + dx * s });
      const close = Math.min(...near.map((s) => gap(s, p)));
      if (ship) {
        // Skinnen går så langt det er fritt.
        let far = 0;
        while (far < RUN[1] && open(bane, on(-0.8), on(far + 0.8), y)) far += 0.5;
        if (far >= RUN[0]) list.push({ ...p, y, way: [dx, dz], run: far, score: far - close });
        continue;
      }
      // Fritt begge veier, eller fram til kanten av et loft på den ene siden.
      const edge = (s) => { const q = on(s * (LEDGE + 0.2)); const l = bane.lofts.at(q.x, q.z); return l && open(bane, on(-s * REACH), on(s * (LEDGE - 0.95)), y) && !bane.lofts.at(...Object.values(on(s * (LEDGE - 0.15)))) && l.high - y < 2.6 ? l : null; };
      const loft = edge(1) || edge(-1);
      if (!loft && !open(bane, on(-REACH), on(REACH), y)) continue;
      if (outside && !stands(p, y, [dx, dz])) continue;
      list.push({ ...p, y, way: [dx, dz], outside, loft: Boolean(loft), away: loft ? (loft === edge(1) ? -1 : 1) : 0, score: (loft ? 7 : 0) - close });
    }
  }
  const order = (a, b) => b.score - a.score || a.x - b.x || a.z - b.z;
  list.sort(order);
  // Det neste tauet fra s på vei way, eller null. Ute står bukkene på rett linje.
  const following = (s, way, line) => {
    let best = null;
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
      const p = { x: s.x + i, z: s.z + j };
      const far = Math.hypot(i, j);
      if (far < NEXT[0] || far > NEXT[1]) continue;
      const on = [i / far, j / far];
      const along = on[0] * way[0] + on[1] * way[1];
      if (along < (s.outside ? 0.999 : TURNS) || !fits(p) || outdoors(p) !== s.outside || line.some((t) => gap(t, p) < NEXT[0] - 0.1)) continue;
      const score = along - 0.06 * Math.min(...near.map((n) => gap(n, p)));
      if (best && score <= best.score) continue;
      const y = bane.floorFor(p.x, p.z, -9);
      if (Math.abs(y - s.y) > 0.6 || !open(bane, s, { x: p.x + on[0] * 1.6, z: p.z + on[1] * 1.6 }, Math.max(y, s.y)) || (s.outside && !stands(p, y, on))) continue;
      best = { ...p, y, way: on, outside: s.outside, loft: false, score };
    }
    return best;
  };
  // Rekka fra et sted, den ene veien først og så den andre. Er det et loft der, går den fra loftet.
  const grow = (first) => {
    const line = [{ ...first }];
    for (const d of first.away ? [first.away] : [1, -1]) {
      let way = first.way.map((v) => v * d);
      while (line.length < CHAIN) {
        const from = d === (first.away || 1) ? line[line.length - 1] : line[0];
        const s = following(from, way, line);
        if (!s) break;
        way = s.way;
        if (from === line[line.length - 1] && d === (first.away || 1)) { if (!from.outside && !from.loft) from.way = way; line.push(s); } else line.unshift({ ...s, way: way.map((v) => -v) });
      }
    }
    return line;
  };
  const taken = [];
  if (ship) {
    for (const s of list) {
      const mid = { x: s.x + s.way[0] * s.run / 2, z: s.z + s.way[1] * s.run / 2 };
      if (taken.length < MOST && taken.every((t) => gap(t.mid, mid) >= APART)) taken.push({ ...s, mid });
    }
  } else {
    // Bare noen få å velge mellom, spredt utover, for det tar tid å lete. Lange rekker er best.
    const tried = [];
    for (const s of list) if (tried.length < TRIED && tried.every((t) => gap(t, s) > 3)) tried.push(s);
    const lines = tried.map((s) => { const line = grow(s); return { line, score: s.score + LONGER * (line.length - 1) }; }).sort((a, b) => b.score - a.score);
    let many = 0;
    for (const { line } of lines) {
      if (many >= MOST || taken.length + line.length > ALL || line.some((s) => taken.some((t) => gap(t, s) < APART))) continue;
      taken.push(...line.map((s) => ({ ...s, line: many })));
      many++;
    }
  }
  return taken.map((s, i) => {
    if (s.run) return { ...s, legs: [], sling: { x: s.x, y: s.y + RAIL, z: s.z, long: RAIL - 1.35, thick: 0.024, hoist: 0.35, rail: [s.x + s.way[0] * s.run, s.y + RAIL, s.z + s.way[1] * s.run] } };
    const top = s.y + (s.outside ? BEAM : vines ? CROWN : DARK);
    const legs = s.outside ? [SIDE, -SIDE].map((d) => ({ x: s.x - s.way[1] * d, z: s.z + s.way[0] * d })) : [];
    return { ...s, legs, sling: { x: s.x, y: top, z: s.z, long: Math.hypot(top - s.y - LOW, SWINGS), wide: SWINGS, way: s.way, phase: i * 1.7, hoist: 0.5, pump: 3.6, thick: 0.036 } };
  });
}

// Loftene som steder man kan slippe seg ned på.
export const decksOf = (lofts) => lofts.list.flatMap((l) => l.rects.map(([x, y, w, h]) => ({ x0: x * CELL, x1: (x + w) * CELL, z0: y * CELL, z1: (y + h) * CELL, h0: l.high })));

// Stolpene er i veien, både for dere og for skuddene.
export const legsOf = (list) => list.flatMap((s) => s.legs.map(({ x, z }) => ({ x, z, turn: 0, wide: POST, deep: POST, high: s.y + BEAM + 0.2 })));

// Bukkene og skinnene, og tauene man kan ta i. bark er bildet på lianer, som henger der det er jungel. Svarer med Slings.
export function hangUp(game, group, list, { lands = [], light, planks: map, bark }) {
  if (!list.length) return null;
  const pile = new Pile();
  const [wood, dark, paint, steel] = [[1.05, 0.88, 0.62], [0.6, 0.48, 0.34], [0.45, 1.05, 0.8], [0.3, 0.36, 0.42]];
  for (const s of list) {
    const [dx, dz] = s.way;
    if (s.run) {
      const at = (d, up) => [s.x + dx * d, s.y + up, s.z + dz * d];
      const size = (long, high, wide) => (dx ? [long, high, wide] : [wide, high, long]);
      pile.box(at(s.run / 2, RAIL + 0.05), size(s.run + 0.5, 0.05, 0.14), { tint: steel, scale: 0.5 });
      pile.box(at(s.run / 2, RAIL + 0.01), size(s.run + 0.5, 0.04, 0.05), { tint: paint, scale: 0.5 });
      for (const d of [-0.25, s.run + 0.25]) pile.box(at(d, RAIL), size(0.08, 0.16, 0.2), { tint: paint, scale: 0.5 });
      continue;
    }
    if (!s.outside) continue;
    const high = s.y + BEAM;
    for (const { x, z } of s.legs) {
      const low = Math.min(s.y, game.quest?.bane?.floorFor?.(x, z, -9) ?? s.y) - 0.3;
      pile.box([x, (low + high) / 2, z], [POST, high - low, POST], { tint: wood, scale: 0.5, under: false });
      // En malt ring rundt foten, så man ser dem på avstand og ikke løper på dem.
      pile.box([x, s.y + 1.25, z], [POST + 0.05, 0.16, POST + 0.05], { tint: paint, scale: 0.5 });
      pile.box([x, high - 0.25, z], [POST + 0.08, 0.14, POST + 0.08], { tint: dark, scale: 0.5 });
      // Skråstiver opp til bjelken.
      const inn = Math.sign((s.x - x) || (s.z - z));
      const turn = new THREE.Matrix4();
      if (dz) turn.makeRotationZ(-inn * Math.PI / 4); else turn.makeRotationX(inn * Math.PI / 4);
      pile.box([x + (dz ? inn * 0.42 : 0), high - 0.42, z + (dx ? inn * 0.42 : 0)], [0.12, 1.15, 0.12], { turn, tint: dark, scale: 0.5 });
    }
    pile.box([s.x, high + 0.08, s.z], dx ? [0.26, 0.24, SIDE * 2 + 0.9] : [SIDE * 2 + 0.9, 0.24, 0.26], { tint: wood, scale: 0.5 });
    pile.box([s.x, high + 0.02, s.z], [0.34, 0.42, 0.34], { tint: paint, scale: 0.5 });
  }
  const lights = list.map((s) => lightAt(light, s.x, s.y + 1.5, s.z, [0, 1, 0]));
  const mid = [0, 1, 2].map((c) => Math.min(1.1, Math.max(0.55, lights.reduce((sum, l) => sum + l[c], 0) / lights.length)));
  if (pile.position.length) { bake(pile, light); group.add(pile.mesh(lit(map, { pale: 0.35, bright: 3 }))); }
  if (bark) return new Slings(game, group, list.map((s) => s.sling), { lands, leafy: 1, rope: grit(bark, { pale: 0.1, bright: 4.6 }), grip: { geometry: curl(), material: gritMany(bark, { pale: 0.1, bright: 4.6 }) } });
  // Enden er en knute som er malt gul og lyser litt av seg selv, så man finner tauet også der det er mørkt.
  const { grip } = indoors(mid);
  Object.assign(grip.material.uniforms.uColour, { value: new THREE.Color('#ffb52e') });
  grip.material.uniforms.uGlow.value = 0.35;
  if (!list[0].run) grip.geometry = new THREE.TorusKnotGeometry(0.05, 0.03, 60, 9, 2, 3).rotateX(Math.PI / 2).scale(1.05, 1.25, 1.05);
  return new Slings(game, group, list.map((s) => s.sling), { lands, rope: look.prop('#c79a5c', { light: mid, shine: 0.2 }), grip });
}
