// Et kort blikk på vennen din i buret, før du begynner på øya. Da vet du hvem du er her for, og kjenner igjen lyset over buret.
import { Glimpse } from './blikk.js';

const PATIENCE = 6;                  // så lenge ventes det på at apen er hentet
const CRIES = [[0.7, 'sjimp-rop'], [2.9, 'sjimp-klynk2']];

export class CageFilm extends Glimpse {
  constructor(game, island, done) {
    super(game, 5.2, done);
    Object.assign(this, { island, waited: 0, cried: 0 });
    island.sheathe();
  }

  get mood() { return { tension: 0.3, hunted: false }; }

  // Mørkt til apen er der.
  ready(delta) {
    [this.mate] = this.island.friends?.mates ?? [];
    if (this.mate) { this.island.blind(this.mate); return true; }
    this.waited += delta;
    if (this.waited > PATIENCE) this.finish();
    return false;
  }

  // Litt på skrå foran buret, med lyset over det i bildet.
  arrive() {
    const { cage } = this.island;
    const [s, c] = [Math.sin(cage.heading), Math.cos(cage.heading)];
    this.stand(cage.x + 2.7 * s + 0.4 * c, cage.z + 2.7 * c - 0.4 * Math.abs(s), cage);
  }

  play(delta) {
    const { game, island, mate } = this;
    island.friends.update(delta);
    if (CRIES[this.cried]?.[0] < this.time) { mate.cry(CRIES[this.cried++][1], 1.6); mate.begin('hop', { low: true }); }
    if (this.time > 0.9 && !this.said) { this.said = true; game.say('Help me!', 3); }
  }
}
