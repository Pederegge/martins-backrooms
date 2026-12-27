// Du og vennene dine: sender hvor hodet og hendene dine er, og viser de andre der de er. Rommet følger med fra kart til kart til du går ut av spillet.
import { chosenApe } from '../monstre/valgt.js';
import { Builds } from './byggnett.js';
import { signOf } from './gester.js';
import { chosenHat } from './hatter.js';
import { Guest, placeOf } from './gjest.js';
import { Convoy } from './lagferd.js';
import { FAMILY } from './familie.js';
import { handful } from './ihaanden.js';
import { allIn, joinIn } from './laaser.js';
import { worn } from './oppgaver.js';
import { OPEN_PLACES, Room } from './rom.js';
import { styled } from './stil.js';
import { Voice } from './tale.js';

const EVERY = 100;         // millisekunder mellom hver plassering når du rører deg
const STILL = 600;         // og når du står helt stille
const MOVED = 0.006;       // så mye må noe ha flyttet seg, i meter
const CLAP = 0.17;         // så nær må to hender være for å slå i hverandre
const APART = 0.34;        // og så langt fra hverandre før de kan det igjen

const short = (v) => Math.round(v * 1000) / 1000;

export class Together {
  constructor(game) {
    this.game = game;
    this.room = new Room();
    this.guests = new Map();
    this.sent = -Infinity;
    this.met = new Set();
    const { room } = this;
    this.voice = new Voice(this);
    this.builds = new Builds(this);
    this.convoy = new Convoy(this);
    // Evnen til monsteret du er, synes og høres hos vennene også.
    game.onPower = (kind) => { if (!room.alone) room.tell('evne', kind); };
    room.hear('evne', (kind, seat) => { const sign = signOf(kind); if (sign) this.guests.get(seat)?.gesture(sign); else this.guests.get(seat)?.uses(game, kind); });
    room.on('navn', ({ seat }) => this.guests.get(seat)?.called(room.nameOf(seat)));
    room.on('p', (m) => this.guests.get(m.f)?.take(m, performance.now()));
    room.on('inne', ({ back }) => { for (const seat of room.people.keys()) this.meet(seat); if (!back) this.cheer(room.alone ? '' : 'You are in!'); });
    room.on('kom', ({ seat }) => { this.meet(seat); this.sent = -Infinity; this.cheer(`${room.nameOf(seat)} is here!`); });
    room.on('borte', ({ seat }) => { this.guests.get(seat)?.dispose(); this.guests.delete(seat); });
  }

  meet(seat) {
    this.guests.get(seat)?.dispose();
    const guest = new Guest(seat, this.room.nameOf(seat));
    guest.shy = this.room.open && !this.room.people.get(seat)?.lag;
    this.guests.set(seat, guest);
  }

  cheer(words) {
    const { game } = this;
    if (!game.running || game.trip || game.quest?.finale) return;
    game.sound?.once('sjimp-glad');
    game.say(words, 3);
  }

  // Spillet lukkes. Neste gang det går, prøver du å komme tilbake til det samme rommet.
  leave() { this.room.leave(true); this.tried = false; }

  update(delta) {
    const { room, game } = this;
    if (!this.tried) { this.tried = true; room.back(); }
    this.voice.update(delta);
    this.builds.update(delta);
    this.convoy.update(delta);
    // Også mens noe har tak i deg, eller du har pause. De andre slåss videre.
    const { net } = game.quest?.chapter ?? {};
    if (net?.fights || net?.always) net.update(delta);
    // Et åpent rom er bare på sitt eget sted. Går du et annet sted, er du med laget ditt igjen, eller alene.
    if (room.open) {
      const map = OPEN_PLACES[room.place];
      const to = game.travelling?.target?.to;
      if (game.bane?.key === map && room.inside) room.there = true;
      if ((to && to !== map) || (room.there && game.bane?.key !== map)) room.leaveOpen();
    }
    if (!room.inside) return;
    if (FAMILY && !room.open) allIn();
    const now = performance.now();
    const { face, hands, buddy, suit, trail, blade } = worn();
    room.dress({ ape: chosenApe(), hat: chosenHat(), legs: Boolean(game.me?.legs), wears: { face, hands, buddy, suit, trail, blade }, style: styled(), beast: game.dressing ?? null });
    this.send(now);
    for (const [seat, guest] of this.guests) {
      guest.update(delta, now, game, room.people.get(seat)?.me);
      joinIn(guest.map?.split(':')[0]);
    }
    if (game.inVR) this.clap();
  }

  send(now) {
    const { room, game } = this;
    if (room.alone || now - this.sent < EVERY) return;
    const { head, camera } = game;
    const turn = camera.getWorldQuaternion(this.turn ??= camera.quaternion.clone());
    const pose = { h: [head.x, head.y, head.z, turn.x, turn.y, turn.z, turn.w].map(short) };
    const hands = game.inVR ? game.hands() : null;
    const holds = handful(game, hands);
    if (holds) pose.b = holds;
    if (hands) {
      for (const [side, name] of [['L', 'l'], ['R', 'r']]) {
        const h = hands[side];
        if (h?.up) pose[name] = [...h.position.toArray(), ...h.direction.toArray(), ...h.up.toArray()].map(short);
      }
      pose.v = 1;
      pose.g = short(game.baseAt(head.x, head.z) + game.standing - 0.75);
    }
    pose.k = placeOf(game.bane);
    if (game.trip || game.travelling || game.quest?.finale) pose.s = 2; // på vei et sted, og ikke til å se
    const { last } = this;
    const still = last && last.k === pose.k && last.s === pose.s && ['h', 'l', 'r', 'b'].every((k) => pose[k]?.length === last[k]?.length && !pose[k]?.some((v, i) => Math.abs(v - last[k][i]) > MOVED));
    if (still && now - this.sent < STILL) return;
    // Begynner du å røre deg igjen, sies det først fra om at du stod stille helt til nå. Ellers ville det sett ut som du begynte for lenge siden.
    if (!still && last && now - this.sent > 2 * EVERY) room.pose({ ...last, n: Math.round(now - EVERY) });
    room.pose({ ...pose, n: Math.round(now) });
    this.last = pose;
    this.sent = now;
  }

  // Slår dere hendene sammen, smeller det. Begge merker det hver for seg.
  clap() {
    const { game, met } = this;
    const mine = Object.entries(game.hands());
    for (const guest of this.guests.values()) {
      if (!guest.shown) continue;
      for (const [side, h] of mine) for (const [other, g] of Object.entries(guest.hands)) {
        const key = `${guest.seat}${side}${other}`;
        const far = h.position.distanceTo(g.position);
        if (far > APART) met.delete(key);
        if (far > CLAP || met.has(key)) continue;
        met.add(key);
        game.sound?.from('kokos', g.position.toArray(), { level: 0.9, rate: 1.6, reach: 3 });
        game.shudder?.(0.7, 70, side);
        game.spark?.(g.position, 10);
      }
    }
  }
}
