// Fella i kopiverdenen. Idet dere skal gå gjennom porten, slukker den, og strålen tar dere alle. Så våkner dere i arenaen.
import { Beam } from './venner.js';

const LONG = 3.4; // sekunder du står i strålen

export class Trap {
  constructor(quest) {
    this.quest = quest;
    this.time = 0;
    const { game } = quest;
    this.beam = new Beam(quest.group, 1.1);
    game.relock(new Set());
    game.sound.once('alarm');
    game.sound.once('straale');
    game.sound.once('loft');
    game.shudder?.(1, 500);
    game.say("It's a trap!", 3);
    quest.slack = 0; // klokka spinner ikke mer, og ber deg ikke skynde deg
    quest.friends?.snatch();
  }

  update(delta) {
    const { quest: { game, bane } } = this;
    this.time += delta;
    const { x, z } = game.head;
    this.beam.set(Math.min(1, this.time * 2.5), x, bane.groundAt(x, z), z);
    if (this.time > LONG && !game.trip) game.startTrip('kart', { to: 'arena' });
  }
}
