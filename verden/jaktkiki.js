// Nøkkelen er ferdig, og du går ut i gangene igjen. Der ute løper vakten med Kiki over skulderen, og du skal etter.
// Han holder seg så vidt foran deg hele veien til porten. Sakker du av, stopper han og ser seg tilbake, så du aldri mister dem, og aldri tar dem igjen.
// Siste stykket inn i portalen er det samme som før, se bortfort.js. Ingen monstre er i veien mens det varer.
import * as THREE from 'three';
import { CELL, cellIndex } from './bane.js';
import { Taken } from './bortfort.js';
import { tell } from './fortell.js';
import { leapsIn } from './gaainn.js';
import { gap } from './smaatt.js';
import { stepsFrom } from './steder.js';

const DOOR = 3.4;             // så nær døra, i meter, er du når det begynner
const [AHEAD, WAITS] = [4.4, 6.4]; // så langt foran deg løper han, og så langt foran stopper han og venter
const [FAST, TOP, SLOW] = [3.9, 9, 1.6]; // meter i sekundet: som du løper, det meste han klarer, og når han er godt foran
const CROWDS = 0.4;           // kommer du opp på siden av ham eller forbi, stopper han. Han løper aldri etter deg
const [SKIPS, FURTHER] = [3.2, 14]; // og når han er ute av syne, står han så langt foran deg igjen, bak et hjørne om det finnes
const GIVES = 5;              // står du stille så lenge, viser Mango vei i stedet
const LOST = 20;              // er du så langt unna, begynner det på nytt der du er
const LAST = 1;               // ruter foran porten, der han venter til du ser ham
const CRIES = [2.6, 4.2];     // sekunder mellom ropene hennes
const CLEARS = 9;             // monstre nærmere ham enn dette, går hjem
const SUCKS = 1.4;            // så nær porten blir du dratt med inn etter dem
const PAST = 1.6;             // så langt videre på veien er du når du har falt
const EYES = 1.5;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const [ROOM, BAD, TIGHT] = [0.38, 9, 4]; // plassen du trenger, og hvor mange ruters omvei det er verdt å slippe et møbel midt i ruta, eller i veien mellom to
const WET = 40;                // og så mye omvei det er verdt å slippe vannet
const STUCK = 2.5;            // står du fast så lenge, stopper ikke møblene deg de neste meterne
const middle = (n) => (n + 0.5) * CELL;

// Hvor langt det er til porten fra hver rute når du helst vil slippe møblene.
function roads(bane, portal) {
  const open = stepsFrom(bane, portal);
  const { furniture } = bane;
  const full = furniture?.crowded(ROOM);
  const far = new Map([[cellIndex(portal.x, portal.y), 0]]);
  const list = [[portal.x, portal.y]];
  const tight = new Map();
  const cost = (x, y, nx, ny, side) => {
    const key = cellIndex(x, y) * 4 + side;
    if (!tight.has(key)) tight.set(key, 1 + (bane.water[cellIndex(nx, ny)] ? WET : 0) + (full?.has(cellIndex(nx, ny)) ? BAD : 0) + (furniture && !furniture.clear(middle(x), middle(y), middle(nx), middle(ny), ROOM) ? TIGHT : 0));
    return tight.get(key);
  };
  for (const [x, y] of list) for (const [side, [dx, dy]] of SIDES.entries()) {
    const [nx, ny] = [x + dx, y + dy];
    const i = cellIndex(nx, ny);
    if (!bane.floorAt(nx, ny) || open[i] < 0 || bane.edge(dx !== 0, Math.max(x, nx), Math.max(y, ny))) continue;
    const much = far.get(cellIndex(x, y)) + cost(x, y, nx, ny, side);
    if (much < (far.get(i) ?? Infinity)) { far.set(i, much); list.push([nx, ny]); }
  }
  return { far, cost };
}

export class Chase extends Taken {
  constructor(quest, portal) {
    super(quest, portal);
    const { lobby, bane } = quest;
    this.portal = portal;
    this.real = { gate: this.gate, out: this.out };
    this.roads = roads(bane, portal);
    this.door = lobby.gate.localToWorld(V(0, 0, 0));
    this.speed = this.idle = this.shut = 0;
    this.game.sound.prepare?.('sjimp-klynk2');
  }

  get flees() { return this.state === 'flykter'; }

  // Han går foran og viser vei, så da er det ikke bruk for Mango.
  // Ser du ham ikke, for eksempel fordi du ennå står inne i lobbyen, er det Mango som viser hvor de ble av.
  get leads() {
    const { quest: { bane, lobby }, game: { head }, gate } = this;
    return this.flees && this.idle < GIVES && lobby.where() === 'ute' && !bane.wallsBetween(head.x, head.z, gate.x, gate.z);
  }

  get walking() { return this.flees || super.walking; }

  // Midten av rutene fra deg og til porten. Står det noe i veien, går han rundt.
  route(from) {
    const { bane } = this.quest;
    const path = [V(from.x, 0, from.z)];
    const { far, cost } = this.roads;
    // Står du inntil et hjørne som regnes som vegg, begynner det i den nærmeste ruta ved siden av.
    let at = null;
    for (const [dx, dy] of [[0, 0], ...SIDES]) {
      const cell = { x: Math.floor(from.x / CELL) + dx, y: Math.floor(from.z / CELL) + dy };
      if (far.has(cellIndex(cell.x, cell.y)) && !(at && gap(from, { x: middle(cell.x), z: middle(cell.y) }) >= gap(from, { x: middle(at.x), z: middle(at.y) }))) { at = cell; if (!dx && !dy) break; }
    }
    if (!at) return null;
    const full = bane.furniture?.crowded(ROOM);
    let last = -1;
    while (far.get(cellIndex(at.x, at.y)) > 0) {
      const here = at;
      let best = Infinity;
      for (const [turn, [dx, dy]] of SIDES.entries()) {
        const [x, y] = [here.x + dx, here.y + dy];
        const left = far.get(cellIndex(x, y));
        if (left === undefined || !bane.floorAt(x, y) || bane.edge(dx !== 0, Math.max(here.x, x), Math.max(here.y, y)) || left >= far.get(cellIndex(here.x, here.y))) continue;
        const much = left + cost(x, y, here.x, here.y, (turn + 2) % 4) - (turn === last ? 0.5 : 0); // helst rett fram
        if (much < best) { best = much; at = { x, y, turn }; }
      }
      if (at === here) return null;
      last = at.turn;
      const [a, b] = [path[path.length - 1], V(middle(at.x), 0, middle(at.y))];
      if (full?.has(cellIndex(at.x, at.y)) && far.get(cellIndex(at.x, at.y)) > 0 && gap(a, b) < 2.5) continue; // midten er opptatt, så han går forbi
      for (let i = 0, here = a; i < 4 && bane.furniture && !bane.furniture.clear(here.x, here.z, b.x, b.z, 0.3); i++) {
        const round = bane.furniture.way(bane, here, b, 0.4, 0.34);
        if (!round || gap(round, here) < 0.1) break;
        path.push(here = V(round.x, 0, round.z));
      }
      path.push(b);
    }
    return path.length > 1 ? path : null;
  }

  // Lag veien på nytt fra der du er, og sett ham så langt fram som du kan se.
  begin() {
    const { game: { head, sound }, quest: { bane } } = this;
    const path = this.route(head);
    if (!path) return false;
    const marks = [0];
    for (let i = 1; i < path.length; i++) marks.push(marks[i - 1] + gap(path[i], path[i - 1]));
    Object.assign(this, { path, marks, you: 0, idle: 0, speed: FAST, cry: 1.6 });
    this.s = 1.6;
    while (this.s < AHEAD && this.s < this.end) {
      const p = this.on(this.s + 0.4);
      if (bane.wallsBetween(head.x, head.z, p.x, p.z)) break;
      this.s += 0.4;
    }
    this.group.visible = true;
    this.next('flykter');
    this.way = undefined;
    this.place(0); // ellers står han igjen ved porten, og er for langt unna
    const p = this.on(this.s);
    this.noise('sjimp-skrik', { x: p.x, y: EYES, z: p.z }, { level: 2.4, rate: 1.12, reach: 14 });
    sound.listen?.(3);
    tell(this.game, this.began ? 'jakt-igjen' : 'jakt');
    this.began = true;
    return true;
  }

  get end() { return this.marks[this.marks.length - 1 - LAST]; }

  // Møblene stopper deg igjen.
  firm() { const { furniture } = this.quest.bane; if (furniture) furniture.soft = false; this.eased = 0; }

  dispose() { this.firm(); super.dispose(); }

  // Punktet s meter ut på veien, og retningen der. Hjørnene er rundet.
  on(s) {
    const { path, marks } = this;
    let i = 1;
    while (i < marks.length - 1 && marks[i] < s) i++;
    const t = Math.min(1, Math.max(0, (s - marks[i - 1]) / (marks[i] - marks[i - 1] || 1)));
    return V(0, 0, 0).lerpVectors(path[i - 1], path[i], t);
  }

  // Hvor langt du er kommet. Bare litt fram og tilbake fra der du var, for gangen på den andre siden av veggen er også nær.
  follow({ x, z }) {
    let best = Infinity;
    let you = this.you;
    const { bane } = this.quest;
    for (let s = Math.max(0, this.you - 4); s <= Math.min(this.end, this.you + 6); s += 0.25) {
      const p = this.on(s);
      const far = gap(p, { x, z });
      if (far < best && (s <= this.s || !bane.wallsBetween(x, z, p.x, p.z))) [best, you] = [far, s];
    }
    this.you = you;
  }

  // Er du kommet forbi ham, og ser du ham ikke, er han foran deg igjen neste gang du ser ham.
  overtaken() {
    const { game: { head, forward: f }, quest: { bane }, gate } = this;
    const seen = (p) => ((p.x - head.x) * f.x + (p.z - head.z) * f.z) / ((gap(p, head) || 1) * (Math.hypot(f.x, f.z) || 1)) > 0.2 && !bane.wallsBetween(head.x, head.z, p.x, p.z);
    if (this.you < this.s - CROWDS || seen(gate)) return;
    for (let s = this.you + SKIPS; s <= Math.min(this.end, this.you + FURTHER); s += 0.4) if (!seen(this.on(s))) { this.s = s; this.speed = FAST; return; }
    // Du er framme før ham. Da går han inn i porten like foran deg.
    if (this.end - this.you < SKIPS + 1 && this.idle > 0.4) this.s = this.end;
  }

  update(delta) {
    const { game, quest, kiki } = this;
    if (!kiki || (this.state !== 'venter' && !this.flees)) { super.update(delta); this.after(); return; }
    if (game.trip || game.scare || quest.finale) return;
    const { head } = game;
    this.time += delta;
    if (!this.flees) {
      if (this.time < 1 || (quest.lobby.where() !== 'ute' && gap(head, this.door) > DOOR)) return;
      if (gap(head, this.real.gate) < 5 || !this.begin()) super.update(delta); // du er alt framme
      return;
    }
    if (gap(head, this.gate) > LOST) { this.shut += delta; if (this.shut > 1) { this.firm(); this.group.visible = false; this.shut = 0; this.next('venter'); } return; }
    this.shut = 0;
    this.sweep();
    const was = this.you;
    this.follow(head);
    this.idle = this.you > was + 0.01 ? 0 : this.idle + delta;
    this.overtaken();
    if (this.idle > STUCK) this.eased = this.you + 4;
    if (quest.bane.furniture) quest.bane.furniture.soft = this.you < (this.eased ?? 0);
    const ahead = this.s - this.you;
    const near = gap(head, this.gate);
    const last = this.s >= this.end;
    let wants = ahead > WAITS ? 0 : THREE.MathUtils.clamp(FAST + (AHEAD - ahead) * 1.7, SLOW, TOP);
    if (last || ahead < CROWDS) wants = 0; // du er kommet opp på siden av ham eller forbi
    this.speed += (wants - this.speed) * Math.min(1, delta * 6);
    this.s = Math.min(this.end, this.s + this.speed * delta);
    if (last && near < WAITS && !quest.bane.wallsBetween(head.x, head.z, this.gate.x, this.gate.z)) { this.leap(); return; }
    this.place(delta);
    this.sounds(delta);
    this.pose(delta, head);
  }

  // Falt du i et hull på veien, står du på den andre siden av det når det blir lyst, med ansiktet mot ham. Det koster ikke noe liv.
  get rescue() {
    if (!this.path || this.state === 'venter') return null;
    const s = Math.max(0, Math.min(this.end, this.s - 2.5, this.you + PAST));
    const [p, to] = [this.on(s), this.on(s + 1.5)];
    return { x: p.x / CELL - 0.5, y: p.z / CELL - 0.5, turn: Math.atan2(to.x - p.x, p.z - to.z) / (Math.PI / 2), saved: true };
  }

  // Der han er nå. Kroppen følger veien, og hun henger bak ham.
  place(delta) {
    const { quest: { bane } } = this;
    const [p, on] = [this.on(this.s), this.on(this.s + 0.9)];
    const way = Math.atan2(on.x - p.x, on.z - p.z);
    if (gap(p, on) > 0.05) this.way = this.way === undefined ? way : this.way + Math.atan2(Math.sin(way - this.way), Math.cos(way - this.way)) * Math.min(1, delta * 8);
    const deep = bane.depthAt(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
    this.sunk = (this.sunk ?? 0) + (Math.min(deep, 0.9) - (this.sunk ?? 0)) * Math.min(1, delta * 9); // må han uti, vasser han
    this.gate = p.setY(bane.groundAt(p.x, p.z) - this.sunk);
    this.out = { x: -Math.sin(this.way ?? 0), z: -Math.cos(this.way ?? 0) };
    this.far = 0;
    if (this.speed > 0.5) this.guard.play('Jakt', { speed: Math.max(0.6, this.speed / 2.6) }); else this.guard.play('Stå');
  }

  sounds(delta) {
    const { gate } = this;
    this.step = (this.step ?? 0) - delta * Math.max(0, this.speed);
    if (this.step < 0) { this.step = 1.3; this.noise('steg', gate, { level: 1.2, rate: 0.7, reach: 7 }); }
    this.cry -= delta;
    if (this.cry > 0) return;
    this.cry = CRIES[0] + (CRIES[1] - CRIES[0]) * Math.random();
    this.noise(Math.random() < 0.6 ? 'apeop-kiki' : 'sjimp-klynk2', { ...gate, y: gate.y + EYES }, { level: 1.8, rate: 1.05, reach: 11 });
  }

  // Ingenting tar deg nå, og ingen står i veien for ham.
  sweep() {
    const { game: { head, monsters }, quest: { bane }, gate } = this;
    for (const { hunter: h } of monsters) {
      if (!h) continue;
      h.stun = Math.max(h.stun, 0.4);
      if ((gap(h, gate) < CLEARS || gap(h, head) < CLEARS) && bane.wallsBetween(h.x, h.z, head.x, head.z)) h.hide?.(head.x, head.z);
    }
  }

  // Løp du rett etter ham, står du alt i lyset når det slipper deg inn. Da blir du med.
  after() {
    const { game, quest, portal } = this;
    if (this.state !== 'borte' || this.busy || this.through || game.trip || quest.finale || game.scare || gap(game.head, this.gate) > SUCKS) return;
    this.through = true;
    if (!leapsIn(quest, portal)) game.startTrip('kart', portal);
  }

  // Siste stykket, inn i portalen.
  leap() {
    this.firm();
    const from = this.gate;
    Object.assign(this, this.real, { hurry: true });
    this.far = gap(from, this.gate);
    this.guard.play('Jakt', { speed: 1.4 });
    this.next('bæres');
    this.noise('sjimp-skrik', { ...from, y: EYES }, { level: 2.2, rate: 1.12, reach: 14 });
  }
}
