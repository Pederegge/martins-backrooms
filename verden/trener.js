// Viser hvordan du får opp farten, når du trenger det: to lysende hender foran deg og noen få ord.
// Når du har fått det til én gang, sier den ikke mer.
import * as THREE from 'three';
import { ghost, handShape } from './viserhender.js';

const STORE = { land: 'chimps.fort', vann: 'chimps.svomt' };
const HELD = 'chimps.holdt';
const JUMPED = 'chimps.hoppet';
export const PAUSED = 'chimps.pauset';
const BREAK = 70;      // sekunder du styrer selv før du får vite hvor pausen er
const RESTS = 0.9;     // sekunder en hånd ligger inntil noe du kan klatre i, før du får se knappen
const GRIP = 7;        // så lenge står den der
const LEAPS = 25;      // sekunder du går omkring før du får vite om hoppeknappen
const WORDS = { land: 'Pull faster!\nLeft, right, left, right.', vann: 'Reach out.\nPush the water back!' };
const PRAISE = { land: 'Fast!', vann: 'Great swimming!' };
const SHOW = 8;        // sekunder hendene er der
const PAUSE = 35;      // og så lenge til neste gang
const MOST = 3;        // flere ganger sier den det ikke på samme tur
const FIRST = { land: 5, vann: 2.5 }; // sekunder på bakken eller i vannet før den hjelper deg første gang
const FULL = 0.95;     // da er rytmen god nok

const smooth = THREE.MathUtils.smoothstep;
export const kept = (key) => { try { return localStorage.getItem(key) === '1'; } catch { return false; } };
export const keep = (key) => { try { localStorage.setItem(key, '1'); } catch { /* da kommer tipset igjen neste gang */ } };
const known = (key) => kept(STORE[key]);

export class Coach {
  constructor(game) {
    this.game = game;
    this.glow = ghost();
    this.group = new THREE.Group();
    this.hands = [-1, 1].map((side) => {
      const m = new THREE.Mesh(handShape(side), this.glow);
      m.rotation.order = 'YXZ';
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    });
    this.group.visible = false;
    game.scene.add(this.group);
    this.learned = { land: known('land'), vann: known('vann') };
    this.times = { land: 0, vann: 0 };
    this.spent = { land: 0, vann: 0 };
    this.taught = 0;
    this.held = kept(HELD);
    this.jumped = kept(JUMPED);
    this.paused = kept(PAUSED);
    this.playing = 0;
    this.rests = { L: 0, R: 0 };
    this.gripping = 0; // sekunder igjen med gripeknappen på hånden
    this.roaming = 0;
    this.left = 0;
    this.wait = { land: 0, vann: 0 };
  }

  learn(kind) {
    this.learned[kind] = true;
    keep(STORE[kind]);
    if (this.left > 0 && this.kind === kind) { this.left = Math.min(this.left, 0.6); this.game.say(PRAISE[kind], 2); }
  }

  // Lyser merkene ekstra nå?
  get teaching() { return this.gripping > 0 ? 1 : 0; }

  // Ligger hånden inntil noe du kan klatre i, eller drar du i det uten å klemme, får du se knappen på den hånden. Har du holdt deg fast én gang, kan du det.
  holding(delta, free) {
    const { game, game: { arms } } = this;
    if (this.held) return;
    if (arms.everHeld) {
      this.held = true;
      keep(HELD);
      if (this.gripping > 0) { this.gripping = 0; game.say('You are holding on!\nNow pull yourself up.', 3.5); }
      return;
    }
    if (!free) { this.gripping = 0; return; }
    let touched = null;
    for (const side of ['L', 'R']) {
      const hand = arms.hands[side];
      this.rests[side] = hand.near && !hand.hung ? this.rests[side] + delta : 0;
      if (this.rests[side] > RESTS || (hand.near && arms.groping > 0.35)) touched = side;
    }
    if (this.gripping > 0) { this.gripping -= delta; this.on = touched ?? this.on; game.keyshow.need(game.graspKey(this.on), this.on); return; }
    if (!touched || this.taught >= MOST || game.keyshow.showing) return;
    arms.groping = -6; // så lenge må du prøve før du får høre det igjen
    this.rests.L = this.rests.R = -6;
    this.taught++;
    this.on = touched;
    this.gripping = GRIP;
    game.say('Squeeze to hold on!', 4);
  }

  // Har du gått en stund uten å hoppe, får du vite hvilken knapp det er. Bare én gang.
  jumping(delta, free) {
    const { game } = this;
    if (this.jumped) return;
    if ((game.arms.jumps ?? 0) > 0) { this.jumped = true; keep(JUMPED); return; }
    if (!free || game.swims || game.quest?.chapter?.steer || game.quest?.chapter?.story) return; // i starten av historien står det hos Mango
    this.roaming += delta;
    if (this.roaming > LEAPS + GRIP) return;
    if (this.roaming > LEAPS) { game.keyshow.need('b', 'R'); return; }
    if (this.roaming + delta <= LEAPS) return;
    if (game.keyshow.showing || game.note.visible) this.roaming -= 3; // én ting om gangen
    else game.say('Press B to jump!', 4);
  }

  // Pauseknappen. Den har du bruk for når du vil begynne på nytt eller slutte med en øvelse. Bare én gang.
  pausing(delta, free) {
    const { game } = this;
    if (this.paused || !free || game.quest?.chapter?.story) return; // ikke midt i starten av historien
    this.playing += delta;
    if (this.playing < BREAK) return;
    if (this.playing - delta < BREAK) {
      if (game.keyshow.showing || game.note.visible) { this.playing -= 4; return; }
      game.say('Press Y to pause.\nYou can restart there.', 5);
      keep(PAUSED);
    }
    if (this.playing < BREAK + GRIP) game.keyshow.need('y', 'L');
    else this.paused = true;
  }

  // free er sant når du styrer selv og ingenting jager deg.
  update(delta, free) {
    const { game } = this;
    const { arms } = game;
    const kind = game.swims ? 'vann' : 'land';
    if (!game.inVR) return;
    if (arms.rhythm >= FULL && !this.learned[kind]) this.learn(kind);
    for (const k of ['land', 'vann']) this.wait[k] -= delta;
    this.holding(delta, free);
    this.jumping(delta, free);
    this.pausing(delta, free);
    if (this.left > 0) {
      this.left -= delta;
      if (!free || this.kind !== kind) this.left = 0;
      this.group.visible = this.left > 0;
      if (this.group.visible) this.show(delta);
      return;
    }
    if (!free || this.learned[kind] || this.times[kind] >= MOST) return;
    if (game.byStick) return; // du bruker stikka, og da er rådet feil
    this.spent[kind] += delta;
    if (this.wait[kind] > 0 || this.spent[kind] < FIRST[kind] || (kind === 'land' && arms.working < (this.times.land ? 6 : 2))) return;
    arms.working = 0;
    this.kind = kind;
    this.times[kind]++;
    this.left = SHOW;
    this.wait[kind] = SHOW + PAUSE;
    this.clock = 0;
    this.turn = Math.atan2(game.forward.x, game.forward.z) + Math.PI;
    game.say(WORDS[kind], 6);
  }

  // Hendene er foran deg og blir med når du flytter deg eller snur deg.
  show(delta) {
    const { game: { head, forward, bane }, glow, kind } = this;
    this.clock += delta;
    const off = Math.atan2(forward.x, forward.z) + Math.PI - this.turn;
    this.turn += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, delta * 4);
    glow.uniforms.uShow.value = 0.85 * smooth(this.clock, 0, 0.6) * smooth(this.left, 0, 0.5);
    this.hands.forEach((hand, i) => {
      const side = i ? 1 : -1;
      if (kind === 'land') {
        // Vekselvis og fort: ned i bakken, dra bakover, løft fram igjen.
        const u = (this.clock * 1.2 + i * 0.5) % 1;
        const pull = u < 0.55 ? smooth(u, 0, 0.55) : 1 - smooth(u, 0.55, 1);
        const lift = u < 0.55 ? 0 : Math.sin(((u - 0.55) / 0.45) * Math.PI);
        hand.position.set(side * 0.25, 0, -1.15 + 0.75 * (pull - 0.5));
        hand.rotation.set(0.35 * lift, this.turn, 0);
        hand.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.turn).add(head);
        hand.position.y = (bane.groundAt?.(hand.position.x, hand.position.z) ?? 0) + 0.06 + 0.22 * lift;
      } else {
        // Brysttak: strekk fram, og skyv vannet ut til siden og bakover.
        const u = (this.clock * 0.7) % 1;
        const pull = u < 0.6 ? smooth(u, 0.05, 0.6) : 1 - smooth(u, 0.6, 1);
        const wide = u < 0.6 ? Math.sin(Math.min(1, u / 0.6) * Math.PI) : 0;
        hand.position.set(side * (0.1 + 0.36 * wide), -0.2, -1.2 + 0.7 * pull);
        hand.rotation.set(-0.7 * wide, this.turn - side * 0.7 * wide, 0);
        hand.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.turn).add(head);
      }
    });
  }
}
