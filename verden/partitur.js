// Musikken. Den bytter stykke av seg selv, stiger når et monster er nær, og slår over i jakt når det har sett deg.
import { GRASS } from './bane.js';
import { forget, load, play } from './lyd.js';

// Soulmusikken lages i verktoy/musikk.py. Snike, natt, hav, romskip, spenning og jakt er like lange og går i samme takt over de samme akkordene.
// Det samme gjelder arena og kamp. Derfor kan de gli over i hverandre midt i en frase.
// Innimellom kommer et av de gamle, skumle stykkene, så det ikke er groove hele tiden.
const THEMES = {
  morke: ['soul-snike', 'uro', 'soul-snike', 'kor'],
  romskip: ['soul-romskip', 'soul-romskip', 'uro'],
  havet: ['soul-hav', 'soul-hav', 'uro'],
  bum: ['soul-natt', 'soul-natt', 'kor'],
  arena: ['soul-arena'],
};
// Stykkene som filmene og lobbyen ber om. 'uro' bak speilet og på benken er med vilje den gamle.
const ONLY = { lobby: 'soul-lobby', jungel: 'soul-jungel', skog: 'soul-ufo', romskip: 'soul-galakse', flukt: 'soul-flukt', hjem: 'soul-hjem' };
const SLOW = 0.62;      // så sakte går den glade sangen når sola er nede
const LOUD = { calm: 0.32, tense: 0.5, hunt: 0.62 };

export class Score {
  constructor(context, output, bane) {
    this.context = context;
    this.output = output;
    this.files = new Set();
    const { music } = bane.settings;
    // I rom fra rombyggeren spilles bare musikken som er valgt der. Kartene i spillet har flere stykker å bytte mellom.
    this.themes = bane.key && THEMES[music] ? THEMES[music] : music ? [music] : [];
    this.voices = new Map();
    this.turn = 0;
    this.wait = 30 + Math.random() * 20;
    this.hunting = 0;
    this.tension = 0;
    // Rom fra rombyggeren har de gamle stykkene til jakt og dag, så de låter som før.
    const soul = Boolean(bane.key && THEMES[music]);
    this.day = soul ? 'soul-dag' : 'sol';
    this.hunts = !soul ? ['jakt', 'jakt2'] : music === 'arena' ? ['soul-kamp'] : ['soul-jakt'];
    this.pulse = !soul ? 'puls' : music === 'arena' ? null : 'soul-spenning';
    this.known = new Set([...this.themes, ...this.hunts, this.day, this.pulse]);
    this.bright = this.themes.length > 0 && bane.floor.includes(GRASS);
    if (this.themes.length) this.voice(this.themes[0]);
    if (this.bright) this.voice(this.day);
    if (bane.things.some((t) => t.type === 'monster')) for (const name of [this.pulse, ...this.hunts]) if (name) this.fetch(name).catch(() => {});
  }

  fetch(name) {
    const file = name.startsWith('soul-') ? name : `musikk-${name}`;
    this.files.add(file);
    return load(this.context, file);
  }

  // Et stykke som spilles i sløyfe. Det startes første gang det trengs.
  voice(name) {
    let v = this.voices.get(name);
    if (!v) {
      v = { gain: this.context.createGain(), target: 0 };
      v.gain.gain.value = 0;
      v.gain.connect(this.output);
      this.voices.set(name, v);
      this.fetch(name).then((buffer) => {
        if (this.stopped) return;
        // Klokka er felles for soulstykkene på et kart. Filmene og lobbyen begynner fra starten.
        this.began ??= this.context.currentTime;
        const at = !name.startsWith('soul-') ? null : this.known.has(name) && name !== this.day ? this.context.currentTime - this.began : 0;
        v.source = play(this.context, buffer, name.startsWith('soul-') ? name : `musikk-${name}`, v.gain, at);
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
    this.tidy(delta);
    if (only) {
      only = ONLY[only] ?? only;
      for (const name of this.voices.keys()) if (name !== only) this.fade(name, 0, 2);
      this.fade(only, 0.6, 4);
      return false;
    }
    for (const name of this.voices.keys()) if (!this.known.has(name)) this.fade(name, 0, 3);
    // Den glade sangen går saktere og blir surere mens sola synker.
    if (this.bright) {
      this.fade(this.day, day > 0.05 ? 0.5 * Math.round(day * 5) / 5 : 0, 3);
      const rate = this.voices.get(this.day)?.source?.playbackRate;
      if (rate) rate.value = 1 - (1 - SLOW) * Math.min(1, low / 0.7) ** 2;
    }
    const dark = day > 0.5 ? 0 : 1;
    this.wait -= delta;
    if (this.wait <= 0) {
      this.wait = 35 + Math.random() * 30;
      this.turn++;
    }
    const began = hunted && this.hunting <= 0;
    if (began) this.chase = this.hunts[Math.floor(Math.random() * this.hunts.length)];
    this.hunting = hunted ? 3 : this.hunting - delta; // litt etterslep, så den ikke hakker av og på
    this.tension += (tension - this.tension) * Math.min(1, delta * 0.8);
    const chasing = this.hunting > 0;
    // Under jakten tar det nye stykket helt over, for to trommesett oppå hverandre blir rot.
    const calm = this.themes[this.turn % this.themes.length];
    for (const name of new Set(this.themes)) this.fade(name, name === calm && !(chasing && name.startsWith('soul-')) ? LOUD.calm * dark * (chasing ? 0.15 : 1) : 0, chasing ? 1 : 7);
    if (this.pulse) this.fade(this.pulse, chasing ? 0 : Math.round(this.tension * 5) / 5 * LOUD.tense * dark, 1.5);
    for (const name of this.hunts) this.fade(name, chasing && name === this.chase ? LOUD.hunt : 0, chasing ? 0.5 : 3);
    return began;
  }

  // Musikken til en film eller lobbyen er stor i minnet, så den slippes når den har vært stille en stund.
  tidy(delta) {
    for (const [name, v] of this.voices) {
      v.quiet = v.target ? 0 : (v.quiet ?? 0) + delta;
      if (this.known.has(name) || !name.startsWith('soul-') || v.quiet < 10 || !v.source) continue;
      v.source.stop();
      v.gain.disconnect();
      this.voices.delete(name);
      this.files.delete(name);
      forget(name);
    }
  }

  stop() {
    this.stopped = true;
    for (const v of this.voices.values()) {
      v.source?.stop();
      v.gain.disconnect();
    }
    // Det samme gjelder alt når kartet lukkes.
    for (const file of this.files) if (file.startsWith('soul-')) forget(file);
  }
}
