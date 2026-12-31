// De første skrittene for den som er helt ny og går rett til jungelen for å leke, uten åpningen av historien:
// tre bananer på rad fra bålet, én å løpe til, én å hoppe etter og én oppe på en stamme. Bare første gang.
import * as THREE from 'three';
import { GLOWING, shader, solid } from './kosmos.js';
import { isFresh, playsFirst } from './lagret.js';
import { bananaShape } from './ovelser.js';
import { keep, kept } from './trener.js';

const STORE = 'chimps.jungelstart';
const WAIT = 4.5;    // sekunder før den første beskjeden, så du rekker å se deg rundt
const AGAIN = 10;    // så ofte kommer beskjeden på nytt
const TIMES = 3;     // flere ganger sier vi ikke det samme
const NEAR = 0.85;   // meter fra hodet til bananen
const REACH = 0.4;   // og fra en hånd
const TREE = { x: 90.56, z: 82.07, r: 0.47 }; // den store stammen til høyre for bålet
const UP = 2.5;      // så høyt oppe på stammen henger den siste

// patience er hvor lenge vi venter, i sekunder. Så kommer neste, for ingen skal stå fast her.
const STEPS = [
  { at: [79.4, 81.6], up: 0.75, patience: 25, vr: 'Walk with the left stick,\nor pull with your hands!', screen: 'W A S D to walk.\nTap W twice to run!', key: ['stick', 'L'] },
  { at: [84.6, 82.4], up: 1.7, patience: 20, vr: 'Press B to jump!', screen: 'SPACE to jump!', key: ['b', 'R'] },
  { at: [TREE.x - TREE.r - 0.2, TREE.z + 0.1], up: UP, patience: 90, vr: 'Grab the tree\nand climb!', screen: 'Hold SPACE at the tree\nto climb!' },
];

export class FirstSteps {
  // Er dette en som aldri har spilt, og som valgte å leke med venner før historien?
  static get due() { return playsFirst() && isFresh() && !kept(STORE); }

  constructor(chapter) {
    Object.assign(this, { chapter, game: chapter.game, now: 0, time: 0, clock: 0, told: AGAIN, times: 0, got: 0 });
    this.banana = new THREE.Mesh(bananaShape(), solid('#ffcf2a', { light: [0.75, 0.6, 0.35], shine: 0.9, glow: 0.35 }));
    this.banana.scale.setScalar(1.6);
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({}, `void main() {
      vec2 p = vUv * 2.0 - 1.0; float r = length(p);
      float rays = 0.6 + 0.4 * sin(atan(p.y, p.x) * 9.0 + uTime * 0.7);
      gl_FragColor = vec4(vec3(1.0, 0.8, 0.25) * pow(max(1.0 - r, 0.0), 2.4) * 0.9 * rays, 1.0);
      #include <colorspace_fragment>
    }`, GLOWING));
    this.group = new THREE.Group();
    this.group.add(this.banana, this.halo);
    this.group.visible = false;
    chapter.group.add(this.group);
    this.at = new THREE.Vector3();
  }

  get done() { return this.now >= STEPS.length; }

  // Venter mens du bygger, løper om kapp eller er et annet sted.
  get idle() {
    const { chapter, game } = this;
    return Boolean(game.trip || game.stuck || chapter.busy || chapter.hut.on || chapter.race.on || chapter.tag.lines || this.clock < WAIT);
  }

  update(delta) {
    if (this.done) return;
    const { game, chapter } = this;
    this.clock += delta;
    this.group.visible = !this.idle;
    if (this.idle) return;
    const step = STEPS[this.now];
    const [x, z] = step.at;
    this.time += delta;
    this.told += delta;
    this.at.set(x, chapter.bane.groundAt(x, z) + step.up, z);
    this.banana.position.copy(this.at).y += 0.05 * Math.sin(this.clock * 2);
    this.banana.rotation.set(0.3, this.clock * 1.4, 0.2);
    this.halo.position.copy(this.banana.position);
    this.halo.lookAt(game.head);
    if (this.told > AGAIN && this.times < TIMES && !game.note.visible) { this.told = 0; this.times++; game.say(game.inVR ? step.vr : step.screen, 5); }
    if (step.key && this.told < 6) game.keyshow?.need(...step.key);
    const got = game.head.distanceTo(this.at) < NEAR || Object.values(game.hands()).some((h) => h.position.distanceTo(this.at) < REACH);
    if (!got && this.time < step.patience) return;
    if (got) {
      this.got++;
      game.sound?.once('bit');
      game.shudder?.(0.5, 90);
    }
    this.now++;
    this.time = 0;
    this.times = 0;
    this.told = got ? AGAIN - 0.6 : AGAIN;
    if (!this.done) return;
    this.group.visible = false;
    keep(STORE);
    if (got) game.say('Great climbing!\nNow explore the jungle.', 4);
  }

  leave() { this.group.removeFromParent(); for (const m of this.group.children) { m.geometry.dispose(); m.material.dispose(); } }
}
