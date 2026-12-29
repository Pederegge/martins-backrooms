// Når dere er flere mennesker i den samme runden, passer den på hvor lett det går. Klarer dere en bølge uten å miste noe, blir den neste litt hardere, og sliter dere, får dere litt pusterom.
// Er du alene, står den alltid på null. Da er spillet som før, og rundene på topplista kan sammenlignes.
// Den som leder, bestemmer, og de andre får trinnet med resten av det lederen sier. Tallene står som TEAM i lett.js.
import { number } from './fellesskap.js';
import { TEAM } from './lett.js';

const { low, high, foes, pause, haste } = TEAM.tide;

export class Tide {
  constructor() { this.level = 0; }

  // En bølge er over. lost er det dere mistet til sammen, og people hvor mange dere er. Kom du midt i, vet du ikke hva som er mistet, og da står den.
  judge(lost, people) {
    if (people < 2) this.level = 0;
    else if (Number.isFinite(lost)) this.set(this.level + (lost <= 0 ? 1 : lost <= people / 2 ? 0 : lost <= people ? -1 : -2));
  }

  set(level) { this.level = Math.round(number(level, low, high, 0)); }

  // Så mange flere eller færre kommer det, så mye lengre eller kortere er pausene deres, og så mye fortere går de.
  get foes() { return 1 + foes * this.level; }
  get pause() { return pause ** this.level; }
  get haste() { return 1 + haste * this.level; }
}
