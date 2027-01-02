// Hva som står langs veggene på romskipet og i kopiverdenen. Det bestemmes før banen bygges, så monstrene, vennene og du går rundt det.
import * as THREE from 'three';
import { CELL, SHIP, SIZE, cellIndex } from './bane.js';
import * as look from './flater.js';
import { Furniture } from './moebler.js';
import { fan, fit, loadFittings, mover, panes, torn } from './ombord.js';

const ROOF = 3.45;       // så høyt henger bjelkene. Lampene henger lavere
const OFF = 0.105;       // tykkelsen på veggen
const CLEAR = ['tank', 'hologram', 'start', 'pod', 'portal', 'celle', 'evne', 'monster', 'romhand']; // ved disse står det ikke noe
// Bredden, dybden og høyden på det som står på gulvet, i meter.
const SIZES = { konsoll: [1.55, 0.6, 1.2], kasser: [1.3, 0.7, 1.0], seng: [2.0, 0.78, 0.8], flasker: [1.0, 0.5, 1.4], skap: [0.76, 0.54, 2.1] };
// Hvor ofte hver ting velges, først der det er god plass og så der det er trangt.
const OPEN = { vindu: 6, konsoll: 3, kasser: 2, seng: 2, flasker: 2, skap: 3, vifte: 1.6, tom: 2 };
const TIGHT = { vindu: 4, vifte: 1, tom: 3 };

// Så langt er det minst mellom to like, i meter.
const APART = { vindu: 5, vifte: 15, skap: 11, konsoll: 9, kasser: 9, seng: 11, flasker: 9 };

const roll = (n) => { const v = Math.sin(n * 12.9898 + 3.7) * 43758.5453; return v - Math.floor(v); };

// keep er ruter som skal være tomme. watched er hvor mange av vinduene det står noen bak, fra 0 til 1.
// bare er hvor mye oftere veggen er tom enn på skipet, roof hvor stor del av taket som er der, og open(x, y) hvor det er åpent oppover.
export function dressShip(bane, { keep = [], watched = 0.3, bare = 1, roof = 1, open = () => false } = {}) {
  const shut = new Set(keep.map(([x, y]) => cellIndex(x, y)));
  const near = (x, y) => bane.things.some((t) => CLEAR.includes(t.type) && t.x === x && t.y === y);
  const ship = (x, y) => bane.floorAt(x, y) === SHIP;
  const places = [];
  const boxes = [];
  const windows = [];
  const fans = [];
  const arms = [];
  const spread = (name, x, z) => !places.some((p) => p.name === name && Math.hypot(p.x - x, p.z - z) < APART[name]);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (!ship(x, y)) continue;
    const [cx, cz] = [(x + 0.5) * CELL, (y + 0.5) * CELL];
    if (roll(x * 5.7 + y * 2.9) <= roof && !open(x, y)) places.push({ name: x % 3 ? 'tak-b' : 'tak-a', x: cx, y: ROOF, z: cz, turn: 0, out: 0, own: 1.05 + 0.9 * roll(x * 3.1 + y * 17.3) });
    if (shut.has(cellIndex(x, y))) continue;
    // Hver side: veien inn i rommet, og streken på kartet.
    for (const [dx, dy, turn, vertical, ex, ey] of [[1, 0, Math.PI / 2, true, x, y], [-1, 0, -Math.PI / 2, true, x + 1, y], [0, 1, 0, false, x, y], [0, -1, Math.PI, false, x, y + 1]]) {
      if (bane.edge(vertical, ex, ey) % 2 !== 1 || !((vertical ? y : x) % 2)) continue; // annenhver rute har en ribbe midt på veggen
      const n = x * 7.3 + y * 31.7 + turn * 2.1;
      const beyond = [x - dx, y - dy];
      if (shut.has(cellIndex(...beyond)) || near(x, y)) continue;
      const at = { x: cx - dx * (CELL / 2 - OFF), z: cz - dy * (CELL / 2 - OFF), turn };
      const open = ship(x + dx, y + dy) && !bane.edge(vertical, ex + dx * (dx > 0 ? 1 : 1), ey + dy) && !boxes.some((b) => b.cell === cellIndex(x, y));
      const list = Object.entries(open ? OPEN : TIGHT).filter(([name]) => name === 'tom' || spread(name, at.x, at.z)).map(([name, much]) => [name, name === 'tom' ? much * bare : much]);
      let left = roll(n) * list.reduce((sum, [, much]) => sum + much, 0);
      const [name] = list.find(([, much]) => (left -= much) <= 0) ?? list[0];
      if (name === 'tom') continue;
      if (name === 'vifte') { fans.push(at); places.push({ name, ...at }); continue; }
      if (name === 'vindu') {
        // Bak en yttervegg er det verdensrommet. Ellers er det et rom til.
        const outside = !ship(...beyond) && !ship(x - 2 * dx, y - 2 * dy);
        windows.push({ ...at, seed: roll(n + 0.5), view: outside && roll(n + 0.2) > watched ? 0 : 1 });
        places.push({ name, ...at });
        continue;
      }
      const [wide, deep, high] = SIZES[name];
      const spots = name === 'skap' ? [-0.4, 0.4] : [0];
      for (const s of spots) places.push({ name, x: at.x + dy * s, z: at.z + dx * s, turn });
      boxes.push({ x: at.x + dx * deep / 2, z: at.z + dy * deep / 2, turn, wide: wide * spots.length, deep, high, cell: cellIndex(x, y) });
      if (name === 'seng') arms.push({ name: 'arm', x: at.x + dx * 1.05, y: ROOF - 0.02, z: at.z + dy * 1.05, turn: turn + Math.PI, seed: roll(n + 0.9) });
    }
  }
  // Tankene og bordene til hologrammene er faste, de også.
  for (const t of bane.things) {
    const wide = { tank: 1.2, hologram: 0.95 }[t.type];
    if (wide) boxes.push({ x: (t.x + 0.5) * CELL, z: (t.y + 0.5) * CELL, turn: 0, wide, deep: wide, high: t.type === 'tank' ? 2.6 : 0.6, own: true });
  }
  bane.fittings = { places, windows, fans, arms, boxes };
  bane.furniture = new Furniture(boxes);
  bane.solidAt = (x, y, z) => bane.furniture.touches(x, y, z);
}

// Bygger det. Svarer med { group, update }.
export async function buildFittings(bane, light, renderer) {
  const { places, windows, fans, arms, boxes } = bane.fittings;
  const parts = await loadFittings(renderer);
  torn.value.set(0, 0, 0, 0);
  const group = new THREE.Group();
  group.add(...fit(parts, light, places, false, bane.block >= SIZE)); // i Endless halls tegnes det langt unna med færre flater
  const glass = windows.length ? panes(windows) : null;
  if (glass) group.add(glass);
  const seen = new Set();
  let [who, held, calm] = [null, 0, 6];
  if (boxes.length) group.add(look.contacts(boxes.filter((b) => !b.own).map((b) => ({ at: [b.x, 0.012, b.z], wide: Math.abs(Math.sin(b.turn)) > 0.5 ? [b.deep * 0.8, b.wide * 0.6] : [b.wide * 0.6, b.deep * 0.8] }))));
  const moving = [
    ...fans.map((f) => ({ at: f, mesh: fan(parts, light, f) })),
    ...arms.map((a) => ({ at: a, mesh: mover(parts, light, a), turn: a.turn, seed: a.seed })),
  ];
  group.add(...moving.map((m) => m.mesh));
  // Går du tett forbi et vindu der noen står, lener den seg inn mot glasset og banker. Én gang per vindu, og aldri tett.
  const watch = (delta, head) => {
    if (!glass) return;
    calm -= delta;
    if (!who && calm < 0) {
      who = windows.find((w) => {
        const [x, z] = [head.x - w.x, head.z - w.z];
        const out = x * Math.sin(w.turn) + z * Math.cos(w.turn);
        return w.view && !seen.has(w) && out > 0.3 && out < 3 && Math.abs(x * Math.cos(w.turn) - z * Math.sin(w.turn)) < 1.3;
      }) ?? null;
      if (who) { seen.add(who); held = 0; }
    }
    if (!who) return;
    const { uPress } = glass.material.uniforms;
    if (held < 0.35 && held + delta >= 0.35) made.onKnock?.([who.x, 1.5, who.z]);
    held += delta;
    uPress.value.set(who.seed, THREE.MathUtils.smoothstep(held, 0, 0.4) * (1 - THREE.MathUtils.smoothstep(held, 5, 7)));
    if (held > 7) { who = null; calm = 18; }
  };
  const made = {
    group,
    // Noen river av taket over dette stedet.
    tear({ x, z }, far) { torn.value.set(x, z, far, 0.001); },
    update(time, delta, head) {
      if (torn.value.w) torn.value.w += delta;
      watch(delta, head);
      for (const { at, mesh, turn, seed } of moving) {
        mesh.visible = Math.hypot(at.x - head.x, at.z - head.z) < 22;
        if (!mesh.visible) continue;
        if (turn === undefined) mesh.userData.spin(delta);
        else mesh.rotation.y = turn + 0.55 * Math.sin(time * 0.31 + seed * 9) + 0.12 * Math.sin(time * 1.3 + seed * 5); // den leter over benken
      }
    },
  };
  return made;
}
