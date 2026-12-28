// Knappene i hjørnet på en datamaskin: hele skjermen, lyden av og på, og praten med vennene. Mens musa styrer spillet, bruker du tastene som står på dem.
import { muted, onMuted, setMuted } from './lydbryter.js';

const SWAPS = 1500; // ms. Så lenge etter et bytte er det nettleseren som slipper musa, og ikke du som vil ha pause

const ICONS = {
  full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  small: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  hush: '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>',
  nomic: '<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6M4 3l16 18"/>',
};

export class ScreenKeys {
  constructor(game, root) {
    Object.assign(this, { game, root, drawn: {} });
    const make = (id, key, press) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = -1;
      b.innerHTML = `<b>${key}</b><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"></svg><span></span>`;
      b.addEventListener('click', () => { press(); b.blur(); });
      this[id] = b;
      return b;
    };
    root.prepend(make('voice', 'M', () => this.talk()), make('sound', 'O', () => setMuted(!muted())), make('full', 'U', () => this.swap()));
    this.full.hidden = !document.fullscreenEnabled;
    addEventListener('keydown', (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || game.inVR || e.target.closest?.('input, textarea, select')) return;
      if (e.code === 'KeyO') setMuted(!muted());
      if (e.code === 'KeyU' && !this.full.hidden) this.swap();
      if (e.code === 'KeyM' && !game.together.voice.able) this.talk(); // ellers tar tale.js tasten
    });
    onMuted(() => this.draw());
    document.addEventListener('fullscreenchange', () => { this.settle(); this.draw(); });
    setInterval(() => this.draw(), 300);
    this.draw();
  }

  async swap() {
    const { game } = this;
    this.locked = Boolean(document.pointerLockElement);
    game.swapping = performance.now() + SWAPS;
    try { await (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })); } catch { game.swapping = 0; }
  }

  // Slapp nettleseren musa da bildet byttet størrelse, tar vi den igjen.
  settle() {
    const { game } = this;
    if (this.locked && performance.now() < (game.swapping ?? 0) && game.running && !game.light && !document.pointerLockElement) game.lock();
    this.locked = false;
  }

  // Er praten klar, slås mikrofonen av og på. Ellers kommer du til siden der den slås på.
  talk() {
    const { game } = this;
    const { voice } = game.together;
    if (voice.able) { voice.toggle(); return; }
    if (!this.asks) return;
    if (!game.light) game.setLight(true);
    game.menu.turn('tale');
  }

  // Kan praten slås på herfra? Siden for det står i pausemenyen.
  get asks() {
    const { game } = this;
    const { room } = game.together;
    return Boolean(game.running && !game.starts && !game.seated && !room.alone && !room.open && game.menu.tale && !game.menu.busy);
  }

  draw() {
    const { game } = this;
    const { voice, room } = game.together;
    document.body.classList.toggle('still', !game.running || Boolean(game.light || game.starts));
    this.show('full', document.fullscreenElement ? 'small' : 'full', document.fullscreenElement ? 'Exit full screen' : 'Full screen');
    this.show('sound', muted() ? 'hush' : 'sound', muted() ? 'Game sound: off' : 'Game sound: on', muted());
    const deaf = Boolean(voice.able && voice.on && voice.problem); // nettleseren gir oss ikke mikrofonen, så ingen hører deg
    const talks = Boolean(voice.able && voice.on && !deaf);
    this.voice.hidden = !(game.running && !room.alone && (voice.able || this.asks));
    this.show('voice', talks ? 'mic' : 'nomic', talks ? 'Voice chat: on' : deaf ? 'Voice chat: no microphone' : 'Voice chat: off', !talks);
  }

  show(id, icon, words, off = false) {
    if (this.drawn[id] === words) return;
    this.drawn[id] = words;
    const b = this[id];
    b.querySelector('svg').innerHTML = ICONS[icon];
    b.querySelector('span').textContent = words;
    b.title = words;
    b.ariaLabel = words;
    b.classList.toggle('off', off);
  }
}
