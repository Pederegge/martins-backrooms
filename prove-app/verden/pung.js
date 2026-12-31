// Poengene dine oppe i hjørnet på skjerm, og det neste du kan spare til i butikken. I brillene står de på armbåndet og i pausemenyen i stedet.
import { nextGood, points } from './oppgaver.js';

export class PurseCorner {
  constructor(game, root) {
    Object.assign(this, { game, root, had: null, drawn: '' });
    root.addEventListener('animationend', () => root.classList.remove('more'));
    setInterval(() => this.draw(), 200);
  }

  // Ikke i filmer, i menyer eller når noe tar deg.
  get on() {
    const { game } = this;
    return game.running && !game.inVR && !game.light && !game.seated && !game.starts?.open && !game.scare && !game.quest?.finale && !(game.trip && !game.trip.free);
  }

  draw() {
    const { root } = this;
    root.hidden = !this.on;
    if (root.hidden) return;
    const has = points();
    const next = nextGood();
    const now = `${has} ${next?.name} ${next?.left}`;
    if (now === this.drawn) return;
    this.drawn = now;
    root.firstElementChild.textContent = `\u2605 ${has}`;
    root.lastElementChild.textContent = next ? (next.left ? `${next.left} more: ${next.name}` : `You can get: ${next.name}`) : '';
    if (this.had !== null && has > this.had) root.classList.add('more');
    this.had = has;
  }
}
