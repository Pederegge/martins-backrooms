// Det Produsenten kan gjøre i arenaen (Gladiator): velge hvem som kommer i neste bølge, mutere dem, og hjelpe når det blir for hardt. Se tvsjef.js.
// Seerne vil ha en jevn kamp, se ArenaRatings i seertall.js. Bølgen veier like mye som uten Produsenten, og det er aldri flere oppe samtidig enn gladiator.js sier.
import * as THREE from 'three';
import { CELL, cellIndex } from './bane.js';
import { number, short } from './fellesskap.js';
import { KINDS } from '../monstre/monster.js';
import { air, others } from '../monstre/avstand.js';
import { FOES, HUGE, blowsOf } from './gladiator.js';
import { SKILLS } from '../monstre/evner.js';
import { ARENA_OPENS, ArenaRatings } from './seertall.js';
import { STRAINS, power } from './tvting.js';
import { LIVES, Stage } from './tvscene.js';
import { TEAM } from './lett.js';
import { LIGHT } from './svake.js';
import { PACKED } from '../monstre/kampspill.js';

export const ACTS = {
  sats: { cost: 0, wait: 0 }, flytt: { cost: 0, wait: 0 }, spak: { cost: 0, wait: 0 },
  neste: { cost: 0, wait: 0.4 }, klar: { cost: 0, wait: 1 }, mutant: { cost: 20, wait: 8 }, en: { cost: 35, wait: 2.5 }, raseri: { cost: 30, wait: 22 },
  liv: { cost: 55, wait: 25 }, evne: { cost: 40, wait: 25 }, skall: { cost: 25, wait: 8 }, reklame: { cost: 0, wait: 45 }, jubel: { cost: 0, wait: 6 },
};
// Kortene: hva det koster å sette et monster i neste bølge, etter hvor tungt det er i gladiator.js, og hva mutasjonene koster.
export const costOf = (kind) => Math.round(FOES[kind].cost * 2) * 5;
export const BREEDS = { rask: 15, lyser: 20, kjempe: 25, gull: 30 };
// Bossene, og hva de koster å sette klar.
export const CHIEFS = { golemboss: 25, krabbeboss: 30, edderkoppboss: 30, bukkboss: 35, bamseboss: 35, ormboss: 40, flaggermusboss: 45, romboss: 50, kjempeboss: 55, kraken: 70, titan: 80 };
const OWN = { evne: ['cost'], liv: ['cost'], nott: ['cost'] };
const ALL = ['vanlig', 'liten', 'kryper', 'stor', 'bueskytter']; // dem kan alle sende
const EARLY = 2;                      // så mange bølger før de ellers kommer, kan de velges
const AWAY = 5;                       // så langt fra en ape kommer et monster opp når Produsenten peker, i meter
export const PICKS = 3;                      // høyst så mange slag i en bølge
const THINKS = 20;                    // og i Gladiator, der Produsenten også skal sette dem ut
export const WAITS = [14, 2];                // så lenge venter neste bølge på Produsenten, i sekunder, og når porten åpnes (klar) eller er full
const BRED = (wave) => Math.min(3, 1 + Math.floor(wave / 4)); // så mange i bølgen er muterte
const PLAIN = ['lyser', 'gull'];      // mutasjonene en boss tåler. De andre endrer størrelsen, og da passer ikke slagene
// Hvor mye Produsenten tror apen tåler: hvor tung bølgen er, og hvor mange poeng den legger i potten hvis apen klarer den uten å miste liv.
// Det er aldri flere oppe samtidig av den grunn. En boss låser potten. Faller apen, er det som ikke er låst, borte for begge.
export const DARES = [{ weight: 0.75, pays: 5 }, { weight: 1, pays: 10 }, { weight: 1.35, pays: 20 }];
export const POT = 120;               // mer enn dette går ikke i kurven fra en kamp
const COINS = [5, 10, 20];            // og så mye får Produsenten til budsjettet med en gang
const POSTED = ['bueskytter', 'pistolvakt', 'rakettbamse', 'lavakaster', 'ildmaker']; // de som skyter, holder stedet de ble satt på, se place() i monstre/skyttere.js
export const RAGE = { windup: 0.82, pause: 0.5, together: 1 };

// Mayhem-spaken: Produsenten holder den oppe mens de slåss. Trinnene er hvor mye tempoet øker, poeng og stemning i sekundet, og hvor fort den blir varm. Øverst er tempoet det samme som når de er sinte (RAGE), aldri mer.
// more er hvor mange flere som kan være oppe samtidig, og calls sekundene mellom hver ny som kommer inn.
export const LEVER = [null, { windup: 0.95, pause: 0.8, together: 0, pays: 0.5, heat: 0.6, more: 1, calls: 7, warms: 1 / 40 }, { windup: 0.9, pause: 0.65, together: 0, pays: 1, heat: 1.2, more: 2, calls: 4.5, warms: 1 / 20 }, { ...RAGE, pays: 2, heat: 2.4, more: 3, calls: 2.5, warms: 1 / 12 }];
const PULL = { lands: 1.5, most: 20, cools: 1 / 22, quiet: 2.4, locks: 5, broken: 9, downs: 2, stun: 3 }; // sekunder til poengene er i hus etter at den er sluppet, høyst i en bølge, hvor lenge den holder uten beskjed fra mobilen, og hvor mange apen må felle mens den er oppe for å knekke den
export const ROOM = PACKED + TEAM.extra - (LIGHT ? 1 : 0); // aldri flere oppe samtidig enn dette. Det er like mange som når tre slåss sammen, og det er målt. I den lette utgaven er det én mindre
const CALLED = 8;                     // og så mange kommer det inn fra spaken i en bølge, så den tar slutt
const MIDWAY = 3;                     // så mange flere kan Produsenten sette inn selv midt i en bølge i arenaen, utover det porten gir
const BEHIND = [1.75, 10];            // midt i kampen kommer ingen opp lenger til siden enn dette for blikket, i radianer, om de er nærmere enn så mange meter

export class Studio extends Stage {
  constructor(show, chapter) {
    super(show, chapter);
    Object.assign(this, { blind: true, places: {}, once: [], next: null, bred: null, up: new Map(), extra: 0, wave: this.floor, rage: 0, lever: 0, swollen: 0, called: 0, due: 0, cast: [], pull: { air: 0, warm: 0, lock: 0, land: 0, downs: 0, quiet: 0, paid: 0 }, bet: 2, pot: { now: 0, safe: 0 }, hurt: false, held: null });
    const { kit } = this;
    const { Judge, opens } = this;
    if (show.ratings?.constructor !== Judge) show.ratings = new Judge({ first: power(kit, 'fans', 'first'), owns: Object.keys(opens).filter((k) => kit[k] > 0) });
    chapter.booker = this;
    if (this.dares && this.part === 'pause' && !chapter.net.follows) chapter.wait = Math.max(chapter.wait, THINKS); // kommer Produsenten rett før bølgen, skal den også rekke å sette ut
  }

  // Det som er annerledes i de andre kampene, se tvborg.js og tvboss.js: hvem som regner ut seertallet, hva som må åpnes, og alt Produsenten kan gjøre.
  get Judge() { return ArenaRatings; }
  get opens() { return ARENA_OPENS; }
  get all() { return ACTS; }

  get acts() {
    const { ratings } = this.show;
    return Object.fromEntries(Object.entries(this.all).filter(([k]) => ratings.has(k)).map(([k, act]) => [k, { ...act, ...Object.fromEntries((OWN[k] ?? []).map((what) => [what, power(this.kit, k, what)])) }]));
  }
  get shut() { const { ratings } = this.show; return Object.fromEntries(Object.keys(this.all).filter((k) => !ratings.has(k)).map((k) => [k, this.opens[k]])); }

  get ground() { return this.bane.shared ?? this.bane.key; }
  get floor() { return this.chapter.wave; }
  // Hvor i kampen vi er: sverd, pause, slag eller premie.
  get part() { return this.chapter.state; }
  get fighting() { return this.part === 'slag'; }
  get left() { return this.chapter.foes; }
  get fallen() { return this.chapter.felled; }

  get live() { const { game, chapter } = this; return !game.trip && !game.travelling && !game.scare && !game.quest.dead && (chapter.state !== 'sverd' || game.sword.owned); }

  // Hvem Produsenten kan velge nå: 0 er at det går, 1 at den må låses opp, og ellers bølgen den kan komme fra.
  open(kind) {
    if (!ALL.includes(kind) && !this.kit[`a_${kind}`]) return 1;
    const from = kind === 'vakt' ? FOES.kriger.from - EARLY : kind === 'bueskytter' ? 2 : FOES[kind].from - EARLY;
    return this.chapter.wave + 1 < from ? from : this.chapter.kinds.has(kind) ? 0 : -1; // -1 er at figuren ikke er hentet ennå
  }

  // Det samme for bossen. Den kan bare velges til en bølge som har en.
  ready(kind) {
    const { chapter } = this;
    if (!this.kit[`b_${kind}`]) return 1;
    const wave = chapter.wave + 1;
    if (kind in HUGE) return wave < 10 ? 10 : chapter.giants[kind] && !chapter.net.company ? 0 : -1;
    const body = KINDS[kind]?.figure ?? kind;
    return chapter.bodies.has(body) || chapter.waiting.some(([k]) => k === body) ? 0 : -1;
  }
  get bossy() { return (this.chapter.wave + 1) % 5 === 0; }

  // --- Det gladiator.js spør om når bølgen begynner ---

  picks() { return this.next?.v.length ? new Set(this.next.v) : null; }
  chief(wave, company) {
    const kind = this.next?.b;
    if (!kind || (kind in HUGE && (company || wave < 10 || !this.chapter.giants[kind]))) return null;
    const body = KINDS[kind]?.figure ?? kind;
    if (!(kind in HUGE)) { this.chapter.learnNow(body); if (!this.chapter.bodies.has(body)) return null; }
    return { kind, blows: blowsOf(kind, wave) };
  }
  get waits() { return this.dares ? THINKS : WAITS[this.set ? 1 : 0]; }
  get set() { return !this.dares && this.next?.v.length >= PICKS; } // i arenaen skal man rekke å flytte på dem, så der åpner Produsenten porten selv
  // Bare i Gladiator: der kan man bestemme hvor tung bølgen skal være, og det gjelder en pott.
  get dares() { return true; }
  get weight() { return this.dares ? DARES[this.bet - 1].weight : 1; }

  // De store er ikke vanlige monstre, men de skal også synes på kartet.
  get giant() { const { huge } = this.chapter; const at = huge?.alive ? huge.root?.position ?? huge.figure?.root?.position : null; return at ? { x: at.x, z: at.z } : null; }

  get state() {
    const { chapter, game, giant } = this;
    const at = ({ x, z }) => [short(x), short(z)];
    return {
      g: this.ground, l: this.live ? 1 : 0, q: 0, d: 0, e: this.floor, t: Math.floor(chapter.time), n: this.fallen, h: game.quest.lives, i: this.gifts, u: {},
      b: Object.fromEntries(Object.entries(this.acts).map(([k, a]) => [k, a.cost])), o: this.shut, ...this.show.ratings.news,
      j: this.peels.map((o) => [short(o.x), short(o.z), 1]), r: [], s: [],
      p: this.apes.map((a, i) => (i ? at(a) : [...at(a), short(Math.atan2(game.forward.x, game.forward.z))])),
      m: [...this.awake.map((m) => [...at(m.hunter), this.hits(m) ? 1 : 0, m.strain ?? 0, m.name, this.whole(m), this.crowd.indexOf(m), this.dazed(m) ? 1 : 0]), ...(giant ? [[...at(giant), 1, 0, (chapter.chief ?? chapter.boss)?.kind ?? 0, 100, 99, 0]] : [])], // nummeret er det samme så lenge monsteret er oppe, og 1 til slutt er at det ligger nede
      // x er det som bare finnes i arenaen: hvor i kampen vi er, hvor mange som er igjen, sekunder til neste bølge, valget til den, om den er en boss, bossen som er valgt (y), hvor mange ekstra som kan sendes inn nå (r), om apen har et evnekort, om de er sinte og om det er reklame (f), og hvem som kan velges (k, og bossene i h). z er hvor mye Produsenten tror apen tåler, potten, det som er låst, om apen har mistet et liv i denne bølgen, og hva bølgen gir.
      x: { s: this.part, n: this.left, w: Math.max(0, Math.ceil(chapter.wait)), v: this.next?.v ?? null, m: this.next?.s ?? 0, b: this.bossy ? 1 : 0, y: this.next?.b ?? 0, f: [game.skills.owned.size ? 1 : 0, this.rage > 0 ? 1 : 0, this.adverts > 0 ? 1 : 0], r: Math.max(0, this.spare - this.extra), h: this.bossy ? Object.fromEntries(Object.keys(CHIEFS).map((k) => [k, this.ready(k)])) : 0, k: Object.fromEntries(Object.keys(FOES).map((k) => [k, this.open(k)])), c: chapter.chief?.kind ?? 0, a: Math.round(this.show.ratings.heat), ...(this.dares && { z: [this.bet, this.pot.now, this.pot.safe, this.hurt ? 1 : 0, DARES[this.bet - 1].pays], q: [this.lever, short(this.pull.air), Math.round(this.pull.warm * 100), Math.ceil(this.pull.lock), this.pull.downs] }), p: (this.next?.v ?? []).map((k) => this.places[k] ?? 0), ...this.more },
    };
  }

  // Så mange kan Produsenten sette inn selv i en bølge som er i gang.
  get spare() { return power(this.kit, 'en', 'more') + (this.dares ? MIDWAY : 0); }

  // Så mange kan være oppe samtidig. Har noen på laget færre monstre klare, gjelder det.
  get room() { const { game } = this; return Math.min(ROOM, game.mates?.pool ?? game.monsters.length); }

  // Spaken gir plass til flere, og tar plassen bort igjen når den slippes. De som er oppe, blir.
  swell(n) {
    const { game, chapter } = this;
    const own = game.most - this.swollen;
    const to = chapter.huge ? 0 : Math.max(0, Math.min(n, this.room - own));
    game.most = own + to;
    this.swollen = to;
  }

  // En ny kommer inn av seg selv fordi spaken er oppe. Den hører til i denne bølgen, og kommer opp foran apen som de andre, se muster i jaktspill.js. Bare hos verten.
  calls(step, delta) {
    const { game, chapter } = this;
    if (chapter.huge || this.called >= CALLED || chapter.entrance?.now?.waits || game.queue.length || this.awake.length >= Math.min(game.most, this.room) || (this.due -= delta) > 0) return;
    const able = (this.cast.length ? this.cast : [...chapter.kinds].filter((o) => FOES[o]?.from <= this.floor)).filter((o) => FOES[o]?.cost <= 1.5 && !POSTED.includes(o) && chapter.kinds.has(o));
    game.queue.push(able[Math.floor(Math.random() * able.length)] ?? 'vanlig');
    chapter.before++;
    this.called++;
    this.due = step.calls;
    game.sound?.once('horn');
  }

  // Midt i kampen: står stedet bak den som slåss, så nær at den ikke rekker å snu seg?
  behind(at) {
    if (!this.fighting) return false;
    const { head, forward } = this.game;
    const [x, z] = [at.x - head.x, at.z - head.z], far = Math.hypot(x, z);
    return far < BEHIND[1] && Math.acos(Math.max(-1, Math.min(1, (x * forward.x + z * forward.z) / (far * Math.hypot(forward.x, forward.z) || 1)))) > BEHIND[0];
  }

  // --- Stedene monstrene kommer opp ---

  // Et sted nær der Produsenten pekte: på fritt gulv apen kan nå, og aldri rett inn på noen. null er at han ikke pekte, eller at det ikke finnes.
  landingAt(x, z) {
    if (!(x > 0 || z > 0)) return null;
    const { hunter } = this.game.monsters[0] ?? {};
    if (!hunter) return null;
    const free = this.reached(hunter);
    const fits = (at) => free(at) && !this.behind(at) && this.apes.every((a) => Math.hypot(a.x - at.x, a.z - at.z) >= AWAY);
    for (let r = 0; r < 14; r += 0.8) for (let i = 0; i < (r ? 12 : 1); i++) { const a = i * 0.524 + r; const at = { x: x + r * Math.sin(a), z: z + r * Math.cos(a) }; if (fits(at)) return { x: short(at.x), z: short(at.z) }; }
    return null;
  }

  // Gulv apen kan komme seg til, og ikke helt inntil en vegg.
  reached(hunter) {
    const { head } = this.game;
    const steps = hunter.distances(Math.floor(head.x / CELL), Math.floor(head.z / CELL));
    return ({ x, z }) => [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].every(([a, b]) => this.bane.isInside(x + a, z + b) && steps[cellIndex(Math.floor((x + a) / CELL), Math.floor((z + b) / CELL))] >= 0);
  }

  // jaktspill.js spør når et monster skal opp. Flere av samme slag kommer litt fra hverandre.
  landing(kind, hunter) {
    const i = this.once.findIndex((o) => o.kind === kind);
    const at = i >= 0 ? this.once.splice(i, 1)[0] : this.places[kind] && { x: this.places[kind][0], z: this.places[kind][1] };
    if (!at) return null;
    const open = this.reached(hunter);
    const crowd = others(this.game.monsters, this.game.monsters.find((m) => m.hunter === hunter)); // også de som er på vei opp
    const free = (o) => open(o) && !this.behind(o) && this.apes.every((a) => Math.hypot(a.x - o.x, a.z - o.z) > AWAY * 0.7) && air(o, KINDS[kind] ?? KINDS.vanlig, crowd) > 0.4;
    for (let r = 0; r < 5; r += 0.7) for (let k = 0; k < (r ? 9 : 1); k++) { const o = { x: at.x + r * Math.sin(k * 0.7 + r), z: at.z + r * Math.cos(k * 0.7 + r) }; if (free(o)) return o; }
    return null;
  }

  // Det bare den andre kampen har.
  get more() { return {}; }
  // Så hardt er det et monster har igjen, i prosent.
  whole(m) { return Math.round(100 * Math.min(1, m.health / (this.up.get(m) || m.health || 1))); }
  hits(m) { return Boolean(m.attack) || m.aims > 0; } // også den som sikter med et spyd
  rests(m) { return m.away > 0; } // ligger den og venter på neste gang?

  plan(k, x, z, strain = null, list = null, boss = null, on = null) {
    const { chapter, game } = this;
    // Neste bølge kan velges hele tiden, også midt i kampen.
    if (k === 'neste') {
      const v = [...new Set(Array.isArray(list) ? list : [])].filter((o) => Object.hasOwn(FOES, o)).slice(0, PICKS);
      if (v.some((o) => this.open(o))) return 'Not that one yet';
      const b = Object.hasOwn(CHIEFS, boss ?? '') ? boss : null;
      if (b && !this.bossy) return 'Bosses come every fifth wave';
      if (b && this.ready(b)) return 'Not that boss yet';
      if (!v.length && !strain && !b) return 'Pick a monster first';
      const { v: had = [], s: bred = null, b: big = null } = this.next ?? {};
      const at = this.landingAt(x, z); // stedet gjelder det siste som ble valgt
      const p = v.map((o) => (at && o === v.at(-1) && !had.includes(o) ? [at.x, at.z] : this.places[o] ?? 0));
      return { v, s: strain, b, p, cost: (b && b !== big ? CHIEFS[b] : 0) + v.filter((o) => !had.includes(o)).reduce((n, o) => n + costOf(o), 0) + (strain && strain !== bred ? BREEDS[strain] : 0) }; // det som alt står bak porten, er betalt
    }
    if (k === 'sats') return !this.dares || this.fighting ? 'Wait until the wave is over' : Number.isInteger(list) && DARES[list - 1] ? { v: list } : 'Not here';
    if (k === 'flytt') {
      const [who] = Array.isArray(list) ? list : [];
      if (this.fighting || !this.next?.v.includes(who)) return 'They are fighting already';
      const at = this.landingAt(x, z);
      return at ? { v: who, ...at } : 'Too close to the ape';
    }
    if (k === 'klar') return this.part === 'pause' ? {} : 'Not right now';
    if (k === 'spak') return this.dares && this.fighting && Number.isInteger(list) && list >= 0 && list < LEVER.length ? { v: this.pull.lock > 0 ? 0 : list } : 'Not right now';
    if (!this.live) return 'Not right now';
    if (k === 'jubel') return {};
    if (['mutant', 'en', 'raseri', 'reklame', 'skall'].includes(k) && !this.fighting) return 'Wait for the next wave';
    if (k === 'reklame') return this.awake.length ? { l: power(this.kit, k, 'lasts') } : 'Nobody is up yet';
    if (k === 'mutant') {
      const s = strain ?? Object.keys(STRAINS).filter((o) => this.kit[`m_${o}`]).at(-1);
      const far = (m) => Math.min(...this.apes.map((a) => Math.hypot(a.x - m.hunter.x, a.z - m.hunter.z)));
      // Kortet kan legges på ett bestemt monster. Ellers er det det som står lengst unna.
      const aimed = Number.isInteger(on) ? this.crowd[on] : null;
      if (aimed && !(this.awake.includes(aimed) && this.bears(aimed, s))) return 'That one can not change';
      const [m] = aimed ? [aimed] : this.awake.filter((o) => this.bears(o, s) && !o.attack).sort((a, b) => far(b) - far(a));
      return m ? { i: this.crowd.indexOf(m), s, x: short(m.hunter.x), z: short(m.hunter.z), cost: BREEDS[s] } : 'Nobody can change right now';
    }
    if (k === 'en') {
      if (this.extra >= this.spare) return 'That is enough for one wave';
      if (chapter.huge) return 'No room next to that one';
      // Et kort sier hvem det er. Ellers er det en av dem som passer i bølgen.
      const [own] = Array.isArray(list) ? list : [];
      if (Object.hasOwn(FOES, own ?? '')) return this.open(own) ? 'Not that one yet' : { n: own, ...this.landingAt(x, z), cost: costOf(own) };
      const able = (this.next?.v.length ? this.next.v : [...chapter.kinds].filter((o) => FOES[o]?.from <= this.floor)).filter((o) => FOES[o]?.cost <= 2 && chapter.kinds.has(o));
      return { n: able[Math.floor(Math.random() * able.length)] ?? 'vanlig', ...this.landingAt(x, z) };
    }
    if (k === 'raseri') return this.rage > 0 ? 'They are angry already' : { l: power(this.kit, k, 'lasts') };
    // Resten legges på et sted.
    const c = [Math.floor(x / CELL), Math.floor(z / CELL)];
    if (!this.bane.isInside(x, z) || !this.bane.floorAt(...c) || this.bane.waterAt?.(...c)) return 'Tap inside the arena';
    const at = { x: (c[0] + 0.5) * CELL, z: (c[1] + 0.5) * CELL };
    if (k === 'skall') {
      const most = power(this.kit, k, 'most');
      if (this.peels.length >= most) return most > 1 ? `Only ${most} at a time` : 'One at a time';
      return { ...at, l: power(this.kit, k, 'stun') };
    }
    if (game.quest.items.some((i) => i.gift && i.kind === k && !i.taken)) return 'They have not found the last one yet';
    if (k === 'liv') return game.quest.lives >= LIVES ? 'They have enough lives' : this.gifts >= this.most ? `One extra life every ${power(this.kit, 'liv', 'floor') > 1 ? 2 : 3} waves` : at;
    if (k === 'evne') return { ...at, y: this.skill };
    return 'Not here';
  }

  get skill() { return this.chapter.newSkill(); }

  // Så mange liv har Produsenten lov til å gi til nå.
  get most() { return 1 + Math.floor(Math.max(0, this.floor - 1) / (power(this.kit, 'liv', 'floor') > 1 ? 2 : 3)); }

  // Kan dette monsteret få mutasjonen?
  bears(m, s) { return m.strain !== s && !m.kind.rots && !(m.name in HUGE) && (m.kind.health < 9 || PLAIN.includes(s)); }

  // --- Det som skjer, likt hos alle på laget ---

  does(k, d) {
    const { chapter, game } = this;
    if (k === 'neste') {
      this.next = { v: (Array.isArray(d.v) ? d.v : []).filter((o) => Object.hasOwn(FOES, o)).slice(0, PICKS), s: Object.hasOwn(STRAINS, d.s ?? '') ? d.s : null, b: Object.hasOwn(CHIEFS, d.b ?? '') ? d.b : null };
      this.places = {};
      this.next.v.forEach((o, i) => { const at = d.p?.[i]; if (Array.isArray(at)) this.places[o] = [number(at[0], 0, this.far), number(at[1], 0, this.far)]; });
      if (this.set) this.gate();
      return;
    }
    if (k === 'sats') { this.bet = Math.round(number(d.v, 1, DARES.length, 2)); return; }
    if (k === 'flytt') { if (this.next?.v.includes(d.v)) this.places[d.v] = [number(d.x, 0, this.far), number(d.z, 0, this.far)]; return; }
    if (k === 'pott') { this.pot = { now: number(d.n, 0, 9999), safe: number(d.s, 0, 9999) }; return; }
    if (k === 'klar') { this.gate(); return; }
    if (k === 'spak') {
      const to = Math.round(number(d.v, 0, LEVER.length - 1, 0));
      this.pull.quiet = 0;
      if (to === this.lever) return;
      if (to === LEVER.length - 1 && this.told !== this.floor) { this.told = this.floor; game.say('MAYHEM!', 2); this.awake[0]?.voice?.once?.('uhyre', 0.7, undefined, 0.8); }
      if (to > this.lever) this.due = Math.min(this.due, 1);
      this.lever = to;
      if (!chapter.net.follows) this.swell(LEVER[to]?.more ?? 0);
      this.paces();
      return;
    }
    if (k === 'brekk') { // apen felte så mange mens spaken var oppe, at den knakk
      for (const m of this.awake) if (!(m.name in HUGE)) this.daze(m, PULL.stun);
      chapter.cheer(8);
      game.sound?.once('horn');
      game.say('You broke the\nMAYHEM lever!', 3);
      return;
    }
    if (k === 'mutant' || k === 'avl') { const m = this.crowd[Math.round(number(d.i, 0, 99))]; if (m && this.awake.includes(m) && Object.hasOwn(STRAINS, d.s ?? '')) this.breed(m, d.s); return; }
    if (k === 'en') {
      this.extra++;
      if (d.x > 0 || d.z > 0) this.once.push({ kind: d.n, x: number(d.x, 0, this.far), z: number(d.z, 0, this.far) });
      if (!chapter.net.follows && Object.hasOwn(FOES, d.n)) {
        const own = this.dares ? (chapter.entrance?.now?.waits ? 1 : 0) : game.queue.length; // i arenaen kommer den foran resten av bølgen, så man ser den med en gang
        game.queue.splice(own, 0, d.n);
        chapter.before++;
        if (this.dares && !chapter.huge) game.most = Math.max(game.most, Math.min(this.room, Math.max(game.most, this.awake.length) + 1));
      }
      this.asked = d.n;
      game.sound?.once('horn');
      if (!chapter.entrance) game.say('One more\ncoming in!', 3); // med entreen står det på skiltet
      return;
    }
    if (k === 'raseri') {
      this.rage = number(d.l, 3, 15, 8);
      this.paces();
      for (const m of this.awake.slice(0, 2)) m.voice?.once?.('uhyre', 0.8, undefined, 0.8);
      game.say('The TV boss made\nthem ANGRY!', 3);
      return;
    }
    if (k === 'evne') {
      if (!Object.hasOwn(SKILLS, d.y ?? '')) return;
      const item = game.quest.addItem('evne', new THREE.Vector3(number(d.x, 0, this.far), 0.6, number(d.z, 0, this.far)), d.y);
      if (item) item.gift = true;
      game.sound?.once('ping');
      game.say('The TV boss dropped\na power card!', 3);
      return;
    }
    if (k === 'liv') { this.life(d); return; }
    if (k === 'reklame') { this.adbreak(d); return; }
    if (k === 'skall') { this.put(k, number(d.x, 0, this.far), number(d.z, 0, this.far), number(d.l, 1, 9, 3)); return; }
    if (k === 'jubel') { chapter.cheer(3 + (this.kit.jubel ?? 1)); return; }
    if (k === 'utlost') this.sprung(d);
  }

  // Porten åpnes, og bølgen kommer.
  gate() { const { chapter } = this; if (this.part === 'pause' && !chapter.net.follows) chapter.wait = Math.min(chapter.wait, WAITS[1]); }

  // Roer dem ned igjen. Har bølgen byttet tempo imens, er det det nye som gjelder.
  calm() { this.rage = 0; this.paces(); }

  // Tempoet i kampen etter spaken og sinnet. De legges ikke oppå hverandre, det sterkeste gjelder.
  paces() {
    const { crowd } = this.game;
    if (!this.mad || crowd.pace !== this.mad) this.kept = crowd.pace;
    const on = [this.rage > 0 ? RAGE : null, LEVER[this.lever]].filter(Boolean);
    if (!on.length) { if (this.mad) crowd.pace = this.kept; Object.assign(this, { mad: null, kept: null }); return; }
    const { kept } = this;
    this.mad = crowd.pace = { ...kept, windup: (kept.windup ?? 1) * Math.min(...on.map((o) => o.windup)), pause: (kept.pause ?? 1) * Math.min(...on.map((o) => o.pause)), together: (kept.together ?? 1) + Math.max(...on.map((o) => o.together)) };
  }

  // Poengene fra spaken henger i lufta til den er sluppet og de har landet. Blir apen truffet først, er de borte. Bare hos verten.
  pulls(delta) {
    const { pull, chapter, show } = this;
    const { ratings, room } = show;
    const tells = (k, d) => { room.tell('tv', { a: 'gjor', k, ...d }); this.does(k, d); };
    const lands = (times = 1) => {
      const much = Math.min(PULL.most - pull.paid, Math.floor(pull.air * times));
      Object.assign(pull, { air: 0, land: 0, paid: pull.paid + Math.max(0, much) });
      if (much < 1) return;
      const d = { n: this.pot.now + much, s: this.pot.safe, y: much }; // y er det som kom fra spaken, til mobilen
      tells('pott', d);
      ratings.book.p = d.n + d.s;
    };
    const { lives } = this.game.quest;
    const fell = chapter.felled ?? 0;
    const more = fell - (pull.fell ?? fell);
    const lost = lives < (pull.lives ?? lives);
    Object.assign(pull, { fell, lives });
    pull.lock = Math.max(0, pull.lock - delta);
    if (!this.fighting) {
      if (pull.air > 0) lands(); // tok apen den siste mens spaken var oppe, er de i hus
      if (this.lever) tells('spak', { v: 0 });
      Object.assign(pull, { warm: 0, lock: 0, downs: 0, paid: 0 });
      this.swell(0);
      return;
    }
    if (lost) {
      if (pull.air >= 1) tells('mistet', { n: Math.floor(pull.air) });
      Object.assign(pull, { air: 0, land: 0, downs: 0, lock: PULL.locks });
      if (this.lever) tells('spak', { v: 0 });
      return;
    }
    const step = LEVER[this.lever];
    if (!step) {
      pull.warm = Math.max(0, pull.warm - PULL.cools * delta);
      pull.downs = 0;
      if (pull.air > 0 && (pull.land += delta) >= PULL.lands) lands();
      return;
    }
    pull.land = 0;
    this.calls(step, delta);
    pull.warm += step.warms * delta;
    if ((ratings.even ?? 0) < 0.75) pull.air = Math.min(PULL.most - pull.paid, pull.air + step.pays * delta);
    ratings.heat = Math.min(100, ratings.heat + step.heat * delta);
    if (this.lever > 1 && more > 0 && (pull.downs += more) >= PULL.downs) {
      lands(2);
      Object.assign(pull, { lock: PULL.broken, downs: 0, warm: 0 });
      tells('spak', { v: 0 });
      tells('brekk', {});
      ratings.moment('broke');
      return;
    }
    if (pull.warm >= 1) { pull.lock = PULL.locks; tells('spak', { v: 0 }); } else if ((pull.quiet += delta) > PULL.quiet) tells('spak', { v: 0 });
  }

  breed(m, strain) {
    if (!this.bears(m, strain)) return;
    super.breed(m, strain);
    const { tough = 1 } = STRAINS[strain];
    if (!m.twin && m.kind.health < 9) { m.health = Math.max(1, Math.round(m.health * tough));  if (this.up.has(m)) this.up.set(m, m.health); }
  }

  get foes() {
    const all = super.foes.map((o) => { const m = this.crowd[o.id]; return { ...o, swing: this.hits(m), open: m.opened > 0 || this.dazed(m), strain: m.strain }; });
    return this.giant ? [...all, { id: 'stor', ...this.giant, hunts: true, hurt: false, pay: 1.3 }] : all;
  }

  get sight() {
    const { game, chapter } = this;
    return { live: this.live && this.fighting, ads: this.adverts > 0, state: this.part, lives: game.quest.lives, floor: this.floor, time: chapter.time, over: false, boss: Boolean(chapter.chief), dared: this.dares && this.bet === DARES.length, apes: this.apes, foes: this.foes };
  }

  // Følger med på om apen klarte det Produsenten trodde. Bare hos verten, og alle på laget får vite det.
  settle() {
    const { show, chapter, part } = this;
    const { lives } = this.game.quest;
    const was = this.held ?? { part, lives, floor: this.floor };
    this.held = { part, lives, floor: this.floor };
    const { now, safe } = this.pot;
    const put = (n, s) => { if (n === now && s === safe) return; const d = { n, s }; show.room.tell('tv', { a: 'gjor', k: 'pott', ...d }); this.does('pott', d); show.together.basket.stake = Math.min(POT, s); };
    if (this.floor < was.floor) { this.hurt = false; put(0, 0); return; } // en ny kamp
    if (part === 'slag' && was.part !== 'slag') this.hurt = false;
    if (lives < was.lives && was.part === 'slag') { this.hurt = true; if (lives <= 0) put(0, safe); }
    if (was.part !== 'slag' || part !== 'premie') return;
    const { book } = show.ratings;
    const won = this.hurt ? 0 : DARES[this.bet - 1].pays;
    if (won) { show.reward(COINS[this.bet - 1]); book.h = Math.max(book.h ?? 0, this.bet); if (this.bet === DARES.length) show.ratings.moment('dared'); }
    if (chapter.chief) put(0, safe + now + won); else put(now + won, safe);
    book.p = this.pot.now + this.pot.safe;
  }

  // Bare hos verten.
  judged(k) {
    const { game, show } = this;
    if (k === 'sats' || k === 'flytt' || k === 'spak') return;
    show.ratings.did(k, { lives: game.quest.lives, left: 99, chased: this.awake.some((m) => m.attack), loud: power(this.kit, 'jubel', 'loud') });
    if (k === 'reklame') show.reward(power(this.kit, k, 'pays'));
  }

  update(delta) {
    const { chapter, show } = this;
    // Et monster som er felt, tar ikke mutasjonen med seg til neste gang det reiser seg.
    for (const m of this.crowd) if ((m.strain || m.post) && this.rests(m)) m.strain = m.aura = m.bred = m.post = null;
    super.update(delta);
    if (this.rage > 0 && (this.rage -= delta) <= 0) this.calm();
    const { floor } = this;
    if (floor < this.wave) Object.assign(this, { gifts: 0, next: null, bred: null, extra: 0 }); // en ny kamp
    if (floor > this.wave) {
      this.bred = this.next?.s ? { s: this.next.s, left: BRED(floor) } : null;
      this.starts?.(this.next);
      Object.assign(this, { cast: this.next?.v ?? [], called: 0, due: 0, swollen: 0 }); // gladiator.js har satt antallet på nytt
      this.spots = { ...this.places };
      Object.assign(this, { extra: 0, next: null });
      for (const m of [...this.up.keys()]) if (!this.awake.includes(m)) this.up.delete(m); // en som var her fra før, tar ikke mutasjonen fra bølgen
    }
    this.wave = floor;
    if (this.fought && !this.fighting) Object.assign(this, { places: {}, once: [] });
    this.fought = this.fighting;
    if (!show.mine) return;
    if (this.dares) { this.settle(); this.pulls(delta); }
    // De første som reiser seg, er de muterte.
    const { awake, up, bred } = this;
    for (const m of awake) {
      if (up.has(m)) continue;
      up.set(m, m.health);
      m.post = this.dares && POSTED.includes(m.name) && this.spots?.[m.name] ? { x: m.hunter.x, z: m.hunter.z } : null;
      const { book } = show.ratings;
      if (Object.hasOwn(FOES, m.name) && !(book.k ??= []).includes(m.name)) book.k.push(m.name); // hvem som har vært på scenen
      if (!(bred?.left > 0) || !this.bears(m, bred.s)) continue;
      bred.left--;
      const d = { i: this.crowd.indexOf(m), s: bred.s };
      show.room.tell('tv', { a: 'gjor', k: 'avl', ...d });
      this.does('avl', d);
    }
    for (const m of [...up.keys()]) if (!awake.includes(m) && this.rests(m)) up.delete(m);
  }

  dispose() {
    this.lever = 0;
    this.calm();
    if (this.chapter.booker === this) this.chapter.booker = null;
    super.dispose();
  }
}
