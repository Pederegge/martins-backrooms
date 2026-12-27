// Steinen for dem som ikke kom hjem, med det de hadde på seg. Den ligger ved stien når du kommer hjem, og siden ved stubben i den store jungelen.
// Klapper du to ganger, svarer en av dem langt borte. Legger du hånda på steinen da, får du prøve å hente den tilbake, se hente.js.
import * as THREE from 'three';
import * as look from './flater.js';
import { keepsake } from './pynt.js';
import { gap } from './smaatt.js';

const HEARS = 5;                  // så nær steinen må du være når du klapper
const [NEAR, HAND] = [2.2, 0.55]; // så nær må du stå for å ta på den, og så nær må hånda være
const HOLDS = 0.9;                // sekunder hånda må ligge der
const [ANSWER, CALLS, ASKS] = [1.1, 2, 3.6]; // sekunder etter klappingen: ett klapp, et rop, og hva du kan gjøre
const FAR = 16;                   // så langt unna høres svaret ut, i meter
const TELLS = [3.5, 30];          // sekunder ved steinen før du får vite at du kan klappe, og til neste gang
const VOICE = ['apeop-bo', 'apeop-kiki', 'apeop-pip']; // etter nummeret i FRIENDS

export class Stone {
  // lost er vennene det gjelder, og den første er den du kan hente nå. claps er klappingen din, se klapp.js.
  constructor(game, group, { x, y, z }, lost, claps, light = [0.5, 0.5, 0.42]) {
    Object.assign(this, { game, claps, lost, x, z, time: null, held: 0, near: 0, tell: TELLS[0] });
    this.group = new THREE.Group();
    group.add(this.group);
    const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 2).scale(1, 0.32, 0.8), look.prop('#6d6f64', { light, shine: 0.1 }));
    stone.position.set(x, y + 0.03, z);
    stone.rotation.y = 0.5;
    this.group.add(stone);
    this.top = new THREE.Vector3(x, y + 0.14, z);
    const n = lost.length;
    lost.forEach((f, i) => {
      const mesh = keepsake(f.wears, 0.75);
      mesh.position.set(x + 0.2 * (i - (n - 1) / 2), y + 0.15 - 0.03 * Math.abs(i - (n - 1) / 2), z + (i % 2 ? 0.07 : -0.04));
      if (n > 1) mesh.scale.setScalar(0.8);
      this.group.add(mesh);
    });
    // Lyset siver opp når noen har svart.
    this.glow = look.billboards([{ place: [x, y + 0.2, z, 0], size: [1.7, 1.3], tint: [0.25, 1, 0.65, 3] }], look.halo());
    this.glow.visible = false;
    this.group.add(this.glow);
    game.sound.prepare?.('klapp-2', ...lost.map((f) => VOICE[f.id]), 'ping');
  }

  get who() { return this.lost[0]; }

  // Svaret kommer fra bortenfor steinen, sett fra deg.
  from(name, level) {
    const { head } = this.game;
    const far = gap(this, head) || 1;
    this.game.sound.from(name, [head.x + ((this.x - head.x) / far) * FAR, head.y + 3, head.z + ((this.z - head.z) / far) * FAR], { level, reach: 9 });
  }

  // Svarer med vennen når du vil hente den.
  update(delta) {
    const { game, who } = this;
    const { head } = game;
    const far = gap(this, head);
    if (this.claps.twice && far < HEARS && this.time === null) this.time = 0;
    if (this.time === null) {
      this.near = far < 3 && !game.note.visible ? this.near + delta : this.near;
      if (this.near > this.tell) { this.near = 0; this.tell = TELLS[1]; game.say(game.inVR ? `Clap twice\nfor ${who.name}.` : `Press K to clap\nfor ${who.name}.`, 4); }
      return null;
    }
    const before = this.time;
    this.time += delta;
    const at = (when) => before <= when && this.time > when;
    if (at(ANSWER)) this.from('klapp-2', 1);
    if (at(CALLS)) { this.from(VOICE[who.id], 1.2); this.glow.visible = true; }
    if (at(ASKS)) game.say(game.inVR ? `${who.name} is alive!\nTouch the stone.` : `${who.name} is alive!\nHold Enter.`, 5);
    if (this.time < CALLS) return null;
    const hands = game.inVR ? Object.values(game.hands()) : [];
    const on = far < NEAR && (game.inVR ? hands.some((h) => h.position.distanceTo(this.top) < HAND) : game.keys.has('Enter'));
    this.held = on ? this.held + delta : Math.max(0, this.held - 2 * delta);
    if (on) game.shudder?.(0.15 + 0.5 * this.held / HOLDS, 40);
    return this.held > HOLDS ? who : null;
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }
}
