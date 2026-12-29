// De seks neste oppdragene i den store jungelen: barna som gjemmer seg, kaketyven, lyktene, maleren, dragen og frukten langs rutsjebanen. Til slutt festen.
import * as THREE from 'three';
import { PIC, SHAPES, pulse } from './oppdragjungelbygg.js';
import { Favour } from './oppdragjungelgrunn.js';
import { SLIDES, along } from './lekekart.js';
import { GATES } from './lyktekart.js';
import { MIDDLE } from './landsby.js';
import { picture } from './ruinlys.js';
import { clamp, gap, smooth, wrap } from './smaatt.js';
import { TOWN } from './villmark.js';

const { sin, cos, min, max, hypot, atan2, PI, abs, floor } = Math;
const facing = (p, to) => atan2(to.x - p.x, to.z - p.z);

// --- 7. Barna som gjemmer seg ---

const HIDES = [[24.7, 65.4], [61.3, 88], [58.8, 67.2], [62.7, 97], [17.7, 107.3], [29.1, 42.9], [40.9, 92.1], [68.4, 67.9], [57.4, 97], [15.8, 69.9], [100.5, 101.1], [114, 75.5], [90.1, 104.7], [93.3, 69.5]]; // bak de store stammene
const KIDS = ['Peanut', 'Button', 'Tofu', 'Rolo'];

export class Kids extends Favour {
  static id = 'barna';
  static title = 'HIDE AND GIGGLE';
  static giver = 'Wumbo';
  static pic = 6;
  static asks = ['Four little ones are hiding! Help?', "I can't find the kids! Help me?"];

  begin() {
    const { kit } = this;
    this.kids = this.draw(HIDES, KIDS.length).map(([x, z], i) => {
      const at = { x, z, h: kit.floor(x, z, 3) };
      return { i, at, p: kit.lend(KIDS[i], { ...at, turn: this.rnd(i) * 6 }, 'sitte', () => this.found(i)), late: 1.5 * i };
    });
    this.home = kit.who('Wumbo')?.home ?? { x: 44.6, z: 74.6, h: 1 };
  }

  get says() { return 'Listen for giggles! Bring them to me!'; }
  get brief() { return 'Find four kids.\nThey giggle when they hide!'; }
  get thanks() { return 'All the kids are home!'; }
  get many() { return KIDS.length; }
  get with() { return this.kids.filter((k) => this.got.has(k.i) && !this.got.has(10 + k.i)); }
  get homes() { return this.kids.filter((k) => this.got.has(10 + k.i)).length; }
  get complete() { return this.homes === this.many; }
  get progress() { return this.with.length ? `${this.with.length} with you` : `${this.homes} of 4 home`; }
  get lost() { return this.kids.filter((k) => !this.got.has(k.i)); }
  get known() { return !this.lost.length; }
  get goal() {
    const { head } = this.kit.game;
    const near = [...this.lost].sort((a, b) => gap(a.at, head) - gap(b.at, head))[0];
    return near ? { x: near.at.x, y: near.at.h + 0.6, z: near.at.z } : { x: this.home.x, y: this.home.h + 1, z: this.home.z };
  }

  found(i) { this.kit.hit(i); }

  took(i, mine) {
    const { kit, kit: { join } } = this;
    const k = this.kids[i % 10];
    if (!k?.p) return;
    if (i < 10) {
      kit.shine({ x: k.at.x, y: k.at.h + 0.8, z: k.at.z });
      k.p.kept = true;
      if (!mine) join.popUp(k.p);
      join.join(k.p, true);
      join.say(k.p, ['You found me!', 'Hee hee! Again!', 'How did you see me?'], 2);
      return;
    }
    join.train = join.train.filter((o) => o !== k.p);
    kit.shine({ x: k.p.x, y: k.p.h + 0.9, z: k.p.z });
    k.p.kept = false;
    kit.lend(KIDS[k.i], { x: k.p.x, z: k.p.z, h: k.p.h, turn: k.p.turn }, 'hopp', () => {});
    if (!this.complete) kit.game.say(`${this.homes} of 4 home!`, 2);
  }

  update() {
    const { kit, kit: { game: { head }, dots } } = this;
    for (const k of this.kids) {
      const { p, at, i } = k;
      if (this.got.has(10 + i)) { p?.flock.play(p, 'hopp'); continue; }
      if (this.got.has(i)) { if (gap(head, this.home) < 7 && head.y < 4) kit.hit(10 + i); continue; }
      const far = gap(at, head);
      if (p) { p.turn = facing(at, head) + (far > 5 ? PI : 0); p.flock.play(p, far < 5 ? 'hopp' : 'sitte'); }
      if (this.time > k.late) {
        k.late = this.time + clamp(far * 0.2, 2.4, 6) + this.rnd(i);
        if (far < 34) kit.sound('sjimp-glad', { x: at.x, y: at.h + 0.6, z: at.z }, { level: 0.75, rate: 1.7 + 0.12 * i, reach: 9 });
        k.puff = this.time;
      }
      // Bladene over gjemmestedet rister når den fniser.
      const t = this.time - (k.puff ?? -9);
      if (t < 1.1 && far < 30) for (let n = 0; n < 6; n++) dots.dot(at.x + (0.25 + 0.5 * t) * sin(n * 1.05), at.h + 0.75 + 0.9 * t - 0.7 * t * t, at.z + (0.25 + 0.5 * t) * cos(n * 1.05), 0.13, PIC.star, { tint: [0.75, 1, 0.4], add: 1, alpha: 1 - t / 1.1, turn: t * 5 });
      if (far < 1.9 && abs(head.y - at.h - 0.8) < 1.6) kit.hit(i);
    }
  }
}

// --- 8. Kaketyven ---

const [REDFUR, BLUEFUR, BROWNFUR] = [[2.2, 0.35, 0.16], [0.22, 0.26, 1.2], [0.6, 0.36, 0.2]];
const SUSPECTS = [
  { name: 'Kiwi', clip: 'tromme', big: true, fur: REDFUR, words: ['Big feet!', 'Red fur!', 'Drum sticks!'], drops: 'stick' },
  { name: 'Fifi', clip: 'fiske', big: true, fur: REDFUR, words: ['Big feet!', 'Red fur!', 'A fishing float!'], drops: 'hook' },
  { name: 'Sunny', clip: 'sjonglere', big: false, fur: BLUEFUR, words: ['Small feet!', 'Blue fur!', 'Juggling balls!'], drops: 'toy' },
  { name: 'Muffin', clip: 'balanse', big: false, fur: BROWNFUR, words: ['Small feet!', 'Brown fur!', 'A round ball!'], drops: 'log' },
];
const LINE = [[46.0, 69.6], [47.7, 68.8], [49.4, 68.1], [51.1, 67.5]];
const TRAILS = [[[37.4, 82.4], [31.2, 88.8], [27.2, 97], [30.4, 105.4]], [[37.4, 82.4], [46.6, 80.4], [56, 79.4], [66.6, 84.2]]];
const DENIES = ['Not me! I was asleep!', 'No way! I hate cake!', 'Me? Look again!', 'Wrong ape! Hee hee!'];

export class Mystery extends Favour {
  static id = 'kake';
  static title = 'WHO ATE THE CAKE?';
  static giver = 'Bruno';
  static pic = 7;
  static asks = ['Somebody ate the party cake! Help?', 'My cake is gone! Help me?'];

  begin() {
    const { kit } = this;
    this.thief = floor(this.rnd(3) * 4);
    this.trail = TRAILS[floor(this.rnd(4) * 2)].map(([x, z]) => ({ x, z, y: kit.floor(x, z, 3) }));
    const who = SUSPECTS[this.thief];
    const seats = this.draw([0, 1, 2, 3], 4);
    this.line = SUSPECTS.map((s, i) => { const [x, z] = LINE[seats[i]]; const at = { x, z, h: kit.floor(x, z, 3) }; return { ...s, i, at, p: kit.lend(s.name, { ...at, turn: facing(at, { x: 50, z: 76 }) }, s.clip, () => this.accuse(i)) }; });
    this.items = [SHAPES.cake(), SHAPES.tuft(who.fur), SHAPES[who.drops]()].map((pile) => kit.props.add(pile));
    this.items.forEach((item, i) => kit.props.put(item, this.spot(i), { yaw: i, size: 1.5 }));
    // Sporene: ett for hvert skritt, annenhver side.
    this.steps = [];
    const stride = who.big ? 0.62 : 0.44;
    for (let i = 0; i < 3; i++) {
      const [a, b] = [this.trail[i], this.trail[i + 1]];
      const long = gap(a, b), way = facing(a, b);
      for (let s = 0.7, k = 0; s < long - 0.4; s += stride, k++) {
        const side = (k % 2 ? 1 : -1) * stride * 0.26;
        const bend = 0.9 * sin((s / long) * PI) * (i % 2 ? 1 : -1);
        const x = a.x + sin(way) * s + cos(way) * (side + bend), z = a.z + cos(way) * s - sin(way) * (side + bend);
        this.steps.push({ x, z, y: kit.bane.earth(x, z) + 0.035, leg: i, turn: way + PI });
      }
    }
  }

  spot(i) { return i ? this.trail[i] : this.trail[0]; }
  get says() { return 'Look at the plate! Follow the feet!'; }
  get brief() { return 'Find three clues.\nThen pick the cake thief!'; }
  get thanks() { return 'You solved it! What a detective!'; }
  get many() { return 4; }
  get next() { return [0, 1, 2].find((i) => !this.got.has(i)); }
  get progress() { return this.next === undefined ? 'Who was it?' : `${this.got.size} of 3 clues`; }
  get known() { return this.next === 0 || this.next === undefined; }
  get goal() { if (this.next === undefined) return { x: 48.6, y: 2.6, z: 69 }; const { x, y, z } = this.spot(this.next); return { x, y: y + 0.5, z }; }

  took(i, mine) {
    const { kit } = this;
    if (i > 2) { const s = this.line[this.thief]; kit.join.say(s.p, 'Okay... It was SO good!', 3.5); if (s.p) kit.shine({ x: s.at.x, y: s.at.h + 1.2, z: s.at.z }); return; }
    kit.game.sound?.once('nokkel');
    kit.shine({ ...this.spot(i), y: this.spot(i).y + 0.4 });
    if (mine) kit.game.shudder?.(0.4, 90);
    kit.told = null;
    kit.game.say(`Clue ${i + 1}: ${SUSPECTS[this.thief].words[i]}${this.next === undefined ? '\nNow find the thief at the gate!' : ''}`, 4.5);
  }

  accuse(i) {
    const { kit } = this;
    const s = this.line[i];
    if (this.time < (s.rest ?? 0)) return;
    s.rest = this.time + 3;
    if (this.next !== undefined) { kit.join.say(s.p, ['Me? Prove it!', 'Find the clues first!'], 2); return; }
    if (i === this.thief) { kit.hit(3); return; }
    s.cleared = true;
    kit.join.say(s.p, DENIES[i], 2.4);
    kit.game.sound?.once('sjimp-klynk2');
  }

  use({ i }) { this.accuse(i); }

  update() {
    const { kit, kit: { game: { head }, dots } } = this;
    const size = SUSPECTS[this.thief].big ? 0.42 : 0.27;
    const upto = this.next ?? 3;
    let near = 0;
    for (const s of this.steps) {
      const far = gap(s, head);
      if (s.leg >= upto || far > 17 || near > 70) continue;
      near++;
      dots.dot(s.x, s.y, s.z, size, PIC.foot, { alpha: 0.85 * smooth(17, 12, far), lies: 2, turn: s.turn });
    }
    for (let i = 0; i < 3; i++) {
      const at = this.spot(i);
      if (this.got.has(i) || i > upto) continue;
      if (i === 0 || gap(at, head) < 20) for (let k = 0; k < 3; k++) { const t = (this.time * 0.4 + k / 3) % 1; dots.dot(at.x + 0.3 * sin(k * 2.1 + this.time), at.y + 0.2 + 0.7 * t, at.z + 0.3 * cos(k * 2.1 + this.time), 0.1, PIC.star, { tint: [1, 0.9, 0.5], add: 1, alpha: sin(PI * t) }); }
      if (i === upto && gap(at, head) < 1.5 && head.y - at.y < 2.2) kit.hit(i);
    }
    this.tip = null;
    for (const s of this.line) {
      if (!s.p) continue;
      s.p.turn += wrap((gap(s.at, head) < 6 ? facing(s.at, head) : facing(s.at, { x: 50, z: 76 })) - s.p.turn) * 0.08;
      s.p.flock.play(s.p, s.clip);
      const at = { x: s.at.x, y: s.at.h + 0.8, z: s.at.z };
      if (this.next === undefined && !s.cleared && !this.tip && gap(s.at, head) < 2.3 && kit.faces(at, 2.8, 0.85)) this.tip = { words: 'it was you!', at: { ...at, y: at.y - 0.25 }, i: s.i };
      if (s.cleared && gap(s.at, head) < 14) dots.dot(s.at.x, s.at.h + 1.5 * s.p.size + 0.25, s.at.z, 0.34, PIC.tick);
    }
  }
}

// --- 9. Lyktene ---

const SWARMS = [[52.6, 69.6], [44.6, 86.4], [55.6, 94], [71.4, 93.4], [86, 84.4], [66.4, 70], [96, 87], [60.6, 76]];
const [KEEPS, HOLDS] = [38, 3]; // sekunder ildfluene blir hos deg, og hvor mange du har plass til

export class Lanterns extends Favour {
  static id = 'lykter';
  static title = 'FIREFLY LANTERNS';
  static giver = 'Pogo';
  static pic = 8;
  static asks = ['The lanterns are dark! Help me?', 'I need fireflies! Can you catch some?'];

  begin() {
    const { kit } = this;
    const [a, b] = TOWN.bridges;
    const on = (br, k, side) => ({ x: br.x + side * 0.62, y: br.h0 + (br.h1 - br.h0) * k + 1.05, z: br.z0 + (br.z1 - br.z0) * k });
    const gate = GATES[0];
    this.lamps = [on(a, 0.25, 1), on(a, 0.75, -1), on(b, 0.3, 1), on(b, 0.7, -1), { x: gate.x, y: kit.bane.earth(gate.x, gate.z) + 1.7, z: gate.z }, { x: 65.6, y: kit.floor(65.6, 88.6, 3) + 1.35, z: 88.6 }]
      .map((at, i) => ({ i, at, item: kit.props.add(SHAPES.lantern(false)), glow: 0 }));
    this.swarms = this.draw(SWARMS, 5).map(([x, z], i) => ({ x, z, y: kit.floor(x, z, 3) + 1.15, i, back: 0 }));
    this.flies = []; // når hver av dem du har med deg, blir borte
  }

  get says() { return 'Catch fireflies! Light all six!'; }
  get brief() { return 'Catch fireflies in the grass.\nThey only stay a little while!'; }
  get thanks() { return 'So pretty! All the lights are on!'; }
  get many() { return 6; }
  get progress() { return `${this.got.size} of 6 lit`; }
  get stage() { return `${this.got.size} ${this.flies.length}`; }
  get known() { return this.flies.length > 0; }
  get goal() {
    const { head } = this.kit.game;
    const by = (list, at = (o) => o) => [...list].sort((p, q) => gap(at(p), head) - gap(at(q), head))[0];
    if (this.flies.length) return by(this.lamps.filter((l) => !this.got.has(l.i)), (l) => l.at)?.at ?? null;
    return by(this.swarms.filter((s) => s.back < this.time)) ?? null;
  }

  update(delta) {
    const { kit, kit: { game, game: { head }, dots } } = this;
    for (const s of this.swarms) {
      if (s.back > this.time) continue;
      if (gap(s, head) > 40) continue;
      for (let i = 0; i < 6; i++) {
        const t = this.time * (0.7 + 0.1 * i) + i * 2;
        dots.glow(s.x + 0.6 * sin(t), s.y + 0.35 * sin(t * 1.7 + i), s.z + 0.6 * cos(t * 0.9), 0.2 + 0.08 * pulse(this.time * 3 + i), [0.8, 1, 0.3], 1.3);
      }
      dots.glow(s.x, s.y, s.z, 2.4, [0.6, 0.9, 0.25], 0.25);
      if (this.flies.length < HOLDS && kit.takes(s, 1.05, 0.6)) {
        s.back = this.time + 22;
        while (this.flies.length < HOLDS) this.flies.push(this.time + KEEPS);
        kit.idle = 0;
        game.sound?.from('ping', [s.x, s.y, s.z], { level: 0.6, rate: 1.8, reach: 5 });
        game.shudder?.(0.3, 90);
        game.say(this.told ? 'Got them!' : 'Got them! Now up\nto the lanterns!', 2.4);
        this.told = true;
      }
    }
    if (this.flies.length && this.flies[0] < this.time) { this.flies.shift(); if (!this.flies.length) game.say('They flew away!\nCatch some more.', 2.6); }
    this.flies.forEach((until, i) => {
      const at = kit.hip(0, 0.2);
      const t = this.time * 2 + i * 2.1;
      const fade = min(1, (until - this.time) / 8);
      dots.glow(at.x + 0.16 * sin(t), at.y + 0.08 * sin(t * 1.4), at.z + 0.16 * cos(t), 0.2, [0.8, 1, 0.3], 1.5 * (fade < 1 ? 0.35 + 0.65 * fade * pulse(this.time, 9) : 1));
    });
    for (const l of this.lamps) {
      const lit = this.got.has(l.i);
      l.glow += ((lit ? 1 : 0) - l.glow) * min(1, delta * 3);
      const { x, y, z } = l.at;
      kit.props.put(l.item, { x, y: y - 0.15, z }, { yaw: 0.2 * sin(this.time * 0.7 + l.i), roll: 0.05 * sin(this.time * 1.1 + l.i), size: 1.25 });
      if (l.glow > 0.02) dots.glow(x, y, z, 2.6 * l.glow, [1, 0.68, 0.25], 0.8);
      else if (this.flies.length) dots.dot(x, y, z, 0.7 + 0.15 * pulse(this.time, 4), PIC.ring, { tint: [1, 0.85, 0.4], add: 1, alpha: 0.6 });
      if (!lit && this.flies.length && (kit.hand(l.at, 0.5) || head.distanceTo(l.at) < 1.5)) { this.flies.shift(); kit.hit(l.i); }
    }
  }

  took(i, mine) {
    const { kit } = this;
    const l = this.lamps[i];
    if (!l) return;
    l.item.pile = SHAPES.lantern(true);
    kit.props.stale = true;
    kit.shine(l.at);
    kit.sound('ping', l.at, { level: 0.7, rate: 0.75 * 2 ** ([0, 4, 7, 12, 14, 16][this.got.size - 1] / 12), reach: 9 });
    if (mine) kit.game.shudder?.(0.4, 110);
  }
}

// --- 10. Maleren ---

// Der bildene er malt: øyet, og retningen det ser. Bildene er tatt i spillet med verktoy/oppdragsbilder.cjs, i samme rekkefølge.
export const VIEWS = [
  { at: [36, 2.4, 100.5], look: [36, 4.6, 118] },       // tempelet fra trappen
  { at: [73, 1.5, 55.6], look: [73, 4.4, 14] },         // fossen over lagunen
  { at: [80, 1.9, 84], look: [66, 2.6, 78] },           // leiren
  { at: [46.6, 1.9, 74.6], look: [30, 2.6, 70] },       // porten til landsbyen
  { at: [106, 1.6, 113], look: [118, 3.4, 123] },       // soppskogen
  { at: [81, 1.3, 41.6], look: [92, 2.6, 24] },         // fra brygga
  { at: [104.6, 14, 88.4], look: [120, 16, 78] },       // fra kjempetrærne
  { at: [48.3, 14.9, 76.8], look: [60, 10, 66] },       // fra broen ved trehusene
];
const [WIDE, HIGH] = [0.3, 0.2];

export class Painter extends Favour {
  static id = 'maler';
  static title = 'LOST VIEWS';
  static giver = 'Nana';
  static pic = 9;
  static asks = ['I forgot where I painted these! Help?', 'Where is this place? Help me?'];

  begin() {
    const { kit } = this;
    this.views = this.draw(VIEWS.map((_, i) => i), 3);
    this.frame = kit.props.add(SHAPES.frame());
    this.canvas = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
    this.canvas.frustumCulled = this.canvas.visible = false;
    kit.group.add(this.canvas);
    picture('oppdragsbilder-1', { repeat: false }).then((map) => { this.canvas.material.map = map; this.canvas.material.needsUpdate = true; this.ready = true; }).catch(() => {});
    this.turnTo(0);
    this.held = 0;
  }

  get says() { return 'Three paintings! Find where I stood!'; }
  get brief() { return 'Stand where it was painted.\nThe frame glows when you are close!'; }
  get thanks() { return 'Yes! That is the place!'; }
  get many() { return 3; }
  get n() { return [0, 1, 2].find((i) => !this.got.has(i)) ?? 2; }
  get view() { return VIEWS[this.views[this.n]]; }
  get progress() { return `Painting ${this.n + 1} of 3`; }
  get goal() { const [x, y, z] = this.view.at; return this.kit.idle > 55 ? { x, y, z } : null; }

  // Hvilket av de åtte bildene i arket som er på rammen.
  turnTo(n) {
    const i = this.views[n];
    const [u, v] = [(i % 4) / 4, 1 - floor(i / 4) / 2];
    this.canvas.geometry.attributes.uv.array.set([u, v, u + 0.25, v, u, v - 0.5, u + 0.25, v - 0.5]);
    this.canvas.geometry.attributes.uv.needsUpdate = true;
  }

  update(delta) {
    const { kit, kit: { game, dots, props } } = this;
    const { head, forward, camera } = game;
    const { at: [x, y, z], look: [a, b, c] } = this.view;
    const far = hypot(head.x - x, (head.y - y) * 0.7, head.z - z);
    const l = hypot(a - x, b - y, c - z);
    const straight = (forward.x * (a - x) + forward.y * (b - y) + forward.z * (c - z)) / l;
    const warm = clamp(1 - (far - 2) / 34, 0, 1);
    this.warm = (this.warm ?? 0) + (warm - (this.warm ?? 0)) * min(1, delta * 3);
    // Bildet henger foran deg, nede til venstre, og kommer opp når du ser ned mot det.
    const low = game.inVR ? clamp((-forward.y - 0.15) * 1.6, 0, 1) : 0;
    const spot = game.inVR ? new THREE.Vector3(-0.2, -0.4 + 0.12 * low, -0.62).applyMatrix4(camera.matrixWorld) : new THREE.Vector3(-0.42, -0.25, -0.8).applyMatrix4(camera.matrixWorld);
    this.at = this.at && game.inVR ? this.at.lerp(spot, min(1, delta * 7)) : spot;
    const turn = new THREE.Quaternion().setFromRotationMatrix(camera.matrixWorld);
    props.put(this.frame, this.at, { turn });
    this.canvas.visible = Boolean(this.ready);
    this.canvas.position.copy(this.at).addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(turn), 0.004);
    this.canvas.quaternion.copy(turn);
    const { warm: w } = this;
    const tint = [0.25 + 0.95 * w, 0.5 + 0.25 * w, 1.1 - 0.95 * w]; // blå er kaldt, gul er varmt
    dots.glow(this.at.x, this.at.y, this.at.z, 0.72 + 0.1 * pulse(this.time, 2 + 7 * w), tint, 0.35 + 0.6 * w);
    // Står du riktig, er det en liten sirkel på bakken der maleren sto.
    if (far < 8) for (let i = 0; i < 2; i++) { const t = (this.time * 0.5 + i / 2) % 1; dots.dot(x, y - (y > 10 ? 0.72 : 0.8) + 0.05, z, 0.5 + 1.1 * t, PIC.ring, { tint: [1, 0.85, 0.4], alpha: (1 - t) * smooth(8, 5, far), add: 1, lies: 2 }); }
    this.held = far < 1.9 && straight > 0.86 ? this.held + delta : 0;
    if (far < 1.9 && straight <= 0.86 && !this.hinted) { this.hinted = true; game.say('Now look the right way!', 2.4); }
    if (this.held > 0.7) kit.hit(this.n);
  }

  took(i, mine) {
    const { kit } = this;
    const { x, y, z } = kit.game.head;
    if (mine) kit.shine({ x: x + kit.game.forward.x, y, z: z + kit.game.forward.z });
    kit.game.sound?.once('nokkel');
    this.held = 0;
    this.hinted = false;
    if (this.got.size < 3) { this.turnTo(this.n); kit.told = null; kit.game.say('That is it! Next painting.', 3); }
  }

  end() { this.canvas.removeFromParent(); this.canvas.geometry.dispose(); this.canvas.material.dispose(); }
}

// --- 11. Dragen ---

const FLIGHTS = [
  { kite: [117.4, 53.6, 22], kid: [71.4, 57.4], from: 'The tallest giant tree' },
  { kite: [138.8, 69.4, 20], kid: [105, 62], from: 'The far giant tree' },
  { kite: [106.8, 94.6, 14], kid: [80.6, 87.6], from: 'The first giant trees' },
];

export class Kite extends Favour {
  static id = 'drage';
  static title = 'KITE RESCUE';
  static giver = 'Jojo';
  static pic = 10;
  static asks = ['My kite is stuck! Can you get it?', 'My kite! Way up there! Help?'];

  begin() {
    const { kit } = this;
    const f = this.flight = FLIGHTS[floor(this.rnd(2) * FLIGHTS.length)];
    const [x, z, h] = f.kite;
    this.spot = { x, y: kit.floor(x, z, h) + 1.1, z };
    this.kid = { x: f.kid[0], z: f.kid[1] };
    this.kid.h = kit.floor(this.kid.x, this.kid.z, 3);
    this.p = kit.lend('Jojo', { ...this.kid, turn: facing(this.kid, this.spot) }, 'rop');
    this.item = kit.props.add(SHAPES.kite());
    this.has = false;
  }

  get says() { return 'I will wait down there! Fly it to me!'; }
  get brief() { return `${this.flight.from}.\nTake the kite and jump!`; }
  get thanks() { return 'Wheee! Best flight ever!'; }
  get flies() { return this.has && !this.over; }
  get known() { return true; }
  get progress() { return this.has ? 'Fly to Jojo!' : 'Get the kite'; }
  get stage() { return String(this.has); }
  get goal() { return this.has ? { x: this.kid.x, y: this.kid.h + 1, z: this.kid.z } : this.spot; }

  update() {
    const { kit, kit: { game, game: { head }, props, dots }, spot } = this;
    if (this.p) { this.p.flock.play(this.p, this.has && gap(head, this.kid) < 20 ? 'hopp' : 'rop'); this.p.turn = facing(this.kid, this.has ? head : spot); }
    if (!this.has) {
      props.put(this.item, { x: spot.x, y: spot.y + 0.03 * sin(this.time * 3), z: spot.z }, { yaw: 0.6 + 0.1 * sin(this.time * 2.2), roll: 0.5 + 0.08 * sin(this.time * 3.4), size: 1.2 });
      dots.glow(spot.x, spot.y, spot.z, 2.4, [1, 0.6, 0.3], 0.35);
      if (kit.takes(spot, 1.3, 0.7)) {
        this.has = true;
        kit.idle = 0;
        kit.sound('blader', spot, { level: 0.9, rate: 1.3 });
        game.shudder?.(0.6, 150);
        game.say('Got it! Jump off\nand look where you fly!', 4);
      }
      return;
    }
    // Over hodet når du flyr, og på ryggen når du går eller klatrer.
    const air = this.air = clamp((this.air ?? 0) + (this.sails ? 0.09 : -0.09), 0, 1);
    this.sails = false;
    const { yaw } = kit;
    const back = 0.42 * (1 - air) + 0.3 * air;
    props.put(this.item, { x: head.x + sin(yaw) * back, y: head.y - 0.35 + 1.35 * air + 0.04 * sin(this.time * 3), z: head.z + cos(yaw) * back }, { yaw, pitch: -1.15 * air, roll: 0.09 * sin(this.time * 2.2) * air, size: 0.75 + 0.85 * air });
    if (air > 0.4) for (let i = 0; i < 6; i++) { const t = (this.time * 0.9 + i / 6) % 1; dots.dot(head.x + sin(yaw) * (0.8 + 2.4 * t) + 0.6 * sin(i * 2), head.y + 0.9 + 0.3 * cos(i * 2.6), head.z + cos(yaw) * (0.8 + 2.4 * t) + 0.6 * cos(i * 2), 0.1, PIC.star, { tint: [1, 0.85, 0.4], add: 1, alpha: 1 - t }); }
    if (gap(head, this.kid) < 3.4 && head.y - this.kid.h < 3) kit.hit(0);
  }

  took() { if (this.p) this.kit.join.say(this.p, ['You FLEW! Again, again!', 'Did you see that?!'], 3); }
}

// --- 12. Frukten langs rutsjebanen ---

export class Fruit extends Favour {
  static id = 'frukt';
  static title = 'FRUIT SLIDE';
  static giver = 'Tiko';
  static pic = 11;
  static asks = ['Fruit is stuck along the slide! Help?', 'My shop is empty! Can you help?'];

  begin() {
    const { kit } = this;
    this.slide = SLIDES.reduce((a, b) => (a.path[0].y < b.path[0].y ? a : b)); // den andre begynner på toppen, som er låst til du har fortjent den
    const [p, q] = [new THREE.Vector3(), new THREE.Vector3()];
    const many = 9;
    let side = this.rnd(6) < 0.5 ? 1 : -1;
    this.fruits = Array.from({ length: many }, (_, i) => {
      const s = 9 + ((this.slide.long - 18) * i) / (many - 1);
      if (this.rnd(20 + i) < 0.62) side = -side;
      along(this.slide, s, p);
      along(this.slide, s + 0.6, q).sub(p).setY(0).normalize();
      return { i, s, side, at: { x: p.x - q.z * side * 0.72, y: p.y + 0.78, z: p.z + q.x * side * 0.72 }, item: kit.props.add(SHAPES.fruit(i % 3)) };
    });
    this.top = { x: this.slide.path[0].x, y: this.slide.path[0].y + 1.2, z: this.slide.path[0].z };
  }

  get says() { return 'Grab the fruit while you slide!'; }
  get brief() { return this.kit.game.inVR ? 'Find the top of the slide.\nReach out on the way down!' : 'Find the top of the slide.\nA and D to reach out!'; }
  get thanks() { return 'My shop is full! Take a banana!'; }
  get many() { return 6; }
  get progress() { return `${min(6, this.got.size)} of 6 fruits`; }
  get goal() { return this.kit.chapter.rides?.on ? null : this.top; }
  get known() { return true; }

  update() {
    const { kit, kit: { game, chapter: { rides }, props, dots } } = this;
    const on = rides?.on?.slide === this.slide ? rides.on : null;
    if (this.rode && !on && this.got.size < 6) game.say(`${this.got.size} of 6! Slide again!`, 2.8);
    this.rode = Boolean(on);
    let lean = 0;
    if (on && !game.inVR) {
      along(this.slide, on.at + 1.2, this.ahead ??= new THREE.Vector3());
      const [dx, dz] = [this.ahead.x - game.head.x, this.ahead.z - game.head.z];
      const cross = (dx * game.forward.z - dz * game.forward.x) / (hypot(dx, dz) || 1);
      lean = game.keys.has('KeyD') || game.keys.has('ArrowRight') ? 1 : game.keys.has('KeyA') || game.keys.has('ArrowLeft') ? -1 : cross > 0.35 ? 1 : cross < -0.35 ? -1 : 0;
    }
    for (const f of this.fruits) {
      if (this.got.has(f.i)) { props.hide(f.item); continue; }
      props.put(f.item, { ...f.at, y: f.at.y + 0.04 * sin(this.time * 2 + f.i) }, { yaw: this.time + f.i, size: 1.5 });
      if (game.head.distanceTo(f.at) < 40) dots.glow(f.at.x, f.at.y, f.at.z, 1.3, [1, 0.75, 0.3], 0.4);
      if (!on) continue;
      if (kit.hand(f.at, 0.5) || (lean === f.side && abs(on.at - f.s) < 1.1)) kit.hit(f.i);
    }
  }

  took(i, mine) {
    const { kit } = this;
    const f = this.fruits[i];
    if (!f) return;
    kit.shine(f.at);
    kit.sound('ping', f.at, { level: 0.8, rate: 0.9 * 2 ** ([0, 2, 4, 7, 9, 12][min(5, this.got.size - 1)] / 12), reach: 9 });
    if (mine) kit.game.shudder?.(0.6, 80);
  }
}

// --- Festen ---

const LONG = 46; // sekunder

export class Party extends Favour {
  static id = 'fest';
  static title = 'THE BIG PARTY';
  static giver = 'Tiko';
  static pic = 12;
  static asks = ['Everything is ready! Start the party?', 'You did it! Party time?'];

  begin() { this.shots = []; this.next = 1.5; }
  get says() { return 'LET US PARTY!'; }
  get brief() { return 'Thank you for helping us all!\nDance with us!'; }
  get thanks() { return 'Best party ever!'; }
  get progress() { return 'Dance!'; }
  get goal() { return gap(this.kit.game.head, MIDDLE) > 18 ? { x: MIDDLE.x, y: 3, z: MIDDLE.z } : null; }
  get known() { return true; }

  update(delta) {
    const { kit, kit: { dots, game, chapter: { village } } } = this;
    village?.play.cheer(1.5);
    if (this.time > this.next) {
      const n = floor(this.time * 3);
      this.next = this.time + (this.time > LONG - 9 ? 0.45 : 1.3);
      const { head } = game;
      const a = gap(head, MIDDLE) < 22 ? atan2(game.forward.x, game.forward.z) + 1.7 * (this.rnd(n) - 0.5) : 6.28 * this.rnd(n);
      const from = gap(head, MIDDLE) < 22 ? head : MIDDLE; // foran deg, der du ser dem
      const at = { x: from.x + (9 + 3 * this.rnd(n + 5)) * sin(a), y: 3, z: from.z + (9 + 3 * this.rnd(n + 5)) * cos(a) };
      this.shots.push({ x: at.x, z: at.z, top: 7.5 + 4 * this.rnd(n + 9), at: this.time, tint: [[1.4, 0.08, 0.06], [1.5, 0.6, 0.03], [0.1, 1.2, 0.15], [0.08, 0.45, 1.6], [1.4, 0.08, 1]][n % 5], n });
      kit.sound('susing', at, { level: 0.4, rate: 1.8, reach: 14 });
    }
    // Rakettene: opp med hale, og så en krone av stjerner som faller.
    for (const s of this.shots) {
      const t = this.time - s.at;
      if (t < 0.9) { const y = 2 + (s.top - 2) * (1 - (1 - t / 0.9) ** 2); for (let i = 0; i < 3; i++) dots.glow(s.x, y - i * 0.5, s.z, 0.7 - 0.18 * i, [1, 0.8, 0.5], 1); continue; }
      const u = t - 0.9;
      if (!s.burst) { s.burst = true; kit.sound('eksplosjon', { x: s.x, y: s.top, z: s.z }, { level: 0.22, rate: 1.9, reach: 26 }); }
      const wide = 3.6 * (1 - Math.exp(-2.6 * u));
      const [big, dim] = [min(1, 4 * u) * (1 - 0.45 * u / 1.9), min(1, 2.2 * (1 - u / 1.9))];
      for (let i = 0; i < 28; i++) {
        const b = i * 2.4, up = 1 - (2 * (i + 0.5)) / 28, r = Math.sqrt(1 - up * up);
        for (const [k, size, tint] of [[0.8, 0.8, s.tint], [1, 1.5, s.tint], [1, 0.45, [1, 1, 0.9]]]) { // halen, stjernen og det hvite i midten
          const w = wide * k;
          dots.dot(s.x + cos(b) * r * w, s.top + up * w - 1.3 * u * u * k, s.z + sin(b) * r * w, size * big, PIC.star, { tint, add: k < 1 ? 0.4 : 0.1, alpha: 1.5 * dim * k, turn: u + i });
        }
      }
      if (u < 0.35) dots.glow(s.x, s.top, s.z, 7 * (0.35 - u) / 0.35, s.tint, 0.8);
    }
    this.shots = this.shots.filter((s) => this.time - s.at < 2.8);
    // Konfetti rundt deg.
    const { head } = game;
    if (gap(head, MIDDLE) < 20) for (let i = 0; i < 46; i++) { const t = (this.time * 0.16 + i * 0.137) % 1; dots.dot(head.x + (1.6 + (i % 5) * 0.7) * sin(i * 2.4) + 0.4 * sin(this.time + i), head.y + 2.6 - 4 * t, head.z + (1.6 + (i % 5) * 0.7) * cos(i * 2.4), 0.13, PIC.star, { tint: [[1.4, 0.1, 0.08], [1.5, 0.65, 0.05], [0.12, 1.1, 0.2], [0.1, 0.5, 1.5]][i % 4], alpha: 1, turn: this.time * 3 + i }); }
    if (this.time > LONG) kit.hit(0);
  }
}
