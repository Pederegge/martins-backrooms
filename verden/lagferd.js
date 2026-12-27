// Laget reiser sammen: når en av vennene i rommet går inn i en portal i lobbyen, blir de andre i lobbyen med etter en kort nedtelling.
// Valgene til den som gikk først, gjelder for alle så lenge runden varer. De lagres ikke hos de andre. Den som kommer etterpå, får de samme.
import { KEYS, chosen } from './duellbaner.js';
import { newSeed } from './froe.js';
import { firstVisit, joinIn } from './laaser.js';
import { MODES, isMode } from './moduser.js';
import { level, isLevel, shareLevel } from './nivaa.js';
import { OPEN_PLACES, SEATS, lobbyOpen } from './rom.js';
import { picksOf, share } from './valg.js';

const COUNT = 4;       // sekunder du har på å si nei
const HOME = 'martins-kart';
const JUNGLE = 'jungel'; // ikke en modus, men dit følger de andre også med
const STREET = 'apen';   // og den åpne lobbyen
const LEVELS_DOWN = 999; // så dypt kan en etasje være

const whole = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;

export class Convoy {
  constructor(together) {
    Object.assign(this, { game: together.game, room: together.room, round: null, rounds: new Map(), call: null });
    const { room } = this;
    room.hear('lag', (d, seat) => this.take(d, seat));
    room.on('kom', () => { this.said = null; });
    room.on('inne', () => { this.said = null; });
    room.on('borte', ({ seat }) => { this.rounds.delete(seat); if (this.call?.seat === seat && !room.open && this.call.round.mode !== STREET) this.call = null; }); // går laget til et annet rom, følger du etter
  }

  // Er noen av vennene i denne modusen alt, blir du med dem. Ellers er det du som bestemmer. Svarer med det portalen skal føre til.
  start(mode, portal) {
    const friend = [...this.rounds.values()].find((r) => r.mode === mode);
    this.call = null;
    this.begin(friend ?? { mode, picks: picksOf(mode), level: level(), ground: ['duell', 'sandbox'].includes(mode) ? chosen(mode) : null, seed: newSeed(), floor: 1 });
    if (!friend) this.tell('drar');
    return this.way(portal);
  }

  // Navnene på vennene som er inne i denne modusen nå.
  inside(mode) { return [...this.rounds].filter(([, r]) => r.mode === mode).map(([seat]) => this.room.nameOf(seat)); }

  begin(round) {
    this.round = round;
    share(round.mode, round.picks);
    shareLevel(round.level);
  }

  way(portal) {
    const { mode, ground, seed, floor } = this.round;
    return { ...portal, to: mode, seed, ...(mode === 'uendelig' ? { floor } : {}), ...(ground ? { ground } : {}) };
  }

  // Dere er kommet til en ny etasje.
  deeper(floor, seed) { if (this.round) this.round = { ...this.round, floor, seed }; }

  tell(a) {
    const { mode, picks, level: l, ground, seed, floor } = this.round;
    this.room.tell('lag', { a, m: mode, p: picks, l, g: ground, n: seed, e: floor });
    this.said = JSON.stringify(this.round);
  }

  // Du går inn på et åpent sted. Er dere flere i rommet, blir de andre med, og dere havner på samme sted.
  openLobby(place = 'lobby') {
    const { room } = this;
    if (room.alone || !room.inside) { room.openLobby(null, 1, place); return; }
    const team = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => (b % 36).toString(36)).join('');
    const size = room.people.size + 1;
    room.tell('lag', { a: STREET, t: team, s: size, o: place });
    room.openLobby(team, size, place);
  }

  // Åpen Sandbox og åpen jungel: først får dere et rom, og så reiser du dit. Kommer du i et annet rom fordi nettet røk, er banen en annen, og du flytter med.
  follow() {
    const { game, room } = this;
    const { place, number } = room;
    if (!room.open || !room.inside || place === 'lobby' || game.trip || game.travelling || game.light) return;
    const to = OPEN_PLACES[place];
    if (game.bane?.key === to && (place === JUNGLE || this.number === number)) return;
    if (game.bane?.key !== to && !this.home) return;
    this.number = number;
    joinIn(to);
    const gate = game.bane.things.find((t) => t.gate && (t.to === to || place === JUNGLE)) ?? {};
    if (place === JUNGLE) { this.fetched = true; game.startTrip('kart', { ...gate, to, turn: 0 }); return; }
    this.begin({ mode: to, picks: {}, level: 'medium', ground: KEYS[number % KEYS.length], seed: number, floor: 1 });
    game.startTrip('kart', this.way(gate));
  }

  take(d, seat) {
    const { room } = this;
    if (d?.a === 'hjem') { this.rounds.delete(seat); if (this.call?.seat === seat) this.call = null; return; }
    if (d?.a === STREET) { if (!room.open && this.home && !firstVisit() && lobbyOpen() && /^[a-z0-9]{12}$/.test(d.t)) this.call = { seat, name: room.nameOf(seat), round: { mode: STREET, place: Object.hasOwn(OPEN_PLACES, d.o) ? d.o : 'lobby', team: d.t, size: whole(d.s, 2, SEATS) ? d.s : 2 }, left: COUNT, said: 0 }; return; }
    if (d?.a === 'jungel') { joinIn(JUNGLE); if (this.home && !firstVisit()) this.call = { seat, name: room.nameOf(seat), round: { mode: JUNGLE }, left: COUNT, said: 0 }; return; }
    if (!['drar', 'er'].includes(d?.a) || !isMode(d.m) || !isLevel(d.l) || !whole(d.n, 1, 999999) || !whole(d.e, 1, LEVELS_DOWN) || (d.g != null && !KEYS.includes(d.g))) return;
    const round = { mode: d.m, picks: d.p && typeof d.p === 'object' ? d.p : {}, level: d.l, ground: d.g ?? null, seed: d.n, floor: d.e };
    this.rounds.set(seat, round);
    if (d.a !== 'drar') return;
    joinIn(round.mode);
    if (this.home && !firstVisit()) this.call = { seat, name: room.nameOf(seat), round, left: COUNT, said: 0 };
  }

  get home() { const { game } = this; return game.bane?.key === HOME && !game.trip && !game.travelling && !game.quest?.finale; }

  // Du vil ikke være med: B i brillene, eller tilbaketasten.
  get refuses() {
    const { game } = this;
    if (!game.inVR) return game.keys.has('Backspace');
    return [...(game.renderer.xr.getSession()?.inputSources ?? [])].some((s) => s.handedness === 'right' && s.gamepad?.buttons[5]?.pressed);
  }

  update(delta) {
    const { game, room, call } = this;
    if (this.round && this.home && game.quest?.lobby) {
      // Hjemme igjen. Nå gjelder dine egne valg.
      this.round = this.said = null; // går du inn igjen, får de andre vite det på nytt
      share(null);
      shareLevel(null);
      room.tell('lag', { a: 'hjem' });
    }
    this.follow();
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
      const where = call.round.mode === STREET ? `goes to\nthe open ${{ lobby: 'lobby', sandbox: 'Sandbox', jungel: 'jungle' }[call.round.place]}` : call.round.mode === JUNGLE ? 'goes to\nthe jungle' : `plays\n${MODES.find((m) => m.key === call.round.mode).name}`;
      game.say(`${call.name} ${where}. You join in ${left}.\n${game.inVR ? 'B' : 'Backspace'}: stay here`, 1.4);
    }
    if (call.left > 0) return;
    this.call = null;
    if (call.round.mode === STREET) { room.openLobby(call.round.team, call.round.size, call.round.place); return; }
    if (call.round.mode === JUNGLE) { this.fetched = true; game.startTrip('kart', { ...game.bane.things.find((t) => t.gate), to: JUNGLE, turn: 0 }); return; }
    const portal = game.bane.things.find((t) => t.gate && t.to === call.round.mode);
    if (!portal) return;
    this.begin(call.round);
    game.startTrip('kart', this.way(portal));
  }
}
