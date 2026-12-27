// Det vennene sier underveis, i bobla over hodet, mens dere går. Korte replikker om hvor dere er, og hvorfor. Stille når noe er etter dere, og når det står annen tekst i bildet.
// Hver replikk er [hvem, teksten, melodien], og hver liste sies i rekkefølge, én gang. Den som skal snakke, må være i nærheten.
import { FRIENDS } from './apeliv.js';
import { talk } from './venneprat.js';

const [BO, KIKI, PIP] = FRIENDS;
const [FIRST, CALM] = [7, 1.5]; // sekunder før den første, og så lenge må det ha vært rolig
const [LEAST, MOST] = [13, 21]; // og imellom dem
const ANSWERS = 3.4;            // et svar kommer med en gang
const HEARD = 9;                // så nær må den som snakker, være, i meter

const SAYS = {
  oya: [
    [PIP, 'Stay close, okay?', 'redd'],
    [PIP, 'They took Kiki in there.', 'undring'],
    [PIP, 'The portal is this way!', 'kom'],
  ],
  kopiene: [
    [PIP, 'Bo is in here somewhere.', 'undring'],
    [PIP, 'They want an army of Bos!', 'redd'],
    [PIP, 'His hands! On the floor!', 'jubel'],
    [PIP, 'One Bo is plenty.', 'hei'],
    [PIP, 'Copies do not know us.', 'undring'],
    [PIP, 'I miss the jungle.', 'undring'],
    [PIP, 'Then we find Kiki.', 'kom'],
  ],
  romskip: [
    [KIKI, 'You all came for me!', 'jubel'],
    [BO, 'Of course we did.', 'hei', true],
    [PIP, 'I can fly this. I think.', 'undring'],
    [BO, 'You think?', 'undring', true],
    [KIKI, 'I want to go home.', 'hei'],
    [PIP, 'Find the power cells!', 'kom'],
    [BO, 'I am so hungry.', 'hei'],
    [KIKI, 'You are always hungry!', 'jubel', true],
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
    const [who, text, what] = this.says[0];
    const mate = (quest.friends ?? quest.chapter?.friends)?.mates.find((m) => m.who?.id === who.id && m.taken === undefined && !m.led);
    if (!mate?.chimp.root.visible || Math.hypot(mate.x - game.head.x, mate.z - game.head.z) > HEARD) return;
    this.says.shift();
    talk(game, mate, text, what);
    this.wait = this.says[0]?.[3] ? ANSWERS : LEAST + (MOST - LEAST) * Math.random();
  }
}
