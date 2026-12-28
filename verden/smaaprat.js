// Det vennene sier underveis, i bobla over hodet, mens dere går. Korte replikker om hvor dere er, og hvorfor. Stille når noe er etter dere, og når det står annen tekst i bildet.
// Hver replikk er [hvem, teksten, melodien], og hver liste sies i rekkefølge, én gang. Så kan det stå om det er et svar som kommer med en gang, og hva den gjør mens den sier det. Den som skal snakke, må være i nærheten.
// Hvordan de er mot hverandre: Bo er kul og sier lite, Kiki erter søtt, som i skolegården, og Pip er smart og lurer Bo.
import { FRIENDS } from './apeliv.js';
import { gap } from './smaatt.js';
import { chatter, talk } from './venneprat.js';

const [BO, KIKI, PIP] = FRIENDS;
const [FIRST, CALM] = [7, 1.5]; // sekunder før den første, og så lenge må det ha vært rolig
const [LEAST, MOST] = [13, 21]; // og imellom dem
const ANSWERS = 3.4;            // et svar kommer med en gang
const [SLAPS, NEAR, WAITS] = [2.8, 1.35, 6]; // så nær må du være for at Bo kommer med en high five, så nær går Bo, i meter, og så lenge holder Bo hånda oppe
const HEARD = 9;                // så nær må den som snakker, være, i meter

const SAYS = {
  oya: [
    [PIP, 'I was NOT scared.', 'hei'],
    [PIP, 'They took Kiki in there.', 'undring'],
    [PIP, 'The portal is this way!', 'kom'],
  ],
  kopiene: [
    [PIP, 'I smell Bo. He is here.', 'undring'],
    [PIP, 'They want an army of Bos!', 'redd'],
    [PIP, 'Who will feed them all?', 'undring', true],
    [PIP, 'His hands! On the floor!', 'jubel'],
    [PIP, 'Copies do not know us.', 'undring'],
    [PIP, 'Bo owes me a banana.', 'hei'],
    [PIP, 'Then we find Kiki.', 'kom'],
  ],
  // Pip lurer Bo, og så er det Bo sin tur.
  romskip: [
    [KIKI, 'I had it handled!', 'jubel', false, 'hop'],
    [BO, 'Sure you did.', 'hei', true],
    [BO, 'Up top!', 'jubel', false, 'five'],
    [PIP, 'Find the power cells!', 'kom'],
    [PIP, 'Bo! Is that a banana?', 'undring'],
    [BO, 'Where?!', 'undring', true, 'peek'],
    [PIP, 'Ha! Every time.', 'jubel', true, 'hop'],
    [PIP, 'I can fly this. Easy.', 'hei'],
    [KIKI, 'You crashed a swing!', 'jubel', true],
    [BO, 'Pip. Behind you.', 'undring'],
    [PIP, 'AAH! What?!', 'redd', true, 'peek'],
    [BO, 'Every time.', 'hei', true],
    [KIKI, 'Race you, slowpoke!', 'kom', false, 'kiss'],
  ],
};

export class SmallTalk {
  constructor(quest) {
    Object.assign(this, { quest, game: quest.game, says: [...SAYS[quest.bane.key] ?? []], wait: FIRST, calm: 0 });
  }

  // Sies det noe annet nå, eller er noe etter dere?
  get busy() {
    const { game, quest } = this;
    const { chapter, seized } = quest;
    if (quest.bane.key === 'oya' && !chapter?.fleeing) return true; // Pip sitter i buret, eller dere har akkurat møttes
    return Boolean(game.note.visible || game.asleep || game.trip || seized || game.feeling?.hunted || chapter?.siege || chapter?.story || chapter?.alarm);
  }

  update(delta) {
    const { game, quest } = this;
    if (!this.says.length) return;
    this.wait -= delta;
    this.calm = this.busy ? 0 : this.calm + delta;
    if (this.wait > 0 || this.calm < CALM) return;
    const [who, text, what, , act] = this.says[0];
    const mate = (quest.friends ?? quest.chapter?.friends)?.mates.find((m) => m.who?.id === who.id && m.taken === undefined && !m.led);
    if (!mate?.chimp.root.visible || Math.hypot(mate.x - game.head.x, mate.z - game.head.z) > HEARD) return;
    this.says.shift();
    if (act === 'five' && gap(mate, game.head) > SLAPS) return; // du er for langt unna til å slå i hånda
    talk(game, mate, text, what);
    if (act) this.does(mate, act);
    this.wait = this.says[0]?.[3] ? ANSWERS : LEAST + (MOST - LEAST) * Math.random();
  }

  // Det den gjør mens den snakker.
  does(mate, act) {
    const { game } = this;
    if (act === 'five') { mate.begin('five', { length: WAITS, times: 1, ...this.slap(mate) }); return; }
    if (act === 'peek') { mate.begin('peek', { length: 2, at: mate.at(0.6, 0.6, -3) }); return; }
    if (act === 'kiss') { mate.begin('kiss', { length: 1.7, onBlow: (at) => game.spark?.(at, 5) }); return; }
    mate.begin(act, { length: 1.5 });
    if (Math.random() < 0.6) chatter(game, mate, 'latter');
  }

  // Du slår i hånda hans med din egen i brillene. På skjermen gjør han det selv.
  slap(mate) {
    const { game } = this;
    let side = 'R';
    return {
      touch: (at, far) => {
        if (!game.inVR) return gap(mate, game.head) < NEAR;
        const hands = game.hands();
        side = ['L', 'R'].find((s) => hands[s]?.position.distanceTo(at) < far + 0.05);
        return Boolean(side);
      },
      onHit: (at) => {
        game.sound.from('klapp-2', at.toArray(), { level: 1, reach: 4 });
        game.spark?.(at, 8);
        game.shudder(0.8, 80, side);
      },
      onDone: () => mate.cry('sjimp-glad', 0.9),
    };
  }
}
