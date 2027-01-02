// Stemningen. Under alt annet ligger et teppe av lyd som hører til stedet, og innimellom skjer det noe langt borte.
import { GRASS, LOBBY, SAND, SHIP } from './bane.js';
import { load, play } from './lyd.js';
import { Jungle } from './jungellyd.js';
import { within as between } from './smaatt.js';

// level er hvor høyt teppet ligger, wait er sekunder mellom hendelsene, og far er tallene avstanden deres trekkes fra, i meter.
const PLACES = {
  bygg: { bed: 'atmos-bygg', level: 0.45, wait: [11, 26], far: [9, 17], events: ['tungeskritt', 'kjetting', 'skriklangt', 'metall', 'knirk', 'banking'] },
  skip: { bed: 'sted-skip', level: 0.5, wait: [13, 29], far: [8, 16], events: ['skip-luft', 'skip-skrog', 'skip-luft', 'hvisking', 'skip-luke', 'skip-skrog', 'kjetting'] },
  gang: { bed: 'sted-gang', level: 0.5, wait: [13, 30], far: [6, 15], events: ['gang-ror', 'gang-dor', 'gang-ror', 'tungeskritt', 'gang-drar', 'gang-ror', 'banking', 'skriklangt'] }, // Endless halls
  ute: { bed: 'atmos-ute', level: 0.42, wait: [10, 22], far: [12, 22], events: ['natt-ugle', 'skriklangt', 'natt-ugle', 'tungeskritt', 'natt-rev', 'natt-ugle', 'knirk', 'natt-ulv', 'hvisking'] },
  eng: { bed: 'sted-eng', level: 0.65, wait: [14, 30], far: [10, 20], events: ['eng-gynge', 'eng-gress', 'eng-dor', 'eng-gynge', 'eng-gress'], sunny: true }, // forstaden mens sola skinner
  celle: { bed: 'sted-celle', level: 0.55, wait: [14, 31], far: [8, 16], events: ['celle-pumpe', 'celle-glass', 'celle-gass', 'hvisking', 'celle-glass', 'celle-pumpe', 'celle-gass'] }, // hos kopiene
  hall: { bed: 'sted-hall', level: 0.5, wait: [18, 38], far: [10, 18], events: ['hall-port', 'hall-kasse', 'knirk', 'hall-kasse'] }, // Gun Ape inne
  hav: { bed: 'sted-dyp', level: 0.65, wait: [13, 30], far: [12, 24], events: ['dyp-vrak', 'hval', 'dyp-stor', 'dyp-vrak', 'dyp-stor'] },
  flate: { bed: 'sted-flate', level: 0.6, wait: [14, 30], far: [12, 22], events: ['flate-slag', 'flate-slag', 'hval'] },
  arena: { bed: 'atmos-vind', level: 0.55, wait: [16, 32], far: [14, 22], events: ['kjetting', 'skriklangt', 'tungeskritt'] },
  lobby: { bed: 'sted-lobby', level: 0.5, wait: [24, 55], far: [9, 14], events: ['lob-liv', 'lob-liv', 'knirk'] },
  natt: { bed: 'atmos-natt', level: 0.5, wait: [9, 19], far: [10, 18], events: ['knirk', 'tungeskritt'] },
  by: { bed: 'sted-by', level: 0.75, wait: [14, 31], far: [12, 26], events: ['by-vindu', 'by-stein', 'by-vindu', 'by-plate', 'knirk'] },
  tre: { bed: 'atmos-jungel', level: 1.0, wait: [9, 22], far: [16, 26], events: ['papegoye', 'knirk', 'vinger-2'] },
  dag: { bed: 'atmos-jungel', level: 1.0, wait: [9, 18], far: [14, 24], events: ['papegoye', 'vinger-2', 'papegoye'] }, // jungelen i filmene, før det mørkner
  jungelnatt: { bed: 'atmos-natt', level: 0.5, wait: [9, 20], far: [12, 22], events: ['vinger-2', 'knirk', 'blader', 'kokos'] },
  lek: { bed: 'atmos-lek', level: 1.1, wait: [14, 30], far: [10, 18], events: ['klossdyr'] },
  kjokken: { bed: 'atmos-lobby', level: 0.35, wait: [12, 26], far: [14, 26], events: ['drypp', 'knirk', 'drypp'] },
  tak: { bed: 'atmos-ute', level: 0.42, wait: [12, 26], far: [16, 28], events: ['vinger-2', 'metall', 'kraake'] },
  maane: { bed: 'atmos-skip', level: 0.3, wait: [18, 36], far: [16, 26], events: ['hval'] },
  smelte: { bed: 'atmos-smelte', level: 1.2, wait: [7, 15], far: [14, 26], events: ['lavasprut', 'ras', 'metall', 'kjetting', 'steinklakk'] },
  storm: { bed: 'atmos-storm', level: 0.6, wait: [6, 13], far: [20, 34], events: ['torden'] },
  oy: { bed: 'sted-oy', level: 0.6, wait: [15, 32], far: [10, 20], events: ['oy-palme', 'oy-taarn', 'oy-palme', 'knirk', 'hval'] },
};
const LOUD = { hval: 1.4, skriklangt: 0.9, tungeskritt: 1.5, kjetting: 0.9, metall: 0.8, knirk: 0.7, banking: 1, hvisking: 0.75, ras: 0.7, torden: 2.2, 'natt-ugle': 1.5, 'natt-rev': 1.1, 'natt-ulv': 1.3, 'skip-luft': 1.1, 'skip-skrog': 1.5, 'skip-luke': 1.6, 'gang-ror': 0.8, 'gang-dor': 1.4, 'gang-drar': 1.7, 'by-stein': 1.9, 'by-plate': 1.3, 'by-vindu': 1.2, 'dyp-vrak': 1.8, 'dyp-stor': 2, 'flate-slag': 1.2, 'oy-palme': 1.1, 'oy-taarn': 1.3, 'lob-liv': 0.9, 'eng-gynge': 1, 'eng-gress': 1, 'eng-dor': 1.1, 'celle-pumpe': 1.1, 'celle-glass': 1, 'celle-gass': 1, 'hall-port': 1.3, 'hall-kasse': 1 };

export class Atmosphere {
  constructor(sound) {
    this.sound = sound;
    this.beds = new Map();
    this.place = undefined; // filmene velger sted selv. null er helt stille
    this.now = null;
    this.wild = ['jungel', 'overlev'].includes(sound.bane.key) || Boolean(sound.bane.wilds) ? new Jungle(sound) : null;
    // I rom fra rombyggeren er det stille hvis Martin har skrudd av overraskelsene.
    this.on = Boolean(sound.bane.key || sound.bane.settings.surprises);
  }

  where(position) {
    const { bane } = this.sound;
    if (bane.key === 'uendelig') return 'gang';
    if (bane.air) return bane.air; // kartene som er laget i kode, sier selv hvor du er
    const floor = bane.floorAt(Math.floor(position.x / 2), Math.floor(position.z / 2));
    if (floor === LOBBY) return 'lobby';
    if (bane.sea) return position.y < -0.05 ? 'hav' : 'flate';
    if (floor === SAND) return 'arena';
    if (bane.key === 'bum' && this.sound.day > 0.4) return 'eng';
    if (bane.floor.includes(GRASS)) return 'ute';
    if (bane.key === 'kopiene') return 'celle';
    if (bane.key === 'duell') return 'hall';
    return floor === SHIP ? 'skip' : 'bygg';
  }

  bed(name) {
    let b = this.beds.get(name);
    if (!b) {
      const { context, master } = this.sound;
      b = { gain: context.createGain(), level: 0 };
      b.gain.gain.value = 0;
      b.gain.connect(master);
      this.beds.set(name, b);
      load(context, name).then((buffer) => { if (!this.stopped) b.source = play(context, buffer, name, b.gain); }).catch(() => {});
    }
    return b;
  }

  update(delta, position, day = 0) {
    if (!this.on) return;
    const name = this.place === undefined ? this.where(position) : this.place;
    const wild = this.wild && this.place === undefined;
    const p = wild ? null : PLACES[name];
    if (name !== this.now) {
      this.now = name;
      if (p) { this.bed(p.bed); this.wait = between(p.wait) * 0.6; }
    }
    for (const [file, b] of this.beds) {
      const level = file === p?.bed ? p.level * (1 - 0.35 * day) * (1 - 0.72 * this.sound.shining) : 0; // teppet viker for musikken
      if (Math.abs(level - b.level) < 0.02) continue;
      b.level = level;
      // Under og over vann skifter det med én gang. Ellers glir det over.
      b.gain.gain.setTargetAtTime(level, this.sound.context.currentTime, name === 'hav' || name === 'flate' ? 0.12 : 1.2);
    }
    if (wild) return this.wild.update(delta, position, name === 'jungelnatt' ? 1 : 0);
    if (!p) return;
    if (this.sound.shining > 0.7) return; // ingen ting langt borte mens musikken er helt framme
    if (day > 0.4 && !p.sunny) return; // i sola skjer det ikke noe skummelt
    if ((this.wait -= delta) > 0) return;
    this.wait = between(p.wait);
    const others = p.events.filter((e) => e !== this.last);
    const choices = others.length ? others : p.events;
    this.last = choices[Math.floor(Math.random() * choices.length)];
    const turn = Math.random() * Math.PI * 2;
    const far = between(p.far);
    this.sound.from(this.last, [position.x + Math.cos(turn) * far, position.y + (name === 'hav' ? -6 : 1), position.z + Math.sin(turn) * far], { level: LOUD[this.last] ?? 1, rate: 0.85 + Math.random() * 0.25, reach: 5 });
  }

  stop() {
    this.stopped = true;
    this.wild?.stop();
    for (const b of this.beds.values()) { b.source?.stop(); b.gain.disconnect(); }
  }
}
