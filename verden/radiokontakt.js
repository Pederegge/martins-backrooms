// Pip er fanget på øya, men har gjemt en liten radio i pelsen. Midt i ruinbyen kommer det skurr fra klokka på håndleddet ditt, og så er det Pip.
// Det er derfor du leter etter Pip først (Peder 30.12.2026). Blir det farlig, venter Pip til det er rolig igjen.
import { voice } from './venneprat.js';

const SAYS = [
  ['“Ace? It’s Pip!”', 'hei', 2.4],
  ['“I hid a radio\nin my fur!”', 'jubel', 3],
  ['“I’m on an island.\nPast the storm!”', 'hjelp', 3.2],
  ['“Guards! Come fast!”', 'redd', 2.4],
];
const FIRST = 72;            // sekunder i byen, så romskipet med Kiki har reist forbi først
const CALM = 2.5;            // så lenge må det ha vært rolig
const [CRACKLE, GAP] = [1.3, 0.5]; // bare skurr før Pip sier noe, og pausen mellom setningene
const AGAIN = 30 * 60e3;     // begynner du på byen på nytt rett etterpå, har du alt hørt det
let heard = -Infinity;

export class RadioCall {
  constructor(quest) {
    Object.assign(this, { quest, game: quest.game, at: 0, calm: 0, wait: CRACKLE, noise: null });
    this.done = Boolean(quest.visit) || performance.now() - heard < AGAIN;
    if (!this.done) this.game.sound?.prepare('skurr');
  }

  get busy() {
    const { game, quest: { chapter, finale } } = this;
    return Boolean(finale || game.trip || game.asleep || game.feeling?.hunted || chapter?.mood?.hunted || (game.note.visible && !this.saying) || (chapter?.kiki && !chapter.kiki.over));
  }

  // Skurringen kommer fra klokka.
  hiss(level) {
    const { game, quest } = this;
    if (!level) { this.noise?.stop(); this.noise = null; return; }
    const { x, y, z } = quest.panel.getWorldPosition(game.head.clone());
    this.noise ??= game.sound?.hold('skurr', [x, y, z], { reach: 2 });
    this.noise?.set({ level, at: [x, y, z] });
  }

  update(delta) {
    if (this.done) return;
    const { game, quest } = this;
    if (quest.chapter?.stage !== 'by') { this.stop(); return; }
    if (quest.time < FIRST) return;
    this.saying = Math.max(0, (this.saying ?? 0) - delta);
    if (this.busy) { this.calm = 0; this.wait = CRACKLE; this.hiss(0); return; }
    if ((this.calm += delta) < CALM) return;
    if (!this.noise) game.shudder(0.4, 160, 'L');
    this.hiss(this.saying ? 0.12 : 0.4);
    if (this.saying || (this.wait -= delta) > 0) return;
    if (this.at === SAYS.length) { this.stop(); heard = performance.now(); return; }
    const [text, what, long] = SAYS[this.at++];
    game.say(text, long);
    voice(game, 'pip', text.replace(/[“”]/g, ''), what);
    this.saying = long + 0.3;
    this.wait = GAP;
  }

  stop() { this.done = true; this.hiss(0); }

  dispose() { this.stop(); }
}
