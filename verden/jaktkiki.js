// Nøkkelen er ferdig, og du går ut i gangene igjen. Der ute løper vakten med Kiki over skulderen, og du skal etter.
// Han holder seg så vidt foran deg hele veien til porten. Sakker du av, stopper han og ser seg tilbake, så du aldri mister dem, og aldri tar dem igjen.
// Siste stykket inn i portalen er det samme som før, se bortfort.js. Ingen monstre er i veien mens det varer.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { tell } from './fortell.js';
import { leapsIn } from './gaainn.js';
import { gap } from './smaatt.js';
import { Runner } from './vaktloper.js';
import { Road } from './vaktvei.js';

const PERCH = [2, 1.1, 0.2];    // meter foran deg, til siden og over øynene dine Mango flyr
const DOOR = 3.4;             // så nær døra, i meter, er du når det begynner
const [AHEAD, WAITS] = [6.5, 11]; // så langt foran deg løper han, og så langt foran stopper han og venter
const [FAST, TOP, SLOW] = [4.6, 9, 2.4]; // meter i sekundet: når du løper rett bak, det meste han klarer, og når han er godt foran og du skal få ta ham igjen
const CROWDS = 0.4;           // kommer du opp på siden av ham eller forbi, stopper han. Han løper aldri etter deg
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

  get runs() { return this.flees; }

  get walking() { return this.flees || super.walking; }

  // Lag veien på nytt fra der du er, og sett ham så langt fram som du kan se.
  begin() {
    const { game: { head, sound }, quest: { bane } } = this;
    const path = this.road.from(head);
    if (!path) return false;
    this.lay(path, this.road.reaches);
    Object.assign(this, { you: 0, idle: 0, speed: FAST, cry: 1.6 });
    this.s = 1.6;
    while (this.s < AHEAD && this.s < this.end) {
      const p = this.on(this.s + 0.4);
      if (bane.wallsBetween(head.x, head.z, p.x, p.z)) break;
      this.s += 0.4;
    }
    this.group.visible = true;
    this.next('flykter');
    this.place(0); // ellers står han igjen ved porten, og er for langt unna
    const p = this.on(this.s);
    this.noise('sjimp-skrik', { x: p.x, y: EYES, z: p.z }, { level: 2.4, rate: 1.12, reach: 14 });
    sound.listen?.(3);
    tell(this.game, this.began ? 'jakt-igjen' : 'jakt');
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
