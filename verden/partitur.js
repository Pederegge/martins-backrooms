// Musikken. På kartene i spillet er den et hjerte som stiger med faren (puls.js), og lobbyen har sin egen utgave.
// Rom fra rombyggeren har musikken som er valgt der, og den stiger når et monster er nær og slår over i jakt når det har sett deg.
import { GRASS } from './bane.js';
import { load, play } from './lyd.js';
import { Pulse, loadPulse } from './puls.js';
import { SeaSong, SONGS } from './havlaat.js';
import { RaceSong } from './loypelaat.js';
import { BuildSong } from './bygglaat.js';
import { later } from './senere.js';
import { THEMES } from './tema.js';
import { between } from './smaatt.js';

const HUNTS = ['jakt', 'jakt2'];
const SLOW = 0.62;      // så sakte går den glade sangen når sola er nede
const SHINING = [1.95, 1.85, 1.75, 1.4, 1.3]; // hvor høyt hjertet spiller på hvert trinn når det skinner
const UNDER = { jakt: 0.85, fare: 0.8, uro: 0.55 }; // resten av tiden ligger det under, eller er helt stille
const LOBBY = 1.9;
const TALLY = 0.6;      // under tellingen mellom to baner i historien, se regnskap.js
const FLIGHT = 1.35;    // og på flukten hjem
const ACTS = { laast: 'laast', inn: 'start', knapper: 'start', tunnel: 'ut', fly: 'fly', sikte: 'fly', hyper: 'hyper', hjem: 'jorda' }; // delene i flukt.js og scenene i puls.js
const PRESENCE = 5;     // så mange desibel løftes alt over bassen, for høyttalerne i brillene har lite bunn
const CHASE = [20, 45]; // så lenge skinner musikken når en jakt begynner, og så lenge er det til den kan gjøre det igjen
const VISIT = [30, 40, 75]; // et besøk av fela og hjertet når alt er stille: lengde, og korteste og lengste vei til neste
const RUSH = 60;        // så mange sekunder er igjen på klokka når musikken går for fullt
const STANDS = { 'martins-kart': 'labyrint', krone: 'tretopp', kopiene: 'tenke', kjokken: 'tretopp', takene: 'tretopp', maane: 'tretopp' }; // kart med et tema som heter noe annet
const UNSEEN = 0.6;     // så langt opp går faren før noe har sett deg. Selve jakten kommer først da.
const NEVER = { romskip: 0.6, havet: 0 };  // så høyt ligger historien når ingenting skjer. Andre steder er det FLOOR, for stillhet høres ut som en feil
const FLOOR = 0.5;
const THIN = 0.5;       // så mye er igjen av et tema når det hviler
const LOUD = { calm: 0.32, tense: 0.5, hunt: 0.62 };
const SPENT = 25; // sekunder musikken holder full fart etter at tiden er ute

function silence(heart) {
  heart.pulse?.stop();
  heart.gain.disconnect();
}

export class Score {
  constructor(context, output, bane, carried = null) {
    this.context = context;
    this.output = output;
    const { music } = bane.settings;
    this.pulsing = Boolean(bane.key);
    this.key = bane.key;
    this.silent = Boolean(bane.sea); // under vann slår ikke hjertet før noe jager deg. Der er det havlaat.js som spiller
    const song = this.silent ? SONGS.havet : bane.key === 'jungel' ? SONGS.skogen : SONGS[bane.key]; // flere baner har også en hel låt
    this.sea = song && this.pulsing ? new SeaSong(context, output, song) : null;
    this.themes = !this.pulsing && music ? [music] : [];
    this.hearts = new Map();
    this.shining = 0;     // hvor mye resten av lyden skal vike, fra 0 til 1
    this.moment = null;   // høydepunktet som er i gang: { kind, left }
    this.since = Infinity; // sekunder siden musikken sist skinte i en jakt
    this.visit = 15 + Math.random() * 15;
    this.nerve = 0;
    this.voices = new Map();
    this.turn = 0;
    this.wait = 30 + Math.random() * 20;
    this.hunting = 0;
    this.tension = 0;
    this.bright = Boolean(music) && bane.floor.includes(GRASS);
    if (this.themes.length) this.voice(this.themes[0]);
    if (this.bright) this.voice('sol');
    const own = bane.key === 'arena' ? 'gladiator' : bane.key; // det er den samme arenaen
    this.main = STANDS[own] ?? (THEMES[own] && own !== 'ettliv' ? own : 'spill'); // modusene har hvert sitt tema, se tema.js
    this.home = this.main;
    this.span = 0; // sekunder igjen av det temaet holder på med: spille, eller hvile
    if (carried) { // det spiller videre der det var. Har banen et annet tema, toner det gamle ut under det nye
      carried.heart.out.connect(output);
      this.hearts.set(carried.song, carried.heart);
    }
    if (this.pulsing) later(() => { if (!this.stopped) this.heart(this.main); });
    if (bane.key === 'romskip') this.heart('flukt'); // klar til du har funnet romjageren
    else if (bane.things.some((t) => t.type === 'monster')) for (const name of ['puls', ...HUNTS]) later(() => { load(context, `musikk-${name}`).catch(() => {}); });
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
      h = { gain: this.context.createGain(), target: 0, rest: 9 };
      h.gain.gain.value = 0;
      h.out = new BiquadFilterNode(this.context, { type: 'highshelf', frequency: 250, gain: PRESENCE });
      h.gain.connect(h.out).connect(this.output);
      this.hearts.set(song, h);
      loadPulse(song).then((buffers) => {
        if (!this.stopped) h.pulse = new Pulse(this.context, buffers, h.gain, song);
      }).catch((error) => console.error(error));
    }
    return h;
  }

  // Lar ett av hjertene slå, eller ingen. De andre tones ut og hviler når de ikke høres lenger.
  beat(delta, song, danger = 0, { rush = null, clock = true, act = null, level: loud = 1, heat = 0 } = {}) {
    if (song) this.heart(song);
    for (const [name, h] of this.hearts) {
      const level = name === song ? loud : 0;
      if (h.target !== level) {
        h.target = level;
        h.gain.gain.setTargetAtTime(level, this.context.currentTime, level > 0.8 && !THEMES[name]?.mild ? 0.15 : THEMES[song]?.cuts ? 0.3 : 1.2);
      }
      if (level && h.rest > 4 && h.pulse) h.pulse.calm(Math.floor(Math.random() * 4)); // den har hvilt og begynner rolig et annet sted
      h.rest = level ? 0 : h.rest + delta;
      if (!h.pulse || h.rest > 4) continue;
      h.pulse.target = level ? danger : 0;
      h.pulse.rush = level ? rush : null;
      h.pulse.clock = clock;
      if (name === song) h.pulse.heat = heat;
      h.pulse.war = this.war;
      if (act && name === song) h.pulse.act = act;
      h.pulse.plan(this.context.currentTime + 0.25);
    }
  }

  // Et merke i temaet som spiller nå, se marks i tema.js.
  mark(name, late = 0) { this.hearts.get(this.main)?.pulse?.mark(name, late); }

  // Et høydepunkt. 'rolig' er fela og hjertet alene, 'jakt' er jakten og 'stor' er det største vi har. Et mindre avbryter aldri et større.
  shine(kind, seconds) {
    if (!this.pulsing) return;
    const size = ['rolig', 'jakt', 'stor'];
    if (this.moment && size.indexOf(kind) < size.indexOf(this.moment.kind)) return;
    if (kind === 'rolig' && this.main !== 'spill') return; // temaene har sine egne pauser
    if (kind === 'rolig' && this.hearts.get('spill')?.rest < 4) this.hearts.get('spill').pulse?.calm();
    this.moment = { kind, left: seconds };
  }

  // Et tema i ro: det spiller en stund og ligger tynnere en stund. Bare temaer med hush blir helt stille imellom. Er noe nær, spiller det hele tiden.
  under(delta, { calm, plays = [55, 100], rests = [10, 20], hush = false }) {
    if (this.nerve > 0.5) { this.span = Math.max(this.span, 6); this.resting = false; return Math.max(calm, UNDER.fare); }
    if ((this.span -= delta) <= 0) {
      this.resting = this.resting === false;
      this.span = between(...(this.resting ? rests : plays));
    }
    return this.resting ? (hush ? 0 : calm * THIN) : calm;
  }

  fade(name, level, seconds) {
    if (!level && !this.voices.has(name)) return;
    const v = this.voice(name);
    if (Math.abs(v.target - level) < 0.01) return;
    v.target = level;
    v.gain.gain.setTargetAtTime(level, this.context.currentTime, seconds / 3);
  }

  // tension er fra 0 til 1. hunted er sann når et monster jager deg. act er delen av flukten du er i. left er sekunder igjen på klokka i banen, eller null. watched er sann når noe er ute etter deg uten at du merker det ennå. stage er delen av runden i Build to survive, se bygglaat.js. race er løpet du er i, se loypelaat.js, og near når du står på plassen der det begynner. turns er sann når scenen snur, så høydepunktet som er i gang, må vike for temaet dens. song er navnet på låta stedet ber om, se havlaat.js. Svarer ja i det øyeblikket jakten begynner.
  // war er trommelaget i The Colosseum, fra 1 til 3 eller 'siste', se war i tema.js.
  update(delta, { tension = 0, hunted = false, only = null, act = null, day = 0, low = 1, left = null, heat = 0, war = 0, theme = null, quiet = 1, watched = false, race = null, turns = false, song = null, stage = null } = {}) {
    this.war = war;
    if (stage && !this.build) this.build = new BuildSong(this.context, this.output);
    this.build?.update(stage);
    if (song && this.pulsing) { if (this.sea) this.sea.pick(SONGS[song]); else this.sea = new SeaSong(this.context, this.output, SONGS[song]); }
    this.sea?.update(delta, (song || !(this.sea.song.asked || theme)) && !watched && !hunted && tension < this.sea.song.calm && !only && !act && !this.moment && this.hunting <= 0 && (left === null || left > RUSH + 5 || this.silent));
    if (race && !this.race) this.race = new RaceSong(this.context, this.output); // hentes når du nærmer deg gongene
    this.race?.update(race?.near ? null : race);
    if (this.race?.playing || (stage && !this.build.failed)) {
      for (const name of this.voices.keys()) this.fade(name, 0, 0.6);
      this.moment = null;
      this.shining = stage ? 0.3 : 0.6; // i Build skal du høre monstrene og tårnene
      this.beat(delta, null);
      return false;
    }
    if (turns) this.moment = null;
    const wanted = theme ?? this.home; // en scene kan be om et annet tema en stund
    if (this.pulsing && wanted !== this.main) { this.main = wanted; this.heart(wanted); this.span = 0; this.resting = true; }
    const { main } = this;
    const storied = ['spill', 'ettliv'].includes(main) || THEMES[main]?.story; // disse har jakten og det siste minuttet fra historien
    // Det siste minuttet går foran alt annet, til banen er klart eller du mister et liv. Er tiden ute, står left på 0.
    // Da tikker klokka ikke lenger, og etter en stund er det bare uro igjen, til noe jager deg.
    this.spent = left === 0 ? (this.spent ?? 0) + delta : 0;
    if (this.spent > SPENT) tension = Math.max(tension, 0.6);
    else if (this.pulsing && left !== null && left <= RUSH && (!this.silent || hunted || this.hunting > 0)) { // i havet kommer spenningen først når noe jager deg
      for (const name of this.voices.keys()) this.fade(name, 0, 1);
      this.moment = null;
      this.shining = 1;
      this.beat(delta, storied ? main : 'spill', 1, { rush: RUSH - left, clock: left > 0, level: SHINING[4] });
      return false;
    }
    if (this.pulsing && ACTS[act]) { // flukten hjem har sin egen musikk hele veien, fra du løper mot romjageren
      for (const name of this.voices.keys()) this.fade(name, 0, 1);
      this.moment = null;
      this.hunting = 0;
      this.shining = act === 'inn' || act === 'knapper' ? 0.7 : 1;
      this.beat(delta, 'flukt', 0, { act: ACTS[act], level: FLIGHT });
      return false;
    }
    if (this.moment && (this.moment.left -= delta) <= 0) {
      this.moment = null;
      this.visit = between(VISIT[1], VISIT[2]);
    }
    if (this.moment?.kind === 'stor') { // også midt i en film
      for (const name of this.voices.keys()) this.fade(name, 0, 0.6);
      this.shining = 1;
      this.since = 0;
      // Et tema tar i med alt det har. Historien låner musikken fra det siste minuttet.
      this.beat(delta, main, 1, storied ? { rush: 24, clock: false, level: SHINING[4] } : { heat: 1, level: SHINING[3] * (THEMES[main]?.war?.shines ?? 1) });
      return false;
    }
    if (only) {
      this.hunting = 0;
      const lobby = only === 'lobby' && this.pulsing;
      this.moment = null;
      this.shining = lobby ? 0.85 : only === 'hjem' ? 0.7 : 0;
      const tally = only === 'regnskap' && this.pulsing;
      this.beat(delta, lobby ? 'lobby' : tally ? main : null, 0, { level: tally ? TALLY : LOBBY * quiet });
      for (const name of this.voices.keys()) if (name !== only) this.fade(name, 0, 2);
      if (!lobby && !tally && only !== 'stille') this.fade(only, only === 'hjem' ? 0.9 : 0.6, only === 'hjem' ? 1.5 : 4);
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
      this.nerve += (tension - this.nerve) * Math.min(1, delta);
      this.since += delta;
      if (chasing && this.since > CHASE[1]) this.shine('jakt', CHASE[0]);
      const theme = THEMES[main];
      const floor = NEVER[this.key] ?? FLOOR;
      const low = chasing ? UNDER.jakt : this.sea?.playing || (main === this.home && this.sea?.song.alone && tension < this.sea.song.calm) ? 0 : theme ? this.under(delta, theme) * (theme.swells ? 0.4 + 0.06 * Math.round(10 * Math.min(1, heat)) : 1) : this.silent || !dark ? 0 : this.nerve > 0.5 ? UNDER.fare : this.nerve > 0.34 ? Math.max(UNDER.uro, floor) : floor;
      if (!theme && !this.sea && !this.moment && !low && dark && (this.visit -= delta) <= 0) this.shine('rolig', VISIT[0]);
      const kind = this.moment?.kind;
      if (kind === 'jakt') this.since = 0;
      const pulse = this.hearts.get(main)?.pulse;
      this.shining = kind ? 1 : this.sea?.playing ? 0.45 : 0;
      const danger = kind === 'jakt' || chasing ? 1 : kind ? 0 : theme?.leaps ? UNSEEN * heat : Math.min(tension, UNSEEN);
      this.beat(delta, kind || low ? main : null, danger, { heat, level: (kind ? SHINING[pulse?.step ?? 0] * (theme?.war?.shines ?? 1) : low * (chasing ? theme?.war?.under ?? 1 : 1)) }); // i The Colosseum skal du høre fienden og publikum over musikken
      return began && !pulse; // hjertet har sitt eget slag når jakten begynner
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

  // Tar ut hjertet som slår nå, så neste bane kan ha det videre.
  release() {
    const heart = this.hearts.get(this.main);
    if (!heart?.pulse) return null;
    this.hearts.delete(this.main);
    heart.out.disconnect();
    return { song: this.main, heart };
  }

  stop() {
    this.stopped = true;
    this.sea?.stop();
    this.race?.stop();
    this.build?.stop();
    for (const h of this.hearts.values()) silence(h);
    for (const v of this.voices.values()) {
      v.source?.stop();
      v.gain.disconnect();
    }
  }
}
