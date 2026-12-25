// Kampen i arenaen: trekk sverdet opp av vannet, slå bølge etter bølge, og ta delen som ligger igjen etter hver av dem.
// Mellom bølge 2 og 3 kommer en boss med en blaster. Til slutt skyter du i stykker konsollen som holder illusjonen oppe.
import { CALM } from '../monstre/flokk.js';

// kinds er rekkefølgen de kommer i, og most er hvor mange som kan være oppe samtidig.
// pace er hvor hissige de er til å angripe, se monstre/flokk.js. Gladiator er hissigere enn dette, se gladiator.js.
const WAVES = [
  { kinds: ['vanlig', 'liten', 'kryper'], most: 2, prize: 'sverddel', pace: { pause: 0.7, windup: 0.95 } },
  { kinds: ['kryper', 'sag', 'liten', 'stor', 'vanlig'], most: 3, prize: 'sverddel', pace: { pause: 0.5, windup: 0.9, steady: 1 } },
  { kinds: ['miniboss'], most: 1, prize: 'blaster', boss: true, pace: { pause: 0.8 } },
  { kinds: ['spytter', 'kriger', 'kryper', 'stor', 'sag', 'liten'], most: 3, prize: 'sverddel', pace: { pause: 0.4, windup: 0.85, steady: 1, together: 2 } },
  { kinds: ['hornet', 'sag', 'kryper', 'skjold', 'spytter', 'kriger', 'kjempe'], most: 4, pace: { pause: 0.3, windup: 0.8, steady: 1, together: 2 } },
];
// Alle slagene som trengs, så figurene er hentet før kampen begynner.
export const CASTING = [...new Set(WAVES.flatMap((w) => w.kinds))].filter((k) => k !== 'miniboss');
const MANY = WAVES.filter((w) => !w.boss).length;
const REST = 7;      // sekunder mellom delen er tatt og neste bølge
const SHOTS = 4;     // så mange treff tåler konsollen
const NUDGE = 14;    // sekunder før du får et hint til

export class Fight {
  constructor(quest, spot) {
    this.quest = quest;
    this.spot = spot;          // der delene til sverdet dukker opp
    this.wave = 0;             // hvor mange bølger som har begynt, med bossen
    this.state = 'sverd';      // sverd, pause, slag, del, konsoll og ferdig
    this.wait = 0;
    quest.game.world.arena?.illusion.mend();
    quest.game.world.setAlarm(false);
  }

  get done() { return this.state === 'ferdig'; }

  // Hvilken bølge er dette når bossen ikke teller med?
  get number() { return WAVES.slice(0, this.wave).filter((w) => !w.boss).length; }

  // Hvor mye av kampen er unnagjort, fra 0 til 1?
  get share() { return this.done ? 1 : Math.max(0, this.wave - 1) / WAVES.length; }

  // To korte linjer til klokka på håndleddet.
  get lines() {
    const boss = WAVES[this.wave - 1]?.boss;
    return {
      sverd: ['Pull out', 'the sword'], pause: ['Get', 'ready'], slag: boss ? ['Beat', 'the boss'] : ['Wave', `${this.number} of ${MANY}`],
      del: boss ? ['Take', 'the blaster'] : ['Take', 'the part'], konsoll: ['Shoot', 'the machine'], ferdig: ['The gate', 'is open'],
    }[this.state];
  }

  update(delta) {
    const { quest, state } = this;
    const { game } = quest;
    this.wait -= delta;
    if (state === 'sverd' && game.sword?.owned) this.rest(6);
    if (state === 'pause' && this.wait <= 0) {
      const { kinds, most, boss, pace } = WAVES[this.wave];
      this.wave++;
      this.state = 'slag';
      this.wait = 2;
      this.cheer(5);
      game.sound.once('horn');
      game.sound.shine(boss ? 'stor' : 'jakt', boss ? 24 : 14);
      if (game.crowd) game.crowd.pace = { ...CALM, ...pace };
      game.wave(kinds.length, kinds, most);
      game.say(boss ? 'Hit his shots back\nwith the sword!' : this.wave === WAVES.length ? 'Last wave!' : `Wave ${this.number}`, boss ? 5 : 3);
    }
    if (state === 'slag' && this.wait <= 0 && game.foes === 0) {
      this.cheer(7);
      const { prize } = WAVES[this.wave - 1];
      if (prize) {
        this.state = 'del';
        this.part = quest.addItem(prize, this.spot);
        game.say(prize === 'blaster' ? 'Take his blaster.' : 'Take the sword part.', 4);
      } else this.showMachine();
    }
    if (state === 'del' && this.part.taken) this.rest(REST);
    if (state === 'konsoll' && this.wait <= 0) {
      this.wait = NUDGE;
      game.say('Shoot the green orb!\nHold to charge.', 5);
    }
  }

  // Alle er slått. Nå gjelder det maskinen oppe på tribunen.
  showMachine() {
    const { game } = this.quest;
    const { arena } = game.world;
    this.state = 'konsoll';
    this.wait = 8; // første gang kommer hintet litt før
    if (!arena || !game.targets || !game.blaster?.owned) { this.win(); return; }
    arena.illusion.awake = true;
    game.say('None of this is real!\nShoot the green orb!', 6);
    let hits = 0;
    const target = {
      ...arena.illusion.target,
      hit: (force = 1) => {
        if (this.state !== 'konsoll') return;
        hits += force; // et stort skudd teller som tre
        this.wait = NUDGE;
        arena.illusion.hit(Math.min(1, hits / SHOTS));
        game.sound.once('metall');
        if (hits < SHOTS) return;
        game.targets.splice(game.targets.indexOf(target), 1);
        arena.illusion.shatter();
        game.sound.once('ras');
        game.sound.once('alarm');
        this.win();
      },
    };
    game.targets.push(target);
  }

  win() {
    const { game } = this.quest;
    this.state = 'ferdig';
    game.unlock();
    game.world.setAlarm(true);
    game.sound.once('nokkel');
    game.sound.shine('stor', 16);
    game.say(this.quest.game.world.arena?.illusion.time >= 0 ? 'Get out!' : 'The gate is open.', 6);
  }

  // Du mistet et liv. Bølgen du var i, begynner på nytt, men de du har klart, er klart.
  retry() {
    if (this.state !== 'slag') return;
    this.wave--;
    this.rest(REST);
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
