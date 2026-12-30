// TV-sjefen: en som ikke har briller, er med fra en nettside på mobil eller datamaskin (mappen tv/) og styrer banen rundt deg.
// Den tar en plass i rommet med kode, men er ingen venn: den ses ikke, teller ikke som spiller og leder aldri. Rommet holder den for seg i room.tvs, se rom.js.
// Du må si ja først, og kan kaste den ut igjen, i pausemenyen. Den som sier ja, er verten: den holder styr på strømmen, sender kartet, og sier til resten av laget hva som skjer.
// Hva som går an, er forskjellig fra modus til modus. Endless halls står i tvganger.js.
import { number, short } from './fellesskap.js';
import { level } from './nivaa.js';
import { homeApe } from '../monstre/valgt.js';

// Av til den er prøvd hjemme. Åpne spillet med ?tv én gang, så husker det det. ?tv=0 slår den av igjen.
const LABEL = 'chimps.tv';
export const TV = (() => {
  const asked = new URLSearchParams(location.search).get('tv');
  try {
    if (asked !== null) localStorage.setItem(LABEL, asked === '0' ? '0' : '1');
    return localStorage.getItem(LABEL) === '1';
  } catch { return asked !== null && asked !== '0'; }
})();

const STUDIOS = { uendelig: () => import('./tvganger.js') }; // stedene der TV-sjefen kan styre noe
const EACH = 0.25;                 // sekunder mellom hver gang nettsiden får vite hvor alle er
const SLOW = 1;                    // og der det ikke er noe å styre
const EYES = 0.1;                  // og når den ser det du ser, får den vite hvor hodet, hendene og monstrene er så ofte
const FULL = 100;                  // så mye strøm er det plass til
const FIRST = 45;                  // og så mye er det når den kommer
const FILLS = { easy: 2.2, medium: 3.2, hard: 4.5, legend: 6 }; // strøm i sekundet. Med snillere nivå blir det lenger mellom hver gang
const PEACE = 300;                 // sekunder før noen kan spørre igjen etter at du kastet ut en

const none = () => ({ fart: 0, sans: 0 }); // hvor langt TV-sjefen har utviklet monstrene
const sideOf = (me) => (me?.s === 'med' ? 'med' : 'mot');

export class TvShow {
  constructor(together) {
    const { room, game } = together;
    Object.assign(this, { together, room, game, asks: new Map(), seat: null, host: null, studio: null, side: 'mot', tech: none(), power: FIRST, waits: {}, beat: 0, eyes: false, look: 0, sent: '', shut: 0 });
    room.on('tv', ({ seat, me }) => this.came(seat, sideOf(me)));
    room.on('tvborte', ({ seat }) => this.left(seat));
    room.on('borte', ({ seat }) => { if (seat === this.host) Object.assign(this, { host: null, seat: null }); });
    room.on('ut', () => this.clear());
    room.on('kom', () => { if (this.mine) this.tellTeam(); });
    room.hear('tv', (d, seat) => { if (d && typeof d === 'object') this.heard(d, seat); });
  }

  // Er det du som er verten?
  get mine() { return this.seat !== null && this.host === this.room.seat; }
  get waiting() { return TV && this.seat === null && this.asks.size > 0; }
  get on() { return this.seat !== null; }

  came(seat, side) {
    if (!TV || this.shut > 0) { this.room.tell('tv', { a: TV ? 'nei' : 'av' }, seat); return; }
    if (this.asks.has(seat) || this.on) { if (this.on && seat !== this.seat) this.room.tell('tv', { a: 'opptatt' }, seat); return; }
    this.asks.set(seat, side);
    const { game } = this;
    this.room.tell('tv', { a: 'vent' }, seat);
    game.sound?.once('ping');
    this.together.note(`${side === 'med' ? 'A HACKER wants to play\nWITH' : 'A TV PRODUCER wants to play\nAGAINST'} you!\n${game.inVR ? 'Press Y' : 'Press P'} to let them in.`);
    this.room.stamp++;
  }

  left(seat) {
    this.asks.delete(seat);
    if (seat !== this.seat) return;
    const { mine } = this;
    this.stop();
    if (mine) this.together.note('The TV boss left.');
  }

  clear() { this.asks.clear(); this.stop(); }

  stop() { this.studio?.dispose(); Object.assign(this, { seat: null, host: null, studio: null, eyes: false, sent: '' }); this.room.stamp++; }

  // --- Knappen i pausemenyen ---

  button() {
    if (this.waiting) return [{ name: 'LET THE TV BOSS IN', about: [...this.asks.values()][0] === 'med' ? 'They play WITH you' : 'They play AGAINST you', run: () => this.letIn() }];
    if (this.mine) return [{ name: 'KICK OUT THE TV BOSS', about: 'They cannot do anything after that', run: () => this.kick() }];
    return [];
  }

  letIn() {
    const [[seat, side] = []] = this.asks;
    if (seat === undefined) return;
    this.asks.delete(seat);
    Object.assign(this, { seat, side, tech: none(), host: this.room.seat, power: FIRST, waits: {}, sent: '', beat: 0 });
    this.room.tell('tv', { a: 'ja' }, seat);
    this.tellTeam();
    this.was = undefined;
    this.game.sound?.once('ping');
    this.game.say('You are on TV!', 3);
  }

  kick() {
    const { seat } = this;
    this.room.tell('tv', { a: 'nei' }, seat);
    this.shut = PEACE;
    this.stop();
    this.tellTeam();
  }

  // De andre på laget får vite hvem som er TV-sjef, så de ikke blir spurt de også.
  tellTeam() { for (const seat of this.room.people.keys()) this.room.tell('tv', { a: 'sjef', s: this.seat, u: this.tech }, seat); }

  // --- Meldingene ---

  heard(d, from) {
    const { room } = this;
    if (room.tvs.has(from)) {
      if (from !== this.seat || !this.mine) return;
      if (d.a === 'kart?') this.sent = '';
      if (d.a === 'se') this.eyes = d.on === true;
      if (d.a === 'gjor' && typeof d.k === 'string') this.wants(d);
      return;
    }
    if (d.a === 'sjef') {
      if (this.mine && Number.isInteger(d.s)) return; // du sa ja først
      if (Number.isInteger(d.s) && room.tvs.has(d.s)) { this.asks.clear(); Object.assign(this, { seat: d.s, host: from }); this.learn(d.u); room.stamp++; } else if (from === this.host) this.stop();
      return;
    }
    if (d.a === 'gjor' && from === this.host) this.studio?.does(String(d.k), d);
  }

  // TV-sjefen trykket på noe. Svaret er hva som ble gjort, eller hvorfor det ikke gikk.
  wants({ k, x, z, n }) {
    const { studio } = this;
    const act = studio && Object.hasOwn(studio.acts, k) ? studio.acts[k] : null;
    if (!act) return;
    const no = (why) => this.room.tell('tv', { a: 'nix', k, n: number(n, 0, 1e6), y: why }, this.seat);
    if (this.power < act.cost) { no('Not enough power'); return; }
    if (this.waits[k] > 0) { no('Wait a moment'); return; }
    const made = studio.plan(k, number(x, 0, 64), number(z, 0, 64));
    if (typeof made === 'string') { no(made); return; }
    this.power -= act.cost;
    this.waits[k] = act.wait;
    this.beat = 0;
    this.room.tell('tv', { a: 'gjor', k, ...made }); // til alle, også nettsiden, som ser at det gikk
    studio.does(k, made);
  }

  // Så langt er monstrene utviklet.
  learn(tech) { for (const k of Object.keys(this.tech)) this.tech[k] = Math.round(number(tech?.[k], 0, 2, this.tech[k])); }

  // Det nettsiden trenger for å tegne det du ser. Den tegner selv, så brillene får ikke noe mer å tegne. Se tvblikk.js.
  get sight() {
    const { game, studio, together } = this;
    const { chapter } = studio;
    const { h, l, r } = together.posture();
    return { g: studio.ground, h, l, r, m: chapter.net.twins.map((t) => t.row), d: chapter.dark ? 1 : 0, t: short(chapter.run.left), n: [chapter.run.time, chapter.run.cleared, chapter.run.fruit].map(short), i: game.quest.lives, b: chapter.pals.left.map((b) => [b.name, short(b.x), short(b.z)]), x: game.scare ? 1 : 0, y: homeApe(), v: level() };
  }

  // Noe gikk bra for apen, og da vil seerne ha mer.
  reward(much) { this.power = Math.min(FULL, this.power + much); }

  update(delta) {
    this.shut = Math.max(0, this.shut - delta);
    if (!this.on) return;
    const { game, room } = this;
    const { chapter } = game.quest ?? {};
    const key = game.bane?.key;
    if (this.studio && this.studio.chapter !== chapter) { this.studio.dispose(); this.studio = null; this.sent = ''; }
    if (!this.studio && chapter && Object.hasOwn(STUDIOS, key) && this.fetching !== chapter) {
      this.fetching = chapter;
      STUDIOS[key]().then(({ Studio }) => { if (this.on && game.quest?.chapter === chapter) { this.studio = new Studio(this, chapter); this.fetching = null; } }).catch((error) => console.error(error));
    }
    const { studio } = this;
    const still = Boolean(game.light) && !chapter?.net?.company; // alene stopper alt når du har pause
    if (!still) studio?.update(delta);
    if (!this.mine) return;
    if (!still && studio?.live) {
      this.power = Math.min(FULL, this.power + delta * FILLS[level()]);
      for (const k of Object.keys(this.waits)) this.waits[k] = Math.max(0, this.waits[k] - delta);
    }
    if (this.eyes && studio && (this.look -= delta) <= 0) { this.look = EYES; room.tell('tv', { a: 'syn', ...this.sight }, this.seat); }
    if ((this.beat -= delta) > 0) return;
    this.beat = studio ? EACH : SLOW;
    if (studio && this.sent !== studio.ground) { this.sent = studio.ground; room.tell('tv', { a: 'kart', ...studio.map }, this.seat); }
    room.tell('tv', { a: 'er', k: studio ? key : 'ute', w: Math.round(this.power), c: this.waits, z: game.light ? 1 : 0, ...studio?.state }, this.seat);
  }
}
