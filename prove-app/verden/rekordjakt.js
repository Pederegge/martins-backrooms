// Stillingen øverst i de modusene der du jager din egen rekord, se stilling.js: det du har nå, den beste runden på lista, og vennene når alle har sine egne poeng.
import { Standing } from './stilling.js';
import { topOf } from './toppliste.js';

export class Race extends Standing {
  // value er hvor mange poeng en runde på lista er verdt, og jump hvor mye du må få på en gang før det lyser.
  constructor(game, group, key, { value = (r) => r.score ?? 0, jump = 1 } = {}) {
    super(game, group);
    Object.assign(this, { key, value, jump });
    this.recall();
  }

  // Den beste runden, slik den var da denne begynte.
  recall() {
    const [first] = topOf(this.key);
    this.best = first ? { id: 'rekord', name: 'Best', score: Math.floor(this.value(first)), colour: '#ffc94d' } : null;
  }

  // team er satt når alle på laget har de samme poengene, og others er de andre når de har sine egne.
  race(delta, on, score, { time = null, team = false, others = [] } = {}) {
    if (!on && this.was) this.recall();
    this.was = on;
    if (!on) { this.update(delta, false); return; }
    const you = { id: 'deg', name: team ? 'Team' : '', score: Math.floor(score), you: !team, colour: '#7dffb8' };
    if (you.score - (this.had.get('deg') ?? 0) < this.jump) this.had.set('deg', you.score);
    this.update(delta, true, { time, rows: [you, ...others, ...(this.best?.score > 0 ? [this.best] : [])].sort((a, b) => b.score - a.score) });
  }
}
