// Hjulet med gestene på skjermen, og merket som sier at V åpner det. Hva som skjer når du velger, står i gester.js.
import { SIGNS } from './gester.js';
import { named } from './handkontroll.js';

const USED = 'chimps.vinket'; // har du funnet hjulet, slutter merket å vinke til deg

export class SignWheel {
  constructor(game, root, badge) {
    Object.assign(this, { game, root, badge });
    try { this.used = Boolean(localStorage.getItem(USED)); } catch { this.used = false; }
    root.replaceChildren(...SIGNS.map((s, i) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.tabIndex = -1;
      item.style.setProperty('--way', `${(i * 360) / SIGNS.length}deg`);
      item.innerHTML = `<i>${s.icon}</i><span><b>${i + 1}</b>${s.name}</span>`;
      // Er musa fri, trykker du rett på den. Ellers styrer spill.js hjulet.
      item.addEventListener('pointerenter', () => { game.signs.picked = i; });
      item.addEventListener('click', () => { game.signs.take(i); item.blur(); });
      return item;
    }));
    badge.addEventListener('click', () => { game.signs.key('KeyV'); badge.blur(); });
    const loop = () => { requestAnimationFrame(loop); this.draw(); };
    requestAnimationFrame(loop);
  }

  draw() {
    const { game, root, badge } = this;
    const { signs } = game;
    const calm = game.running && !game.inVR && !game.light && !game.starts && !game.seated && !game.asleep && !game.quest?.finale;
    const open = Boolean(calm && signs?.open);
    if (root.hidden === open) root.hidden = !open;
    if (open) [...root.children].forEach((b, i) => b.classList.toggle('on', i === signs.picked));
    if (open && !this.used) { this.used = true; try { localStorage.setItem(USED, '1'); } catch { /* da vinker det igjen neste gang */ } }
    const shown = Boolean(calm && !open && game.together?.room.alone === false && !signs.busy && named('E') === 'E'); // håndkontrollen har ingen V
    if (badge.hidden === shown) badge.hidden = !shown;
    badge.classList.toggle('new', !this.used);
  }
}
