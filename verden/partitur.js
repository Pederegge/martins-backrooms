// Musikken. Den bytter stykke av seg selv, stiger når et monster er nær, og slår over i jakt når det har sett deg.
import { GRASS } from './bane.js';
import { load, play } from './lyd.js';

const THEMES = { morke: ['morke', 'kor', 'uro'], romskip: ['romskip', 'uro', 'kor'], havet: ['uro', 'kor', 'morke'], bum: ['bum', 'morke', 'kor'], arena: ['arena'] };
const HUNTS = ['jakt', 'jakt2'];
const SLOW = 0.62;      // så sakte går den glade sangen når sola er nede
const LOUD = { calm: 0.32, tense: 0.5, hunt: 0.62 };

export class Score {
  constructor(context, output, bane) {
    this.context = context;
    this.output = output;
    const { music } = bane.settings;
    // I rom fra rombyggeren spilles bare musikken som er valgt der. Kartene i spillet har flere stykker å bytte mellom.
    this.themes = bane.key && THEMES[music] ? THEMES[music] : music ? [music] : [];
    this.voices = new Map();
    this.turn = 0;
    this.wait = 30 + Math.random() * 20;
    this.hunting = 0;
    this.tension = 0;
    this.bright = this.themes.length > 0 && bane.floor.includes(GRASS);
    if (this.themes.length) this.voice(this.themes[0]);
    if (this.bright) this.voice('sol');
    if (bane.things.some((t) => t.type === 'monster')) for (const name of ['puls', ...HUNTS]) load(context, `musikk-${name}`).catch(() => {});
  }

  // Et stykke som spilles i sløyfe. Det startes første gang det trengs.
  voice(name) {
    let v = this.voices.get(name);
    if (!v) {
      v = { gain: this.context.createGain(), target: 0 };
      v.gain.gain.value = 0;
      v.gain.connect(this.output);
      this.voices.set(name, v);
      load(this.context, `musikk-${name}`).then((buffer) => {
        if (!this.stopped) v.source = play(this.context, buffer, `musikk-${name}`, v.gain);
      }).catch(() => {});
    }
    return v;
  }

  fade(name, level, seconds) {
    if (!level && !this.voices.has(name)) return;
    const v = this.voice(name);
    if (Math.abs(v.target - level) < 0.01) return;
    v.target = level;
    v.gain.gain.setTargetAtTime(level, this.context.currentTime, seconds / 3);
  }

  // tension er fra 0 til 1. hunted er sann når et monster jager deg. Svarer ja i det øyeblikket jakten begynner.
  update(delta, { tension = 0, hunted = false, only = null, day = 0, low = 1 } = {}) {
    if (only) {
      for (const name of this.voices.keys()) if (name !== only) this.fade(name, 0, 2);
      this.fade(only, 0.6, 4);
      return false;
    }
    for (const name of this.voices.keys()) if (![...this.themes, ...HUNTS, 'sol', 'puls'].includes(name)) this.fade(name, 0, 3);
    // Den glade sangen går saktere og blir surere mens sola synker.
    if (this.bright) {
      this.fade('sol', day > 0.05 ? 0.5 * Math.round(day * 5) / 5 : 0, 3);
      const rate = this.voices.get('sol')?.source?.playbackRate;
      if (rate) rate.value = 1 - (1 - SLOW) * Math.min(1, low / 0.7) ** 2;
    }
    const dark = day > 0.5 ? 0 : 1;
    this.wait -= delta;
    if (this.wait <= 0) {
      this.wait = 35 + Math.random() * 30;
      this.turn++;
    }
    const began = hunted && this.hunting <= 0;
    if (began) this.chase = HUNTS[Math.floor(Math.random() * HUNTS.length)];
    this.hunting = hunted ? 3 : this.hunting - delta; // litt etterslep, så den ikke hakker av og på
    this.tension += (tension - this.tension) * Math.min(1, delta * 0.8);
    const chasing = this.hunting > 0;
    this.themes.forEach((name, i) => this.fade(name, i === this.turn % this.themes.length ? LOUD.calm * dark * (chasing ? 0.15 : 1) : 0, chasing ? 1 : 7));
    this.fade('puls', chasing ? 0 : Math.round(this.tension * 5) / 5 * LOUD.tense, 1.5);
    for (const name of HUNTS) this.fade(name, chasing && name === this.chase ? LOUD.hunt : 0, chasing ? 0.5 : 3);
    return began;
  }

  stop() {
    this.stopped = true;
    for (const v of this.voices.values()) {
      v.source?.stop();
      v.gain.disconnect();
    }
  }
}
