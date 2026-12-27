// Pulten ved portalen på øya, og filmen der Pip hacker den mens vaktene kommer. Han kobler radioen sin til, låser opp tre ringer av lys,
// finner cellene der Bo og Kiki sitter, og vrir portalen inn dit. Nå er det dere som bryter dere inn.
import * as THREE from 'three';
import * as look from './flater.js';
import { FRIENDS } from './apeliv.js';
import { Figure } from '../monstre/figur.js';
import { FilmSound, glide } from './filmspraak.js';
import { Cuts } from './klipp.js';
import { note } from './funn.js';
import { keepsake } from './pynt.js';
import { loadGuards, outside } from './vakter.js';

const [BO, KIKI, PIP] = FRIENDS;
const CELLS = [[-0.42, BO, [0.1, 0.1, 0.34]], [0.5, KIKI, [0.42, 0.1, 0.24]]]; // hvor i bildet hver av dem står, hvem det er, og fargen på lyset, så du kjenner dem igjen
const SMALL = 0.78;
const BLUE = new THREE.Color(0.35, 0.95, 1);
const OPEN = new THREE.Color(0.3, 1.5, 0.6);
const RINGS = [[0.17, 1.9, 2.2], [0.25, -1.4, 0.9], [0.33, 1.1, 2]]; // radius, farten rundt, og når den låses i sitt bilde
const RUN = 3.1;                       // vaktene, i meter i sekundet
const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);

// En pult av slitt metall med et stort ratt. Bare streken på rattet og lampa lyser.
export class Console {
  constructor(group, at, y) {
    this.at = V(at[0], y, at[1]);
    this.group = new THREE.Group();
    this.group.position.copy(this.at);
    const steel = look.prop('#474c4c', { light: [0.6, 0.64, 0.66], shine: 0.7 });
    const worn = look.prop('#6d6658', { light: [0.62, 0.62, 0.6], shine: 0.7 });
    this.group.add(new THREE.Mesh(look.join([new THREE.CylinderGeometry(0.13, 0.2, 0.72, 10).translate(0, 0.3, 0), new THREE.CylinderGeometry(0.3, 0.26, 0.1, 12).translate(0, 0.68, 0), new THREE.TorusGeometry(0.2, 0.02, 8, 24).rotateX(Math.PI / 2).translate(0, 0.1, 0)]), steel));
    this.dial = new THREE.Group();
    this.dial.position.y = 0.76;
    this.dial.add(new THREE.Mesh(look.join([new THREE.CylinderGeometry(0.17, 0.19, 0.07, 28), ...[0, 1, 2, 3].map((i) => new THREE.CylinderGeometry(0.024, 0.024, 0.09, 10).translate(0.15 * Math.sin(i * 1.571), 0.07, 0.15 * Math.cos(i * 1.571)))]), worn));
    this.lamp = new THREE.MeshBasicMaterial({ color: '#4a3a1e' });
    this.dial.add(new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.008, 0.12).translate(0, 0.038, 0.09), this.lamp));
    this.group.add(this.dial);
    group.add(this.group);
  }

  set lit(on) { this.lamp.color.set(on ? '#ffd890' : '#4a3a1e'); }

  // Grepet på rattet som hånda holder i, 0 eller 1.
  grip(n) { return this.dial.localToWorld(V(0.15 * (n ? -1 : 1), 0.13, 0)); }
}

// Tre ringer av lys over pulten, hver med en åpning. Når åpningene står rett over hverandre, er det åpent.
class Lock {
  constructor(parent, at, eye) {
    this.group = new THREE.Group();
    this.group.position.copy(at);
    this.group.lookAt(eye);
    this.rings = RINGS.map(([r]) => {
      const parts = [new THREE.TorusGeometry(r, 0.012, 6, 48, 5.5).rotateZ(Math.PI / 2 + 0.39)];
      for (let i = 1; i < 12; i++) parts.push(new THREE.BoxGeometry(0.01, 0.035, 0.01).translate(0, r + 0.03, 0).rotateZ((i * Math.PI) / 6));
      const m = new THREE.Mesh(look.join(parts), new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.renderOrder = 7;
      this.group.add(m);
      return m;
    });
    parent.add(this.group);
  }

  // Ring nummer i, så mange sekunder før eller etter at den låses. much er hvor synlig den er.
  turn(i, left, much = 1) {
    const { rotation, material } = this.rings[i];
    rotation.z = left > 0 ? RINGS[i][1] * left * (0.5 + 0.5 * Math.min(1, left)) : 0;
    material.color.copy(left > 0 ? BLUE : OPEN).multiplyScalar(1 + (left > 0 ? 0 : 1.6 * Math.exp(6 * left)));
    material.opacity = much;
  }

  dispose() { this.group.removeFromParent(); for (const m of this.rings) { m.geometry.dispose(); m.material.dispose(); } }
}

// Pip ved pulten, med radioen koblet til.
function hacks(f) {
  const { at } = f.desk;
  f.pip = f.hero({ x: at.x - 0.6, z: at.z, heading: Math.PI / 2, who: PIP });
  f.radio = keepsake('radio', 0.7);
  f.radio.position.set(at.x - 0.12, at.y + 0.02, at.z + 0.42);
  f.radio.rotation.y = 0.5;
  const from = V(at.x - 0.05, at.y + 0.2, at.z + 0.42);
  const to = V(at.x + 0.05, at.y + 0.7, at.z + 0.24);
  f.cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, V(at.x + 0.2, at.y + 0.3, at.z + 0.6), to), 14, 0.012, 6), new THREE.MeshBasicMaterial({ color: '#7a2f1c' }));
  f.stage.add(f.radio, f.cord);
}

function types(f, t, delta, more = {}) {
  const tap = (s) => f.desk.grip(s > 0 ? 0 : 1).add(V(0, 0.05 * Math.max(0, Math.sin(t * 13 + 1.6 * s)), 0));
  if (!f.pip) return;
  f.pip.to = f.desk.at.clone().setY(f.desk.at.y + 1.1);
  f.pip.pose(delta, { mood: 'brave', hands: { L: tap(1), R: tap(-1) }, ...more });
  f.tick = (f.tick ?? 0) - delta;
  if (f.tick < 0) { f.tick = 0.1 + 0.1 * Math.random(); f.hear('knapp', f.desk.at, 0.45, 4); }
}

function unplug(f) { f.radio?.removeFromParent(); f.cord?.removeFromParent(); f.cord?.geometry.dispose(); f.cord?.material.dispose(); f.lock?.dispose(); f.radio = f.cord = f.lock = null; }

// En ring går i lås.
function locks(f, i, more = 1) {
  f.hear('spak', f.desk.at, 1.2, 5);
  f.game.spark?.(f.desk.at.clone().setY(f.desk.at.y + 0.85), 10 + 8 * i);
  f.game.shudder?.(0.35 * more, 110);
}

const SHOTS = [
  // Han kobler seg til, uten å se på deg.
  { long: 4.4, go(f) {
    const { at } = f.desk;
    hacks(f);
    f.stand(at.x + 0.95, at.z + 1.05, { x: at.x - 0.4, z: at.z }, -0.08);
    f.raise(at.y + 0.98);
    f.lock = new Lock(f.stage, V(at.x, at.y + 1.2, at.z), f.game.head);
  }, play(f, t, delta) {
    f.desk.lit = t > 1.5;
    if (f.at(1.5)) { note('minne-radio'); locks(f, 0); f.hear('holo', f.desk.at, 1, 5); }
    f.tones = { drone: 0.5 * smooth(t, 0, 2), pulse: 1.2 };
    types(f, t, delta, t < 1.5 ? { hands: { L: f.desk.grip(0), R: V(f.desk.at.x + 0.05, f.desk.at.y + 0.72, f.desk.at.z + 0.24) } } : {});
    RINGS.forEach((_, i) => f.lock.turn(i, 9 - t, smooth(t, 1.6 + 0.35 * i, 2.1 + 0.35 * i)));
    if (f.at(2.1)) f.think('“Cover me!”', 1.8);
  }, end: unplug },
  // Vaktene er på vei.
  { long: 2.8, go(f) {
    f.stand(43.5, 48.4, { x: 44, z: 40 }, 0.03);
    f.raise(f.ground(43.5, 48.4) + 0.62);
    f.sends(44, 38.4);
  }, play(f, t, delta) {
    f.tones = { drone: 0.8, rise: 0.3, pulse: 1.8 };
    f.charge(delta);
    if (f.at(0.4)) f.hear('horn', { x: 44, z: 38 }, 1, 14);
  } },
  // Over skulderen hans. Den første ringen går i lås.
  { long: 3.4, go(f) {
    const { at } = f.desk;
    hacks(f);
    f.stand(at.x - 1.3, at.z + 0.78, { x: at.x, z: at.z }, 0.02);
    f.raise(at.y + 1.08);
    f.lock = new Lock(f.stage, V(at.x, at.y + 1.2, at.z), f.game.head);
  }, play(f, t, delta) {
    f.tones = { drone: 0.8, rise: 0.4, pulse: 2 };
    types(f, t, delta);
    RINGS.forEach(([, , when], i) => f.lock.turn(i, i ? 4 - t : when - t));
    if (f.at(RINGS[0][2])) locks(f, 0);
  }, end: unplug },
  { long: 1.9, go(f) {
    f.stand(43.9, 48.4, { x: 44, z: 40 }, 0.12);
    f.raise(f.ground(43.9, 48.4) + 0.4);
    f.sends(44, 42);
  }, play(f, t, delta) {
    f.tones = { drone: 1, rise: 0.6, pulse: 2.4 };
    f.charge(delta);
  } },
  // De to siste. Så blir det stille.
  { long: 3.6, go(f) {
    const { at } = f.desk;
    hacks(f);
    f.stand(at.x + 0.72, at.z + 0.62, { x: at.x - 0.35, z: at.z }, 0.02);
    f.raise(at.y + 1.02);
    f.lock = new Lock(f.stage, V(at.x - 0.02, at.y + 1.22, at.z), f.game.head);
  }, play(f, t, delta) {
    const done = t > RINGS[2][2];
    f.tones = done ? {} : { drone: 1, rise: 0.8, pulse: 3 };
    types(f, t, delta, done ? { mood: 'laugh', hands: { L: f.pip?.at(0.32, 0.95, 0.12), R: f.pip?.at(-0.32, 0.95, 0.12) } } : {});
    RINGS.forEach(([, , when], i) => f.lock.turn(i, i ? when - t : -9));
    for (const i of [1, 2]) if (f.at(RINGS[i][2])) locks(f, i, 2);
    if (f.at(RINGS[2][2])) f.tone.still(1.5);
    if (f.at(2.3)) f.think('“I’m in.”', 1.2);
  }, end: unplug },
  // Bildet i portalen: to celler et sted dere aldri har vært.
  { long: 4.8, still: true, go(f) {
    const { portal } = f;
    f.shows();
    f.stand(portal.x - 0.1, portal.z + 2.7, portal, 0);
    f.raise(f.floor + 0.72);
  }, play(f, t, delta) {
    glide(f, V(0, 0, -1), delta, 0.08);
    const much = smooth(t, 0.3, 0.9);
    f.tones = { drone: 0.4 };
    if (f.at(0.3)) f.hear('holo', f.portal, 1, 5);
    f.picture(much * (1 - 0.25 * Number(Math.sin(t * 31) > 0.93)));
    f.game.world.tunePortal(1 - 0.3 * much);
    for (const [i, a] of f.apes.entries()) {
      const sway = 0.03 * Math.sin(t * 2.1 + i * 2);
      a?.pose(delta, { mood: 'sad', roll: sway, hands: { L: a.at(0.13, 0.5 + sway, 0.3), R: a.at(-0.13, 0.46 - sway, 0.3) } });
    }
    if (f.at(1.4)) f.hear('sjimp-klynk2', f.portal, 1, 4);
    if (f.at(1.8)) f.think('“Kiki! Bo!\nThey are locked up.”', 2.7);
  }, end(f) { f.bars?.removeFromParent(); f.bars?.geometry.dispose(); f.bars?.material.dispose(); f.bars = null; f.apes = []; } },
  // To små aper foran en dør av lys.
  { long: 4.6, go(f) {
    const { portal } = f;
    f.pip = f.hero({ x: portal.x - 0.55, z: portal.z + 1.7, heading: Math.PI, who: PIP });
    f.me = f.hero({ x: portal.x + 0.15, z: portal.z + 1.8, heading: Math.PI });
    f.stand(portal.x + 0.5, portal.z + 5.6, portal, 0.03);
    f.raise(f.ground(portal.x, portal.z + 5) + 0.75);
  }, play(f, t, delta) {
    if (f.at(0.8)) { f.aim(); f.tone.brass(0.9); f.game.sound.once('gjennom'); }
    f.tones = { drone: 0.6 * smooth(t, 0.8, 2) };
    for (const h of [f.pip, f.me]) if (h) { h.to = V(f.portal.x, f.floor + 0.9, f.portal.z); h.pose(delta, { high: 0.012 * Math.sin(t * 2 + h.x), mood: 'brave' }); }
    if (f.at(2)) f.think('“Now WE break in.”', 2.2);
  } },
];

export class AimFilm extends Cuts {
  // portal er midten av portalen på bakken.
  constructor(game, island, portal, done) {
    super(game, SHOTS, done, { clear: true });
    Object.assign(this, { island, portal, desk: island.console, floor: portal.y + 0.42, apes: [], guards: [] });
    this.tone = new FilmSound(game.sound);
    this.stage = new THREE.Group();
    game.world.group.add(this.stage);
    game.sound.prepare?.('spak', 'holo', 'sjimp-klynk2', 'knapp', 'horn', 'gjennom');
    // De ekte er ute av bildet så lenge.
    this.hid = [...island.friends.mates.map((m) => m.chimp.root), ...island.guards.flatMap((g) => [g.root, g.fan.mesh])].filter((o) => o.visible);
    loadGuards().then(({ f }) => { this.crew = f; }).catch((error) => { console.error(error); });
  }

  get mood() { return { tension: 0.25, hunted: false }; }

  ground(x, z) { return this.game.bane.groundAt(x, z); }

  arrive() {
    if (!this.shot) { this.island.sheathe(); for (const o of this.hid) o.visible = false; this.desk.group.visible = true; }
    super.arrive();
  }

  // Tre vakter som løper mot deg fra et sted.
  sends(x, z) {
    if (!this.crew) return;
    for (const [side, back] of [[-1.1, 0], [0.1, 1.3], [1.2, 0.5]]) {
      const g = new Figure(this.crew, outside, { own: true });
      g.uniforms.uSkin.value = 0.6;
      g.uniforms.uAura?.value.set(0.012, 0.009, 0.008);
      Object.assign(g, { x: x + side, z: z - back });
      g.play('Jakt', { speed: RUN / 3.1 });
      this.game.world.group.add(g.root);
      this.guards.push(g);
    }
  }

  charge(delta) {
    const { head } = this.game;
    for (const [i, g] of this.guards.entries()) {
      const way = Math.atan2(head.x - g.x, head.z - g.z);
      const far = Math.hypot(head.x - g.x, head.z - g.z);
      if (far > 1.6) { g.x += Math.sin(way) * RUN * delta; g.z += Math.cos(way) * RUN * delta; }
      g.root.position.set(g.x, this.ground(g.x, g.z), g.z);
      g.root.rotation.y = way;
      g.update(delta, head);
      g.step = (g.step ?? 0.1 * i) - delta;
      if (g.step < 0) { g.step = 0.32; this.hear('steg', g, 1, 8); }
    }
  }

  // Bo og Kiki bak gitteret.
  shows() {
    const { portal, floor: y } = this;
    this.apes = CELLS.map(([x, who, light]) => {
      const ape = this.hero({ x: portal.x + x, z: portal.z + 0.3, y, who, light: outside });
      ape?.chimp.figure.uniforms.uAura.value.set(...light);
      if (ape) ape.to = V(portal.x, y + 0.6, portal.z + 6);
      return ape;
    });
    const bars = [];
    for (let i = 0; i <= 12; i++) bars.push(new THREE.CylinderGeometry(0.011, 0.011, 1.3, 6).translate(-1.02 + 0.17 * i, 0.65, 0));
    for (const h of [0, 1.3]) bars.push(new THREE.BoxGeometry(2.1, 0.03, 0.03).translate(0, h, 0));
    this.bars = new THREE.Mesh(look.join(bars), new THREE.MeshBasicMaterial({ color: BLUE.clone().multiplyScalar(0.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.bars.position.set(portal.x, y - 0.03, portal.z + 0.62);
    this.bars.renderOrder = 6;
    this.stage.add(this.bars);
    this.picture(0);
  }

  // Bildet av cellene, fra 0 til 1.
  picture(much) {
    this.bars.visible = much > 0.02;
    this.bars.material.opacity = much;
    for (const [i, a] of this.apes.entries()) a?.chimp.root.scale.setScalar(CELLS[i][1].size * SMALL * Math.max(0.01, much));
  }

  // Portalen er stilt inn. Det skjer også når du hopper over filmen.
  aim() {
    if (this.aimed) return;
    this.aimed = true;
    this.game.unlock();
    this.game.shudder(0.7, 260);
  }

  play(delta) {
    super.play(delta);
    this.tone.update(delta, this.tones);
  }

  clean() { super.clean(); for (const g of this.guards.splice(0)) g.dispose(); }

  finish() {
    if (!this.over) this.aim();
    super.finish();
  }

  dispose() {
    if (this.over) return;
    super.dispose();
    this.tone.dispose();
    this.stage.removeFromParent();
    for (const o of this.hid) o.visible = true;
  }
}
