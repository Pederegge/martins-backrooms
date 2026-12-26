// Hjemme igjen: jungelen fra starten, i sola, med dem du fikk med deg. De løper rundt, klatrer og leker, og kommer bort til deg innimellom.
// Dette er en del av slutten, og styres av flukt.js. Ingenting farlig skjer her.
import * as THREE from 'three';
import { FRIENDS, Mate } from './apeliv.js';
import { loadApes } from './ape.js';
import { Jungle, START, jungleMap, restJungle } from './jungel.js';

const SIT = [[29.6, 46.4], [32.6, 46], [31.2, 44.6], [33.6, 44.2]]; // der de er når du får se dem
const EVENING = 0.42;      // hvor mørkt det blir før teksten er ferdig, der 1 er natt

// Stedet slik apene i apeliv.js ser det. Brukes i introen også.
export function wood(bane, home) {
  const trees = bane.trunks.filter((t) => t.tree);
  return {
    home, pals: [], perches: trees,
    ground: (x, z) => bane.earthAt(x, z) + (bane.trunks.some((t) => t.log && Math.hypot(x - t.x, z - t.z) < 0.5) ? 0.42 : 0),
    free: (x, z) => bane.isInside(x, z) && !bane.trunks.some((t) => !t.log && Math.hypot(x - t.x, z - t.z) < t.r + 0.2),
  };
}

export class Homecoming {
  constructor(game, ids) {
    this.game = game;
    this.time = 0;
    this.mates = [];
    this.before = { bane: game.bane, emitters: game.sound.emitters, light: game.me?.figure.light };
    game.sound.emitters = [];
    game.sound.atmos.place = null;
    game.sound.prepare('sjimp-glad', 'sjimp-klynk2', 'sjimp-rop', 'steg');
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
    const day = () => 1 - this.jungle.uniforms.uDusk.value;
    const light = { at: (x, y, z, nx, ny) => new Float32Array(10).map((_, i) => (i < 3 ? [0.05, 0.08, 0.1][i] + day() * [0.5, 0.42, 0.26][i] * (0.55 + 0.45 * ny) : 0)) };
    if (game.me) { game.me.figure.samples = null; game.me.figure.light = light; }
    this.place = wood(bane, { x: 31, z: 45, r: 4 });
    if (ids.length) loadApes().then((file) => {
      if (this.over) return;
      this.mates = ids.map((id) => new Mate(file, light, this.group, this.place, { x: SIT[id][0], z: SIT[id][1], heading: Math.PI, size: FRIENDS[id].size, sound: game.sound }));
      this.mates.forEach((m, i) => m.begin(i ? 'beat' : 'hop', { length: 4 + i }));
      game.cold = true;
    }).catch((error) => console.error(error)); // da er du alene i jungelen, men kommer deg hjem likevel
  }

  update(delta) {
    const { game, bane, place } = this;
    const { head } = game;
    this.time += delta;
    bane.on = bane.trunks.find((t) => !t.tree && Math.hypot(head.x - t.x, head.z - t.z) < t.r + 0.1 && bane.above(t));
    if (this.last && !game.inVR && !game.arms.climbing) {
      this.walked = (this.walked ?? 0) + Math.min(0.4, Math.hypot(head.x - this.last.x, head.z - this.last.z));
      if (this.walked > 1.1) { this.walked = 0; game.sound.once('steg'); }
    }
    this.last = head.clone();
    if (this.time > 1.4 && !this.said) { this.said = true; game.say('Home!', 4); }
    // De holder seg der du er, men gjør som de vil.
    this.way ??= new THREE.Vector2(game.forward.x, game.forward.z).normalize();
    Object.assign(place.home, { x: head.x + 2.6 * this.way.x, z: head.z + 2.6 * this.way.y });
    for (const m of this.mates) {
      const far = Math.hypot(place.home.x - m.x, place.home.z - m.z);
      m.update(delta, head, far > 7.5 || (m.coming && far > 3) ? { ...place.home, close: 3 } : null);
    }
  }

  // Sola synker mens rulleteksten går.
  evening(much) { this.jungle.uniforms.uDusk.value = EVENING * much; }

  dispose() {
    const { game, before } = this;
    this.over = true;
    for (const m of [...this.mates]) m.dispose();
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
