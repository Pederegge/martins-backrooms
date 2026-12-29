// Laget reiser sammen: når en av vennene i rommet går inn i en portal i lobbyen, blir de andre i lobbyen med etter en kort nedtelling.
// Valgene til den som gikk først, gjelder for alle så lenge runden varer. De lagres ikke hos de andre. Den som kommer etterpå, får de samme.
import { ALL, KEYS, chosen } from './duellbaner.js';
import { crew, crewOf, travel } from './flokk.js';
import { newSeed } from './froe.js';
import { ASIDE } from './monsternett.js';
import { earned, firstVisit, joinIn, unreleased } from './laaser.js';
import { MODES, isMode } from './moduser.js';
import { level, isLevel, shareLevel } from './nivaa.js';
import { OPEN_PLACES, ROUNDS, SEATS, lobbyOpen } from './rom.js';
import { leadsTo } from './plantegning.js';
import { picksOf, share } from './valg.js';

const COUNT = 4;       // sekunder du har på å si nei
const HOME = 'martins-kart';
const TOP = 'krone'; // toppen av jungelen. Har en i rommet den åpen, kan alle være med opp
const JUNGLE = 'jungel'; // ikke en modus, men dit følger de andre også med
const STREET = 'apen';   // og den åpne lobbyen
const FINDS = 8;         // sekunder vi leter etter en runde før du spiller med botene i stedet
const LEVELS_DOWN = 999; // så dypt kan en etasje være

const whole = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;

export class Convoy {
  constructor(together) {
    Object.assign(this, { together, game: together.game, room: together.room, round: null, rounds: new Map(), call: null });
    const { room } = this;
    room.hear('lag', (d, seat) => this.take(d, seat));
    room.on('kom', () => { this.said = null; });
    room.on('inne', () => { this.said = null; });
    room.on('borte', ({ seat }) => { this.rounds.delete(seat); if (this.call?.seat === seat && !room.open && this.call.round.mode !== STREET) this.call = null; }); // går laget til et annet rom, følger du etter
  }

  // Er noen av vennene i denne modusen alt, blir du med dem. Ellers er det du som bestemmer. Svarer med det portalen skal føre til.
  // everyone er at du vil spille med noen du ikke kjenner. Da må vi finne en runde først, og det kommer ikke noe svar: turen begynner når den er funnet, se follow.
  start(mode, portal, everyone = false) {
    const { room } = this;
    if (lobbyOpen() && !this.inside(mode).length && (everyone || (room.open && room.mates.length))) {
      const round = { mode, picks: everyone ? {} : picksOf(mode), level: everyone ? 'medium' : level(), ground: null, seed: 0, floor: 1, crew: everyone ? [] : crew() };
      if (!everyone && ['duell', 'sandbox'].includes(mode)) round.ground = chosen(mode);
      this.call = null;
      this.hunt = { mode, portal, left: FINDS, round };
      this.openLobby(mode, everyone ? null : round);
      this.game.say(everyone ? 'Finding other apes...' : 'Getting your team...', 3);
      return null;
    }
    this.street = room.open ? room.place : ''; // tilbake til de andre etterpå
    const friend = [...this.rounds.values()].find((r) => r.mode === mode);
    this.call = null;
    this.begin(friend ?? { mode, picks: picksOf(mode), level: level(), ground: ['duell', 'sandbox'].includes(mode) ? chosen(mode) : null, seed: newSeed(), floor: 1, crew: crew() });
    if (!friend) this.tell('drar');
    return this.way(portal);
  }

  // Navnene på vennene som er inne i denne modusen nå.
  inside(mode) { return [...this.rounds].filter(([, r]) => r.mode === mode).map(([seat]) => this.room.nameOf(seat)); }

  begin(round) {
    this.round = round;
    share(round.mode, round.picks);
    shareLevel(round.level);
    travel(round.crew ?? []);
  }

  way(portal) {
    const { mode, ground, seed, floor } = this.round;
    return { ...portal, to: mode, seed, ...(mode === 'uendelig' ? { floor } : {}), ...(ground ? { ground } : {}) };
  }

  // Dere er kommet til en ny etasje.
  deeper(floor, seed) { if (this.round) this.round = { ...this.round, floor, seed }; }

  tell(a) {
    const { mode, picks, level: l, ground, seed, floor, crew: f = [] } = this.round;
    this.room.tell('lag', { a, m: mode, p: picks, l, g: ground, n: seed, e: floor, f });
    this.said = JSON.stringify(this.round);
  }

  // Du går inn på et åpent sted. Er dere flere i rommet, blir de andre med, og dere havner på samme sted.
  // round er valgene når runden bare er for laget.
  openLobby(place = 'lobby', round = null) {
    const { room } = this;
    const mates = room.open ? room.mates.length : room.people.size;
    if (!mates || !room.inside) { room.openLobby(null, 1, place); return; }
    const team = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => (b % 36).toString(36)).join('');
    const size = Math.min(SEATS, mates + 1);
    room.tell('lag', { a: STREET, t: team, s: size, o: place, ...(round && { b: 1, p: round.picks, l: round.level, g: round.ground, f: round.crew }) });
    // Beskjeden må rekke ut før forbindelsen byttes.
    room.openLobby(team, size, place, Boolean(round));
  }

  // Åpen Sandbox og åpen jungel: først får dere et rom, og så reiser du dit. Kommer du i et annet rom fordi nettet røk, er banen en annen, og du flytter med.
  follow() {
    const { game, room } = this;
    const { place, number } = room;
    if (!room.open || !room.inside || place === 'lobby' || game.trip || game.travelling || game.light) return;
    const to = OPEN_PLACES[place];
    if (game.bane?.key === to && (place === JUNGLE || this.number === number)) return;
    if (game.bane?.key !== to && !this.back) return;
    this.number = number;
    joinIn(to);
    const gate = game.bane.things.find((t) => t.gate && (leadsTo(t, to) || place === JUNGLE)) ?? {};
    if (place === JUNGLE) { this.fetched = true; game.startTrip('kart', { ...gate, to, turn: 0 }); return; }
    const mine = room.own && this.hunt?.mode === to ? this.hunt.round : {};
    this.hunt = null;
    this.begin({ mode: to, picks: {}, level: 'medium', floor: 1, ...mine, ground: ['duell', 'sandbox'].includes(to) ? mine.ground ?? KEYS[number % KEYS.length] : null, seed: number });
    game.startTrip('kart', this.way(gate));
  }

  take(d, seat) {
    const { room } = this;
    if (d?.a === TOP) { if (!room.open) joinIn(TOP); return; }
    if (d?.a === 'hjem') { this.rounds.delete(seat); if (this.call?.seat === seat) this.call = null; return; }
    if (d?.a === STREET) { this.together.leaving.set(seat, false); if (!this.home) this.tellOf(seat, 'went to\nthe open lobby.'); if ((!room.open || room.mate(seat)) && this.home && !firstVisit() && lobbyOpen() && /^[a-z0-9]{12}$/.test(d.t)) {
      const place = Object.hasOwn(OPEN_PLACES, d.o) ? d.o : 'lobby';
      if (unreleased(place)) return;
      if (isMode(place)) joinIn(place);
      const own = d.b === 1 && ROUNDS.includes(place) ? { mode: place, picks: d.p && typeof d.p === 'object' ? d.p : {}, level: isLevel(d.l) ? d.l : 'medium', ground: ALL.includes(d.g) ? d.g : null, floor: 1, crew: crewOf(d.f) } : null;
      this.call = { seat, name: room.nameOf(seat), round: { mode: STREET, place, team: d.t, size: whole(d.s, 2, SEATS) ? d.s : 2, own }, left: COUNT, said: 0 };
    } return; }
    if (d?.a === 'jungel') { joinIn(JUNGLE); if (!this.home) this.tellOf(seat, 'went to\nthe jungle.'); else if (!firstVisit()) this.call = { seat, name: room.nameOf(seat), round: { mode: JUNGLE }, left: COUNT, said: 0 }; return; }
    if (!['drar', 'er'].includes(d?.a) || !isMode(d.m) || !isLevel(d.l) || !whole(d.n, 1, 999999) || !whole(d.e, 1, LEVELS_DOWN) || (d.g != null && !ALL.includes(d.g))) return;
    const round = { mode: d.m, picks: d.p && typeof d.p === 'object' ? d.p : {}, level: d.l, ground: d.g ?? null, seed: d.n, floor: d.e, crew: crewOf(d.f) };
    this.rounds.set(seat, round);
    if (d.a !== 'drar' || unreleased(round.mode)) return; // er den ikke sluppet for deg, blir du ikke spurt om å bli med
    joinIn(round.mode);
    if (!this.home) { if (this.round?.mode !== round.mode) this.tellOf(seat, `plays\n${MODES.find((m) => m.key === round.mode).name}.${firstVisit() ? '' : ' Join from the lobby.'}`); } else if (!firstVisit()) this.call = { seat, name: room.nameOf(seat), round, left: COUNT, said: 0 };
  }

  // Kartet med lobbyen er også den første banen i historien.
  get back() { const { game } = this; return game.bane?.key === HOME && !game.trip && !game.travelling && !game.quest?.finale; }

  // Er du i lobbyen? Den som er ute i historien, blir aldri hentet.
  get home() { const { quest } = this.game; return this.back && Boolean(quest?.lobby) && quest.lobby.where() !== 'ute' && !quest.seized; }

  // En venn gikk et sted du ikke blir med.
  tellOf(seat, words) {
    const { room, together } = this;
    if (!room.open) together.note(`${room.nameOf(seat)} ${words}`);
  }

  // Der du kommer inn i en modus eller tilbake i lobbyen. Hver plass i rommet har sin egen rute, så dere ikke står inne i hverandre.
  beside(bane) {
    const { room } = this;
    if (room.alone || !room.inside || bane.key === 'monsteret' || !(isMode(bane.key) || (bane.key === HOME && bane.arrival) || bane.key === JUNGLE)) return; // Be the monster gjør det selv
    const at = bane.start();
    const ground = (x, y) => bane.floorAt(Math.floor(x + 0.5), Math.floor(y + 0.5));
    for (const off of [ASIDE[room.seat], -ASIDE[room.seat], ASIDE[room.seat] / 2]) {
      const [x, y] = at.turn % 2 ? [at.x, at.y + off] : [at.x + off, at.y];
      if (!off || !ground(x, y) || ground(x, y) !== ground(at.x, at.y)) continue;
      bane.arrival = { ...at, x, y };
      return;
    }
  }

  // Begynner du på nytt mens vennene dine er i den samme modusen, er det fortsatt den samme runden.
  same(mode) {
    const { round } = this;
    if (round?.mode !== mode || !(this.inside(mode).length || (this.room.open && this.room.place === mode))) return {};
    const { seed, floor, ground } = round;
    return { seed, ...(mode === 'uendelig' ? { floor } : {}), ...(ground ? { ground } : {}) };
  }

  // Du vil ikke være med: B i brillene, eller tilbaketasten.
  get refuses() {
    const { game } = this;
    if (!game.inVR) return game.keys.has('Backspace');
    return [...(game.renderer.xr.getSession()?.inputSources ?? [])].some((s) => s.handedness === 'right' && s.gamepad?.buttons[5]?.pressed);
  }

  // Fant vi ingen runde, spiller du med botene.
  seek(delta) {
    const { hunt, room, game } = this;
    if (!hunt || (hunt.left -= delta) > 0 || (room.open && room.inside && room.place === hunt.mode)) return;
    this.hunt = null;
    if (!this.home) return;
    if (room.open && room.place === hunt.mode) room.leaveOpen();
    this.begin({ ...hunt.round, picks: picksOf(hunt.mode), level: level(), ground: ['duell', 'sandbox'].includes(hunt.mode) ? chosen(hunt.mode) : null, seed: newSeed(), crew: crew() });
    game.startTrip('kart', this.way(hunt.portal));
  }

  update(delta) {
    const { game, room, call } = this;
    if (this.round && this.back && game.quest?.lobby) {
      // Hjemme igjen. Nå gjelder dine egne valg.
      this.round = this.said = null; // går du inn igjen, får de andre vite det på nytt
      share(null);
      shareLevel(null);
      travel(null);
      room.tell('lag', { a: 'hjem' });
      if (this.street && !room.open) room.openLobby(null, 1, this.street === JUNGLE ? 'lobby' : this.street);
      this.street = '';
    }
    this.seek(delta);
    this.follow();
    this.lifts = Math.max(0, (this.lifts ?? 0) - delta);
    if (!this.lifts && game.bane?.key === JUNGLE && !room.alone && !room.open && earned(TOP)) { this.lifts = 4; room.tell('lag', { a: TOP }); } // sies igjen, for noen kan ha kommet til
    if (this.round && !room.alone && !room.open && this.said !== JSON.stringify(this.round)) this.tell('er');
    // Gikk du til jungelen herfra? Den som blir hentet dit, sier det ikke videre.
    const away = game.travelling?.target?.to === JUNGLE && game.bane?.key === HOME;
    if (away && !this.away && !this.fetched && !room.alone && !room.open) room.tell('lag', { a: 'jungel' });
    if (this.away && !away) this.fetched = false;
    this.away = away;
    if (!call) return;
    if (!this.home || game.light) { if (!game.light) this.call = null; return; }
    if (this.refuses) { this.call = null; game.say('You stay here.', 2); return; }
    call.left -= delta;
    const left = Math.ceil(call.left);
    if (left !== call.said && left > 0) {
      call.said = left;
      game.sound?.once('knapp');
      const where = call.round.mode === STREET && ROUNDS.includes(call.round.place) ? `plays\n${MODES.find((m) => m.key === call.round.place).name}` : call.round.mode === STREET ? `goes to\nthe open ${{ lobby: 'lobby', sandbox: 'Sandbox', jungel: 'jungle' }[call.round.place]}` : call.round.mode === JUNGLE ? 'goes to\nthe jungle' : `plays\n${MODES.find((m) => m.key === call.round.mode).name}`;
      game.say(`${call.name} ${where}. You join in ${left}.\n${game.inVR ? 'B' : 'Backspace'}: stay here`, 1.4);
    }
    if (call.left > 0) return;
    this.call = null;
    if (call.round.mode === STREET) {
      const { team, size, place, own } = call.round;
      if (ROUNDS.includes(place)) this.hunt = { mode: place, portal: game.bane.things.find((t) => t.gate && leadsTo(t, place)), left: FINDS, round: own ?? { mode: place, picks: {}, level: 'medium', floor: 1, crew: [] } };
      room.openLobby(team, size, place, Boolean(own));
      return;
    }
    if (call.round.mode === JUNGLE) { this.fetched = true; game.startTrip('kart', { ...game.bane.things.find((t) => t.gate), to: JUNGLE, turn: 0 }); return; }
    const portal = game.bane.things.find((t) => t.gate && leadsTo(t, call.round.mode));
    if (!portal) return;
    this.begin(call.round);
    game.startTrip('kart', this.way(portal));
  }
}
