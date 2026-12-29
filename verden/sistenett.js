// Sisten med de andre i jungelen, over nett. Den som slår på tromma først, leder: hos den kjøres reglene og apene, og de andre viser det samme.
// Alle som står ved tromma når den går, er med. Kommer du senere, er du med og jakter. De andre i jungelen ser leken, men er ikke med.
// De som er rene, setter avtrykk på steinene, og også det er det den som leder, som avgjør.
// Den som tar noen, sier fra til den som leder, og den avgjør. Går lederen, tar den neste over der leken er. Uten andre i jungelen gjør filen ingenting, se sisten.js.
// I en åpen jungel kan meldingene komme fra hvem som helst, så alt som kommer inn, sjekkes.
import * as THREE from 'three';
import { number, short } from './fellesskap.js';
import { PLAYERS, PALS as COMPANIONS, gap, wrap } from './medspillere.js';
import { play } from './oppgaver.js';
import { clock as mmss } from './smaatt.js';
import { DRUM, HEAD, PALS, ROUND, SAFE } from './sisten.js';
import { EVERY, MANY } from './sistesteiner.js';
import { lagoonAt } from './villmark.js';

const KIND = 'sisten';
const PLACE = 'jungel';
const GATHER = 15;                 // sekunder de andre har på å komme til tromma
const BRIEF = 3;                   // er alle som er her med, begynner den så snart
const BESIDE = 4.5;                // så nær tromma må du stå for å bli med, i meter
const TOTAL = 7;                   // apene fyller på til dere er så mange
const [MOVES, STATE] = [0.1, 0.5]; // sekunder mellom hver gang lederen sier hvor apene er, og hvordan det står
const QUIET = 3;                   // sekunder uten et ord fra lederen før den neste tar over
const TURN = 0.8;                  // og så lenge til for hver som står bak i køen
const LOST = 8;                    // så lenge før de som bare ser på, slutter å vente
const REACHES = 3.5;               // meter mellom to som tar hverandre. Med litt etterslep, men ikke tvers over jungelen
const TELLS = 30;                  // en du ikke kjenner, må være så nær tromma for å få vite at leken begynner
const FAR = 500;                   // alt utenfor er tull
const POINTS = 30;                 // sekunder leken må ha vart før den gir poeng
const [WASH, DRY] = [1, 5];          // sekunder i vannet før malingen er av, og så lenge etterpå du ikke kan tas
const SHALLOW = 0.9;               // er øynene høyere enn dette over vannet, er du ikke uti
const STAGES = ['samles', 'teller', 'jakt'];
const NAMES = new Set([...PLAYERS, ...COMPANIONS].map((p) => p.name));
// Det apene gjør, slik det sendes. De som klatrer og hopper, følger bare stedene.
const ACTS = { count: Infinity, hop: 1.3, stumble: 0.8, point: 2, pant: Infinity, search: Infinity, press: Infinity, grab: 0.54 };
const CLIMBS = ['scale', 'shin', 'leap'];
const spot = (...a) => a.every((v) => Number.isFinite(v) && Math.abs(v) < FAR);
const both = (list) => (list.length > 2 ? `${list.slice(0, 2).join(', ')} and ${list.length - 2} more` : list.join(' and '));

// En annen som er med.
class Pal {
  constructor(net, seat) { Object.assign(this, { net, seat, human: true, red: false, washes: false, dry: 0, gone: false, safe: SAFE, lost: 0, feet: 0, due: 0, at: new THREE.Vector3(0, -900, 0) }); }

  get guest() { return this.net.game.together.guests.get(this.seat); }
  get name() { return this.net.room.nameOf(this.seat); }
  get head() { return this.guest?.head ?? this.at; }
  get x() { return this.head.x; }
  get z() { return this.head.z; }
  get chimp() { return { ground: this.feet }; }
  get sheltered() { return !this.red && (this.dry > 0 || (this.safe > 0 && this.net.tag.camped(this.head))); }

  update(delta) {
    const { net: { tag, stage } } = this;
    this.dry -= delta;
    this.lost = this.net.sees(this.seat) ? 0 : this.lost + delta;
    if ((this.due -= delta) < 0) { this.due = 0.2; this.feet = tag.ways.floor(this.x, this.z, this.head.y - 0.9); }
    if (stage === 'jakt' && !this.red && tag.camped(this.head)) this.safe -= delta;
    this.show(this.red);
  }

  // Malingen er et håndavtrykk over hodet. Kroppen skifter ikke farge.
  show(on) {
    const { guest } = this;
    const seen = Boolean(on && guest?.shown);
    if (seen) this.print ??= this.net.tag.handprint();
    if (this.print) {
      this.print.visible = seen;
      if (seen) this.print.position.copy(guest.plate.position).add({ x: 0, y: 0.26, z: 0 });
    }
  }

  dispose() { this.gone = true; this.show(false); this.print?.removeFromParent(); this.print = null; }
}

export class TagNet {
  constructor(tag) {
    const { game } = tag;
    const { room } = game.together;
    // stage er hvor langt leken er kommet, og tom når ingen leker. member er om du er med, og leader plassen til den som leder.
    Object.assign(this, { tag, game, room, stage: '', member: false, leads: false, leader: null, term: 0, round: 0, pals: new Map(), rows: new Map(), names: [], own: null, silence: 0, streamed: 0, stated: 0, asked: 0, followed: 0, skipped: 0, told: 0, caughts: 0, washes: false, wet: 0, dry: 0, turns: new Map() });
    this.off = [
      room.hear(KIND, (d, seat) => { if (this.live && d && typeof d === 'object') this.take(d, seat); }),
      room.on('borte', ({ seat }) => this.lose(seat)),
      room.on('kom', () => { this.stated = 0; }),
      room.on('ut', () => { if (!this.leads) this.stop(); }),
    ];
  }

  // Kan vi leke med andre her? Ikke i modusene som også er i jungelen, og ikke mens historien begynner.
  get live() { return this.room.inside && this.game.bane.key === PLACE && !this.tag.chapter.first && !this.tag.chapter.story; }
  get on() { return this.member; }
  // Viser apene det samme som hos en annen? Da finner de ikke på noe selv.
  get mirrors() { return Boolean(this.stage && this.stage !== 'samles' && !this.leads && (this.member || !this.tag.on)); }

  sees(seat) { const g = this.game.together.guests.get(seat); return Boolean(g && g.map === PLACE && !g.hidden && !g.away && g.snaps.length); }
  get others() { return [...this.room.people.keys()].filter((seat) => this.sees(seat)); }

  get beside() { const { head } = this.game; return Math.hypot(head.x - DRUM.x, head.z - DRUM.z) < BESIDE && Math.abs(head.y - this.tag.drum.position.y) < 4; }
  // Holder du på med noe annet, blir du ikke dratt med.
  get free() { const { chapter } = this.tag; return !this.tag.on && !chapter.race?.on && !chapter.course?.on && !chapter.hut.on && !chapter.top.open && !this.game.trip; }

  // Den som er med, på den måten den sendes: apene med navn, og menneskene med plassen i rommet.
  id(who) { return who === null ? this.room.seat : who.human ? who.seat : who.name; }
  find(id) { return id === this.room.seat ? null : typeof id === 'number' ? this.pals.get(id) : this.tag.bots.find((b) => b.name === id); } // undefined når den ikke er her
  nameOf(id) { return typeof id === 'number' ? this.room.nameOf(id) : id; }
  known(id) { return id === this.room.seat || (typeof id === 'number' ? this.room.people.has(id) : NAMES.has(id)); }

  say(words, seconds) { this.game.say(words, seconds); }
  tell(a, more = {}, to) { if (this.room.inside && !this.room.alone) this.room.tell(KIND, { a, ...more }, to); }

  get lines() {
    if (!this.member) return null;
    const { tag } = this;
    if (this.stage === 'samles') return ['Starts in', `${Math.max(0, Math.ceil(tag.left))} s`];
    return tag.board(this.stage === 'teller' ? Math.ceil(Math.max(0, tag.left)) : Math.max(0, Math.ceil(ROUND - tag.clock2)));
  }

  // --- Tromma ---

  // Du slo på tromma. Svarer nei når du er alene her, og da er det leken i sisten.js.
  beat() {
    const { tag } = this;
    if (!this.member && tag.on) return false;
    if (!this.stage && (!this.live || !this.others.length)) return false;
    if (this.member) { if (this.stage !== 'samles') this.say('Stop the game\nin the menu.', 2.5); return true; }
    if (this.stage) { this.skipped = 0; this.ask(); return true; }
    if (tag.bots.length < 1 && !tag.fetched) return false;
    Object.assign(this, { stage: 'samles', member: true, leads: true, leader: this.room.seat, term: this.term + 1, round: 1 + Math.floor(Math.random() * 1e6), stated: 0, names: [] });
    tag.left = GATHER;
    this.say('The game starts soon.\nWait for the others here!', 4);
    tag.chapter.quest.refresh();
    return true;
  }

  // Ber om å bli med.
  ask() {
    if (this.asked > 0 || !this.free) return;
    this.asked = 1;
    this.tell('med', {}, this.leader);
  }

  // --- Hos den som leder ---

  begin() {
    const { tag, room } = this;
    this.stage = 'teller';
    const humans = 1 + this.pals.size;
    const many = Math.max(0, Math.min(PALS, TOTAL - humans));
    // Vennene dine fra historien er med først.
    const sorted = [...tag.bots].sort((a, b) => (b.who.pal !== undefined) - (a.who.pal !== undefined));
    sorted.forEach((b, i) => { b.out = i >= many; });
    const bots = sorted.slice(0, many);
    this.names = bots.map((b) => b.name);
    // De som har begynt færrest ganger, begynner.
    const all = [room.seat, ...this.pals.keys(), ...this.names].map((id) => [this.turns.get(id) ?? 0, Math.random(), id]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , id]) => id);
    const first = all.slice(0, all.length > 11 ? 3 : all.length > 5 ? 2 : 1);
    for (const id of first) this.turns.set(id, (this.turns.get(id) ?? 0) + 1);
    tag.you = first.includes(room.seat);
    tag.first = bots.filter((b) => first.includes(b.name));
    for (const [seat, p] of this.pals) Object.assign(p, { red: first.includes(seat), washes: !first.includes(seat), dry: 0, safe: SAFE });
    this.start(!tag.you);
    tag.ready(bots);
    this.announce(first);
    this.stated = 0;
  }

  // En runde begynner her. washes er om du kan vaske deg senere.
  start(washes) { Object.assign(this, { washes, wet: 0, dry: 0 }); }

  // Et avtrykk er satt på stein nummer i. who er null for deg.
  pressed(i, who) {
    if (!this.leads) { this.tell('trykk', { i }, this.leader); return; }
    const { tag } = this;
    if (this.stage !== 'jakt' || tag.stones.has(i) || (who ? who.red : tag.you)) return;
    const w = this.id(who);
    this.tell('merke', { i, w });
    this.marked(i, w);
    if (tag.stones.all) this.end('stein', this.clear);
  }

  // De som ikke har maling på seg.
  get clear() { const { tag } = this; return [...(tag.you ? [] : [this.room.seat]), ...tag.runners.map((r) => this.id(r))]; }

  // Noen er tatt. who og by er null for deg. by er undefined når ingen gjorde det.
  caught(who, by) {
    if (!this.leads) { // hos de andre er det den som leder, som avgjør. Hånden kjenner det med en gang
      if (this.asked > 0) return;
      this.asked = 0.4;
      this.game.shudder?.(0.5, 60);
      this.tell('tok', { w: this.id(who) }, this.leader);
      return;
    }
    if (who ? who.red : this.tag.you) return;
    const [w, b] = [this.id(who), by === undefined ? -1 : this.id(by)];
    this.tell('tatt', { w, b });
    this.falls(w, b);
    this.check(w);
  }

  // Er det over?
  check(last = null) {
    const { tag } = this;
    const runners = [...(tag.you ? [] : [null]), ...tag.runners];
    if (!runners.length) this.end('alle', last === null ? [] : [last]);
    else if (!tag.you && !tag.hunters.length) this.caught(runners[Math.floor(Math.random() * runners.length)], undefined); // den som jaktet, gikk
  }

  end(k, l) { this.tell('slutt', { k, l: l.slice(0, 40) }); this.over(k, l); }

  // En som er med, tar en annen. Lederen ser etter at det kan stemme.
  took(id, seat) {
    const by = this.pals.get(seat);
    const who = this.find(id);
    if (this.stage !== 'jakt' || !by?.red || who === undefined || who === by || who?.out) return;
    if (who ? who.red || who.sheltered : this.tag.you || this.tag.sheltered) return;
    const at = this.tag.body(who);
    if (gap(by, at) > REACHES || Math.abs(by.head.y - 0.75 - at.high) > REACHES) return;
    this.caught(who, by);
  }

  // En annen har holdt hånden på en stein. Står den der?
  presses(i, seat) {
    const p = this.pals.get(seat);
    const s = this.tag.stones.list[i];
    if (p && s && !p.red && gap(p, s) < REACHES && Math.abs(p.head.y - 0.5 - s.at.y) < REACHES) this.pressed(i, p);
  }

  // En som var tatt, har vasket av seg malingen i lagunen.
  rinsed(seat) {
    const p = seat === this.room.seat ? null : this.pals.get(seat);
    if (this.stage !== 'jakt' || p === undefined || (p ? !p.red || !p.washes || lagoonAt(p.x, p.z) > 1.3 : !this.washes)) return;
    this.tell('ren', { w: seat });
    this.clean(seat);
  }

  // Den som ledet, er borte, og nå er det deg. Apene fortsetter der de er.
  takeOver() {
    const { tag } = this;
    Object.assign(this, { leads: true, leader: this.room.seat, term: this.term + 1, stated: 0, streamed: 0, silence: 0 });
    for (const b of tag.bots) {
      if (b.act?.name === 'copy') { b.leave(); b.chimp.ground = tag.ways.floor(b.x, b.z, b.chimp.ground + 0.3); }
      Object.assign(b, { out: !this.names.includes(b.name), trail: null, target: null, haven: null, copied: null, pause: 0, freeze: 0 });
    }
    tag.first = tag.bots.filter((b) => b.red);
    if (this.stage !== 'samles') this.check();
  }

  // Den neste i køen, når plassen seat er ute av leken.
  heir(but) { return Math.min(this.room.seat, ...[...this.pals.keys()].filter((s) => s !== but)); }

  // --- Det som kommer fra de andre ---

  take(d, seat) {
    if (d.a === 'stand') { this.stand(d, seat); return; }
    if (d.a === 'gikk') { this.lose(seat); return; }
    if (this.leads) {
      if (d.a === 'med') this.admit(seat);
      if (d.a === 'vask') this.rinsed(seat);
      if (d.a === 'trykk' && Number.isInteger(d.i)) this.presses(d.i, seat);
      if (d.a === 'tok' && this.known(d.w)) this.took(d.w, seat);
      return;
    }
    if (!this.stage || seat !== this.leader) return;
    if (d.a === 'er' && Array.isArray(d.l)) this.rows = new Map(d.l.slice(0, PALS + 3).filter((r) => Array.isArray(r) && NAMES.has(r[0]) && spot(r[1], r[2], r[3], r[4])).map((r) => [r[0], r]));
    if (d.a === 'tatt' && this.known(d.w)) this.falls(d.w, d.b === -1 || this.known(d.b) ? d.b : -1);
    if (d.a === 'merke' && Number.isInteger(d.i) && d.i >= 0 && d.i < MANY && this.known(d.w)) this.marked(d.i, d.w);
    if (d.a === 'ren' && typeof d.w === 'number' && this.known(d.w)) this.clean(d.w);
    if (d.a === 'slutt' && Array.isArray(d.l)) this.over(d.k, d.l.slice(0, 40).filter((id) => this.known(id)));
  }

  // En til vil være med.
  admit(seat) {
    if (this.pals.has(seat) || !this.sees(seat)) return;
    const p = new Pal(this, seat);
    p.red = this.stage === 'jakt';
    p.washes = true;
    this.pals.set(seat, p);
    this.stated = 0;
    if (this.stage !== 'samles') this.say(`${p.name} joined!`, 2);
    if (this.stage === 'samles' && this.others.every((s) => this.pals.has(s))) this.tag.left = Math.min(this.tag.left, BRIEF);
    this.tag.chapter.quest.refresh();
  }

  // Slik står det, sier den som leder.
  stand(d, seat) {
    if (!STAGES.includes(d.s) || !Array.isArray(d.m) || !Number.isInteger(d.t) || d.t < 0 || d.t > 1e6 || !Number.isInteger(d.n)) return;
    const newer = d.t > this.term || (d.t === this.term && seat < (this.leader ?? 99));
    if (this.stage && seat !== this.leader && !newer) return;
    if (!this.stage && d.t < this.term) return;
    const { tag, room } = this;
    const was = { stage: this.stage, member: this.member, round: this.round };
    if (this.leads) for (const b of tag.bots) if (!b.tied) b.leave();
    if (d.n !== this.round || !this.stage) this.fresh();
    Object.assign(this, { leads: false, leader: seat, term: d.t, stage: d.s, round: d.n, silence: 0, names: (Array.isArray(d.b) ? d.b : []).filter((name) => NAMES.has(name)).slice(0, PALS + 3) });
    const rows = new Map(d.m.slice(0, 24).filter((r) => Array.isArray(r) && (r[0] === room.seat || room.people.has(r[0]))).map((r) => [r[0], r]));
    if (!rows.has(seat)) rows.set(seat, [seat, 0, 0]);
    for (const [s, p] of [...this.pals]) if (!rows.has(s)) { p.dispose(); this.pals.delete(s); }
    for (const [s, [, red, safe, washes]] of rows) {
      if (s === room.seat) continue;
      if (!this.pals.has(s)) this.pals.set(s, new Pal(this, s));
      Object.assign(this.pals.get(s), { red: red === 1, washes: washes === 1, safe: number(safe, 0, SAFE) });
    }
    for (const b of tag.bots) { const at = d.r; if (Array.isArray(at)) b.red = at.includes(b.name); }
    const mine = this.skipped === d.n ? null : rows.get(room.seat);
    if (mine && !tag.on) this.member = true;
    if (!mine && this.member) { this.leaves(); this.skipped = 0; if (was.round === d.n && d.s !== 'samles') this.ask(); return; } // to ledet samtidig, og den andre visste ikke at du var med
    if (!this.member) { this.invite(d, seat); return; }
    if (d.s === 'samles') { tag.left = number(d.l, 0, GATHER); if (!was.member) this.say('You are in!\nWait here.', 2.5); tag.chapter.quest.refresh(); return; }
    if (tag.state === 'leir') { // leken begynner, eller du kom midt i den
      tag.ready([]);
      tag.you = mine[1] === 1;
      this.caughts = 0;
      this.start(mine[3] === 1);
      if (d.s === 'jakt') this.say('You have paint on you!\nWash it off in the lagoon.', 4); else this.announce([...rows].filter(([, r]) => r[1] === 1).map(([s]) => s).concat(Array.isArray(d.r) ? d.r.filter((n) => NAMES.has(n)) : []));
    }
    this.washes = mine[3] === 1;
    if (Number.isInteger(d.p) && d.p >= 0 && d.p <= EVERY) tag.stones.match(d.p);
    if (d.s === 'teller') tag.left = number(d.l, 0, HEAD);
    if (d.s === 'jakt') { if (tag.state === 'teller') this.go(); tag.clock2 = number(d.c, 0, ROUND + 5); if (mine[1] === 1 && !tag.you) tag.turnYou(); if (mine[1] === 0) tag.you = false; }
    tag.chapter.quest.refresh();
  }

  // Leken er ikke din ennå. Står du ved tromma, blir du med. Ellers får du vite om den, én gang.
  invite(d, seat) {
    if (this.skipped === d.n) return;
    if (d.s === 'samles' && this.beside && this.free) { this.ask(); return; }
    if (this.told === d.n || d.s === 'jakt' || this.game.trip || !this.free) return;
    this.told = d.n;
    if (this.room.mate(seat) || gap(this.game.head, DRUM) < TELLS) this.say(`${this.room.nameOf(seat)} plays HANDPRINT!\nGo to the drum to join.`, 4.5);
  }

  // Noe helt nytt begynner, og det som var, er borte.
  fresh() {
    for (const p of this.pals.values()) p.dispose();
    this.pals.clear();
    this.rows.clear();
    this.followed = 0;
  }

  // --- Det alle ser ---

  announce(first) {
    const { tag } = this;
    this.caughts = 0;
    const them = first.filter((id) => id !== this.room.seat).map((id) => this.nameOf(id));
    this.say(tag.you ? `You have the paint!\n${them.length ? `So ${them.length > 1 ? 'do' : 'does'} ${both(them)}.` : 'Count, then paint them all.'}` : `${both(them)} ${them.length > 1 ? 'have' : 'has'} the paint!\nPut your hand on all ${MANY} stones!`, 5);
    tag.chapter.quest.refresh();
  }

  go() {
    const { tag, game } = this;
    this.stage = tag.state = 'jakt';
    tag.clock2 = 0;
    game.sound?.once('horn');
    game.shudder?.(0.6, 200);
    this.say(tag.you ? 'GO! Paint them!' : 'Here they come!\nFind the stones!', 2.5);
  }

  marked(i, w) {
    const { tag } = this;
    if (!this.member || tag.stones.has(i)) return;
    tag.stones.set(i);
    if (!tag.stones.all) this.say(`${w === this.room.seat ? 'You' : this.nameOf(w)} marked a stone!\n${tag.stones.many} of ${MANY}`, 2);
    tag.chapter.quest.refresh();
  }

  falls(w, b) {
    const { tag, room } = this;
    const who = this.find(w);
    const [mine, name] = [b === room.seat, b === -1 ? null : this.nameOf(b)];
    if (who === null) {
      if (!this.member || tag.you) return;
      tag.turnYou();
      this.say(`${name ? `${name} painted you!` : 'You have the paint now!'}\n${!tag.runners.length ? 'You were the last one.' : this.washes ? 'Wash it off in the lagoon!' : 'Now paint the others.'}`, 3.5);
    } else {
      if (who) { if (who.red) return; if (who.human ? who.guest?.shown : who.chimp) tag.turn(who, mine && this.member ? null : true); else who.red = true; }
      if (mine && this.member) this.caughts++;
      if (this.member) this.say(mine ? `You painted ${this.nameOf(w)}!` : name ? `${name} painted ${this.nameOf(w)}!` : `${this.nameOf(w)} has the paint now!`, 2);
    }
    tag.chapter.quest.refresh();
  }

  clean(seat) {
    const { tag, game } = this;
    const p = seat === this.room.seat ? null : this.pals.get(seat);
    if (p === undefined) return;
    if (p) Object.assign(p, { red: false, washes: false, dry: DRY });
    else { tag.you = false; Object.assign(this, { washes: false, wet: 0, dry: DRY }); }
    tag.life.splash(new THREE.Vector3(p ? p.x : game.head.x, 0, p ? p.z : game.head.z), 1.6);
    if (this.member || !p) this.say(p ? `${p.name} washed it off!` : 'You washed it off!\nBack to the stones!', 2.5);
    tag.chapter.quest.refresh();
  }

  // Er du tatt, og har stått lenge nok i lagunen til at malingen går av?
  soaks(delta) {
    const { head } = this.game;
    this.wet = this.washes && head.y < SHALLOW && lagoonAt(head.x, head.z) < 1 ? this.wet + delta : 0;
    if (this.wet < WASH) return false;
    this.wet = 0;
    return true;
  }

  bathe(delta) {
    if (!this.soaks(delta)) return;
    if (this.leads) this.rinsed(this.room.seat); else this.tell('vask', {}, this.leader);
  }

  // Ferdig. k er hvordan: alle er tatt og l er den siste, steinene er satt eller tiden gikk ut og l er de som var rene, eller at ingen er igjen.
  over(k, l) {
    const { tag, room } = this;
    const { member, caughts } = this;
    const long = tag.clock2 > POINTS;
    const me = l.includes(room.seat);
    const names = l.filter((id) => id !== room.seat).map((id) => this.nameOf(id));
    this.stop(false);
    if (!member) return;
    const many = caughts ? `\nYou painted ${caughts}.` : '';
    const words = k === 'alle' ? (me ? 'Everyone is painted!\nYou were the last one.' : `Everyone is painted!\n${names[0] ? `${names[0]} was last.` : ''}`)
      : k === 'stein' ? (me ? `All ${MANY} stones!\nYou${names.length ? ` and ${both(names)}` : ''} did it!` : `They marked all ${MANY} stones!${many}`)
        : k === 'tid' ? (me ? 'Time is up!\nThe paint wins.' : `Time is up! You win!${many}`)
          : 'Game over.';
    tag.won = k === 'tid' ? !me : k === 'stein' ? me : k === 'alle';
    if (long && k !== 'stopp') play('sisten', this.game.head);
    tag.close(words);
  }

  // Leken er borte her. Med quiet får du vite at den stoppet.
  stop(quiet = true) {
    const { member, tag } = this;
    this.fresh();
    Object.assign(this, { stage: '', member: false, leads: false, leader: null, names: [] });
    if (this.own) { // de apene som var her før, kommer tilbake
      const { own } = this;
      this.own = null;
      for (const b of [...tag.bots]) if (!own.includes(b.name)) { tag.flash(b, 1.4); b.dispose(); } else if (b.act?.name === 'copy') { b.leave(); b.chimp.ground = tag.ways.floor(b.x, b.z, b.chimp.ground + 0.3); }
      const seen = new Set(tag.bots.map((b) => b.name));
      tag.waiting = (tag.waiting ?? []).filter(([, who]) => own.includes(who.name) && !seen.has(who.name) && seen.add(who.name));
      for (const name of own) tag.called.delete(name);
    }
    for (const b of tag.bots) Object.assign(b, { red: false, out: false, copied: null, trail: null });
    if (member && quiet) tag.close('Game over.');
  }

  // Du er ikke med lenger, men de andre fortsetter.
  leaves() {
    const { tag } = this;
    this.member = false;
    const red = tag.bots.map((b) => [b, b.red]);
    tag.close(null);
    for (const [b, was] of red) b.red = was;
  }

  // Du slutter midt i, fra menyen, eller fordi du går et annet sted.
  quit() {
    if (!this.member) return;
    this.skipped = this.round;
    this.tell('gikk');
    const { leads } = this;
    if (leads && !this.pals.size) { this.tell('slutt', { k: 'stopp', l: [] }); this.stop(); return; }
    if (leads) for (const b of this.tag.bots) if (!b.tied) b.leave();
    Object.assign(this, { leads: false, leader: leads ? null : this.leader, silence: 0 });
    this.leaves();
  }

  // Du er på toppen av treet. Der er ikke leken.
  away() { if (this.member) this.quit(); else if (this.stage) this.stop(); }

  // En gikk, eller mistet nettet.
  lose(seat) {
    const p = this.pals.get(seat);
    p?.dispose();
    this.pals.delete(seat);
    if (!this.stage) return;
    if (this.leads) { this.stated = 0; if (p && this.stage !== 'samles') this.check(); return; }
    if (seat !== this.leader) return;
    if (this.member && this.heir(seat) === this.room.seat) this.takeOver(); else { this.leader = null; this.silence = 0; }
  }

  // --- Apene hos den som ikke leder ---

  puppet(b, delta) {
    const row = this.rows.get(b.name);
    if (!row) return { x: b.x, z: b.z };
    const [, x, z, h, turn, act] = row;
    const goal = { x, z, h, turn };
    const far = gap(b, goal);
    const { chimp } = b;
    if (b.act?.name === 'turned') return null;
    if (far > 4 || Math.abs(h - chimp.ground) > 4) { if (b.act?.name === 'copy') b.leave(); Object.assign(chimp, { x, z, ground: h, heading: turn }); b.was = h; }
    const climbs = CLIMBS.includes(act);
    if (climbs || Math.abs(h - chimp.ground) > 0.9) {
      if (b.act?.name !== 'copy') b.begin('copy', { length: Infinity });
      Object.assign(b.act, { goal, air: act === 'leap' });
      b.copied = 'copy';
      b.pause = 0;
      return null;
    }
    if (b.act?.name === 'copy') { b.leave(); chimp.ground = h; }
    b.pause = 0;
    if (far > 0.18) { b.copied = null; return { x, z, close: 0.1, speed: THREE.MathUtils.clamp(far * 6, 0.8, 6) }; }
    const does = Object.hasOwn(ACTS, act) ? act : null;
    if (does !== b.copied) {
      b.copied = does;
      const to = { x: x + Math.sin(turn), y: h + 0.6, z: z + Math.cos(turn) };
      if (does) b.begin(does, { length: ACTS[does], to: new THREE.Vector3(to.x, to.y, to.z), who: { head: new THREE.Vector3(to.x, to.y, to.z) }, done: true }); else b.leave();
    }
    if (!b.act) chimp.heading += wrap(turn - chimp.heading) * Math.min(1, 8 * delta);
    return { x: b.x, z: b.z };
  }

  // De samme apene som hos den som leder.
  match(delta) {
    const { tag } = this;
    if (!this.mirrors) return;
    this.own ??= [...tag.bots.map((b) => b.name), ...(tag.waiting ?? []).map(([, who]) => who.name)];
    if ((this.followed -= delta) > 0) return;
    this.followed = 0.3;
    const b = tag.follow(this.names);
    const row = b && this.rows.get(b.name);
    if (row) Object.assign(b.chimp, { x: row[1], z: row[2], ground: row[3], heading: row[4] });
  }

  // --- Hvert bilde ---

  update(delta) {
    if (this.asked > 0) this.asked -= delta;
    if (!this.stage) return;
    if (!this.live && !this.leads && !this.member) { this.stop(); return; }
    for (const p of [...this.pals.values()]) { p.update(delta); if (this.leads && p.lost > QUIET) this.lose(p.seat); }
    if (!this.stage) return;
    if (this.leads) { this.lead(delta); return; }
    this.silence += delta;
    if (this.member) {
      const line = [this.room.seat, ...this.pals.keys()].filter((s) => s !== this.leader).sort((a, b) => a - b);
      if (this.silence > QUIET + TURN * line.indexOf(this.room.seat)) { this.takeOver(); return; }
    } else if (this.silence > LOST) { this.stop(); return; }
    if (this.stage === 'samles') { this.tag.left -= delta; if (!this.member && this.skipped !== this.round && this.leader !== null && this.beside && this.free) this.ask(); }
    this.match(delta);
  }

  lead(delta) {
    const { tag, room } = this;
    if (this.stage === 'samles') {
      const before = Math.ceil(tag.left);
      tag.left -= delta;
      if (Math.ceil(tag.left) !== before) tag.chapter.quest.refresh();
      if (tag.left <= 0) this.begin();
    }
    if (!room.inside || room.alone) return;
    if ((this.stated -= delta) <= 0) {
      this.stated = STATE;
      const bots = tag.bots.filter((b) => !b.out);
      this.tell('stand', { t: this.term, n: this.round, s: this.stage, p: tag.stones.done, l: short(Math.max(0, tag.left)), c: short(tag.clock2 ?? 0), b: this.stage === 'samles' ? [] : bots.map((b) => b.name), r: bots.filter((b) => b.red).map((b) => b.name), m: [[room.seat, tag.you && this.stage !== 'samles' ? 1 : 0, short(Math.max(0, tag.safe)), this.washes ? 1 : 0], ...[...this.pals].map(([s, p]) => [s, p.red ? 1 : 0, short(Math.max(0, p.safe)), p.washes ? 1 : 0])] });
    }
    if (this.stage === 'samles' || (this.streamed -= delta) > 0) return;
    this.streamed = MOVES;
    this.tell('er', { l: tag.bots.filter((b) => !b.out).map((b) => [b.name, short(b.x), short(b.z), short(b.chimp.ground), short(wrap(b.chimp.heading)), b.act?.name && (CLIMBS.includes(b.act.name) || Object.hasOwn(ACTS, b.act.name)) ? b.act.name : 0]) });
  }

  // Leken går, og du er med. Kalles fra play i sisten.js.
  play(delta) {
    const { tag, game } = this;
    if (this.stage === 'samles') return;
    if (this.stage === 'teller') {
      const before = Math.ceil(tag.left);
      tag.left = Math.max(0, tag.left - delta);
      if (Math.ceil(tag.left) !== before) { tag.chapter.quest.refresh(); if (tag.left < 3 && tag.left > 0) game.sound?.once('knapp'); }
      if (this.leads && !tag.left) { this.go(); this.stated = 0; }
      return;
    }
    const sec = Math.floor(tag.clock2);
    tag.clock2 += delta;
    if (Math.floor(tag.clock2) !== sec) tag.chapter.quest.refresh();
    if (!tag.you) tag.rest(delta);
    if (this.leads && tag.clock2 > ROUND) { this.end('tid', this.clear); return; }
    this.dry -= delta;
    if (!tag.you) { const i = tag.stones.press(delta); if (i !== null) this.pressed(i, null); return; }
    this.bathe(delta);
    if (!tag.you) return;
    const got = tag.touch(delta);
    if (got) this.caught(got, null);
  }

  dispose() {
    if (this.member) this.tell('gikk');
    for (const f of this.off) f();
    this.fresh();
    Object.assign(this, { stage: '', member: false, leads: false });
  }
}
