// Lærer deg armbåndet: hvor kortet skal, hvilken knapp som slår på evnen, og hvordan du bytter. Én ting om gangen, og bare til du har gjort det selv.
// Når du setter inn det andre kortet, sier den alltid hvordan du bytter, også om du har spilt før.
import { SKILLS } from '../monstre/evner.js';

const STORE = 'chimps.armbaand';   // det du har gjort før, på denne enheten
const SHOWN = 8;                   // sekunder knappen vises på hånden
const AGAIN = 60;                  // og så lenge til den vises igjen
const MOST = 2;                    // flere ganger enn dette sier den det ikke på samme tur
const PAIR = 1.4;                  // sekunder etter det andre kortet før du får vite hvordan du bytter
const FIRST = { kort: 12, bruk: 0.6, bytt: 12 }; // sekunder før hvert råd kommer første gang

const known = () => { try { return new Set(JSON.parse(localStorage.getItem(STORE)) ?? []); } catch { return new Set(); } };

export class PowerHelp {
  constructor(game) { Object.assign(this, { game, done: known(), wait: { ...FIRST }, times: {}, left: 0, now: null, second: false }); }

  // Det andre kortet er satt inn. Nå har du to evner å bytte mellom.
  pair() {
    this.second = true;
    this.wait.bytt = PAIR;
    this.times.bytt = 0;
    this.left = Math.min(this.left, 0.3);
  }

  // Du gjorde det selv: kort, bruk eller bytt.
  did(what) {
    if (this.now === what) this.left = Math.min(this.left, 0.3);
    if (what === 'bytt') this.second = false;
    if (this.done.has(what)) return;
    this.done.add(what);
    try { localStorage.setItem(STORE, JSON.stringify([...this.done])); } catch { /* da kommer rådet igjen neste gang */ }
  }

  // Det du trenger å vite akkurat nå, eller null.
  lacks(hunted) {
    const { game: { skills, bracelet, inVR }, done } = this;
    if (inVR && bracelet.waiting.length) return 'kort';
    const { chosen } = skills;
    if (!inVR) return chosen && skills.ready(chosen) && !done.has('bruk') ? 'bruk' : null; // på skjerm er det den siste du fant som gjelder
    if (this.second && !hunted) return 'bytt';
    if (chosen && skills.ready(chosen) && !done.has('bruk')) return 'bruk';
    const many = [...skills.owned.keys()].filter((id) => !SKILLS[id].passive).length;
    return many > 1 && !hunted && done.has('bruk') && !done.has('bytt') ? 'bytt' : null;
  }

  // on er sant når du styrer selv. hunted er når noe er etter deg, og da er det nettopp nå du trenger evnen.
  update(delta, on, hunted) {
    const { game } = this;
    const need = on && !game.quest?.lobby?.hatch.inside ? this.lacks(hunted) : null; // på soldekket går knappen til stolene
    game.bracelet.calls = need === 'kort' || (game.note.visible && /bracelet/.test(game.mate.saying)); // ringen på armen lyser så lenge du har et kort i hånden, og når Mango snakker om den
    if (need) this.wait[need] -= delta;
    if (this.left > 0) {
      this.left -= delta;
      if (!on || need !== this.now) this.left = 0;
      else if (need === 'bruk') game.keyshow.need('a', 'R');
      else if (need === 'bytt') game.keyshow.need('x', 'L');
      return;
    }
    if (!need) return;
    if (hunted && !this.chased && need === 'bruk') this.wait.bruk = Math.min(this.wait.bruk, 0.4); // nå hjelper den
    this.chased = hunted;
    if (this.wait[need] > 0 || (this.times[need] ?? 0) >= MOST || game.keyshow.showing || (game.note.visible && !hunted)) return;
    this.times[need] = (this.times[need] ?? 0) + 1;
    this.wait[need] = SHOWN + AGAIN;
    this.now = need;
    this.left = SHOWN;
    game.say(this.words(need, hunted), 5);
  }

  words(need, hunted) {
    const { inVR, skills: { chosen } } = this.game;
    if (need === 'kort') return 'Hold the card against\nyour right arm!';
    if (need === 'bytt') return this.second ? `Two powers! Press ${inVR ? 'X' : 'G'}\nto switch.` : `Press ${inVR ? 'X' : 'G'} to pick\nanother power.`;
    const { name } = SKILLS[chosen];
    return hunted ? `Now! Press ${inVR ? 'A' : 'F'}:\n${name}!` : `Press ${inVR ? 'A' : 'F'} to use\n${name}!`;
  }
}
