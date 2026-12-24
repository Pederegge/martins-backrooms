// Musikken. På kartene i spillet er den et hjerte som stiger med faren (puls.js), og lobbyen har sin egen utgave.
// Rom fra rombyggeren har musikken som er valgt der, og den stiger når et monster er nær og slår over i jakt når det har sett deg.
import { GRASS } from './bane.js';
import { load, play } from './lyd.js';
import { Pulse, loadPulse } from './puls.js';

const HUNTS = ['jakt', 'jakt2'];
const SLOW = 0.62;      // så sakte går den glade sangen når sola er nede
const HEARTS = { spill: 0.75, lobby: 1 }; // hvor høyt hver utgave av hjertet spilles
const RUSH = 60;        // så mange sekunder er igjen på klokka når musikken går for fullt
const UNSEEN = 0.6;     // så langt opp går faren før noe har sett deg. Selve jakten kommer først da.
const LOUD = { calm: 0.32, tense: 0.5, hunt: 0.62 };

export class Score {
  constructor(context, output, bane) {
    this.context = context;
    this.output = output;
    const { music } = bane.settings;
    this.pulsing = Boolean(bane.key);
    this.silent = Boolean(bane.sea); // under vann er det stille til det siste minuttet
    this.themes = !this.pulsing && music ? [music] : [];
    this.hearts = new Map();
    this.voices = new Map();
    this.turn = 0;
    this.wait = 30 + Math.random() * 20;
    this.hunting = 0;
    this.tension = 0;
    this.bright = Boolean(music) && bane.floor.includes(GRASS);
    if (this.themes.length) this.voice(this.themes[0]);
    if (this.bright) this.voice('sol');
    if (this.pulsing) this.heart('spill');
    else if (bane.things.some((t) => t.type === 'monster')) for (const name of ['puls', ...HUNTS]) load(context, `musikk-${name}`).catch(() => {});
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

  // Hjertet i spillet eller i lobbyen. Det hentes første gang det trengs.
  heart(song) {
    let h = this.hearts.get(song);
    if (!h) {
      h = { gain: this.context.createGain(), target: 0, rest: 0 };
      h.gain.gain.value = 0;
      h.gain.connect(this.output);
      this.hearts.set(song, h);
      loadPulse(song).then((buffers) => {
        if (!this.stopped) h.pulse = new Pulse(this.context, buffers, h.gain, song);
      }).catch((error) => console.error(error));
    }
    return h;
  }

  // Lar ett av hjertene slå, eller ingen. De andre tones ut og hviler når de ikke høres lenger.
  beat(delta, song, danger = 0, rush = null) {
    if (song) this.heart(song);
    for (const [name, h] of this.hearts) {
      const level = name === song ? HEARTS[name] : 0;
      if (h.target !== level) {
        h.target = level;
        h.gain.gain.setTargetAtTime(level, this.context.currentTime, level ? 0.5 : 0.8);
      }
      if (level && h.rest > 4 && h.pulse) h.pulse.calm(); // den har hvilt og begynner rolig igjen
      h.rest = level ? 0 : h.rest + delta;
      if (!h.pulse || h.rest > 4) continue;
      h.pulse.target = level ? danger : 0;
      h.pulse.rush = level ? rush : null;
      h.pulse.plan(this.context.currentTime + 0.25);
    }
  }

  fade(name, level, seconds) {
    if (!level && !this.voices.has(name)) return;
    const v = this.voice(name);
    if (Math.abs(v.target - level) < 0.01) return;
    v.target = level;
    v.gain.gain.setTargetAtTime(level, this.context.currentTime, seconds / 3);
  }

  // tension er fra 0 til 1. hunted er sann når et monster jager deg. left er sekunder igjen på klokka i banen, eller null. Svarer ja i det øyeblikket jakten begynner.
  update(delta, { tension = 0, hunted = false, only = null, day = 0, low = 1, left = null } = {}) {
    // Det siste minuttet går foran alt annet, til banen er klart eller du mister et liv. Er tiden ute, står left på 0.
    if (this.pulsing && left !== null && left <= RUSH) {
      for (const name of this.voices.keys()) this.fade(name, 0, 1);
      this.beat(delta, 'spill', 1, RUSH - left);
      return false;
    }
    if (only) {
      this.hunting = 0;
      const lobby = only === 'lobby' && this.pulsing;
      this.beat(delta, lobby ? 'lobby' : null);
      for (const name of this.voices.keys()) if (name !== only) this.fade(name, 0, 2);
      if (!lobby) this.fade(only, 0.6, 4);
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
    if (this.pulsing) {
      const began = hunted && this.hunting <= 0;
      this.hunting = hunted ? 3 : this.hunting - delta;
      const chasing = this.hunting > 0;
      this.beat(delta, !this.silent && (dark || chasing) ? 'spill' : null, chasing ? 1 : Math.min(tension, UNSEEN));
      return began && !this.hearts.get('spill').pulse; // hjertet har sitt eget slag når jakten begynner
    }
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
    for (const h of this.hearts.values()) {
      h.pulse?.stop();
      h.gain.disconnect();
    }
    for (const v of this.voices.values()) {
      v.source?.stop();
      v.gain.disconnect();
    }
  }
}
