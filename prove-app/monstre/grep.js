// Titanen tar deg med hånden. Dette er det du ser og hører, fra hånden kommer til det blir svart.
// Du blir aldri løftet mens du ser det: hånden lukker seg, det blir mørkt, og når det blir lyst igjen er du oppe foran ansiktet dens.
// Bildet står altså stille hele veien, så ingen blir kvalm i brillene.
import * as THREE from 'three';
import { Fright } from './stemme.js';

const COMES = 0.95;    // så lenge bruker hånden på å nå fram
const CLOSED = 1.2;    // fingrene er lukket, og det er mørkt
const UP = 2.7;        // så lenge er det mørkt mens den løfter deg
const STARES = 4.3;    // så lenge ser den på deg før den gaper
const BITE = 4.62;     // munnen er framme
const OVER = 5.3;      // og det er slutt
const FIGHTS = 3.6;    // så mye lenger holder den deg der du kan slå deg løs, og det er tiden du har
const LETS = 0.55;     // så lenge er det mørkt når den slipper deg
const FACE = 5.2;      // så langt unna er ansiktet når den ser på deg, i meter

const smooth = THREE.MathUtils.smoothstep;
const { lerp } = THREE.MathUtils;
const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];

export class Taken {
  // figure er titanen fra makeTitan. feet og heading er slik den står nå, og much er hvor langt fram hånden alt er.
  // scale er hvor stor den er mot den i byen. Med blows slår du deg løs ved å treffe den så mange ganger før den biter.
  constructor(game, figure, { feet, heading, side = 'R', much = 0, peek = 1, scale = 1, blows = 0 }) {
    Object.assign(this, { game, figure, heading, side, peek, scale, blows, from: much, time: 0, done: false, free: false, stares: STARES + (blows ? FIGHTS : 0) });
    const { stares } = this;
    this.bite = stares + BITE - STARES;
    this.feet = { L: feet.L.clone(), R: feet.R.clone() };
    this.at = game.head.clone();
    this.look = game.head.clone();
    this.cues = [
      [0, 'dyp', 0.9], [0.05, 'sveip', 0.8, 0, 0.6], [COMES, 'smell', 0.8, 0, 0.8], [COMES + 0.08, 'knas', 0.5, 0, 0.7],
      [CLOSED + 0.15, 'nedslag', 0.45, 0, 0.55], [CLOSED + 0.5, 'hjerte', 0.8], [CLOSED + 0.8, 'pustnær', 0.7, 0, 0.6],
      [UP + 0.2, 'pustnær', 0.9, 0, 0.5], [UP + 0.9, 'knurr', 0.7, 0, 0.55],
      [stares, 'skrik2', 1, 0, 0.72], [stares, 'uhyre', 0.9, 0, 0.6], [this.bite, 'smell', 1], [this.bite + 0.1, 'knas', 1, 0, 0.8],
    ];
    game.fright ??= new Fright(game.context);
    this.fright = game.fright;
    game.arms.letGo();
    game.noteLeft = 0;
  }

  // Svarer sant når det er slutt. Da er det svart, og banen bestemmer hva som skjer.
  update(delta) {
    const { game, figure, feet, heading, side, scale, stares, bite } = this;
    const t = this.time += delta;
    if (this.done) return true;
    while (this.cues.length && t >= this.cues[0][0]) this.fright.play(...this.cues.shift().slice(1));
    game.stuck = true;
    if (t >= COMES && !this.shut) { this.shut = true; game.shudder(1, 450); }
    const down = t < CLOSED + 0.15;
    if (this.loose !== undefined) return this.release(delta);
    if (this.blows && this.lifted && t > UP + 0.3 && t < bite - 0.1) this.struggle();
    const gape = smooth(t, stares - 0.05, stares + 0.22);
    const grab = { side, at: this.at, much: 1, hold: 0 };
    if (down) {
      grab.much = lerp(this.from, 1, smooth(t, 0, COMES));
      grab.hold = t > COMES - 0.02 ? 1 : 0;
    } else {
      if (!this.lifted && t > CLOSED + 1.1) this.lift();
      grab.at = a.copy(this.look).add(b.set(0, -1.5 * scale, 0));
      grab.hold = 0.75;
      grab.much = this.lifted ? 1 : 0.3;
    }
    // Den gaper og fører hodet fram. Det er den som kommer mot deg, ikke omvendt.
    const near = 3.4 * scale * smooth(t, stares, bite);
    const soles = near ? { L: feet.L.clone(), R: feet.R.clone() } : feet;
    if (near) for (const s of [soles.L, soles.R]) { s.x += Math.sin(heading) * near; s.z += Math.cos(heading) * near; }
    figure.update(delta, { feet: soles, heading, look: this.look, roar: gape, peek: down ? { at: this.at, much: this.peek } : null, reach: grab });
    if (this.lifted) this.stay();
    // Mørket kommer fra kanten når fingrene lukker seg, og åpner seg rolig foran ansiktet.
    const dark = t < UP ? smooth(t, COMES - 0.12, COMES + 0.03) : Math.max(1 - smooth(t, UP, UP + 0.7), smooth(t, bite - 0.06, bite + 0.06));
    game.curtain.visible = dark > 0;
    game.curtain.material.uniforms.uShut.value = dark;
    if (t >= bite && !this.bit) { this.bit = true; game.shudder(1, 700); }
    if (t < bite + OVER - BITE) return false;
    this.done = true;
    return true;
  }

  // Hvert slag teller én gang, hvor du enn treffer: du sitter midt i neven dens.
  struggle() {
    const { sword } = this.game;
    if (!sword.swinging || sword.hits.has(this)) return;
    sword.hit(this);
    this.onBlow?.(--this.blows);
    if (this.blows > 0) return;
    this.free = true;
    this.loose = 0;
    this.fright.play('skrik2', 0.8, 0, 0.8);
  }

  // Den slipper. Det blir mørkt, og så står du der den tok deg.
  release(delta) {
    const { game } = this;
    this.loose += delta;
    this.stay();
    game.curtain.visible = true;
    game.curtain.material.uniforms.uShut.value = smooth(this.loose, 0, 0.18);
    if (this.loose < LETS) return false;
    const { body, low, turn } = this.was;
    game.body.position.copy(body);
    game.body.rotation.y = turn;
    game.low = low;
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    this.done = true;
    return true;
  }

  // I mørket flyttes du opp foran ansiktet, snudd mot det.
  lift() {
    const { game, figure, heading, scale } = this;
    this.lifted = true;
    this.was = { body: game.body.position.clone(), turn: game.body.rotation.y, low: game.low };
    const head = figure.head;
    this.look.set(head.x + Math.sin(heading) * FACE * scale, head.y + 0.2 * scale, head.z + Math.cos(heading) * FACE * scale);
    const now = game.inVR ? Math.atan2(-game.forward.x, -game.forward.z) - game.body.rotation.y : 0;
    game.body.rotation.y = heading - now;
    if (!game.inVR) game.camera.rotation.set(0, 0, 0);
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    this.move = this.look.clone().sub(game.head);
    game.body.position.add(this.move);
    this.place = game.body.position.clone();
  }

  // Stuegulvet ditt står helt stille der oppe.
  stay() {
    const { game, place } = this;
    game.body.position.copy(place);
    game.low = place.y;
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
  }

  // Når banen har tatt over og det er svart uansett.
  close() {
    const { game } = this;
    game.stuck = false;
    game.curtain.visible = false;
    game.curtain.material.uniforms.uShut.value = 0;
  }
}
