// Mango forteller. Hver rekke er noen få replikker som kommer etter hverandre, og scenene starter dem: tell(game, 'kiki', { mates }).
// hush(game) stopper med en gang. Endrer du en replikk, hold den kort nok til å leses på de sekundene den har.
import { chatter, readyVoices } from './venneprat.js';
import { reading } from './folge.js';

const [BO, KIKI, PIP] = [0, 1, 2];
// [teksten, sekunder, og hvem som ler eller sier noe rett etterpå]
const STORIES = {
  hvem: [['Look, that is you!', 2.2], ['And I am Mango!', 2, 'mango', 'latter']],
  // Turen med vennene: én kort ting om gangen, og bare det du skal gjøre nå.
  folg: [['Follow your friends!', 2.5, KIKI, 'kom']],
  sprett: [['Bounce!', 1.8, KIKI, 'jubel']],
  sving: [['Grab the vine\nand swing!', 2.4, PIP, 'jubel']],
  kiki: [['That is Kiki.\nGuard your food!', 2.6, KIKI, 'latter']],
  bo: [['That is Bo.\nNobody is stronger!', 2.6, BO, 'jubel']],
  pip: [['That is Pip, your best friend.\nHe can fix anything.', 2.8, PIP, 'hei']],
  oasen: [['The lagoon!\nLast one in smells like Bo!', 2.8, BO, 'latter']],
  // Det dere ser på veien til toppen, se turliv.js.
  bygger: [['A new treehouse!\nPip drew the plans.', 2.4, PIP, 'jubel']],
  ovelse: [['Coconut practice!', 1.8, BO, 'jubel']],
  baalet: [['Bo! Show your moves!', 2.2, BO, 'latter']],
  lekene: [['Slides! Wheee!', 2, PIP, 'latter']],
  topp: [['Wow. Look at that!', 2.2, 'deg', 'undring'], ['All of this is home.', 2.4, KIKI, 'undring']],
  klem: [['You four always\nstick together.', 2.8, PIP, 'latter']],
  ufo: [['What is THAT?', 1.6, PIP, 'redd', 'redd'], ['That is not the moon!', 1.6, BO, 'redd', 'redd']],
  // Mango slipper ut av buret og viser deg lobbyen, se mangobur.js.
  fri: [['Free! Thank you!', 1.8, 'mango', 'latter'], ['I am Mango!', 1.6], ['I do not know\nwhy we are here.', 2.6, null, null, 'urolig'], ['I think the aliens\nare testing us!', 2.8, null, null, 'urolig'], ['But why take your legs?\nStrange test.', 2.8, null, null, 'urolig'], ['You have a bracelet too!\nIt can give you powers.', 2.8], ['We just need to find\nmemory cards for it.', 2.6]],
  // Så spør den hva dere skal gjøre først, se mangovalg.js. Den ene går rett til døra, den andre er omvisningen.
  valg: [['Help our friends?\nOr look around first?', 3]],
  hjelp: [['Yes! Follow me!', 1.8, 'mango', 'jubel']],
  titt: [['Come on!\nI will show you around.', 2.4]],
  garderobe: [['The wardrobe! Try on\nanyone you have met.', 2.8]],
  portaler: [['These doors are games.\nWalk right in!', 2.8], ['Ape battles! Coconut fights!\nMore doors open soon!', 2.8, 'mango', 'latter']],
  stue: [['And a sofa with TV games!\nMy favourite.', 2.6]],
  dora: [['Over here!\nSee these tracks?', 2.2], ['Maybe your friends\nwere taken this way.', 2.6, null, null, 'urolig']],
  // Mango venter ved porten når historien begynner på nytt. En ny av disse hver gang, se startvei.js.
  'spor-0': [['I found tracks!', 1.7], ['Maybe your friends\nwere taken this way?', 2.6, null, null, 'urolig']],
  'spor-1': [['Look! Clues!', 1.6], ['The tracks go\nright out this door.', 2.4, null, null, 'urolig']],
  'spor-2': [['Hand prints! Ape hands!', 2], ['Did somebody take\nyour friends out here?', 2.6, null, null, 'urolig']],
  'spor-3': [['Hurry! The tracks\nare still fresh.', 2.2], ['I think they took\nyour friends this way.', 2.6, null, null, 'urolig']],
  // Første gang historien spilles igjen etter at du kom deg hjem: hva som er nytt.
  'runde-2': [['You did it once!\nNow secret worlds are open.', 2.8, null, 'jubel'], ['Yellow wallpaper in a\nstrange place? Walk in!', 2.8], ['There is a treasure\nin each one.', 2.2]],
  nokkel: [['This is a maze. I think\nthe aliens built it.', 2.8, null, null, 'urolig'], ['Your friends were\ntaken through here!', 2.6, null, null, 'urolig'], ['The way out needs a key.\nFind the 4 pieces!', 3, null, null, 'urolig']],
  perler: [['The gate has 5 locks.\nEach pearl opens one!', 3], ['Look for them\non the bottom!', 2.6]],
  'hjem-portaler': [['You did it! Come and see\nall the games.', 2.8, null, 'jubel']],
  // Til de korte klippene fra modusene, se visning.js. Så lange som klippene.
  'klipp-duell': [['Gun Ape PvP!\nBlast each other.', 2.5, 'mango', 'latter']],
  'klipp-monsteret': [['Be the monster!\nCatch all the apes.', 2.5]],
  'klipp-ting': [['Be a statue!\nDo not move.', 2.5, 'mango', 'latter']],
  'klipp-bossjakt': [['Boss rush!\nOnly the big ones.', 2.5, null, null, 'redd']],
  'klipp-jungel': [['And our jungle!\nSo many apes!', 3.8, 'mango', 'latter']],
  'hjem-garderobe': [['Try on anyone\nyou met out there!', 2.4]],
  'hjem-jungel': [['The green portal goes\nto our jungle.', 2.6], ['Go there any time\nyou like!', 2.2]],
  jaget: [['Why do they chase us?\nI do not know!', 2.8, null, null, 'urolig'], ['But they are dangerous.\nStay away from them!', 2.8, null, null, 'urolig']],
  kjempen: [['A giant! It eats\neverything it sees.', 3, null, null, 'urolig'], ['It can not see us\nunder a roof.', 2.6, null, null, 'urolig'], ['The gate has no power.\nFind the light beam!', 3]],
  jakt: [['There! He has Kiki!\nRun!', 2.2, null, null, 'redd']],
  'jakt-igjen': [['There they are!\nRun!', 1.8, null, null, 'redd']],
};

// Så lenge Mango sitter i buret i lobbyen, er det vennene som sier dette. Først hvem som snakker, og så det samme som over.
const FRIENDS = {
  hvem: [['kiki', 'Look, Ace!\nThat is you!', 2.4, null, null, 'rolig']],
  folg: [['kiki', 'Catch us, slowpoke!', 2.2]],
  sprett: [['kiki', 'Bounce!', 1.8, PIP, 'jubel']],
  sving: [['pip', 'Grab the vine\nand swing!', 2.4, KIKI, 'jubel']],
  kiki: [['kiki', 'Too slow, Ace!', 1.8, null, null, 'latter'], ['bo', 'You fall for that\nevery single morning.', 2.6, KIKI, 'latter']],
  bo: [['kiki', 'Careful, Bo!\nYou are too strong!', 2.6, BO, 'latter']],
  pip: [['bo', 'Pip can fix anything.\nHe broke it first.', 2.8, PIP, 'latter']],
  oasen: [['kiki', 'The lagoon!\nLast one in smells like Bo!', 2.8, BO, 'latter']],
  bygger: [['pip', 'I drew the plans!', 2, BO, 'latter']],
  ovelse: [['bo', 'Too easy!', 1.6, KIKI, 'latter']],
  baalet: [['kiki', 'Bo!\nShow your moves!', 2.2, BO, 'jubel']],
  lekene: [['pip', 'Physics! Wheee!', 2, KIKI, 'latter']],
  topp: [['pip', 'Wow. Look at that!', 2.4, 'deg', 'undring'], ['kiki', 'All of this is home.', 2.6]],
  klem: [['pip', 'We four stick together.\nEven when Bo smells.', 2.8, BO, 'latter']],
  ufo: [['pip', 'What is THAT?', 1.6, KIKI, 'redd', 'redd'], ['bo', 'That is not the moon!', 1.6, null, null, 'redd']],
};

// Sekundene i lista er det minste. Er teksten lang, står den til du har rukket å lese den.
const lasts = ([text, long]) => Math.max(long, reading(text));

class Tale {
  constructor(game, name, mates) {
    const friends = game.mate.caged && FRIENDS[name];
    Object.assign(this, { game, name, lines: friends ? friends.map(([speaker, ...line]) => Object.assign(line, { speaker })) : STORIES[name], mates, at: -1, left: 0 });
  }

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
    const [text, , who, what, mood = null] = line;
    const { game } = this;
    const long = lasts(line);
    this.left = long;
    this.reply = what ? { who, what, at: long * 0.42 } : null;
    game.mate.mood = mood; // rolig, urolig eller redd
    game.mate.must = text; // den skal sies, også når den er hørt før
    game.say(text, long + 0.15, line.speaker);
    return true;
  }
}

export const has = (name) => name in STORIES;
export const length = (name) => STORIES[name].reduce((sum, line) => sum + lasts(line), 0);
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
