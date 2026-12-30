// Siden VOICE CHAT i startmenyen og pausemenyen: slå praten på eller av uten å gå ut av brillene.
// Over 13 gjør du det selv. For yngre må en voksen si ja. Familien svarer på et gangestykke her, og hos andre får forelderen en e-post fra forsiden, se tale-side.js.
import { bornIn, friendsOpen, mayMeet, mayTalk, parentSays, settled, switchOpen } from './alder.js';
import { byMail } from './forelder.js';
import { FULL_ROW, numberPad, PAD } from './menytavle.js';
import { strangersTalk } from './rom.js';
import { askMicrophone, voiceWorks } from './tale.js';

const RULES = ['Only friends in your room can hear you.', 'Voices are never recorded or saved.', 'You can mute anyone when you like.'];
const OPEN_RULES = ['Never tell your name, age or school.', 'In open places, apes near you can hear you.', 'We save a minute only if you are reported.', 'You can mute or block anyone.'];
const [WHITE, GREY, GOLD, RED] = ['#ffffff', '#b9c4b6', '#ffd257', '#ff9a80'];
const LINES = [170, 216, 262];
const CLOSE = [152, 194, 236, 278]; // når det er fire linjer
const YEAR = 4;                    // sifre i et årstall

export const voiceRow = (page = 'tale') => (voiceWorks() ? [{ name: 'VOICE CHAT', about: friendsOpen() ? 'On' : 'Off. Press to turn it on', page }] : []);

export class VoicePage {
  // back er siden du kommer tilbake til.
  constructor(menu, back) { Object.assign(this, { menu, back, typed: '', told: '', sum: null, busy: false }); }

  // Det siden spør om nå: året du er født, et gangestykke til en voksen, eller ingenting.
  get asks() { return !settled() ? 'aar' : !mayTalk() && !byMail ? 'sum' : ''; }

  rows() {
    const { menu } = this;
    const leave = { name: 'BACK', stay: true, run: () => { this.typed = this.told = ''; this.sum = null; menu.turn(this.back, 'tale'); } };
    if (this.asks) {
      if (this.asks === 'sum') this.sum ??= [6 + Math.floor(Math.random() * 4), 12 + Math.floor(Math.random() * 7)];
      return numberPad(leave, (digit) => this.type(digit), () => { this.typed = this.typed.slice(0, -1); this.told = ''; });
    }
    const action = this.busy || !mayTalk() ? [] : friendsOpen()
      ? [{ name: 'TURN OFF', about: 'Nobody can hear you', stay: true, box: FULL_ROW(PAD), run: () => switchOpen(false) }]
      : [{ name: 'TURN ON', about: 'Uses your microphone', stay: true, box: FULL_ROW(PAD), run: () => this.turnOn() }];
    return [...action, { ...leave, box: FULL_ROW(PAD + (action.length ? 100 : 0)) }];
  }

  type(digit) {
    this.told = '';
    this.typed += digit;
    if (this.asks === 'aar') {
      if (this.typed.length < YEAR) return;
      if (bornIn(Number(this.typed))) switchOpen(false); else this.told = 'Try again'; // den er av til du har lest reglene
      this.typed = '';
      return;
    }
    const right = String(this.sum[0] * this.sum[1]);
    if (this.typed === right) {
      this.typed = '';
      this.sum = null;
      parentSays('venner');
      this.turnOn();
    } else if (this.typed.length >= right.length) {
      this.typed = '';
      this.sum = null;
      this.told = 'Not quite. Ask a grown-up';
    }
  }

  // Praten slås på først når mikrofonen er i orden.
  async turnOn() {
    if (this.busy) return;
    this.busy = true;
    this.told = 'Say yes to the microphone';
    switchOpen(false);
    this.told = await askMicrophone();
    this.busy = false;
    if (!this.told) switchOpen(true);
    if (this.menu.open && this.menu.page === 'tale') this.menu.refresh(true);
  }

  // Tastaturet. Svarer ja når siden tok tasten.
  key(code) {
    const digit = /^(?:Digit|Numpad)(\d)$/.exec(code)?.[1];
    if (!this.asks) return false;
    if (digit) this.menu.press(digit);
    else if (code === 'Backspace') this.menu.press('<');
    else return false;
    return true;
  }

  paint(text) {
    const { typed, told } = this;
    const at = 384;
    if (this.asks) {
      const year = this.asks === 'aar';
      text(year ? 'What year were you born?' : 'Grown-ups: may this player talk', at, 170, 40, WHITE);
      text(year ? 'We do not save the year' : `with friends? Then type ${this.sum.join(' x ')}`, at, 216, year ? 30 : 40, year ? GREY : WHITE);
      if (told) text(told, at, 262, 34, RED);
      const long = year ? YEAR : String(this.sum[0] * this.sum[1]).length;
      for (let i = 0; i < long; i++) text(typed[i] ?? '-', at + (i - (long - 1) / 2) * 76, 334, 72, typed[i] ? WHITE : '#6d7a6c');
      return;
    }
    if (!mayTalk()) {
      ['A parent must say yes first.', 'Take a break, and press Voice chat', 'on the start page.'].forEach((line, i) => text(line, at, LINES[i], 38, WHITE));
      return;
    }
    const rules = strangersTalk() && mayMeet() ? OPEN_RULES : RULES;
    rules.forEach((line, i) => text(line, at, (rules.length > LINES.length ? CLOSE : LINES)[i], 34, WHITE));
    text(told || (friendsOpen() ? 'Voice chat is on' : 'Voice chat is off'), at, 330, 42, told && !this.busy ? RED : GOLD);
  }
}
