// TV-sjefen: en som ikke har briller, er med fra en nettside på mobil eller datamaskin (mappen tv/) og styrer banen rundt deg.
// Den tar en plass i rommet med kode, men er ingen venn: den ses ikke, teller ikke som spiller og leder aldri. Rommet holder den for seg i room.tvs, se rom.js.
// Du må si ja først, og kan kaste den ut igjen, i pausemenyen. Den som sier ja, er verten: den holder styr på budsjettet, sender kartet, og sier til resten av laget hva som skjer.
// Hva som går an, er forskjellig fra modus til modus. Endless halls står i tvganger.js, arenaen i tvarena.js, Build to survive i tvborg.js og Boss rush i tvboss.js.
import { number, short } from './fellesskap.js';
import { level } from './nivaa.js';
import { homeApe } from '../monstre/valgt.js';
import { whole } from './helstil.js';
import { basket } from './felleskurv.js';
import { themeOf } from './klestema.js';
import { COATS, Combos, ENTRANCES, SENDERS, STRAINS, cleanKit, power, startKit, studioName } from './tvting.js';

// Av til den er prøvd hjemme. Åpne spillet med ?tv én gang, så husker det det. ?tv=0 slår den av igjen.
const LABEL = 'chimps.tv';
export const TV = (() => {
  const asked = new URLSearchParams(location.search).get('tv');
  try {
    if (asked !== null) localStorage.setItem(LABEL, asked === '0' ? '0' : '1');
    return localStorage.getItem(LABEL) === '1';
  } catch { return asked !== null && asked !== '0'; }
})();

const STUDIOS = { uendelig: () => import('./tvganger.js'), gladiator: () => import('./tvarena.js'), overlev: () => import('./tvborg.js'), bossjakt: () => import('./tvboss.js') }; // stedene der TV-sjefen kan styre noe
const EACH = 0.25;                 // sekunder mellom hver gang nettsiden får vite hvor alle er
const SLOW = 1;                    // og der det ikke er noe å styre
const GLIMPSES = new Set(['smell', 'merke', 'skudd', 'puff', 'felt', 'falt', 'stein', 'vekk', 'tau', 'banket', 'tent', 'tom']); // det en som ser på, også skal se
const EYES = 0.1;                  // og når den ser det du ser, får den vite hvor hodet, hendene og monstrene er så ofte
const FULL = 100;                  // så stort kan budsjettet bli
const FILLS = { easy: 2.2, medium: 3.2, hard: 4.5, legend: 6 }; // budsjett i sekundet, ganget med det annonsørene betaler (pays i seertall.js). Med snillere nivå blir det lenger mellom hver gang
const LATER = 30;                  // og så lenge etter et «ikke nå»
const PEACE = 300;                 // sekunder før noen kan spørre igjen etter at du kastet ut en

const BACK = 300;                  // så lenge kan den som mistet nettet, komme inn igjen uten å spørre
const BOOK = 2;                    // sekunder mellom hver gang nettsiden får boka over sendingen
const GAMES = { spill: { most: 20, wait: 18 }, gjett: { most: 6, wait: 10 } }; // minispillene og gjetningene på nettsiden gir budsjett: høyst så mye, og så lenge mellom hver gang
// Studioene som har vært her, så Produsenten kan fortsette på en annen mobil eller datamaskin. De ligger bare i nettleseren her.
// Den som slippes inn, får bare det studioet som er deres. Er siden helt ny, er det spilleren som velger om den skal få et av dem, i pausemenyen.
const KEPT = 'chimps.studioer';
const [KEEPS, BIGGEST] = [4, 1400]; // så mange, og så mange tegn kan hvert av dem være

// Pynten Produsenten har valgt til monstrene. Bare det vi kjenner, slipper inn.
const looksOf = (l) => ({ coat: COATS.find((c) => c.k === l?.coat)?.k ?? null, entrance: ENTRANCES.find((e) => e.k === l?.entrance)?.k ?? null });
const THEME = 7;                   // sekunder inne i en sending før spilleren får høre kveldens tema
const none = () => ({ fart: 0, sans: 0 }); // hvor langt TV-sjefen har utviklet monstrene

const people = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} million` : `${Math.round(n / 1e4) * 10} 000`);

function kept() { try { const list = JSON.parse(localStorage.getItem(KEPT)); return Array.isArray(list) ? list : []; } catch { return []; } }
function keep({ i, n, s }) {
  if (![i, n, s].every((o) => typeof o === 'string') || !/^[a-z0-9]{6,12}$/.test(i) || !/^\d{1,3}-\d{1,3}$/.test(n) || s.length > BIGGEST || !/^[\w-]+$/.test(s)) return;
  try { localStorage.setItem(KEPT, JSON.stringify([{ i, n, s }, ...kept().filter((o) => o.i !== i)].slice(0, KEEPS))); } catch { /* da må den flyttes med seks tall */ }
}

export class TvShow {
  constructor(together) {
    const { room, game } = together;
    Object.assign(this, { together, room, game, asks: new Set(), seat: null, host: null, studio: null, ratings: null, tech: none(), kit: startKit(), looks: looksOf(null), power: 45, waits: {}, beat: 0, page: 0, eyes: false, saw: [], look: 0, sent: '', shut: 0 });
    room.on('tv', ({ seat, me }) => this.came(seat, me));
    room.on('tvborte', ({ seat, cut }) => this.left(seat, cut));
    room.on('borte', ({ seat }) => { if (seat === this.host) Object.assign(this, { host: null, seat: null }); });
    room.on('ut', () => this.clear());
    room.on('kom', () => { if (this.mine) this.tellTeam(); });
    room.hear('tv', (d, seat) => { if (d && typeof d === 'object') this.heard(d, seat); });
  }

  // Er det du som er verten?
  get mine() { return this.seat !== null && this.host === this.room.seat; }
  get waiting() { return TV && this.seat === null && this.asks.size > 0; }
  get on() { return this.seat !== null; }
  get able() { return TV || this.on || this.always === true; } // always: mot en datastyrt ape, se tvalene.js

  came(seat, me) {
    if (!TV || this.shut > 0) { this.room.tell('tv', { a: TV ? 'nei' : 'av' }, seat); return; }
    if (this.asks.has(seat) || this.on) { if (this.on && seat !== this.seat) this.room.tell('tv', { a: 'opptatt' }, seat); return; }
    this.asks.add(seat);
    if (this.pass && me?.r === this.pass.r && Date.now() < this.pass.until) { this.letIn(true); return; } // den samme som nettopp var her
    const { game } = this;
    this.room.tell('tv', { a: 'vent' }, seat);
    game.sound?.once('ping');
    this.room.stamp++;
    // I lobbyen kommer spørsmålet rett opp. Andre steder kan det være midt i en kamp, og da venter det i pausemenyen.
    if (game.bane?.key === 'martins-kart' && game.running && !game.light && !game.menu.busy) { game.setLight(true); return; }
    this.together.note(`A PRODUCER wants to\njoin your show!\n${game.inVR ? 'Press Y' : 'Press P'} to answer.`);
  }

  left(seat, cut = false) {
    this.asks.delete(seat);
    if (seat !== this.seat) return;
    const { mine } = this;
    this.stop();
    if (mine) this.pass.until = Date.now() + BACK * 1000;
    if (mine) this.together.note(cut ? 'Lost the TV boss.\nThey are let back in\nwhen they return.' : 'The TV boss left.');
  }

  clear() { this.asks.clear(); this.stop(); }

  stop() { this.unspy(); this.studio?.dispose(); Object.assign(this, { seat: null, host: null, studio: null, fetching: null, eyes: false, sent: '' }); this.room.stamp++; }

  // --- Knappen i pausemenyen ---

  button() {
    if (this.waiting) return [{ name: 'LET THE TV BOSS IN', about: 'They make trouble, and help you survive it', run: () => this.letIn() }];
    if (this.mine) return [...this.lost.map((o) => ({ name: `GIVE THEM ${studioName(o.n).toUpperCase()}`, about: 'Their TV studio from last time, with all the stars', run: () => this.giveBack(o) })), { name: 'KICK OUT THE TV BOSS', about: 'They cannot do anything after that', run: () => this.kick() }];
    return [];
  }

  // Studioene en helt ny side kan få tilbake.
  get lost() { return this.blank ? kept().filter((o) => studioName(o.n)).slice(0, 2) : []; }

  giveBack(o) { this.blank = false; this.room.tell('tv', { a: 'minne', s: o.s }, this.seat); this.game.sound?.once('ping'); this.room.stamp++; }

  // again: den som falt ut, er tilbake. Da slipper spilleren å åpne pausemenyen.
  letIn(again = false) {
    const seat = again ? [...this.asks].at(-1) : [...this.asks][0];
    if (seat === undefined) return;
    this.asks.delete(seat);
    this.studio?.dispose(); // den kan stå igjen etter en som var vert før deg
    Object.assign(this, { studio: null, fetching: null, seat, blank: false, met: false, ratings: null, tech: none(), kit: startKit(), looks: looksOf(null), told: false, host: this.room.seat, power: 45, waits: {}, sent: '', beat: 0 });
    this.pass = { r: this.pass && again ? this.pass.r : crypto.randomUUID().slice(0, 13), until: Infinity };
    this.room.tell('tv', { a: 'ja', r: this.pass.r }, seat);
    this.tellTeam();
    this.game.sound?.once('ping');
    this.game.say(again ? 'Back on TV!' : 'You are on TV!', 3);
  }

  // Ikke nå. Den som spurte, får vite det, og kan spørre igjen om litt.
  refuse() {
    for (const seat of this.asks) this.room.tell('tv', { a: 'nei' }, seat);
    this.asks.clear();
    this.shut = LATER;
    this.room.stamp++;
  }

  kick() {
    const { seat } = this;
    this.room.tell('tv', { a: 'nei' }, seat);
    this.shut = PEACE;
    this.pass = null;
    this.stop();
    this.tellTeam();
  }

  // De andre på laget får vite hvem som er TV-sjef, så de ikke blir spurt de også.
  tellTeam() { for (const seat of this.room.people.keys()) this.room.tell('tv', { a: 'sjef', s: this.seat, u: this.tech, e: this.kit, l: this.looks, w: this.who, n: this.name }, seat); }

  // --- Meldingene ---

  heard(d, from) {
    const { room } = this;
    if (room.tvs.has(from)) {
      if (from !== this.seat || !this.mine) return;
      if (d.a === 'kart?') this.sent = '';
      if (d.a === 'se') { this.eyes = d.on === true; this.unspy(); }
      if (d.a === 'gjor' && typeof d.k === 'string') this.wants(d);
      if (d.a === 'utstyr') this.equips(d);
      if (d.a === 'spill') this.played(d);
      return;
    }
    if (d.a === 'sjef') {
      if (this.mine && Number.isInteger(d.s)) return; // du sa ja først
      if (Number.isInteger(d.s) && room.tvs.has(d.s)) { this.asks.clear(); Object.assign(this, { seat: d.s, host: from }); this.learn(d.u); this.kit = cleanKit(d.e); this.looks = looksOf(d.l); this.named(d.w, d.n); room.stamp++; } else if (from === this.host) this.stop();
      return;
    }
    if (d.a === 'gjor' && from === this.host) this.studio?.does(String(d.k), d);
  }

  // TV-sjefen trykket på noe. Svaret er hva som ble gjort, eller hvorfor det ikke gikk.
  wants({ k, x, z, n, s, v, b, i, t }) {
    const { studio } = this;
    const act = studio && Object.hasOwn(studio.acts, k) ? studio.acts[k] : null;
    if (!act) return;
    const no = (why) => this.room.tell('tv', { a: 'nix', k, n: number(n, 0, 1e6), y: why }, this.seat);
    if (this.waits[k] > 0) { no('Wait a moment'); return; }
    const made = studio.plan(k, number(x, 0, studio.far), number(z, 0, studio.far), Object.hasOwn(STRAINS, s ?? '') && this.kit[`m_${s}`] ? s : null, v, b, i, t);
    if (typeof made === 'string') { no(made); return; }
    const { cost = act.cost, ...rest } = made; // i arenaen kommer prisen an på hvem det er
    if (this.power < cost) { no('Not enough budget'); return; }
    const played = ['niva', 'bygg', 'opp', 'selg', 'sats', 'flytt', 'spak'].includes(k) ? [] : k === 'neste' ? [...rest.v.map((o) => `a_${o}`), ...(rest.s ? [`m_${rest.s}`] : [])] : k === 'en' ? [`a_${rest.n}`] : k === 'klar' ? [] : k === 'mutant' ? [`m_${rest.s}`] : [k];
    this.power -= cost;
    if (played.length) this.together.basket.card?.(); // den på mobilen er med på kurven, se felleskurv.js
    this.waits[k] = act.wait;
    this.beat = 0;
    this.room.tell('tv', { a: 'gjor', k, ...rest }); // til alle, også nettsiden, som ser at det gikk
    studio.does(k, rest);
    studio.judged(k);
    this.combine(played);
  }

  // To kort som passer sammen, gir flere seere. Hver kombo teller én gang i hver sending.
  combine(played) {
    const { book, clock } = this.ratings;
    if (this.combos?.r !== book.r) { this.combos = new Combos(); this.combos.r = book.r; }
    for (const { k, name } of this.combos.add(played, clock)) { this.ratings.moment('combo', 1, `Combo: ${name}`); this.room.tell('tv', { a: 'kombo', k }, this.seat); }
  }

  // Det Produsenten eier fra før. Se tvting.js. Kjøper den noe midt i en sending, kommer det på nytt.
  equips({ e, i, n, s, o, l, w }) {
    const before = this.kit;
    this.named(w, n);
    this.looks = looksOf(l);
    this.kit = cleanKit(e);
    if (!this.ratings) this.power = power(this.kit, 'kasse', 'first');
    for (const k of Object.keys(this.kit)) if (this.kit[k] > 0 && !before[k]) this.ratings?.open.add(k);
    this.tellTeam();
    this.beat = 0;
    if (this.blank !== (o === 1)) { this.blank = o === 1; this.room.stamp++; }
    if (!this.met) { this.met = true; const old = kept().find((k) => k.i === i); if (old) this.room.tell('tv', { a: 'minne', s: old.s }, this.seat); }
    if (!this.blank) keep({ i, n, s });
  }

  // Hvem Produsenten er for deg, til skiltet når noen kommer inn. Begge deler er valgt fra faste lister.
  named(who, name) { this.who = Math.round(number(who, 0, SENDERS.length - 1)); this.name = /^\d{1,3}-\d{1,3}$/.test(name) ? name : null; }
  get sender() { return SENDERS[this.who ?? 0]?.toUpperCase() || (this.name ? studioName(this.name)?.toUpperCase() : null) || null; }

  // Et minispill på nettsiden er ferdig.
  played({ p, g }) {
    const what = g === 'gjett' ? 'gjett' : 'spill';
    if (this.waits[what] > 0) return;
    this.waits[what] = GAMES[what].wait;
    this.reward(Math.round(number(p, 0, GAMES[what].most)));
    this.beat = 0;
  }

  // Så langt er monstrene utviklet.
  learn(tech) { for (const k of Object.keys(this.tech)) this.tech[k] = Math.round(number(tech?.[k], 0, 2, this.tech[k])); }

  // Det nettsiden trenger for å tegne det du ser. Den tegner selv, så brillene får ikke noe mer å tegne. Se tvblikk.js.
  get sight() {
    const { game, studio, together } = this;
    const { chapter } = studio;
    const { h, l, r } = together.posture();
    return { g: studio.ground, h, l, r, m: chapter.net.twins.map((t) => t.row), d: chapter.dark ? 1 : 0, t: short(chapter.run.left), n: [chapter.run.time, chapter.run.cleared, chapter.run.fruit].map(short), i: game.quest.lives, b: chapter.pals.left.map((b) => [b.name, short(b.x), short(b.z)]), x: game.scare ? 1 : 0, o: studio.laid, s: game.monsters.map((m) => m.strain ?? 0), y: homeApe(), v: level() };
  }

  // I arenaen og Build to survive får den det samme som en venn i runden. Se tvrunde.js.
  // Det som skjer én gang, som et smell i bakken, samles opp av spy og sendes med neste bilde.
  get view() {
    const { game, studio: { ground, chapter: { net, team } }, together } = this;
    if (net.spy !== this.spy) { this.spied = net; net.spy = this.spy = (a, more) => { if (GLIMPSES.has(a) && this.saw.length < 12) this.saw.push([a, more]); }; }
    const { h, l, r, b, g } = together.posture();
    const news = this.saw.splice(0);
    const pals = team?.bots.map((o) => [o.name, short(o.x), short(o.z), o.floored ? 1 : 0, o.act?.name === 'strike' && o.act.foe?.hunter ? game.monsters.indexOf(o.act.foe) : -1]); // de datastyrte apene i arenaen
    const stand = (this.stand = (this.stand ?? 0) + 1) % 5 === 1 ? net.stand : null;
    return { g: ground, h, l, r, b, f: g, i: game.quest.lives, x: game.scare ? 1 : 0, y: homeApe(), v: level(), m: pals ?? [], ...(this.studio.drops && { q: this.studio.drops.rows }), ...(stand && { o: together.room.me }), e: [net.moves, ...(stand ? [['stand', stand]] : []), ...news] };
  }

  // Ingen ser gjennom øynene dine lenger.
  unspy() { if (this.spied) this.spied.spy = null; Object.assign(this, { spied: null, spy: null, saw: [], stand: 0 }); }

  // Boka over sendingen, så nettsiden kan vise hvorfor tallet ble som det ble, og gi stjerner.
  tellBook() { const { book } = this.ratings; this.room.tell('tv', { a: 'bok', ...book, t: Math.round(book.t), o: this.outfit }, this.seat); }

  // Hva apen har på seg, så avisene kan skrive om det. Se klestema.js.
  get outfit() { const { ape, head, fur, ...rest } = whole(); return { f: fur ?? null, s: Object.values(rest).filter((v) => typeof v === 'string').slice(0, 12) }; }

  // Kurven alle i rommet fyller, også den på mobilen: hvor full den er, hva hver får når den er full, om det er nok for i dag, og hva den neste tingen heter. Se felleskurv.js.
  get basket() { const b = basket(); return b ? [Math.round(b.have), b.full, b.each, b.done ? 1 : 0, b.next?.left ?? 0, b.next?.name ?? ''] : 0; }

  // Penger rett inn i budsjettet.
  reward(much) { this.power = Math.min(FULL, this.power + much); }

  // Seertallet. Får TV-sjefen prøve noe nytt, hører spilleren hvor mange som ser på.
  rate(delta) {
    const { game, studio } = this;
    const { sight } = studio;
    const opened = this.ratings.watch(delta, sight);
    if (this.ratings.book.x && this.ended !== this.ratings.book.r) { this.ended = this.ratings.book.r; this.tellBook(); }
    if (!opened || sight.foes.some((f) => f.hunts)) return;
    game.say(`${people(this.ratings.viewers)} are watching!\nThe TV boss got a new trick.`, 3);
  }

  update(delta) {
    this.shut = Math.max(0, this.shut - delta);
    if (!this.on) return;
    const { game, room } = this;
    const { chapter } = game.quest ?? {};
    const key = game.bane?.key;
    if (this.studio && this.studio.chapter !== chapter) { this.studio.dispose(); this.studio = null; this.sent = ''; }
    if (!this.studio && chapter && Object.hasOwn(STUDIOS, key) && this.fetching !== chapter) {
      this.fetching = chapter;
      STUDIOS[key]().then(({ Studio }) => { if (this.on && !this.studio && game.quest?.chapter === chapter) { this.studio = new Studio(this, chapter); this.fetching = null; } }).catch((error) => console.error(error));
    }
    const { studio } = this;
    const still = Boolean(game.light) && !chapter?.net?.company; // alene stopper alt når du har pause
    if (!still) studio?.update(delta);
    if (!this.mine) return;
    if (!still && studio?.live) {
      this.power = Math.min(FULL, this.power + delta * FILLS[level()] * (this.ratings?.pays ?? 1));
      for (const k of Object.keys(this.waits)) this.waits[k] = Math.max(0, this.waits[k] - delta);
    }
    if (!still && studio) this.rate(delta);
    if (!still && !this.told && studio?.live && this.ratings.book.t > THEME && !studio.foes.some((f) => f.hunts)) { this.told = true; const { name, says } = themeOf(); game.say(`Tonight on TV: ${name}\n${says}`, 4); }
    // Gikk noen på noe? Verten sier fra til alle.
    const trod = !still && studio?.live ? studio.trod() : null;
    if (trod) { room.tell('tv', { a: 'gjor', k: 'utlost', ...trod }); studio.does('utlost', trod); this.ratings?.moment(trod.t ? 'slip' : 'alarm'); }
    if (this.eyes && studio && (this.look -= delta) <= 0) { this.look = EYES; room.tell('tv', { a: 'syn', ...(studio.blind ? this.view : this.sight) }, this.seat); }
    if (studio && this.ratings && (this.page -= delta) <= 0) { this.page = BOOK; this.tellBook(); }
    if ((this.beat -= delta) > 0) return;
    this.beat = studio ? EACH : SLOW;
    if (studio && this.sent !== studio.ground) { this.sent = studio.ground; room.tell('tv', { a: 'kart', ...studio.map }, this.seat); }
    room.tell('tv', { a: 'er', k: studio ? key : 'ute', w: Math.round(this.power), c: this.waits, z: game.light ? 1 : 0, kurv: this.basket, ...studio?.state }, this.seat);
  }
}
