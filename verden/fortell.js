// Mango forteller. Hver rekke er noen få replikker som kommer etter hverandre, og scenene starter dem: tell(game, 'kiki', { mates }).
// hush(game) stopper med en gang. Endrer du en replikk, hold den kort nok til å leses på de sekundene den har.
import { chatter, readyVoices } from './venneprat.js';

const [BO, KIKI, PIP] = [0, 1, 2];
// [teksten, sekunder, og hvem som ler eller sier noe rett etterpå]
const STORIES = {
  hvem: [['Look, that is you!', 2.2], ['And I am Mango!', 2, 'mango', 'latter']],
  // Turen med vennene: én kort ting om gangen, og bare det du skal gjøre nå.
  folg: [['Follow your friends!', 2.5, KIKI, 'kom']],
  sprett: [['Bounce!', 1.8, KIKI, 'jubel']],
  sving: [['Grab the vine\nand swing!', 2.4, PIP, 'jubel']],
  klatre: [['Climb!', 1.8, PIP, 'kom']],
  lop: [['Run!', 1.6, KIKI, 'kom']],
  kiki: [['That is Kiki.\nShe hugs first!', 2.6, KIKI, 'latter']],
  bo: [['That is Bo.\nNobody is stronger!', 2.6, BO, 'jubel']],
  pip: [['That is Pip, your best friend.\nHe can fix anything.', 2.8, PIP, 'hei']],
  oasen: [['The lagoon!\nLast one in smells like Bo!', 2.8, BO, 'latter']],
  loypa: [['See the mushroom?\nJump on it!', 2.5, KIKI, 'jubel']],
  topp: [['Wow. Look at that!', 2.2, 'deg', 'undring'], ['All of this is home.', 2.4, KIKI, 'undring']],
  klem: [['You four always\nstick together.', 2.8, PIP, 'latter']],
  ufo: [['What is THAT?', 1.6, PIP, 'redd', 'redd'], ['That is not the moon!', 1.6, BO, 'redd', 'redd']],
  'kiki-ting': [['Look! The flower from\nKiki\'s hair.', 2.6, null, null, 'urolig'], ['She was just here!', 2.2, null, null, 'urolig']],
  nokkel: [['I do not know where we are.\nI want to go home.', 2.8, null, null, 'urolig'], ['Watch out for monsters.\nHurry, so we can save Kiki!', 3, null, null, 'urolig'], ['The way out needs a key.\nFind the 4 pieces!', 3, null, null, 'urolig']],
  jakt: [['There! He has Kiki!\nRun!', 2.2, null, null, 'redd']],
  'jakt-igjen': [['There they are!\nRun!', 1.8, null, null, 'redd']],
  sopp: [['Jump right on the big mushroom!', 3.5]],
  liane: [['Grab the vine, then swing!', 3.5]],
  heis: [['Grab this vine and hold on.\nIt takes us up!', 3.5]],
};

class Tale {
  constructor(game, name, mates) { Object.assign(this, { game, name, lines: STORIES[name], mates, at: -1, left: 0 }); }

  update(delta) {
    this.left -= delta;
    if (this.reply && this.left < this.reply.at) {
      const { who, what } = this.reply;
      this.reply = null;
      const mate = typeof who === 'number' ? this.mates?.find((m) => (m.who?.id ?? m.id) === who) : who;
      if (mate !== undefined) chatter(this.game, mate, what);
    }
    if (this.left > 0) return true;
    const line = this.lines[++this.at];
    if (!line) return false;
    const [text, long, who, what, mood = null] = line;
    const { game } = this;
    this.left = long;
    this.reply = what ? { who, what, at: long * 0.42 } : null;
    game.mate.mood = mood; // rolig, urolig eller redd
    game.mate.must = text; // den skal sies, også når den er hørt før
    game.say(text, long + 0.15);
    return true;
  }
}

export const has = (name) => name in STORIES;
export const length = (name) => STORIES[name].reduce((sum, [, long]) => sum + long, 0);
export const telling = (game) => game.mate?.tale?.name ?? null;

// Starter en rekke. Går det en annen, tar denne over. mates er vennene i scenen, så latteren kommer fra dem.
export function tell(game, name, { mates = null } = {}) {
  if (!game.mate || !has(name)) return 0;
  readyVoices(game);
  game.mate.tale = new Tale(game, name, mates);
  return length(name);
}

export function hush(game) {
  const { mate } = game;
  if (!mate?.tale) return;
  Object.assign(mate, { tale: null, mood: null, queue: [], busy: 0 });
  game.noteLeft = Math.min(game.noteLeft, 0.2);
  mate.silence();
}
