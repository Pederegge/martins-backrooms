// Veien fra lobbyen og inn i historien. Du ser Kiki bli dratt ut døra, se utdratt.js, og skal etter. Til du har gått ut av døra, lyser det en stripe i gulvet fra føttene dine og dit,
// døra skinner, vennene roper der ute, og Mango sier ifra. Alt er borte når du er ute, og kommer ikke igjen når du har funnet noe.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { pool, rays, shineAround, specks } from './portaler.js';
import { DraggedOut } from './utdratt.js';
import { Trail } from './veiviser.js';

const EVERY = [5, 8];     // sekunder mellom ropene
const OUT = 4.5;          // så langt utenfor døra roper de, i meter
const REMINDS = [14, 34]; // er du fortsatt her etter så lenge, sier Mango det igjen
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
    quest.group.add(this.shine, this.trail.mesh);
  }

  update(delta) {
    const { game, lobby, quest } = this;
    if (this.done) return;
    this.kiki?.update(delta);
    if (this.kiki?.over) { this.kiki.dispose(); this.kiki = null; game.say('Follow her!', 4); this.followed = true; }
    if (lobby.where() === 'ute' || quest.carried.size) { this.finish(); return; }
    const { head } = game;
    this.time += delta;
    this.trail.update(delta, { x: Math.floor(head.x / CELL), y: Math.floor(head.z / CELL) }, this.goal, game.light || game.seated);
    if (game.seated) return;
    if (this.time > REMINDS[this.told] && !game.note.visible) { this.told++; game.say(this.followed ? 'They took Kiki!\nFollow the lights.' : 'Our friends are out there!\nFollow the lights.', 5); }
    this.wait -= delta;
    if (this.wait > 0 || this.kiki) return;
    this.wait = EVERY[0] + (EVERY[1] - EVERY[0]) * Math.random();
    quest.calls?.beckon(this.out);
  }

  // Nå er du på vei, og da får du vite hva du leter etter.
  finish() {
    if (this.done) return;
    this.done = true;
    if (!this.quest.carried.size) this.game.say(this.followed ? 'She is gone!\nFind the 4 key pieces.' : 'Find the 4 key pieces.', 5);
    this.dispose();
  }

  // Du våkner i lobbyen for første gang, og ser Kiki bli dratt ut. Senere er alt i rommet åpnet, og da blir det for mye å tegne med dem også.
  wake() { if (this.quest.dusk) this.kiki ??= new DraggedOut(this.quest); }

  // Der du kommer på beina da, nær døra.
  get stands() { return this.kiki?.stands; }

  dispose() {
    this.kiki?.dispose();
    this.kiki = null;
    for (const o of [this.shine, this.trail.mesh]) {
      o.removeFromParent();
      o.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); });
    }
  }
}
