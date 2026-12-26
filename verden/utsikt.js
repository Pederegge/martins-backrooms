// Slutten på turen gjennom aperiket: utsiktspunktet over trekronene, i solnedgang. Pip får opp grinda, og vennene løper foran deg over taubrua.
// Der ute har de satt håndavtrykkene sine i en stubbe, og det er plass til ditt. Når dere har feiret det sammen, kommer UFO-en,
// og den tar først dem og så deg. Kartet er krone.js, og hva UFO-en gjør, står i ufojakt.js. Senere i spillet er stedet bare til å være på.
import * as THREE from 'three';
import { loadApes } from './ape.js';
import { HandPrints, addStub } from './gjormehender.js';
import { SkipHint } from './hopp.js';
import { Cuddle } from './kos.js';
import { embrace, friends, present } from './leder.js';
import { Pile } from './ruinlys.js';
import { gap } from './smaatt.js';
import { Terrain } from './terreng.js';
import { Raid } from './ufojakt.js';
import { outside } from './vakter.js';

const [BO, KIKI, PIP] = [0, 1, 2];
export const ARRIVE = { x: 14.5, y: 17, turn: 1 };   // du står på dekket i vest og ser utover brua, i ruter
export const STUB = { x: 57.5, z: 30.2, r: 0.62, tall: 1.6, turn: 0.05 }; // stubben med hendene. Ser du på dem, har du sola og innsjøen rett bak
const ROOM = 0.18;                                    // så langt fra barken stopper du, så du ser hendene og ikke står inne i den
const FROM = [[32.7, 37], [31.9, 33.3], [33.1, 34.6]];  // der vennene står når du kommer
const AROUND = [[55.2, 31.7], [59.7, 32.7], [58.9, 31.1]]; // og rundt stubben
const [DECK, BRIDGE] = [52.6, 35];  // der brua slutter i x, og midt på den i z
const GATE = { x: 34.3, z: [34.25, 35.8], high: 1.15 };  // grinda foran brua
const LATCH = [GATE.x - 0.12, 18.35, 35.1]; // låsen på den
const [LOOKS, OPENS] = [1.6, 3.4];  // sekunder: Pip ser på låsen, og så er den åpen
const SPREAD = [4.6, 1.8, 3.2];     // så langt foran deg løper de
const FIRST = [39.6, 36, 37.9];     // og så langt ut på brua går de med en gang, så de ikke står i veien
const RUN = [2.6, 5.4];
const [SHOWS, AGAIN, WAITS] = [4, 6, 40]; // sekunder før Pip roper på deg, mellom hver gang du får vite hva du skal, og før det går videre uansett
const HUG = 9;                      // sekunder dere har sammen etterpå
const LONGEST = 75;                 // så lenge kan du gå rundt her før den kommer uansett
const EVENING = [4, 18];            // hvor på døgnet det er, se HOURS i krone.js
const AHEAD = 15;                   // så langt foran deg er strålen når den kommer
const DARKENS = 7;                  // og dit går det når UFO-en kommer
const smooth = THREE.MathUtils.smoothstep;

export class Lookout extends Raid {
  constructor(chapter) {
    const { game, bane, group } = chapter;
    super(game, group, { low: 20, floor: (x, z) => Math.max(this.deck(x, z) ?? 20, 12) });
    Object.assign(this, { chapter, bane, clicks: 0, time: 0, part: 'grind', since: 0 });
    chapter.jump(...EVENING);
    bane.trunks.push({ x: STUB.x, z: STUB.z, r: STUB.r + ROOM, top: this.low + STUB.tall, stand: true });
    const bark = new Pile();
    addStub(bark, { ...STUB, y: this.low, roots: 0.2 });
    const stem = bark.mesh(bane.scenery.mats.bark);
    group.add(stem);
    this.prints = new HandPrints(game, group, stem, { x: STUB.x, y: this.low, z: STUB.z, turn: STUB.turn });
    this.hint = new SkipHint(game, { later: 3, shown: 6 }); // du har sett den i jungelen, så her er den kort
    game.sound?.prepare('sjimp-glad', 'sjimp-rop', 'sjimp-klynk2', 'sjimp-skrik', 'sjimp-skrik2', 'torden', 'stot');
    this.fence(stem.material);
    this.company();
    this.ship(); // mens det er mørkt
  }

  // Grinda er stengt til Pip har fått opp låsen.
  fence(material) {
    const [from, to] = GATE.z;
    const wood = new Pile();
    const long = to - from;
    for (const y of [0.25, 0.62, 1]) wood.rod([0, y, 0], [0, y + 0.02, long], 0.045, [1.1, 0.95, 0.75], 7);
    for (const z of [0, long / 2, long]) wood.rod([0, 0.08, z], [0, GATE.high, z], 0.055, [0.95, 0.82, 0.62], 7);
    wood.rod([0.02, 0.25, 0.05], [0.02, 1, long - 0.05], 0.035, [1, 0.88, 0.68], 7);
    this.fenced = wood.mesh(material);
    this.fenced.position.set(GATE.x, 17.5, from);
    this.group.add(this.fenced);
    this.wall = [GATE.x, from - 0.3, GATE.x, to + 0.3, 22];
    this.bane.walls.push(this.wall);
  }

  // Høyden på dekket eller brua, eller ingenting utenfor.
  deck(x, z) {
    let high = null;
    for (const p of this.bane.pieces) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) high = Math.max(high ?? 0, Terrain.heightOf(p, x, z));
    return high;
  }

  company() {
    const { game, group } = this;
    const inside = (x, z) => [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => this.deck(x + a, z + b) !== null);
    const place = { home: { x: 57, z: 33.5, r: 3.6 }, pals: [], perches: [], ground: (x, z) => this.deck(x, z) ?? this.low, free: (x, z) => Math.hypot(x - STUB.x, z - STUB.z) > STUB.r + 0.25 && inside(x, z) };
    place.route = (m, goal) => (m.x < 34.4 && goal.x > 34.4 && Math.abs(m.z - BRIDGE) > 0.35 ? { x: GATE.x - 0.9, z: BRIDGE } : goal); // midt foran brua først, så de ikke leter langs rekkverket
    loadApes().then((file) => {
      if (this.gone) return;
      this.mates = friends(file, outside, group, place, game.sound, FROM);
      this.cuddle = new Cuddle(game, game.quest?.claps);
      this.cuddle.wait = Infinity;
      game.cold = true;
    }).catch((error) => console.error(error)); // da er du alene
  }

  who(id) { return this.mates.find((m) => m.id === id); }

  next(part) {
    if (this.on) { super.next(part); return; }
    this.part = part;
    this.since = 0;
  }

  get mood() { return this.on ? { tension: 0.8, hunted: false } : { tension: 0.05, hunted: false }; }

  // Knappen for å bruke ting setter avtrykket på skjerm.
  press() { return !this.on && this.prints.click(); }

  update(delta) {
    const { game } = this;
    this.time += delta;
    if (this.over) return;
    if (game.me) game.me.legs = true; // beina er dine til de tar dem
    if (this.opened < 1) { this.opened = Math.min(1, this.opened + delta * 1.4); this.fenced.rotation.y = 1.75 * smooth(this.opened, 0, 1); }
    this.prints.update(this.on ? 0.8 : 0.25, delta, this.part === 'hender');
    if (this.on) this.take(delta);
    else if (!game.trip) {
      this.since += delta;
      this[this.part](delta);
      if (this.time > LONGEST && !this.on) this.begin();
    }
    if ((!this.leaving && this.hint.update(delta)) || this.leaving) this.leaving += delta;
    const dark = Math.max(this.dark, Math.min(1, this.leaving / 0.5));
    if (dark > 0) { game.veil.visible = true; game.veil.material.opacity = dark; }
    if (this.leaving > 0.6) this.go({ bed: true }); else if (this.carried) this.go({ film: 'sett' });
  }

  // Grinda er låst. De andre ser på Pip, og han fikser det.
  grind(delta) {
    const { game: { head, sound }, cuddle } = this;
    const pip = this.who(PIP);
    if (!pip && this.since < 6) return; // de lastes ennå
    cuddle?.update(delta, this.mates);
    for (const m of this.mates) {
      const [x, z] = FROM[m.id];
      m.update(delta, head, m === pip ? { x: 33.45, z: 35, close: 0.3, speed: 2.6, act: 'type', more: { at: new THREE.Vector3(...LATCH), screen: new THREE.Vector3(...LATCH) } } : { x, z, close: 0.5, speed: 2.6, act: 'sit' });
    }
    if (pip && this.since > LOOKS && pip.act?.name === 'type') { present(cuddle, pip); this.picks = (this.picks ?? 0) + delta; }
    if (this.picks > this.clicks) { this.clicks += 0.4; sound?.from('metall', LATCH, { level: 0.35, rate: 2 + 0.4 * Math.random(), reach: 4 }); }
    if (!(this.picks > OPENS - LOOKS) && this.since < 14) return;
    this.bane.walls.splice(this.bane.walls.indexOf(this.wall), 1);
    this.opened = 0;
    sound?.from('knirk', LATCH, { level: 1, reach: 6 });
    sound?.from('nokkel', LATCH, { level: 0.6, reach: 6 });
    pip?.leave();
    this.next('bru');
  }

  // Over brua. De løper foran, venter når du venter, og vinker deg med seg.
  bru(delta) {
    const { game: { head } } = this;
    const quick = this.was ? gap(head, this.was) / Math.max(delta, 0.001) : 0;
    this.was = { x: head.x, z: head.z };
    this.pace = (this.pace ?? 0) + (quick - (this.pace ?? 0)) * Math.min(1, delta * 2);
    const speed = RUN[0] + (RUN[1] - RUN[0]) * smooth(this.pace, 0.4, 3);
    this.cuddle?.update(delta, this.mates);
    for (const m of this.mates) {
      const x = head.x + SPREAD[m.id];
      const [ax, az] = AROUND[m.id];
      const there = x > DECK || m.x > DECK;
      m.update(delta, head, there ? { x: ax, z: az, close: 0.4, speed: Math.max(speed, 3.2), act: 'beckon' } : { x: Math.max(x, FIRST[m.id]), z: BRIDGE, close: 0.5, speed, act: 'beckon' });
    }
    if (head.x > DECK + 0.4 && head.z < 40 && head.z > 27 && Math.abs(head.y - this.low) < 3) this.next('hender');
  }

  // Rundt stubben. Pip viser hvor hånda di skal være.
  hender(delta) {
    const { game, prints } = this;
    this.cuddle?.update(delta, this.mates);
    for (const m of this.mates) {
      const [x, z] = AROUND[m.id];
      const near = gap(game.head, STUB) < 3.4;
      m.update(delta, game.head, { x, z, close: 0.35, speed: 3.4, ...(m.id === PIP ? { act: 'touch', more: { at: prints.spot } } : { act: near ? 'sit' : 'beckon' }) });
    }
    this.look(delta, prints.spot, 1.5);
    if (!prints.mine) this.guide(delta);
    if (prints.mine && this.had === undefined) this.had = this.since; // var det satt før, står du bare sammen litt
    if (this.had === undefined && this.since < WAITS) return;
    if (this.had !== undefined && this.since < 1.2) return;
    this.next('sammen');
    game.sound?.from('jubel', [STUB.x, this.low + 1, STUB.z], { level: 0.5, reach: 5 });
  }

  // Beskjeden kommer når du er ved hendene, og kommer igjen til din er der. Er du et annet sted, er det Pip du skal til.
  guide(delta) {
    const { game, prints: { spot } } = this;
    this.quiz = (this.quiz ?? 0) - delta;
    const close = game.head.distanceTo(spot) < 2.6;
    if (this.quiz > 0 && close === this.close) return; // kommer du fram, får du vite det med en gang
    this.close = close;
    if (!close && this.since < SHOWS) return;
    this.quiz = AGAIN;
    game.say(close ? (game.inVR ? 'Put your hand here!' : 'Your turn! Press F.') : 'Go to Pip!', AGAIN - 1);
    if (!close) this.who(PIP)?.cry('sjimp-glad', 1.4);
  }

  // På skjerm snus blikket mykt mot det som skjer, i så mange sekunder. I brillene er det lyden som viser vei.
  look(delta, at, long = Infinity) {
    const { game: { camera, head, forward, inVR }, game } = this;
    if (inVR || this.since > long) return;
    const off = Math.atan2(-(at.x - head.x), -(at.z - head.z)) - Math.atan2(-forward.x, -forward.z);
    const quick = Math.min(1, delta * 2.4);
    game.turnBody(Math.atan2(Math.sin(off), Math.cos(off)) * quick);
    const up = Math.atan2(at.y - head.y, Math.hypot(at.x - head.x, at.z - head.z));
    camera.rotation.x += (THREE.MathUtils.clamp(up, -0.6, 0.75) - camera.rotation.x) * quick;
  }

  // Den kommer imot deg, så du ser den, og det er ingen steder å løpe her oppe. Da roper ingen at du skal det.
  get from() { return -AHEAD; }

  shout() {}

  // Vennene løper dit du kan se dem.
  refuge(m) {
    const { game: { head, forward }, mates } = this;
    const face = Math.atan2(forward.x, forward.z);
    const stub = Math.atan2(STUB.x - head.x, STUB.z - head.z);
    const hides = gap(head, STUB) < 4;
    let best = null;
    for (let i = 0; i < 14; i++) {
      const at = face + (Math.random() - 0.5) * 1.5;
      const far = 3 + 3 * Math.random();
      const spot = { x: head.x + Math.sin(at) * far, z: head.z + Math.cos(at) * far };
      const behind = hides && Math.abs(Math.atan2(Math.sin(at - stub), Math.cos(at - stub))) < 0.5;
      if (behind || !m.place.free(spot.x, spot.z) || mates.some((o) => o !== m && o.flight && gap(o.flight, spot) < 1)) continue;
      best = spot;
      break;
    }
    return best ?? m.somewhere();
  }

  take(delta) {
    super.take(delta);
    if (this.game.trip) return;
    const { spot, phase } = this;
    const risen = this.mates.find((m) => m.risen !== undefined);
    if (phase === 'comes') { if (this.taken > 1.2) this.look(delta, { x: spot.x, y: this.low + 9, z: spot.y }); }
    else if (risen) this.look(delta, { x: risen.x, y: Math.min(risen.chimp.ground + 0.6, this.low + 7), z: risen.z });
    else if (phase === 'snatches') this.look(delta, { x: spot.x, y: this.low + 1.2, z: spot.y });
  }

  // Alle hopper, og så er det Pip som gir deg en klem. Bestevennen din.
  sammen(delta) {
    const { game: { head }, mates, cuddle } = this;
    cuddle?.update(delta, mates);
    const pip = this.who(PIP);
    if (pip && !this.sent && this.since > 1.8) { this.sent = true; embrace(cuddle, pip); }
    for (const m of mates) {
      const [x, z] = AROUND[m.id];
      const hugs = m.act?.name === 'seek';
      m.update(delta, head, hugs ? null : { x, z, close: 1.2, speed: 3, act: this.since < 2.2 || Math.sin(this.since * 0.9 + m.id * 2) > 0.4 ? 'hop' : 'sit' });
    }
    if (this.since > HUG && pip?.act?.name !== 'seek' || this.since > HUG + 6) this.begin();
  }

  begin() {
    const { game, chapter } = this;
    this.low = this.deck(game.head.x, game.head.z) ?? 20;
    this.start();
    chapter.goal = DARKENS;
    game.sound?.once('torden');
    for (const m of this.mates) m.cry('sjimp-klynk', 1);
  }

  go(more) {
    this.over = true;
    this.quiet();
    this.game.quest.unmet = true;
    this.game.whisk({ to: 'martins-kart', dark: true, ...more });
  }

  leave() {
    this.gone = true;
    this.quiet();
    this.hint.dispose();
    for (const m of [...this.mates]) m.dispose();
    this.prints.dispose();
    if (this.game.me) this.game.me.legs = false;
  }
}
