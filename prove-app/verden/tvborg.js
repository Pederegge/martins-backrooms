// Det Produsenten kan gjøre i Build to survive: velge hvem som kommer i neste bølge, mutere dem, sende inn flere, og hjelpe med skrapjern og en ekstra kokosnøtt. Se tvsjef.js og tvarena.js.
// Bølgen veier like mye som uten Produsenten. Monstrene han velger, tar plassen til noen av de andre, og det er aldri flere oppe samtidig enn horde.js sier.
import * as THREE from 'three';
import { CORE, LANES, SLOTS } from './borg.js';
import { number, short } from './fellesskap.js';
import { BREEDS as FOES } from './horde.js';
import { GEAR, SHAPES } from './borgliste.js';
import { BUILD_OPENS, BuildRatings } from './seertall.js';
import { Drops } from './tvbananer.js';
import { STRAINS, power } from './tvting.js';
import { ACTS, BREEDS, PICKS, Studio as Arena, WAITS, costOf } from './tvarena.js';

// Nivåene Produsenten velger før den første bølgen. Hvor mye de tåler, hvor fort de går, og hvor mye mer seerne heier.
export const LEVELS = [{ tough: 0.8, haste: 0.94, worth: 0.8 }, { tough: 1, haste: 1, worth: 1 }, { tough: 1.25, haste: 1.05, worth: 1.2 }, { tough: 1.55, haste: 1.1, worth: 1.45 }, { tough: 1.9, haste: 1.15, worth: 1.75 }];
const GOAL = 5;                  // bølgen natta er vunnet etter
const { neste, klar, mutant, en, raseri, skall, reklame, jubel } = ACTS;
const ALL = { neste, klar, mutant, en, raseri, skall, reklame, jubel, niva: { cost: 0, wait: 0.3 }, bygg: { cost: 0, wait: 0.3 }, opp: { cost: 0, wait: 0.3 }, selg: { cost: 0, wait: 0.6 }, tips: { cost: 30, wait: 15 }, nott: { cost: 45, wait: 25 } };
const OWN = ['vanlig', 'liten', 'kryper', 'stor']; // dem kan alle sende
const EARLY = 2;                 // så mange bølger før de ellers kommer, kan de velges
const SHARE = 0.4;               // så stor del av bølgen er dem Produsenten valgte
const MAD = 1.3;                 // så mye fortere går de når de er sinte
const AFTER = 3;                 // sekunder etter en bølge der den teller som nettopp vunnet
const REACH = 7;                 // så nær en plass må man trykke, i meter
const BY = 3.2;                  // meter fra stien et bananskall kan ligge
const NUT = 10;                  // health i overlev.js for hver nøtt
const NUTS = 10;
const SPILLS = [2, 0.6];         // minst så mange bananer ligger igjen etter et monster tårnene tok, og ellers så stor del av det det betaler
const NEAR = [1.5, 0.8];         // så nær må du være for å ta dem, i meter: kroppen og hånden
const [GRID, WIDE, YARD] = [2, 3, 13]; // kartet: ruter på to meter, så bred er stien, og så stor plassen rundt reiret

export class Studio extends Arena {
  constructor(show, chapter) {
    super(show, chapter);
    Object.assign(this, { was: this.fighting, since: 99, drops: new Drops(show.game.scene, (x, z) => this.high(x, z)), dropped: 0 });
    chapter.horde.booker = this;
    show.ratings.worth = LEVELS[this.level - 1].worth;
  }

  get Judge() { return BuildRatings; }
  get opens() { return BUILD_OPENS; }
  get all() { return ALL; }
  get far() { return 200; }

  get horde_() { return this.chapter.horde?.foes ?? []; }
  get crowd() { return this.horde_.map((f) => f.m); }
  get awake() { return this.horde_.filter((f) => f.there).map((f) => f.m); }
  foe(m) { return this.horde_.find((f) => f.m === m); }
  daze(m, seconds) { const f = this.foe(m); f.stun = Math.max(f.stun, seconds); f.act = null; }
  dazed(m) { return this.foe(m).stun > 0; }
  hits(m) { const { act } = this.foe(m); return Boolean(act?.player || act?.stone); }
  rests(m) { return !this.foe(m).up; }
  whole(m) { const f = this.foe(m); return Math.round(100 * Math.max(0, Math.min(1, f.life / (f.full || 1)))); }

  get level() { return this.chapter.horde.stage?.v ?? 2; }
  get early() { const { waves, state, over } = this.chapter; return !waves && state === 'pause' && !over; }

  // Stien Produsenten pekte på. Monsteret kommer der.
  lane(kind) { const at = this.places[kind]; return at ? this.nearest(at[0], at[1]) : null; }
  nearest(x, z) { return LANES.map((l, i) => [i, l.along(x, z).off]).sort((a, b) => a[1] - b[1])[0][0]; }
  landingAt(x, z) { if (!(x > 0 || z > 0)) return null; const { x: a, z: b } = LANES[this.nearest(x, z)].at(LANES[this.nearest(x, z)].long - 1); return { x: short(a), z: short(b) }; }

  // Det som står på en plass, og hva som kan gjøres med det.
  built(s) {
    const { defence } = this.chapter;
    const next = defence.cards(s).filter((c) => !['ned', 'full'].includes(c.key));
    return [short(s.x), short(s.z), s.kind, s.level, s.kind === 'wall' ? Math.round(100 * Math.max(0, Math.min(1, s.health / defence.power(s)))) : 100, defence.slots.indexOf(s), next[0]?.price ?? 0, defence.worth(s), next.length > 1 ? next.map((c) => c.key) : 0];
  }

  get ground() { return 'overlev'; }
  get part() { const { state, over } = this.chapter; return state === 'bølge' && !over ? 'slag' : this.since < AFTER ? 'premie' : 'pause'; }
  get floor() { return this.chapter.waves + (this.fighting ? 1 : 0); }
  get left() { return this.chapter.horde.left; }
  get fallen() { return this.chapter.horde.felled; }
  get nuts() { return this.chapter.nuts; }
  get live() { const { game, chapter } = this; return !game.travelling && !chapter.over && !chapter.after && !chapter.lesson; }
  get giant() { return null; }
  get bossy() { return false; }
  get dares() { return false; }
  get waits() { return WAITS[0]; }

  open(kind) {
    if (!FOES[kind] || FOES[kind].boss) return 99;
    if (!OWN.includes(kind) && !this.kit[`a_${kind}`]) return 1;
    const from = (FOES[kind].from ?? 1) - EARLY;
    return this.chapter.waves + 1 < from ? from : 0;
  }

  // Tiden i chapter heter noe annet her.
  get state() {
    const { chapter } = this;
    const { horde, defence } = chapter;
    const all = super.state;
    for (const row of all.m) row.push(horde.foes[row[6]]?.loot ?? 0);
    return {
      ...all, t: Math.floor(chapter.played),
      x: {
        ...all.x, w: Math.max(0, Math.ceil(chapter.left)), b: (chapter.waves + 1) % 5 === 0 ? 1 : 0, h: null, k: Object.fromEntries(Object.keys(FOES).map((k) => [k, this.open(k)])),
        j: this.drops.rows, // bananer som ligger på bakken: [nummer, x, z, hvor mange]
        g: [this.nuts, horde.loot, Math.floor(chapter.bananas)], // nøttene som er igjen, dem som bæres bort nå, og pungen
        d: defence.slots.filter((s) => s.kind && !s.bench).map((s) => this.built(s)), // sted, slag, nivå, helse, plassen, prisen for neste nivå, det man får igjen, og valgene på det siste nivået
        o: Object.fromEntries(Object.entries(GEAR).map(([k, g]) => [k, g.price])),
        l: [this.level, this.early ? 1 : 0],
        q: (chapter.tide ?? []).flatMap((c, lane) => Object.entries(c ?? {}).map(([k, n]) => [k, n, lane])), // hvem som kommer, hvor mange og på hvilken sti
      },
    };
  }

  // Stiene, reiret og plassen rundt. Resten av jungelen er ikke med.
  get map() {
    const near = (x, z) => Math.hypot(x - CORE.x, z - CORE.z) < YARD || LANES.some((l) => l.along(x, z).off < WIDE);
    const ends = LANES.flatMap((l) => l.points);
    const [x0, y0] = [Math.min(CORE.x - YARD, ...ends.map((p) => p[0])), Math.min(CORE.z - YARD, ...ends.map((p) => p[1]))].map((n) => Math.floor(n / GRID) - 1);
    const [x1, y1] = [Math.max(...ends.map((p) => p[0])), Math.max(CORE.z + YARD, ...ends.map((p) => p[1]))].map((n) => Math.ceil(n / GRID) + 1);
    const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
    const f = Array.from({ length: w * h }, (_, i) => (near((x0 + (i % w) + 0.5) * GRID, (y0 + Math.floor(i / w) + 0.5) * GRID) ? 1 : 0)).join('');
    return { g: this.ground, e: this.floor, x0, y0, w, h, u: null, f, v: '0'.repeat((w + 1) * h), o: '0'.repeat(w * (h + 1)), c: [CORE.x, CORE.z], l: LANES.map((l) => l.points), i: SLOTS.map((s) => [short(s.x), short(s.z), SHAPES[s.shape].n, s.high ? 1 : 0]) };
  }

  // --- Bølgen ---

  // Hvem som kommer når Produsenten har valgt: noen av de andre går ut, så det til sammen blir like tungt.
  mixed(list) {
    const v = this.next?.v ?? [];
    if (!v.length) return list;
    const cost = (k) => FOES[k].cost;
    const all = list.reduce((n, k) => n + (FOES[k].boss ? 0 : cost(k)), 0);
    const [mine, rest] = [[], [...list]];
    for (let i = 0, sum = 0; sum < SHARE * all || i < v.length; i++) { const k = v[i % v.length]; mine.push(k); sum += cost(k); }
    let out = mine.reduce((n, k) => n + cost(k), 0);
    for (let i = rest.length - 1; i > 0 && out > 0; i -= 2) if (!FOES[rest[i]].boss) out -= cost(rest.splice(i, 1)[0]);
    // De kommer spredt utover bølgen, den første tidlig.
    const step = Math.max(1, Math.floor((rest.length + mine.length) / mine.length));
    mine.forEach((k, i) => rest.splice(Math.min(1 + i * step, rest.length), 0, k));
    const boss = rest.filter((k) => FOES[k].boss);
    return [...rest.filter((k) => !FOES[k].boss), ...boss];
  }

  plan(k, x, z, strain = null, list = null, boss = null, on = null, kind = null) {
    const { chapter } = this;
    if (k === 'neste') {
      const v = [...new Set(Array.isArray(list) ? list : [])].filter((o) => Object.hasOwn(FOES, o)).slice(0, PICKS);
      if (v.some((o) => this.open(o))) return 'Not that one yet';
      if (!v.length && !strain) return 'Pick a monster first';
      const { v: had = [], s: bred = null } = this.next ?? {};
      const at = this.landingAt(x, z);
      const p = v.map((o) => (at && o === v.at(-1) && !had.includes(o) ? [at.x, at.z] : this.places[o] ?? 0));
      return { v, s: strain, b: null, p, cost: v.filter((o) => !had.includes(o)).reduce((n, o) => n + costOf(o), 0) + (strain && strain !== bred ? BREEDS[strain] : 0) };
    }
    if (k === 'niva') { const v = Math.round(Number(list)); return !this.early ? 'Only before the first wave' : v >= 1 && v <= LEVELS.length ? { v } : 'Not that one'; }
    if (['bygg', 'opp', 'selg'].includes(k)) return this.crafts(k, x, z, on, kind);
    if (k === 'klar') return chapter.state === 'pause' && !chapter.lesson && !chapter.offer ? {} : 'Not right now';
    if (!this.live) return 'Not right now';
    if (k === 'tips') return { l: power(this.kit, k, 'gives') };
    if (k === 'nott') {
      if (chapter.health > (NUTS - 1) * NUT || this.nuts >= NUTS) return 'The nest is full';
      return this.gifts >= this.most ? `One coconut every ${power(this.kit, 'nott', 'floor') > 1 ? 2 : 3} waves` : {};
    }
    if (k === 'en') {
      if (!this.fighting) return 'Wait for the next wave';
      if (this.extra >= power(this.kit, 'en', 'more')) return 'That is enough for one wave';
      const [own] = Array.isArray(list) ? list : [];
      const n = Object.hasOwn(FOES, own ?? '') ? own : 'vanlig';
      return this.open(n) ? 'Not that one yet' : { n, ...this.landingAt(x, z), cost: costOf(n) };
    }
    if (k === 'skall') {
      const at = LANES.map((l) => ({ l, ...l.along(x, z) })).sort((a, b) => a.off - b.off)[0];
      if (at.off > BY || at.s < 3) return 'Tap on one of the paths';
      const most = power(this.kit, k, 'most');
      if (this.peels.length >= most) return most > 1 ? `Only ${most} at a time` : 'One at a time';
      const spot = at.l.at(at.s); // midt på stien, så noen faktisk går på det
      return { x: short(spot.x), z: short(spot.z), l: power(this.kit, k, 'stun') };
    }
    return super.plan(k, x, z, strain, list, boss, on);
  }

  // Å bygge, forbedre og selge. Skrapjernet er spillerens, og det er de som tjener dem.
  crafts(k, x, z, on, kind) {
    const { chapter } = this;
    const { defence } = chapter;
    if (chapter.over || chapter.after) return 'Not right now';
    if (k === 'bygg') {
      if (!Object.hasOwn(GEAR, kind ?? '')) return 'Not that one';
      const { shape } = GEAR[kind];
      const spots = defence.slots.filter((s) => s.shape === shape).map((s) => ({ s, far: Math.hypot(s.x - x, s.z - z) })).sort((a, b) => a.far - b.far);
      if (!(spots[0].far < REACH)) return { sti: 'Tap on a square on the path', leir: 'Tap on a tent by the nest' }[shape] ?? 'Tap on a tower circle';
      const free = spots.find((o) => !o.s.kind && o.far < REACH);
      if (!free) return 'Something is there already';
      const card = defence.cards(free.s).find((c) => c.key === kind);
      return !card.can ? (card.price ? 'Not enough scrap' : card.note) : { i: defence.slots.indexOf(free.s), t: kind, x: short(free.s.x), z: short(free.s.z) };
    }
    const s = defence.slots[on];
    if (!s?.kind || s.bench) return 'Nothing is built there';
    if (k === 'selg') return { i: on };
    const next = defence.cards(s).filter((c) => !['ned', 'full'].includes(c.key));
    const card = next.find((c) => c.key === kind) ?? next[0];
    return !card ? 'It is as strong as it gets' : card.can ? { i: on, t: card.key } : 'Not enough scrap';
  }

  get most() { return 1 + Math.floor(Math.max(0, this.floor - 1) / (power(this.kit, 'nott', 'floor') > 1 ? 2 : 3)); }

  // Kjempen tåler bare det som ikke endrer størrelsen.
  bears(m, s) { const f = this.foe(m); return Boolean(f?.there) && m.strain !== s && (!f.breed.boss || ['lyser', 'gull'].includes(s)); }

  // --- Det som skjer, likt hos alle på laget. Den som leder laget, styrer bølgen ---

  does(k, d) {
    const { chapter, game } = this;
    const { horde } = chapter;
    const leads = !chapter.net.follows;
    if (k === 'slipp') { this.drops.add(number(d.n, 0, 1e6), number(d.x, 0, this.far), number(d.z, 0, this.far), number(d.l, 1, 20)); return; }
    if (k === 'hentet') {
      const o = this.drops.take(d.n);
      if (!o) return;
      if (leads) { chapter.bananas += o.much; chapter.net.stated = 0; }
      chapter.marks.show(new THREE.Vector3(o.x, o.y + 0.7, o.z), `+${o.much}`, '#ffe27a', game.head);
      game.sound?.from('ping', [o.x, o.y, o.z], { level: 0.7, reach: 8 });
      return;
    }
    if (k === 'neste') { super.does(k, { ...d, v: (Array.isArray(d.v) ? d.v : []).filter((o) => Object.hasOwn(FOES, o)), b: null }); if (chapter.state === 'pause') chapter.tally(); return; }
    if (k === 'niva') {
      const v = Math.round(number(d.v, 1, LEVELS.length, 2));
      horde.stage = { v, ...LEVELS[v - 1] };
      this.show.ratings.worth = LEVELS[v - 1].worth;
      game.say(`The TV boss picked\nLEVEL ${v} of ${LEVELS.length}`, 3);
      return;
    }
    if (['bygg', 'opp', 'selg'].includes(k)) {
      // Bare den som er verten for sendingen, kjøper. De andre på laget får vite det av den som leder.
      const s = chapter.defence.slots[d.i];
      if (!this.show.mine || !s) return;
      const card = chapter.defence.cards(s).find((c) => c.key === (k === 'selg' ? 'ned' : d.t));
      if (card) chapter.defence.buy(s, card);
      return;
    }
    if (k === 'en') {
      this.extra++;
      if (d.x > 0) this.places[d.n] = [d.x, d.z];
      if (leads && Object.hasOwn(FOES, d.n) && chapter.state === 'bølge') horde.queue.unshift(d.n);
      game.sound?.once('horn');
      game.say('The TV boss sent\none more!', 3);
      return;
    }
    if (k === 'raseri') {
      this.rage = number(d.l, 3, 15, 8);
      horde.mad = MAD;
      for (const m of this.awake.slice(0, 2)) m.voice?.once?.('uhyre', 0.8, undefined, 0.8);
      game.say('The TV boss made\nthem ANGRY!', 3);
      return;
    }
    if (k === 'tips') {
      const much = Math.round(number(d.l, 0, 60, 20));
      if (leads) { chapter.bananas += much; chapter.net.stated = 0; }
      chapter.marks.show(new THREE.Vector3(chapter.core.x, chapter.core.h + 2.4, chapter.core.z), `+${much}`, '#ffe27a', game.head);
      game.sound?.once('ping');
      game.say(`The TV boss sent\n${much} scrap!`, 3);
      return;
    }
    if (k === 'nott') {
      this.gifts++;
      if (leads) { chapter.health = Math.min(NUTS * NUT, chapter.health + NUT); chapter.net.stated = 0; }
      const { x, z, h } = chapter.core;
      chapter.homing.push({ x: x + 3, y: h + 9, z: z + 3, time: 0 }); // den faller ned i reiret
      game.sound?.once('nokkel');
      game.say('The TV boss dropped\na golden coconut!', 3);
      return;
    }
    if (k === 'skall') { this.put(k, number(d.x, 0, this.far), number(d.z, 0, this.far), number(d.l, 1, 9, 3)); return; }
    if (k === 'jubel') { game.sound?.once('jubel'); return; }
    super.does(k, d);
  }

  // Et tårn tok monsteret, og noen av bananene det hadde, ligger igjen. Den som er på bakken må hente dem.
  spills(foe) {
    if (!this.show.mine || this.chapter.net.follows) return;
    this.tells('slipp', { n: ++this.dropped, x: short(foe.x), z: short(foe.z), l: Math.max(SPILLS[0], Math.round(SPILLS[1] * foe.breed.pays)) });
  }

  tells(k, more) { this.show.room.tell('tv', { a: 'gjor', k, ...more }); this.does(k, more); }

  // Er noen nær nok til å ta dem?
  fetches() {
    if (!this.show.mine || this.chapter.net.follows || !this.drops.list.length) return;
    const { game, chapter } = this;
    const apes = [game.head, ...chapter.net.players.filter((p) => !p.away)];
    const hands = game.inVR ? Object.values(game.hands()).map((h) => h.position) : [];
    for (const o of [...this.drops.list]) if (apes.some((p) => Math.hypot(p.x - o.x, p.z - o.z) < NEAR[0]) || hands.some((p) => p.distanceTo(o) < NEAR[1])) this.tells('hentet', { n: o.n });
  }

  gate() { const { chapter } = this; if (chapter.state === 'pause' && !chapter.lesson && !chapter.net.follows) chapter.left = Math.min(chapter.left, WAITS[1]); }
  get set() { return false; } // her er pausen til for å bygge, så den kortes ikke av at porten er full
  calm() { if (this.chapter.horde) this.chapter.horde.mad = 1; this.rage = 0; }

  breed(m, strain) {
    if (!this.bears(m, strain)) return;
    const f = this.foe(m);
    Object.assign(m, { strain, bred: null });
    this.shapes(m);
    this.game.spark?.(f.middle(), 16);
    m.voice?.once?.('uhyre', 0.9, undefined, STRAINS[strain].pitch);
    const { tough = 1, more } = STRAINS[strain];
    f.quick = more.chase ?? 1;
    if (!f.breed.boss && !this.chapter.net.follows) { f.life *= tough; f.full *= tough; }
  }

  get foes() { return this.awake.map((m) => ({ id: this.crowd.indexOf(m), x: m.hunter.x, z: m.hunter.z, hunts: Boolean(this.foe(m).angry || this.foe(m).loot), swing: this.hits(m), open: this.dazed(m), strain: m.strain, hurt: false, pay: STRAINS[m.strain]?.pay ?? 1 })); }

  get sight() {
    const { chapter } = this;
    return { live: this.live && this.fighting, ads: this.adverts > 0, state: this.part, lives: this.nuts, carried: chapter.horde.loot, won: chapter.waves >= GOAL && this.nuts > 0, level: this.level, floor: this.floor, time: chapter.played, over: chapter.over, boss: false, apes: this.apes, foes: this.foes };
  }

  judged(k) {
    this.show.ratings.did(k, { lives: this.nuts, left: 99, chased: this.awake.some((m) => this.hits(m)), loud: power(this.kit, 'jubel', 'loud') });
    if (k === 'reklame') this.show.reward(power(this.kit, k, 'pays'));
  }

  update(delta) {
    this.since += delta;
    const now = this.fighting;
    if (this.was && !now && !this.chapter.over) this.since = 0;
    this.was = now;
    super.update(delta);
    this.drops.update(delta);
    this.fetches();
  }

  dispose() {
    this.drops.dispose();
    const { horde } = this.chapter;
    if (horde?.booker === this) horde.booker = null;
    super.dispose();
  }
}
