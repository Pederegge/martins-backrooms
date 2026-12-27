// Labyrinten er skummel uten at noe tar deg: lampene er slitne og gir mindre lys, og av og til går de nesten helt ut mens noe beveger seg i nærheten.
// Lydene kommer bak deg eller fra siden, aldri så nær at du må løpe. Jager noe deg allerede, er det stille her, for da er det nok.
// Lyset i lobbyen den første gangen styres av skumring.js.
import { between, pick, smooth } from './smaatt.js';

const [FIRST, REST] = [[13, 18], [24, 46]]; // sekunder ute i gangene før det første skjer, og mellom hver gang etterpå
const DUSK = 0.5;                           // så mye av lampene er igjen
const [OUT, BLACK, BACK] = [0.35, 2.6, 1.5]; // lampene dør, det er mørkt, og de kommer tilbake, i sekunder
const DEEP = 0.03;                          // så lite lys er det da
const AWAY = [7, 10];                       // så langt unna er det du hører, i meter
// Hva du hører: [lyd, styrke, fart, hvor mange ganger, sekunder mellom, og om det går rundt deg]
const NOISES = [
  ['tungeskritt', 0.9, 0.86, 5, 0.62, true],
  ['pesing', 0.8, 0.8, 1, 0, false],
  ['metall', 0.7, 0.6, 2, 0.5, false],
  ['hvisking', 0.7, 0.8, 1, 0, false],
  ['klikker', 0.8, 0.8, 2, 1.1, true],
];

export class Unease {
  constructor(quest) {
    Object.assign(this, { quest, game: quest.game, wait: between(...FIRST), time: 0, noise: null, level: 1, steps: 0 });
    this.game.sound?.prepare?.('lampeknus', ...NOISES.map(([name]) => name));
  }

  get chased() { return this.quest.seized?.flees || (this.game.hunters ?? []).some((h) => h.state === 'jager'); }

  // Så mye av lampene er igjen akkurat nå.
  get lamps() {
    if (!this.noise) return DUSK;
    const t = this.time;
    return DUSK + (DEEP - DUSK) * smooth(0, OUT, t) * (1 - smooth(OUT + BLACK, OUT + BLACK + BACK, t));
  }

  update(delta) {
    const { game, quest } = this;
    const outside = quest.lobby?.where() === 'ute';
    this.level += ((outside ? this.lamps : 1) - this.level) * Math.min(1, delta * (this.noise ? 9 : 1.6));
    if (!quest.dusk || outside) game.world.setPower?.(this.level);
    if (!outside || game.trip || game.scare || game.light || quest.finale) return;
    if (this.noise) { this.play(delta); return; }
    if (this.chased) { this.wait = Math.max(this.wait, REST[0] / 2); return; }
    this.wait -= delta;
    if (this.wait > 0 || game.note?.visible) return; // aldri oppå noe Mango sier
    this.begin();
  }

  begin() {
    const { game: { forward: f, sound } } = this;
    this.noise = pick(NOISES.filter((n) => n !== this.last));
    this.last = this.noise;
    Object.assign(this, { time: 0, steps: 0 });
    // Bak deg, litt til den ene siden.
    this.angle = Math.atan2(-f.x, -f.z) + pick([-1, 1]) * between(0.3, 1.2);
    this.turn = pick([-1, 1]) * 0.22;
    this.far = between(...AWAY);
    sound?.once?.('lampeknus');
  }

  play(delta) {
    const { game, noise: [name, level, rate, many, every, walks] } = this;
    this.time += delta;
    if (this.steps < many && this.time > OUT + 0.5 + this.steps * every) {
      const { head } = game;
      const a = this.angle + (walks ? this.steps * this.turn : 0);
      game.sound?.from(name, [head.x + this.far * Math.sin(a), name === 'tungeskritt' ? 0.1 : 1.3, head.z + this.far * Math.cos(a)], { level, rate: rate * between(0.95, 1.05), reach: 5 });
      if (walks) game.shudder?.(0.15, 60);
      this.steps++;
    }
    if (this.time < OUT + BLACK + BACK) return;
    this.noise = null;
    this.wait = between(...REST);
  }

  dispose() { this.game.world?.setPower?.(1); }
}
