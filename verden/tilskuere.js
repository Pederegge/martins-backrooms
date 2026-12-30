// De som ser på. Langt borte, bak veggene og over taket, hører du dem så vidt når noe spennende skjer: et gisp når du slipper unna, jubel når du får til noe, og buing når du blir tatt.
// Ingen sier noe om det. Det er de samme lydene som publikum i arenaen har, så der kjenner du dem igjen (Peder 30.12.2026: vi drysser hint, uten å si det).
import { gap } from './smaatt.js';

const HERE = new Set(['martins-kart', 'havet', 'bum', 'ruinbyen', 'storm', 'oya', 'kopiene', 'romskip']);
// Målt på øya: rundt -27 til -24 dB, like svakt som lufta der. Skru dem ikke opp uten å måle.
const SOUNDS = { gisp: ['publikum-gisp', 0.3], bra: ['publikum-bra', 0.4], buu: ['publikum-buu', 0.2] };
const PRIZES = new Set(['bit', 'kjerne', 'perle', 'celle']); // det banen handler om å finne
const [AWAY, HIGH] = [13, 8];  // så langt unna er de, bortover og oppover, i meter
const MUFFLED = 950;           // over dette hører du nesten ingenting av dem
const [RESTS, MOST] = [40, 5]; // sekunder mellom hver gang, og så mange ganger på en bane
const CLOSE = 3.2;             // så nær må noe ha vært for at de gisper når du slipper unna
const SAFE = 1.4;              // sekunder etter jakten før de puster ut

export class Watchers {
  constructor(quest) {
    const { bane, game } = quest;
    Object.assign(this, { quest, game, on: !quest.single && HERE.has(bane.key ?? 'martins-kart'), rest: 8, times: 0, close: false, calm: 0, lives: quest.lives, found: this.count(quest) });
    if (this.on) game.sound?.prepare(...Object.values(SOUNDS).map(([file]) => file));
  }

  count(quest) { return quest.items.reduce((n, i) => n + (i.taken && PRIZES.has(i.kind) ? 1 : 0), 0) + (quest.unlocked ? 1 : 0); }

  update(delta) {
    const { quest, game } = this;
    if (!this.on) return;
    this.rest -= delta;
    const found = this.count(quest);
    const [more, less] = [found > this.found, quest.lives < this.lives];
    Object.assign(this, { found, lives: quest.lives });
    if (less) { this.close = false; this.hear('buu', 1.2); return; }
    if (more) this.hear('bra', 0.7);
    const { feeling } = game;
    if (feeling?.only || game.trip) { this.close = false; return; } // lobbyen og filmene er dine egne
    if (feeling?.hunted) {
      this.calm = 0;
      this.close ||= game.monsters.some((m) => m.root.visible && m.tip === null && gap(m.root.position, game.head) < CLOSE);
    } else if (this.close && (this.calm += delta) > SAFE) {
      this.close = false;
      this.hear('gisp', 0);
    }
  }

  hear(what, late) {
    const { game: { sound, head } } = this;
    if (!sound || this.rest > 0 || this.times >= MOST) return;
    this.rest = RESTS;
    this.times++;
    const a = Math.random() * 2 * Math.PI;
    const [file, level] = SOUNDS[what];
    sound.beyond(file, [head.x + AWAY * Math.sin(a), head.y + HIGH, head.z + AWAY * Math.cos(a)], { level, late, dull: MUFFLED });
  }
}
