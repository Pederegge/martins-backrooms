// Håndkontroll på datamaskin (Xbox, PlayStation og de fleste andre). Knappene sender de samme trykkene som tastaturet og musa,
// så alt som virker med taster, virker her også. Pinnene er myke: litt utslag går sakte.
// Navnene på knappene i spillet følger det du brukte sist, se named().
import { setting } from './innstillinger.js';

const DEAD = 0.16;          // små bevegelser på pinnen teller ikke
const TURN = 3.1;           // radianer i sekundet med pinnen helt ut
const NOD = 1.9;
const FAR = 0.55;           // så langt må pinnen for å telle som en tast
const AGAIN = [420, 140];   // ms før valget i menyen går videre av seg selv, og mellom hvert hopp etterpå
const TRIGGER = 0.35;

// Knappenummeret i nettleseren, og tastene den gir. mus er museknappen.
const KEYS = {
  0: ['Space', 'Enter'],    // A
  1: ['KeyC'],              // B
  2: ['KeyR'],              // X
  3: ['KeyF'],              // Y
  4: ['KeyG'],              // LB
  5: ['KeyE'],              // RB
  6: ['KeyQ'],              // LT
  9: ['KeyP'],              // meny
  8: ['KeyH', 'KeyN'],      // vis. Spør Mango om du vil ha hjelp, er den svaret
  10: ['ShiftLeft'],        // venstre pinne inn
  11: ['KeyX'],             // høyre pinne inn: snu
  12: ['KeyV'],             // opp
  13: ['KeyZ'],             // ned
  14: ['KeyB'],             // venstre
  15: ['KeyT'],             // høyre
};
const FIRE = 7;             // RT
const MENU = { 0: 'Enter', 1: 'Escape', 9: 'KeyP', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
const BUILDS = { 5: (hut) => hut.nextTab(), 12: (hut) => hut.row(-1), 13: (hut) => hut.row(1), 14: (hut) => hut.step(-1), 15: (hut) => hut.step(1) }; // mens du bygger i jungelen
const PICKS = { 0: 'Enter', 1: 'KeyC', 4: 'KeyG', 9: 'KeyP', 12: 'PadUp', 13: 'PadDown', 14: 'PadLeft', 15: 'PadRight' };

// Det tastene heter på kontrolleren, til linja nederst, arket i pausen og det Mango sier.
const NAMES = {
  'W A S D': 'LEFT STICK', ARROWS: 'RIGHT STICK', MOUSE: 'RIGHT STICK', SCROLL: 'D-PAD', 'W W': 'PUSH LEFT STICK', SPACE: 'A', ENTER: 'A', CLICK: 'RT', E: 'RB', Q: 'LT', F: 'Y', G: 'LB', R: 'X', C: 'B', B: 'D-PAD LEFT', X: 'PUSH RIGHT STICK', V: 'D-PAD UP', Z: 'D-PAD DOWN', T: 'D-PAD RIGHT', P: 'MENU', H: 'VIEW', N: 'VIEW',
};
const SAID = [[/\bWASD\b|W A S D/g, 'Left stick'], [/\b(hold|press) click\b/gi, 'Hold RT'], [/\bclick\b(?= (?:to|bamboo|a))/gi, 'RT'], [/\bSPACE\b|\bSpace\b/g, 'A'], [/\bENTER\b|\bEnter\b/g, 'A'], [/\bScroll\b/g, 'D-pad'], [/\bClick(?=:)/g, 'RT'], [/(?<=\. )R(?=:)/g, 'X']];
const LETTERS = /(^|\n|\b(?:Press|Hold|PRESS|press|hold) )([EQFGRCBTPXVZN])(?=$|\n|:|!|\.| (?:to|for|and|by|until|jumps|at)\b)/g;

let latest = null; // kontrolleren som er i bruk, om det er en

// Navnet på en tast slik du trykker den nå.
export const named = (key) => (latest?.active ? NAMES[key] ?? key : key);

// En setning med taster i, slik du trykker dem nå.
export function worded(text) {
  if (!latest?.active || typeof text !== 'string') return text;
  let out = text;
  for (const [from, to] of SAID) out = out.replace(from, to);
  return out.replace(LETTERS, (all, before, key) => before + (NAMES[key] ?? key));
}

const curve = (v) => { const far = Math.min(1, Math.max(0, (Math.abs(v) - DEAD) / (1 - DEAD))); return Math.sign(v) * far ** 1.7; };

export class Pad {
  constructor(game) {
    Object.assign(this, { game, active: false, menus: false, was: [], sticks: new Set(), turn: 0, nod: 0, x: 0, y: 0, next: 0, since: 0 });
    latest = this;
    const typed = (e) => { if (e.isTrusted) this.use(false); };
    addEventListener('keydown', typed);
    addEventListener('mousedown', typed);
  }

  // Bytter du mellom kontroller og tastatur, bytter navnene på skjermen også.
  use(on) {
    if (this.active === on) return;
    this.active = on;
    if (!on) this.rest();
    document.body.classList.toggle('pad', on);
    this.game.reword?.();
  }

  get pad() { return [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected && p.mapping === 'standard') ?? null; }

  key(type, code) { dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true })); }
  mouse(type) { this.game.renderer.domElement.dispatchEvent(new MouseEvent(type, { button: 0, bubbles: true, cancelable: true })); }

  // Slipper alt som er nede.
  rest() {
    for (const codes of Object.values(this.down ?? {})) for (const c of codes) this.key('keyup', c);
    for (const c of this.sticks) this.key('keyup', c);
    if (this.fires) this.mouse('mouseup');
    this.down = {};
    this.sticks.clear();
    Object.assign(this, { fires: false, turn: 0, nod: 0, x: 0, y: 0, was: [] });
  }

  // Kalles i hvert bilde på skjerm, før spillet leser tastene.
  update() {
    const { game, pad } = this;
    if (!pad || game.inVR) { if (this.active) this.use(false); return; }
    const now = pad.buttons.map((b, i) => b.pressed || (i === 6 || i === FIRE ? b.value > TRIGGER : false));
    const [lx, ly, rx, ry] = [0, 1, 2, 3].map((i) => curve(pad.axes[i] ?? 0));
    if (now.some((b, i) => b && !this.was[i]) || Math.hypot(lx, ly) > 0.2 || Math.hypot(rx, ry) > 0.2) this.use(true);
    if (!this.active) { this.was = now; return; }
    const menu = game.starts ?? (game.light ? game.menu : null);
    if (Boolean(menu) !== this.menus) { this.menus = Boolean(menu); this.rest(); this.was = now; return; } // det som er nede når menyen kommer, teller ikke
    if (menu) this.choose(now, pad); else this.play(now, lx, ly, rx, ry);
    this.was = now;
  }

  play(now, lx, ly, rx, ry) {
    this.down ??= {};
    if (this.game.quest?.chapter?.box?.open) { this.picks(now); return; }
    const { chapter } = this.game.quest ?? {};
    const builds = chapter?.building && chapter.hut;
    for (const [i, codes] of Object.entries(KEYS)) {
      if (builds && BUILDS[i]) { if (now[i] && !this.was[i]) BUILDS[i](builds); continue; }
      if (now[i] && !this.was[i]) { this.down[i] = codes; for (const c of codes) this.key('keydown', c); }
      if (!now[i] && this.down[i]) { delete this.down[i]; for (const c of codes) this.key('keyup', c); }
    }
    if (now[FIRE] && !this.was[FIRE]) { this.fires = true; this.mouse('mousedown'); }
    if (!now[FIRE] && this.fires) { this.fires = false; this.mouse('mouseup'); this.mouse('click'); }
    // Det som bare forstår taster, som cockpiten og sofaen, får dem.
    for (const [c, on] of [['KeyW', ly < -FAR], ['KeyS', ly > FAR], ['KeyA', lx < -FAR], ['KeyD', lx > FAR]]) {
      if (on === this.sticks.has(c)) continue;
      if (on) this.sticks.add(c); else this.sticks.delete(c);
      this.key(on ? 'keydown' : 'keyup', c);
    }
    Object.assign(this, { x: lx, y: ly, turn: -rx * TURN * setting('look'), nod: -ry * NOD * setting('look') * setting('invert') });
  }

  // Lekekassen i Sandbox: styrekrysset flytter, A velger og B lukker. Høyre pinne peker som ellers.
  picks(now) {
    for (const [i, code] of Object.entries(PICKS)) if (now[i] && !this.was[i]) { this.key('keydown', code); this.key('keyup', code); }
    if (now[FIRE] && !this.was[FIRE]) { this.key('keydown', 'Enter'); this.key('keyup', 'Enter'); }
    const [, , rx, ry] = this.pad.axes.map((v) => curve(v ?? 0));
    Object.assign(this, { x: 0, y: 0, turn: -rx * TURN * 0.5 * setting('look'), nod: -ry * NOD * 0.5 * setting('look') * setting('invert') });
  }

  choose(now, pad) {
    for (const [i, code] of Object.entries(MENU)) if (now[i] && !this.was[i]) { this.key('keydown', code); this.key('keyup', code); }
    const [x, y] = pad.axes;
    const way = Math.abs(y) > FAR ? (y < 0 ? 'ArrowUp' : 'ArrowDown') : Math.abs(x) > FAR ? (x < 0 ? 'ArrowLeft' : 'ArrowRight') : null;
    const time = performance.now();
    if (way && (way !== this.way || time > this.next)) {
      this.next = time + AGAIN[way === this.way ? 1 : 0];
      this.key('keydown', way);
      this.key('keyup', way);
    }
    this.way = way;
  }

  // Risting. strong er 0 til 1.
  shake(strong, milliseconds) {
    if (!this.active) return;
    this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: milliseconds, strongMagnitude: strong, weakMagnitude: 0.7 * strong })?.catch?.(() => {});
  }
}
