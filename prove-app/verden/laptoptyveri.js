// Vaktene tok laptopen fra Pip. Den står på pulten i kommandoplassen deres, der de har prøvd å gjette passordet, se kommandoplass.js. På flukten tar dere den med, for Pip trenger den til portalen
// og til himmelen i arenaen (Peder 30.12.2026). Løper du forbi, eller nøler du, tar Pip den selv, så du aldri sitter fast.
import * as THREE from 'three';
import { ACROSS } from './leir.js';
import { CommandPost, POST } from './kommandoplass.js';
import { BAD, blank, write } from './teknikk.js';
import { Laptop } from './laptop.js';
import { talk } from './venneprat.js';

const [HAND, BODY] = [0.45, 1.45];   // så nær må hånda di være, eller du selv
const PASSED = 31.5;                 // er du kommet så langt sør, gjennom muren etter huset, har Pip tatt den selv
const GRABS = 1.3;                   // når Pip er så nær pulten,
const WAITS = 2.5;                   // venter han så mange sekunder på deg før han tar den
const NEAR = 6;                      // lenger unna enn dette ser du ikke at han tar den, og da har han den bare
const FLIES = 0.45;                  // sekunder fra pulten og opp på ryggen til Pip
const BACK = { up: 0.52, out: -0.2, big: 0.62 };
const { smoothstep: smooth } = THREE.MathUtils;

export class LaptopTheft {
  constructor(island) {
    const { game, bane } = island;
    Object.assign(this, { island, game, got: false, flying: 0, waited: 0 });
    const { x, z } = POST.desk;
    this.post = new CommandPost(island.group, game.world.mats);
    this.at = new THREE.Vector3(x - 0.02, this.post.y + POST.top, z);
    this.group = new THREE.Group();
    for (const s of [-0.6, 0, 0.6]) bane.trunks.push({ x, z: z + s, r: 0.36, top: this.post.y + POST.top }); // pulten
    const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 358 });
    const pen = canvas.getContext('2d');
    blank(pen, 512, 358);
    write(pen, 'WRONG', 256, 118, 76, BAD, { align: 'center', weight: 800 });
    write(pen, 'PASSWORD', 256, 204, 76, BAD, { align: 'center', weight: 800 });
    write(pen, 'TRY 4082', 256, 292, 46, BAD, { align: 'center', weight: 700 });
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.laptop = new Laptop(this.map);
    this.rests();
    this.group.add(this.laptop.group);
    island.group.add(this.group);
    game.sound?.prepare('ping', 'knapp');
  }

  // I filmen er rommet med uansett hvor du står, og etterpå står den på pulten igjen.
  show(on) { this.post.group.visible = this.group.visible = this.laptop.group.visible = on; }

  rests() {
    const { group } = this.laptop;
    group.position.copy(this.at);
    group.rotation.set(0, -Math.PI / 2, 0); // skjermen vender inn i rommet
    this.laptop.open(1);
  }

  get mate() { return this.island.friends?.mates[0] ?? null; }

  // Dit løper Pip på flukten, så lenge den står der og dere er på den siden av muren.
  get way() { const { head } = this.game; return this.wanted && head.z > ACROSS[1].z + 0.8 && head.z < ACROSS[0].z ? { x: this.at.x - 1, z: this.at.z } : null; }

  // Trengs den nå?
  get wanted() { return this.island.fleeing && !this.got; }

  // Du tar den, eller Pip gjør det.
  take(mine) {
    const { game, at, island } = this;
    this.got = true;
    this.from = this.laptop.group.position.clone();
    this.laptop.open(0);
    if (!mine && Math.hypot(this.mate.x - at.x, this.mate.z - at.z) > NEAR) this.flying = 1;
    game.sound?.from('ping', at.toArray(), { level: 0.7, rate: 1.5, reach: 4 });
    if (mine) game.shudder(0.6, 120);
    if (!island.fleeing) { game.say('You got\nPip’s laptop!', 3); return; }
    if (this.mate) talk(game, this.mate, mine ? 'My laptop! Run!' : 'Got my laptop!', 'jubel');
  }

  update(delta) {
    const { game, island, laptop, mate } = this;
    const { head } = game;
    const { group } = laptop;
    this.post.update(head);
    if (!this.got) {
      const near = Math.hypot(head.x - this.at.x, head.z - this.at.z);
      this.group.visible = laptop.group.visible = near < 24;
      if (island.fleeing && !this.told && near < 9 && mate) { this.told = true; talk(game, mate, 'In there!\nMy laptop!', 'kom'); }
      if (island.fleeing && mate && Math.hypot(mate.x - this.at.x, mate.z - this.at.z) < GRABS) this.waited += delta;
      const hands = game.inVR ? Object.values(game.hands()) : [];
      if (near < BODY || hands.some((h) => h.position.distanceTo(this.at) < HAND)) this.take(true);
      else if (island.fleeing && mate && (this.waited > WAITS || head.z > PASSED)) this.take(false);
      return;
    }
    // Til Pip er fri, har du den på deg. Så henger den på ryggen til Pip.
    const carried = mate && island.friends && !island.friends.caged && mate.chimp.root.visible;
    group.visible = this.group.visible = Boolean(carried) && !this.placed;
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
  put() { this.got = this.placed = true; this.laptop.group.visible = false; }

  dispose() { this.post.dispose(); this.laptop.dispose(); this.map.dispose(); this.group.removeFromParent(); }
}
