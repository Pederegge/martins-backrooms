// Gullbananene som er gjemt i den store jungelen. De du har funnet, huskes i nettleseren, og de låser opp nye ting å bygge med.
import * as THREE from 'three';
import * as look from './flater.js';
import { SHAPES } from './byggedeler.js';
import { gritMany, Pile } from './ruinlys.js';
import { banana } from './oppgaver.js';
import { TESTING } from './tester.js';
import { BANANAS } from './villmark.js';

const SEEN = 40; // lenger unna er det bare skinnet du ser, i meter
export const GOLD = BANANAS.length; // så mange finnes det
const STORE = `chimps.bananer${TESTING ? '.test' : ''}`;

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(STORE));
    return new Set((Array.isArray(list) ? list : []).filter((i) => Number.isInteger(i) && i >= 0 && i < BANANAS.length));
  } catch { return new Set(); }
}

export const goldFound = () => read().size;

export class Bananas {
  // onFound kalles med hvor mange du har nå.
  constructor(chapter, onFound) {
    const { game, bane } = chapter;
    Object.assign(this, { chapter, game, bane, onFound, found: read(), time: 0 });
    this.spots = BANANAS.map(({ x, z, y, up = 0.95 }) => [x, y ?? bane.floorFor(x, z, 1000) + up, z]);
    const pile = new Pile();
    SHAPES.gull(pile);
    const base = pile.geometry();
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
    for (const [name, size] of [['place', 4], ['turn', 4], ['tone', 1]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(BANANAS.length * size).fill(1), size));
    g.instanceCount = BANANAS.length;
    this.mesh = new THREE.Mesh(g, gritMany(bane.scenery.plank, { pale: 1, bright: 2.4 }));
    this.mesh.frustumCulled = false;
    chapter.group.add(this.mesh);
    this.glow();
  }

  get size() { return this.found.size; }

  // Skinnet rundt dem, så de synes i mørket også.
  glow() {
    if (this.shine) { this.shine.removeFromParent(); this.shine.geometry.dispose(); this.shine = null; }
    const left = this.spots.filter((_, i) => !this.found.has(i));
    if (!left.length) return;
    this.shine = look.billboards(left.map((at) => ({ place: [...at, 0], size: [1.5, 1.5], tint: [0.75, 0.5, 0.1, 0] })), look.halo());
    this.shine.renderOrder = 13;
    this.chapter.group.add(this.shine);
  }

  update(delta) {
    this.time += delta;
    const { place, turn } = this.mesh.geometry.attributes;
    const { game } = this;
    let many = 0;
    this.spots.forEach(([x, y, z], i) => {
      if (this.found.has(i) || Math.hypot(game.head.x - x, game.head.z - z) > SEEN) return;
      const a = this.time * 0.9 + i;
      place.setXYZW(many, x, y + 0.06 * Math.sin(this.time * 1.8 + i * 2), z, 1);
      turn.setXYZW(many++, 0, Math.sin(a / 2), 0, Math.cos(a / 2));
      const { head } = game;
      if (game.trip || Math.hypot(head.x - x, head.z - z) > 2.2) return;
      const near = Math.hypot(head.x - x, head.z - z) < 0.95 && Math.abs(head.y - 0.5 - y) < 1.5;
      const hand = game.inVR && Object.values(game.hands()).some((h) => h && h.position.distanceTo({ x, y, z }) < 0.38);
      if (near || hand) this.take(i);
    });
    this.mesh.geometry.instanceCount = many;
    this.mesh.visible = many > 0;
    place.needsUpdate = turn.needsUpdate = true;
  }

  take(i) {
    const { game } = this;
    this.found.add(i);
    try { localStorage.setItem(STORE, JSON.stringify([...this.found])); } catch { /* da huskes den bare til siden lukkes */ }
    const [x, y, z] = this.spots[i];
    banana(BANANAS.length - this.size, { x, y, z });
    game.world.puffs?.ring(x, y, z, 0.6, { many: 8, size: 0.4, seconds: 1, up: 0.8 });
    game.sound?.once(this.size === BANANAS.length ? 'jubel' : 'nokkel');
    game.shudder?.(0.8, 160);
    this.glow();
    this.onFound(this.size, [x, y, z]);
  }
}
