// Ålen i vannet. Den svømmer i ring rundt deg, stopper, åpner kjeften og stuper rett fram. Da kan du svømme til siden.
// Går du inn der det er for trangt for den store, får den ikke tak i deg.
// I havet er den 13 meter lang. I de dype bassengene bor det en liten slektning, som bare biter om du blir for lenge.
import * as THREE from 'three';
import { CELL, SIZE, cellIndex } from '../verden/bane.js';
import { Figure } from './figur.js';
import { Voice } from './stemme.js';

export const EELS = {
  // turn er hvor fort den svinger, og steer hvor mye den kan rette opp mens den stuper, i radianer i sekundet.
  hav: { size: 1, depth: 4, top: 1.5, wide: true, swim: 2.3, dive: 6.4, turn: 1.5, steer: 0.1, keep: 7, first: 9, wait: [3.5, 6.5], aim: 1.4, bite: 0.6, far: 26 },
  basseng: { size: 0.36, depth: 2, top: 0.15, swim: 1.5, dive: 4.2, turn: 2.6, steer: 0.2, keep: 2.6, first: 13, wait: [5, 9], aim: 1.2, bite: 0.5, far: 14 },
};
const LEAST = 6;       // så mange ruter vann må henge sammen før det bor noe der
const JOINTS = 16;
const NECK = 1.30;     // meter fra midten av hodet til halsen
const STEP = (13 - NECK) / JOINTS;
const SNOUT = 1.9;     // fra halsen til snuten
const TRACK = 0.16;    // meter mellom hvert punkt i sporet den legger etter seg
const THICK = 0.6;
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]];

const { lerp: mix, smoothstep: smooth, clamp } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0);
const [a, b, c, right] = Array.from({ length: 4 }, () => new THREE.Vector3());
const [m, q] = [new THREE.Matrix4(), new THREE.Quaternion()];
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));

// Bare rutene der det er plass til å snu: de som er del av et åpent felt på to ganger to.
function roomy(bane, cells) {
  const open = (x, y, dx, dy) => cells.has(cellIndex(x + dx, y + dy));
  const fits = (x, y, dx, dy) => open(x, y, dx, 0) && open(x, y, 0, dy) && open(x, y, dx, dy)
    && !bane.wallsBetween((x + 0.5) * CELL, (y + 0.5) * CELL, (x + dx + 0.5) * CELL, (y + 0.5) * CELL) && !bane.wallsBetween((x + 0.5) * CELL, (y + 0.5) * CELL, (x + 0.5) * CELL, (y + dy + 0.5) * CELL)
    && !bane.wallsBetween((x + dx + 0.5) * CELL, (y + 0.5) * CELL, (x + dx + 0.5) * CELL, (y + dy + 0.5) * CELL) && !bane.wallsBetween((x + 0.5) * CELL, (y + dy + 0.5) * CELL, (x + dx + 0.5) * CELL, (y + dy + 0.5) * CELL);
  return new Set([...cells].filter((i) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].some((d) => fits(i % SIZE, Math.floor(i / SIZE), ...d))));
}

// Det største vannet av riktig dybde på kartet, som rutenummer. Svarer null når det er for lite.
function lake(bane, depth) {
  const seen = new Set();
  let best = null;
  for (let i = 0; i < SIZE * SIZE; i++) {
    if (seen.has(i) || bane.waterAt(i % SIZE, Math.floor(i / SIZE)) !== depth) continue;
    const cells = [i];
    seen.add(i);
    for (const at of cells) for (const [n] of nextTo(bane, at, depth)) if (!seen.has(n)) { seen.add(n); cells.push(n); }
    if (!best || cells.length > best.length) best = cells;
  }
  return best && best.length >= LEAST ? new Set(best) : null;
}

function nextTo(bane, i, depth) {
  const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
  return SIDES.filter(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < SIZE && y + dy < SIZE && bane.waterAt(x + dx, y + dy) === depth
    && (dx ? bane.edge(true, Math.max(x, x + dx), y) : bane.edge(false, x, Math.max(y, y + dy))) === 0).map(([dx, dy]) => [cellIndex(x + dx, y + dy)]);
}

export class Eel {
  // Hva slags ål bor her, om noen?
  static kindFor(bane) {
    return ['hav', 'basseng'].find((k) => lake(bane, EELS[k].depth)) ?? null;
  }

  constructor(file, kind, light, bane, sound, context) {
    this.bane = bane;
    this.choices = EELS[kind];
    this.kind = { size: this.choices.size, pitch: kind === 'hav' ? 0.6 : 1.2, loom: kind === 'hav' ? 1 : 0.6 };
    this.cells = lake(bane, this.choices.depth);
    if (this.choices.wide) {
      const wide = roomy(bane, this.cells);
      if (wide.size >= LEAST) this.cells = wide;
    }
    const lair = bane.things.find((t) => t.type === 'monster' && t.kind === 'aal');
    this.lair = lair && this.cells.has(cellIndex(lair.x, lair.y)) ? cellIndex(lair.x, lair.y) : null;
    this.roads = new Map([...this.cells].map((i) => [i, nextTo(bane, i, this.choices.depth).map(([n]) => n).filter((n) => this.cells.has(n))]));
    this.figure = new Figure(file, light, { own: true, wet: 1.2 });
    this.root = this.figure.root;
    this.sunk = 0;
    const { bones } = this.figure;
    this.joints = Array.from({ length: JOINTS }, (_, i) => bones[`Ledd${i}`]);
    this.rest = new Map(['Hode', 'Kjeve', ...this.joints.map((j) => j.name)].map((n) => [n, { at: bones[n].position.clone(), turn: bones[n].quaternion.clone() }]));
    this.voice = new Voice(context, bane, sound, kind === 'hav' ? 1 : 1.7);
    this.middle = new THREE.Vector3(); // der blasteren og sverdet kan treffe den
    this.track = [];
    this.at = new THREE.Vector3();     // halsen
    this.snout = new THREE.Vector3();
    this.reset();
  }

  shape() { this.root.scale.setScalar(1); }

  get near() { return this.state === 'sover' ? Infinity : this.gap ?? Infinity; }

  // Tilbake så langt unna deg som den kommer.
  reset(head = null) {
    this.time ??= Math.random() * 50;
    const cells = [...this.cells];
    const far = (i) => (head ? Math.hypot(((i % SIZE) + 0.5) * CELL - head.x, (Math.floor(i / SIZE) + 0.5) * CELL - head.z) : Math.random());
    // Plassen den har på kartet, men aldri nærmere deg enn 20 meter.
    const home = this.lair !== null && !(head && far(this.lair) < 20) ? this.lair : cells.reduce((x, y) => (far(y) > far(x) ? y : x));
    this.at.set(((home % SIZE) + 0.5) * CELL, 0, (Math.floor(home / SIZE) + 0.5) * CELL);
    this.at.y = this.level(this.at, -1);
    this.turn = Math.random() * 6;
    this.tilt = 0;
    this.speed = 0;
    this.gape = 0;
    this.state = 'sover';
    this.clock = 0;
    this.wait = this.choices.first;
    this.stun = this.fear = 0;
    this.goal = null;
    this.track.length = 0;
    this.straight();
    this.lay();
    this.root.visible = false;
  }

  // Sporet rett bakover fra der den er.
  straight() {
    this.track.length = 0;
    const way = this.way(new THREE.Vector3());
    const length = Math.ceil((13 * this.kind.size) / TRACK) + 4;
    for (let i = 0; i < length; i++) this.track.push(this.at.clone().addScaledVector(way, -i * TRACK));
  }

  way(out) { return out.set(Math.sin(this.turn) * Math.cos(this.tilt), Math.sin(this.tilt), Math.cos(this.turn) * Math.cos(this.tilt)); }

  // Holder den mellom bunnen og flaten.
  level(at, y) {
    const { size } = this.kind;
    const ground = this.bane.groundAt?.(at.x, at.z) ?? 0;
    const [x, z] = [Math.floor(at.x / CELL), Math.floor(at.z / CELL)];
    const bottom = ground - (this.bane.depthAt?.(x, z) || 1.9);
    return clamp(ground + y, bottom + THICK * size + 0.05, ground - (this.state === 'stuper' ? Math.min(0.6, this.choices.top) : this.choices.top) - THICK * size * 0.2);
  }

  inWater(x, z) { return this.cells.has(cellIndex(Math.floor(x / CELL), Math.floor(z / CELL))); }

  // Er det åpent vann rett dit?
  clear(from, x, z) {
    if (this.bane.wallsBetween(from.x, from.z, x, z)) return false;
    const n = Math.ceil(Math.hypot(x - from.x, z - from.z) / 0.5);
    for (let i = 1; i <= n; i++) if (!this.inWater(mix(from.x, x, i / n), mix(from.z, z, i / n))) return false;
    return true;
  }

  // Neste punkt å svømme mot, rundt hjørnene.
  steer(x, z) {
    if (this.clear(this.at, x, z)) return [x, z];
    const goal = cellIndex(Math.floor(x / CELL), Math.floor(z / CELL));
    if (this.map?.goal !== goal) {
      const steps = new Map([[goal, 0]]);
      const line = this.cells.has(goal) ? [goal] : [];
      for (const i of line) for (const n of this.roads.get(i)) if (!steps.has(n)) { steps.set(n, steps.get(i) + 1); line.push(n); }
      this.map = { goal, steps };
    }
    const { steps } = this.map;
    let i = cellIndex(Math.floor(this.at.x / CELL), Math.floor(this.at.z / CELL));
    let best = null;
    for (let k = 0; k < 5; k++) {
      const next = (this.roads.get(i) ?? []).filter((n) => steps.has(n)).sort((s, t) => steps.get(s) - steps.get(t))[0];
      if (next === undefined || steps.get(next) >= (steps.get(i) ?? Infinity)) break;
      i = next;
      const spot = [((i % SIZE) + 0.5) * CELL, (Math.floor(i / SIZE) + 0.5) * CELL];
      if (best && !this.clear(this.at, ...spot)) break;
      best = spot;
    }
    return best ?? [this.at.x, this.at.z];
  }

  somewhere() {
    const cells = [...this.cells];
    const i = cells[Math.floor(Math.random() * cells.length)];
    return new THREE.Vector3(((i % SIZE) + 0.5) * CELL, -1 - Math.random() * 4, (Math.floor(i / SIZE) + 0.5) * CELL);
  }

  // Den får vondt og svømmer sin vei.
  hurt(seconds = 7) {
    if (this.fear > 0 || this.state === 'sover') return;
    this.fear = seconds;
    this.go('flykter');
    this.goal = this.somewhere();
    this.voice.once('dyp', 1, undefined, this.voice.pitch * 1.5);
  }

  go(state) { this.state = state; this.clock = 0; }

  // Svarer ja når den har deg.
  update(delta, { head, look, hidden }) {
    const { choices, at } = this;
    const { size } = this.kind;
    this.time += delta;
    this.stun = Math.max(0, this.stun - delta);
    this.gap = this.snout.distanceTo(head);
    const surface = this.bane.groundAt?.(head.x, head.z) ?? 0;
    const wet = this.inWater(head.x, head.z) && head.y < surface + 0.75;
    let caught = false;
    if (this.stun <= 0) {
      this.clock += delta;
      this.fear = Math.max(0, this.fear - delta);
      const prey = wet && !hidden && this.fear <= 0;
      if (!prey && (this.state === 'lurer' || this.state === 'sikter' || this.state === 'stuper')) { this.go('sover'); this.goal = null; }
      if (this.state === 'flykter' && this.fear <= 0) this.go('sover');
      if (this.state === 'sover' && prey) { this.go('lurer'); this.wait = Math.max(this.wait, 3); }
      if (!wet) this.wait = Math.min(choices.first, this.wait + delta); // utenfor vannet får du ro igjen
      caught = this.act(delta, head, surface);
    } else this.speed *= Math.exp(-delta * 4);
    this.lay();
    const seen = Math.min(this.gap, at.distanceTo(head)) < choices.far;
    const ahead = b.copy(at).sub(head).dot(look) > -13 * size;
    this.root.visible = seen && ahead;
    this.figure.spot = this.middle;
    this.middle.copy(this.snout).lerp(at, 0.5);
    const { uTorch, uAura } = this.figure.uniforms;
    uTorch.value = 1.1;
    if (this.stun > 0) uAura.value.set(0.02, 0.1, 0.22);
    else uAura.value.set(0, 0, 0);
    if (this.root.visible) this.figure.update(0, head);
    this.voice.update(at, head, { present: false, chasing: false });
    return caught;
  }

  act(delta, head, surface) {
    const { choices, at } = this;
    let [x, y, z] = [0, 0, 0];
    let [fast, bend, gape] = [choices.swim, choices.turn, 0.12 + 0.06 * Math.sin(this.time * 1.7)];
    if (this.state === 'sikter') {
      // Står nesten stille, ser rett på deg og åpner kjeften.
      [x, y, z] = [head.x, head.y - surface, head.z];
      // Helt på slutten har den bestemt seg for retningen. Da er det på tide å svømme til siden.
      [fast, bend, gape] = [0.35, this.clock > choices.aim - 0.4 ? 0 : choices.turn * 1.7, smooth(this.clock, 0.15, choices.aim * 0.8)];
      if (this.clock > choices.aim) {
        this.go('stuper');
        this.voice.once('plask', 1, undefined, 0.5);
      }
    } else if (this.state === 'stuper') {
      [x, y, z] = [head.x, head.y - surface, head.z];
      [fast, bend, gape] = [choices.dive, choices.steer, 1];
      const passed = b.copy(head).sub(this.snout).dot(this.way(a)) < -0.8;
      const reached = this.gap < choices.bite + 0.15;
      if (reached) return true;
      if (passed || this.clock > 2.6 || this.blocked) {
        this.go('lurer');
        this.wait = mix(...choices.wait, Math.random());
        this.goal = null;
      }
    } else if (this.state === 'lurer') {
      // Rundt og rundt deg, litt nærmere etter hvert.
      this.wait -= delta;
      const close = choices.keep * mix(1, 0.65, 1 - clamp(this.wait / choices.first, 0, 1));
      const angle = Math.atan2(at.x - head.x, at.z - head.z) + 0.75;
      [x, y, z] = [head.x + Math.sin(angle) * close, head.y - surface - 0.8 * this.kind.size - 0.4, head.z + Math.cos(angle) * close];
      // Er det ikke plass til å gå i ring, svømmer den fram og tilbake.
      if (!this.inWater(x, z)) {
        if (!this.goal || this.goal.distanceTo(at) < 1.5 || this.clock > 6) { this.goal = this.somewhere(); this.clock = 0; }
        [x, z] = [this.goal.x, this.goal.z];
      }
      const away = Math.hypot(head.x - at.x, head.z - at.z);
      if (away > choices.keep * 2.2) { [x, z] = [head.x, head.z]; fast *= 1.5; }
      if (this.wait <= 0 && away < choices.keep * 2 && away > 4.6 * this.kind.size + 0.8 && this.clear(at, head.x, head.z)) {
        this.go('sikter');
        this.voice.once('dyp', 1);
      }
    } else {
      if (!this.goal || Math.hypot(this.goal.x - at.x, this.goal.z - at.z) < 1.5 || this.clock > 14) { this.goal = this.somewhere(); if (this.state === 'sover') this.clock = 0; }
      ({ x, y, z } = this.goal);
      if (this.state === 'flykter') { fast *= 2; bend *= 1.5; }
    }
    if (this.state !== 'stuper' && this.state !== 'sikter') [x, z] = this.steer(x, z);
    this.swim(delta, x, surface + y, z, fast, bend);
    this.gape += (gape - this.gape) * Math.min(1, delta * 7);
    return false;
  }

  swim(delta, x, y, z, fast, bend) {
    const { at } = this;
    const flat = Math.hypot(x - at.x, z - at.z);
    if (flat > 0.05) {
      const off = wrap(Math.atan2(x - at.x, z - at.z) - this.turn);
      this.turn += clamp(off, -bend * delta, bend * delta);
      // Må den svinge mye, går den saktere.
      if (this.state !== 'stuper') fast *= 1 - 0.55 * Math.min(1, Math.abs(off) / 1.5);
    }
    const tilt = clamp(Math.atan2(y - at.y, Math.max(flat, 1)), -0.6, 0.6);
    this.tilt += clamp(tilt - this.tilt, -bend * 0.8 * delta, bend * 0.8 * delta);
    this.speed += (fast - this.speed) * Math.min(1, delta * (this.state === 'stuper' ? 7 : 2.5));
    this.way(a);
    const go = this.speed * delta;
    const nx = at.x + a.x * go;
    const nz = at.z + a.z * go;
    // Halsen holder seg i vannet. Går det ikke rett fram, glir den langs kanten.
    const room = 0.5 * this.kind.size;
    const free = (px, pz) => this.inWater(px, pz) && !this.bane.wallsBetween(at.x, at.z, px, pz);
    this.blocked = !free(nx + a.x * room, nz + a.z * room);
    if (free(nx, nz)) { at.x = nx; at.z = nz; }
    else if (free(nx, at.z)) at.x = nx;
    else if (free(at.x, nz)) at.z = nz;
    if (this.blocked) {
      // Snur mot midten av ruta si.
      const mid = Math.atan2((Math.floor(at.x / CELL) + 0.5) * CELL - at.x, (Math.floor(at.z / CELL) + 0.5) * CELL - at.z);
      if (this.state !== 'stuper') this.turn += clamp(wrap(mid - this.turn), -bend * delta, bend * delta) * 0.5;
    }
    at.y = this.level(at, at.y + a.y * go - (this.bane.groundAt?.(at.x, at.z) ?? 0));
    const { track } = this;
    // Nytt punkt i sporet når den har kommet langt nok. Det siste blir brukt om igjen.
    while (track[1].distanceTo(at) > TRACK) {
      const last = track.pop();
      last.copy(track[0]).add(b.copy(at).sub(track[0]).clampLength(0, TRACK));
      track.splice(1, 0, last);
      if (track[1].distanceTo(at) <= TRACK || last.distanceTo(track[2]) < 0.001) break;
    }
    track[0].copy(at);
  }

  // Stedet så langt bak halsen, med bølgen som går gjennom kroppen.
  along(far, out) {
    const { track } = this;
    const i = Math.min(track.length - 2, Math.floor(far / TRACK));
    out.lerpVectors(track[i], track[i + 1], Math.min(1, far / TRACK - i));
    const s = far / this.kind.size;
    const swing = 0.32 * this.kind.size * smooth(s, 0, 5) * Math.sin(s * 0.85 - this.time * (2.2 + 0.7 * this.speed));
    right.subVectors(track[i], track[i + 1]).cross(up).normalize();
    return out.addScaledVector(right, swing);
  }

  put(bone, at, way) {
    const rest = this.rest.get(bone.name);
    right.crossVectors(up, way).normalize();
    c.crossVectors(way, right);
    bone.quaternion.setFromRotationMatrix(m.makeBasis(right, c, way)).multiply(rest.turn);
    bone.position.copy(at);
    bone.scale.setScalar(this.kind.size);
  }

  // Legger hodet og leddene langs sporet.
  lay() {
    const { size } = this.kind;
    const { bones } = this.figure;
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.way(a);
    // Hodet svinger litt fra side til side når den lurer.
    const sway = this.state === 'stuper' ? 0 : 0.10 * Math.sin(this.time * 1.9);
    a.applyAxisAngle(up, sway);
    this.put(bones.Hode, this.at, a);
    this.snout.copy(this.at).addScaledVector(a, SNOUT * size);
    this.jaw(this.gape);
    const here = new THREE.Vector3().copy(this.at);
    const next = new THREE.Vector3();
    for (let i = 0; i < JOINTS; i++) {
      this.along((i + 1) * STEP * size, next);
      this.put(this.joints[i], here, b.subVectors(here, next).normalize());
      here.copy(next);
    }
  }

  jaw(open) {
    const { Kjeve } = this.figure.bones;
    Kjeve.quaternion.copy(q.setFromAxisAngle(a.set(1, 0, 0), 0)).copy(this.rest.get('Kjeve').turn).multiply(q.setFromAxisAngle(a, JAW * open));
  }

  // I jumpscaren henger kroppen rett bak hodet, og kjeften går opp og igjen rundt deg. u er tiden siden den grep.
  bite(t, u) {
    const { bones } = this.figure;
    const wave = this.time + t * 6;
    for (const [name, { at, turn }] of this.rest) {
      bones[name].position.copy(at);
      bones[name].quaternion.copy(turn);
      bones[name].scale.setScalar(1);
    }
    this.joints.forEach((j, i) => { j.position.x += 0.4 * Math.sin(i * 0.8 - wave) * smooth(i, 0, 4); });
    this.jaw(u < 0 ? 0.75 + 0.25 * Math.sin(t * 3) : 1 - 0.75 * Math.max(0, Math.sin(u * 7)) ** 3);
  }

  dispose() {
    this.voice.stop();
    this.figure.dispose();
  }
}

const JAW = 0.62; // så langt opp går kjeften, i radianer
