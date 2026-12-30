// Jakten gjennom romskipet, fra dere våkner til dere er ved romjageren.
import { buildSets } from './jaktbygg.js';

export class Run {
  constructor(quest) {
    const { game, bane } = quest;
    Object.assign(this, { quest, game, bane });
    bane.eyes = () => game.aloft;
    this.sets = buildSets(quest.group);
  }
  dispose() { this.sets.dispose(); }
}
