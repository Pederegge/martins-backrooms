// Lyden av publikum i The Colosseum. Fire tepper glir over i hverandre etter hvor godt de liker deg, og svarene kommer fra begge sider av tribunen.
// Lydene er laget av ekte folkemengder, se publikum.py i prosjektmappen musikk/lydloft/colosseum.
import { load, play } from './lyd.js';

// Teppene: hvor varm stemningen er når de er alene om lyden, og hvor sterke de er da.
const BEDS = [['pub-murr', 0.12, 0.55], ['pub-varm', 0.48, 0.5], ['pub-vill', 0.8, 0.5]];
const STAMP = ['pub-stamp', 0.78, 0.45]; // de tramper og klapper når de er helt med
const [UP, DOWN, HUSH] = [0.9, 2.2, 0.12]; // sekunder teppet bruker på å stige, falle og bli stille
const LOUD = 0.34;      // så mye varmere høres de ut mens de jubler
const IDLE = 0.4;       // der ingen måler stemningen
// Svarene: utgaver, styrke, og hvor mye teppet viker imens.
const ANSWERS = {
  hei: ['pub-hei', 4, 0.6, 1], stor: ['pub-ooh', 4, 1.1, 0.7], gisp: ['pub-gisp', 3, 0.95, 0.6], falt: ['pub-gisp', 3, 0.95, 0.5],
  felt: ['pub-jubel', 4, 0.85, 1], tapt: ['pub-buu', 3, 0.85, 0.7], vunnet: ['pub-eksplo', 2, 0.95, 1],
};
const LAUGH = ['pub-latter', 3, 0.7, 1]; // når du dummer deg ut, men aldri ofte
const [LAUGHS, RARELY, LATER] = [0.4, 60, 900]; // hvor ofte, sekunder mellom hver gang, og millisekunder etter gispet
const takes = ([name, count]) => Array.from({ length: count }, (_, i) => (i ? `${name}-${i + 1}` : name));

export class Stands {
  // sides er stedene på benkene svarene kommer fra.
  constructor(sound, sides) {
    Object.assign(this, { sound, sides, warm: IDLE, last: {}, wait: 0, low: 0 });
    const { context } = sound;
    this.beds = [...BEDS, STAMP].map(([name]) => {
      const bed = { gain: new GainNode(context, { gain: 0 }), level: 0 };
      bed.gain.connect(sound.stands);
      load(context, name).then((buffer) => { if (!sound.stopped) play(context, buffer, name, bed.gain); }).catch(() => {});
      return bed;
    });
    sound.prepare(...[...Object.values(ANSWERS), LAUGH].flatMap(takes), 'pub-pust');
  }

  // fever er stemningen fra 0 til 1, loud er at de jubler, still at de holder pusten, og gone at de er borte.
  update(delta, { gone, still, loud, fever = IDLE }) {
    const goal = Math.min(1, fever + (loud ? LOUD : 0));
    this.warm += (goal - this.warm) * (1 - Math.exp(-delta / (goal > this.warm ? UP : DOWN)));
    this.low = Math.max(0, this.low - delta);
    if ((this.wait -= delta) > 0) return;
    this.wait = 0.1;
    const { warm } = this;
    const all = gone ? 0 : still ? 0.06 : this.low > 0 ? this.dip : 1;
    const at = BEDS.findIndex(([, heat]) => heat > warm);
    this.beds.forEach((bed, i) => {
      const own = i < BEDS.length ? BEDS[i] : STAMP;
      let much;
      if (i === BEDS.length) much = fever > STAMP[1] ? 1 : 0;
      else if (at === 0) much = i === 0 ? 1 : 0;
      else if (at < 0) much = i === BEDS.length - 1 ? 1 : 0;
      else { // mellom to tepper er de like sterke til sammen hele veien
        const t = (warm - BEDS[at - 1][1]) / (BEDS[at][1] - BEDS[at - 1][1]) * Math.PI / 2;
        much = i === at ? Math.sin(t) : i === at - 1 ? Math.cos(t) : 0;
      }
      const level = Math.round(100 * much * own[2] * all) / 100;
      if (level === bed.level) return;
      bed.gain.gain.setTargetAtTime(level, this.sound.context.currentTime, still || gone ? HUSH : i === BEDS.length ? 0.8 : 0.25);
      bed.level = level;
    });
  }

  // Hele tribunen trekker pusten rett før noe stort kommer.
  gasp() { this.sound.once('pub-pust'); }

  // På hver side roper hver sin gjeng, og den ene er litt sen.
  answer(what) {
    const { sound, sides, last } = this;
    const now = sound.context.currentTime;
    if (what === 'falt' && now - (this.laughed ?? -99) > RARELY && Math.random() < LAUGHS) { this.laughed = now; setTimeout(() => { if (!sound.stopped) this.answer('latter'); }, LATER); }
    const kind = ANSWERS[what] ?? LAUGH;
    const [, , level, dip] = kind;
    const free = takes(kind).filter((name) => name !== last[what] || kind[1] < 3);
    const first = Math.floor(Math.random() * free.length);
    const pair = [free[first], free[(first + 1) % free.length]];
    last[what] = pair[0];
    Object.assign(this, { low: dip < 1 ? 1 : 0, dip });
    const lead = Math.random() < 0.5 ? 0 : 1;
    sides.forEach((at, i) => {
      const say = () => { if (!sound.stopped) sound.from(pair[i], at, { level, rate: 0.95 + 0.1 * Math.random(), reach: 12, to: sound.stands }); };
      if (i === lead) say(); else setTimeout(say, 30 + 50 * Math.random());
    });
  }
}
