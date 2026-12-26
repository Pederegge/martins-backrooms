// Vennene dine leder deg gjennom aperiket i starten: Kiki gir deg en klem ved pytten, Pip løper foran og ser seg tilbake,
// og Bo venter der noe skal læres. De gjør alt først, så du ser hvordan, og til slutt klatrer dere opp i trekronene sammen.
// Det siste stykket, ute på utsiktspunktet, står i utsikt.js.
import * as THREE from 'three';
import { FRIENDS, Mate } from './apeliv.js';
import { LOG, TREE } from './jungel.js';
import { gap } from './smaatt.js';

const [BO, KIKI, PIP] = [0, 1, 2];
const MEETS = 7;           // sekunder ved pytten før Kiki kommer, om du ikke er ferdig med bananen da
const HUGGED = 16;         // og så lenge venter vi på at klemmen er over
const LEAP = 0.7;          // sekunder et sprang over stokken tar
const RUN = [2.6, 5.2];    // så fort løper de: når du står, og når du er på vei
const UP = { [BO]: 5, [KIKI]: 4.2, [PIP]: 3.4 }; // så høyt sitter de i treet og venter
const SIDE = { [BO]: 2.6, [KIKI]: 1.45, [PIP]: -1.45 }; // hvor på treet, sett fra der du kommer
const smooth = THREE.MathUtils.smoothstep;

// En venn som også kan hoppe over ting og legge hånda på noe.
export class Friend extends Mate {
  // Over stokken i ett sprang. act.to er der den lander.
  leap(delta, act) {
    const { chimp } = this;
    act.from ??= { x: chimp.x, z: chimp.z };
    const t = Math.min(1, act.time / LEAP);
    chimp.x = act.from.x + (act.to.x - act.from.x) * t;
    chimp.z = act.from.z + (act.to.z - act.from.z) * t;
    act.high = 0.95 * Math.sin(Math.PI * t);
    this.turn(delta, act.to.x, act.to.z, 9);
    if (t >= 1) return null;
    const hand = (s) => this.at(s * 0.3, 0.75 + 0.2 * Math.sin(Math.PI * t), 0.25);
    return { moving: true, look: this.eye, hands: { L: hand(1), R: hand(-1) } };
  }

  // Legger hånda på act.at, og ser på deg innimellom.
  touch(delta, act, eye) {
    this.turn(delta, act.at.x, act.at.z, 6);
    const pat = 0.05 * Math.max(0, Math.sin(act.time * 7));
    const from = this.at(0, 0.5, 0);
    const far = Math.min(1, (0.72 * this.size) / Math.max(0.2, act.at.distanceTo(from)));
    const palm = from.lerp(act.at, far * (1 - pat));
    const [side, other] = this.at(0.2, 0.5, 0).distanceTo(act.at) < this.at(-0.2, 0.5, 0).distanceTo(act.at) ? ['L', 0.12] : ['R', -0.12];
    return { look: Math.sin(act.time * 1.3) > -0.2 ? eye : act.at, mood: 'happy', hands: { [side]: this.at(other, 0.35, 0.2).lerp(palm, smooth(act.time, 0, 0.4)) } };
  }

  // Vinker deg med seg, med hele armen.
  beckon(delta, act, eye) {
    this.turn(delta, eye.x, eye.z, 6);
    act.high = 0.1 * Math.abs(Math.sin(act.time * 5.5));
    return { look: eye, mood: 'happy', hands: { L: this.at(0.36 + 0.12 * Math.sin(act.time * 8), 0.95, 0.12), R: this.at(-0.14, 0.4, 0.2) } };
  }
}

export const friends = (file, light, group, place, sound, spots) => FRIENDS.map((who) => Object.assign(new Friend(file, light, group, place, { x: spots[who.id][0], z: spots[who.id][1], heading: who.id, who, legs: true, sound }), { id: who.id }));

// En klem som hører til fortellingen. Den gir ikke poeng, for da ville det stått oppå bildet.
export function embrace(cuddle, mate, then = null) {
  mate.onHug = (m) => { cuddle.name(m); cuddle.game.shudder?.(0.18, 500); then?.(m); };
  mate.begin('seek', { length: 14 });
}

export class Leaders {
  // mates er de tre vennene, cuddle det de gjør når du klapper dem, puddle pytten og lessons det du skal lære.
  constructor(game, { mates, cuddle, puddle, lessons }) {
    Object.assign(this, { game, mates, cuddle, puddle, lessons, time: 0, part: 'pytt', since: 0, last: -1 });
    cuddle.wait = Infinity; // hvem som gir deg en klem, og når, er bestemt her
  }

  get met() { return this.part !== 'pytt'; }

  who(id) { return this.mates.find((m) => m.id === id); }

  update(delta) {
    const { game: { head }, mates, cuddle, lessons } = this;
    this.time += delta;
    this.since += delta;
    cuddle.update(delta, mates);
    if (this.part === 'pytt') { this.meet(delta); return; }
    const { now } = lessons;
    if (now !== this.last) { this.last = now; this.cheer = now > 0 ? 1.1 : 0; if (now > 0) this.who(KIKI)?.cry('sjimp-glad', 1); }
    this.cheer = Math.max(0, this.cheer - delta);
    const quick = this.was ? gap(head, this.was) / Math.max(delta, 0.001) : 0;
    this.was = { x: head.x, z: head.z };
    this.pace = (this.pace ?? 0) + (quick - (this.pace ?? 0)) * Math.min(1, delta * 2);
    for (const m of mates) m.update(delta, head, this.lead(m, now));
  }

  // Kiki kommer bort til deg ved pytten og gir deg en klem. De andre leker rett bak henne.
  meet(delta) {
    const { game, game: { head }, mates, cuddle, puddle } = this;
    const kiki = this.who(KIKI);
    if (this.sent === undefined && (puddle.bites >= 3 || puddle.done || this.time > MEETS)) {
      this.sent = this.time;
      embrace(cuddle, kiki, () => { this.hugged = this.time; });
      kiki.cry('sjimp-glad', 1.2);
    }
    if (this.sent !== undefined && this.hugged === undefined && kiki.act?.name !== 'seek') { // du flyttet deg, så hun prøver igjen
      if (this.time - this.sent < HUGGED) kiki.begin('seek', { length: 14 });
    }
    if (this.sent !== undefined) this.face(delta, kiki);
    for (const m of mates) m.update(delta, head, null);
    const over = this.hugged !== undefined ? kiki.act?.name !== 'seek' : this.time - (this.sent ?? this.time) > HUGGED;
    if (!over) return;
    if (!puddle.done) puddle.over ||= 0.01; // resten av bananen får være
    Object.assign(this, { part: 'vei', since: 0 });
    this.who(PIP)?.cry('sjimp-rop', 1.3);
  }

  // På skjerm ser du ned i pytten. Da løfter du blikket og ser på den som kommer.
  face(delta, m) {
    const { game: { camera, head, forward, inVR }, game } = this;
    if (inVR || this.hugged !== undefined && this.time - this.hugged > 2) return;
    const off = Math.atan2(-(m.x - head.x), -(m.z - head.z)) - Math.atan2(-forward.x, -forward.z);
    const quick = Math.min(1, delta * 2.6);
    camera.rotation.x += (-0.12 - camera.rotation.x) * quick;
    game.turnBody(Math.atan2(Math.sin(off), Math.cos(off)) * quick);
  }

  // Dit hver av dem skal nå.
  lead(m, now) {
    const { head } = this.game;
    const speed = RUN[0] + (RUN[1] - RUN[0]) * smooth(this.pace, 0.4, 3);
    if (m.act?.name === 'leap') return null;
    if (now >= 3) return this.tree(m, speed);
    let at;
    let act = 'beckon';
    if (now === 0) at = [[32.9, 43.8], [head.x + 1.3, Math.max(44.4, head.z - 1.9)], [30, 44.4]][m.id];
    else if (now === 1) at = [[33.2, LOG + 1.4], [head.x + 1.3, Math.max(LOG + 1.6, head.z - 2)], [29.8, Math.max(LOG + 1.5, head.z - 3.4)]][m.id];
    else { // Pip og Bo er over, og viser at det går. Kiki venter på deg.
      at = [[33, LOG - 2.2], [head.x + 1.5, Math.max(LOG + 1.2, head.z - 0.6)], [30, LOG - 1.9]][m.id];
      if (m.id === KIKI && head.z < LOG) at = [32.4, LOG - 1.6];
    }
    if (this.cheer > 0 && gap(m, head) < 6) act = m.id === BO ? 'beat' : 'hop';
    const goal = { x: THREE.MathUtils.clamp(at[0], 28, 34.4), z: at[1] };
    const jump = this.over(m, goal, speed);
    return m.act?.name === 'leap' ? null : jump ?? { ...goal, close: 0.5, speed, act };
  }

  // Er stokken mellom den og målet, tar den sats og hopper.
  over(m, at, speed) {
    const side = Math.sign(m.z - LOG);
    if (Math.sign(at.z - LOG) === side) return null;
    const from = { x: THREE.MathUtils.clamp(m.x, 28.4, 33.8), z: LOG + side * 1.2 };
    if (Math.abs(m.z - LOG) > 2.2) return { ...from, close: 0.15, speed };
    m.begin('leap', { length: LEAP + 0.05, to: { x: from.x, z: LOG - side * 1.2 } });
    m.cry('sjimp-glad', 0.9);
    return null;
  }

  // Opp i treet, en på hver side av der du skal klatre. Der henger de og vinker på deg.
  tree(m, speed) {
    const { act } = m;
    if (act?.name === 'climb') {
      if (act.step !== 'to') Object.assign(act, { top: UP[m.id], length: Infinity });
      if (act.step === 'hang') act.wait = 2;
      return null;
    }
    const a = SIDE[m.id];
    const at = { x: TREE.x + Math.sin(a) * 1.5, z: TREE.z + Math.cos(a) * 1.5 };
    const jump = this.over(m, at, speed);
    if (jump || m.act?.name === 'leap') return jump;
    if (gap(m, at) > 1.5) return { ...at, close: 0.5, speed: Math.max(speed, 3.4) };
    m.begin('climb', { perch: TREE, step: 'to', up: 0, length: Infinity });
    return null;
  }
}
