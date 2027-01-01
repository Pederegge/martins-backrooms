// Vaktene tok laptopen fra Pip. Den står på en kasse inne i leiren, der de har prøvd å gjette passordet. På flukten tar dere den med, for Pip trenger den til portalen
// og til himmelen i arenaen (Peder 30.12.2026). Løper du forbi, tar Pip den selv, så du aldri sitter fast.
import * as THREE from 'three';
import * as look from './flater.js';
import { LINES, ground } from './oya.js';
import { BAD, blank, write } from './teknikk.js';
import { STEADY } from './lys.js';
import { Laptop } from './laptop.js';
import { Pile } from './ruinlys.js';
import { talk } from './venneprat.js';

const BOX = { wide: 0.74, tall: 0.46, deep: 0.56 };
const [HAND, BODY] = [0.45, 1.35];   // så nær må hånda di være, eller du selv
const PASSED = 5;                    // så langt forbi må du være før Pip tar den selv
const FLIES = 0.45;                  // sekunder fra kassen og opp på ryggen til Pip
const BACK = { up: 0.52, out: -0.2, big: 0.62 };
const { smoothstep: smooth } = THREE.MathUtils;

export class LaptopTheft {
  constructor(island) {
    const { game, bane } = island;
    Object.assign(this, { island, game, got: false, flying: 0 });
    // Den står ved siden av åpningen nærmest buret, på den siden dere kommer fra.
    const { cage } = bane;
    const line = LINES.at(-1);
    const mid = ([a, b]) => (a + b) / 2;
    const gate = [...line.gaps].sort((p, q) => Math.abs(mid(p) - cage.x) - Math.abs(mid(q) - cage.x))[0];
    const inward = Math.sign(cage.x - mid(gate)) || 1;
    const free = ([x, z]) => bane.clearAt(x, z, 0.6) && !bane.trunks.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 0.75);
    const spots = [2.6, 3.4, 2, 4.2, 5].flatMap((out) => [2.4, 3.2, 1.8].map((up) => [mid(gate) + inward * out, line.z - up]));
    const [x, z] = spots.find(free) ?? spots[0];
    const y = ground.at(x, z);
    this.line = line.z;
    this.at = new THREE.Vector3(x, y + BOX.tall + 0.02, z);
    this.group = new THREE.Group();
    const box = new Pile();
    box.box([x, y + BOX.tall / 2 - 0.03, z], [BOX.wide, BOX.tall + 0.06, BOX.deep], { tint: [0.78, 0.62, 0.46], skew: 0.03, seed: 7 });
    box.box([x, y + BOX.tall - 0.015, z], [BOX.wide + 0.06, 0.05, BOX.deep + 0.06], { tint: [0.9, 0.74, 0.56], skew: 0.02, seed: 9 });
    this.box = box.mesh(game.world.mats.boards);
    bane.trunks.push({ x, z, r: 0.38, top: y + BOX.tall });
    const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 358 });
    const pen = canvas.getContext('2d');
    blank(pen, 512, 358);
    write(pen, 'WRONG', 256, 118, 76, BAD, { align: 'center', weight: 800 });
    write(pen, 'PASSWORD', 256, 204, 76, BAD, { align: 'center', weight: 800 });
    write(pen, 'TRY 4082', 256, 292, 46, BAD, { align: 'center', weight: 700 });
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.laptop = new Laptop(this.map);
    this.laptop.group.position.copy(this.at);
    this.laptop.group.rotation.y = Math.atan2(cage.x - x, cage.z - z); // skjermen vender mot der dere kommer fra
    this.halo = look.billboards([{ place: [x, this.at.y + 0.25, z, 0], size: [1.7, 1.1], tint: [0.5, 0.13, 0.1, STEADY] }], look.halo());
    this.group.add(this.box, this.laptop.group, this.halo);
    island.group.add(this.group);
    game.sound?.prepare('ping', 'knapp');
  }

  get mate() { return this.island.friends?.mates[0] ?? null; }

  // Trengs den nå?
  get wanted() { return this.island.fleeing && !this.got; }

  // Du tar den, eller Pip gjør det.
  take(mine) {
    const { game, at, island } = this;
    this.got = true;
    this.halo.visible = false;
    this.from = this.laptop.group.position.clone();
    this.laptop.open(0);
    game.sound?.from('ping', at.toArray(), { level: 0.7, rate: 1.5, reach: 4 });
    if (mine) game.shudder(0.6, 120);
    if (!island.fleeing) { game.say('You got\nPip’s laptop!', 3); return; }
    if (this.mate) talk(game, this.mate, mine ? 'My laptop! Run!' : 'Got my laptop!', 'jubel');
  }

  update(delta) {
    const { game, island, laptop, mate } = this;
    const { head } = game;
    const { group } = laptop;
    if (!this.got) {
      const near = Math.hypot(head.x - this.at.x, head.z - this.at.z);
      this.group.visible = near < 26;
      if (island.fleeing && !this.told && near < 9 && mate) { this.told = true; talk(game, mate, 'There! My laptop!', 'kom'); }
      const hands = game.inVR ? Object.values(game.hands()) : [];
      if (near < BODY || hands.some((h) => h.position.distanceTo(this.at) < HAND)) this.take(true);
      else if (island.fleeing && head.z > this.line + PASSED && mate) this.take(false);
      return;
    }
    // Til Pip er fri, har du den på deg. Så henger den på ryggen til Pip.
    const carried = mate && island.friends && !island.friends.caged && mate.chimp.root.visible;
    group.visible = Boolean(carried) && !this.placed;
    this.box.visible = Math.hypot(head.x - this.at.x, head.z - this.at.z) < 26;
    this.group.visible = this.box.visible || group.visible;
    if (!group.visible) return;
    this.flying = Math.min(1, this.flying + delta / FLIES);
    const go = smooth(this.flying, 0, 1);
    const { chimp } = mate;
    const { size } = mate;
    const back = mate.at(0, BACK.up, BACK.out);
    group.position.lerpVectors(this.from, back, go);
    group.position.y += 0.5 * Math.sin(Math.PI * go);
    group.rotation.set(-Math.PI / 2 * go, chimp.root.rotation.y, 0, 'YXZ');
    group.scale.setScalar(1 + (BACK.big * size - 1) * go);
  }

  // Dere er framme, og den står på pulten.
  put() { this.got = this.placed = true; this.laptop.group.visible = this.halo.visible = false; }

  dispose() { this.laptop.dispose(); this.map.dispose(); this.group.removeFromParent(); }
}
