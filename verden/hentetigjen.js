// Gongen på toppen er slått på en gang til, etter at historien er ferdig. Du har sett bortføringen før, så nå går det fort (Peder 28.12.2026),
// men først er det en liten pause der det bare står «Here we go again!» (Peder 29.12.2026).
// Så kommer UFO-en rett over deg, tar deg og vennene i den samme strålen, og så våkner du i lobbyen. Første gang står i toppen.js.
import * as THREE from 'three';
import { MAIN } from './toppkart.js';
import { Raid, inBeam } from './ufojakt.js';
import { chatter } from './venneprat.js';

const [QUIET, SAID] = [1, 2.4];          // sekunder etter slaget: gongen får klinge litt alene, så står det at nå er dere i gang igjen, og så lenge står det der
const [COMES, HERE] = [3.5, 5.4];        // den er på vei, og den er framme
const [BEAM, TAKES] = [5.3, 5.9];        // strålen slås på, og du løftes
const [DARK, GONE] = [[6.9, 7.5], 7.7];  // det blir mørkt, og turen går videre
const UP = 1.5;                          // så høyt løftes du, i meter. Taket på paviljongen er over deg
const [PULL, ROUND] = [0.8, 2.2];        // sekundene vennene bruker på å dras inn i strålen, og hvor langt fra deg de er da
const HANGS = 12;                        // så mye lavere enn ellers henger skipet
const [NIGHT, FAST] = [7, 90];           // og så fort blir det mørkt, så strålen ikke blender
const LOW = -0.68;                       // teksten står under vennene
const smooth = THREE.MathUtils.smoothstep;

export class Pickup extends Raid {
  constructor(chapter, mates) {
    const { game, bane, top } = chapter;
    super(game, top.both, { low: MAIN.h0, floor: (x, z) => Math.max(bane.floorFor(x, z, 60), MAIN.h1 - 3) });
    Object.assign(this, { chapter, mates, time: 0 });
    this.ship();
    game.sound?.prepare?.('ufo', 'straale', 'loft', 'sjimp-skrik');
    game.wordsAt = LOW;
  }

  get up() { return MAIN.h1 - HANGS; }

  get mood() { return { tension: 0.6 * smooth(this.time, COMES, HERE), hunted: false, theme: 'ufo' }; }

  get dark() { return smooth(this.time, ...DARK); }

  get done() { return this.time > GONE; }

  update(delta) {
    const { game, game: { head, sound }, chapter, mates, spot } = this;
    const before = this.time;
    const t = this.time += delta;
    const now = (when) => before <= when && t > when;
    if (now(QUIET)) game.say('Here we go again!', SAID);
    if (now(COMES - 0.3)) { sound?.once('ufo'); chapter.top.hold(false); chapter.top.rush(NIGHT, FAST); }
    if (now(COMES + 0.7)) { const pip = mates.find((m) => m.who.name === 'Pip'); if (pip) chatter(game, pip, 'hjelp'); }
    if (now(BEAM)) { chapter.gong.hush(); sound?.once('straale'); game.shudder?.(0.8, 420); }
    if (now(TAKES)) this.catch();
    spot.set(head.x, head.z);
    const beam = smooth(t, BEAM, BEAM + 0.4);
    this.ufo.update(t, { spot, ground: this.floor(head.x, head.z), come: smooth(t, COMES, HERE), beam, head, up: this.up });
    this.lay(beam);
    if (beam) this.listen(beam);
    for (const [i, m] of mates.entries()) this.pull(m, i, delta);
    if (this.lifted === undefined) return;
    this.lifted += delta;
    game.low = this.stood + UP * Math.min(1, this.lifted / (GONE - TAKES)) ** 1.6;
    game.body.position.y = game.low;
  }

  // Vennene ser den komme. Så dras de inn i strålen rundt deg, og opp.
  pull(m, i, delta) {
    const { game: { head }, time, mates } = this;
    const { chimp } = m;
    if (time < BEAM + 0.15 * i) { m.update(delta, head, { x: m.x, z: m.z, act: time < COMES ? 'hop' : 'cower' }); return; }
    if (m.risen === undefined) { m.leave(); Object.assign(m, { risen: 0, from: { x: chimp.x, z: chimp.z, ground: chimp.ground } }); inBeam(chimp); if (!i) m.cry('sjimp-skrik', 1.2); }
    m.risen += delta;
    // Foran deg og til sidene, så du ser dem alle.
    const turn = (this.facing ??= Math.atan2(this.game.forward.x, this.game.forward.z)) + (i - (mates.length - 1) / 2) * 0.6;
    const k = smooth(m.risen, 0, PULL);
    chimp.x = THREE.MathUtils.lerp(m.from.x, head.x + ROUND * Math.sin(turn), k);
    chimp.z = THREE.MathUtils.lerp(m.from.z, head.z + ROUND * Math.cos(turn), k);
    chimp.ground = THREE.MathUtils.lerp(m.from.ground, this.floor(head.x, head.z), k) + 0.6 * m.risen ** 1.5;
    chimp.heading = Math.atan2(head.x - chimp.x, head.z - chimp.z);
    this.light(m, 0.4 * k);
    const arm = (s) => m.at(0.4 * s, 0.9 + 0.25 * Math.sin(m.risen * 12 + s + i), 0.25);
    chimp.update(delta, head, { hands: { L: arm(1), R: arm(-1) }, mood: 'horror' });
  }

  quiet() { super.quiet(); this.game.wordsAt = undefined; }
}
