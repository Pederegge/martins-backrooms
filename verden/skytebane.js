// Skytebanen i kokosnøttmodusen: en lysning i jungelen med blinker på alle avstander, og alle skyte- og kastevåpnene i spillet på rekke. Ingenting går tomt, og det er ingen klokke.
// Våpnene er de samme som i Gun Ape PvP, så kapittelet bygger på Duel i gullape.js. Banen heter skyting i duellbaner.js.
// Man kommer hit fra valget ved portalen, eller ved å treffe skiltet på dekket i kokos.js.
import * as THREE from 'three';
import { LOADS } from '../monstre/ladninger.js';
import { passes } from '../monstre/blaster.js';
import { build } from './duellbaner.js';
import { Duel } from './gullape.js';
import { GOLD, Pickups, Sign, lightAt, lit } from './duellting.js';
import { DUEL as D } from './lett.js';
import { Pile } from './ruinlys.js';
import { Endless, SandNet } from './sandkasse.js';
import * as style from './tavlestil.js';
import { DIM, ON, write } from './teknikk.js';
import { put } from './valg.js';

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const [REACH, ARM] = [1.15, 0.5];  // så nær et bord må du stå, eller holde hånden, for å ta våpenet
const R = 0.52;                    // så store er blinkene
const [DOWN, UP] = [1.5, 0.45];    // sekunder en truffet blink ligger, og så lenge bruker den på å reise seg

// Våpnene på bordene, fra venstre. hold er det i høyre hånd, og load er det pistolen lades med.
const LEFT = { vr: 'LEFT TRIGGER', screen: 'CLICK' };
const RIGHT = { vr: 'RIGHT TRIGGER', screen: 'E' };
const THROW = { vr: 'HOLD RIGHT TRIGGER. LET GO', screen: 'E' };
const WEAPONS = [
  { kind: 'syre', load: 'syre', name: 'ACID', how: LEFT, tip: 'LEAVES A PUDDLE' },
  { kind: 'strom', load: 'strom', name: 'SHOCK', how: LEFT, tip: 'JUMPS TO THE NEXT ONE' },
  { kind: 'ild', load: 'ild', name: 'FIRE', how: LEFT, tip: 'KEEPS BURNING' },
  { kind: 'ammo', load: null, name: 'BLASTER', how: LEFT, tip: 'HOLD FOR A BIG SHOT' },
  { kind: 'nuts', hold: 'nuts', name: 'COCONUT', how: THROW, tip: 'BOOM WHEN IT HITS' },
  { kind: 'pines', hold: 'pines', name: 'PINEAPPLE BOMB', how: THROW, tip: 'TAKES ALL AROUND IT' },
  { kind: 'spears', hold: 'spears', name: 'SPEAR', how: THROW, tip: 'FAST AND STRAIGHT' },
  { kind: 'bow', hold: 'arrows', name: 'BOW', how: { vr: 'GRAB THE STRING. PULL. LET GO', screen: 'HOLD CLICK. LET GO' }, tip: 'PULL FAR, SHOOT FAR' },
  { kind: 'bazooka', hold: 'rockets', name: 'BAZOOKA', how: RIGHT, tip: 'STAND BACK!' },
];
const ROW = { x: 33, z: 41.6, apart: 1.55, high: 0.5 };
const tableAt = (i) => ({ x: ROW.x + (i - (WEAPONS.length - 1) / 2) * ROW.apart, z: ROW.z });

// Blinkene: stedet, og hvor langt til siden de glir. De bak stokken står på høyere stolper.
const TARGETS = [[29.6, 36], [36.2, 35.2], [33, 33.4, 1.6], [27.2, 32], [38.6, 31.6], [30.8, 25.4], [35.4, 24.6], [33, 20.4, 2.4], [28.8, 18.6], [36.6, 16.4]];

export async function map() {
  const bane = await build('skyting');
  Object.assign(bane, { key: 'kokos', name: 'Gun range' });
  bane.chapter = (quest) => new Range(quest);
  return bane;
}

// Skiven er malt i ringer og står på en stolpe. Origo er midt i skiven, og foten er så langt ned.
function disc(foot, moving) {
  const pile = new Pile();
  const put = (z) => new THREE.Matrix4().makeTranslation(0, 0, z);
  pile.add(new THREE.CylinderGeometry(R + 0.04, R + 0.04, 0.07, 28).rotateX(Math.PI / 2), put(-0.04), [0.55, 0.36, 0.2], 0.5);
  const paint = moving ? [0.25, 0.75, 1.9] : [2.2, 0.26, 0.14];
  [paint, [2, 1.8, 1.45], paint, [2.5, 1.6, 0.25]].forEach((tint, i) => pile.add(new THREE.CircleGeometry(R * (1 - i / 4), 28), put(i * 0.006), tint, 0.5));
  pile.rod([0, -foot, -0.1], [0, -0.1, -0.1], 0.05, [0.75, 0.55, 0.36], 7);
  return pile.geometry();
}

// En blink står i den samme lista som apene i Gun Ape PvP, så alle våpnene treffer den på sin vanlige måte.
class Dummy {
  constructor(range, [x, z, slide = 0], i) {
    const foot = z < 29 ? 1.75 : 1.2;
    Object.assign(this, { range, id: `blink${i}`, dummy: true, home: x, slide, foot, floor: range.floor(x, z), fell: 0, clock: i * 1.7, safe: false, gold: false, speed: V(0, 0, 0) });
    this.at = { x, y: this.floor, z };
    this.chest = V(x, this.floor + foot, z);
    this.mesh = new THREE.Mesh(disc(foot, slide > 0), range.paint);
    this.mesh.rotation.order = 'YXZ';
    range.group.add(this.mesh);
  }

  get low() { return this.chest.y - R; }

  get top() { return this.chest.y + R; }

  get down() { return this.fell > 0; }

  hit() { this.fell = DOWN + UP; }

  update(delta) {
    this.fell = Math.max(0, this.fell - delta);
    const before = this.at.x;
    if (this.slide) { this.clock += delta; this.at.x = this.home + this.slide * Math.sin(this.clock * 0.9); }
    if (delta > 0) this.speed.set((this.at.x - before) / delta, 0, 0);
    this.chest.x = this.at.x;
    // Den vipper bakover om foten.
    const back = this.fell > UP ? 1 - (this.fell - UP) / DOWN : this.fell / UP;
    const lean = 1.5 * (this.fell > UP ? smooth(back, 0, 0.14) : smooth(back, 0, 1));
    this.mesh.position.set(this.at.x, this.floor + this.foot * Math.cos(lean), this.at.z - this.foot * Math.sin(lean));
    this.mesh.rotation.set(-lean, 0, 0);
  }
}

class RangeNet extends SandNet {
  // Lekeboksen finnes ikke her, så det bare den bruker, hopper vi over.
  heard(d, seat, pal) { if (!['leke', 'vekk', 'rydd', 'fest', 'valg', 'dyr', 'felt', 'dyrene', 'tatt'].includes(d.a)) super.heard(d, seat, pal); }
}

export class Range extends Duel {
  constructor(quest) {
    super(quest);
    this.match.state = 'runde';
    Object.assign(this, { dummies: [], weapon: WEAPONS[3], near: null, streak: 0, best: 0, hits: 0, far: 0 });
    const eye = V(ROW.x, 0, 46);
    const place = (x, z, up) => V(x, this.floor(x, z) + up, z);
    this.sign.put(place(24.5, 41.4, 2.2), eye);
    this.board.put(place(41.4, 41.6, 1.7), eye);
    this.turns();
    this.fill();
  }

  get mode() { return 'kokos'; }

  get theme() { return 'kokos'; }

  get many() { return 0; }

  rules(how) { return new Endless(this, how); }

  link() { return new RangeNet(this); }

  announce() {}

  pick() {}

  stand() {}

  coach() {}

  async dress() {
    await super.dress();
    if (this.gone) return;
    const { light, arms } = this;
    const map = arms.mats.thing.uniforms.uMap.value;
    this.paint = lit(map, { pale: 0.7, bright: 1.6, shine: 0.1 });
    this.paint.uniforms.uLit.value.set(...lightAt(light, 33, 1.4, 30)).addScalar(0.4);
    this.dummies = TARGETS.map((t, i) => new Dummy(this, t, i));
    this.tables = new Pickups(this.group, WEAPONS.map(({ kind }, i) => { const { x, z } = tableAt(i); return { id: i, kind, x, y: this.floor(x, z) + ROW.high, z, away: 0 }; }), light, map);
    this.names();
    this.game.cold = true;
    this.takes(WEAPONS[4], true);
  }

  // Navnene foran på bordene. Alle er på det samme bildet, så de er ett tegnekall.
  names() {
    const [wide, high] = [512, 96];
    const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high * WEAPONS.length });
    const pen = canvas.getContext('2d');
    const at = [], uv = [], index = [];
    WEAPONS.forEach(({ name }, i) => {
      pen.fillStyle = '#17110a';
      pen.fillRect(0, i * high, wide, high - 2);
      write(pen, name.split(' ')[0], wide / 2, (i + 0.5) * high, 66, GOLD, { align: 'center', weight: 900 });
      const { x, z } = tableAt(i);
      const [y, front] = [this.floor(x, z) + 0.3, z + 0.535];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(x + a * 0.42, y + b * 0.079, front); uv.push((a + 1) / 2, 1 - (i + (1 - b) / 2) / WEAPONS.length); }
      index.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
    });
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    this.labels = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map }));
    this.group.add(this.labels);
  }

  // Skiltet tilbake til kastingen.
  turns() {
    const { pen, map } = this.board;
    pen.fillStyle = '#0b0d0e';
    pen.fillRect(0, 0, 576, 576);
    for (const [words, y, size, colour] of [['COCONUT', 150, 100, GOLD], ['THROW', 256, 100, GOLD], ['SHOOT ME', 400, 70, ON], ['TO GO THERE', 480, 52, DIM]]) write(pen, words, 288, y, size, colour, { align: 'center', weight: 900 });
    map.needsUpdate = true;
  }

  // Alt er alltid fullt.
  fill() {
    const { me, game: { blaster } } = this;
    for (const { hold } of WEAPONS) if (hold) me[hold] = D.carry[hold].most;
    blaster.spare = Math.max(blaster.spare, D.rounds.most - blaster.rounds);
    for (const load of Object.keys(LOADS)) blaster.extra[load] = 6;
    me.rounds = D.rounds.most;
  }

  // --- Våpnene ---

  // Du går bort til et bord, og så har du det i hånden.
  gather() {
    const { game } = this;
    if (!this.tables) return;
    const hands = game.inVR ? Object.values(game.hands()).map((h) => h.position) : [];
    let near = null;
    WEAPONS.forEach((w, i) => {
      const p = tableAt(i);
      const far = Math.min(Math.hypot(p.x - game.head.x, p.z - game.head.z) / REACH, ...hands.map((h) => Math.hypot(p.x - h.x, p.z - h.z) / ARM));
      if (far < 1 && (!near || far < near.far)) near = { w, far };
    });
    if (near && near.w !== this.near) this.takes(near.w);
    this.near = near?.w ?? null;
  }

  takes(w, quiet = false) {
    const { game, arms } = this;
    if (w.hold) arms.held = w.hold; else game.blaster.put(w.load);
    this.weapon = w;
    if (quiet) return;
    game.sound.once('bit');
    game.shudder(0.5, 60, w.hold ? 'R' : 'L');
  }

  // Bytter du med knappene, følger tavla med.
  follows() {
    const { arms, game } = this;
    const [hold, load] = [arms.held, game.blaster.loaded];
    if (this.was_ && hold !== this.was_.hold) this.weapon = WEAPONS.find((w) => w.hold === hold) ?? this.weapon;
    if (this.was_ && load !== this.was_.load) this.weapon = WEAPONS.find((w) => !w.hold && w.load === load) ?? this.weapon;
    this.was_ = { hold, load };
  }

  // --- Blinkene ---

  // Ingen skal bli skutt på her, heller ikke vennene dine.
  look(delta) {
    super.look(delta);
    this.match.guard();
    for (const f of this.fighters) f.safe = true;
    this.fighters.push(...this.dummies);
    this.prey = this.dummies.filter((d) => !d.down).map((d) => ({ position: d.chest, radius: R * 0.8 }));
    this.game.targets = this.prey;
  }

  touches(f, from, to, room = 0) { return f.dummy ? passes(from, to, f.chest) < R + room : super.touches(f, from, to, room); }

  land(f, by, how, from, much) {
    if (!f.dummy) return super.land(f, by, how, from, much);
    if (f.down) return false;
    f.hit();
    const { game } = this;
    game.spark(f.chest, 20);
    if (by !== 'you') { game.sound.from('nottdunk', f.chest.toArray(), { level: 0.8, rate: 1.1, reach: 14 }); return true; }
    const far = Math.round(Math.hypot(f.at.x - game.head.x, f.at.z - game.head.z));
    this.hits++;
    this.streak++;
    this.best = Math.max(this.best, this.streak);
    this.far = Math.max(this.far, far);
    game.shudder(0.5, 55);
    game.sound.from('nottdunk', f.chest.toArray(), { level: 1.2, rate: Math.min(1.45, 1 + 0.04 * this.streak) + 0.08 * Math.random(), reach: 14 });
    this.marks.show(f.chest, this.streak > 2 ? `${this.streak} IN A ROW` : `${far} M`, this.streak > 2 ? '#ff9a4a' : '#fff3dc', game.head);
    return true;
  }

  impact(bolt, from, wall) {
    const { board, game } = this;
    const s = board.root.position;
    if (bolt.mine && Math.abs(bolt.at.y - s.y) < 0.75 && passes(from, bolt.at, V(s.x, bolt.at.y, s.z)) < 0.7) { this.goBack(); return true; }
    const was = this.hits;
    const stops = super.impact(bolt, from, wall);
    if (!stops || !bolt.mine) return stops;
    if (this.hits === was) this.streak = 0;
    const { load } = bolt;
    if (!load) return stops;
    game.charges.hit(load, bolt.at.clone(), null, bolt.heavy);
    // Strømmen hopper videre til den nærmeste som står.
    if (load === 'strom' && this.hits > was) {
      const gap = (d) => d.chest.distanceTo(bolt.at);
      const next = this.dummies.filter((d) => !d.down && gap(d) < 6).sort((a, b) => gap(a) - gap(b))[0];
      if (next) { game.charges.leap(bolt.at, next.chest); this.land(next, 'you', 'pistol', bolt.at); }
    }
    return stops;
  }

  goBack() {
    const { game, board } = this;
    if (game.trip) return;
    put('kokos', 'play', undefined); // ellers ville RESTART på kastedekket sendt deg hit igjen
    board.hit = 1;
    game.sound.from('metall', board.position.toArray(), { level: 0.9, rate: 1.1, reach: 9 });
    game.startTrip('kart', { ...this.home, to: 'kokos', ground: 'kast', turn: 0 });
  }

  // --- Hvert bilde ---

  update(delta) {
    this.fill();
    for (const d of this.dummies) d.update(delta);
    super.update(delta);
    if (!this.tables) return;
    this.tables.update(delta, true, null, this.game.head, { rounds: 99, health: 99 });
    this.follows();
  }

  // Tavla sier hva du har, hvordan det brukes og hvordan det går.
  reads() {
    const { sign, weapon, game } = this;
    const seen = [weapon.name, game.inVR, this.hits, this.streak].join();
    if (seen === sign.seen) return;
    sign.seen = seen;
    const pen = sign.frame();
    const line = (words, y, size, colour) => write(pen, words, 512, y, size, colour, { align: 'center', weight: 900 });
    line(weapon.name, 100, Math.min(124, 1500 / weapon.name.length), GOLD);
    line(weapon.how[game.inVR ? 'vr' : 'screen'], 218, 52, ON);
    line(weapon.tip, 290, 42, '#7fd8ff');
    for (const [i, [name, value]] of [['HITS', this.hits], ['IN A ROW', this.streak], ['BEST ROW', this.best], ['FARTHEST', `${this.far} M`]].entries()) {
      const x = 136 + i * 250;
      write(pen, name, x, 396, 36, DIM, { align: 'center', weight: 800 });
      write(pen, String(value), x, 480, 84, ON, { align: 'center', weight: 900 });
    }
    sign.map.needsUpdate = true;
  }

  get lines() { return [this.weapon.name.split(' ')[0], `${this.hits} hits`]; }

  get below() { return 'Gun range'; }

  get mood() { return { tension: 0.15, hunted: false, heat: Math.min(0.6, 0.15 + 0.05 * this.streak) }; }

  leave() {
    this.tables?.dispose();
    this.labels?.material.map.dispose();
    super.leave();
  }
}

// Skiltet på kastedekket. Treffer du det med en kokosnøtt, kommer du hit.
export class RangeSign extends Sign {
  constructor(group, at, eye) {
    super(group, { size: [1.9, 1.07], dots: [1024, 576] });
    this.paint((pen) => {
      style.headline(pen, 'GUN RANGE', 512, 140, 150, style.SUN, { room: 940 });
      style.write(pen, 'TRY ALL THE WEAPONS', 512, 276, 60, style.ICE, { align: 'center', room: 940 });
      style.button(pen, 'HIT ME TO GO', 172, 376, 680, 112);
      return true;
    });
    this.put(at, eye);
    this.radius = 0.8;
  }
}

