// Blekkspruten som sover på bunnen av havet, i det mørkeste dypet. To av perlene ligger mellom armene.
// Svømmer du rolig, merker den deg ikke. Fort svømming og berøring vekker den litt etter litt: først går et øye opp, og så slår den etter deg.
// Den tar aldri liv. Et slag koster luft, som et bitt fra ålen, og så sovner den igjen. Ålen våger seg ikke bort til den.
import * as THREE from 'three';
import { ARMS, glide, makeKraken } from '../monstre/blekksprut.js';
import { CELL } from './bane.js';
import { glowOf } from './dypet.js';
import * as look from './flater.js';
import { rules } from './nivaa.js';

export const SCALE = 0.6;        // så stor er den mot den i stormen, uten forstørrelsen der
const SUNK = 3.5;                  // så langt nede i sanden er roten, i dens egne mål
const NEAR = [13, 6];            // meter fra hodet: her begynner den å merke deg, og her merker den alt
const FAST = [1.3, 3];           // meter i sekundet: så rolig er stille, og så fort er bråk
const RISE = { swim: 0.2, touch: 0.45, calm: -0.14 }; // hvor fort den våkner, og hvor fort den sovner igjen, i sekundet
const PEEKS = 0.42;              // da går det første øyet opp
const STRIKE = { warn: 1.7, hit: 0.35, reach: 9.5, rest: 9 }; // sekunder fra den løfter armen til den slår, slaget, hvor langt det når, og hvor lenge den lar deg være etterpå
const FEARED = 17;               // så nær våger ikke ålen seg, i meter
const SKULL = [4.1, 6, 4.6];     // halve hodet i bredden, høyden og dybden, i dens egne mål, med plass til deg utenfor
const SEEN = 62;                 // lenger unna er den borte i mørket, og tegnes ikke

const { smoothstep: smooth, clamp } = THREE.MathUtils;
const UP = new THREE.Vector3(0, 1, 0);
const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());

// Lyset på havbunnen: et svakt blått skjær ovenfra, litt der du er, og fargen fra perlene.
const gems = { uGem: { value: [0, 1].map(() => new THREE.Vector4(0, -999, 0, 0)) }, uGemTint: { value: [0, 1].map(() => new THREE.Vector3()) }, uStir: { value: 0 } };
const DARK = /* glsl */`
  ${look.FINISH}
  uniform vec4 uGem[2]; uniform vec3 uGemTint[2]; uniform float uStir;
  const vec3 uSunny = vec3(0.10, 0.20, 0.24), uSoft = vec3(0.012, 0.03, 0.04), uWay = vec3(0.25, 0.93, 0.27); const float uDim = 1.0, uBolt = 0.0;
  vec3 seaside(vec3 c, vec3 n, vec3 p, vec3 shine) {
    vec3 view = cameraPosition - p; float d = length(view), facing = max(dot(n, view / d), 0.0);
    vec3 light = vec3(0.09, 0.20, 0.26) * (0.22 + 0.9 * max(n.y, 0.0)) + vec3(0.7, 0.9, 1.0) * 0.55 * facing / (1.0 + 0.05 * d * d);
    for (int i = 0; i < 2; i++) {
      vec3 to = uGem[i].xyz - p; float far = length(to);
      light += uGemTint[i] * uGem[i].w * (0.25 + 0.75 * max(dot(n, to / far), 0.0)) * pow(max(1.0 - far / 9.0, 0.0), 1.6);
    }
    c = c * 1.5 * light + shine * (0.35 + 0.9 * uStir) + vec3(0.03, 0.09, 0.10) * pow(1.0 - facing, 3.0) * (0.4 + max(n.y, 0.0));
    return finish(inSea(c * exp(-pow(d * uFog * 0.72, 1.35)), p));
  }`;

export class Sleeper {
  static async make(bane) {
    const one = new Sleeper(bane);
    const kraken = one.kraken = await makeKraken({ DUSTY: DARK, air: { ...look.shared, ...gems } }, { own: true, tears: false });
    kraken.root.traverse((o) => { if (o.isMesh) o.material.fragmentShader = o.material.fragmentShader.replace('dusty(c, n, p) + shine', 'seaside(c, n, p, shine)'); });
    kraken.root.name = 'sover';
    kraken.root.position.copy(one.at);
    kraken.root.scale.setScalar(SCALE);
    kraken.root.rotation.y = one.turn;
    for (let i = 0; i < 40; i++) one.pose(0.1, null);
    return one;
  }

  constructor(bane) {
    const [x, z] = [(bane.sleeper.x + 0.5) * CELL, (bane.sleeper.y + 0.5) * CELL];
    this.at = new THREE.Vector3(x, -bane.deepAt(x, z), z);
    this.low = new THREE.Vector3(0, -SUNK, 0);
    this.skull = new THREE.Vector3();
    this.arms = Array.from({ length: ARMS }, (_, i) => ({ i, tip: new THREE.Vector3(), v: new THREE.Vector3(), goal: new THREE.Vector3(), power: 0, spit: 0, curl: 0, whip: 0 }));
    this.eye = new THREE.Vector3(0, 6, 30);
    Object.assign(this, { time: 0, stir: 0, lids: 1, strike: null, rest: 0, turn: (bane.sleeper.side * Math.PI) / 2 }); // ansiktet vender inn mot midten
  }

  // Fra verden til dens egne mål.
  own(p, to) { return to.copy(p).sub(this.at).applyAxisAngle(UP, -this.turn).divideScalar(SCALE); }

  // Og tilbake.
  out(p, to) { return to.copy(p).multiplyScalar(SCALE).applyAxisAngle(UP, this.turn).add(this.at); }

  // Armene ligger i en krans rundt det den vokter, og tuppene krøller seg litt når den puster.
  pose(delta, head) {
    this.time += delta;
    const breath = Math.sin(this.time * 0.75);
    if (head) this.own(head, this.eye);
    for (const arm of this.arms) {
      const { i } = arm;
      const turn = LIES[i][0] + 0.03 * Math.sin(this.time * 0.3 + i);
      const far = LIES[i][1];
      let pace = 1.1;
      arm.goal.set(Math.sin(turn) * far, 0.9 + 0.35 * Math.sin(this.time * 0.75 - i * 0.6), Math.cos(turn) * far);
      let [power, curl, whip] = [0, LIES[i][2] + 0.12 * breath, 0];
      if (this.strike?.arm === i) {
        const { time } = this.strike;
        const back = this.strike.spot;
        if (time < STRIKE.warn) { arm.goal.copy(back).multiplyScalar(0.8).y = 15; [power, curl, pace] = [0.6 * smooth(time, 0, 1), 1.6, 2.6]; } else { arm.goal.copy(back); [power, curl, whip, pace] = [0.1, 0, 1, 9]; }
      }
      arm.power += (power - arm.power) * Math.min(1, delta * 4);
      arm.whip = whip;
      arm.curl = curl;
      glide(arm.tip, arm.v, arm.goal, pace, delta);
    }
    this.kraken.update(delta, { at: this.low, heading: 0, look: this.eye, mouth: Math.max(0.1 + 0.08 * breath, this.strike ? 0.9 : 0), sleep: 1 - 0.18 * smooth(this.stir, 0.5, 1), lids: this.lids, arms: this.arms });
    this.out(this.kraken.head, this.skull);
  }

  // Er du borti en arm?
  touched(head) {
    this.own(head, a);
    for (const { i } of this.arms) for (let t = 0.15; t < 0.95; t += 0.1) if (this.kraken.spot(i, t, b).distanceTo(a) < 1.7 * (1 - t) ** 0.72 + 0.75) return true;
    return false;
  }

  update(delta, dive) {
    const { game } = dive;
    const { head } = game;
    this.sound = game.sound;
    const { root } = this.kraken;
    const far = this.far = this.skull.distanceTo(head);
    root.visible = far < SEEN && head.y < -12;
    const moved = this.was ? this.was.distanceTo(head) / Math.max(delta, 0.001) : 0;
    (this.was ??= new THREE.Vector3()).copy(head);
    if (!root.visible || !delta) return;
    this.speed = (this.speed ?? 0) + (Math.min(moved, 8) - (this.speed ?? 0)) * Math.min(1, delta * 3);
    this.gems(dive);
    if (far < FEARED) for (const eel of game.eels ?? []) eel.held = Math.max(eel.held ?? 0, 1.5);

    const near = smooth(far, NEAR[1], NEAR[0]) * -1 + 1;
    this.rest = Math.max(0, this.rest - delta);
    const bumped = this.shove(game, delta);
    let push = RISE.calm;
    if (!this.rest && !this.strike && near > 0) {
      const loud = near * smooth(this.speed, ...FAST);
      if (loud > 0.05) push = RISE.swim * loud * rules().tough;
      if (near > 0.3 && (bumped || this.touched(head))) push = Math.max(push, RISE.touch * rules().tough);
    }
    if (!this.strike) this.stir = clamp(this.stir + push * delta, 0, 1);
    const open = this.strike ? 1 : smooth(this.stir, PEEKS - 0.1, 0.9);
    this.lids += (1 - 0.85 * open - this.lids) * Math.min(1, delta * (open > 1 - this.lids ? 5 : 1.2));

    // Første gang du ser den, og når øyet går opp.
    if (!this.met && far < 21 && !game.note.visible) { this.met = true; game.say('Shh! It sleeps here.\nSwim slowly!', 4); }
    const peeks = this.stir > PEEKS;
    if (peeks && !this.peeked) {
      this.growl(1.1, 0.5);
      game.shudder?.(0.5, 500);
      if (!this.told) { this.told = true; game.say('It heard you!\nStay still!', 3); }
    }
    this.peeked = peeks || (this.peeked && this.stir > PEEKS - 0.15);
    if (this.stir >= 1 && !this.strike) this.wake(head, game);
    if (this.strike) this.lash(delta, dive);
    this.snore = (this.snore ?? 1) - delta;
    if (this.snore < 0 && !this.strike) { this.snore = 8.4; if (far < 30) this.growl(0.45, 0.32); } // like lang tid som et pust
    this.pose(delta, head);
  }

  // Hodet er fast. Svømmer du inn i det, glir du rolig ut igjen, og det merker den.
  shove(game, delta) {
    this.own(game.head, a);
    b.copy(this.kraken.head).add(c.set(0, 1.4, 1.2));
    const deep = 1 - Math.hypot((a.x - b.x) / SKULL[0], (a.y - b.y) / SKULL[1], (a.z - b.z) / SKULL[2]);
    if (deep <= 0) return false;
    a.sub(b).setY(0).normalize().applyAxisAngle(UP, this.turn).multiplyScalar(Math.min(1, deep * 4) * 5 * delta);
    game.body.position.x += a.x;
    game.body.position.z += a.z;
    return true;
  }

  growl(level, rate) { this.sound?.from('blekkbrol', this.skull.toArray(), { level, rate, reach: 12 }); }

  // Den løfter armen som er nærmest deg. Kommer du deg unna før den slår, bommer den.
  wake(head, game) {
    this.own(head, a);
    const arm = this.arms.reduce((p, q) => (q.tip.distanceTo(a) < p.tip.distanceTo(a) ? q : p)).i;
    this.strike = { time: 0, arm, spot: a.clone(), done: false };
    this.growl(2, 0.75);
    game.shudder?.(1, 700);
    game.say('It is awake!\nSwim away!', 2.5);
  }

  lash(delta, dive) {
    const { game } = dive;
    const s = this.strike;
    s.time += delta;
    if (s.time < STRIKE.warn - 0.25) this.own(game.head, s.spot);
    if (s.time > STRIKE.warn + STRIKE.hit && !s.done) {
      s.done = true;
      this.out(s.spot, a);
      this.sound?.from('armslag', a.toArray(), { level: 1.4, rate: 0.6, reach: 9 });
      game.shudder?.(0.6, 250);
      if (a.distanceTo(game.head) < 2.8 && this.far < STRIKE.reach + 2) {
        dive.sting(true);
        c.subVectors(game.head, this.skull).setY(1.5).normalize();
        game.arms?.velocity?.addScaledVector(c, 4.5); // et dytt bort fra den
      }
    }
    if (s.time < STRIKE.warn + 1.4) return;
    this.strike = null;
    this.stir = 0.3;
    this.rest = STRIKE.rest;
  }

  // Tar du en perle rett ved den, åpner den et øye og ser på deg. Er du rolig, lukker det seg igjen.
  robbed() { if (this.far < NEAR[0] && !this.strike) { this.stir = Math.max(this.stir, 0.62); this.rest = 0; } }

  // Perlene som ligger igjen, lyser på huden.
  gems({ quest, found }) {
    let n = 0;
    for (const item of quest.items) {
      if (n > 1 || item.kind !== 'perle' || found.has(item.id) || item.home.distanceTo(this.at) > 18) continue;
      gems.uGem.value[n].set(item.home.x, item.home.y + 0.4, item.home.z, 1.5);
      gems.uGemTint.value[n++].set(...glowOf(item.id));
    }
    for (; n < 2; n++) gems.uGem.value[n].w = 0;
    gems.uStir.value = this.stir;
  }

  reset() { Object.assign(this, { stir: 0, lids: 1, strike: null, rest: 3, was: null }); }
}

// Hvor armene ligger: retningen fra kroppen (0 er dit ansiktet vender), hvor langt ut tuppen er, og hvor mye den krøller seg.
const LIES = [[2.5, 15, 1.2], [1.95, 16, 0.6], [1.35, 17, 1.4], [0.8, 18, 2.1], [-0.75, 18, 1.9], [-1.3, 17, 1.2], [-1.9, 16, 0.8], [-2.5, 15, 1.3]];
