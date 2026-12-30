// Teller hvordan spillet brukes, så vi ser hva folk liker, hvor de stopper og hva som krasjer. Bare summer: hva som sendes, står i tellinger.js, og alt om det i tjeneste/LESMEG.md.
// Det som sendes, har ingen navn, konto eller nummer som viser hvem det er. Om noen har spilt før, regnes ut her og sendes som et ja.
// Teller bare når de har sagt ja, se samtykke.js, for loven krever samtykke også når tallene er anonyme.
import { FAMILY, ADMIN } from './familie.js';
import { machineOf } from './feilord.js';
import { onFresh } from './friskt.js';
import { listenTo } from './hendt.js';
import { isFresh } from './lagret.js';
import { level } from './nivaa.js';
import { helps, onHelp } from './samtykke.js';
import { dayOf } from './satser.js';
import { countable, GAMES, KEYS, KINDSOF, LOADS, MOST, PLAYED, REST, STEPS, STORY } from './tellinger.js';

const SERVER = globalThis.APE_SERVER ?? 'https://ape-toppliste.apeduction.workers.dev'; // globalThis er bare for prøvene
const STORE = 'chimps.teller';     // dagen de spilte første og siste gang, hvilke steg som er talt, stedet de er på nå, og det som ikke er sendt ennå
const PART = 30;                   // sekunder i hver telling av hakking
const ROUGH = 0.02;                // mangler det mer enn dette av bildene, hakket det. Samme grense som i maaler.js
const SETTLE = 1;                  // det første sekundet på et sted hører til lastingen
const PAUSE = 0.5;                 // et opphold som er lengre enn dette, er lasting eller at noen tok av brillene
const LOOK = 0.5;                  // sekunder mellom hver gang vi ser etter hvor spilleren er
const EVERY = 300;                 // sekunder mellom hver pakke
const LATER = 900;                 // så lenge ventes det når tjenesten er nede eller full
const PATIENCE = 8000;             // millisekunder før vi gir opp et svar

const read = () => { try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; } };

// Våre egne maskiner. De er brukt til å lage spillet, og ville gjort tallene feil.
const ours = () => FAMILY || ADMIN || Object.keys(localStorage).some((key) => key.startsWith('chimps.') && (key.endsWith('.test') || key.startsWith('chimps.maaler')));

class Counter {
  constructor(game) {
    const now = read();
    this.game = game;
    this.mine = { first: null, last: null, old: !isFresh(), steps: [], back: false, today: 0, ...now };
    this.mine.out = Object.fromEntries(KINDSOF.map((kind) => [kind, { ...now?.out?.[kind] }]));
    this.wait = 60;       // sekunder til neste pakke
    this.spot = null;     // stedet spilleren er
    this.look = 0;        // til det sjekkes igjen
    this.ended = null;    // stedet spilleren sluttet, til de fortsetter
    this.rounds = 0;      // runder siden de kom hit
    this.window = { time: 0, frames: 0, late: 0, settled: 0 };
    onFresh(() => { this.mine.old = true; }); // den som logger inn med en konto fra før, er ikke ny
    this.leaves = () => this.end();
    addEventListener('pagehide', this.leaves);
    this.first();
  }

  // Sto de på et sted da siden ble borte, uten at den ble lukket, krasjet spillet. Er det åpent i en annen fane også, teller bare den ene.
  first() {
    const { alive } = this.mine;
    const begins = () => {
      if (alive) { this.add(`krasj-${alive.spot}`, 1, alive.kind); this.mine.alive = null; this.keep(); }
      this.ready = true;
    };
    if (!navigator.locks) { begins(); return; }
    navigator.locks.request('chimps.teller', { ifAvailable: true }, (lock) => {
      if (!lock || this.stopped) return null;
      begins();
      return new Promise((done) => { this.unlock = done; });
    }).catch(() => {});
  }

  stop() { this.stopped = true; this.ready = false; removeEventListener('pagehide', this.leaves); this.unlock?.(); }

  keep() { if (!this.stopped) try { localStorage.setItem(STORE, JSON.stringify(this.mine)); } catch { /* da telles det som ikke er sendt, bare til siden lukkes */ } }

  get kind() { return this.game.inVR ? 'vr' : 'skjerm'; }

  add(key, n = 1, kind = this.kind) {
    const out = this.mine.out[kind];
    if (!out || !countable(key) || (!(key in out) && Object.keys(out).length >= KEYS)) return;
    out[key] = Math.min(MOST, (out[key] ?? 0) + n);
  }

  // Det andre filer sier fra om, se hendt.js.
  hears(kind, what) {
    if (!this.ready) return;
    if (kind === 'fast') { if (this.spot) this.add(`fast-${this.spot}`); return; }
    this.add(`${kind}-${what}`);
    if (kind !== 'runde') return;
    if (what !== this.spot) return; // spillene på TV-en i lobbyen
    this.rounds++;
    if (this.rounds === 1) this.add(`ferdig-${what}`);
    if (this.rounds === 2) this.add(`mer-${what}`);
  }

  // Hvor spilleren er nå, med navnene i tellinger.js. Null når stedet ikke telles.
  where() {
    const { quest } = this.game;
    const { bane, finale } = quest;       // under introen er game.bane jungelen i filmen
    const { key } = bane;
    if (quest.single) return null;
    if (finale?.board) return this.spot;  // regnskapet mellom to steder
    if (key === 'martins-kart') {
      if (quest.opening) return this.spot; // introen er ikke begynt
      if (finale) return finale.part === 'lek' ? (finale.titled ? 'meny' : 'apning') : 'film';
      return quest.lobby?.where() === 'ute' ? 'ganger' : 'lobby';
    }
    if (key === 'krone') return quest.chapter?.first ? 'topp' : 'krone';
    if (key === 'romskip' && finale) return finale.part === 'hjem' ? 'hjem' : 'flukt';
    if (key === 'ruinbyen') return quest.chapter?.stage && quest.chapter.stage !== 'by' ? 'storm' : 'ruinbyen';
    return [...STORY, ...GAMES, ...REST].includes(key) ? key : null;
  }

  // Den første gangen på et steg. Den som hadde spilt før tellingen kom, er ikke ny.
  step(name) {
    if (this.mine.old || !(STEPS.includes(name) || name === 'jungel') || this.mine.steps.includes(name)) return;
    this.mine.steps.push(name);
    this.add(`ny-${name}`);
  }

  // Spilleren er i gang. En dag telles bare én gang.
  begin() {
    if (!this.loaded) {
      this.loaded = true;
      const took = this.game.readyIn;
      if (took) this.add(`last-${LOADS.find((s) => took <= s) ?? 'mer'}`);
    }
    const today = dayOf();
    const { mine } = this;
    if (mine.last === today) return;
    const before = mine.first !== null || mine.old;
    this.add('besok');
    this.add(`maskin-${machineOf(navigator.userAgent)}`);
    if (before) this.add('kjent');
    if (before && !mine.old) {
      if (!mine.back) { mine.back = true; this.add('kom-igjen'); }
      for (const n of [1, 7]) if (today - mine.first === n) this.add(`dag-${n}`);
    }
    mine.first ??= today;
    mine.last = today;
    mine.today = 0;
    this.step('start');
  }

  // Kalles for hvert bilde spillet tegner. gap er sekunder siden det forrige.
  frame(gap) {
    if (!this.ready) return;
    const { game } = this;
    this.wait -= gap;
    if (this.wait <= 0) this.send();
    if (game.travelling || (game.trip && game.trip.kind !== 'slutt' && !game.trip.free)) { this.window.settled = 0; return; }
    this.look -= gap;
    const spot = this.look > 0 ? this.spot : this.where();
    if (this.look <= 0) this.look = LOOK;
    if (!spot) { if (this.spot) { this.spot = null; this.live(); } return; }
    if (this.ended) { this.add(`igjen-${this.ended}`); this.ended = null; this.live(); }
    if (spot !== this.spot) this.enter(spot);
    this.lasts(gap);
    this.measure(gap);
  }

  enter(spot) {
    const { game } = this;
    this.begin();
    this.spot = spot;
    this.rounds = 0;
    this.window = { time: 0, frames: 0, late: 0, settled: 0 };
    this.add(`inn-${spot}`);
    if (game.together?.room && !game.together.room.alone) this.add(`sammen-${spot}`);
    if (STORY.includes(spot) || GAMES.includes(spot)) this.add(`grad-${level()}`);
    this.step(spot);
    this.live();
  }

  // Husker hvor de er. Er det der neste gang siden åpnes, ble den aldri lukket.
  live() { this.mine.alive = this.spot && !this.ended ? { spot: this.spot, kind: this.kind } : null; this.keep(); }

  // Hvor lenge de har spilt i dag.
  lasts(gap) {
    if (gap > PAUSE) return;
    const { mine } = this;
    const before = mine.today / 60;
    mine.today += gap;
    for (const m of PLAYED) if (before < m && mine.today / 60 >= m) this.add(`min-${m}`);
  }

  measure(gap) {
    const { game, window: w } = this;
    w.settled += gap;
    if (w.settled < SETTLE || gap > PAUSE) return;
    const rate = (game.inVR && game.renderer.xr.getSession()?.frameRate) || (game.inVR ? 72 : 60);
    w.time += gap;
    w.frames++;
    w.late += Math.max(0, Math.round(gap * rate) - 1);
    if (w.time < PART) return;
    this.add(`${w.late / (w.frames + w.late) > ROUGH ? 'hakk' : 'jevn'}-${this.spot}`);
    Object.assign(w, { time: 0, frames: 0, late: 0 });
  }

  died() { if (this.ready && this.spot) this.add(`dod-${this.spot}`); }

  // Spillet merket selv at det ikke gikk videre.
  broke() {
    if (!this.ready || !this.spot) return;
    this.add(`krasj-${this.spot}`);
    this.ended ??= this.spot;
    this.live();
    this.send(true);
  }

  // Brillene er tatt av, eller spillet er lukket. Fortsetter de etterpå, telles det også, så siden kan trekke det fra.
  end() {
    if (!this.ready || !this.spot || this.ended) return;
    this.ended = this.spot;
    this.add(`slutt-${this.spot}`);
    this.live();
    this.send(true);
  }

  // Sender det som er talt. Går det ikke, ligger det til neste gang, og spillet merker ingenting.
  async send(now = false) {
    if (!this.ready || this.busy || (!now && this.wait > 0) || (now && this.down)) return;
    const { out } = this.mine;
    this.wait = EVERY;
    const full = Object.fromEntries(Object.entries(out).filter(([, counts]) => Object.keys(counts).length));
    if (!Object.keys(full).length) return;
    this.busy = true;
    this.down = false;
    this.mine.out = Object.fromEntries(KINDSOF.map((kind) => [kind, {}]));
    this.keep();
    try {
      // Ren tekst, så nettleseren slipper å spørre om lov først. keepalive gjør at pakken kommer fram selv om siden lukkes.
      const answer = await fetch(`${SERVER}/tell`, { method: 'POST', body: JSON.stringify(full), keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(PATIENCE) });
      if (!answer.ok && answer.status !== 400) throw new Error(answer.status); // blir den avvist, hjelper det ikke å prøve igjen
    } catch {
      if (this.stopped) return;
      for (const [kind, counts] of Object.entries(full)) for (const [key, n] of Object.entries(counts)) this.add(key, n, kind);
      this.wait = LATER;
      this.down = true; // da venter også det som skulle vært sendt nå
      this.keep();
    } finally { this.busy = false; }
  }
}

// Begynner å telle når det er sagt ja, og slutter når det blir et nei. Da slettes alt som lå her for tellingen, og det som ikke er sendt, blir aldri sendt.
export function startCounting(game) {
  const fits = () => {
    game.counter?.stop();
    game.counter = helps() && !ours() ? new Counter(game) : null;
    if (!game.counter) try { localStorage.removeItem(STORE); } catch { /* da er det ikke lagret noe heller */ }
  };
  listenTo((...what) => game.counter?.hears(...what));
  onHelp(fits);
  fits();
}
