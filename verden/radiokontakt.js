// Pip er fanget langt borte, men har en hemmelig klokke. Midt i ruinbyen skurrer det i klokka på håndleddet ditt, og så får du et lite glimt av Pip i buret, nesten borte i støyen.
// Dere er for langt unna til å høre hva Pip sier, men signalet kommer fra havet, så det er dit dere må (Peder 30. og 31.12.2026).
// Ordene kommer først i stormen, se pipkall.js. Blir det farlig, er det stille til det er rolig igjen.
import { StaticCall, aloft } from './pipkall.js';
import { loadBaked } from './metall.js';

const FIRST = 72;            // sekunder i byen, så romskipet med Kiki har reist forbi først
const CALM = 2.5;            // så lenge må det ha vært rolig
const [CRACKLE, READY] = [2.2, 0.6]; // bare skurr i klokka før bildet kommer, og når i den tiden skipet og buret lages
const AGAIN = 30 * 60e3;     // begynner du på byen på nytt rett etterpå, har du alt sett det
let heard = -Infinity;

export class RadioCall {
  constructor(quest) {
    Object.assign(this, { quest, game: quest.game, calm: 0, wait: CRACKLE, noise: null });
    this.done = Boolean(quest.visit) || performance.now() - heard < AGAIN;
    if (!this.done) this.game.sound?.prepare('skurr');
  }

  get busy() {
    const { game, quest: { chapter, finale } } = this;
    return Boolean(finale || game.trip || game.scare || game.asleep || game.feeling?.hunted || chapter?.mood?.hunted || (game.note.visible && !this.saying) || (chapter?.kiki && !chapter.kiki.over));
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
    if (this.busy) { this.calm = 0; this.wait = CRACKLE; this.saying = false; this.hiss(0); return; }
    if ((this.calm += delta) < CALM) return;
    if (!this.noise) { game.shudder(0.4, 160, 'L'); game.say('Your watch!\nWho is that?', 2.2); this.saying = true; loadBaked('ufo').catch((error) => console.error(error)); }
    this.hiss(0.35);
    this.wait -= delta;
    if (this.wait < CRACKLE - READY) this.stage ??= aloft(game);
    if (this.wait > 0) return;
    this.show();
  }

  show() {
    const { game, quest } = this;
    const { stage } = this;
    this.stage = null;
    this.stop();
    heard = performance.now();
    const { x, z } = game.head;
    quest.finale = new StaticCall({ game, home: { x }, z, weather() {} }, stage, () => {
      game.arrive(true);
      game.say('That was Pip!\nThe signal comes\nfrom the sea.', 4.5);
    });
  }

  stop() { this.done = true; this.saying = false; this.hiss(0); this.stage?.dispose(); this.stage = null; }

  dispose() { this.stop(); }
}
