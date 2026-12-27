// Det dere ikke skjønner: hvorfor noe jager dere. Mango vet det ikke, men sier det når dere er i trygghet igjen, én gang.
import { firstTime, knows } from './forklart.js';
import { tell, telling } from './fortell.js';

const CALM = 2.5; // sekunder i fred før den tør å snakke om det

export class Wonders {
  constructor(quest) { Object.assign(this, { quest, game: quest.game, chased: false, calm: 0, done: knows('jaget') }); }

  update(delta) {
    const { quest, game } = this;
    if (this.done || game.trip || game.scare || quest.finale || quest.seized) return;
    if (game.hunters?.some((h) => h.state === 'jager')) { Object.assign(this, { chased: true, calm: 0 }); return; }
    if (!this.chased || game.note.visible || telling(game)) return;
    this.calm += delta;
    if (this.calm < CALM) return;
    this.done = true;
    if (firstTime('jaget')) tell(game, 'jaget');
  }
}
