// Mango forteller. Hver rekke er noen få replikker som kommer etter hverandre, og scenene starter dem: tell(game, 'kiki', { mates }).
// hush(game) stopper med en gang. Endrer du en replikk, hold den kort nok til å leses på de sekundene den har.
import { chatter, readyVoices } from './venneprat.js';

const [BO, KIKI, PIP] = [0, 1, 2];
// [teksten, sekunder, og hvem som ler eller sier noe rett etterpå]
const STORIES = {
  hvem: [['Look, that is you!\nBlue, brave and a bit silly.', 3.3], ['I am Mango.\nI do the talking!', 2.7, 'mango', 'latter']],
  kiki: [['That is Kiki. She hugs first\nand asks questions later.', 3, KIKI, 'latter'], ['Hey, are you blushing?', 2.2, 'mango', 'latter']],
  bo: [['That is Bo. He lifts rocks\nthe way I lift peanuts.', 3, BO, 'jubel'], ['I let him win. Every time.', 2.2, BO, 'latter']],
  oasen: [['The lagoon! Our best place.', 2.4, KIKI, 'undring'], ['You four grew up here.\nI did most of the work.', 3.1, 'mango', 'latter'], ['Last one in smells like Bo!', 2.6, BO, 'latter']],
  loypa: [['See the mushroom?\nJump on it and you fly!', 2.8, KIKI, 'jubel'], ['Bo did it. So can you!', 2.2, BO, 'latter']],
  pip: [['That is Pip, your best friend.\nHe can fix anything.', 3, PIP, 'hei'], ['He is only afraid of frogs.', 2, PIP, 'redd'], ['And moths. And me.', 2, PIP, 'latter']],
  topp: [['Wow. Look at that!', 2.2, 'deg', 'undring'], ['The whole jungle!\nAll of this is home.', 3.2, KIKI, 'undring'], ['Nothing bad ever happens\nup here.', 3.2]],
  klem: [['You four always stick together.', 2.8, PIP, 'latter'], ['No matter what.\nThat is the only rule.', 3.2, BO, 'latter']],
  ufo: [['What is THAT?', 1.6, PIP, 'redd', 'redd'], ['That is not the moon!', 1.6, BO, 'redd', 'redd']],
  'kiki-ting': [['Look! The flower from\nKiki\'s hair.', 2.6, null, null, 'urolig'], ['She was just here!', 2.2, null, null, 'urolig']],
  nokkel: [['I do not know where we are.\nI want to go home.', 2.8, null, null, 'urolig'], ['Watch out for monsters.\nHurry, so we can save Kiki!', 3, null, null, 'urolig'], ['The way out needs a key.\nFind the 4 pieces!', 3, null, null, 'urolig']],
  jakt: [['There! He has Kiki!\nRun!', 2.2, null, null, 'redd']],
  'jakt-igjen': [['There they are!\nRun!', 1.8, null, null, 'redd']],
  borte: [['Kiki? KIKI!', 1.8, null, null, 'urolig'], ['She is not here.\nOnly water!', 2.4, null, null, 'urolig'], ['Find the 3 pearls.\nThey open the gate.', 3.2]],
  sopp: [['Jump right on the big mushroom!', 3.5]],
  liane: [['Grab the vine, then swing!', 3.5]],
  heis: [['Step on the lift.\nIt takes us up!', 3.5]],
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
  Object.assign(mate, { tale: null, mood: null, later: null });
  game.noteLeft = Math.min(game.noteLeft, 0.2);
  mate.silence();
}
