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

const PERCH = [2, 1.1, 0.2];    // meter foran deg, til siden og over øynene dine Mango flyr
const DOOR = 3.4;             // så nær døra, i meter, er du når det begynner
const [AHEAD, WAITS] = [6.5, 11]; // så langt foran deg løper han, og så langt foran stopper han og venter
const [FAST, TOP, SLOW] = [4.6, 9, 2.4]; // meter i sekundet: når du løper rett bak, det meste han klarer, og når han er godt foran og du skal få ta ham igjen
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
const [WIDE, CUTS] = [0.42, 1.5]; // så bredt må det være der han løper rett fram, og så langt før hjørnet begynner han å svinge
const STEP = 0.2;             // meter mellom punktene på veien
const [STRIDE, LEANS] = [1.25, 0.16]; // meter per steg, og så mye han legger seg inn i svingen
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
    return path.length > 1 ? this.smoother(path) : null;
  }

  // Er det fritt rett fram fra a til b, også for skuldrene hans?
  clear(a, b) {
    const { bane } = this.quest;
    const far = gap(a, b);
    if (far < 0.01) return true;
    const [sx, sz] = [(WIDE * (b.z - a.z)) / far, (-WIDE * (b.x - a.x)) / far];
    for (const s of [-1, 0, 1]) if (bane.wallsBetween(a.x + s * sx, a.z + s * sz, b.x + s * sx, b.z + s * sz)) return false;
    if (bane.furniture && !bane.furniture.clear(a.x, a.z, b.x, b.z, 0.34)) return false;
    for (let t = 0; t <= far; t += 0.4) {
      const [x, y] = [a.x + ((b.x - a.x) * t) / far, a.z + ((b.z - a.z) * t) / far].map((n) => Math.floor(n / CELL));
      if (!bane.floorAt(x, y) || bane.holeAt?.(x, y) || bane.water[cellIndex(x, y)] || !this.roads.far.has(cellIndex(x, y))) return false;
    }
    return true;
  }

  // Midten av rutene gir en vei i sikksakk. Her går den rett fram så langt det er fritt, og i en bue rundt hvert hjørne.
  smoother(path) {
    const goal = path.length - 1 - LAST; // siste stykket fram til porten går som før
    const straight = [path[0]];
    for (let i = 0; i < goal;) {
      let next = i + 1;
      for (let j = Math.min(goal, i + 14); j > next; j--) if (this.clear(path[i], path[j])) { next = j; break; }
      straight.push(path[i = next]);
    }
    const out = [straight[0]];
    const line = (to) => { const from = out.at(-1); const n = Math.max(1, Math.ceil(gap(from, to) / STEP)); for (let i = 1; i <= n; i++) out.push(V(0, 0, 0).lerpVectors(from, to, i / n)); };
    for (let i = 1; i < straight.length; i++) {
      const [a, b, c] = [straight[i - 1], straight[i], straight[i + 1]];
      if (!c) { line(b); break; }
      let cut = Math.min(CUTS, gap(a, b) / 2, gap(b, c) / 2);
      let bend = null;
      for (; cut > 0.25 && !bend; cut *= 0.7) {
        const [p, q] = [V(0, 0, 0).lerpVectors(b, a, cut / gap(a, b)), V(0, 0, 0).lerpVectors(b, c, cut / gap(b, c))];
        const arc = new THREE.QuadraticBezierCurve3(p, b, q).getPoints(Math.max(4, Math.ceil((2 * cut) / STEP)));
        if (arc.every((at, n) => !n || this.clear(arc[n - 1], at))) bend = arc;
      }
      if (!bend) { line(b); continue; }
      line(bend[0]);
      out.push(...bend.slice(1));
    }
    this.reaches = out.length - 1;
    for (const p of path.slice(goal + 1)) out.push(p);
    return out;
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

  get end() { return this.marks[this.reaches]; }

  // Møblene stopper deg igjen.
  firm() { const { furniture } = this.quest.bane; if (furniture) furniture.soft = false; this.eased = 0; }

  dispose() { this.firm(); super.dispose(); }

  // Punktet s meter ut på veien.
  on(s) {
    const { path, marks } = this;
    let [i, high] = [1, marks.length - 1];
    while (i < high) { const mid = (i + high) >> 1; if (marks[mid] < s) i = mid + 1; else high = mid; }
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
    // Han holder den samme farten som deg, så han verken drar fra deg eller stopper og går om hverandre.
    if (delta > 0) this.yours = (this.yours ?? FAST) + (THREE.MathUtils.clamp((this.you - was) / delta, 0, TOP) - (this.yours ?? FAST)) * Math.min(1, delta * 1.5);
    let wants = ahead > WAITS ? 0 : THREE.MathUtils.clamp(this.yours + (AHEAD - ahead) * 1.5, ahead < AHEAD + 1.5 ? SLOW : 0, TOP);
    if (last || ahead < CROWDS) wants = 0; // du er kommet opp på siden av ham eller forbi
    this.speed += (wants - this.speed) * Math.min(1, delta * 4);
    this.s = Math.min(this.end, this.s + this.speed * delta);
    if (last && near < WAITS && !quest.bane.wallsBetween(head.x, head.z, this.gate.x, this.gate.z)) { this.leap(); return; }
    this.place(delta);
    this.sounds(delta);
    this.pose(delta, head);
  }

  // Der Mango flyr under jakten: litt foran deg og godt til siden for vakten, så du ser ham og Kiki.
  perch(out) {
    const { game: { head }, quest: { bane }, guard } = this;
    const to = guard.root.position;
    const [dx, dz] = [to.x - head.x, to.z - head.z];
    const far = Math.hypot(dx, dz) || 1;
    const ahead = Math.min(PERCH[0], far * 0.6);
    const put = (side, much = 1) => out.set(head.x + (ahead * dx - side * much * PERCH[1] * dz) / far, head.y + PERCH[2], head.z + (ahead * dz + side * much * PERCH[1] * dx) / far);
    const free = (side) => { put(side, 1.25); return !bane.wallsBetween(head.x, head.z, out.x, out.z); };
    this.side ??= 1;
    if (!free(this.side) && free(-this.side)) this.side = -this.side; // den bytter bare side når det står en vegg der
    return put(this.side, free(this.side) ? 1 : 0.6);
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
    const [p, on] = [this.on(this.s), this.on(this.s + 0.7)];
    const way = Math.atan2(on.x - p.x, on.z - p.z);
    const was = this.way ?? way;
    if (gap(p, on) > 0.05) this.way = was + Math.atan2(Math.sin(way - was), Math.cos(way - was)) * Math.min(1, delta * 10);
    // Han legger seg inn i svingen og framover i farten, og kroppen går opp og ned i takt med stegene.
    const turns = delta ? ((this.way ?? was) - was) / delta : 0;
    this.lean = (this.lean ?? 0) + (THREE.MathUtils.clamp(-turns * 0.05 * this.speed / FAST, -LEANS, LEANS) - (this.lean ?? 0)) * Math.min(1, delta * 6);
    this.stride = (this.stride ?? 0) + (delta * this.speed) / STRIDE;
    const deep = bane.depthAt(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
    this.sunk = (this.sunk ?? 0) + (Math.min(deep, 0.9) - (this.sunk ?? 0)) * Math.min(1, delta * 9); // må han uti, vasser han
    this.gate = p.setY(bane.groundAt(p.x, p.z) - this.sunk);
    this.out = { x: -Math.sin(this.way ?? 0), z: -Math.cos(this.way ?? 0) };
    this.far = 0;
    if (this.speed > 0.5) this.guard.play('Bær', { speed: Math.max(0.6, this.speed / 2.6) }); else this.guard.play('Stå');
  }

  // Hvordan kroppen hans gynger. Hun ligger på skulderen hans og følger med, se carry() i bortfort.js.
  sway() {
    if (!this.flees) return;
    const { guard: { root }, stride, lean, speed } = this;
    const much = Math.min(1, speed / FAST);
    const up = 0.05 * much * Math.abs(Math.sin(Math.PI * stride));
    root.position.y += up;
    root.rotation.set(0.12 * much, root.rotation.y, lean, 'YXZ');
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
    this.guard.play('Bær', { speed: 1.4 });
    this.next('bæres');
    this.noise('sjimp-skrik', { ...from, y: EYES }, { level: 2.2, rate: 1.12, reach: 14 });
  }
}
