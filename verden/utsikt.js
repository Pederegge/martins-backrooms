// Slutten på turen gjennom aperiket: utsiktspunktet over trekronene, i solnedgang. Vennene løper foran deg over taubrua.
// Der ute har de satt håndavtrykkene sine i en stubbe, og det er plass til ditt. Når dere har feiret det sammen, kommer UFO-en,
// og den tar først dem og så deg. Kartet er krone.js, og hva UFO-en gjør, står i ufojakt.js. Senere i spillet er stedet bare til å være på.
import * as THREE from 'three';
import { loadApes } from './ape.js';
import { heldSkip } from './film.js';
import { HandPrints, addStub } from './gjormehender.js';
import { SkipHint } from './hopp.js';
import { SEEN } from './intro.js';
import { Cuddle } from './kos.js';
import { embrace, friends } from './leder.js';
import { Pile } from './ruinlys.js';
import { gap } from './smaatt.js';
import { Terrain } from './terreng.js';
import { Raid } from './ufojakt.js';
import { outside } from './vakter.js';

const [BO, KIKI, PIP] = [0, 1, 2];
export const ARRIVE = { x: 13.1, y: 17, turn: 1 };   // du står på dekket i vest og ser utover brua, i ruter
export const STUB = { x: 57.5, z: 30.2, r: 0.62, tall: 1.6, turn: 0.05 }; // stubben med hendene. Ser du på dem, har du sola og innsjøen rett bak
const FROM = [[33, 35.2], [29.8, 35.9], [30.6, 34.3]];  // der vennene står når du kommer
const AROUND = [[55.2, 31.7], [59.7, 32.7], [58.9, 31.1]]; // og rundt stubben
const [DECK, BRIDGE] = [52.6, 35];  // der brua slutter i x, og midt på den i z
const SPREAD = [4.6, 1.7, 3.1];     // så langt foran deg løper de
const RUN = [2.6, 5.4];
const [SHOWS, WAITS] = [5, 24];     // sekunder ved stubben før du får vite hva du skal, og før det går videre uansett
const HUG = 9;                      // sekunder dere har sammen etterpå
const LONGEST = 75;                 // så lenge kan du gå rundt her før den kommer uansett
const EVENING = [4, 18];            // hvor på døgnet det er, se HOURS i krone.js
const DARKENS = 7;                  // og dit går det når UFO-en kommer
const smooth = THREE.MathUtils.smoothstep;

export class Lookout extends Raid {
  constructor(chapter) {
    const { game, bane, group } = chapter;
    super(game, group, { low: 20, floor: (x, z) => Math.max(this.deck(x, z) ?? 20, 12) });
    Object.assign(this, { chapter, bane, time: 0, part: 'bru', since: 0 });
    chapter.jump(...EVENING);
    bane.trunks.push({ x: STUB.x, z: STUB.z, r: STUB.r, top: this.low + STUB.tall, stand: true });
    const bark = new Pile();
    addStub(bark, { ...STUB, y: this.low, roots: 0.2 });
    const stem = bark.mesh(bane.scenery.mats.bark);
    group.add(stem);
    this.prints = new HandPrints(game, group, stem, { x: STUB.x, y: this.low, z: STUB.z, turn: STUB.turn });
    this.skippable = Boolean(localStorage.getItem(SEEN));
    if (!this.skippable) this.hint = new SkipHint(game);
    game.sound?.prepare('sjimp-glad', 'sjimp-rop', 'sjimp-klynk2', 'sjimp-skrik', 'sjimp-skrik2', 'torden', 'stot');
    this.company();
    this.ship(); // mens det er mørkt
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
    this.prints.update(this.on ? 0.8 : 0.25);
    if (this.on) this.take(delta);
    else if (!game.trip) {
      this.since += delta;
      this[this.part](delta);
      if (this.time > LONGEST && !this.on) this.begin();
    }
    const skip = this.hint ? this.hint.update(delta) : this.skippable && heldSkip(this, delta);
    if (skip || this.leaving) this.leaving += delta;
    const dark = Math.max(this.dark, Math.min(1, this.leaving / 0.5));
    if (dark > 0) { game.veil.visible = true; game.veil.material.opacity = dark; }
    if (this.leaving > 0.6) this.go({ bed: true }); else if (this.carried) this.go({ film: 'sett' });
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
      m.update(delta, head, there ? { x: ax, z: az, close: 0.4, speed: Math.max(speed, 3.2), act: 'beckon' } : { x: Math.max(x, FROM[m.id][0]), z: BRIDGE, close: 0.5, speed, act: 'beckon' });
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
    if (!prints.mine && !this.told && this.since > SHOWS) { this.told = true; game.say(game.inVR ? 'Press your hand here!' : 'Press F here!', 5); }
    if (prints.mine && this.had === undefined) this.had = this.since; // var det satt før, står du bare sammen litt
    if (this.had === undefined && this.since < WAITS) return;
    if (this.had !== undefined && this.since < 1.2) return;
    this.next('sammen');
    game.sound?.from('jubel', [STUB.x, this.low + 1, STUB.z], { level: 0.5, reach: 5 });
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
    this.hint?.dispose();
    for (const m of [...this.mates]) m.dispose();
    this.prints.dispose();
    if (this.game.me) this.game.me.legs = false;
  }
}
