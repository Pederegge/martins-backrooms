// Kokosnøttene i gangene, og lampene du kan knuse med dem. Lampa sprekker i glass og gnister, og det blir mørkt rundt den.
// Høyst seks er knust om gangen, og de kommer på igjen når du er et stykke unna. Da blir det aldri så mørkt at du står fast.
import * as THREE from 'three';
import { CELL, cellIndex } from './bane.js';
import * as look from './flater.js';
import { sparks } from './hjelp.js';
import { Throwing } from './kast.js';
import { stepsFrom } from './steder.js';

const HEAPS = 9;            // hauger med kokosnøtter
const APART = 7;            // meter mellom dem, målt i luftlinje
const HITS = 0.52;          // så nær lampa må nøtta komme
const REST = 60;            // sekunder før en knust lampe kan komme på igjen
const AWAY = 9;             // og så langt unna må du være
const WAKES = 1.6;          // sekunder den blinker før den lyser
const [SHARDS, LASTS] = [30, 1.1];
const NEAR = 2.4;
const NUT = 0.115;

export class LampSmash {
  constructor(quest) {
    const { game, bane } = quest;
    Object.assign(this, { quest, game, bane, broken: [], age: 9, told: false });
    this.group = quest.group; // rett i gruppa, så det som er bak vegger, ikke tegnes
    this.lamps = bane.things.filter((t) => t.type === 'lampe' && t.mode !== 'odelagt' && bane.floorAt(t.x, t.y)).map((t) => {
      const [x, z] = [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL];
      const at = new THREE.Vector3(x, bane.groundAt(x, z) + bane.lampAt(t.x, t.y) - 0.1, z - 0.25);
      const lamp = { cell: t, x, z, position: at, radius: HITS, sources: game.world.light.sources.filter((s) => Math.abs(s.x - x) < 0.05 && Math.abs(s.z - z) < 0.3 && s.y > 0) };
      lamp.hit = (speed) => this.smash(lamp, speed);
      return lamp;
    });
    this.heaps();
    this.glass = look.billboards(Array.from({ length: SHARDS }, (_, i) => ({ place: [0, 0, 0, 0], size: i % 3 ? [0.05, 0.05] : [0.09, 0.09], tint: i % 3 ? [0.75, 0.9, 1, 0] : [1, 0.6, 0.2, 0] })), sparks());
    this.glass.visible = false;
    this.group.add(this.glass);
    this.bits = Array.from({ length: SHARDS }, () => ({ at: new THREE.Vector3(), speed: new THREE.Vector3() }));
    game.sound.prepare?.('lampeknus', 'kokos', 'kast');
  }

  // Haugene ligger spredt i gangene, der du kommer forbi, og aldri i lobbyen.
  heaps() {
    const { game, bane } = this;
    const steps = stepsFrom(bane, bane.things.find((t) => t.type === 'base') ?? bane.start());
    const crowded = bane.furniture?.crowded(0.5);
    const free = [...steps.keys()].filter((i) => steps[i] > 2).map((i) => ({ x: i % 32, y: Math.floor(i / 32), far: steps[i] }))
      .filter(({ x, y }) => !bane.sheltered(x, y) && !bane.waterAt(x, y) && !bane.holeAt(x, y) && !bane.cornerAt(x, y) && !crowded?.has(cellIndex(x, y)) && !bane.things.some((t) => t.type !== 'lampe' && t.x === x && t.y === y)
        && this.lamps.some((l) => Math.hypot(l.cell.x - x, l.cell.y - y) < 3))
      .sort((a, b) => a.far - b.far || Math.random() - 0.5);
    const spots = [];
    for (const { x, y } of free) {
      const at = new THREE.Vector3((x + 0.5) * CELL + 0.35, 0, (y + 0.5) * CELL + 0.35);
      if (spots.length < HEAPS && spots.every((s) => s.distanceTo(at) > APART)) spots.push(at);
    }
    const shell = look.prop('#3b2919', { light: [0.52, 0.47, 0.4], shine: 0.2 });
    const nut = new THREE.SphereGeometry(NUT, 14, 10).scale(1, 1.12, 1);
    const heap = look.join([[0, 0, 0], [0.22, 0, 0.05], [0.09, 0, 0.21], [0.1, 0.18, 0.09]].map(([x, y, z], i) => nut.clone().rotateX(i).translate(x - 0.1, y + NUT, z - 0.1)));
    for (const at of spots) {
      const mesh = new THREE.Mesh(heap, shell);
      mesh.position.copy(at);
      this.group.add(mesh);
      at.y = 0.2;
    }
    if (spots.length) this.group.add(look.billboards(spots.map((at) => ({ place: [at.x, 0.25, at.z, 0], size: [1.3, 1], tint: [0.7, 0.46, 0.2, 0] })), look.halo()));
    this.spots = spots;
    this.throwing = new Throwing(game, this.group, { make: () => new THREE.Mesh(nut, shell), spots, floor: (x, z) => bane.groundAt(x, z), sound: 'kokos' });
  }

  // Det nøttene kan treffe nå: lampene som lyser, og monstrene, som blir ør i hodet et øyeblikk.
  aims() {
    const { game } = this;
    const { head } = game;
    const near = (p) => Math.hypot(p.x - head.x, p.z - head.z) < 13 && !this.bane.wallsBetween(head.x, head.z, p.x, p.z);
    this.throwing.targets = [
      ...this.lamps.filter((l) => !l.age && near(l) && !this.bane.sheltered(l.cell.x, l.cell.y)),
      ...(game.monsters ?? []).filter((m) => m.root.visible && m.away <= 0 && m.sunk <= 0 && near(m.hunter)).map((m) => ({
        position: new THREE.Vector3(m.hunter.x, 1, m.hunter.z), radius: 0.75,
        hit: (speed) => { m.shove(m.hunter.x - speed.x, m.hunter.z - speed.z, 0.8); m.hunter.stun = Math.max(m.hunter.stun, 1.6); m.shaking = true; game.say('Bonk!', 1.5); },
      })),
    ];
  }

  smash(lamp, speed) {
    const { game, broken } = this;
    lamp.age = 0.001;
    lamp.waking = 0;
    broken.push(lamp);
    if (broken.length > 6) this.wake(broken.find((l) => !l.waking));
    for (const s of lamp.sources) s.out = true;
    game.sound.from('lampeknus', lamp.position.toArray(), { level: 1.3, reach: 5 });
    game.shudder?.(0.5, 90);
    this.age = 0;
    this.glass.visible = true;
    for (const b of this.bits) {
      const a = Math.random() * 2 * Math.PI;
      b.at.copy(lamp.position).add(new THREE.Vector3((Math.random() - 0.5) * 0.8, -0.05, (Math.random() - 0.5) * 0.35));
      b.speed.set(Math.sin(a) * (0.4 + Math.random()) + speed.x * 0.08, 0.6 * Math.random(), Math.cos(a) * (0.4 + Math.random()) + speed.z * 0.08);
    }
  }

  wake(lamp) { if (lamp && !lamp.waking) { lamp.waking = 0.001; this.game.sound.from('banking', lamp.position.toArray(), { level: 0.3, rate: 2, reach: 3 }); } }

  update(delta) {
    const { game, broken, throwing } = this;
    const { head } = game;
    this.wait = (this.wait ?? 0) - delta;
    if (this.wait < 0 || throwing.flying.length) { this.wait = 0.25; if (throwing.holding || throwing.flying.length) this.aims(); }
    throwing.update(delta);
    const inside = this.bane.sheltered(Math.floor(head.x / CELL), Math.floor(head.z / CELL)); // haugene er ute, og ikke noe å snakke om før du er der
    if (!this.told && !inside && this.quest.begun && !this.quest.help?.lead && !(game.hunters ?? []).some((m) => m.state === 'jager') && this.spots.some((s) => Math.hypot(s.x - head.x, s.z - head.z) < NEAR)) {
      this.told = true;
      game.say(game.inVR ? 'Throw coconuts\nat the lamps!' : 'Click to throw coconuts\nat the lamps!', 4);
    }
    this.fall(delta);
    for (const lamp of [...broken]) {
      lamp.age += delta;
      if (lamp.age > REST && Math.hypot(lamp.x - head.x, lamp.z - head.z) > AWAY) this.wake(lamp);
      if (lamp.waking) lamp.waking += delta;
      if (lamp.waking > WAKES) { lamp.age = lamp.waking = 0; for (const s of lamp.sources) s.out = false; broken.splice(broken.indexOf(lamp), 1); }
    }
    this.show();
  }

  // Skriver til skyggeleggerne hvor det er mørkt.
  show() {
    const broken = this.broken.slice(-6); // seks plasser til de nyeste, eldre er allerede på vei på igjen
    look.shared.uBroken.value.forEach((v, i) => {
      const l = broken[i];
      // Den siste gnisten før den dør, og to rolige blink når den kommer på igjen.
      // Aldri helt null: skyggeleggingen stopper ved den første tomme plassen.
      if (l) v.set(l.x, l.z, Math.max(0.001, l.waking ? (l.waking > 0.5 && l.waking < 0.75 ? 0.4 : 1 - THREE.MathUtils.smoothstep(l.waking, 1, WAKES)) : Math.min(1, l.age / 0.08)));
      else v.set(0, 0, 0);
    });
  }

  fall(delta) {
    if (!this.glass.visible) return;
    this.age += delta;
    const { place } = this.glass.geometry.attributes;
    for (const [i, b] of this.bits.entries()) {
      b.speed.y -= 9 * delta;
      b.at.addScaledVector(b.speed, delta);
      if (b.at.y < 0.03) { b.at.y = 0.03; b.speed.set(b.speed.x * 0.4, -b.speed.y * 0.25, b.speed.z * 0.4); }
      place.setXYZW(i, b.at.x, b.at.y, b.at.z, Math.max(0, 1 - this.age / LASTS) * (i % 3 ? 0.8 : 1.6));
    }
    place.needsUpdate = true;
    if (this.age > LASTS) this.glass.visible = false;
  }

  dispose() {
    this.throwing.dispose();
    for (const l of this.broken) for (const s of l.sources) s.out = false;
    this.broken = [];
    this.show();
  }
}
