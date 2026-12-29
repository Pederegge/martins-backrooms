// To aper som holder til i lobbyen. De kaster ball med deg, prøver hattene, ser seg i speilet, hermer etter hendene dine og jubler når du treffer.
// De er ikke vennene fra jungelen, for dem må du finne selv. Det de finner på når ingenting skjer, står i apeliv.js.
//
// Stedene er i lobbyens egne mål, som i leker.js. Apene selv går i verdens mål.
import * as THREE from 'three';
import { chosenApe } from '../monstre/valgt.js';
import { loadApes } from './ape.js';
import { Mate } from './apeliv.js';
import { mangoFree, storyBegins, wasHome } from './lagret.js';
import { folkBoxes } from './lobbyfolk.js';
import { firstVisit } from './laaser.js';
import { HATS, chosenHat, hatOff, open, putHat } from './hatter.js';
import { Cuddle } from './kos.js';
import { nameTag } from './medspillere.js';
import { CD, CRATE, CW, FALL, HOOP } from './leker.js';
import { clasp, unclasp } from '../monstre/neve.js';
import { PINGPONG } from './plantegning.js';
import { between, gap, pick } from './smaatt.js';

const PALS = [
  { id: 'en', size: 1.02, fond: 1, likes: { beat: 2, tumble: 1.5, wander: 0.6 }, looks: { mandrill: 'Rumba' }, at: [3.3, 6.6], arm: 0.72 },
  { id: 'to', size: 0.84, fond: 1.6, likes: { hop: 2.5, tumble: 2, sit: 0.5, wander: 0.6 }, looks: { saki: 'Saki' }, at: [0.9, 8.6], arm: 0.55 },
]; // looks er slaget og navnet, de samme som i medspillere.js, så du kjenner dem igjen i modusene. arm er hvor ofte de treffer kurven
const EDGE = { x: [-2.15, 4.45], z: [0.55, 19.4] };
const WALK = 1.6;
const PLAYS = [3, 8];         // sekunder mellom hver gang de finner på noe med en leke eller en hatt
const CATCH = 0.5;            // så nær brystet må en leke fly før de kan ta den
const HANDS = 0.6;            // og så ofte klarer de det
const COMPANY = 5;            // er du nærmere enn dette, vil de helst kaste til deg
const HARD = 2.4;             // meter i sekundet før et dytt velter dem
const ENOUGH = 14;            // sekunder de prøver før de gir opp
const BUSY = ['couch', 'fetch', 'show', 'dress', 'preen', 'copy', 'greet', 'pong'];
const FACES = { show: 'happy', dress: 'busy', preen: 'brave', copy: 'laugh', greet: 'happy', bonk: 'laugh', fetch: 'happy' };

const V = (...a) => new THREE.Vector3(...a);

class Pal extends Mate {
  constructor(pals, ...rest) {
    super(...rest);
    Object.assign(this, { pals, next: between(2, 5), met: false, hat: null, lazy: 0 });
  }

  get busy() { return super.busy || BUSY.includes(this.act?.name); }

  get toy() { return this.pals.toys.held[this.who.id] ?? null; }

  face() {
    if (this.act?.name === 'pong') return this.act.mood > 0 ? 'laugh' : this.act.mood < 0 ? 'sad' : 'busy';
    if (this.act?.name !== 'couch') return FACES[this.act?.name] ?? super.face();
    const good = this.pals.lobby.sofa.feels(this);
    return good > 0.1 ? 'laugh' : good < -0.1 ? 'sad' : 'busy';
  }

  // Kommer den ikke av flekken, gir den opp og finner på noe annet.
  walk(delta, ...rest) {
    const there = super.walk(delta, ...rest);
    const { act } = this;
    if (there || !act) return there;
    act.tries = (act.tries ?? 0) + delta;
    act.from ??= { x: this.x, z: this.z };
    if (act.tries > 2.5) {
      if (gap(act.from, this) < 0.2) act.length = 0;
      act.tries = 0;
      act.from = null;
    }
    return false;
  }

  leave() {
    // Går den fra sofaen, hopper den ned foran den.
    if (this.act?.held && this.act.name === 'couch') this.jump = { from: V(this.x, this.chimp.ground, this.z), to: this.act.way.front, time: 0 };
    if (this.toy && !this.keep) this.pals.toys.drop(this.who.id);
    super.leave();
  }

  // Går videre til noe annet uten å miste det den holder.
  then(name, more) { this.keep = true; this.begin(name, { length: ENOUGH, ...more }); this.keep = false; }

  // Er det tid for det, blir det en leke eller en hatt. Ellers finner den på det aper finner på.
  choose(near) {
    if (this.next < 0) {
      this.next = between(...PLAYS);
      const { pals } = this;
      const hat = pals.freeHat();
      if (hat && Math.random() < (this.hat ? 0.12 : 0.3) && !pals.mates.some((m) => m.act?.name === 'dress')) { this.begin('dress', { length: ENOUGH, hat }); return; }
      const toy = pals.looseToy(this);
      if (toy) { this.begin('fetch', { length: ENOUGH, toy }); return; }
    }
    super.choose(near);
  }

  update(delta, eye) {
    this.next -= delta;
    this.lazy -= delta;
    this.eye = eye;
    this.notice(delta, eye);
    if (this.act?.name !== 'pong' && this.pals.inside(V(this.x, 0, this.z)).x > EDGE.x[1] + 0.2) this.begin('pong', { length: Infinity }); // hjem fra hallen
    super.update(delta, eye);
    // Hånda lukkes om bordtennisracketen når armen er på plass, se bordtennis.js.
    const pong = this.act?.name === 'pong' && this.act.there && !this.act.over && this.act.game?.bot?.mate === this ? this.act.game : null;
    if (pong) { const { figure, fingers, thumb } = pong.wrap; clasp(figure, 'R', fingers, thumb); } else if (this.clasped) unclasp(this.chimp.figure, 'R');
    this.clasped = Boolean(pong);
    this.land(delta);
    const { toy } = this;
    if (toy) toy.at.copy(this.pals.inside(this.act?.held2 ?? this.at(0.02, 0.55, 0.36)));
    if (this.blades) this.blades.rotation.y += delta * 9;
  }

  // Det som skjer rundt den: noe flyr mot den, noen slår, eller du løfter hendene.
  notice(delta, eye) {
    const { pals, act } = this;
    const chest = this.at(0, 0.6, 0.1);
    if (pals.panic) { if (act?.name !== 'cower') this.begin('cower', { length: 3 }); return; }
    if (['couch', 'pong'].includes(act?.name)) return; // den spiller eller ser på
    if (this.lazy < 0) {
      for (const t of pals.toys.toys) {
        if (t === act?.toy || pals.toys.holder(t) || t.speed.length() < 1.4 || (t.by === this.who.id && t.speed.y > -1)) continue;
        const at = pals.outside(t.at);
        if (at.distanceTo(chest) > CATCH + t.r) continue;
        this.lazy = 0.8;
        if (!this.toy && !t.giant && Math.random() < HANDS) {
          pals.toys.lend(this.who.id, t);
          this.cry('sjimp-glad', 0.7);
          this.then('show', { plan: pals.plan(this) });
        } else {
          // Rett i magen. Den spretter av, og apen ler.
          t.speed.multiplyScalar(-0.45).setY(1.6);
          this.bonk();
        }
        return;
      }
      for (const h of pals.toys.hitters ?? []) {
        const at = pals.outside(h.at);
        if (h.speed.length() < HARD || (at.distanceTo(chest) > 0.36 && at.distanceTo(this.at(0, 0.85, 0)) > 0.3)) continue;
        this.lazy = 1.2;
        pals.game.shudder?.(0.5, 60, h.side);
        this.bonk();
        return;
      }
    }
    if (!this.met && gap(eye, this) < 4.5) { this.met = true; this.begin('greet', { length: 2.6 }); return; }
    if (this.lazy < 0 && !this.busy && pals.waving && gap(eye, this) < 3.2) this.begin('copy', { length: Infinity });
  }

  bonk() {
    this.begin('tumble');
    this.chimp.heading = Math.atan2(this.x - this.eye.x, this.z - this.eye.z); // den ruller bort fra deg
    this.cry('sjimp-glad', 0.9);
  }

  // På vei ned fra sofaen.
  land(delta) {
    const { jump, chimp } = this;
    if (!jump) return;
    jump.time = Math.min(1, jump.time + delta * 3);
    const at = jump.from.clone().lerp(jump.to, jump.time);
    Object.assign(chimp, { x: at.x, z: at.z, ground: at.y + 0.18 * Math.sin(Math.PI * jump.time) });
    if (jump.time === 1) this.jump = null;
  }

  // --- Det de finner på her ---

  // Går bort til sofaen, hopper opp og spiller eller ser på. Se sofakrok.js.
  couch(delta, act, eye) {
    const { chimp, pals } = this;
    const { sofa } = pals.lobby;
    act.way ??= sofa.way(act.spot);
    const { front, seat, glass } = act.way;
    if (!act.up) {
      // Kommer den bakfra eller står noe i veien, hopper den over ryggen på sofaen i stedet for å gi seg.
      const { length } = act;
      const there = this.walk(delta, front, WALK * 1.35, 0.3) || (act.time > 2.5 && gap(this, seat) < 1.5);
      act.length = act.time > 14 ? 0 : length;
      if (!there) return { moving: true, look: glass };
      act.up = 0.001;
      act.from = V(this.x, chimp.ground, this.z);
      act.held = true;
    }
    if (act.up < 1) {
      act.up = Math.min(1, act.up + delta * 2.2);
      const at = act.from.clone().lerp(seat, act.up);
      Object.assign(chimp, { x: at.x, z: at.z, ground: at.y + (0.22 + 0.25 * Math.min(1, gap(act.from, seat))) * Math.sin(Math.PI * act.up) });
      this.turn(delta, glass.x, glass.z, 12);
      if (act.up < 1) return { look: glass };
    }
    act.seated = true;
    this.turn(delta, glass.x, glass.z, 6);
    const good = sofa.feels(this);
    const t = this.time;
    const plays = this.pad === 0 || this.pad === 1;
    if (good > 0.7) {
      if (!act.said) { act.said = true; if (Math.random() < 0.6) this.cry('sjimp-glad', 0.6); }
      chimp.ground = seat.y + 0.07 * Math.abs(Math.sin(t * 9));
      const up = (s) => this.at(s * 0.3, 0.95 + 0.08 * Math.sin(t * 12 + s), 0.12);
      return { look: glass, hands: { L: up(1), R: plays ? this.at(-0.1, 0.42, 0.28) : up(-1) } };
    }
    chimp.ground = seat.y;
    if (good <= 0) act.said = false;
    if (!plays) return { look: Math.sin(t * 0.5) > 0.93 ? eye : glass, roll: 0.06 * Math.sin(t * 0.8) };
    // Hele kroppen blir med når den styrer.
    const pad = sofa.console.minds[this.pad].pad ?? {};
    act.lean = (act.lean ?? 0) + ((pad.x ?? 0) * 0.16 - (act.lean ?? 0)) * Math.min(1, delta * 7);
    const press = pad.a || pad.b || pad.c ? 0.03 : 0;
    return { look: good < -0.4 ? this.at(0, 0.1, 0.5) : glass, roll: -act.lean, hands: { L: this.at(0.09, 0.36 + 0.3 * Math.abs(act.lean), 0.3), R: this.at(-0.09, 0.36 + press, 0.3) } };
  }

  // Går ut i hallen til bordtennisbordet og spiller, og går hjem igjen etterpå. game er PingPong i bordtennis.js. Utenfor stua finner den veien selv.
  pong(delta, act, eye) {
    const { chimp, pals } = this;
    const { game } = act;
    const here = pals.inside(V(this.x, 0, this.z));
    const spot = game?.stand;
    const over = act.over || !spot || game.bot.mate !== this;
    act.held = true;
    chimp.ground += (0 - chimp.ground) * Math.min(1, delta * 12);
    const step = (goal, speed, slack = 0.12) => {
      const far = gap(goal, here);
      if (far > slack) { here.x += ((goal.x - here.x) / far) * Math.min(far, speed * delta); here.z += ((goal.z - here.z) / far) * Math.min(far, speed * delta); }
      const at = pals.outside(here);
      if (far > slack) this.turn(delta, at.x + (at.x - this.x) * 50, at.z + (at.z - this.z) * 50, 9);
      Object.assign(chimp, { x: at.x, z: at.z });
      return far <= slack;
    };
    if (!over && !act.there) {
      const door = V(4.3, 0, 5.6);
      if (!act.through) {
        act.through = here.x > 4.7 || this.walk(delta, pals.outside(door), WALK * 1.7, 0.35);
        return { moving: true };
      }
      if (act.time > 14) { act.there = true; Object.assign(here, spot); }
      const side = V(7.6, 0, spot.z);
      act.round ||= here.x > side.x || step(side, WALK * 2, 0.2);
      if (act.round) act.there ||= step(spot, WALK * 2);
      return { moving: true };
    }
    if (over) {
      // Rundt bordet og inn i stua igjen.
      const inner = V(4.1, 0, 5.6);
      if (here.x < 4.3) { act.length = 0; return {}; }
      act.back ||= here.x < 7.7 || step(V(7.6, 0, here.z), WALK * 1.4, 0.2);
      if (act.back && step(inner, WALK * 1.4, 0.25)) act.length = 0;
      return { moving: true };
    }
    game.arrive();
    const lean = Math.max(-0.25, Math.min(0.25, (here.x - spot.x) * (spot.z < PINGPONG.z ? -1 : 1) * 1.2));
    const R = game.wrap.at;
    Object.assign(here, { x: here.x + (spot.x - here.x) * Math.min(1, delta * 9), z: spot.z });
    const at = pals.outside(here);
    Object.assign(chimp, { x: at.x, z: at.z });
    const ahead = pals.outside(V(here.x, 0.6, spot.z < PINGPONG.z ? 9 : 1));
    this.turn(delta, ahead.x, ahead.z, 9);
    act.since = (act.since ?? 0) + delta;
    if (act.since > 1.3) act.mood = 0;
    if (act.mood > 0) return { look: eye, hands: { L: this.at(0.3, 0.95 + 0.08 * Math.sin(this.time * 12), 0.12), R } };
    return { look: pals.outside(game.at), roll: lean, hands: { R } };
  }

  // Vinker når den ser deg første gang.
  greet(delta, act, eye) {
    if (!act.said) { act.said = true; this.cry('sjimp-glad', 0.9); }
    this.turn(delta, eye.x, eye.z);
    return { look: eye, hands: { L: this.at(0.36 + 0.09 * Math.sin(act.time * 11), 1.02, 0.1) } };
  }

  // Går bort til en leke og tar den.
  fetch(delta, act, eye) {
    const { pals } = this;
    const { toy } = act;
    if (pals.toys.holder(toy)) return null; // noen kom først
    const at = pals.outside(toy.at);
    if (!act.there) {
      const goal = pals.toys.crated(toy) ? pals.besideCrate(this) : at;
      if (toy.speed.length() > 2.5) { this.turn(delta, at.x, at.z); return { look: at }; }
      if (!this.walk(delta, goal, WALK, goal !== at ? 0.2 : gap(at, eye) < 1.2 ? 0.9 : 0.42)) return { moving: true, look: at };
      act.there = true;
      act.since = 0;
    }
    if (gap(at, this) > 1.2) { act.there = false; return {}; }
    act.since += delta;
    this.turn(delta, at.x, at.z, 9);
    if (act.since < 0.45) return { look: at, hands: { L: at.clone().lerp(this.at(0.1, 0.5, 0.3), 1 - Math.min(1, act.since / 0.4)), R: this.at(-0.14, 0.08, 0.2) } };
    pals.toys.lend(this.who.id, toy);
    this.then('show', { plan: pals.plan(this) });
    return {};
  }

  // Holder leken, stiller seg der den skal kaste fra, sikter og kaster. plan er hvem eller hva den kaster til.
  show(delta, act, eye) {
    const { toy, pals } = this;
    if (!toy) { // du tok den fra den
      this.begin('hop');
      return {};
    }
    const { plan } = act;
    if (plan === 'you' && gap(eye, this) > COMPANY + 1.5) act.plan = 'hoop';
    const pal = plan === 'pal' && pals.mates.find((m) => m !== this);
    const aim = plan === 'you' ? eye : pal ? V(pal.x, 0.7, pal.z) : pals.outside(HOOP);
    act.spot ??= plan === 'hoop' ? pals.shootFrom() : null;
    const both = (up, out) => { act.held2 = this.at(0, up, out); return { L: this.at(0.12, up, out - 0.02), R: this.at(-0.12, up, out - 0.02) }; };
    if (!act.aimed) {
      const far = gap(aim, this);
      const ready = act.spot ? this.walk(delta, act.spot, WALK, 0.25) : far < 2.8 ? true : this.walk(delta, aim, WALK, 2.2);
      if (!ready) { act.held2 = this.at(0.03, 0.62, 0.34); return { moving: true, look: aim }; }
      act.aimed = 0.001;
    }
    act.aimed += delta;
    this.turn(delta, aim.x, aim.z, 8);
    const t = act.aimed;
    // Viser den fram, tar sats, og kaster.
    if (t < 1.05) return { look: aim, hands: both(0.62 + 0.05 * Math.sin(t * 9), 0.34) };
    if (t < 1.35) return { look: aim, hands: both(0.62 + 1.0 * (t - 1.05), 0.34 - 0.5 * (t - 1.05)) };
    this.throw(toy, plan, plan === 'you' ? V(eye.x, eye.y - 0.16, eye.z) : aim);
    act.thrown = true;
    this.begin('sit', { length: 1.4, look: { at: aim, wait: 1.4 } });
    return { look: aim };
  }

  throw(toy, plan, to) {
    const { pals } = this;
    const goal = pals.inside(to);
    const sure = plan !== 'hoop' || Math.random() < this.who.arm;
    if (plan === 'hoop') goal.y += 0.06;
    if (!sure) goal.add(V(between(-0.2, 0.05), between(0, 0.15), pick([-1, 1]) * between(0.22, 0.4)));
    const flat = Math.hypot(goal.x - toy.at.x, goal.z - toy.at.z);
    const long = plan === 'hoop' ? 0.72 + 0.11 * flat : 0.42 + 0.13 * flat; // sekunder i lufta
    const speed = goal.sub(toy.at).divideScalar(long);
    speed.y += (FALL * long) / 2;
    pals.toys.drop(this.who.id, speed, true);
    this.lazy = 0.7;
    this.sound?.from('kast', [this.x, 0.7, this.z], { level: 0.5, reach: 4 });
  }

  // Tar en hatt fra veggen, og går for å se på seg selv.
  dress(delta, act) {
    const { pals } = this;
    const wall = pals.outside(V(pals.hatAt(act.hat), 0, 0.98));
    if (!act.there && !this.walk(delta, wall, WALK, 0.25)) return { moving: true };
    act.there = true;
    const at = pals.outside(V(pals.hatAt(act.hat), 0.9, 0.3));
    this.turn(delta, at.x, at.z, 9);
    act.since = (act.since ?? 0) + delta;
    if (act.since < 0.6) return { look: at, hands: { L: this.at(0.1, 0.5 + 0.85 * act.since, 0.35) } };
    pals.dress(this, act.hat);
    this.then('preen');
    return {};
  }

  // Foran speilet: snur på hodet, tar seg til hatten og er fornøyd.
  preen(delta, act) {
    const { pals } = this;
    act.at ??= pals.outside(V(between(-0.6, 0.7), 0, 1.25));
    if (!act.there && !this.walk(delta, act.at, WALK, 0.25)) return { moving: true };
    act.there = true;
    const glass = pals.outside(V(act.at.x === undefined ? 0 : pals.inside(act.at).x, 0.7, 0));
    this.turn(delta, glass.x, glass.z, 6);
    act.since = (act.since ?? 0) + delta;
    const t = act.since;
    if (t > 4.6) { this.begin('beat'); return {}; }
    return { nod: V(0.05, 0.55 * Math.sin(t * 2.1), 0.16 * Math.sin(t * 2.1 + 0.6)), hands: t > 1.4 && t < 3.4 ? { R: this.at(-0.2, 0.92, 0.1) } : null };
  }

  // Hermer: hendene dens gjør det dine gjør, som i et speil.
  copy(delta, act, eye) {
    const { pals } = this;
    act.calm = pals.waving ? 0 : (act.calm ?? 0) + delta;
    if (act.calm > 1.1 || gap(eye, this) > 4) { this.lazy = 2; this.begin(pick(['hop', 'beat', 'scratch'])); return {}; }
    this.turn(delta, eye.x, eye.z, 8);
    const { forward } = pals.game;
    const [fx, fz] = [forward.x, forward.z].map((v) => v / (Math.hypot(forward.x, forward.z) || 1));
    const hands = {};
    for (const [side, other] of [['L', 'R'], ['R', 'L']]) {
      const h = pals.game.hands()[side];
      if (!h) continue;
      const [dx, dy, dz] = [h.position.x - eye.x, h.position.y - eye.y, h.position.z - eye.z];
      const want = V(-dx * fz + dz * fx, 0.74 + dy, Math.max(0.05, dx * fx + dz * fz));
      const s = other === 'L' ? 1 : -1;
      want.x = s * THREE.MathUtils.clamp(s * want.x, 0.05, 0.5);
      want.y = THREE.MathUtils.clamp(want.y, 0.1, 1.15);
      want.z = Math.min(want.z, 0.42);
      act[other] ??= want.clone();
      act[other].lerp(want, Math.min(1, delta * 9)); // litt etter, for den må se det først
      hands[other] = this.at(...act[other]);
    }
    return { look: eye, hands };
  }
}

export class Pals {
  constructor(lobby) {
    const { game } = lobby;
    Object.assign(this, { lobby, game, mates: [], toys: lobby.toys, waving: false });
    this.group = new THREE.Group();
    this.cuddle = new Cuddle(game, game.quest?.claps);
    const [table, ...others] = lobby.toys.boxes;
    const seats = others.splice(0, 2); // krakkene går i ett med bordet, ellers blir de stående i kroken mellom dem
    const set = seats.reduce((all, b) => all.union(b), table.clone());
    this.walls = [set, ...others].filter((b) => b.min.y < 0.7 && b.max.x - b.min.x > 0.05 && b.max.z - b.min.z > 0.05).map((b) => ({ x: [b.min.x, b.max.x], z: [b.min.z, b.max.z] }));
    this.walls.push({ x: [CRATE.x - CW, CRATE.x + CW], z: [CRATE.z - CD, CRATE.z + CD] });
    this.walls.push(...folkBoxes());
    // Hjørnene de kan gå rundt når noe står i veien.
    const out = 0.42;
    this.corners = this.walls.flatMap(({ x, z }) => [[x[0] - out, z[0] - out], [x[1] + out, z[0] - out], [x[0] - out, z[1] + out], [x[1] + out, z[1] + out]]).filter(([x, z]) => this.clear(x, z));
    this.place = {
      ground: () => 0,
      free: (x, z) => { const p = this.inside(V(x, 0, z)); return this.clear(p.x, p.z); },
      route: (mate, goal) => this.route(mate, goal),
      home: { ...this.outside(V(1.6, 0, 7.4)), r: 3.6 },
      pals: [], yields: true,
    };
    lobby.toys.onGoal = (t) => {
      for (const m of this.mates) if (!m.busy) m.begin(t.by === m.who.id ? 'beat' : 'hop');
    };
    if (lobby.hats) lobby.hats.onTake = (kind, who) => {
      if (!who) return;
      this.undress(who);
      who.begin('scratch');
      who.cry('sjimp-klynk2', 0.8);
    };
    this.load().catch((error) => { console.error(error); });
  }

  // De ser ikke ut som deg.
  async load() {
    // Første gang er det ingen her, se stengt.js, og ikke når historien begynner. Har du fullført den, er de her uansett (Peder 29.12.2026).
    if (firstVisit() || !mangoFree() || (storyBegins() && !wasHome()) || this.mates.length) return;
    const looks = PALS.map((p) => Object.keys(p.looks).find((k) => k !== chosenApe()));
    const files = await Promise.all(looks.map((k) => loadApes(k)));
    if (this.gone) return;
    const { game } = this;
    this.game.world.group.add(this.group);
    this.mates = PALS.map(({ at, looks: names, ...who }, i) => {
      const { x, z } = this.outside(V(at[0], 0, at[1]));
      const mate = new Pal(this, files[i], game.figureLight, this.group, this.place, { x, z, size: who.size, sound: game.sound, heading: this.lobby.group.rotation.y + Math.PI });
      mate.who = { ...who, name: names[looks[i]], ape: looks[i] };
      return mate;
    });
    game.cold = true;
  }

  outside(p) { return p.clone().applyMatrix4(this.lobby.group.matrixWorld); }
  inside(p) { return this.lobby.group.worldToLocal(p.clone()); }

  clear(x, z, room = 0.24) {
    if (x < EDGE.x[0] || x > EDGE.x[1] || z < EDGE.z[0] || z > EDGE.z[1]) return false;
    return !this.walls.some((b) => x > b.x[0] - room && x < b.x[1] + room && z > b.z[0] - room && z < b.z[1] + room);
  }

  // Står det noe i stua her? For dem som går rundt i hele lobbyen, se folger.js. Stedet er i verden.
  blocks(x, z) {
    const p = this.inside(V(x, 0, z));
    return p.x > EDGE.x[0] && p.x < EDGE.x[1] && p.z > EDGE.z[0] && p.z < EDGE.z[1] && !this.clear(p.x, p.z);
  }

  sees(a, b) {
    const far = Math.hypot(a.x - b.x, a.z - b.z);
    const n = Math.ceil(far / 0.12);
    // Leken kan ligge inntil bordet, så helt ytterst i hver ende er det greit.
    for (let i = 1; i < n; i++) if (Math.min(i, n - i) * (far / n) > 0.3 && !this.clear(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, 0.16)) return false;
    return true;
  }

  // Det neste stedet å gå mot. Står bordet i veien, blir det et hjørne på veien rundt.
  route(mate, goal) {
    const [from, to] = [this.inside(V(mate.x, 0, mate.z)), this.inside(V(goal.x, 0, goal.z))];
    if (this.sees(from, to)) { mate.via = null; return goal; }
    const { via } = mate;
    if (via && gap(via.to, to) < 0.4 && Math.hypot(via.x - from.x, via.z - from.z) > 0.2 && this.sees(from, via)) return this.outside(V(via.x, 0, via.z));
    // Korteste vei gjennom hjørnene.
    const spots = this.corners.map(([x, z]) => ({ x, z, cost: Infinity, first: null, done: false }));
    for (const s of spots) if (this.sees(from, s)) {
      const cost = Math.hypot(s.x - from.x, s.z - from.z);
      Object.assign(s, { cost, first: cost > 0.25 ? s : null }); // står den alt i hjørnet, gjelder det neste
    }
    let best = null;
    for (;;) {
      const s = spots.filter((o) => !o.done && o.cost < Infinity).sort((a, b) => a.cost - b.cost)[0];
      if (!s) break;
      s.done = true;
      if (this.sees(s, to)) { best = s; break; }
      for (const o of spots) {
        const cost = s.cost + Math.hypot(o.x - s.x, o.z - s.z);
        if (!o.done && cost < o.cost && this.sees(s, o)) Object.assign(o, { cost, first: s.first ?? o });
      }
    }
    if (!best?.first) return goal;
    mate.via = { x: best.first.x, z: best.first.z, to };
    return this.outside(V(best.first.x, 0, best.first.z));
  }

  // En leke ingen bruker, og som det går an å nå. De som ligger utover gulvet, går først.
  looseToy(mate) {
    const { toys } = this;
    const taken = this.mates.map((m) => m.act?.toy);
    const can = toys.toys.filter((t) => !t.giant && t.at.y < 0.42 && !toys.holder(t) && !taken.includes(t) && t.speed.length() < 1 && (toys.crated(t) || this.clear(t.at.x, t.at.z, 0.02)));
    const near = this.inside(V(mate.x, 0, mate.z));
    const loose = can.filter((t) => !toys.crated(t)).sort((a, b) => gap(a.at, near) - gap(b.at, near));
    return loose[0] ?? pick(can.filter((t) => t.voice === 'ball')) ?? null;
  }

  plan(mate) {
    if (gap(this.game.head, mate) < COMPANY && this.here && Math.random() < 0.65) return 'you';
    const pal = this.mates.find((m) => m !== mate);
    return pal && !pal.busy && gap(pal, mate) < 4.5 && Math.random() < 0.45 ? 'pal' : 'hoop';
  }

  besideCrate(mate) {
    const p = this.inside(V(mate.x, 0, mate.z));
    const spots = [[-CW - 0.3, 0], [CW + 0.3, 0], [0, -CD - 0.3], [0, CD + 0.3]].map(([x, z]) => V(CRATE.x + x, 0, CRATE.z + z));
    return this.outside(spots.sort((a, b) => gap(a, p) - gap(b, p))[0]);
  }

  shootFrom() { return this.outside(V(HOOP.x - between(1, 1.35), 0, HOOP.z + between(0.4, 1.1))); }

  // --- Hattene ---

  // Hattene henger i garderoben, og dit går de ikke.
  freeHat() {
    if (this.lobby.hats.root.parent !== this.lobby.group) return null;
    const { lent } = this.lobby.hats;
    return pick(HATS.filter((h) => open(h) && h.kind !== chosenHat() && !lent.has(h.kind)))?.kind;
  }

  hatAt(kind) { return this.lobby.hats.root.position.x + this.lobby.hats.placeOf(HATS.findIndex((h) => h.kind === kind))[0]; }

  dress(mate, kind) {
    const { hats } = this.lobby;
    if (kind === chosenHat() || hats.lent.has(kind)) return; // du var raskere
    this.undress(mate);
    const { figure } = mate.chimp;
    const { hats: on, blades } = putHat(figure, mate.chimp.root, kind);
    if (!on) return;
    [mate.hat] = on;
    mate.blades = blades;
    mate.wears = kind;
    hats.lent.set(kind, mate);
    hats.draw();
    this.game.sound?.from('knapp', [mate.x, 0.8, mate.z], { level: 0.5, reach: 3 });
  }

  undress(mate) {
    if (!mate.hat) return;
    hatOff({ figure: mate.chimp.figure, hats: [mate.hat, mate.blades].filter(Boolean) });
    mate.hat = mate.blades = null;
    this.lobby.hats.lent.delete(mate.wears);
  }

  update(delta) {
    const { lobby, game, mates } = this;
    this.group.visible = lobby.group.visible;
    if (!mates.length || !this.group.visible || delta <= 0) return;
    this.here = lobby.where() === 'lobby';
    this.panic = lobby.panic > 0;
    const { head } = game;
    this.waving = Boolean(game.inVR && this.here && Object.values(game.hands()).some((h) => h && h.position.y > head.y + 0.06));
    for (const m of mates) m.update(Math.min(delta, 0.05), head);
    this.label();
    if (this.here) this.cuddle.update(delta, mates);
  }

  // Er det fremmede her, skal du se hvem som ikke er ekte.
  label() {
    const on = this.game.together.room.open;
    for (const m of this.mates) {
      if (on && !m.sign) { m.sign = nameTag(m.who.name ?? m.name ?? 'Ape', '#ece6d4', 'COMPUTER'); m.sign.material.opacity = 1; this.group.add(m.sign); }
      if (!m.sign) continue;
      m.sign.visible = on;
      m.sign.position.copy(m.at(0, 1.02, 0));
      m.sign.position.y += 0.15;
    }
  }

  dispose() {
    this.gone = true;
    for (const m of [...this.mates]) { m.sign?.material.map.dispose(); m.sign?.material.dispose(); this.undress(m); m.dispose(); }
    this.mates = [];
    this.group.removeFromParent();
  }
}
