// Du kommer mot døra, og alarmen går. Kraftfeltet blafrer, og rett utenfor bærer en vakt Kiki bort. Hun rekker etter deg.
// Han ser deg og løper. Du kan løpe etter, men han er raskere, og de forsvinner rundt et hjørne. Den samme vakten har henne ved porten senere, se jaktkiki.js.
import * as THREE from 'three';
import { CELL, cellIndex } from './bane.js';
import { gap } from './smaatt.js';
import { stepsFrom } from './steder.js';
import { Runner } from './vaktloper.js';
import { Road } from './vaktvei.js';

const [WAITS, LOOKS] = [0.35, 4]; // sekunder før det begynner når du ser mot døra, og før det begynner uansett
const FROM = 1.4;            // så langt utenfor døra er vakten da, i meter
const WARNS = 1.3;           // så lenge blafrer feltet og alarmen går før han går videre
const [WALKS, SEEN] = [0.7, 1.7]; // han går, og etter så mange sekunder oppdager han deg
const [RUNS, TOP, SPACE] = [3.6, 8, 5.5]; // meter i sekundet når han løper, og på det meste når du er nærmere enn SPACE
const [LEAST, MOST] = [9, 24]; // ruter fra døra til stedet han løper mot
const HIDDEN = 0.5;          // så lenge må han være bak en vegg før han er borte
const [DIM, BRIGHT] = [0.06, 0.9]; // feltet i døra mens det blafrer

// En rute ute i gangene du ikke ser fra døra. Den nærmeste som er langt nok unna.
function away(bane, from) {
  const steps = stepsFrom(bane, from);
  const eyes = [0, 1, 2].map((n) => ({ x: (from.x + 0.5) * CELL + n * 1.5 * from.out.x, z: (from.y + 0.5) * CELL + n * 1.5 * from.out.z }));
  const cells = [];
  for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) {
    const n = bane.floorAt(x, y) ? steps[cellIndex(x, y)] : -1;
    if (n >= LEAST && n <= MOST && !bane.sheltered(x, y) && !bane.waterAt(x, y) && !bane.holeAt(x, y)) cells.push({ x, y, n });
  }
  cells.sort((a, b) => a.n - b.n);
  return cells.find(({ x, y }) => eyes.every((e) => bane.wallsBetween(e.x, e.z, (x + 0.5) * CELL, (y + 0.5) * CELL))) ?? cells.at(-1);
}

export class DraggedOut extends Runner {
  constructor(quest) {
    const { gate } = quest.lobby;
    const at = gate.localToWorld(new THREE.Vector3(0, 0, 0));
    const out = at.clone().sub(gate.localToWorld(new THREE.Vector3(0, 0, 1))).setY(0).normalize(); // veien ut i gangen
    super(quest, null, { at, out: { x: -out.x, z: -out.z } });
    const { bane } = quest;
    const start = { x: at.x + FROM * out.x, z: at.z + FROM * out.z };
    const cell = { x: Math.floor(start.x / CELL), y: Math.floor(start.z / CELL), out };
    const goal = away(bane, cell);
    const road = goal && new Road(bane, goal);
    const path = road?.from(start) ?? [0, 8].map((n) => new THREE.Vector3(start.x + n * out.x, 0, start.z + n * out.z));
    this.lay(path);
    Object.assign(this, { s: 0, speed: 0, hidden: 0 });
    this.game.sound.prepare?.('alarm', 'feltav');
  }

  get over() { return this.state === 'borte'; }

  get runs() { return this.state === 'løper'; }

  // Her er det ingen portal å bli dratt inn i.
  get walking() { return true; }

  get pull() { return 0; }

  shout(name, more) { this.noise(name, { ...this.on(this.s), y: 1.4 }, more); }

  // Feltet i døra.
  field(much) {
    const strength = this.quest.field?.material.uniforms.uStrength;
    if (strength) strength.value = much;
  }

  update(delta) {
    const { game, kiki, state } = this;
    if (!kiki || this.over) return;
    const { head, forward: f } = game;
    this.time += delta;
    if (state === 'venter') {
      const [dx, dz] = [this.on(0).x - head.x, this.on(0).z - head.z];
      const seen = (dx * f.x + dz * f.z) / (Math.hypot(dx, dz) * (Math.hypot(f.x, f.z) || 1)) > 0.6;
      if (game.trip || this.time < (seen ? WAITS : LOOKS)) return;
      this.group.visible = true;
      this.next('varsel');
      this.shout('alarm', { level: 1.6, reach: 10 });
      this.shout('feltav', { level: 1.6, reach: 8 });
      this.shout('apeop-kiki', { level: 2.2, reach: 12 });
      game.shudder?.(0.5, 250);
      game.sound.listen?.(4);
      game.say('“Kiki!”', 2); // det er du som roper
    } else if (state === 'varsel') {
      this.field(Math.sin(this.time * 34) > 0 ? BRIGHT * (1 - this.time / WARNS) : DIM);
      if (this.time > WARNS) { this.field(DIM); this.next('går'); }
    } else if (state === 'går') {
      this.speed = WALKS;
      if (this.time > SEEN) {
        this.next('løper');
        this.shout('sjimp-skrik', { level: 2.4, rate: 1.2, reach: 14 });
        game.shudder?.(0.5, 200);
      }
    } else {
      const far = gap(head, this.gate);
      const wants = THREE.MathUtils.clamp(RUNS + (SPACE - far) * 1.6, RUNS, TOP);
      this.speed += (wants - this.speed) * Math.min(1, delta * 5);
      this.hidden = this.quest.bane.wallsBetween(head.x, head.z, this.gate.x, this.gate.z) ? this.hidden + delta : 0;
      if (this.hidden > HIDDEN || this.s >= this.end) { this.next('borte'); this.group.visible = false; return; }
    }
    this.s = Math.min(this.end, this.s + this.speed * delta);
    this.place(delta);
    this.step = (this.step ?? 0) - delta * this.speed;
    if (this.step < 0) { this.step = 1.1; this.shout('steg', { level: 1.2, rate: 0.7, reach: 8 }); }
    this.pose(delta, head);
  }
}
