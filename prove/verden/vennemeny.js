// Siden PLAY WITH FRIENDS i startmenyen: tast koden til en venn og kom rett inn i lobbyen, eller åpne ditt eget rom og se koden. Den som er ny, kommer til jungelen i stedet.
// Rommet er det samme som på tavla i lobbyen (romtavle.js), og selve forbindelsen står i rom.js. Rommet følger med når menyen lukkes.
import { FULL_ROW, GAP, numberPad, PAD, ROW, TOP } from './menytavle.js';
import { NAMES } from './rom.js';
import { voiceRow } from './talevalg.js';
import { update } from './utgave.js';

const LONG = 6;                      // sifre i koden
const LINES = [352, 394, 436];       // navnene på vennene i rommet
const BELOW = 474;                   // knappene under dem
const [WHITE, GREY, GOLD, RED] = ['#ffffff', '#b9c4b6', '#ffd257', '#ff9a80'];

export class FriendsPage {
  // enter kalles når du er kommet inn i rommet til vennen, eller vil til lobbyen fra ditt eget.
  constructor(menu, room, enter) { Object.assign(this, { menu, room, enter, typed: '', sent: '', joining: false, seen: '' }); }

  // Det som står på knappen i den første menyen.
  get about() { return this.room.inside ? `Your code: ${this.room.code}` : 'Type a code or open a room'; }

  rows() {
    const { room, menu } = this;
    const back = { name: 'BACK', stay: true, run: () => menu.turn('root', 'friends') };
    const voice = (y) => voiceRow().map((it) => ({ ...it, box: FULL_ROW(y) }));
    if (room.state === 'ute') {
      const keys = numberPad(back, (digit) => this.type(digit), () => this.erase());
      const [left, , full] = FULL_ROW(0);
      const half = (full - GAP) / 2;
      return [
        room.old ? { name: 'UPDATE GAME', about: 'Get the new version', box: [left, TOP, half, ROW - GAP], stay: true, run: update } : { name: 'OPEN A ROOM', about: 'Get a code', box: [left, TOP, half, ROW - GAP], stay: true, run: () => this.open() },
        { name: 'NO CODE', about: 'Play in the jungle', box: [left + half + GAP, TOP, half, ROW - GAP], run: () => menu.jungle() }, ...keys,
        ...voice(PAD + 4 * ROW),
      ];
    }
    if (!room.inside || this.joining) return [{ name: 'STOP', stay: true, box: FULL_ROW(BELOW - 100), run: () => this.stop() }];
    return [
      { name: menu.meets, about: 'Meet your friends there', box: FULL_ROW(BELOW), run: this.enter },
      { name: 'LEAVE ROOM', about: 'Play on your own', box: FULL_ROW(BELOW + ROW), stay: true, run: () => this.stop() },
      ...voice(BELOW + 2 * ROW),
      { ...back, box: FULL_ROW(BELOW + (2 + voice(0).length) * ROW) },
    ];
  }

  open() {
    this.typed = this.sent = '';
    this.room.make();
  }

  stop() {
    this.joining = false;
    this.room.leave();
  }

  type(digit) {
    const { room } = this;
    room.problem = '';
    this.typed += digit;
    if (this.typed.length < LONG) return;
    this.sent = this.typed;
    this.typed = '';
    this.joining = true;
    room.join(this.sent);
  }

  erase() {
    this.room.problem = '';
    this.typed = this.typed.slice(0, -1);
  }

  // Tastaturet. Svarer ja når siden tok tasten.
  key(code) {
    const digit = /^(?:Digit|Numpad)(\d)$/.exec(code)?.[1];
    if (this.room.state !== 'ute') return Boolean(digit) || code === 'Backspace';
    if (digit) this.menu.press(digit);
    else if (code === 'Backspace') this.menu.press('<');
    else return false;
    return true;
  }

  // Hvert bilde mens menyen er oppe. Rommet svarer når det vil, og venner kommer og går.
  update() {
    const { room, menu } = this;
    if (this.joining && room.state === 'ute') this.joining = false; // det gikk ikke, og grunnen står i problem
    if (this.joining && room.inside) {
      this.joining = false;
      menu.leave();
      this.enter();
      return;
    }
    const now = `${room.state} ${room.stamp} ${room.problem}`;
    if (now === this.seen) return;
    this.seen = now;
    menu.refresh(room.state !== this.was);
    this.was = room.state;
  }

  // Det som ikke er knapper.
  paint(text) {
    const { room, typed } = this;
    if (room.state === 'ute') {
      const { problem } = room;
      text(problem || "Or type your friend's code", 384, 262, problem ? 38 : 32, problem ? RED : GREY);
      for (let i = 0; i < LONG; i++) text(typed[i] ?? '-', 384 + (i - (LONG - 1) / 2) * 76, 334, 72, typed[i] ? WHITE : '#6d7a6c');
      return;
    }
    if (!room.inside || this.joining) {
      text('Connecting', 384, 215, 56, WHITE);
      if (this.sent) text(this.sent.split('').join(' '), 384, 300, 56, GREY);
      return;
    }
    text(room.code.split('').join(' '), 384, 210, 104, WHITE);
    text('Tell the code only to your friends', 384, 294, 30, GREY);
    const here = [...room.people.keys()];
    if (!here.length) text('Waiting for your friends', 384, LINES[1], 36, GOLD);
    here.forEach((seat, i) => text(`${room.nameOf(seat)} is here!${room.talk && !room.people.get(seat).talk ? ' Voice is off' : ''}`, 384, LINES[i], 36, NAMES[seat].colour));
  }
}
