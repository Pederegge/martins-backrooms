// Du og vennene dine: sender hvor hodet og hendene dine er, og viser de andre der de er. Rommet følger med fra kart til kart til du går ut av spillet.
import { SeenShots } from './skuddsyn.js';
import { chosenApe } from '../monstre/valgt.js';
import { friendsOpen } from './alder.js';
import { Builds } from './byggnett.js';
import { signOf } from './gester.js';
import { chosenHat } from './hatter.js';
import { Guest, placeOf } from './gjest.js';
import { petCard } from './dyret.js';
import { Many } from './flertall.js';
import { connect } from './flokk.js';
import { Basket } from './felleskurv.js';
import { Convoy } from './lagferd.js';
import { FAMILY } from './familie.js';
import { handful } from './ihaanden.js';
import { allIn, joinIn } from './laaser.js';
import { PLACES } from './lagret.js';
import { isMode } from './moduser.js';
import { worn } from './oppgaver.js';
import { metalOf } from './varer.js';
import { OPEN_PLACES, ROUNDS, Room, TALKS } from './rom.js';
import { styled } from './stil.js';
import { Voice } from './tale.js';
import { TvShow } from './tvsjef.js';

const EVERY = 100;         // millisekunder mellom hver plassering når du rører deg
// På møteplassene med folk du ikke kjenner samles flere plasseringer i én melding, for det er antall meldinger som bruker av gratisdøgnet. Er ingen nær deg, samles flere.
const [PACK, FEW, NEAR] = [2, 4, 12]; // så mange i hver når noen er nærmere enn NEAR meter, og ellers
const STILL = 600;         // og når du står helt stille
const MOVED = 0.006;       // så mye må noe ha flyttet seg, i meter
const WARNED = 'chimps.varsom'; // rådet før du snakker med fremmede er sagt
const ANSWERS = 6;         // sekunder en venn har på å si hvilken utgave den har
const WARN = 4;            // sekunder før du får vite at din er gammel, så det ikke drukner i hilsenen
const HELLO = 0.5;         // sekunder før vi hilser en som kom, så navnet laget kjenner den under, rekker fram
const CLAP = 0.17;         // så nær må to hender være for å slå i hverandre
const [SLAPS, ROOM] = [0.8, 0.5]; // så fort må hånden din gå, i meter i sekundet, og så langt må dere stå fra hverandre, før det er en high five og ikke bare trangt
const APART = 0.34;        // og så langt fra hverandre før de kan det igjen

const short = (v) => Math.round(v * 1000) / 1000;

export class Together {
  constructor(game) {
    this.game = game;
    this.room = new Room();
    this.guests = new Map();
    this.sent = -Infinity;
    this.pack = [];
    this.met = new Set();
    this.leaving = new Map(); // de som har sagt at de går ut av rommet, og om det skal sies her
    const { room } = this;
    this.shots = new SeenShots(this);
    this.voice = new Voice(this);
    this.builds = new Builds(this);
    this.convoy = new Convoy(this);
    this.basket = new Basket(this);
    this.many = new Many(game);
    this.tv = new TvShow(this);
    connect(room);
    // Evnen til monsteret du er, synes og høres hos vennene også.
    game.onPower = (kind) => { if (!room.alone) room.tell('evne', kind); };
    room.hear('evne', (kind, seat) => { const sign = signOf(kind); if (sign) this.guests.get(seat)?.gesture(sign); else this.guests.get(seat)?.uses(game, kind); });
    room.on('navn', ({ seat }) => this.guests.get(seat)?.called(room.nameOf(seat)));
    room.on('fullt', () => { if (!ROUNDS.includes(room.place)) this.note('It is full right now.\nPlay with the other apes. You get in when there is room.'); });
    room.on('p', (m) => this.guests.get(m.f)?.take(m, performance.now()));
    room.on('inne', ({ back }) => { for (const seat of room.people.keys()) this.meet(seat); if (!back) this.cheer(room.alone ? '' : `You are in!${this.missing([...room.people.values()])}`); });
    room.on('kom', ({ seat }) => { this.meet(seat); this.sent = -Infinity; this.guests.get(seat).hello = HELLO; });
    // Har dere hver deres utgave av spillet, er det den med den eldste som må hente den nye.
    room.hear('utgave', (n, seat) => {
      const guest = this.guests.get(seat);
      if (!guest || !Number.isInteger(n)) return;
      guest.talks = n;
      if (n > TALKS && !room.old) { room.old = true; room.stamp++; this.warn = WARN; }
    });
    room.on('lag', ({ how, seat, fresh }) => {
      if (how === 'nå') {
        for (const [s, g] of this.guests) g.shy = !room.people.get(s)?.lag;
        if (fresh.length) this.cheer(`You are a team with\n${fresh.map((s) => room.nameOf(s)).join(' and ')}!`);
      } else if (how === 'spør') { game.sound?.once('ping'); this.note(`${room.nameOf(seat)} wants to team up.\n${game.inVR ? 'High five them, or' : 'Press P and pick PLAYERS to'} say yes${game.inVR ? ' in the menu' : ''}.`); } else this.note(how === 'fullt' ? 'A team can be 4.' : `You asked ${room.nameOf(seat)}.`);
    });
    room.on('flyttet', () => this.note('You were moved\nto another room.'));
    room.hear('hade', (d, seat) => this.leaving.set(seat, d === 1 ? 'closed the game.' : 'left.'));
    if (typeof addEventListener === 'function') addEventListener('pagehide', () => this.bye()); // også når siden lastes på nytt
    room.on('borte', ({ seat }) => {
      const guest = this.guests.get(seat);
      if (guest && !guest.shy && !room.tvs.has(seat) && room.state !== 'ute' && this.leaving.get(seat) !== false) this.note(this.leaving.has(seat) ? `${guest.name}${guest.name.length > 7 ? '\n' : ' '}${this.leaving.get(seat)}` : `Lost contact with\n${guest.name}.`);
      this.leaving.delete(seat);
    });
    room.on('borte', ({ seat }) => { this.guests.get(seat)?.dispose(); this.guests.delete(seat); });
  }

  meet(seat) {
    this.guests.get(seat)?.dispose();
    const guest = new Guest(seat, this.room.nameOf(seat));
    guest.shy = this.room.open && !this.room.people.get(seat)?.lag;
    this.guests.set(seat, guest);
    guest.asked = ANSWERS;
    this.room.tell('utgave', TALKS, seat);
  }

  // Kan dere ikke snakke sammen, får du vite hvem som må slå på talen.
  missing(friends) {
    const { room } = this;
    if (room.open) return '';
    if (room.talk) return friends.some((p) => p?.talk) ? '' : '\nTheir voice chat is off.';
    return !friendsOpen() && friends.some((p) => p?.talk) ? '\nVoice chat is in the pause menu.' : '';
  }

  cheer(words) {
    const { game } = this;
    if (!game.running || game.trip || game.quest?.finale) return;
    game.sound?.once('sjimp-glad');
    game.say(words, 3);
  }

  // En kort beskjed om en venn, uten jubel.
  note(words) {
    const { game } = this;
    if (!game.running || game.trip || game.travelling || game.scare || game.quest?.finale) return false;
    game.say(words, 4);
    return true;
  }

  // Første gang du kan snakke med noen du ikke kjenner, får du et råd.
  careful() {
    if (this.warned || !this.voice.able || ![...this.guests.values()].some((g) => g.shy && g.shown)) return;
    try { this.warned = localStorage.getItem(WARNED) === '1'; } catch { /* da sies det igjen neste gang */ }
    if (this.warned || !this.note('Never tell anyone your name,\nage or school.')) return;
    this.warned = true;
    try { localStorage.setItem(WARNED, '1'); } catch { /* se over */ }
  }

  // Gikk en venn videre uten deg? Er det til en modus eller til jungelen, sier lagferd.js det.
  follow(seat, guest) {
    const { game, room } = this;
    const map = guest.map?.split(':')[0] ?? null;
    const was = guest.at;
    guest.at = map;
    const mine = game.bane?.key;
    if (!was || !map || was === map || was !== mine || guest.shy || !room.people.has(seat)) return;
    const where = map === 'martins-kart' ? 'the lobby' : map === 'jungel' && isMode(mine) ? 'the jungle' : Object.hasOwn(PLACES, map) ? PLACES[map].replace(/^The/, 'the') : null;
    if (where) this.note(`${guest.name} went to\n${where}.`);
  }

  // I historien har hver sine monstre. Det sies én gang.
  explain(guest) {
    const { game } = this;
    const { quest } = game;
    if (this.explained || !guest.shown || game.trip || game.scare || game.light || quest?.finale || quest?.lobby?.where() === 'lobby' || quest?.lobby?.where() === 'bak') return;
    if (game.bane?.key !== 'martins-kart' && !Object.hasOwn(PLACES, game.bane?.key)) return;
    this.explained = true;
    game.say('You each play your own story.\nYou can see each other.', 5);
  }

  // Spillet lukkes. Neste gang det går, prøver du å komme tilbake til det samme rommet.
  leave() { this.bye(); this.room.leave(true); this.tried = false; }

  // Så de andre ser at du lukket spillet, og ikke tror at nettet røk.
  bye() { const { room } = this; if (room.inside && !room.open && !room.alone) room.tell('hade', 1); }

  update(delta) {
    const { room, game } = this;
    if (!this.tried) { this.tried = true; room.back(); }
    this.shots.update(delta);
    this.voice.update(delta);
    this.builds.update(delta);
    this.convoy.update(delta);
    this.basket.update(delta);
    this.tv.update(delta);
    // Også mens noe har tak i deg, eller du har pause. De andre slåss videre.
    const { net } = game.quest?.chapter ?? {};
    if (net?.fights || net?.always || (net && game.light)) net.update(delta);
    // Et åpent rom er bare på sitt eget sted. Går du et annet sted, er du med laget ditt igjen, eller alene.
    if (room.open) {
      const map = OPEN_PLACES[room.place];
      const to = game.travelling?.target?.to;
      if (game.bane?.key === map && room.inside) room.there = true;
      if ((to && to !== map) || (room.there && game.bane?.key !== map)) room.leaveOpen();
    }
    if (!room.inside) return;
    if (this.warn > 0 && (this.warn -= delta) <= 0) {
      if (game.trip || game.travelling || game.scare || game.light || game.quest?.finale) this.warn = WARN; else this.note(`There is a new version!\n${game.inVR ? 'Press Y' : 'Press P'} and pick UPDATE GAME.`);
    }
    if (FAMILY && !room.open) allIn();
    const now = performance.now();
    const { face, hands, buddy, suit, hat, trail, blade, medal } = worn();
    room.dress({ ape: chosenApe(), hat: chosenHat(), legs: Boolean(game.me?.legs), wears: { face, hands, buddy, suit, hat, trail, blade, medal }, style: styled(), shine: medal ? metalOf(medal) : 0, beast: game.dressing ?? null, owner: Boolean(game.tag?.on && !room.open), helper: game.tag?.which === 2, pet: petCard() }); // de du ikke kjenner, får vite om skiltet fra tjenesten
    room.sayOwner(Boolean(game.tag?.on));
    this.send(now);
    this.many.sort(this.guests);
    for (const [seat, guest] of this.guests) {
      guest.called(room.nameOf(seat));
      guest.update(delta, now, game, room.people.get(seat)?.me);
      joinIn(guest.map?.split(':')[0]);
      this.follow(seat, guest);
      if (guest.asked > 0 && (guest.asked -= delta) <= 0 && !guest.shy && (guest.talks ?? 1) < TALKS) this.note(`${guest.name} has an old version.\nAsk them to restart the game.`);
      if (guest.hello > 0 && (guest.hello -= delta) <= 0) this.cheer(`${guest.name} is here!${this.missing([room.people.get(seat)])}`);
      this.explain(guest);
    }
    this.careful();
    if (game.inVR) this.clap(delta);
  }

  send(now) {
    const { room } = this;
    if (room.alone) { this.pack.length = 0; return; }
    if (now - this.sent < EVERY) return;
    const pose = this.posture();
    const { last } = this;
    const still = last && last.k === pose.k && last.s === pose.s && last.o === pose.o && ['h', 'l', 'r', 'b'].every((k) => pose[k]?.length === last[k]?.length && !pose[k]?.some((v, i) => Math.abs(v - last[k][i]) > MOVED));
    if (still && now - this.sent < STILL) return;
    // Begynner du å røre deg igjen, sies det først fra om at du stod stille helt til nå. Ellers ville det sett ut som du begynte for lenge siden.
    if (!still && last && now - this.sent > 2 * EVERY) this.pack.push({ ...last, n: Math.round(now - EVERY) });
    this.pack.push({ ...pose, n: Math.round(now) });
    if (still || last?.k !== pose.k || last?.s !== pose.s || this.pack.length >= this.heap) this.post();
    this.last = pose;
    this.sent = now;
  }

  // Hvor hodet og hendene er nå.
  posture() {
    const { game } = this;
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
      pose.o = this.firm();
      pose.g = short(game.floorAt(head.x, head.z));
    }
    pose.k = placeOf(game.bane);
    if (game.trip || game.travelling || game.quest?.finale) pose.s = 2; // på vei et sted, og ikke til å se
    return pose;
  }

  // Så mange plasseringer i hver melding. I modusene og med venner sendes hver for seg, for der betyr det mer.
  get heap() {
    const { room, game } = this;
    if (!room.open || ROUNDS.includes(room.place)) return 1;
    return [...this.guests.values()].some((g) => g.shown && g.head.distanceTo(game.head) < NEAR) ? PACK : FEW;
  }

  // Den siste er selve meldingen, og de før den ligger i q.
  post() {
    const now = this.pack.pop();
    this.room.pose(this.pack.length ? { ...now, q: this.pack.slice(1 - FEW) } : now);
    this.pack = [];
  }

  // Hendene som holder fast i noe eller står på noe, 1 for venstre og 2 for høyre. De andre ser dem nå helt fram dit.
  firm() {
    const { arms, slings } = this.game;
    const on = (side) => Boolean(arms?.hands[side].touch || slings?.held?.side === side);
    return (on('L') ? 1 : 0) + (on('R') ? 2 : 0);
  }

  // Slår dere hendene sammen, smeller det. Begge merker det hver for seg.
  clap(delta) {
    const { game, met } = this;
    const mine = Object.entries(game.hands());
    const were = this.palms ?? {};
    this.palms = Object.fromEntries(mine.map(([side, h]) => [side, h.position.clone().sub(game.head)]));
    const fast = (side) => delta > 0 && Boolean(were[side]) && were[side].distanceTo(this.palms[side]) / delta > SLAPS;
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
        if (this.room.open && !this.room.mate(guest.seat) && fast(side) && guest.head.distanceTo(game.head) > ROOM) this.room.teamUp(guest.seat); // slår dere hendene sammen, blir dere et lag
      }
    }
  }
}
