// Fella ved jageren i romskipet. Idet du skal sette deg i den, tar strålen deg og vennene dine, og så våkner dere i arenaen.
import { Beam } from './venner.js';

const LONG = 2.8; // sekunder du står i strålen

export class Trap {
  constructor(quest) {
    this.quest = quest;
    this.time = 0;
    const { game } = quest;
    this.beam = new Beam(quest.group, 1.1);
    for (const h of game.hunters ?? []) h.stun = 9; // ingen skal ta deg akkurat nå
    game.sound.once('alarm');
    game.sound.once('straale');
    game.sound.once('loft');
    game.shudder?.(1, 500);
    game.say("It's a trap!", 3);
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
