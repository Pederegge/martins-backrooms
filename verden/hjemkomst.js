// Hjemme igjen: jungelen fra starten, i sola, med dem du fikk med deg. De løper rundt, klatrer og leker, og kommer bort til deg innimellom.
// Dette er en del av slutten, og styres av flukt.js. Her kan du være så lenge du vil. Klatrer du opp på stubben, kommer det en ny UFO.
import * as THREE from 'three';
import { Ufo } from './ufo.js';
import { FRIENDS, Mate } from './apeliv.js';
import { loadApes } from './ape.js';
import { Jungle, START, STUMP, jungleMap, restJungle } from './jungel.js';

const SIT = [[29.6, 46.4], [32.6, 46], [31.2, 44.6], [33.6, 44.2]]; // der de er når du får se dem
const [EVENING, SINKS] = [0.42, [12, 80]]; // hvor mørkt det blir, der 1 er natt, og sekundene sola bruker på det
const WARNS = 11;          // sekunder hjemme før du får vite det
const [COMES, OVER, BEAM, TAKES, GONE] = [1.2, 5.5, 5.5, 7, 11]; // sekunder etter at du kom opp på stubben: når UFO-en kommer, er over deg, slår på strålen, løfter deg, og er borte med deg
const RISEN = 7;           // hvor høyt du løftes, i meter

// Stedet slik apene i apeliv.js ser det. Brukes i introen også.
export function wood(bane, home) {
  const trees = bane.trunks.filter((t) => t.tree);
  return {
    home, pals: [], perches: trees,
    ground: (x, z) => bane.earthAt(x, z) + (bane.trunks.some((t) => t.log && Math.hypot(x - t.x, z - t.z) < 0.5) ? 0.42 : 0),
    free: (x, z) => bane.isInside(x, z) && !bane.trunks.some((t) => !t.log && Math.hypot(x - t.x, z - t.z) < t.r + 0.2),
  };
}

const smooth = THREE.MathUtils.smoothstep;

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
    game.slings?.drop(false); // kjettingene på romskipet henger ikke her
    game.slings = null;
    game.trip.free = true;
    game.place(START);
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.jungle = new Jungle(bane);
    this.group.add(this.jungle.group);
    this.ufo = new Ufo(this.group);
    this.dark = 0;
    for (const name of ['ufo', 'straale', 'loft', 'torden', 'sjimp-skrik2']) game.sound.prepare(name);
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
    if (this.time > WARNS && !this.warned) { this.warned = true; game.say('They know where you live.', 4); }
    this.jungle.uniforms.uDusk.value = Math.max(EVENING * smooth(this.time, ...SINKS), this.taken === undefined ? 0 : smooth(this.taken, 0, COMES + 2));
    if (this.taken === undefined && head.y > STUMP.top + 0.6 && Math.hypot(head.x - STUMP.x, head.z - STUMP.z) < STUMP.r + 0.5) this.taken = 0;
    if (this.taken !== undefined) { this.take(delta); return; }
    // De holder seg der du er, men gjør som de vil.
    this.way ??= new THREE.Vector2(game.forward.x, game.forward.z).normalize();
    Object.assign(place.home, { x: head.x + 2.6 * this.way.x, z: head.z + 2.6 * this.way.y });
    for (const m of this.mates) {
      const far = Math.hypot(place.home.x - m.x, place.home.z - m.z);
      m.update(delta, head, far > 7.5 || (m.coming && far > 3) ? { ...place.home, close: 3 } : null);
    }
  }

  // En ny UFO. Den vil bare ha deg, og vennene dine løper og gjemmer seg.
  take(delta) {
    const { game, place, jungle: { uniforms: u } } = this;
    const { head, sound } = game;
    const before = this.taken;
    const t = this.taken += delta;
    const at = (when) => before <= when && t > when;
    this.music = 'skog';
    sound.atmos.place = 'natt';
    if (before === 0) { sound.once('torden'); game.say('Not again!', 3); }
    if (at(0.3)) sound.once('ufo');
    if (at(BEAM)) { sound.once('straale'); game.shudder?.(0.6, 200); }
    if (at(TAKES)) {
      sound.once('loft');
      game.shudder?.(1, 400);
      game.trip.free = false;
      game.arms.letGo();
      this.from = game.body.position.y;
    }
    this.spot ??= new THREE.Vector2();
    this.spot.set(head.x, head.z);
    if (this.from !== undefined) game.body.position.y = this.from + RISEN * Math.min(1, (t - TAKES) / (GONE - TAKES)) ** 1.7;
    u.uGlow.value = smooth(t, COMES, OVER);
    u.uStorm.value = 0.85 * smooth(t, COMES, OVER);
    u.uBeam.value = smooth(t, BEAM, BEAM + 0.8);
    u.uSpot.value.copy(this.spot);
    this.ufo.update(t, { spot: this.spot, ground: this.bane.earthAt(head.x, head.z), come: smooth(t, COMES, OVER), beam: u.uBeam.value, head });
    for (const m of this.mates) {
      if (!m.scared) {
        m.scared = true;
        const [dx, dz] = [m.x - STUMP.x, m.z - STUMP.z];
        const far = Math.hypot(dx, dz) || 1;
        m.hide = { x: STUMP.x + (dx / far) * 7, z: STUMP.z + (dz / far) * 7 };
        for (let i = 0; i < 8 && !place.free(m.hide.x, m.hide.z); i++) m.hide = { x: STUMP.x + 7 * Math.sin(i), z: STUMP.z + 7 * Math.cos(i) };
        m.cry('sjimp-skrik2', 1.4);
      }
      m.update(delta, head, { ...m.hide, close: 0.6, speed: 3, act: 'cower' });
    }
    this.dark = smooth(t, GONE - 0.5, GONE - 0.1);
    this.done = t > GONE;
  }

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
