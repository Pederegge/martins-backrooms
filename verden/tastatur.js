// Styringen på en datamaskin, laget så den går like godt med styreflate som med mus.
// Alt kan gjøres uten høyreklikk, og du kan se deg rundt med piltastene.

import { SIGNS } from './gester.js';
import { named } from './handkontroll.js';
import { cockpitOf } from './skjermsikte.js';

// En tast kan gjelde flere ting i spillet. Mellomrom er hopp og klatring (KeyV i spillet, for selve V-tasten er gester), E er hendene: slå, holde inne og spise. Q er skjoldet.
const ALSO = { Space: ['Space', 'KeyV'], KeyE: ['KeyE', 'Space'], KeyQ: ['KeyQ', 'KeyX'], KeyX: ['Turn'] }; // X snur deg rundt, og skal ikke løfte skjoldet
const TAP = 250;    // ms. Et kort trykk på Shift lar deg løpe til du stopper
const TWICE = 320;  // ms. To trykk på W så tett gjør det samme
const SWIPE = 50;   // så langt må to fingre dras for å bla ett hakk
const REST = 260;   // ms før neste hakk. Styreflaten sender mange titalls bevegelser etter at fingrene er løftet

// På soldekket går F til det du ser på, ligger i eller holder. Da skal ikke lista si at F er evnen din.
function deckKeys(game) {
  const does = game.quest?.lobby?.hatch.does;
  return does ? [['F', does[0].toUpperCase() + does.slice(1)], ...(game.powerKeys ?? []).filter(([key]) => key !== 'F')] : null;
}

export class Typing {
  constructor(keys) {
    this.keys = keys;   // det spillet leser
    this.down = new Set(); // tastene som faktisk er nede
    this.runs = false;
    this.strode = false;
    this.shift = this.ahead = 0;
  }

  press(code, repeat) {
    this.down.add(code);
    for (const c of ALSO[code] ?? [code]) this.keys.add(c);
    if (code.startsWith('Shift') && !repeat) this.shift = performance.now();
    if (code === 'KeyW' && !repeat) {
      const now = performance.now();
      if (now - this.ahead < TWICE) { this.runs = true; this.strode = false; }
      this.ahead = now;
    }
  }

  // E på en liane. Da er den ikke slag eller kast.
  grab() { this.down.add('KeyE'); this.keys.add('Grab'); }

  lift(code) {
    this.down.delete(code);
    if (code === 'KeyE') this.keys.delete('Grab');
    const still = new Set([...this.down].flatMap((c) => ALSO[c] ?? [c]));
    for (const c of ALSO[code] ?? [code]) if (!still.has(c)) this.keys.delete(c);
    if (code.startsWith('Shift') && performance.now() - this.shift < TAP) { this.runs = !this.runs; this.strode = false; }
  }

  clear() {
    this.down.clear();
    this.keys.clear();
    this.runs = false;
  }

  // Løper du? Etter et kort trykk på Shift eller to på W varer det til du står stille.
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
    game.keyRows = () => this.keys(); // til arket i pausen
    try { this.hidden = Boolean(localStorage.getItem(HIDDEN)); } catch { this.hidden = false; }
    addEventListener('keydown', (e) => {
      if (e.code !== 'KeyH' || e.repeat || e.metaKey || e.ctrlKey || !game.running || game.inVR || (game.pad?.active && game.quest?.help?.asking) || e.target.closest?.('input, textarea, select')) return;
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
    const flight = cockpitOf(game);
    if (flight) return flight.wanted() ? [['MOUSE', 'Look at it'], ['CLICK', 'Press or hold']] : [['W A S D', 'Steer'], ['CLICK', 'Shoot'], ['MOUSE', 'Look']];
    if (game.seated) return [...(game.seated.pointer ? [['MOUSE', 'Move'], ['CLICK', 'Play']] : [['W A S D', 'Move'], ['J K', 'Play']]), ['P', 'Stop playing']];
    if (chapter?.box?.open) return [['MOUSE', 'Point'], ...(named('E') === 'E' ? [['CLICK', 'Pick'], ['G', 'Close']] : [['ENTER', 'Pick'], ['C', 'Close']])];
    if (chapter?.building) return [['SCROLL', 'Pick part'], [named('E') === 'E' ? 'TAB' : 'E', 'Next page'], ['CLICK', 'Place'], ['R', 'Remove'], ['G', 'Turn part'], ['F', 'Done']];
    if (game.signs?.open) return [['MOUSE', 'Choose'], ['CLICK', 'Do it'], ['1 - 9', 'Quick pick']];
    if (game.signs?.choosing > 0) return SIGNS.map((s, i) => [String(i + 1), s.name]);
    const shoots = game.clickShoots;
    const social = game.signs?.direct ? [['1 - 9', 'Wave and more']] : game.together?.room.alone === false ? [['V', 'Wave and more']] : [];
    const pet = (game.quest?.lobby?.pets ?? chapter?.pets)?.calls; // dyret ditt: be det vente, eller rop på det
    const calls = pet ? [['Q', pet]] : [];
    const toys = game.quest?.lobby?.toys?.keys; // i lobbyen: det du holder eller ser på
    if (toys) return [...social, ['W A S D', 'Walk'], ['MOUSE', 'Look'], ...toys, ...calls, ['P', game.bane?.key && game.bane.key !== 'martins-kart' ? 'Pause, leave' : 'Pause']];
    if (chapter?.beast && chapter.state === 'jakt') return [...social, ['W A S D', 'Walk'], ['MOUSE', 'Look'], ['W W', 'Run'], ['X', 'Turn'], ['CLICK', 'Grab'], ['F', chapter.roared > 0 ? `Roar in ${Math.ceil(chapter.roared)}` : 'Roar'], ['P', game.bane?.key && game.bane.key !== 'martins-kart' ? 'Pause, leave' : 'Pause']];
    if (chapter?.thing) return [['W A S D', 'Move'], ['MOUSE', 'Look'], ['SPACE', 'Hop'], ['C', 'Lock'], ['F', 'Tease'], ['P', game.bane?.key && game.bane.key !== 'martins-kart' ? 'Pause, leave' : 'Pause']];
    if (game.under || game.swims) return [['W A S D', 'Swim'], ['MOUSE', 'Look'], ['SPACE', 'Up'], ['C', 'Down'], ['E', game.quest?.dive?.within ? 'Grab the pearl' : 'Grab'], ...(shoots ? [['CLICK', 'Shoot']] : []), ...(deckKeys(game) ?? game.powerKeys ?? []), ['P', game.bane?.key && game.bane.key !== 'martins-kart' ? 'Pause, leave' : 'Pause']];
    const bow = Boolean(game.bow?.owned || chapter?.archery?.drawn);
    const loads = Boolean(shoots && !bow && game.blaster?.spare && game.blaster.root.visible);
    return [
      ...social, ['W A S D', 'Walk'], ['MOUSE', 'Look'], ...(game.typing.runs ? [] : [['W W', 'Run']]), game.slings?.held ? ['SPACE', 'Fly'] : game.slings?.offer ? ['SPACE', 'Grab'] : game.climbable ? ['SPACE', 'Jump, hold to climb'] : ['SPACE', 'Jump'], ['X', 'Turn'],
      ...(game.loose?.held ? [['CLICK', 'Throw spear']] : shoots || bow ? [['CLICK', bow ? 'Shoot, hold for more' : 'Shoot'], ...(loads ? [['R', 'Reload']] : []), ...(chapter?.archery?.drawn ? [] : [['E', chapter?.throws ? 'Hit, throw' : game.sword?.owned ? 'Cut, hold for heavy' : 'Hit']])] : [['CLICK', game.sword?.owned ? 'Cut, hold for heavy' : 'Hit, throw'], ...(game.sword?.owned ? [] : [['E', 'Hit']])]),
      ...(game.kite?.owned || chapter?.me?.shield ? [['Q', 'Shield']] : []),
      ...(deckKeys(game) ?? game.powerKeys ?? []),
      ...calls, ['P', game.bane?.key && game.bane.key !== 'martins-kart' ? 'Pause, leave' : 'Pause'],
    ];
  }

  draw() {
    const { game, root } = this;
    const film = game.quest?.finale;
    const skips = Boolean(film?.wantsOut) && film.skippable !== false; // en film du kan hoppe over
    const on = game.running && !game.inVR && !game.light && !game.starts?.open && !film?.titled && (skips || !(game.trip && !game.trip.free && !cockpitOf(game)));
    root.hidden = !on;
    if (!on) return;
    const list = skips ? [['ENTER', 'Hold to skip']] : this.hidden ? [['H', 'Keys']] : [...this.keys(), ['H', 'Hide keys']];
    const now = String(list) + named('E');
    if (now === this.drawn) return;
    this.drawn = now;
    root.replaceChildren(...list.map(([key, does]) => {
      const item = document.createElement('span');
      const name = document.createElement('b');
      name.textContent = named(key);
      item.append(name, does);
      return item;
    }));
  }
}
