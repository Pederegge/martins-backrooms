// Build to survive: jungelen for deg selv, med en kjempebanan å passe på. Om dagen samler du og bygger, og om natten kommer horden.
// Klarer du natten, blir den neste verre. Er bananen spist opp, er det slutt. Byggingen er i hytte.js, horden i horde.js og våpnene i smie.js.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { PART, SHAPES } from './byggedeler.js';
import { rich } from './dagslys.js';
import { Secret } from './hemmelig.js';
import { Horde } from './horde.js';
import { Hut } from './hytte.js';
import { Marks } from './kokos.js';
import { beat, giveBack, setAside } from './moduser.js';
import { did } from './oppgaver.js';
import { note } from './funn.js';
import { Pile, air, grit } from './ruinlys.js';
import { Slings } from './slenge.js';
import { Smithy } from './smie.js';
import { Bounce } from './sprett.js';
import { enter, openList } from './toppliste.js';
import { FIRE, MUSHROOMS, ROPES, wildMap } from './villmark.js';
import { GONG, Nightfall } from './villnatt.js';
import { Critters } from './villdyr.js';
import { Gathering, Stuff } from './villsanking.js';
import { Plank } from './villskilt.js';
import { night } from './villstoff.js';

const KEY = 'overlev';
const GATE = { x: 21, y: 38, turn: 3 };
const START = { x: 18, y: 34, turn: 3 };
const STOCK = [36, 16, 8];
const GIFT = [14, 8, 6];  // det du får for hver natt du klarer
const WHOLE = 100;        // så mye tåler bananen
const HEARTS = 5;         // så mange slag tåler du før du går i bakken
const MEND = 14;          // sekunder uten et slag før du får et hjerte tilbake
const SAFE = 1.6;         // sekunder du er i fred etter et slag
const AWAKE = 6;          // sekunder du er i fred når du har vært nede
const DOWN = 12;          // så mye mister bananen når du går i bakken
const PACE = 2.9;         // så mye fortere går dagen her enn ellers i jungelen
const LEAP = 14;           // så langt kan bananen hoppe til et høyere gulv
const [DUSK, NIGHT, DAWN] = [4, 5, 6]; // stegene i DAY i villnatt.js
const HOME = { x: 27, z: 67.1 }; // der bananen står når du begynner

// Slik er borgen første gang: et dekk rundt treet, med stige, lykt og arbeidsbenk, og noen pigger foran.
const FIRST = [
  ...[11, 12, 13].flatMap((i) => [32, 33].map((j) => ['gulv', i, j, 2, 0])),
  ['stige', 14, 32, 0, 1], ['lykt', 11, 33, 2, 0], ['benk', 15, 34, 0, 0],
  ['rekkverk', 11, 32, 2, 0], ['rekkverk', 12, 32, 2, 0], ['rekkverk', 13, 32, 2, 0], ['rekkverk', 11, 32, 2, 1], ['pigger', 14, 33, 0, 0],
];

export const map = () => wildMap({ name: 'Build to survive', key: KEY, start: START, gate: GATE, chapter: (quest) => new Survival(quest) });

export class Survival extends Secret {
  constructor(quest) {
    const { bane } = quest;
    bane.trunks = [];
    super(quest, { hello: '', nuggets: [], slings: { list: ROPES, ...bane.vines } });
    this.hello = 'Guard the golden coconut!\nMonsters come at night.';
    setAside(quest);
    openList(KEY);
    this.night = new Nightfall(this, (step) => (step === NIGHT ? 0 : PACE));
    this.stuff = new Stuff({ kept: false, start: STOCK });
    const middle = (c) => [(c.x + 0.5) * CELL, (c.y + 0.5) * CELL];
    this.hut = new Hut(this, { size: 99 }, this.stuff, { kept: false, first: FIRST, clear: [[...middle(GATE), 3], [FIRE.x, FIRE.z, 2.6], [GONG.x, GONG.z, 1.8]] });
    this.gathering = new Gathering(this, this.stuff);
    this.stuff.onChange = () => { if (this.hut.on) this.hut.drawBoard(); };
    this.core = { x: HOME.x, z: HOME.z, h: 3, fall: 0 };
    this.horde = new Horde(this, { hut: this.hut, core: this.core, onCore: (much, foe) => this.bitten(much, foe), onPlayer: (foe) => this.wounded(foe), onFell: (foe) => this.beaten(foe) });
    this.smithy = new Smithy(this, { stuff: this.stuff, hut: this.hut, gathering: this.gathering, horde: this.horde });
    this.marks = new Marks(this.group);
    this.critters = new Critters(this, { herd: false });
    this.plank = new Plank(this.game, this.group);
    this.bounce = new Bounce(this.game, bane, {
      targets: [...bane.all].filter((t) => t.bounce),
      hit: ({ x, z }) => { const i = MUSHROOMS.findIndex(([a, b]) => a === x && b === z); if (i >= 0) bane.scenery.mushrooms.hit(i, air.uTime.value); },
    });
    this.makeCore();
    this.hang(this.hut.swings);
    this.relamp();
    this.begin(true);
  }

  // --- Bananen ---

  makeCore() {
    const { plank } = this.bane.scenery;
    const p = new Pile();
    // Et rede av bambus og blader, med bananen stående oppi.
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; p.tube([Math.cos(a) * 0.5, 0.07 + 0.05 * (i % 2), Math.sin(a) * 0.5], [Math.cos(a + 0.62) * 0.5, 0.14 + 0.05 * (i % 2), Math.sin(a + 0.62) * 0.5], 0.045, i % 3 ? [1.35, 1.1, 0.5] : [0.8, 1.2, 0.4], 7); }
    const nest = p.mesh(rich(grit(plank, { pale: 0.86, bright: 2.7 }), { relief: 0.02, moss: 0.05, worn: 0.25 }));
    const g = new Pile();
    SHAPES.gull(g);
    const gold = g.geometry();
    gold.computeBoundingBox();
    const size = gold.boundingBox.getSize(new THREE.Vector3());
    const big = 1.35 / Math.max(size.x, size.y, size.z);
    this.banana = new THREE.Mesh(gold, rich(grit(plank, { pale: 1, bright: 3.4 }), { relief: 0.004, moss: 0, worn: 0.05 }));
    this.banana.scale.setScalar(big);
    this.banana.position.y = 0.82;
    this.statue = new THREE.Group();
    this.statue.add(nest, this.banana);
    // Streken over viser hvor mye som er igjen.
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.13), new THREE.ShaderMaterial({
      uniforms: { uLeft: { value: 1 }, uHit: { value: 0 } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uLeft, uHit; varying vec2 vUv; void main() {
        vec2 p = abs(vUv - 0.5) * vec2(1.1, 0.13); float edge = length(max(p - vec2(0.55 - 0.065, 0.0), 0.0)); if (edge > 0.065) discard;
        vec3 full = mix(vec3(0.85, 0.16, 0.06), vec3(1.0, 0.72, 0.1), smoothstep(0.15, 0.6, uLeft));
        vec3 c = edge > 0.05 ? vec3(0.03, 0.02, 0.01) : vUv.x < 0.045 + 0.91 * uLeft ? full * (0.8 + 0.4 * vUv.y) + uHit * 0.5 : vec3(0.09, 0.06, 0.04);
        gl_FragColor = vec4(c, 0.95); }`,
    }));
    bar.position.y = 1.85;
    bar.renderOrder = 13;
    this.bar = bar;
    this.statue.add(bar);
    this.group.add(this.statue);
  }

  // Når det skumrer, hopper bananen opp på det høyeste gulvet du har bygget i nærheten, så det lønner seg å bygge i høyden.
  hoist() {
    const { core, hut } = this;
    let best = null;
    for (const p of hut.parts.values()) {
      if (PART[p[0]].at !== 'gulv' || hut.topped(p)) continue;
      const [x, y, z] = p.pose.at;
      const far = Math.hypot(x - core.x, z - core.z);
      if (far > LEAP || y < core.h + 0.6 || (best && y < best.y + 0.2 && (y < best.y - 0.2 || far > best.far))) continue;
      best = { x, y, z, far };
    }
    if (!best) return;
    core.hop = { x: core.x, z: core.z, h: core.h, to: best, time: 0 };
    core.fall = 0;
    this.game.sound?.from('sjimp-glad', [core.x, core.h, core.z], { level: 0.9, rate: 1.3, reach: 9 });
    this.game.say('The coconut jumps\nto your highest floor!', 3.5);
  }

  hop(delta) {
    const { core } = this;
    const { hop } = core;
    hop.time = Math.min(1, hop.time + delta / 1.3);
    const t = hop.time;
    const top = Math.max(1.5, hop.to.y - hop.h) + 1;
    core.x = hop.x + (hop.to.x - hop.x) * t;
    core.z = hop.z + (hop.to.z - hop.z) * t;
    core.h = hop.h + (hop.to.y - hop.h) * t + 4 * (top - (hop.to.y - hop.h) / 2) * 0.5 * t * (1 - t);
    if (t < 1) return;
    core.h = hop.to.y;
    core.hop = null;
    this.horde.dust(core.x, core.h, core.z, 1);
  }

  // Bananen står på det som er under den. Ryker det, faller den.
  settleCore(delta) {
    const { core, statue, bar, game } = this;
    if (core.hop) this.hop(delta);
    this.probe = (this.probe ?? 0) - delta;
    if (this.probe < 0 && !core.fall && !core.hop) {
      this.probe = 0.25;
      const h = this.horde.ways.floor(core.x, core.z, core.h);
      if (h < core.h - 0.25) { core.to = h; core.from = core.h; core.fall = 0.01; game.sound?.from('knirk', [core.x, core.h, core.z], { level: 1.2, rate: 0.7, reach: 9 }); } else core.h = h;
    }
    if (core.fall) {
      core.fall += delta * 9;
      core.h = Math.max(core.to, core.h - core.fall * delta);
      if (core.h === core.to) { core.fall = 0; this.bitten(Math.min(30, 3 + 3 * (core.from - core.to))); game.sound?.from('kroppsfall', [core.x, core.h, core.z], { level: 1.3, rate: 0.7, reach: 9 }); this.horde.dust(core.x, core.h, core.z, 1.2); if (this.health > 0) game.say('The coconut fell!', 3); }
    }
    this.shiver = Math.max(0, (this.shiver ?? 0) - delta * 2.5);
    statue.position.set(core.x, core.h, core.z);
    this.banana.rotation.y = this.time * 0.5;
    this.banana.rotation.z = 0.2 * this.shiver * Math.sin(this.time * 34);
    bar.lookAt(game.head.x, bar.getWorldPosition(new THREE.Vector3()).y, game.head.z);
    bar.material.uniforms.uLeft.value += (this.health / WHOLE - bar.material.uniforms.uLeft.value) * Math.min(1, delta * 8);
    bar.material.uniforms.uHit.value = this.shiver;
  }

  bitten(much, foe = null) {
    if (this.over || this.health <= 0) return;
    this.health = Math.max(0, this.health - much);
    this.shiver = 1;
    const { core, game } = this;
    if (foe) game.sound?.from('bit', [core.x, core.h + 0.8, core.z], { level: 1, rate: 0.9 + 0.2 * Math.random(), reach: 8 });
    if (this.health > 0 && this.time - (this.warned ?? -99) > 14) { this.warned = this.time; game.say('They are eating the coconut!', 2.5); }
    if (this.health <= 0) this.lost();
  }

  // --- Runden ---

  begin(first = false) {
    Object.assign(this, { nights: 0, health: WHOLE, hearts: HEARTS, state: 'dag', played: 0, over: false, calm: 0, hit: 0, warned: -99 });
    this.horde.clear();
    this.horde.felled = 0;
    Object.assign(this.core, { ...HOME, h: 3, fall: 0, hop: null });
    if (first) return;
    this.hut.rebuild(FIRST);
    this.stuff.stock.splice(0, 3, ...STOCK);
    this.stuff.onChange();
    this.smithy.reset();
    this.night.jump(0);
  }

  // Natten er over når den siste er slått.
  survived() {
    const { game } = this;
    this.nights++;
    this.state = 'morgen';
    this.night.jump(DAWN);
    this.stuff.give(GIFT.map((n) => n + 2 * this.nights));
    this.health = Math.min(WHOLE, this.health + 25);
    this.hearts = HEARTS;
    this.better = beat(KEY, { night: this.nights }) || this.better;
    did('overlevd', this.nights);
    game.sound?.once('jubel');
    game.say(`Night ${this.nights} done!\nMore materials for you.`, 5);
  }

  lost() {
    const { game, nights } = this;
    this.over = true;
    game.sound?.from('kroppsfall', [this.core.x, this.core.h, this.core.z], { level: 1.3, rate: 0.6, reach: 9 });
    const place = this.list();
    const words = `${this.better ? 'New record!' : place ? `Number ${place} on the list!` : 'The coconut is gone!'}\n${nights} ${nights === 1 ? 'night' : 'nights'}. Try again!`;
    this.better = false;
    // Alt begynner på nytt mens det er mørkt.
    this.safe = this.starting;
    this.fall();
    this.after = () => { this.begin(); game.say(words, 7); };
  }

  list() { return enter(KEY, { night: this.nights, felled: this.horde.felled, time: this.played }); }

  // Noen slo deg, eller en stein traff.
  wounded(foe) {
    const { game } = this;
    if (this.hit > 0 || this.over || game.trip) return;
    this.hit = SAFE;
    this.calm = 0;
    this.hearts--;
    game.shudder?.(1, 200);
    const { x, y, z } = game.head;
    game.sound?.from('stot', [x, y - 0.3, z], { level: 1, rate: 0.8, reach: 3 });
    if (this.hearts > 0) { game.say(this.hearts === 1 ? 'One heart left!\nGet away!' : `${this.hearts} hearts left`, 2); return; }
    if (foe) foe.rest = 2;
    this.hearts = HEARTS;
    this.safe = this.shelter();
    this.fall('Knocked out!');
    this.hit = AWAKE;
    this.bitten(DOWN);
  }

  // Et gulv du har bygget uten noen i nærheten, helst høyt oppe. Finnes det ikke, våkner du der du begynte.
  shelter() {
    let best = null;
    for (const p of this.hut.parts.values()) {
      if (PART[p[0]].at !== 'gulv' || this.hut.topped(p)) continue;
      const [x, y, z] = p.pose.at;
      if (this.horde.ways.floor(x, z, y) < y - 0.3 || !this.horde.ways.open(x, z, y)) continue;
      const near = Math.min(...this.horde.foes.filter((f) => f.there).map((f) => Math.hypot(f.x - x, f.z - z) + 2 * Math.abs(f.h - y)), 9);
      const score = near + 0.3 * y;
      if (near > 4 && (!best || score > best.score)) best = { x, z, h: y, score };
    }
    return best ?? this.starting;
  }

  beaten(foe) {
    const { x, z, h } = foe;
    note(`monster-${foe.kind}`); // til samleboka
    this.marks.show(new THREE.Vector3(x, h + 1.4 * foe.size, z), '+1', '#ffe27a', this.game.head);
    this.stuff.give(foe.breed.boss ? [8, 6, 8] : [1, 1, 0]);
  }

  // Treff med klubba eller spydet: stedet det traff, og veien det svingte.
  smite(at, way, far, force) {
    const foe = this.horde.at(at, far);
    if (!foe) return false;
    const push = new THREE.Vector3(way.x, 0, way.z).normalize();
    foe.hurt((this.gathering.sharp ? 2 : 1) * (force > 1.1 ? 1.5 : 1), push, 1);
    this.struck(at);
    this.game.shudder?.(0.9, 90, 'R');
    return true;
  }

  struck(at) {
    this.game.spark?.(at, 6);
    this.game.sound?.from('kokos', at.toArray(), { level: 1, rate: 0.8, reach: 5 });
  }

  // --- Det resten av spillet spør om ---

  get mood() {
    const fight = this.state === 'natt' && !this.over;
    return { tension: fight ? 0.55 : 0.12 + 0.3 * night.value, hunted: fight && this.horde.near(this.game.head, 13), heat: Math.min(1, this.nights / 8) };
  }

  get lines() {
    const banana = `coconut ${Math.ceil(this.health)}`;
    if (this.state === 'natt') return [banana, `${this.horde.left} left`];
    const s = Math.ceil(this.night.daylight);
    return [`Day ${this.nights + 1} ${banana}`, s ? `Dark in ${s}` : this.state === 'morgen' ? 'Well done' : 'Get ready'];
  }

  // Hjertene er livene på klokka.
  get hearts() { return this.quest.lives; }

  set hearts(n) { this.quest.lives = n; }

  // Er det noen å slå på i nærheten?
  get wary() { return this.state === 'natt' && !this.smithy.drawn && this.horde.near(this.game.head, 12); }

  armedWith() { return this.smithy.drawn && !this.gathering.wanted; }

  get building() { return this.hut.on; }

  get shut() { return ''; }

  get done() { return null; }

  hang(swings) {
    if (!this.hut) return;
    const { slings } = this;
    slings.drop(false);
    slings.dispose();
    for (const m of [slings.mesh, slings.grips]) { m?.removeFromParent(); m?.geometry.dispose(); }
    this.game.slings = this.slings = new Slings(this.game, this.group, [...ROPES, ...swings], this.bane.vines);
  }

  relamp() { if (this.hut) this.night.relamp(this.hut.lights); }

  relit() { for (const f of this.horde?.foes ?? []) f.m.figure.samples = null; }

  rebuilt(x, z) { const [i, j] = [Math.floor(x / CELL), Math.floor(z / CELL)]; this.horde?.ways.forget(i - 1, j - 1, i + 1, j + 1); }

  built() { did('bygd'); }

  // --- Knappene ---

  pressUse() { if (!this.hut.on && this.night.near) this.night.strike(); else this.hut.toggle(); }

  pressNext() { if (this.hut.on) this.hut.spin(); else this.smithy.swap(); return true; }

  pressSwing() { return this.hut.place() || this.smithy.click() || this.gathering.click(); }

  pressFire() { return this.hut.remove() || this.smithy.pull(); }

  armed(delta, hands, camera) {
    let down = false;
    for (const s of this.game.renderer.xr.getSession?.()?.inputSources ?? []) if (s.handedness === 'right') down = Boolean(s.gamepad?.buttons[0]?.pressed);
    if (down && !this.down) this.hut.place();
    this.down = down;
    this.smithy.carry(delta, hands, camera);
    this.gathering.carry(delta, hands, camera, this.hut.on);
    this.hut.update(delta, hands, camera, down);
  }

  update(delta) {
    const { game, bane } = this;
    bane.gather(game.head.x, game.head.z, game.inVR ? undefined : game.head.y);
    super.update(delta);
    this.bounce.update(delta);
    this.starting ??= { ...this.safe };
    this.night.update(delta);
    this.gathering.update(delta);
    this.marks.update(delta);
    this.horde.update(delta);
    this.settleCore(delta);
    this.critters.update(delta);
    // Skiltet kommer når noe er nytt, og står framme når du er hos bananen.
    const dark = this.state === 'dag' && Math.ceil(this.night.daylight);
    this.plank.update(delta, {
      lines: this.lines, hearts: Math.max(0, this.hearts), most: HEARTS, news: `${this.state} ${this.hearts} ${Math.ceil(this.health / 10)} ${this.state === 'natt' ? this.horde.left : dark && dark < 16}`,
      keep: Math.hypot(game.head.x - this.core.x, game.head.z - this.core.z) < 2.2 && Math.abs(game.head.y - this.core.h) < 3,
    });
    this.hit = Math.max(0, this.hit - delta);
    // Det blir mørkt midt i fallet. Da settes alt opp på nytt.
    if (this.after && (!game.trip || game.trip.moved)) { this.after(); this.after = null; }
    if (this.over) return;
    this.played += delta;
    this.calm += delta;
    if (this.calm > MEND && this.hearts < HEARTS) { this.calm = 0; this.hearts++; }
    const { step } = this.night;
    if (this.state === 'morgen' && step === 0) this.state = 'dag';
    if (this.state === 'dag' && step === DUSK - 1 && this.before < DUSK - 1) this.hoist();
    this.before = step;
    if (this.state === 'dag' && step >= DUSK && step <= NIGHT && this.horde.ready) {
      this.state = 'natt';
      this.horde.send(this.nights + 1);
      game.sound?.once('horn');
      game.say(`Night ${this.nights + 1}\nHere they come!`, 4);
    }
    if (this.state === 'natt' && step === NIGHT && !this.horde.left) this.survived();
    this.quest.refresh?.();
  }

  leave() {
    if (!this.over) this.list();
    this.bane.tick = null;
    this.bounce.leave();
    this.night.leave();
    this.horde.dispose();
    this.smithy.dispose();
    this.hut.dispose();
    this.gathering.dispose();
    this.marks.dispose();
    this.critters.dispose();
    this.plank.dispose();
    giveBack(this.quest);
    super.leave();
  }
}

