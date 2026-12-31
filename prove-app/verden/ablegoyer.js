// Småspøkene til Bo, Kiki og Pip når de er med deg i lobbyen og i modusene. De erter hverandre og deg, og bare når det er rolig.
// En spøk er noen få replikker etter hverandre, der hver har en bevegelse til. Den som ble lurt sist, vinner neste gang, så ingen blir alene om å være den dumme.
// Hvem de er, står i guiden fra historietråden. På toppen av jungelen gjør de større ting enn dette, se vennedag.js.
import { between, gap } from './smaatt.js';

const [BO, KIKI, PIP] = [0, 1, 2];
const RESTS = [22, 40];      // sekunder mellom hver spøk
const [NEAR, CLOSE] = [7, 5]; // så nær deg må de være, og så nær hverandre, i meter
const YOU = 'deg';

// Hver replikk er: hvem, ordene, melodien, bevegelsen, og hvem den ser på.
export const JOKES = [
  { won: PIP, lines: [[PIP, 'Bo! Is that a banana?', 'kom', 'point', 'bort'], [BO, 'Where?', 'undring', 'search'], [PIP, 'I am a genius.', 'jubel', 'scheme', YOU]] },
  { won: BO, lines: [[PIP, 'Bo! Behind you!', 'redd', 'point', BO], [BO, 'Nice try.', 'hei', 'chill'], [PIP, 'It was a test.', 'undring', 'shrug']] },
  { won: PIP, lines: [[PIP, 'Bo, your shoe is open.', 'hei', 'point', BO], [BO, 'I have no shoes.', 'undring', 'search'], [PIP, 'Took you a while!', 'jubel', 'scheme', YOU]] },
  { won: BO, lines: [[PIP, 'I ate your banana, Bo.', 'jubel', 'scheme', YOU], [BO, 'That was yours.', 'hei', 'chill'], [PIP, 'I knew that.', 'redd', 'shrug']] },
  { won: BO, lines: [[KIKI, 'Race you, Bo!', 'kom', 'taunt', BO], [BO, 'I won already.', 'hei', 'chill'], [KIKI, 'What? When?', 'undring', 'shrug']] },
  { won: KIKI, lines: [[BO, 'I could eat a door.', 'hei', 'chill'], [KIKI, 'He did that once.', 'jubel', 'lean', YOU]] },
  { won: KIKI, lines: [[PIP, 'I have a plan.', 'kom', 'scheme', YOU], [KIKI, 'Run away?', 'undring', 'lean', PIP], [PIP, 'It is a GOOD plan.', 'redd', 'shrug']] },
  { won: PIP, lines: [[KIKI, 'Pip, a spider!', 'redd', 'point', PIP], [PIP, 'I named him Bob.', 'hei', 'shrug'], [KIKI, 'Eww!', 'redd', 'hop']] },
  { won: BO, lines: [[KIKI, 'Bo lifts ten logs!', 'jubel', 'point', BO], [PIP, 'Twelve! I counted.', 'jubel', 'point', BO], [BO, 'Stop it.', 'hei', 'scratch']] },
  // De som bare er for deg.
  { won: null, lines: [[KIKI, 'Did you miss me?', 'hei', 'lean', YOU]] },
  { won: null, lines: [[KIKI, 'Keep up, slowpoke!', 'kom', 'taunt', YOU]] },
  { won: null, lines: [[BO, 'I could eat a guard.', 'hei', 'chill', YOU]] },
  { won: null, lines: [[BO, 'Up top!', 'jubel', 'five', YOU]] },
  { won: null, lines: [[PIP, 'Trust me. I am a genius.', 'hei', 'scheme', YOU]] },
];
const LONG = { five: 3.4, scheme: 2.2, chill: 2.2, lean: 2.2, taunt: 1.8, search: 1.5, point: 1.9 };

export class Jokes {
  constructor(game) { Object.assign(this, { game, rest: between(6, 14), told: [], fooled: null, now: null }); }

  // De som kan være med på spøken nå, etter nummer. Svarer med null når en av dem mangler eller står for langt unna.
  cast(joke, bots) {
    const who = new Map(bots.filter((b) => b.who.pal !== undefined && b.chimp.root.visible && !b.floored && gap(b, this.game.head) < NEAR).map((b) => [b.who.pal, b]));
    const ids = [...new Set(joke.lines.flatMap(([id, , , , to]) => (Number.isInteger(to) ? [id, to] : [id])))];
    const list = ids.map((id) => who.get(id));
    return list.every(Boolean) && list.every((b) => list.every((o) => gap(b, o) < CLOSE)) ? who : null;
  }

  choose(bots) {
    const can = JOKES.filter((j) => this.cast(j, bots) && (j.won === null || j.won !== this.last));
    if (!can.length) return null;
    // Den som er lengst siden sist, og helst en der flere er med.
    const cost = (j) => this.told.lastIndexOf(j) + (j.lines.length > 1 ? 0 : 1.5) + 2.5 * Math.random();
    return can.sort((a, b) => cost(a) - cost(b))[0];
  }

  stop() { this.now = null; }

  // calm er sant når ingenting farlig skjer og ingen har noe viktig å si. turn(bot) sier om den er ledig.
  update(delta, bots, calm) {
    if (!calm) { this.now = null; this.rest = Math.max(this.rest, 4); return; }
    if (!this.now) {
      if ((this.rest -= delta) > 0) return;
      const joke = this.choose(bots.filter((b) => b.pause <= 0));
      if (!joke) { this.rest = 3; return; }
      this.told.push(joke);
      if (this.told.length > 12) this.told.shift();
      if (joke.won !== null) this.last = joke.won;
      this.now = { joke, i: 0, wait: 0 };
    }
    const { now } = this;
    if ((now.wait -= delta) > 0) return;
    const line = now.joke.lines[now.i++];
    const who = line && this.cast(now.joke, bots);
    if (!who) { this.now = null; this.rest = between(...RESTS); return; }
    const [id, words, tune, act, to] = line;
    const b = who.get(id);
    const at = Number.isInteger(to) ? who.get(to).head : to === 'bort' ? b.chimp.spot(4, 1, 1.5) : null;
    const long = LONG[act] ?? 1.7;
    b.stop(act, long, { said: true, ...(at && { to: at, at }) });
    b.says(words, tune);
    now.wait = long + 0.25;
  }
}
