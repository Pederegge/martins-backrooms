// Nøkkelen er ferdig, og du er nesten framme ved porten. Da kommer vakten løpende fram bak en vegg med Kiki over skulderen, rett forbi deg. Det er første gang du ser dem.
// Han løper foran deg til porten, og du haler inn på ham hele veien. Rett før porten er du så nær at du nesten når hånden hennes.
// Siste stykket inn i portalen er det samme som før, se bortfort.js. Ingen monstre er i veien mens det varer.
import * as THREE from 'three';
import { CELL, cellIndex } from './bane.js';
import { tell } from './fortell.js';
import { leapsIn } from './gaainn.js';
import { stepsFrom } from './steder.js';
import { gap } from './smaatt.js';
import { Runner } from './vaktloper.js';
import { Road } from './vaktvei.js';

const PERCH = [2, 1.1, 0.2];    // meter foran deg, til siden og over øynene dine Mango flyr
const [BEGINS, LATEST] = [17, 9]; // så mange ruter fra porten er du når han kan komme, og her kommer han uansett om det finnes en god vegg eller ikke
const [LOOKS, TRIES] = [0.2, 6];  // sekunder mellom hver gang han ser etter en vegg, og hvor mange steder han prøver da
const [CROSSES, HIDDEN] = [[2.4, 7.5], [1.2, 5]]; // så langt fra deg kommer han fram, og så langt løper han bak veggen først, i meter
const HEARD = 0.55;           // sekunder du hører henne før du ser dem
const [AHEAD, ALMOST] = [6, 1.7]; // så langt foran deg løper han først, og så langt foran når han er ved porten
const CATCHES = [14, 2];      // meter igjen til porten når du begynner å hale inn, og når du er nærmest
const WAITS = 11;             // er han framme før deg, går han inn når du er så nær
const TOUCH = 2.3;            // så nær er du når du nesten har henne
const [FAST, TOP, SLOW] = [4.6, 9, 1.8]; // meter i sekundet: når du løper rett bak, det meste han klarer, og når han er godt foran og du skal få ta ham igjen. Han står aldri stille og venter
const CROWDS = 0.4;           // kommer du opp på siden av ham eller forbi, løper han fra deg, så han alltid er først inn i porten (Peder 31.12.2026)
const [SPURTS, SPURT] = [5, 11]; // så nær porten setter han inn en spurt om du er tett på, og så fort løper han da
const [SKIPS, FURTHER] = [3.2, 14]; // og når han er ute av syne, står han så langt foran deg igjen, bak et hjørne om det finnes
const GIVES = 5;              // står du stille så lenge, viser Mango vei i stedet
const LOST = 20;              // er du så langt unna, begynner det på nytt der du er
const CRIES = [2.6, 4.2];     // sekunder mellom ropene hennes
const CLEARS = 9;             // monstre nærmere ham enn dette, går hjem
const SUCKS = 1.4;            // så nær porten blir du dratt med inn etter dem
const PAST = 1.6;             // så langt videre på veien er du når du har falt
const EYES = 1.5;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const STUCK = 2.5;            // står du fast så lenge, stopper ikke møblene deg de neste meterne
export class Chase extends Runner {
  constructor(quest, portal) {
    super(quest, portal);
    const { lobby, bane } = quest;
    this.portal = portal;
    this.real = { gate: this.gate, out: this.out };
    this.road = new Road(bane, portal);
    this.door = lobby.gate.localToWorld(V(0, 0, 0));
    this.steps = stepsFrom(bane, portal);
    this.look = 0;
    this.speed = this.idle = this.shut = 0;
    this.game.sound.prepare?.('sjimp-klynk2');
  }

  get flees() { return this.state === 'flykter'; }

  // Han går foran og viser vei, så da er det ikke bruk for Mango.
  // Ser du ham ikke, er det Mango som viser hvor de ble av.
  get leads() {
    const { quest: { bane, lobby }, game: { head }, gate } = this;
    return this.flees && this.idle < GIVES && lobby.where() === 'ute' && !bane.wallsBetween(head.x, head.z, gate.x, gate.z);
  }

  get runs() { return this.flees; }

  get walking() { return this.flees || super.walking; }

  // Hvor mange ruter det er til porten fra der du er.
  get left() {
    const { head } = this.game;
    const n = this.steps[cellIndex(Math.floor(head.x / CELL), Math.floor(head.z / CELL))];
    return n >= 0 ? n : Infinity;
  }

  // Et sted bak en vegg like ved, der veien hans til porten går rett forbi foran deg. Gir veien, og hvor langt ut på den du ser ham.
  hiding() {
    const { game: { head }, quest: { bane }, road, left } = this;
    const mine = road.from(head);
    if (!mine) return null;
    const on = mine[Math.min(mine.length - 1, 20)]; // dit du er på vei
    const [ax, az] = [on.x - head.x, on.z - head.z];
    const long = Math.hypot(ax, az) || 1;
    const spots = [];
    const [cx, cy] = [Math.floor(head.x / CELL), Math.floor(head.z / CELL)];
    for (let y = cy - 5; y <= cy + 5; y++) for (let x = cx - 5; x <= cx + 5; x++) {
      if (!bane.floorAt(x, y) || bane.holeAt?.(x, y) || bane.waterAt(x, y)) continue;
      const steps = this.steps[cellIndex(x, y)];
      const at = { x: (x + 0.5) * CELL, z: (y + 0.5) * CELL };
      const far = gap(at, head);
      if (steps < 3 || steps > left + 1 || far < 2.5 || far > 10 || !bane.wallsBetween(head.x, head.z, at.x, at.z)) continue;
      const front = ((at.x - head.x) * ax + (at.z - head.z) * az) / (far * long);
      if (front > 0) spots.push({ at, much: Math.abs(front - 0.6) * 4 + far * 0.3 }); // helst litt fra siden
    }
    spots.sort((a, b) => a.much - b.much);
    for (const { at } of spots.slice(0, TRIES)) {
      const path = road.from(at);
      if (!path) continue;
      for (let i = 1, s = 0; i < path.length && s < HIDDEN[1]; i++) {
        s += gap(path[i], path[i - 1]);
        if (bane.wallsBetween(head.x, head.z, path[i].x, path[i].z)) continue;
        const far = gap(path[i], head);
        if (s > HIDDEN[0] && far > CROSSES[0] && far < CROSSES[1]) return { path, reaches: road.reaches, shows: s };
        break;
      }
    }
    return null;
  }

  // Finnes det ingen god vegg, kommer han rundt det neste hjørnet på veien din.
  corner() {
    const { game: { head }, quest: { bane }, road } = this;
    const path = road.from(head);
    if (!path) return null;
    let s = 0;
    for (let i = 1; i < path.length && s < FURTHER; i++) { s += gap(path[i], path[i - 1]); if (bane.wallsBetween(head.x, head.z, path[i].x, path[i].z)) break; }
    return { path, reaches: road.reaches, shows: 0, from: Math.max(AHEAD, s - 1) };
  }

  // Der du er nå, kommer han fram. sudden er når du er så nær porten at det må skje.
  begin(sudden) {
    const { game } = this;
    const way = this.hiding() ?? (sudden ? this.corner() : null);
    if (!way) return false;
    this.lay(way.path, way.reaches);
    Object.assign(this, { you: 0, idle: 0, speed: 0, cry: 1.4, shows: way.shows, yours: FAST, hold: HEARD, touched: false });
    this.s = Math.min(this.end, way.from ?? 0);
    this.group.visible = true;
    this.next('flykter');
    this.place(0); // ellers står han igjen ved porten, og er for langt unna
    const p = this.on(this.s);
    this.noise('sjimp-skrik', { x: p.x, y: EYES, z: p.z }, { level: 2.4, rate: 1.12, reach: 14 });
    game.sound.listen?.(3);
    tell(game, this.began ? 'jakt-igjen' : 'jakt');
    this.began = true;
    return true;
  }

  // Møblene stopper deg igjen.
  firm() { const { furniture } = this.quest.bane; if (furniture) furniture.soft = false; this.eased = 0; }

  dispose() { this.firm(); super.dispose(); }

  // Hvor langt du er kommet. Bare litt fram og tilbake fra der du var, for gangen på den andre siden av veggen er også nær.
  follow({ x, z }) {
    let best = Infinity;
    let you = this.you;
    const { bane } = this.quest;
    for (let s = Math.max(0, this.you - 4); s <= Math.min(this.end, Math.max(0, this.you) + 6); s += 0.25) {
      const p = this.on(s);
      const far = gap(p, { x, z });
      if (far < best && (s <= this.s || !bane.wallsBetween(x, z, p.x, p.z))) [best, you] = [far, s];
    }
    // Før du er kommet inn på veien hans, er du så langt bak stedet der han kom fram.
    const start = this.on(this.shows);
    this.you = best > 1.5 && you <= this.shows + 1 ? this.shows - gap(start, { x, z }) : you;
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
      if (quest.lobby.where() !== 'ute') return;
      const { left } = this;
      if (left > BEGINS) return;
      this.look -= delta;
      if (this.look > 0) return;
      this.look = LOOKS;
      if (gap(head, this.real.gate) < 5 || (!this.begin(left <= LATEST) && left <= LATEST)) { this.time = Math.max(this.time, 2); super.update(0); } // du er alt framme
      return;
    }
    if (gap(head, this.gate) > LOST) { this.shut += delta; if (this.shut > 1) { this.firm(); this.group.visible = false; this.shut = 0; this.next('venter'); } return; }
    this.shut = 0;
    this.sweep();
    const was = this.you;
    this.follow(head);
    this.idle = this.you > was + 0.01 ? 0 : this.idle + delta;
    this.hold = Math.max(0, this.hold - delta);
    const comes = this.s < this.shows + 0.5; // han er ennå bak veggen
    if (comes) this.idle = 0; else this.overtaken();
    if (this.idle > STUCK) this.eased = this.you + 4;
    if (quest.bane.furniture) quest.bane.furniture.soft = this.you < (this.eased ?? 0);
    const ahead = this.s - this.you;
    const near = gap(head, this.gate);
    const last = this.s >= this.end;
    // Han holder den samme farten som deg, så han verken drar fra deg eller stopper og går om hverandre.
    if (delta > 0) this.yours = (this.yours ?? FAST) + (THREE.MathUtils.clamp((this.you - was) / delta, 0, TOP) - (this.yours ?? FAST)) * Math.min(1, delta * 1.5);
    const keeps = THREE.MathUtils.mapLinear(THREE.MathUtils.clamp(this.end - this.s, CATCHES[1], CATCHES[0]), CATCHES[1], CATCHES[0], ALMOST, AHEAD);
    let wants = THREE.MathUtils.clamp(this.yours + (keeps - ahead) * 1.5, SLOW, TOP);
    if (comes) wants = this.hold ? 0 : FAST;
    else if (last) wants = 0;
    else if (ahead < CROWDS || (this.end - this.s < SPURTS && ahead < ALMOST)) wants = SPURT;
    this.speed += (wants - this.speed) * Math.min(1, delta * (wants === SPURT ? 9 : 4));
    this.s = Math.min(this.end, this.s + this.speed * delta);
    if (last && near < WAITS && !quest.bane.wallsBetween(head.x, head.z, this.gate.x, this.gate.z)) { this.leap(); return; }
    this.place(delta);
    this.sounds(delta);
    this.pose(delta, head);
    this.nearly(head);
  }

  // Så nær at du nesten har henne: hun roper, og det dirrer i hendene dine.
  nearly(head) {
    if (this.touched || gap(this.kiki, head) > TOUCH) return;
    this.touched = true;
    this.game.shudder?.(0.45, 160);
    this.noise('sjimp-klynk2', { ...this.gate, y: this.gate.y + EYES }, { level: 2.2, rate: 1.1, reach: 11 });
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
