// Veien fra lobbyen og inn i historien. Du ser Kiki bli dratt ut døra, se utdratt.js, og skal etter. Døra skinner, og vennene roper der ute.
// Blir du stående, sier Mango ifra og det lyser en stripe i gulvet dit. Rett utenfor ligger blomsten hun hadde i håret, og der forteller Mango hva dere må gjøre.
// Lyset er borte når du er ute, og kommer ikke igjen når du har funnet noe.
import * as THREE from 'three';
import { CELL } from './bane.js';
import * as look from './flater.js';
import { tell, telling } from './fortell.js';
import { pool, rays, shineAround, specks } from './portaler.js';
import { lying } from './pynt.js';
import { gap } from './smaatt.js';
import { DraggedOut } from './utdratt.js';
import { Trail } from './veiviser.js';

const EVERY = [5, 8];     // sekunder mellom ropene
const OUT = 4.5;          // så langt utenfor døra roper de, i meter
const REMINDS = [14, 34]; // er du fortsatt her etter så lenge, sier Mango det igjen, og da kommer stripa i gulvet
const [LIES, ASIDE] = [3.6, 1.15];        // så langt utenfor døra og så langt til siden ligger blomsten, i meter
const [NEAR, LATER, BIG] = [3.2, 5, 2.3]; // så nær må du være før Mango ser den, så lenge venter han ellers, og så stor er den
const AMBER = [1, 0.66, 0.2];
const STRONG = 1.1;

export class StartWay {
  constructor(quest) {
    const { lobby } = quest;
    Object.assign(this, { quest, game: quest.game, lobby, time: 0, wait: 2.5, told: 0, done: false });
    this.kiki = null;
    const at = lobby.gate.localToWorld(new THREE.Vector3(0, 1.15, 0.25));
    this.out = lobby.gate.localToWorld(new THREE.Vector3(0, 1.4, -OUT)).toArray();
    const door = lobby.gate.localToWorld(new THREE.Vector3(0, 0, -0.6 * CELL));
    this.goal = [{ x: Math.floor(door.x / CELL), y: Math.floor(door.z / CELL) }];
    this.shine = shineAround([at.x, at.y, at.z, 0.3], 0.02, [0.95, 0.66, 0.24], { rays: rays(), pool: pool(), specks: specks() });
    this.trail = new Trail(quest.bane, { colour: AMBER, strong: STRONG });
    this.trail.mesh.visible = false;
    quest.group.add(this.shine, this.trail.mesh);
    if (quest.dusk) this.leave();
  }

  // Blomsten hennes, i et svakt, varmt skjær på gulvet.
  leave() {
    const at = this.lobby.gate.localToWorld(new THREE.Vector3(ASIDE, 0, -LIES));
    const door = this.lobby.gate.localToWorld(new THREE.Vector3(0, 0, 0));
    this.flower = lying('flower', BIG);
    this.flower.children[0].material.uniforms?.uLamp?.value.set(1.4, 1.1, 0.8); // et lite, varmt lys rett over
    this.flower.children[0].material.uniforms?.uLampAt?.value.set(at.x, 0.7, at.z);
    this.flower.position.set(at.x, 0.1, at.z);
    this.flower.rotation.set(0.75, Math.atan2(door.x - at.x, door.z - at.z), 0, 'YXZ'); // den lener seg mot døra, så du ser hva det er
    this.gleam = look.billboards([{ place: [at.x, 0.02, at.z, 0.3], size: [2.4, 2.4], tint: [1.6, 0.85, 0.45, 0] }], pool());
    this.quest.group.add(this.flower, this.gleam);
  }

  // Ute i gangen: først blomsten, så hva dere må gjøre. Aldri mens noe jager deg.
  explain(delta) {
    const { game, quest } = this;
    if (this.part === 2 || game.trip || quest.finale) return;
    this.outside = (this.outside ?? 0) + delta;
    if (!this.part) {
      if (gap(game.head, this.flower.position) > NEAR && this.outside < LATER) return;
      this.part = 1;
      tell(game, 'kiki-ting');
      game.sound?.from('apeop-kiki', [this.flower.position.x, 1, this.flower.position.z], { level: 0.35, rate: 1.05, reach: 3 }); // som et minne om henne
      game.shudder?.(0.3, 80);
    } else if (!telling(game)) { this.part = 2; tell(game, 'nokkel'); }
  }

  update(delta) {
    const { game, lobby, quest } = this;
    if (this.done) { if (this.flower) this.explain(delta); return; }
    this.kiki?.update(delta);
    if (this.kiki?.over) { this.kiki.dispose(); this.kiki = null; game.say('Follow her!', 4); this.followed = true; }
    if (lobby.where() === 'ute' || quest.carried.size) { this.finish(); return; }
    const { head } = game;
    this.time += delta;
    this.trail.update(delta, { x: Math.floor(head.x / CELL), y: Math.floor(head.z / CELL) }, this.goal, game.light || game.seated);
    if (game.seated) return;
    if (this.time > REMINDS[this.told] && !game.note.visible) { this.told++; this.trail.mesh.visible = true; game.say(this.followed ? 'They took Kiki!\nOut that door!' : 'Our friends are out there!\nOut that door!', 5); }
    this.wait -= delta;
    if (this.wait > 0 || this.kiki) return;
    this.wait = EVERY[0] + (EVERY[1] - EVERY[0]) * Math.random();
    quest.calls?.beckon(this.out);
  }

  // Nå er du på vei, og da får du vite hva du leter etter.
  finish() {
    if (this.done) return;
    this.done = true;
    if (!this.quest.carried.size && !this.flower) this.game.say('Find the 4 key pieces.', 5);
    this.dim();
  }

  // Du våkner i lobbyen for første gang, og ser Kiki bli dratt ut. Senere er alt i rommet åpnet, og da blir det for mye å tegne med dem også.
  wake() { if (this.quest.dusk) this.kiki ??= new DraggedOut(this.quest); }

  // Mango har noe å fortelle først. Så lenge venter alt annet som vil si noe.
  get tells() { return Boolean(this.flower) && (this.part !== 2 || telling(this.game) !== null); }

  // Der du kommer på beina da, nær døra.
  get stands() { return this.kiki?.stands; }

  // Lyset som viser veien ut, er borte. Blomsten blir liggende.
  dim() {
    this.kiki?.dispose();
    this.kiki = null;
    this.clear(this.shine, this.trail.mesh);
  }

  dispose() {
    if (!this.done) this.dim();
    this.done = true;
    if (this.flower) this.clear(this.flower, this.gleam);
    this.flower = null;
  }

  clear(...things) {
    for (const o of things) {
      o.removeFromParent();
      o.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); });
    }
  }
}
