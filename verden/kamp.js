// Kampen i arenaen: trekk sverdet opp av vannet, slå bølge etter bølge, og ta delen som ligger igjen etter hver av dem.

const WAVES = [
  [3, ['vanlig']],
  [4, ['vanlig', 'kriger']],
  [5, ['kriger']],
  [4, ['kriger', 'kjempe']], // den siste. Etter den åpner porten seg
];
const REST = 4;      // sekunder mellom delen er tatt og neste bølge

export class Fight {
  constructor(quest, spot) {
    this.quest = quest;
    this.spot = spot;          // der delene til sverdet dukker opp
    this.wave = 0;             // hvor mange bølger som har begynt
    this.state = 'sverd';      // sverd, pause, slag, del og ferdig
    this.wait = 0;
  }

  get done() { return this.state === 'ferdig'; }

  // To korte linjer til klokka på håndleddet.
  get lines() {
    return { sverd: ['Trekk', 'sverdet'], pause: ['Gjør deg', 'klar'], slag: ['Bølge', `${this.wave} av ${WAVES.length}`], del: ['Ta', 'delen'], ferdig: ['Porten', 'er åpen'] }[this.state];
  }

  update(delta) {
    const { quest, state } = this;
    const { game } = quest;
    this.wait -= delta;
    if (state === 'sverd' && game.sword?.owned) this.rest(6);
    if (state === 'pause' && this.wait <= 0) {
      const [count, kinds] = WAVES[this.wave];
      this.wave++;
      this.state = 'slag';
      this.wait = 2;
      this.cheer(5);
      game.wave(count, kinds);
      game.say(this.wave === WAVES.length ? 'Siste bølge!' : `Bølge ${this.wave} av ${WAVES.length}`, 3);
    }
    if (state === 'slag' && this.wait <= 0 && game.foes === 0) {
      this.cheer(7);
      if (this.wave < WAVES.length) {
        this.state = 'del';
        this.part = quest.addItem('sverddel', this.spot);
        game.say('De er slått!\nTa delen til sverdet.', 4);
      } else {
        this.state = 'ferdig';
        game.unlock();
        game.sound.once('nokkel');
        game.say('Du vant!\nPorten til romskipet er åpen.', 6);
      }
    }
    if (state === 'del' && this.part.taken) this.rest(REST);
  }

  rest(seconds) {
    this.state = 'pause';
    this.wait = seconds;
    this.cheer(4);
  }

  cheer(seconds) {
    this.quest.game.world.arena?.cheer(seconds);
    this.quest.game.sound.once('jubel');
  }
}
