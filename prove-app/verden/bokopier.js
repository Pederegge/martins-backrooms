// Kopiene av Bo som forsvarer romjageren. Når dere er inne i hallen, går døra igjen, og Pip hacker jageren ved nesa på den, se jethack.js. Så slippes de ned fra taket i tre bølger, først én, så to, og til slutt tre der den siste er stor.
// Den siste gir seg ikke før den går løs på Pip. Pip blir stående og gir den strøm fra laptopen.
// Høyst to går på deg samtidig, og de andre går rundt og venter på tur. Før hvert slag løfter de alle armene, så du rekker å gå unna eller slå først.
// Treffer de deg for ofte, koster det et liv, og hele jakten begynner på nytt (Peder 30.12.2026). Etter noen forsøk kommer det færre, og til slutt brøler Bo dem i stykker.
import * as THREE from 'three';
import { Hunter } from '../monstre/jeger.js';
import { Voice } from '../monstre/stemme.js';
import { Chimp, bodyOf, loadApes } from './ape.js';
import { FRIENDS } from './apeliv.js';
import * as look from './flater.js';
import { CELL, HEIGHT, edgeIndex } from './bane.js';
import { DESK, JetHack, RIG } from './jethack.js';
import { rules } from './nivaa.js';
import { wear } from './pynt.js';
import { clamp, gap, smooth } from './smaatt.js';
import { Beam } from './venner.js';
import { talk } from './venneprat.js';

const BO = FRIENDS[0];
const HALL = { x: [2, 9.3], z: [38, 60] }; // hallen der jageren står, i meter
const GATE = { x: 5, y: [22, 23] };        // døra inn dit fra fabrikken
const SPOTS = [[8.4, 56.2], [4.6, 56.8], [8.2, 48.6], [3.6, 53.6], [6.4, 58]]; // her lander de
const WAVES = [['armer'], ['hode', null], ['haler', 'armer', 'STOR']];
const EXTRA = ['armer', 'hode', 'haler']; // det som er galt med hver av de tre
const [HEALTH, HUGE] = [3, 7];
const [SIZE, BIG] = [BO.size, 1.38];       // den store er så mange ganger større
const RUN = 2.5;                           // meter i sekundet. Du er raskere
const RING = 3.3;                          // så langt unna går de som venter på tur
const [NEAR, REACH] = [1.7, 1.75];         // herfra slår de, og så langt når de
const [TELL, TIRED] = [0.72, 1.15];        // sekunder armene er oppe, og så lenge er den åpen for slag etterpå
const [DROP, STARES] = [0.42, 0.95];       // sekunder den faller, og så lenge ser den bare på deg
const APART = 1.1;                         // sekunder mellom hver som lander
const [HITS, FORGET] = [5, 12];            // så mange slag på rad koster et liv, og så lenge uten slag før ett er glemt
const [HELPS, ROARS] = [3, 5];              // etter så mange tap hjelper Bo deg, og så mange sekunder ut i kampen
const SPARED = 1.3;                        // sekunder etter et slag da ingen treffer deg
const CLEAR = 7;                           // så nær kommer ingen monstre mens dere slåss
const LEFT = 20;                           // er du så langt unna, gir de seg til du kommer tilbake
const mix = THREE.MathUtils.lerp;
const WHO = { bo: 0, kiki: 1, pip: 2 };
const FIST = 2.2;                          // så fort må neven gå, i meter i sekundet
const BOLT = 0.7;                          // et skudd er svakere enn et sverdhugg
const HIGH = 5;                            // så høyt oppe slippes de
const ACROSS = new THREE.Vector3(1, 0, 0);
const tipped = new THREE.Quaternion();
const V = (...a) => new THREE.Vector3(...a);

export class BoCopies {
  constructor(quest) {
    const { game, bane } = quest;
    Object.assign(this, { quest, game, bane, crew: [], wave: 0, wait: 0, due: 0, felled: 0, struckBy: 0, calm: 0, spared: 0, falls: 0, waits: 0, lives: quest.lives, on: false, done: false, fresh: true, fists: {}, group: new THREE.Group() });
    quest.group.add(this.group);
    this.hack = new JetHack(this.group);
    this.beams = [0, 1, 2].map(() => new Beam(this.group, 0.8));
    game.sound?.prepare('sjimp-skrik2', 'sjimp-rop', 'kroppsfall', 'straale', 'feltav', 'publikum-bra');
    this.field = look.field([1, 0.3, 0.2], 0.4);
    this.gate = new THREE.Mesh(new THREE.PlaneGeometry(2 * CELL, HEIGHT), this.field);
    const { uv } = this.gate.geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 2 * CELL);
    this.gate.position.set(GATE.x * CELL, HEIGHT / 2, (GATE.y[0] + 1) * CELL);
    this.gate.rotation.y = Math.PI / 2;
    this.gate.visible = false;
    this.group.add(this.gate);
    this.paths = new Hunter(bane);
    this.ready = loadApes().then((file) => { if (!this.gone) this.fill(file); }).catch((error) => { console.error(error); this.done = true; }); // mangler de, er veien fri
  }

  fill(file) {
    const { game } = this;
    for (const [i, extra] of EXTRA.entries()) {
      const ape = new Chimp(bodyOf(file, BO), game.figureLight, this.group, { x: SPOTS[i][0], z: SPOTS[i][1], heading: 0, extra, whole: true });
      if (!this.quest.keeps?.has(BO.wears)) wear(ape, BO.wears);
      ape.unmask();
      ape.root.visible = false;
      const c = { ape, i, state: 'borte', time: 0, health: 0, size: 1, push: V(), position: V(), radius: 0.5, voice: new Voice(game.context, this.bane, game.sound.master, 0.95), beam: this.beams[i] };
      c.target = { position: c.position, radius: 0.5, hit: (power) => this.wound(c, power * BOLT) };
      ape.onStep = (at) => game.sound.from('steg', at.toArray(), { level: 0.4, rate: 1.2, reach: 4 });
      this.crew.push(c);
    }
  }

  get up() { return this.crew.filter((c) => c.state !== 'borte' && c.state !== 'nede'); }

  aim(c, on) {
    const { targets } = this.game;
    const i = targets.indexOf(c.target);
    if (on && i < 0) targets.push(c.target);
    if (!on && i >= 0) targets.splice(i, 1);
  }

  mate(id) { return this.quest.friends?.mates.find((m) => m.who?.id === WHO[id] && m.taken === undefined && m.chimp); }
  says(id, text, what) { const m = this.mate(id); if (m && gap(m, this.game.head) < 14) talk(this.game, m, text, what); }

  // Hvem som er med i bølgen. Har de tatt deg noen ganger, kommer det færre.
  get cast() {
    const all = WAVES[this.wave];
    const fewer = Math.max(0, this.falls - 1) + (rules().tough < 1 && this.wave === 2 ? 1 : 0);
    return all.slice(Math.min(all.length - 1, fewer));
  }

  shut(shut) {
    const { bane, quest, game } = this;
    if (this.gate.visible === shut) return;
    this.gate.visible = shut;
    for (const y of GATE.y) bane.wallV[edgeIndex(GATE.x, y)] = shut ? 1 : 0;
    bane.freeze();
    game.sound.from(shut ? 'port' : 'feltav', this.gate.position.toArray(), { level: 1.1, reach: 9 });
    quest.friends?.refresh?.();
    this.paths = new Hunter(bane);
  }

  // Når feltet slår på, går det et støt gjennom rommet. Vaktene som er etter dere, går i bakken, og monstrene gir opp. Ellers er du fanget mellom dem og en stengt dør.
  alone() {
    const { game, quest: { patrol } } = this;
    for (const g of patrol?.up ?? []) patrol.knock(g);
    for (const m of game.monsters) this.daze(m);
    this.hold();
    game.shudder(0.8, 250);
    game.flat('sjokk', 0.5);
  }

  // Et monster som er nær, får støt og går hjem igjen.
  daze(m) {
    const { hunter } = m;
    const { head } = this.game;
    if (hunter.state === 'jager') hunter.state = 'lusker';
    hunter.tired = Math.max(hunter.tired, 8);
    if (hunter.stun > 0 || Math.hypot(hunter.x - head.x, hunter.z - head.z) > CLEAR) return;
    m.shove(head.x, head.z, 4);
    hunter.stun = 5;
    m.shaking = true;
    m.voice.once('sjokk', 1);
    this.game.spark(m.root.position.clone().setY(m.root.position.y + m.kind.size), 40);
  }

  // Ingen andre kommer mens dere er her.
  hold() {
    const { game, quest: { patrol } } = this;
    if (game.giants) game.giants.gone = Math.max(game.giants.gone, 1.5); // hendene fra dem utenfor
    if (patrol) { patrol.wait = Math.max(patrol.wait, 6); patrol.due = 0; }
    for (const m of game.monsters) { m.hunter.wait = Math.max(m.hunter.wait, 3); if (m.hunter.state === 'jager' || m.attack || Math.hypot(m.hunter.x - game.head.x, m.hunter.z - game.head.z) < CLEAR) this.daze(m); }
  }

  // De som var rett bak deg da døra gikk igjen, rakk det akkurat.
  inside() {
    for (const [i, m] of (this.quest.friends?.mates ?? []).entries()) if (m.chimp && m.chimp.x > GATE.x * CELL - 0.3) { m.leave?.(); Object.assign(m.chimp, { x: GATE.x * CELL - 0.9, z: 45 + 0.9 * i }); }
  }

  begin() {
    this.on = true;
    this.wait = 0.5;
    this.due = this.cast.length;
    this.roar = this.falls >= HELPS ? ROARS : 0;
    this.shield();
  }

  // Den neste slippes ned et sted du kan se, men ikke oppå deg.
  send() {
    const { game: { head, forward }, crew, cast } = this;
    const c = crew.find((o) => o.state === 'borte');
    if (!c) return false;
    const free = SPOTS.filter(([x, z]) => Math.hypot(x - head.x, z - head.z) > 2.6 && this.up.every((o) => Math.hypot(o.ape.x - x, o.ape.z - z) > 1.6) && (!this.bane.furniture || this.bane.furniture.clear(x, z, x, z, 0.4)));
    if (!free.length) return false;
    const worth = ([x, z]) => { const far = Math.hypot(x - head.x, z - head.z); return ((x - head.x) * forward.x + (z - head.z) * forward.z) / far - 0.12 * Math.abs(far - 4.5) + 0.3 * Math.random(); };
    const [x, z] = free.sort((a, b) => worth(b) - worth(a))[0];
    const huge = cast[cast.length - this.due] === 'STOR';
    const { ape } = c;
    Object.assign(c, { state: 'faller', time: 0, huge, size: huge ? BIG : 1, health: (huge ? HUGE : HEALTH) * rules().tough, floor: this.bane.groundAt(x, z), lay: null, side: Math.random() < 0.5 ? 1 : -1, landed: false });
    c.push.set(0, 0, 0);
    Object.assign(ape, { x, z, heading: Math.atan2(head.x - x, head.z - z), ground: c.floor + HIGH });
    ape.root.scale.setScalar(SIZE * c.size);
    ape.figure.uniforms.uFade.value = 0;
    if (ape.worn) ape.worn.visible = true;
    ape.root.visible = true;
    for (const name of ['straale', 'feltav']) this.game.sound.from(name, [x, 3, z], { level: 1.1, reach: 8 });
    return true;
  }

  // Vennene holder seg bak deg.
  shield() {
    const { friends } = this.quest;
    if (!friends) return;
    this.post ??= (mate) => {
      if (mate.id === WHO.pip) return this.hack.post();
      const { game: { head } } = this;
      const c = this.up.sort((a, b) => gap(a.ape, head) - gap(b.ape, head))[0];
      if (!c) return null;
      const far = gap(c.ape, head) || 1;
      const [bx, bz] = [(head.x - c.ape.x) / far, (head.z - c.ape.z) / far];
      const out = [-1.2, 0, 1.2][mate.id % 3];
      const at = { x: head.x + 1.9 * bx - out * bz, z: head.z + 1.9 * bz + out * bx };
      const open = this.bane.isInside(at.x, at.z) && !this.bane.wallsBetween(head.x, head.z, at.x, at.z);
      return open ? { ...at, act: 'cower', speed: 3.6 } : null;
    };
    friends.post = this.post;
  }

  update(delta) {
    const { game, quest } = this;
    const { head } = game;
    if (!this.crew.length || this.done && !this.crew.some((c) => c.state !== 'borte')) return;
    if (quest.finale || game.trip) return;
    // Mistet du et liv, begynner alt på nytt, og da mangler døra strøm igjen.
    if (quest.lives !== this.lives) { this.lives = quest.lives; this.rest(); this.done = false; this.wave = 0; this.shut(true); }
    if (this.fresh) { this.fresh = false; this.shut(true); }
    this.hack.update(delta, this.done ? 1 : this.share, game);
    if (!this.on && !this.done) {
      const here = head.x > HALL.x[0] && head.x < HALL.x[1] && head.z > HALL.z[0] && head.z < HALL.z[1];
      if (!here) return; // døra står stengt til du har dratt i spaken, se studio.js
      if (!this.gate.visible) { this.shut(true); this.inside(); this.alone(); this.shield(); this.hack.start(); this.says('pip', 'I can hack it!\nKeep them away!', 'kom'); }
      this.hold();
      // Først må vaktene være borte. Én kamp om gangen.
      if (quest.patrol?.up.length && (this.waits += delta) < 9) return;
      if (quest.patrol?.up.length) quest.patrol.clear();
      this.begin();
      return;
    }
    this.spared -= delta;
    if (this.struckBy && (this.calm -= delta) <= 0) { this.struckBy--; this.calm = FORGET; }
    if (this.on) {
      if (quest.left) quest.left += delta; // klokka venter mens dere slåss
      this.hold();
      if (this.roar > 0 && (this.roar -= delta) <= 0) { this.help(); return; }
      if (quest.friends && quest.friends.post !== this.post && !quest.patrol?.up.length) this.shield();
      this.next(delta);
    }
    if (this.on && head && this.up.length && this.up.every((c) => gap(c.ape, head) > LEFT)) { this.rest(); return; }
    // De to nærmeste får gå på deg.
    const turns = this.up.filter((c) => c.state !== 'faller').sort((a, b) => gap(a.ape, head) - gap(b.ape, head)).slice(0, rules().tough < 1 ? 1 : 2);
    for (const c of this.crew) {
      if (c.state === 'borte') continue;
      this.move(c, delta, turns.includes(c));
      if (game.trip) return;
    }
    if (game.inVR) for (const [side, h] of Object.entries(game.hands())) if (h) (this.fists[side] ??= V()).copy(h.position);
  }

  next(delta) {
    if (this.due > 0) {
      if ((this.wait -= delta) > 0) return;
      this.wait = this.send() ? APART : 0.3;
      if (this.wait === APART) this.due--;
      return;
    }
    if (this.up.length) return;
    this.wave++;
    this.felled = 0;
    this.struckBy = 0;
    if (this.wave >= WAVES.length) { this.finish(); return; }
    this.due = this.cast.length;
    this.wait = 1.6;
    if (this.wave === 1) this.says('kiki', 'More Bos?!', 'redd');
    else this.says('bo', 'That one is BIG!', 'redd');
  }

  // Bo har fått nok av dem som ser ut som ham.
  help() {
    const { game } = this;
    const bo = this.mate('bo') ?? game.head;
    this.says('bo', 'LEAVE US ALONE!', 'jubel');
    game.sound.from('sjimp-rop', [bo.x, 1, bo.z], { level: 2, rate: 0.62, reach: 12 });
    game.shudder(1, 500);
    for (const c of this.up) { if (c.state === 'faller') this.away(c); else { c.health = 0; this.wound(c, 1); } }
    this.wave = WAVES.length;
    this.finish();
  }

  // Hvor langt Pip er kommet.
  get share() { return this.on ? Math.min(0.97, (this.wave + 0.12 + 0.8 * this.felled / this.cast.length) / WAVES.length) : 0; }

  finish() {
    const { friends } = this.quest;
    this.on = false;
    this.done = true;
    this.quest.lightPod();
    if (friends?.post === this.post) friends.post = null;
    this.game.sound.from('sjimp-rop', [this.game.head.x, 1.2, this.game.head.z], { level: 1, rate: 0.7, reach: 8 });
    this.says('bo', 'Only ONE Bo!\nEverybody in!', 'jubel');
    this.game.sound.beyond?.('publikum-bra', [this.game.head.x + 9, 9, this.game.head.z + 9], { level: 0.4, late: 0.5, dull: 950 });
  }

  // Du mistet et liv. De blir borte, og neste gang begynner dere på den første bølgen.
  rest() {
    for (const c of this.crew) this.away(c);
    this.hack.reset();
    Object.assign(this, { on: false, wave: 0, felled: 0, due: 0, struckBy: 0, spared: 0, waits: 0 });
    const { friends } = this.quest;
    if (friends?.post === this.post) friends.post = null;
  }

  away(c) {
    this.aim(c, false);
    c.voice.stop();
    c.state = 'borte';
    c.ape.root.visible = false;
    c.beam.set(0);
  }

  move(c, delta, mine) {
    const { game, bane } = this;
    const { head } = game;
    const { ape } = c;
    c.time += delta;
    const t = c.time;
    const s = SIZE * c.size;
    if (c.state === 'nede') {
      const u = Math.min(1, t / 0.55);
      c.lay ??= ape.root.quaternion.clone();
      ape.root.quaternion.copy(c.lay).multiply(tipped.setFromAxisAngle(ACROSS, -1.45 * u * u));
      ape.root.position.y = ape.ground + 0.12 * u;
      ape.figure.uniforms.uFade.value = smooth(0.45, 1.65, t);
      ape.figure.update(delta, head);
      if (ape.worn) ape.worn.visible = t < 0.9;
      if (t > 1.7) this.away(c);
      return;
    }
    if (c.state === 'faller') {
      const u = Math.min(1, t / DROP);
      ape.ground = c.floor + HIGH * (1 - u * u);
      c.beam.set(Math.max(0, 1 - Math.max(0, t - DROP) * 2.2), ape.x, c.floor, ape.z);
      if (u === 1 && !c.landed) {
        c.landed = true;
        this.aim(c, true);
        c.beam.mesh.position.y = c.floor;
        game.sound.from('kroppsfall', [ape.x, 0.3, ape.z], { level: 1.7, rate: c.huge ? 0.6 : 0.8, reach: 8 });
        game.sound.from('sjimp-skrik2', [ape.x, 1, ape.z], { level: 1.3, rate: c.huge ? 0.45 : 0.6, reach: 7 });
        game.shudder(c.huge ? 1 : 0.6, c.huge ? 350 : 180);
        if (!this.told) { this.told = true; this.says('bo', 'That is NOT me!', 'redd'); game.say('Beat the copies!', 3); }
      }
      ape.update(delta, head, { look: head, mood: 'grin', roll: 0.5 * Math.min(1, Math.max(0, t - DROP)), hands: u < 1 ? { L: ape.spot(0.6 * s, 1.5 * s, 0), R: ape.spot(-0.6 * s, 1.5 * s, 0) } : null });
      c.position.set(ape.x, ape.ground + 0.75 * s, ape.z);
      if (t > DROP + STARES) Object.assign(c, { state: 'går', time: 0 });
      return;
    }
    if (c.state === 'mot pip' || c.state === 'strøm') { this.brave(c, delta, s); return; }
    // Dyttet du ga den.
    if (c.push.lengthSq() > 0.01) {
      const [x, z] = [ape.x + c.push.x * delta, ape.z + c.push.z * delta];
      if (this.open(ape.x, ape.z, x, z)) Object.assign(ape, { x, z }); else c.push.set(0, 0, 0);
      c.push.multiplyScalar(Math.exp(-6 * delta));
    }
    const far = gap(ape, head);
    const { fierce, warning, pause } = rules();
    const facing = Math.atan2(head.x - ape.x, head.z - ape.z);
    const turnTo = (way, speed) => { ape.heading += clamp(Math.atan2(Math.sin(way - ape.heading), Math.cos(way - ape.heading)), -speed * delta, speed * delta); };
    let [moving, hands, mood] = [false, null, 'grin'];
    if (c.state === 'svimmel') {
      hands = { L: ape.spot(0.5 * s, (0.9 + 0.1 * Math.sin(t * 13)) * s, 0.1 * s), R: ape.spot(-0.5 * s, (0.9 - 0.1 * Math.sin(t * 13)) * s, 0.1 * s) };
      mood = 'horror';
      if (t > c.length) Object.assign(c, { state: 'går', time: 0 });
    } else if (c.state === 'løfter') {
      const u = smooth(0, 0.5, t / c.length);
      hands = { L: ape.spot(0.36 * s, (0.7 + 0.95 * u) * s, 0.25 * s), R: ape.spot(-0.36 * s, (0.7 + 0.95 * u) * s, 0.25 * s) };
      turnTo(facing, 2.4);
      if (t > c.length) {
        Object.assign(c, { state: 'slår', time: 0 });
        c.voice.once('sving', 0.9);
        if (far < REACH * (c.huge ? 1.2 : 1) && Math.abs(Math.atan2(Math.sin(facing - ape.heading), Math.cos(facing - ape.heading))) < 0.9 && !bane.wallsBetween(ape.x, ape.z, head.x, head.z)) this.strike(c);
        if (game.trip) return;
      }
    } else if (c.state === 'slår') {
      const u = smooth(0, 0.16, t);
      hands = { L: ape.spot(0.3 * s, (1.65 - 1.35 * u) * s, (0.25 + 0.5 * u) * s), R: ape.spot(-0.3 * s, (1.65 - 1.35 * u) * s, (0.25 + 0.5 * u) * s) };
      if (t > TIRED * pause) Object.assign(c, { state: 'går', time: 0 });
    } else {
      if (mine && far < NEAR * (c.huge ? 1.2 : 1) && !bane.wallsBetween(ape.x, ape.z, head.x, head.z)) {
        Object.assign(c, { state: 'løfter', time: 0, length: TELL * warning * (c.huge ? 1.2 : 1) });
        c.voice.once('hyl2', 0.7, undefined, c.huge ? 0.9 : 1.2);
      } else {
        // De som venter på tur, går i ring rundt deg.
        let to = null;
        if (mine || far > RING + 1.2 || bane.wallsBetween(ape.x, ape.z, head.x, head.z)) { Object.assign(this.paths, { x: ape.x, z: ape.z }); to = this.paths.next(head); } else {
          const a = Math.atan2(ape.x - head.x, ape.z - head.z) + 0.5 * c.side;
          to = { x: head.x + RING * Math.sin(a), z: head.z + RING * Math.cos(a) };
        }
        if (to) {
          const speed = RUN * fierce * (c.huge ? 0.85 : 1) * (mine ? 1 : 0.6);
          const long = Math.hypot(to.x - ape.x, to.z - ape.z) || 1;
          let [dx, dz] = [(to.x - ape.x) / long, (to.z - ape.z) / long];
          for (const o of this.up) { const d = o !== c && gap(o.ape, ape); if (d && d < 1.3) { dx += (ape.x - o.ape.x) / d * (1.3 - d) * 2; dz += (ape.z - o.ape.z) / d * (1.3 - d) * 2; } }
          const [x, z] = [ape.x + dx * speed * delta, ape.z + dz * speed * delta];
          if (this.open(ape.x, ape.z, x, z)) { Object.assign(ape, { x, z }); moving = true; } else if (this.open(ape.x, ape.z, x, ape.z)) { ape.x = x; moving = true; } else if (this.open(ape.x, ape.z, ape.x, z)) { ape.z = z; moving = true; } else c.side *= -1;
          turnTo(mine ? Math.atan2(dx, dz) : facing, 6);
        }
      }
    }
    ape.ground += (bane.groundAt(ape.x, ape.z) - ape.ground) * Math.min(1, delta * 8);
    ape.update(delta, head, { look: head, mood, moving, hands });
    c.position.set(ape.x, ape.ground + 0.75 * s, ape.z);
    c.voice.update(ape.root.position, head, { present: true, chasing: mine });
    this.struck(c, delta);
  }

  open(x0, z0, x, z) { return this.bane.isInside(x, z) && !this.bane.wallsBetween(x0, z0, x, z) && (!this.bane.furniture || this.bane.furniture.clear(x0, z0, x, z, 0.3)); }

  // Sverdet og nevene.
  struck(c, delta) {
    const { game } = this;
    const { sword } = game;
    const { ape } = c;
    const [low, high, wide] = [ape.ground + 0.1, ape.ground + 1.35 * SIZE * c.size, 0.4 * c.size];
    if (sword?.owned && !game.laidDown) {
      game.finesse?.offer(c, ape.x, ape.ground + 0.85 * c.size, ape.z, { size: 0.8 * c.size });
      if (sword.strikes(c, ape.x, ape.z, low, high, wide)) {
        const much = sword.clean && c.cut ? game.slice(c.cut, sword.contact(ape.x, ape.z, low, high)).much : 1;
        this.wound(c, sword.force * much, 'R');
        return;
      }
    }
    if (!game.inVR || !delta) return;
    for (const [side, h] of Object.entries(game.hands())) {
      if (!h || (side === 'R' && sword?.owned && !game.laidDown)) continue;
      const was = this.fists[side];
      if (was && h.position.distanceTo(was) / delta > FIST && gap(h.position, ape) < 0.6 * c.size && h.position.y < high + 0.2 && c.state !== 'svimmel') { this.wound(c, 1, side); return; }
    }
  }

  // Den siste har fått nok av deg og går på Pip, som ikke løper denne gangen.
  brave(c, delta, s) {
    const { game } = this;
    const { ape } = c;
    const pip = this.mate('pip') ?? DESK;
    const far = gap(ape, pip);
    const facing = Math.atan2(pip.x - ape.x, pip.z - ape.z);
    ape.heading += clamp(Math.atan2(Math.sin(facing - ape.heading), Math.cos(facing - ape.heading)), -5 * delta, 5 * delta);
    const eyes = new THREE.Vector3(pip.x, 0.8, pip.z);
    if (c.state === 'mot pip') {
      const near = far < 1.75 || c.time > 5;
      if (!near) { const step = Math.min(far - 1.6, 3.1 * delta); ape.x += Math.sin(facing) * step; ape.z += Math.cos(facing) * step; c.up = null; } else c.up ??= c.time;
      const lift = near ? smooth(0, 0.7, c.time - c.up) : 0;
      ape.update(delta, game.head, { look: eyes, mood: 'grin', moving: !near, roll: 0.3, hands: near ? { L: ape.spot(0.4 * s, (0.8 + 0.8 * lift) * s, 0.2), R: ape.spot(-0.4 * s, (0.8 + 0.8 * lift) * s, 0.2) } : null });
      if (near && !c.spoken) { c.spoken = true; this.says('pip', 'NO! Not today!', 'jubel'); }
      if (near && c.time - c.up > 1.15) {
        Object.assign(c, { state: 'strøm', time: 0, shock: 0, spoken: false });
        game.hitVoice?.(new THREE.Vector3(RIG.x, 0.7, RIG.z))?.once('sjokk', 1.2);
        c.voice.once('sjokk', 1.2);
        game.shudder(0.9, 500);
        game.slow?.(0.3, 0.4);
      }
    } else {
      // Strømmen går fra laptopen og inn i den.
      if ((c.shock -= delta) < 0) { c.shock = 0.09; for (const k of [0.25, 0.6, 1]) game.spark(new THREE.Vector3(mix(RIG.x, ape.x, k), mix(0.7, 0.9 * s, k), mix(RIG.z, ape.z, k)), 14); }
      const shake = 0.12 * Math.sin(c.time * 60);
      ape.update(delta, game.head, { look: eyes, mood: 'horror', roll: 0.3 * Math.sin(c.time * 22), hands: { L: ape.spot((0.6 + shake) * s, 1.1 * s, 0), R: ape.spot((-0.6 + shake) * s, 1.1 * s, 0) } });
      if (c.time > 0.95) { this.wound(c, 9); this.says('pip', 'I did it!\nI DID IT!', 'jubel'); }
    }
    c.position.set(ape.x, ape.ground + 0.75 * s, ape.z);
  }

  wound(c, power, side) {
    const { game } = this;
    const { head } = game;
    const { ape } = c;
    if (['borte', 'nede', 'faller', 'mot pip'].includes(c.state)) return;
    // Slår du mens den er sliten, tar det mer.
    c.health -= power * (c.state === 'slår' ? 1.5 : 1);
    const far = gap(ape, head) || 1;
    c.push.set((ape.x - head.x) / far, 0, (ape.z - head.z) / far).multiplyScalar(c.huge ? 3 : 6);
    c.voice.once('slag', 1);
    game.shudder(1, 150, side);
    game.spark(c.position, 24);
    game.sound.from('sjimp-skrik2', c.position.toArray(), { level: 1, rate: c.huge ? 0.5 : 0.75, reach: 5 });
    if (c.health > 0) {
      // Den store lar seg ikke stoppe midt i et slag, så da må du gå unna.
      if (!(c.huge && c.state === 'løfter')) Object.assign(c, { state: 'svimmel', time: 0, length: c.huge ? 0.45 : 0.75 });
      return;
    }
    if (c.huge && c.state !== 'strøm' && this.mate('pip')) { Object.assign(c, { state: 'mot pip', time: 0, up: null, health: 1 }); this.aim(c, false); this.says('kiki', 'Pip! Behind you!', 'redd'); return; }
    Object.assign(c, { state: 'nede', time: 0, lay: null });
    this.felled++;
    this.aim(c, false);
    c.voice.stop();
    game.spark(c.position, 60);
    game.slow?.(0.12, 0.3);
    game.onFell?.({ health: 3, size: 2, name: 'kopi' }, c.position);
  }

  // Den traff deg.
  strike(c) {
    const { game } = this;
    if (this.spared > 0) return;
    this.spared = SPARED;
    this.calm = FORGET;
    game.shudder(1, 300);
    game.flat('sjokk', 0.7);
    this.struckBy += c.huge ? 2 : 1;
    if (this.struckBy < HITS) { game.say(this.struckBy >= HITS - 1 ? 'Watch out!\nOne more and they get you!' : 'Ouch! Step back\nwhen the arms go up!', 2.4); return; }
    this.falls++;
    this.rest();
    game.startTrip('hull', this.bane.start(), 'The copies got you!');
  }

  dispose() {
    this.gone = true;
    this.hack.dispose();
    for (const c of this.crew) { this.away(c); c.ape.dispose(); }
    for (const b of this.beams) b.dispose();
    this.gate.geometry.dispose();
    this.field.dispose();
    this.group.removeFromParent();
  }
}
