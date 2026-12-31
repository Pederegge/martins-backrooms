// Apene som bor i jungelen, slik du ser dem på turen i starten av historien: de bader og stuper i lagunen, bygger et nytt trehus,
// kaster kokosnøtter på halmfiguren ved borgen, trommer og danser rundt bålet, og sklir og spretter på lekene.
// Det er ingen film. De holder på rundt deg mens dere spretter forbi. Det er bare seks av dem, og de flytter seg til neste sted når du ikke ser dem.
// Når dere er oppe på utkikken, er de borte, så det bare er de fire vennene der når UFO-en kommer.
import * as THREE from 'three';
import { loadApes } from './ape.js';
import { ApeTown } from './apeby.js';
import { FIRE, GLADE, ground } from './villmark.js';
import { CAPS, SLIDES, along } from './lekekart.js';
import { PLAYERS } from './medspillere.js';
import { Pile } from './ruinlys.js';
import { gap } from './smaatt.js';
import { HEARTH, STRAW, UP, YARD } from './turvei.js';
import { Resident } from './villliv.js';

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const { min, max, sin, cos, PI, floor } = Math;

const SEEN = 21;             // lenger unna enn dette tegnes de ikke
const [AWAY, ASIDE] = [21, 0.2]; // de flytter seg når både stedet de er og det de skal til, er så langt unna, eller bak deg
export const HOUSE = { x: 39.2, z: 73.6, half: 1.8, h: GLADE.base + 2 }; // trehuset de bygger, i kanten av byggeplassen
const STACK = [41, 67.4];  // der plankene ligger
const DOLL = [54.22, 1.0, 78.1]; // magen på halmfiguren ved borgen, se villborg.js
const LOB = 0.75;            // sekunder en kokosnøtt er i lufta
const NUTS = 2;
const WATER = -0.45;
const DRUM = FIRE.x + cos(0.95) * 2.9;
const DRUMZ = FIRE.z + sin(0.95) * 2.9;

const on = (x, z, h = ground.at(x, z)) => ({ x, z, h });
const [CX, CZ, , CH] = CAPS[0];

// Hvem som gjør hva: fra hvilket stopp på turen, hva, hvor, og hvor de ser. Stoppene står i turvei.js.
const CAST = [
  [[0, 'splash', on(76.4, 50.7)], [YARD - 1, 'lob', on(58, 76.8), { at: DOLL }], [HEARTH - 1, 'glide', on(79.4, 88.4)]],
  [[0, 'splash', on(73.4, 50.6)], [YARD - 1, 'lob', on(57.2, 83), { at: DOLL, late: 0.9 }], [HEARTH - 1, 'spring', on(CX, CZ, ground.at(CX, CZ) + CH)]],
  [[0, 'plunge', on(81, 45.5, 0.5)], [YARD, 'dance', on(73.6, 83.6)]],
  [[0, 'hammer', on(HOUSE.x + 0.9, HOUSE.z - 0.9, HOUSE.h), { to: { x: HOUSE.x + 1.6, z: HOUSE.z - 1.5, h: HOUSE.h + 0.3 } }], [STRAW + 1, 'dance', on(72.3, 78.6)]],
  [[0, 'haul', on(...STACK)], [STRAW + 1, 'drum', on(DRUM + 0.5, DRUMZ + 0.7)]],
  [[0, 'hammer', on(HOUSE.x + 1.1, HOUSE.z - 2.6), { to: { x: HOUSE.x + 1.6, z: HOUSE.z - 1.9, h: GLADE.base + 0.7 } }], [STRAW + 1, 'warm', on(76.3, 77.2)]],
];

// Det de kan her, i tillegg til det de som bor her, kan fra før.
class Settler extends Resident {
  // Bærer en planke fra stabelen til huset, legger den fra seg og løper tilbake etter en ny.
  haul(delta, act) {
    const { chimp } = this;
    const [from, to] = [on(...STACK), on(HOUSE.x + 2.7, HOUSE.z - 1.6)];
    act.held = true;
    const long = gap(from, to);
    const t = (act.time * 1.5) % (2 * long + 1.6);
    const back = t > long + 0.8;
    const k = back ? 1 - min(1, (t - long - 0.8) / long) : min(1, t / long);
    chimp.x = from.x + (to.x - from.x) * k;
    chimp.z = from.z + (to.z - from.z) * k;
    chimp.ground = ground.at(chimp.x, chimp.z);
    const goal = back ? from : to;
    this.turn(delta, goal.x, goal.z, 7);
    const { load } = this.squad.life;
    load.visible = !back && this.chimp.root.visible;
    if (load.visible) {
      load.position.copy(this.at(0, 1.04, 0.05));
      load.rotation.set(0, chimp.heading + PI / 2, 0.05 * sin(this.time * 7));
    }
    return { moving: k > 0 && k < 1, hands: back ? undefined : { L: this.at(0.24, 0.98, 0.06), R: this.at(-0.24, 0.98, 0.06) } };
  }

  // Løper ut på brygga, stuper, plasker litt og spretter opp igjen.
  plunge(delta, act) {
    const { chimp } = this;
    act.held = true;
    const t = act.time % 7;
    const [edge, sea] = [on(81, 40.5, 0.5), on(79.4, 36.4, WATER)];
    const go = (a, b, k, up = 0) => { chimp.x = a.x + (b.x - a.x) * k; chimp.z = a.z + (b.z - a.z) * k; chimp.ground = a.h + (b.h - a.h) * k + 4 * up * k * (1 - k); this.turn(delta, b.x, b.z, 9); };
    const start = on(81, 45.5, 0.5);
    const wet = t > 2.7 && t < 5.4;
    if (wet !== act.wet) { act.wet = wet; this.squad.life.splash(V(sea.x, 0, sea.z), 1.4); }
    chimp.spin = 0;
    if (t < 1.7) { go(start, edge, t / 1.7); return { moving: true }; }
    if (t < 2.7) { const k = t - 1.7; go(edge, sea, k, 1.5); chimp.spin = 2 * PI * smooth(k, 0.1, 0.9); return { hands: { L: this.at(0.4, 0.9, 0.1), R: this.at(-0.4, 0.9, 0.1) } }; }
    if (wet) { chimp.ground = WATER; return this.splash(delta, act, this.eye); }
    const k = min(1, (t - 5.4) / 1.1);
    go(sea, start, k, 1.7);
    return { hands: { L: this.at(0.4, 0.8, 0.1), R: this.at(-0.4, 0.8, 0.1) } };
  }

  // Hamrer, men ser opp og vinker når du spretter forbi.
  hammer(delta, act) {
    const near = gap(this.eye, this) < 12 && act.time % 3.4 > 1.6;
    if (!near) { act.high = 0; return super.hammer(delta, act); }
    this.turn(delta, this.eye.x, this.eye.z, 9);
    act.high = 0.16 * Math.abs(sin(act.time * 8));
    return { look: this.eye, mood: 'laugh', hands: { R: this.at(-0.34 + 0.12 * sin(act.time * 13), 1, 0.12), L: this.at(0.3, 0.7, 0.15) } };
  }

  // Kaster en kokosnøtt på halmfiguren, og hopper av glede når den treffer.
  lob(delta, act) {
    this.turn(delta, act.at[0], act.at[2], 7);
    const t = (act.time + (act.late ?? 0)) % 2.6;
    const n = floor((act.time + (act.late ?? 0)) / 2.6);
    if (t > 0.72 && act.thrown !== n) { act.thrown = n; this.squad.commons.toss(this.at(-0.2, 1.05, 0.35), act.at); }
    const back = smooth(t, 0, 0.5) * (1 - smooth(t, 0.6, 0.78));
    const out = smooth(t, 0.6, 0.76) * (1 - smooth(t, 0.95, 1.3));
    const joy = t > 0.72 + LOB ? smooth(t, 0.72 + LOB, 1.7) * (1 - smooth(t, 2.25, 2.6)) : 0;
    act.high = 0.2 * joy * Math.abs(sin(act.time * 8));
    return { look: V(...act.at), mood: 'laugh', roll: 0.2 * back, hands: { R: this.at(-0.2 - 0.1 * back, 0.4 + 0.65 * max(back, out, joy), 0.2 - 0.35 * back + 0.35 * out), L: this.at(0.22, 0.4 + 0.6 * joy, 0.24 + 0.1 * back) } };
  }

  // Trommer ved bålet, to lette og et tungt.
  drum(delta, act) {
    this.turn(delta, FIRE.x, FIRE.z, 6);
    const t = act.time * 4.4;
    const n = floor(t);
    const [hit, side] = [1 - Math.abs(2 * (t - n) - 1), n % 2 ? 1 : -1];
    if (n !== act.last && n % 4 !== 3) this.squad.commons.sound('kokos', [DRUM, 1.6, DRUMZ], n % 4 ? 0.5 : 0.9, n % 4 ? 0.85 : 0.5);
    act.last = n;
    const hand = (s) => this.at(s * 0.16, 0.42 + (s === side ? 0.32 * hit : 0.1), 0.42);
    return { look: this.eye, mood: 'laugh', roll: 0.1 * sin(t * PI / 2), hands: { L: hand(1), R: hand(-1) } };
  }

  // Ned rutsjebanen med armene i været, om og om igjen.
  glide(delta, act) {
    const { chimp } = this;
    const [slide] = SLIDES;
    act.held = true;
    act.far = (act.far ?? slide.long * 0.42) + delta * slide.pace * 0.75;
    if (act.far > slide.long + 9) act.far = slide.long * 0.42;
    const far = min(act.far, slide.long - 0.1);
    const p = along(slide, far, act.p ??= V());
    const q = along(slide, min(far + 0.8, slide.long), act.q ??= V());
    chimp.x = p.x;
    chimp.z = p.z;
    chimp.ground = p.y + 0.06;
    if (act.far < slide.long) this.turn(delta, q.x, q.z, 14);
    const up = 0.85 + 0.1 * sin(act.time * 13);
    return { mood: 'laugh', hands: { L: this.at(0.34, up, 0.1), R: this.at(-0.34, up, 0.1) } };
  }
}

export class Commons {
  constructor(chapter) {
    const { game, bane, group, tag } = chapter;
    Object.assign(this, { chapter, game, bane, tag, cast: [], flying: [] });
    tag.commons = this;
    this.house = this.build();
    this.nuts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 1), new THREE.MeshLambertMaterial({ color: '#7a4a26' }), NUTS);
    this.nuts.count = 0;
    this.nuts.frustumCulled = false;
    group.add(this.house, this.nuts);
    this.city = new ApeTown(chapter);
    this.fetch();
  }

  // Én om gangen, så det ikke hakker.
  async fetch() {
    for (const [i, roles] of CAST.entries()) {
      const who = PLAYERS[i];
      const file = await loadApes(who.ape).catch((error) => { console.warn(who.ape, error); });
      if (this.gone) return;
      if (file) (this.waiting ??= []).push([file, who, roles]);
    }
  }

  admit() {
    const [file, who, roles] = this.waiting.shift();
    const b = new Settler(this.tag, file, who, { x: roles[0][2].x, z: roles[0][2].z });
    Object.assign(b, { roles, secret: true, risen: 1, part: null }); // navnene deres er bare i leken
    b.inked(false);
    this.cast.push(b);
    this.game.cold = true;
  }

  // Trehuset som er halvferdig: stolper, gulv, to vegger på vei opp, en stige og en stabel med planker.
  build() {
    const pile = new Pile();
    const { x, z, half: w, h } = HOUSE;
    const low = GLADE.base - 0.2;
    const [WOOD, PALE] = [[1.05, 0.85, 0.62], [1.5, 1.2, 0.82]];
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pile.rod([x + a * w, low, z + b * w], [x + a * w, h + (a < 0 ? 1.9 : 1.1), z + b * w], 0.09, WOOD, 7);
    for (const s of [-1, 1]) pile.rod([x + s * w, h - 0.12, z - w - 0.2], [x + s * w, h - 0.12, z + w + 0.2], 0.08, WOOD, 6);
    for (let i = 0; i < 12; i++) if (i !== 9) pile.box([x, h - 0.03, z - w + 0.17 + i * 0.333], [2 * w + 0.3 + 0.2 * sin(i * 5), 0.06, 0.3], { tint: i % 3 ? WOOD : PALE, seed: i });
    for (let i = 0; i < 5; i++) pile.box([x - w, h + 0.2 + i * 0.3, z + (i > 2 ? 0.6 : 0)], [0.06, 0.26, 2 * w - (i > 2 ? 1.4 : 0)], { tint: i % 2 ? PALE : WOOD, seed: i + 3 });
    for (let i = 0; i < 2; i++) pile.box([x - 0.3 * i, h + 0.2 + i * 0.3, z + w], [2 * w - 0.6 * i, 0.26, 0.06], { tint: i ? PALE : WOOD, seed: i + 8 });
    for (const s of [0, 0.5]) pile.rod([x + w + 0.75, low, z - 0.2 + s], [x + w + 0.08, h + 0.35, z - 0.2 + s], 0.045, PALE, 6); // stigen
    for (let i = 1; i < 7; i++) { const k = i / 7; const u = x + w + 0.75 - 0.67 * k; const v = low + (h + 0.35 - low) * k; pile.rod([u, v, z - 0.25], [u, v, z + 0.35], 0.035, PALE, 5); }
    for (let i = 0; i < 7; i++) pile.box([STACK[0] - 1.2 + 0.1 * sin(i * 4), GLADE.base + 0.06 + 0.09 * floor(i / 2), STACK[1] - 0.2 + (i % 2) * 0.3], [2.2, 0.08, 0.26], { tint: i % 3 ? PALE : WOOD, turn: new THREE.Matrix4().makeRotationY(0.2 + 0.08 * sin(i * 3)), seed: i + 11 });
    this.bane.lay({ x0: x - w, z0: z - w, x1: x + w, z1: z + w, h0: h, h1: h, along: 'x', solid: false, kind: 'dekk' });
    return pile.mesh(this.bane.scenery.mats.wood);
  }

  sound(name, at, level, rate) { if (Math.hypot(at[0] - this.game.head.x, at[2] - this.game.head.z) < 22) this.game.sound?.from(name, at, { level, rate, reach: 5 }); }

  toss(from, to) { if (this.flying.length < NUTS) this.flying.push({ from: from.clone(), to: V(to[0], ground.at(to[0], to[2]) + to[1], to[2]), t: 0 }); }

  nutsUpdate(delta) {
    const [m, p] = [new THREE.Matrix4(), V()];
    for (const n of this.flying) {
      n.t += delta / LOB;
      if (n.t >= 1) { this.sound('kokos', n.to.toArray(), 0.8, 0.8); this.game.world.puffs?.ring(n.to.x, n.to.y, n.to.z, 0.3, { many: 4, size: 0.25, seconds: 0.6, up: 0.4 }); }
    }
    this.flying = this.flying.filter((n) => n.t < 1);
    this.flying.forEach((n, i) => { p.lerpVectors(n.from, n.to, n.t).y += 3.2 * n.t * (1 - n.t); this.nuts.setMatrixAt(i, m.makeRotationX(n.t * 9).setPosition(p)); });
    this.nuts.count = this.flying.length;
    this.nuts.instanceMatrix.needsUpdate = true;
  }

  // Ser du ikke dette stedet nå?
  unseen(p) {
    const { head, forward } = this.game;
    const far = gap(p, head);
    return far > AWAY || ((p.x - head.x) * forward.x + (p.z - head.z) * forward.z) / (far || 1) < ASIDE;
  }

  update(delta, stop) {
    if (this.waiting?.length) this.admit();
    const up = stop >= UP;
    this.city.update(delta, stop <= UP + 1); // de blir med til dere er inne i løvet
    this.house.visible = stop > 1 && stop <= STRAW + 1;
    for (const m of [this.tag.life.raft, this.tag.life.heap]) m.visible = stop <= 2; // flåten på stranda
    this.nuts.visible = !up && this.flying.length > 0;
    if (!up) this.nutsUpdate(delta);
    for (const b of this.cast) {
      const next = b.roles.filter(([from]) => stop >= from).at(-1);
      if (b.part !== next && (!b.part || stop > next[0] + 2 || (this.unseen(b) && this.unseen(next[2])))) this.move(b, next);
      const far = gap(b, this.game.head);
      b.chimp.root.visible = !up && far < SEEN;
      if (!b.chimp.root.visible && far > SEEN || up) { b.plate.visible = false; if (b.part[1] === 'haul') this.tag.life.load.visible = false; continue; }
      const [, act, , more] = b.part;
      b.update(delta, this.game.head, { x: b.x, z: b.z, act, more: { ...more, ...(act === 'spring' && { cap: { x: CX, z: CZ, h: ground.at(CX, CZ) + CH, hit: () => this.chapter.bounce.hit({ x: CX, z: CZ }) }, left: Infinity }) } });
    }
  }

  // Til det neste stedet.
  move(b, part) {
    const [, , at] = part;
    b.leave();
    b.part = part;
    if (this.tag.life.load.visible) this.tag.life.load.visible = false;
    Object.assign(b.chimp, { x: at.x, z: at.z, ground: at.h, spin: 0 });
    b.was = at.h;
  }

  dispose() {
    this.gone = true;
    this.city.dispose();
    for (const m of [this.house, this.nuts]) { m.removeFromParent(); m.geometry.dispose(); }
    this.nuts.material.dispose();
  }
}

