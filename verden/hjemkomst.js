// Hjemme igjen: jungelen fra starten, i sola, med de tre du reddet. De kommer løpende til deg og følger etter deg dit du går.
// Dette er en del av slutten, og styres av flukt.js. Ingenting farlig skjer her.
import * as THREE from 'three';
import { Chimp, loadApes } from './ape.js';
import { Jungle, START, jungleMap, restJungle } from './jungel.js';

export const STAYS = 42;   // sekunder du får være der før rulleteksten
const COMES = [[29.4, 41.2], [32.7, 40.4], [31, 42.4]]; // der de sitter når du får se dem
const AROUND = [-0.85, 0.85, 0.05];  // plassene de tar foran deg, i radianer fra dit du så da de kom
const NEAR = 1.7;          // så langt fra deg stopper de
const LOST = 2.7;          // går du lenger unna enn dette, kommer de etter
const [WAITS, SPEED] = [1.6, 2.7];
const CRIES = ['sjimp-glad', 'sjimp-klynk2', 'sjimp-rop'];

const V = (...a) => new THREE.Vector3(...a);
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));

export class Homecoming {
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.friends = [];
    this.before = { bane: game.bane, emitters: game.sound.emitters, light: game.me?.figure.light };
    game.sound.emitters = [];
    game.sound.atmos.place = null;
    game.sound.prepare(...CRIES, 'steg');
    const bane = jungleMap();
    game.bane = this.bane = bane;
    bane.eyes = () => game.head.y;
    game.trip.free = true;
    game.place(START);
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.jungle = new Jungle(bane);
    this.group.add(this.jungle.group);
    // Armene dine og vennene får lyset fra jungelen.
    const light = { at: (x, y, z, nx, ny) => new Float32Array(10).map((_, i) => (i < 3 ? [0.05, 0.08, 0.1][i] + [0.5, 0.42, 0.26][i] * (0.55 + 0.45 * ny) : 0)) };
    if (game.me) { game.me.figure.samples = null; game.me.figure.light = light; }
    loadApes().then((file) => {
      if (this.over) return;
      this.friends = COMES.map(([x, z], i) => ({ i, ape: new Chimp(file, light, this.group, { x, z, heading: 0 }), coming: true, cry: 1 + i * 1.3 }));
      for (const f of this.friends) f.ape.ground = bane.earthAt(f.ape.x, f.ape.z);
      game.cold = true;
    }).catch((error) => console.error(error)); // da er du alene i jungelen, men kommer deg hjem likevel
  }

  update(delta) {
    const { game, bane } = this;
    const { head } = game;
    this.time += delta;
    bane.on = bane.trunks.find((t) => !t.tree && Math.hypot(head.x - t.x, head.z - t.z) < t.r + 0.1 && bane.above(t));
    if (this.last && !game.inVR && !game.arms.climbing) {
      this.walked = (this.walked ?? 0) + Math.min(0.4, Math.hypot(head.x - this.last.x, head.z - this.last.z));
      if (this.walked > 1.1) { this.walked = 0; game.sound.once('steg'); }
    }
    this.last = head.clone();
    if (this.time > 1.4 && !this.said) { this.said = true; game.say('Home!', 4); }
    this.way ??= Math.atan2(game.forward.x, game.forward.z);
    for (const f of this.friends) this.follow(delta, f);
  }

  follow(delta, f) {
    const { game: { head, sound }, bane, way, time } = this;
    const { ape, i } = f;
    const away = Math.hypot(head.x - ape.x, head.z - ape.z);
    if (away > LOST) f.coming = true;
    const goal = { x: head.x + NEAR * Math.sin(way + AROUND[i]), z: head.z + NEAR * Math.cos(way + AROUND[i]) };
    const [dx, dz] = [goal.x - ape.x, goal.z - ape.z];
    const far = Math.hypot(dx, dz);
    if (far < 0.15) f.coming = false;
    const moving = f.coming && time > WAITS + i * 0.35;
    if (moving) {
      const push = V(dx / far, 0, dz / far);
      // De holder seg unna stammene og hverandre.
      for (const t of [...bane.trunks.filter((t) => !t.log), ...this.friends.filter((o) => o !== f).map((o) => ({ x: o.ape.x, z: o.ape.z, r: 0.2 }))]) {
        const [ox, oz] = [ape.x - t.x, ape.z - t.z];
        const gap = Math.hypot(ox, oz) - t.r;
        if (gap < 0.7) push.add(V(ox, 0, oz).normalize().multiplyScalar(1.6 * (0.7 - gap)));
      }
      push.normalize().multiplyScalar(Math.min(far, SPEED * delta));
      ape.x += push.x;
      ape.z += push.z;
    }
    const face = moving && far > 0.6 ? Math.atan2(dx, dz) : Math.atan2(head.x - ape.x, head.z - ape.z);
    ape.heading += wrap(face - ape.heading) * Math.min(1, delta * (moving ? 8 : 4));
    // Stokken går de over.
    const log = bane.trunks.some((t) => t.log && Math.hypot(ape.x - t.x, ape.z - t.z) < 0.55);
    ape.ground += (bane.earthAt(ape.x, ape.z) + (log ? 0.42 : 0) - ape.ground) * Math.min(1, delta * 9);
    f.cry -= delta;
    if (f.cry < 0) {
      f.cry = 5 + 6 * Math.random();
      f.cheer = 1.8;
      sound.from(CRIES[Math.floor(Math.random() * CRIES.length)], [ape.x, ape.ground + 0.8, ape.z], { level: 1, rate: 0.95 + 0.1 * i, reach: 4 });
    }
    f.cheer = Math.max(0, (f.cheer ?? 0) - delta);
    const up = (s) => ape.spot(0.34 * s, 1.2 + 0.14 * Math.sin(time * 9 + s + i), 0.12);
    ape.update(delta, head, { look: head, moving, hands: f.cheer && !moving ? { L: up(1), R: up(-1) } : null });
  }

  dispose() {
    const { game, before } = this;
    this.over = true;
    for (const f of this.friends) f.ape.dispose();
    game.bane = before.bane;
    if (game.sound) { game.sound.emitters = before.emitters; game.sound.atmos.place = undefined; }
    if (game.me && before.light) { game.me.figure.light = before.light; game.me.figure.samples = null; }
    if (game.trip) game.trip.free = false;
    game.scene.remove(this.group);
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.jungle.uniforms.uShade.value?.dispose();
    restJungle();
  }
}
