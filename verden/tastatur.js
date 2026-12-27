// Styringen på en datamaskin, laget så den går like godt med styreflate som med mus.
// Alt kan gjøres uten høyreklikk, og du kan se deg rundt med piltastene.

// En tast kan gjelde flere ting i spillet. Mellomrom er hopp og klatring (V), E er hendene: slå, holde inne og spise. Q er skjoldet.
const ALSO = { Space: ['Space', 'KeyV'], KeyE: ['KeyE', 'Space'], KeyQ: ['KeyQ', 'KeyX'] };
const TAP = 250;    // ms. Et kort trykk på Shift lar deg løpe til du stopper
const SWIPE = 50;   // så langt må to fingre dras for å bla ett hakk
const REST = 260;   // ms før neste hakk. Styreflaten sender mange titalls bevegelser etter at fingrene er løftet

export class Typing {
  constructor(keys) {
    this.keys = keys;   // det spillet leser
    this.down = new Set(); // tastene som faktisk er nede
    this.runs = false;
    this.strode = false;
    this.shift = 0;
  }

  press(code, repeat) {
    this.down.add(code);
    for (const c of ALSO[code] ?? [code]) this.keys.add(c);
    if (code.startsWith('Shift') && !repeat) this.shift = performance.now();
  }

  lift(code) {
    this.down.delete(code);
    const still = new Set([...this.down].flatMap((c) => ALSO[c] ?? [c]));
    for (const c of ALSO[code] ?? [code]) if (!still.has(c)) this.keys.delete(c);
    if (code.startsWith('Shift') && performance.now() - this.shift < TAP) { this.runs = !this.runs; this.strode = false; }
  }

  clear() {
    this.down.clear();
    this.keys.clear();
    this.runs = false;
  }

  // Løper du? Etter et kort trykk på Shift varer det til du står stille.
  running(moving) {
    if (moving) this.strode = true;
    else if (this.strode) this.runs = this.strode = false;
    return this.runs || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }
}

// Gjør hjulet på musa, eller to fingre på styreflaten, om til ett hakk om gangen.
export function notches(step) {
  let [sum, last, blocked] = [0, 0, 0];
  return (e) => {
    const now = performance.now();
    if (now - last > 200) sum = 0;
    last = now;
    if (!e.deltaY || now < blocked) return;
    sum += e.deltaMode ? e.deltaY * 40 : e.deltaY;
    if (Math.abs(sum) < SWIPE) return;
    step(Math.sign(sum));
    sum = 0;
    // Et hakk på et vanlig hjul er ett stort hopp, og der skal du kunne bla fort.
    blocked = now + (e.deltaMode || Math.abs(e.deltaY) >= 100 ? 60 : REST);
  };
}

// --- Linja nederst på skjermen med tastene ---

const HIDDEN = 'chimps.taster.skjult';

export class KeyBar {
  constructor(game, root) {
    Object.assign(this, { game, root, drawn: '' });
    try { this.hidden = Boolean(localStorage.getItem(HIDDEN)); } catch { this.hidden = false; }
    addEventListener('keydown', (e) => {
      if (e.code !== 'KeyH' || e.repeat || e.metaKey || e.ctrlKey || !game.running || game.inVR || e.target.closest?.('input, textarea, select')) return;
      this.hidden = !this.hidden;
      try { this.hidden ? localStorage.setItem(HIDDEN, '1') : localStorage.removeItem(HIDDEN); } catch { /* da gjelder det til siden lukkes */ }
      this.draw();
    });
    setInterval(() => this.draw(), 300);
  }

  // Bare det du har bruk for akkurat nå.
  keys() {
    const { game } = this;
    const { chapter } = game.quest ?? {};
    if (chapter?.building) return [['SWIPE', 'Pick part'], ['CLICK', 'Place'], ['R', 'Remove'], ['G', 'Turn part'], ['F', 'Done']];
    const shoots = game.clickShoots;
    const toys = game.quest?.lobby?.toys?.keys; // i lobbyen: det du holder eller ser på
    if (toys) return [['W A S D', 'Walk'], ['ARROWS', 'Look'], ...toys, ['P', 'Pause']];
    return [
      ['W A S D', 'Walk'], ['ARROWS', 'Look'], ['SHIFT', 'Run'], ['SPACE', 'Jump, climb'],
      ...(game.loose?.held ? [['CLICK', 'Throw spear']] : shoots ? [['CLICK', 'Shoot'], ['E', chapter?.throws ? 'Hit, throw' : 'Hit']] : [['CLICK', 'Hit, throw'], ['E', 'Hit, hold']]),
      ...(game.kite?.owned || chapter?.me?.shield ? [['Q', 'Shield']] : []),
      ...(game.powerKeys ?? []),
      ['P', 'Pause'],
    ];
  }

  draw() {
    const { game, root } = this;
    const on = game.running && !game.inVR && !game.light && !game.seated && !game.starts?.open && !game.quest?.finale?.titled && !(game.trip && !game.trip.free);
    root.hidden = !on;
    if (!on) return;
    const list = this.hidden ? [['H', 'Keys']] : [...this.keys(), ['H', 'Hide']];
    const now = String(list);
    if (now === this.drawn) return;
    this.drawn = now;
    root.replaceChildren(...list.map(([key, does]) => {
      const item = document.createElement('span');
      const name = document.createElement('b');
      name.textContent = key;
      item.append(name, does);
      return item;
    }));
  }
}
