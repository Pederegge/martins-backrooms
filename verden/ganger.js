// Lager ganger og rom som er nye hver gang: et stort gulv som deles opp av vegger med åpninger i.
// Nederst ligger et lite startrom med portalen hjem. Bak noen av forhengene er det plass til å gjemme seg.
import * as THREE from 'three';
import * as look from './flater.js';
import { Bane, CELL, HEIGHT, SIZE, cellIndex, edgeIndex } from './bane.js';
import { stepsFrom } from './steder.js';

const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // nord, øst, sør og vest
const SMALL = 3;      // rom som er mindre enn dette, deles ikke

const roll = (n) => Math.floor(Math.random() * n);
export const shuffled = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

// Streken på den siden av ruta, som [liste, plass].
const line = (bane, x, y, side) => (side % 2 ? [bane.wallV, edgeIndex(x + (side === 1), y)] : [bane.wallH, edgeIndex(x, y + (side === 2))]);
const wall = (bane, x, y, side) => { const [list, i] = line(bane, x, y, side); return list[i]; };
const setWall = (bane, x, y, side, on) => { const [list, i] = line(bane, x, y, side); list[i] = on; };

// Kan man gå til alle rutene?
function whole(bane, start) {
  const steps = stepsFrom(bane, start);
  return bane.floor.every((f, i) => !f || steps[i] >= 0);
}

// wide og high er størrelsen på gulvet i ruter. nooks er antall gjemmesteder, solid hvor mange steder gulvet er borte,
// open hvor stor del av veggene som tas bort igjen, lamps hvor stor del av lampene som virker,
// apart hvor mange ruter det er mellom dem, og pools hvor mange dammer det er på gulvet.
export function halls({ wide = 14, high = 14, style = 1, nooks = 6, solid = 3, open = 0.12, lamps = 0.75, flicker = 0.18, apart = 3, pools = 0, colour = 'varm', to = 'martins-kart' } = {}) {
  const bane = new Bane();
  const [x0, y0] = [Math.floor((SIZE - wide) / 2), Math.floor((SIZE - high - 3) / 2)];
  const middle = x0 + Math.floor(wide / 2);
  const low = y0 + high; // den første raden i startrommet
  const start = { x: middle, y: low + 1, turn: 0 };
  const room = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) bane.floor[cellIndex(i, j)] = style; };
  room(x0, y0, wide, high);
  room(middle - 1, low, 3, 2);
  for (const x of [middle - 1, middle + 1]) bane.wallH[edgeIndex(x, low)] = 1;

  const walls = [];
  const divide = (x, y, w, h) => {
    if (Math.max(w, h) <= SMALL || (w * h < 14 && Math.random() < 0.6)) return;
    const across = w === h ? Math.random() < 0.5 : h > w; // veggen går vannrett når rommet er høyest
    const [long, deep] = across ? [w, h] : [h, w];
    if (deep < 2) return;
    const at = 1 + roll(deep - 1);
    const gaps = new Set();
    for (let n = 0; n <= Math.floor(long / 5); n++) { const g = roll(long); gaps.add(g); if (Math.random() < 0.35) gaps.add(g + 1); }
    for (let i = 0; i < long; i++) if (!gaps.has(i)) {
      const cell = across ? [x + i, y + at, 0] : [x + at, y + i, 3];
      setWall(bane, ...cell, 1);
      walls.push(cell);
    }
    if (across) { divide(x, y, w, at); divide(x, y + at, w, h - at); } else { divide(x, y, at, h); divide(x + at, y, w - at, h); }
  };
  divide(x0, y0, wide, high);
  for (const w of shuffled(walls).slice(0, Math.floor(walls.length * open))) setWall(bane, ...w, 0);

  // Noen steder er det bare en tykk søyle i stedet for gulv.
  for (let n = 0, tries = 0; n < solid && tries < 40; tries++) {
    const [x, y] = [x0 + 1 + roll(wide - 2), y0 + 1 + roll(high - 3)];
    const i = cellIndex(x, y);
    bane.floor[i] = 0;
    if (whole(bane, start)) n++;
    else bane.floor[i] = style;
  }

  for (let n = 0; n < pools; n++) {
    const [x, y, w, h] = [x0 + roll(wide - 3), y0 + roll(high - 5), 2 + roll(3), 2 + roll(2)];
    for (let j = y; j < Math.min(y + h, low - 2); j++) for (let i = x; i < Math.min(x + w, x0 + wide); i++) if (bane.floorAt(i, j)) bane.water[cellIndex(i, j)] = 1;
  }

  // Et gjemmested er en rute med vegg på tre sider og et forheng på den fjerde.
  const spots = [];
  const inside = [];
  for (let y = y0; y < y0 + high; y++) for (let x = x0; x < x0 + wide; x++) if (bane.floorAt(x, y)) inside.push([x, y]);
  for (const [x, y] of shuffled(inside)) {
    if (spots.length >= nooks) break;
    if (Math.hypot(x - middle, y - low) < 4 || spots.some((s) => Math.hypot(s.x - x, s.y - y) < 3)) continue;
    const ways = [0, 1, 2, 3].filter((side) => bane.floorAt(x + SIDES[side][0], y + SIDES[side][1]) && !wall(bane, x, y, side));
    if (!ways.length) continue;
    const side = ways[roll(ways.length)];
    const shut = ways.filter((s) => s !== side);
    for (const s of shut) setWall(bane, x, y, s, 1);
    if (whole(bane, start)) spots.push({ x, y, side });
    else for (const s of shut) setWall(bane, x, y, s, 0);
  }

  const taken = (x, y) => spots.some((s) => s.x === x && s.y === y);
  for (const [x, y] of inside) {
    if ((x - x0) % apart !== 1 || (y - y0) % apart !== 1 || taken(x, y)) continue;
    const works = Math.random() < lamps;
    bane.things.push({ type: 'lampe', x, y, colour, mode: !works ? 'odelagt' : Math.random() < flicker ? 'flimrer' : 'lyser' });
  }
  bane.things.push({ type: 'lampe', x: middle, y: low, colour, mode: 'lyser' }, { type: 'start', ...start }, { type: 'portal', x: middle + 1, y: low + 1, colour: 'bla', turn: 3, to });
  const steps = stepsFrom(bane, start);
  // Hjørner og blindveier. Der sitter man også godt.
  const corners = inside.filter(([x, y]) => !taken(x, y) && [0, 1, 2, 3].filter((s) => bane.edge(s % 2 === 1, x + (s === 1), y + (s === 2))).length >= 2 && steps[cellIndex(x, y)] > 4).map(([x, y]) => ({ x, y }));
  Object.assign(bane, { spots, corners, den: { x: middle, y: low }, inside: inside.filter(([x, y]) => !taken(x, y)).map(([x, y]) => ({ x, y, far: steps[cellIndex(x, y)] })) });
  return bane;
}

// Midten av ruta, i meter.
export const centre = ({ x, y }, up = 0) => new THREE.Vector3((x + 0.5) * CELL, up, (y + 0.5) * CELL);

// --- Forhengene ---

const FOLDS = 76;
const CLOTH = 2.25;  // så høyt er forhenget
let cloth = null;

// Halve forhenget, fra midten og ut til kanten. x går fra 0 til 1.
function drape() {
  if (cloth) return cloth;
  const g = new THREE.PlaneGeometry(1, CLOTH, FOLDS, 6).translate(0.5, CLOTH / 2 + 0.05, 0);
  const { position } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y] = [position.getX(i), position.getY(i) / CLOTH];
    position.setZ(i, (0.05 + 0.015 * y) * Math.sin(x * 26 + 0.7 * Math.sin(y * 3)) + 0.012 * Math.sin(x * 47 + 1.5 * Math.sin(y * 2.2)));
  }
  g.computeVertexNormals();
  cloth = g;
  return g;
}

export class Curtains {
  constructor(bane, group, light = [0.34, 0.3, 0.22], slit = 0) { // slit er hvor stor sprekk det er mellom dem
    this.slit = slit;
    this.materials = ['#6d2a22', '#4b5038', '#5b4a2c'].map((c) => look.prop(c, { light, shine: 0.12, cloth: 0.06, side: THREE.DoubleSide }));
    const rod = look.prop('#6b6d6a', { light, shine: 1 });
    this.materials.push(rod);
    this.list = bane.spots.map((s, i) => {
      const holder = new THREE.Group();
      const [dx, dy] = SIDES[s.side];
      holder.position.copy(centre(s)).add(new THREE.Vector3(dx * (CELL / 2 - 0.02), 0, dy * (CELL / 2 - 0.02)));
      holder.rotation.y = s.side % 2 ? Math.PI / 2 : 0;
      const halves = [-1, 1].map((m) => {
        const mesh = new THREE.Mesh(drape(), this.materials[i % 3]);
        mesh.position.x = m * (CELL / 2 - 0.02);
        mesh.scale.x = -m * (CELL / 2 - 0.03) * (1 - slit);
        holder.add(mesh);
        return mesh;
      });
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, CELL - 0.1, 8).rotateZ(Math.PI / 2).translate(0, Math.min(HEIGHT, CLOTH + 0.07), 0), rod);
      holder.add(bar);
      group.add(holder);
      return { ...s, holder, halves, open: 0, middle: centre(s) };
    });
  }

  // Forhengene glir til side for den som går gjennom. who er steder i verden, som { x, z }, med deg først.
  update(delta, who, sound) {
    for (const c of this.list) {
      const { x, z } = c.holder.position;
      c.holder.visible = Math.hypot(who[0].x - x, who[0].z - z) < 24;
      // Den som er kommet innenfor, trenger ikke gå helt inn til veggen før forhenget faller for.
      const near = c.torn || who.some((w) => Math.hypot(w.x - x, w.z - z) < (this.at(w.x, w.z) === c ? 0.45 : 0.75));
      const before = c.open;
      c.open += ((near ? 1 : 0) - c.open) * Math.min(1, delta * (near ? 8 : 4));
      if (before < 0.1 && c.open >= 0.1) sound?.from('armslag', [x, 1.2, z], { level: 0.5, reach: 2 });
      if (Math.abs(before - c.open) < 0.0005 && !c.shiver) continue;
      const wide = (CELL / 2 - 0.03) * (1 - Math.max(this.slit, 0.72 * c.open) - (c.shiver ?? 0));
      c.halves.forEach((mesh, i) => { mesh.scale.x = (i ? -1 : 1) * wide; });
    }
  }

  // Hvor mye lys det faller på dem, der 1 er vanlig.
  shade(much) {
    for (const m of this.materials) (m.userData.light ??= m.uniforms.uLight.value.clone(), m.uniforms.uLight.value.copy(m.userData.light).multiplyScalar(much));
  }

  // Forhenget rundt ruta dette stedet er i, eller ingenting.
  at(x, z) { return this.list.find((c) => c.x === Math.floor(x / CELL) && c.y === Math.floor(z / CELL)); }

  dispose() { for (const m of this.materials) m.dispose(); }
}

// En flat rute av kraftfelt i åpningen til startrommet.
export class Gate {
  constructor(bane, group, colour = [1, 0.3, 0.16]) {
    this.bane = bane;
    this.material = look.field(colour, 0.4);
    const g = new THREE.PlaneGeometry(CELL, HEIGHT);
    const { uv } = g.attributes;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * CELL);
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.position.set((bane.den.x + 0.5) * CELL, HEIGHT / 2, bane.den.y * CELL);
    group.add(this.mesh);
    this.power = 0;
    this.mesh.visible = false;
  }

  set(shut) {
    this.shut = shut;
    const { bane } = this;
    bane.wallH[edgeIndex(bane.den.x, bane.den.y)] = shut ? 1 : 0;
    bane.freeze();
  }

  update(delta) {
    this.power += ((this.shut ? 1 : 0) - this.power) * Math.min(1, delta * 5);
    this.material.uniforms.uPower.value = this.power;
    this.mesh.visible = this.power > 0.02;
  }
}
