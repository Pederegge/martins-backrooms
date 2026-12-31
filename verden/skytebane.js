// Skytebanen i kokosnøttmodusen: en lysning i jungelen med blinker på alle avstander, og alle skyte- og kastevåpnene i spillet på rekke. Ingenting går tomt, og det er ingen klokke.
// Våpnene er de samme som i Gun Ape PvP, så kapittelet bygger på Duel i gullape.js. Banen heter skyting i duellbaner.js.
// Man kommer hit fra valget ved portalen.
import * as THREE from 'three';
import { LOADS } from '../monstre/ladninger.js';
import { passes } from '../monstre/blaster.js';
import { build } from './duellbaner.js';
import { Duel } from './gullape.js';
import { GOLD, Pickups, lightAt, lit } from './duellting.js';
import { DUEL as D } from './lett.js';
import { face, number, reach } from './kokos.js';
import { NutSight, landing } from './nottesikte.js';
import { Pile } from './ruinlys.js';
import { THROWN } from './duellvaapen.js';
import { Endless, SandNet } from './sandkasse.js';
import * as style from './tavlestil.js';
import { write } from './teknikk.js';

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const [REACH, ARM] = [1.15, 0.5];  // så nær et bord må du stå, eller holde hånden, for å ta våpenet
const R = 0.52;                    // så store er blinkene
const STEADY = [0.045, 1.6];         // så skjevt kan du kaste med mus og fortsatt treffe: radianer, og hvor mange ganger blinkens egen bredde
const BOLT = 21;                      // farten på skuddene fra pistolen, som i blaster.js
const QUICK = 17;                     // og minst så fort går kastene på skjermen, i meter i sekundet
const PACE = 0.9;                     // så fort de glir
const [DOWN, UP] = [1.5, 0.45];    // sekunder en truffet blink ligger, og så lenge bruker den på å reise seg

// Våpnene på bordene, fra venstre. hold er det du holder ved siden av pistolen, og load er det pistolen lades med.
const GUN = { vr: 'RIGHT TRIGGER', screen: 'CLICK' };
const RIGHT = { vr: 'RIGHT TRIGGER', screen: 'PRESS E' };
const THROW = { vr: 'HOLD RIGHT TRIGGER. LET GO', screen: 'PRESS E' };
export const WEAPONS = [
  { kind: 'syre', load: 'syre', name: 'ACID', how: GUN, tip: 'LEAVES A PUDDLE' },
  { kind: 'strom', load: 'strom', name: 'SHOCK', how: GUN, tip: 'JUMPS TO THE NEXT ONE' },
  { kind: 'ild', load: 'ild', name: 'FIRE', how: GUN, tip: 'KEEPS BURNING' },
  { kind: 'ammo', load: null, name: 'BLASTER', how: GUN, tip: 'HOLD FOR A BIG SHOT' },
  { kind: 'nuts', hold: 'nuts', name: 'COCONUT', how: THROW, tip: 'BOOM WHEN IT HITS' },
  { kind: 'pines', hold: 'pines', name: 'PINEAPPLE BOMB', how: THROW, tip: 'TAKES ALL AROUND IT' },
  { kind: 'spears', hold: 'spears', name: 'SPEAR', how: THROW, tip: 'FAST AND STRAIGHT' },
  { kind: 'bow', hold: 'arrows', name: 'BOW', how: { vr: 'GRAB THE STRING. PULL. LET GO', screen: 'HOLD CLICK. LET GO' }, tip: 'PULL FAR, SHOOT FAR' },
  { kind: 'bazooka', hold: 'rockets', name: 'BAZOOKA', how: RIGHT, tip: 'STAND BACK!' },
];
export const ROW = { x: 33, z: 41.6, apart: 1.55, high: 0.5 };
const tableAt = (i) => ({ x: ROW.x + (i - (WEAPONS.length - 1) / 2) * ROW.apart, z: ROW.z });

// Blinkene: stedet, og hvor langt til siden de glir. De bak stokken står på høyere stolper.
const TARGETS = [[29.6, 36], [36.2, 35.2], [33, 33.4, 1.6], [27.2, 32], [38.6, 31.6], [30.8, 25.4], [35.4, 24.6], [33, 20.4, 2.4], [28.8, 18.6], [36.6, 16.4]];

export async function map(ground = 'skyting') {
  const bane = await build(ground);
  Object.assign(bane, { key: 'kokos', name: 'Gun range' });
  bane.chapter = (quest) => new Range(quest);
  return bane;
}

// Skiven er malt i ringer og står på en stolpe. Origo er midt i skiven, og foten er så langt ned.
// I mesterskapet står det på den hva den er verdt, og fargen sier det samme.
const PAINT = { 10: [2.2, 0.26, 0.14], 20: [0.25, 0.75, 1.9], 30: [2.6, 1.5, 0.2] };
function disc(foot, moving, worth) {
  const pile = new Pile();
  const put = (z) => new THREE.Matrix4().makeTranslation(0, 0, z);
  pile.add(new THREE.CylinderGeometry(R + 0.04, R + 0.04, 0.07, 28).rotateX(Math.PI / 2), put(-0.04), [0.55, 0.36, 0.2], 0.5);
  const paint = PAINT[worth || (moving ? 20 : 10)];
  face(pile, R, [[1, paint], [0.74, [2, 1.8, 1.45]], [0.54, paint], [0.25, [2.5, 1.6, 0.25]]], 0, foot + (worth || 0));
  if (worth) number(pile, worth, 0.092, 0.036);
  // Stolpen er en grov grein, med en skråstiver og tau der de møtes.
  pile.tube([0.02, -foot, -0.11], [0, 0.3, -0.1], 0.062, [0.8, 0.56, 0.36], 9, 0.046);
  for (const s of [-1, 1]) pile.rod([0, -R - 0.32, -0.1], [s * 0.26, -R * 0.72, -0.09], 0.026, [0.9, 0.64, 0.4], 6);
  for (let k = 0; k < 3; k++) pile.add(new THREE.TorusGeometry(0.064, 0.016, 4, 9).rotateX(Math.PI / 2 + 0.12), new THREE.Matrix4().makeTranslation(0.01, -R - 0.36 + k * 0.032, -0.1), [1.7, 1.35, 0.85]);
  return pile.geometry();
}

// En blink står i den samme lista som apene i Gun Ape PvP, så alle våpnene treffer den på sin vanlige måte.
class Dummy {
  constructor(range, [x, z, slide = 0], i) {
    const foot = z < 29 ? 1.75 : 1.2;
    Object.assign(this, { range, id: `blink${i}`, dummy: true, home: x, slide, still: slide, worth: z > 30 ? 10 : z > 21 ? 20 : 30, foot, floor: range.floor(x, z), fell: 0, clock: i * 1.7, safe: false, gold: false, speed: V(0, 0, 0) });
    this.at = { x, y: this.floor, z };
    this.chest = V(x, this.floor + foot, z);
    this.mesh = new THREE.Mesh(disc(foot, slide > 0, range.numbered && this.worth), range.paint);
    this.mesh.rotation.order = 'YXZ';
    range.group.add(this.mesh);
  }

  get low() { return this.chest.y - R; }

  get top() { return this.chest.y + R; }

  get down() { return this.fell > 0; }

  hit() { this.fell = DOWN + UP; }

  // Midten av skiven om så mange sekunder.
  where(seconds) { return this.chest.clone().setX(this.home + this.slide * Math.sin((this.clock + (this.slide ? seconds : 0)) * PACE)); }

  update(delta) {
    this.fell = Math.max(0, this.fell - delta);
    const before = this.at.x;
    if (this.slide) { this.clock += delta; this.at.x = this.home + this.slide * Math.sin(this.clock * PACE); }
    if (delta > 0) this.speed.set((this.at.x - before) / delta, 0, 0);
    this.chest.x = this.at.x;
    // Den vipper bakover om foten.
    const back = this.fell > UP ? 1 - (this.fell - UP) / DOWN : this.fell / UP;
    const lean = 1.5 * (this.fell > UP ? smooth(back, 0, 0.14) : smooth(back, 0, 1));
    this.mesh.position.set(this.at.x, this.floor + this.foot * Math.cos(lean), this.at.z - this.foot * Math.sin(lean));
    this.mesh.rotation.set(-lean, 0, 0);
  }
}

export class RangeNet extends SandNet {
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
    Object.assign(this.board, { want: 0, shown: 0 }); // her er det ingen baner å velge mellom
    this.fill();
  }

  get mode() { return 'kokos'; }

  get theme() { return 'kokos'; }

  get many() { return 0; }

  get onward() { return {}; } // det er bare i Sandbox man går videre herfra

  get harmless() { return true; }

  get numbered() { return false; } // om det står på blinkene hva de er verdt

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

  // Så mye siktet på pistolen hjelper på skjermen, og så langt det ser.
  get steady() { return 4.2; }

  get outlook() { return 34; }

  // Med mus og tastatur kaster du dit du ser, og er det nær en blink, treffer den. I brillene har du hendene til det.
  // Svarer med farten, hvor kastet stopper, og om det er på en blink.
  guided(from, speed) {
    const { head } = this.game;
    const quick = Math.max(QUICK, speed.length());
    let best = null;
    for (const d of this.dummies ?? []) {
      if (d.down) continue;
      const far = d.chest.distanceTo(from);
      const at = d.where(far / quick);
      // Du kan sikte på blinken der den er, eller dit den er på vei.
      const wrong = Math.min(...[at, d.chest].map((p) => p.clone().sub(head).angleTo(speed))) / (STEADY[0] + (STEADY[1] * R) / far);
      if (wrong < 1 && (!best || wrong < best.wrong)) best = { wrong, at, time: far / quick };
    }
    const stops = (a, b) => (this.wall(a, b) || b.y < this.floor(b.x, b.z, a.y) + 0.05 ? b : null);
    const at = best?.at ?? landing(head, speed, stops, 40 / quick, 0).at;
    const time = best?.time ?? at.distanceTo(from) / quick;
    speed.copy(reach(from, at, time));
    const end = landing(from, speed, stops, time);
    return { speed, end, sure: Boolean(best && end.free) };
  }

  // Siktet på skjermen viser det samme kastet som klikket gir. Pistolen, buen og bazookaen har sine egne.
  aim(delta) {
    const { game, throws, arms } = this;
    this.sight ??= new NutSight(this.group);
    const kind = arms.shown;
    const mesh = throws.held.mus;
    if (game.inVR || game.entering || game.trip || !mesh || !['nuts', 'spears'].includes(kind)) { this.sight.update(delta, false); return; }
    const { speed, end, sure } = this.guided(mesh.position, game.forward.clone().multiplyScalar(THROWN[kind].mouse));
    this.sight.update(delta, true, mesh.position, speed, end, sure, game.camera);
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
    if (w.hold) arms.held = w.hold;
    else { game.blaster.put(w.load); if (!THROWN[arms.held]) arms.held = 'nuts'; } // buen og bazookaen legges bort, så pistolen får høyre hånd
    this.weapon = w;
    this.was_ = null;
    if (quiet) return;
    game.sound.once('bit');
    game.shudder(0.5, 60, THROWN[w.hold] ? 'L' : 'R');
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
    const { inVR, head } = this.game;
    const quick = this.arms?.shown === 'arrows' ? 24 : BOLT;
    this.prey = this.dummies.filter((d) => !d.down).map((d) => ({ position: d.chest, radius: R * 0.8, lead: inVR ? null : d.where(d.chest.distanceTo(head) / quick) }));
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
    const { game } = this;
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

  // --- Hvert bilde ---

  update(delta) {
    this.fill();
    for (const d of this.dummies) d.update(delta);
    super.update(delta);
    if (!this.tables) return;
    this.aim(delta);
    this.tables.update(delta, true, null, this.game.head, { rounds: 99, health: 99 });
    this.follows();
  }

  // Tavla sier hva du har, hvordan det brukes og hvordan det går.
  reads() {
    const { sign, weapon, game } = this;
    const seen = [weapon.name, game.inVR, this.hits, this.streak].join();
    if (seen === sign.seen) return;
    sign.seen = seen;
    sign.paint((pen) => {
      style.headline(pen, weapon.name, 512, 92, Math.min(118, 1500 / weapon.name.length), style.SUN, { room: 960 });
      const how = weapon.how[game.inVR ? 'vr' : 'screen'];
      style.write(pen, THROWN[weapon.hold] ? how.replace('RIGHT', 'LEFT') : how, 512, 204, 50, style.PALE, { align: 'center', weight: 900, room: 960 });
      style.write(pen, weapon.tip, 512, 278, 42, style.ICE, { align: 'center', room: 960 });
      for (const [i, [name, value]] of [['HITS', this.hits], ['IN A ROW', this.streak], ['BEST ROW', this.best], ['FARTHEST', `${this.far} M`]].entries()) {
        style.panel(pen, 34 + i * 242, 340, 230, 200);
        style.write(pen, name, 149 + i * 242, 382, 32, style.SOFT, { align: 'center', room: 210 });
        style.write(pen, String(value), 149 + i * 242, 464, 88, style.SUN, { align: 'center', weight: 900, room: 210 });
      }
      return true;
    });
  }

  get lines() { return [this.weapon.name.split(' ')[0], `${this.hits} hits`]; }

  get below() { return 'Gun range'; }

  get mood() { return { tension: 0.15, hunted: false, heat: Math.min(0.6, 0.15 + 0.05 * this.streak) }; }

  leave() {
    this.tables?.dispose();
    this.sight?.dispose();
    this.labels?.material.map.dispose();
    super.leave();
  }
}
